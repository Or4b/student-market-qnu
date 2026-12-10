const fs = require('fs');
const path = require('path');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const { PRODUCT_STATUS } = require('../config/constants');
const {
  loadTrainedModel,
  predictCategory,
  predictPrice,
  recommendSimilarProducts,
  recommendForUser
} = require('../ai/mlEngine');

/**
 * POST /api/ai/suggest-listing
 * Tự động phân loại danh mục (TF-IDF + Naive Bayes) và gợi ý khoảng giá bán (Weighted KNN)
 */
const suggestListing = async (req, res, next) => {
  try {
    const { title = '', description = '', condition = 'used', categoryId = null } = req.body || {};

    if (!title.trim() && !description.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập tên hoặc mô tả sản phẩm để gợi ý'
      });
    }

    const model = loadTrainedModel();
    const categories = await Category.find({ isActive: true }).lean();
    const catByName = {};
    const catById = {};
    categories.forEach((c) => {
      catByName[c.name] = c;
      catById[String(c._id)] = c;
    });

    const catResult = predictCategory(model, title, description);
    const matchedCatDoc = catByName[catResult.predictedCategory] || null;
    const selectedCategoryName =
      categoryId && catById[String(categoryId)]
        ? catById[String(categoryId)].name
        : catResult.predictedCategory;

    const priceResult = predictPrice(model, {
      title,
      description,
      category: selectedCategoryName,
      condition
    });

    res.json({
      success: true,
      data: {
        categorySuggestion: {
          predictedCategory: catResult.predictedCategory,
          predictedCategoryId: matchedCatDoc ? matchedCatDoc._id : null,
          confidence: catResult.confidence,
          matchedKeywords: catResult.matchedKeywords,
          topPredictions: catResult.topPredictions.map((p) => ({
            ...p,
            categoryId: catByName[p.category]?._id || null,
            icon: catByName[p.category]?.icon || '📦'
          }))
        },
        priceSuggestion: priceResult
      }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/ai/recommendations/product/:id
 * Gợi ý Top-K sản phẩm tương tự (Content-Based Filtering: TF-IDF Cosine + Metadata)
 */
const getSimilarProducts = async (req, res, next) => {
  try {
    const limit = Math.min(8, Math.max(1, parseInt(req.query.limit, 10) || 4));
    const targetProduct = await Product.findById(req.params.id)
      .populate('categoryId', 'name slug icon')
      .populate('sellerId', 'fullName avatar university reputation')
      .lean();

    if (!targetProduct) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sản phẩm' });
    }

    const availableProducts = await Product.find({
      status: PRODUCT_STATUS.AVAILABLE,
      _id: { $ne: targetProduct._id }
    })
      .populate('categoryId', 'name slug icon')
      .populate('sellerId', 'fullName avatar university reputation')
      .lean();

    const recs = recommendSimilarProducts(targetProduct, availableProducts, limit);

    res.json({
      success: true,
      data: {
        algorithm: 'Hybrid Content-Based Filtering (TF-IDF Cosine Similarity)',
        items: recs.map((r) => ({
          ...r.product,
          aiSimilarity: r.similarityPercent,
          aiReason: r.reason
        }))
      }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/ai/recommendations/for-you
 * Gợi ý cá nhân hóa dựa trên lịch sử xem (recentIds), giỏ hàng và đơn hàng của sinh viên
 */
const getPersonalizedRecommendations = async (req, res, next) => {
  try {
    const limit = Math.min(8, Math.max(1, parseInt(req.query.limit, 10) || 4));
    const recentIdsRaw = (req.query.recentIds || '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^[a-f\d]{24}$/i.test(s));

    // Giữ đúng thứ tự ưu tiên: sản phẩm vừa xem gần nhất -> giỏ hàng -> đơn hàng cũ
    const orderedSeedIds = [];
    const seenSeedIds = new Set();
    const pushSeedId = (id) => {
      const str = String(id);
      if (!seenSeedIds.has(str)) {
        seenSeedIds.add(str);
        orderedSeedIds.push(str);
      }
    };

    recentIdsRaw.forEach(pushSeedId);
    let signalSource = recentIdsRaw.length > 0 ? 'lịch sử xem gần đây' : 'sản phẩm nổi bật';

    // Nếu người dùng đã đăng nhập, kết hợp thêm sản phẩm trong Giỏ hàng và Đơn hàng đã đặt
    if (req.user) {
      const [cart, recentOrders] = await Promise.all([
        Cart.findOne({ userId: req.user._id }).lean(),
        Order.find({ buyerId: req.user._id }).sort({ createdAt: -1 }).limit(5).lean()
      ]);

      if (cart?.items?.length) {
        cart.items.forEach((it) => pushSeedId(it.productId));
        signalSource = 'giỏ hàng & lịch sử quan tâm của bạn';
      }
      if (recentOrders?.length) {
        recentOrders.forEach((ord) => {
          (ord.items || []).forEach((it) => pushSeedId(it.productId));
        });
        signalSource = 'lịch sử mua sắm & xem sản phẩm của bạn';
      }
    }

    const productFilter = { status: PRODUCT_STATUS.AVAILABLE };
    if (req.user) {
      productFilter.sellerId = { $ne: req.user._id };
    }

    const availableProducts = await Product.find(productFilter)
      .populate('categoryId', 'name slug icon')
      .populate('sellerId', 'fullName avatar university reputation')
      .sort({ isFeatured: -1, createdAt: -1 })
      .lean();

    let seedProducts = [];
    if (orderedSeedIds.length > 0) {
      const fetchedSeeds = await Product.find({ _id: { $in: orderedSeedIds } })
        .populate('categoryId', 'name slug icon')
        .lean();
      const seedMap = new Map(fetchedSeeds.map((p) => [String(p._id), p]));
      seedProducts = orderedSeedIds.map((id) => seedMap.get(id)).filter(Boolean);
    }

    // Cách A (Cold-Start): Nếu chưa có dữ liệu hành vi thì không trả danh sách trùng Sản phẩm nổi bật
    if (seedProducts.length === 0) {
      return res.json({
        success: true,
        data: {
          personalized: false,
          signalSource: null,
          items: []
        }
      });
    }

    const recs = recommendForUser(seedProducts, availableProducts, limit);

    res.json({
      success: true,
      data: {
        personalized: seedProducts.length > 0,
        signalSource,
        items: recs.map((r) => ({
          ...r.product,
          aiSimilarity: r.similarityPercent,
          aiReason: r.reason
        }))
      }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/ai/metrics
 * Trả về báo cáo đánh giá định lượng mô hình AI (Accuracy, F1, MAE, R², Precision@4)
 */
const getAiMetrics = (req, res, next) => {
  try {
    const reportPath = path.join(__dirname, '..', 'ai', 'evaluation_report.json');
    if (!fs.existsSync(reportPath)) {
      return res.status(404).json({
        success: false,
        message: 'Chưa có báo cáo đánh giá AI. Hãy chạy npm run train-ai.'
      });
    }
    const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
    res.json({ success: true, data: report });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  suggestListing,
  getSimilarProducts,
  getPersonalizedRecommendations,
  getAiMetrics
};

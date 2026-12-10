const Product = require('../models/Product');
const Category = require('../models/Category');
const { PRODUCT_STATUS, TRANSACTION_TYPES } = require('../config/constants');
const { asyncHandler, isValidObjectId } = require('../utils/helpers');
const { AppError } = require('../middleware/errorMiddleware');

const getProducts = asyncHandler(async (req, res) => {
  const {
    search,
    category,
    condition,
    transactionType,
    minPrice,
    maxPrice,
    sort = 'newest',
    featured,
    page = 1,
    limit = 12
  } = req.query;

  const filter = { status: PRODUCT_STATUS.AVAILABLE };

  if (search && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { title: { $regex: escaped, $options: 'i' } },
      { description: { $regex: escaped, $options: 'i' } }
    ];
  }

  if (category) {
    if (isValidObjectId(category)) {
      filter.categoryId = category;
    } else {
      const catDoc = await Category.findOne({ slug: category });
      if (catDoc) filter.categoryId = catDoc._id;
    }
  }

  if (condition) {
    filter.condition = condition;
  }

  if (transactionType) {
    if (transactionType === 'sell') {
      filter.transactionType = { $in: [TRANSACTION_TYPES.SELL_ONLY, TRANSACTION_TYPES.BOTH] };
    } else if (transactionType === 'exchange') {
      filter.transactionType = { $in: [TRANSACTION_TYPES.EXCHANGE_ONLY, TRANSACTION_TYPES.BOTH] };
    } else {
      filter.transactionType = transactionType;
    }
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== '' && !Number.isNaN(Number(minPrice))) filter.price.$gte = Number(minPrice);
    if (maxPrice !== '' && !Number.isNaN(Number(maxPrice))) filter.price.$lte = Number(maxPrice);
    if (Object.keys(filter.price).length === 0) delete filter.price;
  }

  if (featured === 'true') {
    filter.isFeatured = true;
  }

  let sortOption = { createdAt: -1 };
  if (sort === 'price_asc') sortOption = { price: 1 };
  else if (sort === 'price_desc') sortOption = { price: -1 };
  else if (sort === 'oldest') sortOption = { createdAt: 1 };

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(48, Math.max(1, parseInt(limit, 10) || 12));
  const skip = (pageNum - 1) * limitNum;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('categoryId', 'name slug icon')
      .populate('sellerId', 'fullName avatar university reputation')
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum),
    Product.countDocuments(filter)
  ]);

  res.json({
    success: true,
    data: {
      products,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      }
    }
  });
});

const getMyProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({ sellerId: req.user._id })
    .populate('categoryId', 'name slug icon')
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    data: products
  });
});

const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id)
    .populate('categoryId', 'name slug icon')
    .populate('sellerId', 'fullName avatar university address reputation createdAt');

  if (!product) {
    throw new AppError('Không tìm thấy sản phẩm', 404);
  }

  // Tăng lượt xem nhẹ nhàng
  product.views += 1;
  await product.save();

  res.json({
    success: true,
    data: product
  });
});

const createProduct = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    categoryId,
    price,
    condition,
    transactionType,
    exchangePreference,
    location
  } = req.body;

  if (!title || !description || !categoryId || !condition || !transactionType) {
    throw new AppError('Vui lòng điền đầy đủ thông tin bắt buộc của sản phẩm', 400);
  }
  if (!isValidObjectId(categoryId)) {
    throw new AppError('Danh mục không hợp lệ', 400);
  }
  const category = await Category.findById(categoryId);
  if (!category) {
    throw new AppError('Danh mục không tồn tại', 404);
  }

  const numericPrice = transactionType === TRANSACTION_TYPES.EXCHANGE_ONLY ? 0 : Number(price || 0);
  if (transactionType !== TRANSACTION_TYPES.EXCHANGE_ONLY && numericPrice <= 0) {
    throw new AppError('Giá bán phải lớn hơn 0 đối với sản phẩm có bán', 400);
  }

  const uploadedImages = (req.files || []).map((f) => `/uploads/products/${f.filename}`);
  if (uploadedImages.length === 0) {
    throw new AppError('Vui lòng tải lên ít nhất 1 hình ảnh sản phẩm', 400);
  }

  const product = await Product.create({
    sellerId: req.user._id,
    categoryId,
    title: title.trim(),
    description: description.trim(),
    price: numericPrice,
    condition,
    transactionType,
    exchangePreference: (exchangePreference || '').trim(),
    location: (location || 'Khu vực KTX / Làng Đại học').trim(),
    images: uploadedImages
  });

  res.status(201).json({
    success: true,
    message: 'Đăng sản phẩm thành công',
    data: product
  });
});

const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new AppError('Không tìm thấy sản phẩm', 404);
  }
  if (product.sellerId.toString() !== req.user._id.toString()) {
    throw new AppError('Bạn không có quyền chỉnh sửa sản phẩm này', 403);
  }
  if ([PRODUCT_STATUS.SOLD, PRODUCT_STATUS.EXCHANGED, PRODUCT_STATUS.IN_TRANSACTION].includes(product.status)) {
    throw new AppError('Không thể chỉnh sửa sản phẩm đang trong giao dịch hoặc đã bán/đổi', 400);
  }

  const { title, description, categoryId, price, condition, transactionType, exchangePreference, location } =
    req.body;

  if (title !== undefined) product.title = title.trim();
  if (description !== undefined) product.description = description.trim();
  if (categoryId !== undefined) {
    if (!isValidObjectId(categoryId)) throw new AppError('Danh mục không hợp lệ', 400);
    product.categoryId = categoryId;
  }
  if (condition !== undefined) product.condition = condition;
  if (transactionType !== undefined) product.transactionType = transactionType;
  if (exchangePreference !== undefined) product.exchangePreference = exchangePreference.trim();
  if (location !== undefined) product.location = location.trim();

  if (product.transactionType === TRANSACTION_TYPES.EXCHANGE_ONLY) {
    product.price = 0;
  } else if (price !== undefined) {
    if (Number(price) <= 0) throw new AppError('Giá bán phải lớn hơn 0', 400);
    product.price = Number(price);
  }

  if (req.files && req.files.length > 0) {
    product.images = req.files.map((f) => `/uploads/products/${f.filename}`);
  }

  await product.save();
  res.json({
    success: true,
    message: 'Cập nhật sản phẩm thành công',
    data: product
  });
});

const toggleProductStatus = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new AppError('Không tìm thấy sản phẩm', 404);
  }
  if (product.sellerId.toString() !== req.user._id.toString()) {
    throw new AppError('Bạn không có quyền thay đổi trạng thái sản phẩm này', 403);
  }

  if (product.status === PRODUCT_STATUS.AVAILABLE) {
    product.status = PRODUCT_STATUS.HIDDEN;
  } else if (product.status === PRODUCT_STATUS.HIDDEN) {
    product.status = PRODUCT_STATUS.AVAILABLE;
  } else {
    throw new AppError('Không thể ẩn/hiện sản phẩm đang giao dịch hoặc đã hoàn thành', 400);
  }

  await product.save();
  res.json({
    success: true,
    message: product.status === PRODUCT_STATUS.HIDDEN ? 'Đã ẩn sản phẩm' : 'Đã hiển thị lại sản phẩm',
    data: product
  });
});

const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new AppError('Không tìm thấy sản phẩm', 404);
  }
  if (product.sellerId.toString() !== req.user._id.toString()) {
    throw new AppError('Bạn không có quyền xóa sản phẩm này', 403);
  }
  if (product.status === PRODUCT_STATUS.IN_TRANSACTION) {
    throw new AppError('Không thể xóa sản phẩm đang trong giao dịch', 400);
  }

  await product.deleteOne();
  res.json({
    success: true,
    message: 'Đã xóa sản phẩm'
  });
});

module.exports = {
  getProducts,
  getMyProducts,
  getProductById,
  createProduct,
  updateProduct,
  toggleProductStatus,
  deleteProduct
};

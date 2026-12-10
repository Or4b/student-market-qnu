const express = require('express');
const router = express.Router();
const { optionalAuth } = require('../middleware/authMiddleware');
const {
  suggestListing,
  getSimilarProducts,
  getPersonalizedRecommendations,
  getAiMetrics
} = require('../controllers/aiController');

// Phân loại danh mục & dự báo giá bán thông minh khi đăng sản phẩm
router.post('/suggest-listing', suggestListing);

// Gợi ý sản phẩm tương tự (Content-Based Filtering)
router.get('/recommendations/product/:id', getSimilarProducts);

// Gợi ý cá nhân hóa "Dành cho bạn"
router.get('/recommendations/for-you', optionalAuth, getPersonalizedRecommendations);

// Xem chỉ số đánh giá định lượng mô hình AI
router.get('/metrics', getAiMetrics);

module.exports = router;

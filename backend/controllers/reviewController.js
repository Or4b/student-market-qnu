const Review = require('../models/Review');
const Order = require('../models/Order');
const { ORDER_STATUS } = require('../config/constants');
const { asyncHandler, isValidObjectId } = require('../utils/helpers');
const { AppError } = require('../middleware/errorMiddleware');
const { recalculateSellerReputation } = require('../services/reputationService');

const createReview = asyncHandler(async (req, res) => {
  const { orderId, rating, attitudeRating, accuracyRating, comment } = req.body;

  if (!isValidObjectId(orderId)) {
    throw new AppError('ID đơn hàng không hợp lệ', 400);
  }
  const numRating = Number(rating);
  if (!numRating || numRating < 1 || numRating > 5) {
    throw new AppError('Số sao đánh giá phải từ 1 đến 5', 400);
  }

  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError('Không tìm thấy đơn hàng', 404);
  }
  if (order.buyerId.toString() !== req.user._id.toString()) {
    throw new AppError('Chỉ người mua của đơn hàng mới được quyền đánh giá', 403);
  }
  if (order.sellerId.toString() === req.user._id.toString()) {
    throw new AppError('Bạn không thể tự đánh giá chính mình', 400);
  }
  if (order.status !== ORDER_STATUS.COMPLETED) {
    throw new AppError('Chỉ được đánh giá sau khi đơn hàng đã hoàn thành', 400);
  }
  if (order.isReviewed) {
    throw new AppError('Đơn hàng này đã được đánh giá trước đó', 409);
  }

  const existing = await Review.findOne({ orderId: order._id });
  if (existing) {
    throw new AppError('Mỗi giao dịch chỉ được đánh giá một lần', 409);
  }

  const review = await Review.create({
    orderId: order._id,
    reviewerId: req.user._id,
    sellerId: order.sellerId,
    rating: numRating,
    attitudeRating: Number(attitudeRating) || numRating,
    accuracyRating: Number(accuracyRating) || numRating,
    comment: (comment || '').trim()
  });

  order.isReviewed = true;
  await order.save();

  const updatedReputation = await recalculateSellerReputation(order.sellerId);

  res.status(201).json({
    success: true,
    message: 'Gửi đánh giá người bán thành công',
    data: { review, reputation: updatedReputation }
  });
});

const getSellerReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ sellerId: req.params.sellerId })
    .populate('reviewerId', 'fullName avatar university')
    .sort({ createdAt: -1 });

  res.json({ success: true, data: reviews });
});

module.exports = {
  createReview,
  getSellerReviews
};

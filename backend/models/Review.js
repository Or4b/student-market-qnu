const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true // Mỗi đơn hàng chỉ được đánh giá tối đa 1 lần
    },
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    rating: {
      type: Number,
      required: [true, 'Vui lòng chọn số sao đánh giá'],
      min: 1,
      max: 5
    },
    attitudeRating: {
      type: Number,
      min: 1,
      max: 5,
      default: 5
    },
    accuracyRating: {
      type: Number,
      min: 1,
      max: 5,
      default: 5
    },
    comment: {
      type: String,
      trim: true,
      maxlength: [500, 'Nhận xét tối đa 500 ký tự'],
      default: ''
    }
  },
  { timestamps: true }
);

reviewSchema.index({ sellerId: 1, createdAt: -1 });

module.exports = mongoose.model('Review', reviewSchema);

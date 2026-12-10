const mongoose = require('mongoose');
const { ORDER_STATUS } = require('../config/constants');

const orderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    // Snapshot thông tin tại thời điểm đặt hàng để bảo toàn lịch sử đơn
    title: { type: String, required: true },
    price: { type: Number, required: true },
    image: { type: String, required: true }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderCode: {
      type: String,
      required: true,
      unique: true
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Đơn hàng phải có ít nhất 1 sản phẩm'
      }
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0
    },
    contactName: {
      type: String,
      required: [true, 'Tên người nhận không được để trống'],
      trim: true
    },
    contactPhone: {
      type: String,
      required: [true, 'Số điện thoại liên hệ không được để trống'],
      trim: true
    },
    shippingAddress: {
      type: String,
      required: [true, 'Địa điểm nhận hàng không được để trống'],
      trim: true
    },
    note: {
      type: String,
      trim: true,
      default: ''
    },
    status: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.PENDING
    },
    cancelledBy: {
      type: String,
      enum: ['buyer', 'seller', null],
      default: null
    },
    cancelReason: {
      type: String,
      trim: true,
      default: ''
    },
    isReviewed: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

orderSchema.index({ buyerId: 1, createdAt: -1 });
orderSchema.index({ sellerId: 1, createdAt: -1 });
orderSchema.index({ status: 1 });

module.exports = mongoose.model('Order', orderSchema);

const mongoose = require('mongoose');
const { EXCHANGE_STATUS } = require('../config/constants');

const exchangeRequestSchema = new mongoose.Schema(
  {
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    receiverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    targetProductId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    offeredProductId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    message: {
      type: String,
      trim: true,
      maxlength: [500, 'Lời nhắn tối đa 500 ký tự'],
      default: ''
    },
    status: {
      type: String,
      enum: Object.values(EXCHANGE_STATUS),
      default: EXCHANGE_STATUS.PENDING
    }
  },
  { timestamps: true }
);

exchangeRequestSchema.index({ senderId: 1, createdAt: -1 });
exchangeRequestSchema.index({ receiverId: 1, createdAt: -1 });
exchangeRequestSchema.index({ targetProductId: 1, status: 1 });
exchangeRequestSchema.index({ offeredProductId: 1, status: 1 });

module.exports = mongoose.model('ExchangeRequest', exchangeRequestSchema);

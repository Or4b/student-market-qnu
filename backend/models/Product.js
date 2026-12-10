const mongoose = require('mongoose');
const {
  PRODUCT_CONDITIONS,
  TRANSACTION_TYPES,
  PRODUCT_STATUS
} = require('../config/constants');

const productSchema = new mongoose.Schema(
  {
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Danh mục không được để trống']
    },
    title: {
      type: String,
      required: [true, 'Tên sản phẩm không được để trống'],
      trim: true,
      minlength: [3, 'Tên sản phẩm tối thiểu 3 ký tự'],
      maxlength: [150, 'Tên sản phẩm tối đa 150 ký tự']
    },
    description: {
      type: String,
      required: [true, 'Mô tả sản phẩm không được để trống'],
      trim: true,
      maxlength: [2000, 'Mô tả tối đa 2000 ký tự']
    },
    price: {
      type: Number,
      default: 0,
      min: [0, 'Giá bán không được âm']
    },
    condition: {
      type: String,
      enum: Object.values(PRODUCT_CONDITIONS),
      required: [true, 'Tình trạng sản phẩm không được để trống']
    },
    transactionType: {
      type: String,
      enum: Object.values(TRANSACTION_TYPES),
      required: [true, 'Hình thức giao dịch không được để trống']
    },
    exchangePreference: {
      type: String,
      trim: true,
      maxlength: [300, 'Mô tả mong muốn trao đổi tối đa 300 ký tự'],
      default: ''
    },
    images: {
      type: [String],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Sản phẩm phải có ít nhất 1 hình ảnh'
      }
    },
    status: {
      type: String,
      enum: Object.values(PRODUCT_STATUS),
      default: PRODUCT_STATUS.AVAILABLE
    },
    location: {
      type: String,
      trim: true,
      default: 'Khu vực ĐH Quy Nhơn (170 An Dương Vương)'
    },
    views: {
      type: Number,
      default: 0
    },
    isFeatured: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

// Index phục vụ tìm kiếm, lọc và sắp xếp hiệu năng cao
productSchema.index({ title: 'text', description: 'text' });
productSchema.index({ categoryId: 1, status: 1 });
productSchema.index({ sellerId: 1, status: 1 });
productSchema.index({ price: 1 });
productSchema.index({ transactionType: 1 });
productSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Product', productSchema);

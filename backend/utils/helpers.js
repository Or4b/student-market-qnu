const mongoose = require('mongoose');

/**
 * Kiểm tra chuỗi có phải là MongoDB ObjectId hợp lệ không.
 */
const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

/**
 * Wrapper bắt lỗi cho async controller để chuyển tiếp sang errorHandler.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

/**
 * Tạo mã đơn hàng ngắn gọn, dễ đọc cho sinh viên (VD: SM-20261206-A1B2).
 */
const generateOrderCode = () => {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `SM-${dateStr}-${randomPart}`;
};

/**
 * Chuyển chuỗi tiếng Việt có dấu thành slug không dấu.
 */
const slugify = (text) => {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
};

module.exports = {
  isValidObjectId,
  asyncHandler,
  generateOrderCode,
  slugify
};

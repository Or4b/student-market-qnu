const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ROLES } = require('../config/constants');
const { isValidObjectId } = require('../utils/helpers');
const { AppError } = require('./errorMiddleware');

/**
 * Middleware xác thực JWT.
 * Kiểm tra token từ header Authorization: Bearer <token>,
 * giải mã và gắn thông tin user vào req.user.
 */
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Vui lòng đăng nhập để tiếp tục', 401));
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id).select('-passwordHash');
    if (!user) {
      return next(new AppError('Tài khoản không tồn tại hoặc đã bị xóa', 401));
    }

    if (user.isLocked) {
      return next(new AppError('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên', 403));
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return next(new AppError('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại', 401));
    }
    return next(new AppError('Token xác thực không hợp lệ', 401));
  }
};

/**
 * Middleware phân quyền chỉ cho phép Admin truy cập.
 * Phải dùng sau middleware protect.
 */
const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== ROLES.ADMIN) {
    return next(new AppError('Bạn không có quyền truy cập chức năng quản trị', 403));
  }
  next();
};

/**
 * Middleware phân quyền chỉ cho phép Sinh viên (role = user) thực hiện giao dịch.
 * Tài khoản Admin chỉ dùng để quản trị & kiểm duyệt, không tham gia mua bán/đăng tin/trao đổi.
 */
const userOnly = (req, res, next) => {
  if (!req.user || req.user.role !== ROLES.USER) {
    return next(
      new AppError('Tài khoản Quản trị viên chỉ dùng để quản trị hệ thống, không thực hiện mua bán hoặc trao đổi', 403)
    );
  }
  next();
};

/**
 * Middleware kiểm tra tham số :id (hoặc tên param chỉ định) có phải ObjectId hợp lệ không.
 */
const validateObjectId = (paramName = 'id') => (req, res, next) => {
  const id = req.params[paramName];
  if (!isValidObjectId(id)) {
    return next(new AppError(`Tham số ${paramName} không đúng định dạng ID`, 400));
  }
  next();
};

/**
 * Middleware xác thực tùy chọn (dùng cho các API công khai có hỗ trợ cá nhân hóa như AI gợi ý).
 * Nếu có token hợp lệ thì gắn req.user, nếu không vẫn cho đi tiếp mà không báo lỗi 401.
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-passwordHash');
      if (user && !user.isLocked) {
        req.user = user;
      }
    }
  } catch (err) {
    // Bỏ qua lỗi token đối với optionalAuth
  }
  next();
};

module.exports = {
  protect,
  optionalAuth,
  adminOnly,
  userOnly,
  validateObjectId
};

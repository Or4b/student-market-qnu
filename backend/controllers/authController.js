const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ROLES } = require('../config/constants');
const { asyncHandler } = require('../utils/helpers');
const { AppError } = require('../middleware/errorMiddleware');

const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

const sanitizeUser = (user) => ({
  _id: user._id,
  fullName: user.fullName,
  email: user.email,
  phone: user.phone,
  studentId: user.studentId,
  university: user.university,
  address: user.address,
  bio: user.bio,
  avatar: user.avatar,
  role: user.role,
  isLocked: user.isLocked,
  reputation: user.reputation,
  createdAt: user.createdAt
});

const register = asyncHandler(async (req, res) => {
  const { fullName, email, password, phone, studentId, university, address } = req.body;

  if (!fullName || !email || !password) {
    throw new AppError('Vui lòng nhập đầy đủ họ tên, email và mật khẩu', 400);
  }
  if (password.length < 6) {
    throw new AppError('Mật khẩu phải có ít nhất 6 ký tự', 400);
  }

  const existing = await User.findOne({ email: email.toLowerCase().trim() });
  if (existing) {
    throw new AppError('Email này đã được đăng ký', 409);
  }

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    fullName: fullName.trim(),
    email: email.toLowerCase().trim(),
    passwordHash,
    phone: (phone || '').trim(),
    studentId: (studentId || '').trim(),
    university: (university || '').trim(),
    address: (address || '').trim(),
    role: ROLES.USER
  });

  const token = generateToken(user);
  res.status(201).json({
    success: true,
    message: 'Đăng ký tài khoản thành công',
    data: {
      token,
      user: sanitizeUser(user)
    }
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    throw new AppError('Vui lòng nhập email và mật khẩu', 400);
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');
  if (!user) {
    throw new AppError('Email hoặc mật khẩu không chính xác', 401);
  }

  if (user.isLocked) {
    throw new AppError('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Admin', 403);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError('Email hoặc mật khẩu không chính xác', 401);
  }

  const token = generateToken(user);
  res.json({
    success: true,
    message: 'Đăng nhập thành công',
    data: {
      token,
      user: sanitizeUser(user)
    }
  });
});

const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: sanitizeUser(req.user)
  });
});

module.exports = {
  register,
  login,
  getMe
};

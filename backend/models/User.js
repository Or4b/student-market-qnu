const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { ROLES, REPUTATION_TIERS } = require('../config/constants');

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Họ tên không được để trống'],
      trim: true,
      minlength: [2, 'Họ tên tối thiểu 2 ký tự'],
      maxlength: [80, 'Họ tên tối đa 80 ký tự']
    },
    email: {
      type: String,
      required: [true, 'Email không được để trống'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Email không đúng định dạng']
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    phone: {
      type: String,
      trim: true,
      default: ''
    },
    studentId: {
      type: String,
      trim: true,
      default: ''
    },
    university: {
      type: String,
      trim: true,
      default: ''
    },
    address: {
      type: String,
      trim: true,
      default: ''
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [300, 'Giới thiệu tối đa 300 ký tự'],
      default: ''
    },
    avatar: {
      type: String,
      default: '/assets/images/default-avatar.svg'
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.USER
    },
    lastNotifSeenAt: {
      type: Date,
      default: null
    },
    isLocked: {
      type: Boolean,
      default: false
    },
    // Cache chỉ số uy tín được tính lại từ dữ liệu thực tế (Order, ExchangeRequest, Review)
    reputation: {
      averageRating: { type: Number, default: 0 },
      totalReviews: { type: Number, default: 0 },
      completedTransactions: { type: Number, default: 0 },
      completionRate: { type: Number, default: 0 },
      positiveReviews: { type: Number, default: 0 },
      tier: {
        type: String,
        enum: Object.values(REPUTATION_TIERS),
        default: REPUTATION_TIERS.NEW
      }
    }
  },
  { timestamps: true }
);

userSchema.index({ role: 1 });

userSchema.methods.comparePassword = async function (plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

userSchema.statics.hashPassword = async function (plainPassword) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plainPassword, salt);
};

module.exports = mongoose.model('User', userSchema);

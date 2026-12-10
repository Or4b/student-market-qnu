const User = require('../models/User');
const Product = require('../models/Product');
const Review = require('../models/Review');
const Order = require('../models/Order');
const ExchangeRequest = require('../models/ExchangeRequest');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const { PRODUCT_STATUS, ORDER_STATUS, EXCHANGE_STATUS } = require('../config/constants');
const { asyncHandler } = require('../utils/helpers');
const { AppError } = require('../middleware/errorMiddleware');

const updateProfile = asyncHandler(async (req, res) => {
  const { fullName, phone, studentId, university, address, bio } = req.body;
  const updates = {};

  if (fullName !== undefined) {
    if (fullName.trim().length < 2) {
      throw new AppError('Họ tên phải có ít nhất 2 ký tự', 400);
    }
    updates.fullName = fullName.trim();
  }
  if (phone !== undefined) updates.phone = phone.trim();
  if (studentId !== undefined) updates.studentId = studentId.trim();
  if (university !== undefined) updates.university = university.trim();
  if (address !== undefined) updates.address = address.trim();
  if (bio !== undefined) updates.bio = bio.trim();

  if (req.file) {
    updates.avatar = `/uploads/avatars/${req.file.filename}`;
  }

  const updatedUser = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true
  }).select('-passwordHash');

  res.json({
    success: true,
    message: 'Cập nhật hồ sơ thành công',
    data: updatedUser
  });
});

const getSellerProfile = asyncHandler(async (req, res) => {
  const seller = await User.findById(req.params.id).select(
    'fullName avatar university studentId address bio reputation createdAt isLocked'
  );
  if (!seller) {
    throw new AppError('Không tìm thấy người bán', 404);
  }

  const [products, reviews] = await Promise.all([
    Product.find({ sellerId: seller._id, status: PRODUCT_STATUS.AVAILABLE })
      .populate('categoryId', 'name slug icon')
      .sort({ createdAt: -1 }),
    Review.find({ sellerId: seller._id })
      .populate('reviewerId', 'fullName avatar')
      .sort({ createdAt: -1 })
      .limit(10)
  ]);

  res.json({
    success: true,
    data: {
      seller,
      products,
      reviews
    }
  });
});

/**
 * GET /api/users/notifications
 * Tổng hợp thông báo theo thời gian thực cho sinh viên:
 * - Tin nhắn chưa đọc
 * - Đề nghị trao đổi đang chờ phản hồi
 * - Đơn khách đặt mới chờ xác nhận
 * - Đơn mua đã hoàn thành nhưng chưa đánh giá người bán
 */
const getNotifications = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const userConvs = await Conversation.find({ participants: userId }).select('_id').lean();
  const convIds = userConvs.map((c) => c._id);

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    unreadMessagesCount,
    latestUnreadMessages,
    pendingExchanges,
    pendingOrders,
    unreviewedOrders,
    recentReceivedReviews
  ] = await Promise.all([
    convIds.length
      ? Message.countDocuments({
          conversationId: { $in: convIds },
          senderId: { $ne: userId },
          isRead: false
        })
      : 0,
    convIds.length
      ? Message.find({
          conversationId: { $in: convIds },
          senderId: { $ne: userId },
          isRead: false
        })
          .populate('senderId', 'fullName')
          .sort({ createdAt: -1 })
          .limit(4)
          .lean()
      : [],
    ExchangeRequest.find({ receiverId: userId, status: EXCHANGE_STATUS.PENDING })
      .populate('senderId', 'fullName')
      .populate('targetProductId', 'title')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    Order.find({ sellerId: userId, status: ORDER_STATUS.PENDING })
      .populate('buyerId', 'fullName')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    Order.find({ buyerId: userId, status: ORDER_STATUS.COMPLETED, isReviewed: false })
      .populate('sellerId', 'fullName')
      .sort({ updatedAt: -1 })
      .limit(5)
      .lean(),
    Review.find({ sellerId: userId, createdAt: { $gte: sevenDaysAgo } })
      .populate('reviewerId', 'fullName')
      .sort({ createdAt: -1 })
      .limit(4)
      .lean()
  ]);

  const items = [];

  latestUnreadMessages.forEach((m) => {
    const snippet = m.content.length > 48 ? `${m.content.slice(0, 46)}…` : m.content;
    items.push({
      type: 'message',
      icon: '💬',
      title: `Tin nhắn mới từ ${m.senderId?.fullName || 'Sinh viên'}`,
      text: snippet,
      url: `/messages.html?conversationId=${m.conversationId}`,
      createdAt: m.createdAt
    });
  });

  pendingExchanges.forEach((ex) => {
    items.push({
      type: 'exchange',
      icon: '🔄',
      title: 'Đề nghị trao đổi mới',
      text: `${ex.senderId?.fullName || 'Sinh viên'} muốn đổi lấy "${ex.targetProductId?.title || 'sản phẩm'}"`,
      url: '/exchanges.html',
      createdAt: ex.createdAt
    });
  });

  pendingOrders.forEach((o) => {
    items.push({
      type: 'order',
      icon: '🧾',
      title: `Đơn hàng mới ${o.orderCode}`,
      text: `${o.buyerId?.fullName || 'Khách'} vừa đặt mua sản phẩm của bạn — cần xác nhận`,
      url: '/my-orders.html?tab=selling',
      createdAt: o.createdAt
    });
  });

  unreviewedOrders.forEach((o) => {
    items.push({
      type: 'review',
      icon: '⭐',
      title: `Đánh giá đơn ${o.orderCode}`,
      text: `Giao dịch với ${o.sellerId?.fullName || 'người bán'} đã hoàn thành — hãy gửi đánh giá!`,
      url: '/my-orders.html?tab=buying',
      createdAt: o.updatedAt || o.createdAt
    });
  });

  recentReceivedReviews.forEach((rv) => {
    const cmt = rv.comment ? ` — "${rv.comment.slice(0, 40)}${rv.comment.length > 40 ? '…' : ''}"` : '';
    items.push({
      type: 'received_review',
      icon: '🌟',
      title: `${rv.reviewerId?.fullName || 'Người mua'} đã đánh giá bạn ${rv.rating}★`,
      text: `Xem chi tiết nhận xét trong Hồ sơ cá nhân${cmt}`,
      url: '/profile.html#my-reviews',
      createdAt: rv.createdAt
    });
  });

  items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  // So sánh với mốc thời gian người dùng mở chuông thông báo lần gần nhất (lastNotifSeenAt)
  // Những thông báo cũ hơn mốc này được xem là "đã xem" (không còn hiện chấm đỏ trên chuông 🔔)
  const seenAt = req.user.lastNotifSeenAt ? new Date(req.user.lastNotifSeenAt).getTime() : 0;
  const annotatedItems = items.slice(0, 12).map((it) => {
    const ts = new Date(it.createdAt).getTime();
    const isUnread = ts > seenAt;
    return { ...it, isUnread };
  });

  const unreadBellCount = annotatedItems.filter((it) => it.isUnread).length;

  const counts = {
    messages: unreadMessagesCount,
    exchanges: pendingExchanges.length,
    orders: pendingOrders.length,
    reviews: unreviewedOrders.length,
    receivedReviews: recentReceivedReviews.length,
    total: unreadBellCount
  };

  res.json({
    success: true,
    data: {
      counts,
      items: annotatedItems
    }
  });
});

/**
 * PATCH /api/users/notifications/read
 * Đánh dấu đã xem tất cả thông báo trên chuông 🔔 (lưu mốc thời gian lastNotifSeenAt)
 */
const markNotificationsRead = asyncHandler(async (req, res) => {
  const now = new Date();
  await User.findByIdAndUpdate(req.user._id, { lastNotifSeenAt: now });
  res.json({
    success: true,
    message: 'Đã đánh dấu đã xem thông báo',
    data: { lastNotifSeenAt: now }
  });
});

module.exports = {
  updateProfile,
  getSellerProfile,
  getNotifications,
  markNotificationsRead
};

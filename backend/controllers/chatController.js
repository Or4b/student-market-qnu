const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Product = require('../models/Product');
const User = require('../models/User');
const { asyncHandler, isValidObjectId } = require('../utils/helpers');
const { AppError } = require('../middleware/errorMiddleware');

const getConversations = asyncHandler(async (req, res) => {
  const conversations = await Conversation.find({
    participants: req.user._id
  })
    .populate('participants', 'fullName avatar university')
    .populate('productId', 'title price images status')
    .sort({ lastMessageAt: -1 });

  res.json({ success: true, data: conversations });
});

const createOrGetConversation = asyncHandler(async (req, res) => {
  const { recipientId, productId } = req.body;
  if (!isValidObjectId(recipientId)) {
    throw new AppError('ID người nhận không hợp lệ', 400);
  }
  if (recipientId === req.user._id.toString()) {
    throw new AppError('Bạn không thể tự nhắn tin với chính mình', 400);
  }

  const recipient = await User.findById(recipientId);
  if (!recipient) {
    throw new AppError('Người dùng không tồn tại', 404);
  }
  if (recipient.role === 'admin') {
    throw new AppError('Không thể mở hộp thoại mua bán với tài khoản Quản trị viên', 400);
  }
  if (recipient.isLocked) {
    throw new AppError('Tài khoản người nhận hiện đang bị khóa', 403);
  }

  let validProductId = null;
  if (productId) {
    if (!isValidObjectId(productId)) throw new AppError('ID sản phẩm không hợp lệ', 400);
    const prod = await Product.findById(productId);
    if (prod) validProductId = prod._id;
  }

  const query = {
    participants: { $all: [req.user._id, recipientId] }
  };
  if (validProductId) {
    query.productId = validProductId;
  }

  let conversation = await Conversation.findOne(query)
    .populate('participants', 'fullName avatar university')
    .populate('productId', 'title price images status');

  if (!conversation) {
    const created = await Conversation.create({
      participants: [req.user._id, recipientId],
      productId: validProductId
    });
    conversation = await Conversation.findById(created._id)
      .populate('participants', 'fullName avatar university')
      .populate('productId', 'title price images status');
  }

  res.json({ success: true, data: conversation });
});

const getMessages = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id);
  if (!conversation) {
    throw new AppError('Không tìm thấy cuộc trò chuyện', 404);
  }

  const isParticipant = conversation.participants.some(
    (p) => p.toString() === req.user._id.toString()
  );
  if (!isParticipant) {
    throw new AppError('Bạn không có quyền đọc cuộc trò chuyện này', 403);
  }

  // Đánh dấu đã đọc các tin nhắn do người kia gửi
  await Message.updateMany(
    {
      conversationId: conversation._id,
      senderId: { $ne: req.user._id },
      isRead: false
    },
    { isRead: true }
  );

  const messages = await Message.find({ conversationId: conversation._id })
    .populate('senderId', 'fullName avatar')
    .sort({ createdAt: 1 });

  res.json({ success: true, data: messages });
});

const sendMessage = asyncHandler(async (req, res) => {
  const { content } = req.body;
  if (!content || !content.trim()) {
    throw new AppError('Nội dung tin nhắn không được để trống', 400);
  }

  const conversation = await Conversation.findById(req.params.id);
  if (!conversation) {
    throw new AppError('Không tìm thấy cuộc trò chuyện', 404);
  }

  const isParticipant = conversation.participants.some(
    (p) => p.toString() === req.user._id.toString()
  );
  if (!isParticipant) {
    throw new AppError('Bạn không có quyền gửi tin nhắn vào cuộc trò chuyện này', 403);
  }

  const message = await Message.create({
    conversationId: conversation._id,
    senderId: req.user._id,
    content: content.trim()
  });

  conversation.lastMessage = content.trim();
  conversation.lastMessageAt = new Date();
  await conversation.save();

  const populatedMessage = await Message.findById(message._id).populate('senderId', 'fullName avatar');
  res.status(201).json({ success: true, data: populatedMessage });
});

module.exports = {
  getConversations,
  createOrGetConversation,
  getMessages,
  sendMessage
};

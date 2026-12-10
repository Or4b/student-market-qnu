const ExchangeRequest = require('../models/ExchangeRequest');
const { asyncHandler, isValidObjectId } = require('../utils/helpers');
const { AppError } = require('../middleware/errorMiddleware');
const exchangeService = require('../services/exchangeService');

const createExchange = asyncHandler(async (req, res) => {
  const { targetProductId, offeredProductId, message } = req.body;
  if (!isValidObjectId(targetProductId) || !isValidObjectId(offeredProductId)) {
    throw new AppError('ID sản phẩm không hợp lệ', 400);
  }
  const created = await exchangeService.createExchangeRequest(req.user._id, {
    targetProductId,
    offeredProductId,
    message
  });

  res.status(201).json({
    success: true,
    message: 'Đã gửi đề nghị trao đổi thành công',
    data: created
  });
});

const getSentExchanges = asyncHandler(async (req, res) => {
  const requests = await ExchangeRequest.find({ senderId: req.user._id })
    .populate('receiverId', 'fullName avatar university reputation')
    .populate('targetProductId', 'title images price condition status')
    .populate('offeredProductId', 'title images price condition status')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: requests });
});

const getReceivedExchanges = asyncHandler(async (req, res) => {
  const requests = await ExchangeRequest.find({ receiverId: req.user._id })
    .populate('senderId', 'fullName avatar university reputation')
    .populate('targetProductId', 'title images price condition status')
    .populate('offeredProductId', 'title images price condition status')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: requests });
});

const updateStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const updated = await exchangeService.updateExchangeStatus(req.params.id, req.user._id, status);
  res.json({
    success: true,
    message: 'Cập nhật trạng thái trao đổi thành công',
    data: updated
  });
});

module.exports = {
  createExchange,
  getSentExchanges,
  getReceivedExchanges,
  updateStatus
};

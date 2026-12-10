const Order = require('../models/Order');
const { asyncHandler } = require('../utils/helpers');
const { AppError } = require('../middleware/errorMiddleware');
const orderService = require('../services/orderService');

const createOrder = asyncHandler(async (req, res) => {
  const orders = await orderService.createOrdersFromCart(req.user._id, req.body);
  res.status(201).json({
    success: true,
    message: `Đặt hàng thành công (${orders.length} đơn hàng)`,
    data: orders
  });
});

const getBuyingOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ buyerId: req.user._id })
    .populate('sellerId', 'fullName avatar phone university')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: orders });
});

const getSellingOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ sellerId: req.user._id })
    .populate('buyerId', 'fullName avatar phone university')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: orders });
});

const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate('buyerId', 'fullName avatar phone university')
    .populate('sellerId', 'fullName avatar phone university');

  if (!order) {
    throw new AppError('Không tìm thấy đơn hàng', 404);
  }

  const userId = req.user._id.toString();
  if (order.buyerId._id.toString() !== userId && order.sellerId._id.toString() !== userId && req.user.role !== 'admin') {
    throw new AppError('Bạn không có quyền xem đơn hàng này', 403);
  }

  res.json({ success: true, data: order });
});

const updateStatus = asyncHandler(async (req, res) => {
  const { status, cancelReason } = req.body;
  const order = await orderService.updateOrderStatus(req.params.id, req.user._id, status, cancelReason);
  res.json({
    success: true,
    message: 'Cập nhật trạng thái đơn hàng thành công',
    data: order
  });
});

module.exports = {
  createOrder,
  getBuyingOrders,
  getSellingOrders,
  getOrderById,
  updateStatus
};

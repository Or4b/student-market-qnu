const Cart = require('../models/Cart');
const Order = require('../models/Order');
const Product = require('../models/Product');
const ExchangeRequest = require('../models/ExchangeRequest');
const { ORDER_STATUS, PRODUCT_STATUS, TRANSACTION_TYPES, EXCHANGE_STATUS } = require('../config/constants');
const { generateOrderCode } = require('../utils/helpers');
const { AppError } = require('../middleware/errorMiddleware');
const { recalculateSellerReputation } = require('./reputationService');

/**
 * Tạo đơn hàng từ giỏ hàng hiện tại của người mua.
 * - Kiểm tra tồn tại, quyền sở hữu và trạng thái khả dụng của từng sản phẩm.
 * - Tách đơn hàng tự động theo từng người bán.
 * - Khóa sản phẩm nguyên tử (available -> in_transaction) để chống đặt trùng.
 */
const createOrdersFromCart = async (buyerId, shippingInfo) => {
  const { contactName, contactPhone, shippingAddress, note = '' } = shippingInfo;
  if (!contactName || !contactPhone || !shippingAddress) {
    throw new AppError('Vui lòng nhập đầy đủ tên, số điện thoại và địa điểm nhận hàng', 400);
  }

  const cart = await Cart.findOne({ userId: buyerId }).populate('items.productId');
  if (!cart || cart.items.length === 0) {
    throw new AppError('Giỏ hàng của bạn đang trống', 400);
  }

  const products = [];
  for (const item of cart.items) {
    const prod = item.productId;
    if (!prod) {
      throw new AppError('Có sản phẩm trong giỏ hàng không còn tồn tại', 400);
    }
    if (prod.sellerId.toString() === buyerId.toString()) {
      throw new AppError(`Bạn không thể tự mua sản phẩm "${prod.title}" của chính mình`, 400);
    }
    if (prod.transactionType === TRANSACTION_TYPES.EXCHANGE_ONLY) {
      throw new AppError(`Sản phẩm "${prod.title}" chỉ hỗ trợ trao đổi, không thể đặt mua`, 400);
    }
    if (prod.status !== PRODUCT_STATUS.AVAILABLE) {
      throw new AppError(`Sản phẩm "${prod.title}" đã được đặt hoặc không còn khả dụng`, 409);
    }
    products.push(prod);
  }

  // Khóa nguyên tử từng sản phẩm; nếu thất bại thì hoàn tác các sản phẩm đã khóa trước đó
  const lockedProductIds = [];
  try {
    for (const prod of products) {
      const updated = await Product.findOneAndUpdate(
        { _id: prod._id, status: PRODUCT_STATUS.AVAILABLE },
        { status: PRODUCT_STATUS.IN_TRANSACTION },
        { new: true }
      );
      if (!updated) {
        throw new AppError(`Sản phẩm "${prod.title}" vừa có người khác đặt mua`, 409);
      }
      lockedProductIds.push(prod._id);
    }
  } catch (err) {
    if (lockedProductIds.length > 0) {
      await Product.updateMany(
        { _id: { $in: lockedProductIds } },
        { status: PRODUCT_STATUS.AVAILABLE }
      );
    }
    throw err;
  }

  // Nhóm sản phẩm theo sellerId để tách đơn hàng
  const groupedBySeller = new Map();
  for (const prod of products) {
    const key = prod.sellerId.toString();
    if (!groupedBySeller.has(key)) {
      groupedBySeller.set(key, []);
    }
    groupedBySeller.get(key).push(prod);
  }

  const createdOrders = [];
  for (const [sellerId, sellerProducts] of groupedBySeller.entries()) {
    const orderItems = sellerProducts.map((p) => ({
      productId: p._id,
      title: p.title,
      price: p.price,
      image: p.images[0]
    }));
    const totalAmount = sellerProducts.reduce((sum, p) => sum + p.price, 0);

    const order = await Order.create({
      orderCode: generateOrderCode(),
      buyerId,
      sellerId,
      items: orderItems,
      totalAmount,
      contactName: contactName.trim(),
      contactPhone: contactPhone.trim(),
      shippingAddress: shippingAddress.trim(),
      note: note.trim(),
      status: ORDER_STATUS.PENDING
    });
    createdOrders.push(order);
  }

  cart.items = [];
  await cart.save();

  return createdOrders;
};

/**
 * Cập nhật trạng thái đơn hàng theo đúng vai trò và quy tắc chuyển trạng thái.
 */
const updateOrderStatus = async (orderId, userId, nextStatus, cancelReason = '') => {
  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError('Không tìm thấy đơn hàng', 404);
  }

  const isBuyer = order.buyerId.toString() === userId.toString();
  const isSeller = order.sellerId.toString() === userId.toString();

  if (!isBuyer && !isSeller) {
    throw new AppError('Bạn không có quyền thao tác trên đơn hàng này', 403);
  }

  const productIds = order.items.map((item) => item.productId);

  if (nextStatus === ORDER_STATUS.CONFIRMED) {
    if (!isSeller) throw new AppError('Chỉ người bán mới có quyền xác nhận đơn hàng', 403);
    if (order.status !== ORDER_STATUS.PENDING) {
      throw new AppError('Chỉ có thể xác nhận đơn hàng đang chờ xử lý', 400);
    }
    order.status = ORDER_STATUS.CONFIRMED;
    await order.save();
    return order;
  }

  if (nextStatus === ORDER_STATUS.COMPLETED) {
    if (!isSeller) throw new AppError('Chỉ người bán mới có quyền hoàn thành đơn hàng', 403);
    if (order.status !== ORDER_STATUS.CONFIRMED) {
      throw new AppError('Đơn hàng cần được xác nhận trước khi hoàn thành', 400);
    }
    order.status = ORDER_STATUS.COMPLETED;
    await order.save();

    await Product.updateMany(
      { _id: { $in: productIds } },
      { status: PRODUCT_STATUS.SOLD }
    );
    // Tự động từ chối các đề nghị trao đổi đang chờ liên quan đến sản phẩm vừa bán
    await ExchangeRequest.updateMany(
      {
        status: EXCHANGE_STATUS.PENDING,
        $or: [
          { targetProductId: { $in: productIds } },
          { offeredProductId: { $in: productIds } }
        ]
      },
      { status: EXCHANGE_STATUS.REJECTED }
    );
    await recalculateSellerReputation(order.sellerId);
    return order;
  }

  if (nextStatus === ORDER_STATUS.CANCELLED) {
    if (order.status === ORDER_STATUS.COMPLETED || order.status === ORDER_STATUS.CANCELLED) {
      throw new AppError('Không thể hủy đơn hàng đã hoàn thành hoặc đã hủy trước đó', 400);
    }
    if (isBuyer && order.status !== ORDER_STATUS.PENDING) {
      throw new AppError('Bạn chỉ có thể hủy đơn khi người bán chưa xác nhận', 400);
    }

    order.status = ORDER_STATUS.CANCELLED;
    order.cancelledBy = isSeller ? 'seller' : 'buyer';
    order.cancelReason = cancelReason.trim();
    await order.save();

    // Mở lại sản phẩm để người khác có thể mua
    await Product.updateMany(
      { _id: { $in: productIds }, status: PRODUCT_STATUS.IN_TRANSACTION },
      { status: PRODUCT_STATUS.AVAILABLE }
    );

    if (isSeller) {
      await recalculateSellerReputation(order.sellerId);
    }
    return order;
  }

  throw new AppError('Trạng thái đơn hàng không hợp lệ', 400);
};

module.exports = {
  createOrdersFromCart,
  updateOrderStatus
};

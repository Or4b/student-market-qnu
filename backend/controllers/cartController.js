const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { PRODUCT_STATUS, TRANSACTION_TYPES } = require('../config/constants');
const { asyncHandler, isValidObjectId } = require('../utils/helpers');
const { AppError } = require('../middleware/errorMiddleware');

const getCart = asyncHandler(async (req, res) => {
  let cart = await Cart.findOne({ userId: req.user._id }).populate({
    path: 'items.productId',
    populate: { path: 'sellerId', select: 'fullName avatar university' }
  });

  if (!cart) {
    cart = await Cart.create({ userId: req.user._id, items: [] });
  }

  // Lọc bỏ các product đã bị xóa hoàn toàn khỏi DB
  const validItems = cart.items.filter((item) => item.productId !== null);
  if (validItems.length !== cart.items.length) {
    cart.items = validItems.map((i) => ({ productId: i.productId._id, addedAt: i.addedAt }));
    await cart.save();
  }

  const formattedItems = validItems.map((item) => {
    const prod = item.productId;
    const isAvailable = prod.status === PRODUCT_STATUS.AVAILABLE;
    return {
      product: prod,
      isAvailable,
      unavailableReason: isAvailable ? '' : 'Sản phẩm đã được đặt hoặc không còn bán',
      addedAt: item.addedAt
    };
  });

  const totalAmount = formattedItems
    .filter((i) => i.isAvailable)
    .reduce((sum, i) => sum + i.product.price, 0);

  res.json({
    success: true,
    data: {
      items: formattedItems,
      totalAmount,
      count: formattedItems.length
    }
  });
});

const addToCart = asyncHandler(async (req, res) => {
  const { productId } = req.body;
  if (!isValidObjectId(productId)) {
    throw new AppError('ID sản phẩm không hợp lệ', 400);
  }

  const product = await Product.findById(productId);
  if (!product) {
    throw new AppError('Không tìm thấy sản phẩm', 404);
  }
  if (product.sellerId.toString() === req.user._id.toString()) {
    throw new AppError('Bạn không thể thêm sản phẩm của chính mình vào giỏ hàng', 400);
  }
  if (product.transactionType === TRANSACTION_TYPES.EXCHANGE_ONLY) {
    throw new AppError('Sản phẩm chỉ trao đổi không thể thêm vào giỏ hàng mua bán', 400);
  }
  if (product.status !== PRODUCT_STATUS.AVAILABLE) {
    throw new AppError('Sản phẩm này hiện không còn khả dụng', 409);
  }

  let cart = await Cart.findOne({ userId: req.user._id });
  if (!cart) {
    cart = new Cart({ userId: req.user._id, items: [] });
  }

  const exists = cart.items.some((item) => item.productId.toString() === productId);
  if (exists) {
    throw new AppError('Sản phẩm đồ cũ này đã có sẵn trong giỏ hàng của bạn (số lượng tối đa 1)', 409);
  }

  cart.items.push({ productId });
  await cart.save();

  res.status(201).json({
    success: true,
    message: 'Đã thêm sản phẩm vào giỏ hàng'
  });
});

const removeFromCart = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const cart = await Cart.findOne({ userId: req.user._id });
  if (!cart) {
    throw new AppError('Giỏ hàng trống', 404);
  }

  cart.items = cart.items.filter((item) => item.productId.toString() !== productId);
  await cart.save();

  res.json({
    success: true,
    message: 'Đã xóa sản phẩm khỏi giỏ hàng'
  });
});

module.exports = {
  getCart,
  addToCart,
  removeFromCart
};

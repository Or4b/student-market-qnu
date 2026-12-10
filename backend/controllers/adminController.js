const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const ExchangeRequest = require('../models/ExchangeRequest');
const Category = require('../models/Category');
const { PRODUCT_STATUS, ROLES } = require('../config/constants');
const { asyncHandler, slugify } = require('../utils/helpers');
const { AppError } = require('../middleware/errorMiddleware');

const getStats = asyncHandler(async (req, res) => {
  const [totalUsers, totalProducts, totalOrders, totalExchanges, completedOrders] = await Promise.all([
    User.countDocuments({ role: ROLES.USER }),
    Product.countDocuments(),
    Order.countDocuments(),
    ExchangeRequest.countDocuments(),
    Order.countDocuments({ status: 'completed' })
  ]);

  res.json({
    success: true,
    data: {
      totalUsers,
      totalProducts,
      totalOrders,
      totalExchanges,
      completedOrders
    }
  });
});

const getUsers = asyncHandler(async (req, res) => {
  const users = await User.find().select('-passwordHash').sort({ createdAt: -1 });
  res.json({ success: true, data: users });
});

const toggleLockUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('Không tìm thấy người dùng', 404);
  if (user.role === ROLES.ADMIN) {
    throw new AppError('Không thể khóa tài khoản Admin', 400);
  }

  user.isLocked = !user.isLocked;
  await user.save();

  // Khi khóa tài khoản vi phạm, tự động ẩn các sản phẩm đang còn hàng để tránh người khác mua nhầm
  let hiddenCount = 0;
  if (user.isLocked) {
    const result = await Product.updateMany(
      { sellerId: user._id, status: PRODUCT_STATUS.AVAILABLE },
      { status: PRODUCT_STATUS.HIDDEN }
    );
    hiddenCount = result.modifiedCount || 0;
  }

  res.json({
    success: true,
    message: user.isLocked
      ? `Đã khóa tài khoản người dùng${hiddenCount > 0 ? ` và tự động ẩn ${hiddenCount} sản phẩm đang đăng` : ''}`
      : 'Đã mở khóa tài khoản người dùng',
    data: { _id: user._id, isLocked: user.isLocked, hiddenProductsCount: hiddenCount }
  });
});

const getAdminProducts = asyncHandler(async (req, res) => {
  const products = await Product.find()
    .populate('sellerId', 'fullName email')
    .populate('categoryId', 'name')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: products });
});

const toggleHideProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError('Không tìm thấy sản phẩm', 404);

  if (product.status === PRODUCT_STATUS.HIDDEN) {
    product.status = PRODUCT_STATUS.AVAILABLE;
  } else if (product.status === PRODUCT_STATUS.AVAILABLE) {
    product.status = PRODUCT_STATUS.HIDDEN;
  } else {
    throw new AppError('Không thể ẩn sản phẩm đang giao dịch hoặc đã bán/đổi', 400);
  }

  await product.save();
  res.json({
    success: true,
    message: product.status === PRODUCT_STATUS.HIDDEN ? 'Đã ẩn sản phẩm vi phạm' : 'Đã khôi phục hiển thị sản phẩm',
    data: product
  });
});

const getAdminOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find()
    .populate('buyerId', 'fullName email')
    .populate('sellerId', 'fullName email')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: orders });
});

const getAdminExchanges = asyncHandler(async (req, res) => {
  const exchanges = await ExchangeRequest.find()
    .populate('senderId', 'fullName email')
    .populate('receiverId', 'fullName email')
    .populate('targetProductId', 'title')
    .populate('offeredProductId', 'title')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: exchanges });
});

const createCategory = asyncHandler(async (req, res) => {
  const { name, description, icon } = req.body;
  if (!name || !name.trim()) throw new AppError('Tên danh mục không được để trống', 400);

  const category = await Category.create({
    name: name.trim(),
    slug: slugify(name),
    description: (description || '').trim(),
    icon: (icon || '📦').trim()
  });

  res.status(201).json({ success: true, message: 'Tạo danh mục thành công', data: category });
});

const updateCategory = asyncHandler(async (req, res) => {
  const { name, description, icon, isActive } = req.body;
  const category = await Category.findById(req.params.id);
  if (!category) throw new AppError('Không tìm thấy danh mục', 404);

  if (name !== undefined) {
    category.name = name.trim();
    category.slug = slugify(name);
  }
  if (description !== undefined) category.description = description.trim();
  if (icon !== undefined) category.icon = icon.trim();
  if (isActive !== undefined) category.isActive = Boolean(isActive);

  await category.save();
  res.json({ success: true, message: 'Cập nhật danh mục thành công', data: category });
});

const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new AppError('Không tìm thấy danh mục', 404);
  }
  const productCount = await Product.countDocuments({ categoryId: req.params.id });
  if (productCount > 0) {
    throw new AppError('Không thể xóa danh mục đang có sản phẩm', 400);
  }
  await Category.findByIdAndDelete(req.params.id);
  res.json({ success: true, message: 'Đã xóa danh mục' });
});

module.exports = {
  getStats,
  getUsers,
  toggleLockUser,
  getAdminProducts,
  toggleHideProduct,
  getAdminOrders,
  getAdminExchanges,
  createCategory,
  updateCategory,
  deleteCategory
};

const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/adminController');
const { protect, adminOnly, validateObjectId } = require('../middleware/authMiddleware');

router.use(protect, adminOnly);

router.get('/stats', getStats);
router.get('/users', getUsers);
router.patch('/users/:id/lock', validateObjectId('id'), toggleLockUser);
router.get('/products', getAdminProducts);
router.patch('/products/:id/hide', validateObjectId('id'), toggleHideProduct);
router.get('/orders', getAdminOrders);
router.get('/exchanges', getAdminExchanges);
router.post('/categories', createCategory);
router.put('/categories/:id', validateObjectId('id'), updateCategory);
router.delete('/categories/:id', validateObjectId('id'), deleteCategory);

module.exports = router;

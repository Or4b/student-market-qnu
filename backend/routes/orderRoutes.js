const express = require('express');
const router = express.Router();
const {
  createOrder,
  getBuyingOrders,
  getSellingOrders,
  getOrderById,
  updateStatus
} = require('../controllers/orderController');
const { protect, userOnly, validateObjectId } = require('../middleware/authMiddleware');

router.use(protect, userOnly);
router.post('/', createOrder);
router.get('/buying', getBuyingOrders);
router.get('/selling', getSellingOrders);
router.get('/:id', validateObjectId('id'), getOrderById);
router.patch('/:id/status', validateObjectId('id'), updateStatus);

module.exports = router;

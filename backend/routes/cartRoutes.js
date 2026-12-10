const express = require('express');
const router = express.Router();
const { getCart, addToCart, removeFromCart } = require('../controllers/cartController');
const { protect, userOnly, validateObjectId } = require('../middleware/authMiddleware');

router.use(protect, userOnly);
router.get('/', getCart);
router.post('/items', addToCart);
router.delete('/items/:productId', validateObjectId('productId'), removeFromCart);

module.exports = router;

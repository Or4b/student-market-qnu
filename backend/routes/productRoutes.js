const express = require('express');
const router = express.Router();
const {
  getProducts,
  getMyProducts,
  getProductById,
  createProduct,
  updateProduct,
  toggleProductStatus,
  deleteProduct
} = require('../controllers/productController');
const { protect, userOnly, validateObjectId } = require('../middleware/authMiddleware');
const { uploadProductImages } = require('../middleware/uploadMiddleware');

router.get('/', getProducts);
router.get('/my', protect, userOnly, getMyProducts);
router.get('/:id', validateObjectId('id'), getProductById);
router.post('/', protect, userOnly, uploadProductImages.array('images', 5), createProduct);
router.put('/:id', protect, userOnly, validateObjectId('id'), uploadProductImages.array('images', 5), updateProduct);
router.patch('/:id/status', protect, userOnly, validateObjectId('id'), toggleProductStatus);
router.delete('/:id', protect, userOnly, validateObjectId('id'), deleteProduct);

module.exports = router;

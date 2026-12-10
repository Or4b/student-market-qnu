const express = require('express');
const router = express.Router();
const { createReview, getSellerReviews } = require('../controllers/reviewController');
const { protect, userOnly, validateObjectId } = require('../middleware/authMiddleware');

router.post('/', protect, userOnly, createReview);
router.get('/seller/:sellerId', validateObjectId('sellerId'), getSellerReviews);

module.exports = router;

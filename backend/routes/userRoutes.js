const express = require('express');
const router = express.Router();
const { updateProfile, getSellerProfile, getNotifications } = require('../controllers/userController');
const { protect, userOnly, validateObjectId } = require('../middleware/authMiddleware');
const { uploadAvatar } = require('../middleware/uploadMiddleware');

router.get('/notifications', protect, userOnly, getNotifications);
router.put('/profile', protect, uploadAvatar.single('avatar'), updateProfile);
router.get('/:id/profile', validateObjectId('id'), getSellerProfile);

module.exports = router;

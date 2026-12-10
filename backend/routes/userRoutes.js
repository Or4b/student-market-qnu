const express = require('express');
const router = express.Router();
const { updateProfile, getSellerProfile, getNotifications, markNotificationsRead } = require('../controllers/userController');
const { protect, userOnly, validateObjectId } = require('../middleware/authMiddleware');
const { uploadAvatar } = require('../middleware/uploadMiddleware');

router.get('/notifications', protect, userOnly, getNotifications);
router.patch('/notifications/read', protect, userOnly, markNotificationsRead);
router.put('/profile', protect, uploadAvatar.single('avatar'), updateProfile);
router.get('/:id/profile', validateObjectId('id'), getSellerProfile);

module.exports = router;

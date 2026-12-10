const express = require('express');
const router = express.Router();
const {
  getConversations,
  createOrGetConversation,
  getMessages,
  sendMessage
} = require('../controllers/chatController');
const { protect, userOnly, validateObjectId } = require('../middleware/authMiddleware');

router.use(protect, userOnly);
router.get('/', getConversations);
router.post('/', createOrGetConversation);
router.get('/:id/messages', validateObjectId('id'), getMessages);
router.post('/:id/messages', validateObjectId('id'), sendMessage);

module.exports = router;

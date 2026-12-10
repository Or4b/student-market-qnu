const express = require('express');
const router = express.Router();
const {
  createExchange,
  getSentExchanges,
  getReceivedExchanges,
  updateStatus
} = require('../controllers/exchangeController');
const { protect, userOnly, validateObjectId } = require('../middleware/authMiddleware');

router.use(protect, userOnly);
router.post('/', createExchange);
router.get('/sent', getSentExchanges);
router.get('/received', getReceivedExchanges);
router.patch('/:id/status', validateObjectId('id'), updateStatus);

module.exports = router;

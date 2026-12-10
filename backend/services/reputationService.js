const User = require('../models/User');
const Review = require('../models/Review');
const Order = require('../models/Order');
const ExchangeRequest = require('../models/ExchangeRequest');
const { ORDER_STATUS, EXCHANGE_STATUS, REPUTATION_TIERS } = require('../config/constants');

/**
 * Tính toán lại toàn bộ chỉ số uy tín của người bán từ dữ liệu giao dịch thực tế.
 * Không tạo điểm giả; xử lý trường hợp ít giao dịch bằng nhãn "Mới tham gia".
 */
const recalculateSellerReputation = async (sellerId) => {
  const [reviews, completedOrders, sellerCancelledOrders, completedExchanges] = await Promise.all([
    Review.find({ sellerId }).select('rating'),
    Order.countDocuments({ sellerId, status: ORDER_STATUS.COMPLETED }),
    Order.countDocuments({ sellerId, status: ORDER_STATUS.CANCELLED, cancelledBy: 'seller' }),
    ExchangeRequest.countDocuments({
      status: EXCHANGE_STATUS.COMPLETED,
      $or: [{ senderId: sellerId }, { receiverId: sellerId }]
    })
  ]);

  const totalReviews = reviews.length;
  const positiveReviews = reviews.filter((r) => r.rating >= 4).length;
  const averageRating =
    totalReviews > 0
      ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews).toFixed(1))
      : 0;

  const completedTransactions = completedOrders + completedExchanges;
  const totalHandledOrders = completedOrders + sellerCancelledOrders;
  const completionRate =
    totalHandledOrders > 0
      ? Math.round((completedOrders / totalHandledOrders) * 100)
      : completedTransactions > 0
        ? 100
        : 0;

  let tier = REPUTATION_TIERS.NEW;
  if (totalReviews >= 3 && completedTransactions >= 3) {
    if (totalReviews >= 5 && averageRating >= 4.5 && completionRate >= 90) {
      tier = REPUTATION_TIERS.HIGH;
    } else if (averageRating >= 3.8 && completionRate >= 75) {
      tier = REPUTATION_TIERS.GOOD;
    } else {
      tier = REPUTATION_TIERS.NEEDS_IMPROVEMENT;
    }
  }

  const reputation = {
    averageRating,
    totalReviews,
    completedTransactions,
    completionRate,
    positiveReviews,
    tier
  };

  await User.findByIdAndUpdate(sellerId, { reputation });
  return reputation;
};

module.exports = {
  recalculateSellerReputation
};

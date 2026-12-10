/**
 * Các hằng số nghiệp vụ dùng chung toàn hệ thống.
 * Giúp đồng bộ giá trị enum giữa Model, Controller, Service và Validation.
 */

const ROLES = {
  USER: 'user',
  ADMIN: 'admin'
};

const PRODUCT_CONDITIONS = {
  NEW: 'new',
  LIKE_NEW: 'like_new',
  USED: 'used',
  WORN: 'worn'
};

const TRANSACTION_TYPES = {
  SELL_ONLY: 'sell_only',
  EXCHANGE_ONLY: 'exchange_only',
  BOTH: 'both'
};

const PRODUCT_STATUS = {
  AVAILABLE: 'available',
  IN_TRANSACTION: 'in_transaction',
  SOLD: 'sold',
  EXCHANGED: 'exchanged',
  HIDDEN: 'hidden'
};

const ORDER_STATUS = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled'
};

const EXCHANGE_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
  COMPLETED: 'completed'
};

const REPUTATION_TIERS = {
  NEW: 'Mới tham gia',
  GOOD: 'Uy tín tốt',
  HIGH: 'Uy tín cao',
  NEEDS_IMPROVEMENT: 'Cần cải thiện'
};

module.exports = {
  ROLES,
  PRODUCT_CONDITIONS,
  TRANSACTION_TYPES,
  PRODUCT_STATUS,
  ORDER_STATUS,
  EXCHANGE_STATUS,
  REPUTATION_TIERS
};

function formatVND(amount) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND'
  }).format(amount || 0);
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const CONDITION_LABELS = {
  new: 'Mới',
  like_new: 'Như mới',
  used: 'Đã qua sử dụng',
  worn: 'Có dấu hiệu hao mòn'
};

const TRANSACTION_LABELS = {
  sell_only: 'Chỉ bán',
  exchange_only: 'Chỉ trao đổi',
  both: 'Bán & Trao đổi'
};

const PRODUCT_STATUS_BADGE = {
  available: '<span class="badge badge-success">Còn hàng</span>',
  in_transaction: '<span class="badge badge-warning">Đang giao dịch</span>',
  sold: '<span class="badge badge-gray">Đã bán</span>',
  exchanged: '<span class="badge badge-accent">Đã trao đổi</span>',
  hidden: '<span class="badge badge-danger">Đã ẩn</span>'
};

const ORDER_STATUS_BADGE = {
  pending: '<span class="badge badge-warning">Chờ xác nhận</span>',
  confirmed: '<span class="badge badge-primary">Đã xác nhận</span>',
  completed: '<span class="badge badge-success">Hoàn thành</span>',
  cancelled: '<span class="badge badge-danger">Đã hủy</span>'
};

const EXCHANGE_STATUS_BADGE = {
  pending: '<span class="badge badge-warning">Chờ phản hồi</span>',
  accepted: '<span class="badge badge-primary">Đã chấp nhận</span>',
  rejected: '<span class="badge badge-danger">Đã từ chối</span>',
  cancelled: '<span class="badge badge-gray">Đã hủy</span>',
  completed: '<span class="badge badge-success">Hoàn thành</span>'
};

function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const iconMap = { success: '✓', error: '✕', info: 'ℹ' };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = `${iconMap[type] || 'ℹ'} ${message}`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3500);
}

function renderStars(rating) {
  const rounded = Math.round(rating || 0);
  return '★'.repeat(rounded) + '☆'.repeat(Math.max(0, 5 - rounded));
}

function renderProductCard(product) {
  const img = (product.images && product.images[0]) || '/assets/images/default-avatar.svg';
  const tagClass =
    product.transactionType === 'exchange_only'
      ? 'tag-exchange'
      : product.transactionType === 'both'
        ? 'tag-both'
        : 'tag-sell';
  const isExchangeOnly = product.transactionType === 'exchange_only';
  const priceText = isExchangeOnly ? 'Trao đổi 1–1' : formatVND(product.price);
  const sellerName = product.sellerId?.fullName || 'Sinh viên';
  const rating = product.sellerId?.reputation?.averageRating || 0;

  return `
    <a href="/product-detail.html?id=${product._id}" class="product-card">
      <div class="product-thumb">
        <img src="${escapeHtml(img)}" alt="${escapeHtml(product.title)}" loading="lazy" />
        <span class="product-type-tag ${tagClass}">${TRANSACTION_LABELS[product.transactionType] || ''}</span>
        <span class="product-cond-tag">${CONDITION_LABELS[product.condition] || ''}</span>
      </div>
      <div class="product-info">
        <div class="product-cat-label">${escapeHtml(product.categoryId?.name || 'Sản phẩm')}</div>
        <div class="product-title">${escapeHtml(product.title)}</div>
        <div class="product-price ${isExchangeOnly ? 'exchange-price' : ''}">${priceText}</div>
        <div class="product-meta">
          <span>👤 ${escapeHtml(sellerName)}</span>
          <span class="product-rating">★ ${rating > 0 ? rating.toFixed(1) : 'Mới'}</span>
        </div>
      </div>
    </a>
  `;
}

const STUDENT_ONLY_PAGES = [
  '/post-product.html',
  '/cart.html',
  '/checkout.html',
  '/my-products.html',
  '/my-orders.html',
  '/exchanges.html',
  '/messages.html'
];

function requireAuth() {
  if (!AuthStorage.isLoggedIn()) {
    window.location.href = `/login.html?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    return false;
  }
  const user = AuthStorage.getUser();
  if (user?.role === 'admin' && STUDENT_ONLY_PAGES.some((p) => window.location.pathname.endsWith(p))) {
    showToast('Tài khoản Admin chỉ dùng để quản trị, không thực hiện giao dịch mua bán', 'info');
    window.location.href = '/admin.html';
    return false;
  }
  return true;
}

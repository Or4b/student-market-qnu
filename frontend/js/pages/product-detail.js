let currentProduct = null;

document.addEventListener('DOMContentLoaded', async () => {
  const productId = new URLSearchParams(window.location.search).get('id');
  const root = document.getElementById('product-detail-root');

  if (!productId) {
    root.innerHTML = '<div class="empty-box">Thiếu mã sản phẩm.</div>';
    return;
  }

  try {
    const res = await apiRequest(`/products/${productId}`);
    currentProduct = res.data;
    saveRecentViewed(currentProduct._id);
    renderProductDetail(currentProduct);
    loadSimilarProducts(currentProduct._id);
  } catch (err) {
    root.innerHTML = `<div class="empty-box">${escapeHtml(err.message)}</div>`;
  }

  document.getElementById('exchange-form').addEventListener('submit', handleExchangeSubmit);
});

function renderProductDetail(p) {
  const root = document.getElementById('product-detail-root');
  const currentUser = AuthStorage.getUser();
  const isAdmin = currentUser?.role === 'admin';
  const isOwner = currentUser && currentUser._id === p.sellerId?._id;
  const isAvailable = p.status === 'available';
  const canBuy = p.transactionType === 'sell_only' || p.transactionType === 'both';
  const canExchange = p.transactionType === 'exchange_only' || p.transactionType === 'both';
  const rep = p.sellerId?.reputation || {};

  const priceDisplay =
    p.transactionType === 'exchange_only'
      ? '<span style="color: var(--accent);">Chỉ trao đổi</span>'
      : formatVND(p.price);

  root.innerHTML = `
    <div style="margin-bottom: 16px; font-size: 0.9rem; color: var(--text-muted);">
      <a href="/index.html">Trang chủ</a> / <a href="/products.html?category=${p.categoryId?._id || ''}">${escapeHtml(p.categoryId?.name || 'Sản phẩm')}</a> / ${escapeHtml(p.title)}
    </div>

    <div class="detail-grid">
      <div>
        <img id="main-product-img" class="main-img" src="${escapeHtml(p.images[0])}" alt="${escapeHtml(p.title)}" />
        <div class="thumb-strip">
          ${p.images
            .map(
              (img, idx) =>
                `<img src="${escapeHtml(img)}" class="${idx === 0 ? 'active' : ''}" onclick="switchImage(this, '${escapeHtml(img)}')" alt="Thumb ${idx + 1}" />`
            )
            .join('')}
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 18px;">
        <div class="card">
          <div class="card-body">
            <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 10px; flex-wrap: wrap;">
              <span class="badge badge-primary">${TRANSACTION_LABELS[p.transactionType]}</span>
              <span class="badge badge-gray">${CONDITION_LABELS[p.condition]}</span>
              ${PRODUCT_STATUS_BADGE[p.status] || ''}
            </div>

            <h1 style="font-size: 1.55rem; margin-bottom: 10px;">${escapeHtml(p.title)}</h1>
            <div style="font-size: 1.7rem; font-weight: 800; color: var(--primary); margin-bottom: 14px;">${priceDisplay}</div>

            ${
              p.exchangePreference
                ? `<div style="background: var(--accent-light); border: 1px solid #fed7aa; padding: 10px 14px; border-radius: var(--radius-sm); margin-bottom: 14px; font-size: 0.9rem;">
                    <strong>🔄 Mong muốn đổi lấy:</strong> ${escapeHtml(p.exchangePreference)}
                  </div>`
                : ''
            }

            <div style="font-size: 0.9rem; color: var(--text-muted); display: grid; gap: 6px; margin-bottom: 18px;">
              <div>📂 Danh mục: <strong>${escapeHtml(p.categoryId?.name || '')}</strong></div>
              <div>📍 Khu vực: <strong>${escapeHtml(p.location || 'Khu vực ĐH Quy Nhơn (170 An Dương Vương)')}</strong></div>
              <div>🕒 Ngày đăng: <strong>${formatDate(p.createdAt)}</strong></div>
            </div>

            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
              ${
                isAdmin
                  ? `
                    ${
                      ['available', 'hidden'].includes(p.status)
                        ? `<button class="btn ${p.status === 'hidden' ? 'btn-success' : 'btn-danger'}" onclick="adminToggleHideProduct('${p._id}')">${p.status === 'hidden' ? '👁️ Khôi phục hiển thị' : '🙈 Ẩn sản phẩm vi phạm'}</button>`
                        : '<span class="badge badge-gray" style="padding: 8px 12px;">Sản phẩm đang/đã giao dịch</span>'
                    }
                    <a href="/admin.html" class="btn btn-outline">🛡️ Về trang Quản trị</a>
                  `
                  : isOwner
                    ? `<a href="/post-product.html?id=${p._id}" class="btn btn-primary">✏️ Chỉnh sửa sản phẩm</a>`
                    : `
                      ${
                        canBuy
                          ? `<button class="btn btn-primary" ${!isAvailable ? 'disabled' : ''} onclick="addToCart('${p._id}')">🛒 Thêm vào giỏ hàng</button>`
                          : ''
                      }
                      ${
                        canExchange
                          ? `<button class="btn btn-accent" ${!isAvailable ? 'disabled' : ''} onclick="openExchangeModal()">🔄 Đề nghị trao đổi</button>`
                          : ''
                      }
                      <button class="btn btn-outline" onclick="startChat('${p.sellerId._id}', '${p._id}')">💬 Nhắn tin người bán</button>
                    `
              }
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-body">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
              <div style="display: flex; align-items: center; gap: 12px;">
                <img src="${escapeHtml(p.sellerId?.avatar || '/assets/images/default-avatar.svg')}" style="width: 52px; height: 52px; border-radius: 50%; object-fit: cover;" alt="Seller" />
                <div>
                  <div style="font-weight: 700; font-size: 1.05rem;">${escapeHtml(p.sellerId?.fullName || '')}</div>
                  <div style="font-size: 0.85rem; color: var(--text-muted);">${escapeHtml(p.sellerId?.university || 'Sinh viên')}</div>
                </div>
              </div>
              <a href="/seller-profile.html?id=${p.sellerId?._id}" class="btn btn-outline btn-sm">Xem hồ sơ</a>
            </div>

            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--border); text-align: center; font-size: 0.85rem;">
              <div>
                <div style="font-weight: 700; color: var(--primary);">${rep.averageRating > 0 ? rep.averageRating + ' ★' : 'Chưa có'}</div>
                <div style="color: var(--text-muted);">${rep.totalReviews || 0} đánh giá</div>
              </div>
              <div>
                <div style="font-weight: 700;">${rep.completedTransactions || 0}</div>
                <div style="color: var(--text-muted);">Giao dịch xong</div>
              </div>
              <div>
                <div style="font-weight: 700; color: ${rep.tier === 'Cần cải thiện' ? 'var(--danger)' : rep.tier === 'Mới tham gia' || !rep.tier ? 'var(--text-muted)' : 'var(--success)'};">${escapeHtml(rep.tier || 'Mới tham gia')}</div>
                <div style="color: var(--text-muted);">Mức uy tín</div>
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-body">
            <h3 style="margin-bottom: 10px; font-size: 1.05rem;">Mô tả chi tiết</h3>
            <p style="white-space: pre-line; color: var(--text);">${escapeHtml(p.description)}</p>
          </div>
        </div>
      </div>
    </div>
  `;
}

window.switchImage = (el, src) => {
  document.getElementById('main-product-img').src = src;
  document.querySelectorAll('.thumb-strip img').forEach((i) => i.classList.remove('active'));
  el.classList.add('active');
};

window.adminToggleHideProduct = async (productId) => {
  try {
    const res = await apiRequest(`/admin/products/${productId}/hide`, { method: 'PATCH' });
    showToast(res.message, 'success');
    const refreshed = await apiRequest(`/products/${productId}`);
    currentProduct = refreshed.data;
    renderProductDetail(currentProduct);
  } catch (err) {
    showToast(err.message, 'error');
  }
};

window.addToCart = async (productId) => {
  if (!requireAuth()) return;
  try {
    await apiRequest('/cart/items', {
      method: 'POST',
      body: JSON.stringify({ productId })
    });
    showToast('Đã thêm vào giỏ hàng!', 'success');
    updateHeaderCartCount();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

window.startChat = async (recipientId, productId) => {
  if (!requireAuth()) return;
  try {
    const res = await apiRequest('/conversations', {
      method: 'POST',
      body: JSON.stringify({ recipientId, productId })
    });
    window.location.href = `/messages.html?conversationId=${res.data._id}`;
  } catch (err) {
    showToast(err.message, 'error');
  }
};

window.openExchangeModal = async () => {
  if (!requireAuth()) return;
  const select = document.getElementById('offered-product-select');
  select.innerHTML = '<option value="">Đang tải sản phẩm của bạn...</option>';
  document.getElementById('exchange-modal').classList.add('open');

  try {
    const res = await apiRequest('/products/my');
    const availableMine = (res.data || []).filter((item) => item.status === 'available');
    if (availableMine.length === 0) {
      select.innerHTML = '<option value="">Bạn chưa có sản phẩm khả dụng nào để đổi</option>';
      return;
    }
    select.innerHTML = availableMine
      .map((item) => `<option value="${item._id}">${escapeHtml(item.title)} (${CONDITION_LABELS[item.condition]})</option>`)
      .join('');
  } catch (err) {
    showToast(err.message, 'error');
  }
};

window.closeExchangeModal = () => {
  document.getElementById('exchange-modal').classList.remove('open');
};

async function handleExchangeSubmit(e) {
  e.preventDefault();
  const offeredProductId = document.getElementById('offered-product-select').value;
  const message = document.getElementById('exchange-message').value.trim();

  if (!offeredProductId) {
    showToast('Bạn cần có ít nhất 1 sản phẩm khả dụng để gửi đề nghị trao đổi', 'error');
    return;
  }

  try {
    await apiRequest('/exchanges', {
      method: 'POST',
      body: JSON.stringify({
        targetProductId: currentProduct._id,
        offeredProductId,
        message
      })
    });
    closeExchangeModal();
    showToast('Đã gửi đề nghị trao đổi thành công!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function saveRecentViewed(productId) {
  try {
    const key = 'sm_recent_viewed';
    const current = JSON.parse(sessionStorage.getItem(key) || '[]').filter((id) => id !== productId);
    current.unshift(productId);
    sessionStorage.setItem(key, JSON.stringify(current.slice(0, 8)));
  } catch (e) {
    // Bỏ qua nếu trình duyệt chặn sessionStorage
  }
}

async function loadSimilarProducts(productId) {
  const section = document.getElementById('similar-products-section');
  const grid = document.getElementById('similar-products-grid');
  if (!section || !grid) return;

  try {
    const res = await apiRequest(`/ai/recommendations/product/${productId}?limit=4`);
    const items = res.data?.items || [];
    if (items.length === 0) return;

    grid.innerHTML = items.map(renderProductCard).join('');
    section.style.display = 'block';
  } catch (err) {
    // Ẩn section nếu có lỗi không ảnh hưởng luồng chính
  }
}

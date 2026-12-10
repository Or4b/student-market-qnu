let activeTab = 'buying';

document.addEventListener('DOMContentLoaded', () => {
  if (!requireAuth()) return;
  const tabParam = new URLSearchParams(window.location.search).get('tab');
  if (tabParam === 'selling') {
    activeTab = 'selling';
    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach((b) => b.classList.remove('active'));
    if (tabBtns[1]) tabBtns[1].classList.add('active');
  }
  loadOrders();
  document.getElementById('review-form').addEventListener('submit', submitReview);
});

window.switchOrderTab = (tab, btn) => {
  activeTab = tab;
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  loadOrders();
};

async function loadOrders() {
  const root = document.getElementById('orders-root');
  root.innerHTML = '<div class="loading-box"><div class="spinner"></div>Đang tải đơn hàng...</div>';

  try {
    const endpoint = activeTab === 'buying' ? '/orders/buying' : '/orders/selling';
    const res = await apiRequest(endpoint);
    const orders = res.data || [];

    if (orders.length === 0) {
      root.innerHTML = '<div class="empty-box">Chưa có đơn hàng nào trong mục này.</div>';
      return;
    }

    root.innerHTML = `
      <div style="display: grid; gap: 16px;">
        ${orders.map((order) => renderOrderCard(order)).join('')}
      </div>
    `;
  } catch (err) {
    root.innerHTML = `<div class="empty-box">${escapeHtml(err.message)}</div>`;
  }
}

function renderOrderCard(o) {
  const partner = activeTab === 'buying' ? o.sellerId : o.buyerId;
  const partnerLabel = activeTab === 'buying' ? 'Người bán' : 'Người mua';

  let actions = '';
  if (activeTab === 'buying') {
    if (o.status === 'pending') {
      actions += `<button class="btn btn-danger btn-sm" onclick="changeOrderStatus('${o._id}', 'cancelled')">Hủy đơn</button>`;
    }
    if (o.status === 'completed' && !o.isReviewed) {
      actions += `<button class="btn btn-accent btn-sm" onclick="openReviewModal('${o._id}')">⭐ Đánh giá người bán</button>`;
    }
    if (o.isReviewed) {
      actions += `<span class="badge badge-success">✓ Đã đánh giá</span>`;
    }
  } else {
    if (o.status === 'pending') {
      actions += `
        <button class="btn btn-primary btn-sm" onclick="changeOrderStatus('${o._id}', 'confirmed')">Xác nhận đơn</button>
        <button class="btn btn-danger btn-sm" onclick="changeOrderStatus('${o._id}', 'cancelled')">Từ chối</button>
      `;
    } else if (o.status === 'confirmed') {
      actions += `
        <button class="btn btn-success btn-sm" onclick="changeOrderStatus('${o._id}', 'completed')">Hoàn thành giao dịch</button>
        <button class="btn btn-outline btn-sm" onclick="changeOrderStatus('${o._id}', 'cancelled')">Hủy đơn</button>
      `;
    } else if (o.status === 'completed') {
      actions += o.isReviewed
        ? `<span class="badge badge-success">✓ Khách đã đánh giá</span><a href="/profile.html#my-reviews" class="btn btn-outline btn-sm">⭐ Xem đánh giá</a>`
        : `<span class="badge badge-gray">Chờ khách đánh giá</span>`;
    }
  }

  return `
    <div class="card">
      <div class="card-body">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; padding-bottom:12px; border-bottom:1px solid var(--border); margin-bottom:12px;">
          <div>
            <strong>Mã đơn: ${escapeHtml(o.orderCode)}</strong>
            <span style="margin-left:10px; font-size:0.85rem; color:var(--text-muted);">${formatDate(o.createdAt)}</span>
          </div>
          ${ORDER_STATUS_BADGE[o.status] || o.status}
        </div>

        <div style="display:grid; gap:10px; margin-bottom:12px;">
          ${o.items
            .map(
              (item) => `
              <div style="display:flex; align-items:center; gap:12px;">
                <img src="${escapeHtml(item.image)}" style="width:56px; height:56px; object-fit:cover; border-radius:6px;" />
                <div style="flex:1;">
                  <a href="/product-detail.html?id=${item.productId}" style="font-weight:600;">${escapeHtml(item.title)}</a>
                </div>
                <strong>${formatVND(item.price)}</strong>
              </div>
            `
            )
            .join('')}
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; padding-top:12px; border-top:1px solid var(--bg); font-size:0.9rem;">
          <div>
            <div>${partnerLabel}: <strong>${escapeHtml(partner?.fullName || '')}</strong> (${escapeHtml(o.contactPhone)})</div>
            <div style="color:var(--text-muted);">Địa điểm: ${escapeHtml(o.shippingAddress)}</div>
          </div>
          <div style="display:flex; align-items:center; gap:12px;">
            <div>Tổng: <strong style="color:var(--primary); font-size:1.08rem;">${formatVND(o.totalAmount)}</strong></div>
            ${actions}
          </div>
        </div>
      </div>
    </div>
  `;
}

window.changeOrderStatus = async (orderId, status) => {
  try {
    await apiRequest(`/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
    showToast('Cập nhật trạng thái đơn hàng thành công', 'success');
    loadOrders();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

window.openReviewModal = (orderId) => {
  document.getElementById('review-order-id').value = orderId;
  document.getElementById('review-modal').classList.add('open');
};

window.closeReviewModal = () => {
  document.getElementById('review-modal').classList.remove('open');
};

async function submitReview(e) {
  e.preventDefault();
  const orderId = document.getElementById('review-order-id').value;
  try {
    await apiRequest('/reviews', {
      method: 'POST',
      body: JSON.stringify({
        orderId,
        rating: Number(document.getElementById('review-rating').value),
        attitudeRating: Number(document.getElementById('review-attitude').value),
        accuracyRating: Number(document.getElementById('review-accuracy').value),
        comment: document.getElementById('review-comment').value.trim()
      })
    });
    closeReviewModal();
    showToast('Cảm ơn bạn đã gửi đánh giá!', 'success');
    loadOrders();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

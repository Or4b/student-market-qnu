let exchangeTab = 'received';

document.addEventListener('DOMContentLoaded', () => {
  if (!requireAuth()) return;
  loadExchanges();
});

window.switchExchangeTab = (tab, btn) => {
  exchangeTab = tab;
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  loadExchanges();
};

async function loadExchanges() {
  const root = document.getElementById('exchanges-root');
  root.innerHTML = '<div class="loading-box"><div class="spinner"></div>Đang tải...</div>';

  try {
    const endpoint = exchangeTab === 'received' ? '/exchanges/received' : '/exchanges/sent';
    const res = await apiRequest(endpoint);
    const items = res.data || [];

    if (items.length === 0) {
      root.innerHTML = '<div class="empty-box">Chưa có đề nghị trao đổi nào.</div>';
      return;
    }

    root.innerHTML = `
      <div style="display: grid; gap: 16px;">
        ${items.map(renderExchangeCard).join('')}
      </div>
    `;
  } catch (err) {
    root.innerHTML = `<div class="empty-box">${escapeHtml(err.message)}</div>`;
  }
}

function renderExchangeCard(ex) {
  const partner = exchangeTab === 'received' ? ex.senderId : ex.receiverId;
  const partnerLabel = exchangeTab === 'received' ? 'Người đề nghị' : 'Người nhận';

  let actions = '';
  if (exchangeTab === 'received' && ex.status === 'pending') {
    actions = `
      <button class="btn btn-success btn-sm" onclick="updateExchange('${ex._id}', 'accepted')">✓ Chấp nhận</button>
      <button class="btn btn-danger btn-sm" onclick="updateExchange('${ex._id}', 'rejected')">✕ Từ chối</button>
    `;
  } else if (exchangeTab === 'sent' && ex.status === 'pending') {
    actions = `<button class="btn btn-outline btn-sm" onclick="updateExchange('${ex._id}', 'cancelled')">Hủy đề nghị</button>`;
  } else if (ex.status === 'accepted') {
    actions = `
      <button class="btn btn-primary btn-sm" onclick="updateExchange('${ex._id}', 'completed')">🎉 Xác nhận đã trao đổi xong</button>
      <button class="btn btn-outline btn-sm" onclick="updateExchange('${ex._id}', 'cancelled')">Hủy trao đổi</button>
    `;
  }

  return `
    <div class="card">
      <div class="card-body">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
          <div>
            <span>${partnerLabel}: </span>
            <a href="/seller-profile.html?id=${partner?._id}" style="font-weight:700; color:var(--primary);">${escapeHtml(partner?.fullName || '')}</a>
            <span style="margin-left:10px; font-size:0.84rem; color:var(--text-muted);">${formatDate(ex.createdAt)}</span>
          </div>
          ${EXCHANGE_STATUS_BADGE[ex.status] || ex.status}
        </div>

        <div style="display:grid; grid-template-columns: 1fr auto 1fr; gap:14px; align-items:center; background:var(--bg); padding:14px; border-radius:var(--radius-sm); margin-bottom:12px;">
          <div style="display:flex; gap:10px; align-items:center;">
            <img src="${escapeHtml(ex.offeredProductId?.images?.[0] || '/assets/images/default-avatar.svg')}" style="width:54px; height:54px; object-fit:cover; border-radius:6px;" />
            <div>
              <div style="font-size:0.78rem; color:var(--text-muted);">Sản phẩm đem đổi</div>
              <a href="/product-detail.html?id=${ex.offeredProductId?._id}" style="font-weight:600;">${escapeHtml(ex.offeredProductId?.title || 'Đã xóa')}</a>
            </div>
          </div>

          <div style="font-size:1.3rem;">⇄</div>

          <div style="display:flex; gap:10px; align-items:center;">
            <img src="${escapeHtml(ex.targetProductId?.images?.[0] || '/assets/images/default-avatar.svg')}" style="width:54px; height:54px; object-fit:cover; border-radius:6px;" />
            <div>
              <div style="font-size:0.78rem; color:var(--text-muted);">Sản phẩm mục tiêu</div>
              <a href="/product-detail.html?id=${ex.targetProductId?._id}" style="font-weight:600;">${escapeHtml(ex.targetProductId?.title || 'Đã xóa')}</a>
            </div>
          </div>
        </div>

        ${ex.message ? `<p style="font-size:0.9rem; margin-bottom:12px;"><strong>💬 Lời nhắn:</strong> ${escapeHtml(ex.message)}</p>` : ''}

        <div style="display:flex; gap:8px; justify-content:flex-end;">
          ${actions}
        </div>
      </div>
    </div>
  `;
}

window.updateExchange = async (id, status) => {
  try {
    await apiRequest(`/exchanges/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
    showToast('Cập nhật đề nghị trao đổi thành công', 'success');
    loadExchanges();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

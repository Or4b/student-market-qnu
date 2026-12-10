document.addEventListener('DOMContentLoaded', async () => {
  const sellerId = new URLSearchParams(window.location.search).get('id');
  const root = document.getElementById('seller-profile-root');
  if (!sellerId) {
    root.innerHTML = '<div class="empty-box">Thiếu ID người bán.</div>';
    return;
  }

  try {
    const res = await apiRequest(`/users/${sellerId}/profile`);
    const { seller, products, reviews } = res.data;
    const rep = seller.reputation || {};

    root.innerHTML = `
      <div class="card" style="margin-bottom: 24px;">
        <div class="card-body" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:20px;">
          <div style="display:flex; align-items:center; gap:16px;">
            <img src="${escapeHtml(seller.avatar || '/assets/images/default-avatar.svg')}" style="width:84px; height:84px; border-radius:50%; object-fit:cover;" />
            <div>
              <h1 style="font-size:1.45rem;">${escapeHtml(seller.fullName)}</h1>
              <div style="color:var(--text-muted); font-size:0.9rem;">${escapeHtml(seller.university || 'Sinh viên')} · ${escapeHtml(seller.address || '')}</div>
              ${seller.bio ? `<p style="margin-top:6px; font-size:0.9rem;">${escapeHtml(seller.bio)}</p>` : ''}
            </div>
          </div>

          <div style="display:grid; grid-template-columns: repeat(4, auto); gap:18px; text-align:center;">
            <div>
              <div style="font-size:1.25rem; font-weight:800; color:var(--primary);">${rep.averageRating > 0 ? rep.averageRating + ' ★' : 'Mới'}</div>
              <div style="font-size:0.8rem; color:var(--text-muted);">${rep.totalReviews || 0} đánh giá</div>
            </div>
            <div>
              <div style="font-size:1.25rem; font-weight:800;">${rep.completedTransactions || 0}</div>
              <div style="font-size:0.8rem; color:var(--text-muted);">Giao dịch xong</div>
            </div>
            <div>
              <div style="font-size:1.25rem; font-weight:800;">${rep.completionRate || 0}%</div>
              <div style="font-size:0.8rem; color:var(--text-muted);">Tỷ lệ hoàn thành</div>
            </div>
            <div>
              <span class="badge ${rep.tier === 'Cần cải thiện' ? 'badge-danger' : rep.tier === 'Mới tham gia' || !rep.tier ? 'badge-gray' : 'badge-success'}" style="font-size:0.88rem;">${escapeHtml(rep.tier || 'Mới tham gia')}</span>
              <div style="font-size:0.8rem; color:var(--text-muted); margin-top:4px;">${rep.positiveReviews || 0} đánh giá tích cực</div>
            </div>
          </div>
        </div>
      </div>

      <h2 class="section-title" style="margin-bottom: 14px;">Sản phẩm đang đăng (${products.length})</h2>
      <div class="product-grid" style="margin-bottom: 32px;">
        ${products.length > 0 ? products.map(renderProductCard).join('') : '<div class="empty-box" style="grid-column:1/-1;">Người bán hiện chưa có sản phẩm nào.</div>'}
      </div>

      <h2 class="section-title" style="margin-bottom: 14px;">Nhận xét từ người mua (${reviews.length})</h2>
      <div style="display:grid; gap:12px;">
        ${
          reviews.length > 0
            ? reviews
                .map(
                  (r) => `
              <div class="card">
                <div class="card-body">
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                    <strong>${escapeHtml(r.reviewerId?.fullName || 'Sinh viên')}</strong>
                    <span style="color:#f59e0b; font-weight:700;">${renderStars(r.rating)} (${r.rating}/5)</span>
                  </div>
                  <div style="font-size:0.82rem; color:var(--text-muted); margin-bottom:6px;">
                    Thái độ: ${r.attitudeRating}/5 · Đúng mô tả: ${r.accuracyRating}/5 · ${formatDate(r.createdAt)}
                  </div>
                  <p>${escapeHtml(r.comment || 'Không có nhận xét văn bản.')}</p>
                </div>
              </div>
            `
                )
                .join('')
            : '<div class="empty-box">Chưa có đánh giá nào.</div>'
        }
      </div>
    `;
  } catch (err) {
    root.innerHTML = `<div class="empty-box">${escapeHtml(err.message)}</div>`;
  }
});

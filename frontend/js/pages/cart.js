document.addEventListener('DOMContentLoaded', () => {
  if (!requireAuth()) return;
  loadCart();
});

async function loadCart() {
  const root = document.getElementById('cart-root');
  try {
    const res = await apiRequest('/cart');
    const { items, totalAmount } = res.data;

    if (!items || items.length === 0) {
      root.innerHTML = `
        <div class="empty-box">
          <p style="margin-bottom: 14px;">Giỏ hàng của bạn đang trống.</p>
          <a href="/products.html" class="btn btn-primary">Tiếp tục mua sắm</a>
        </div>
      `;
      return;
    }

    const hasUnavailable = items.some((i) => !i.isAvailable);

    root.innerHTML = `
      <div style="display: grid; grid-template-columns: 1.6fr 1fr; gap: 22px; align-items: start;">
        <div class="card">
          <div class="card-body" style="display: grid; gap: 14px;">
            ${items
              .map(
                ({ product, isAvailable, unavailableReason }) => `
                <div style="display: flex; gap: 14px; align-items: center; padding-bottom: 14px; border-bottom: 1px solid var(--border); opacity: ${isAvailable ? 1 : 0.6};">
                  <img src="${escapeHtml(product.images[0])}" style="width: 84px; height: 84px; object-fit: cover; border-radius: 8px;" />
                  <div style="flex: 1;">
                    <a href="/product-detail.html?id=${product._id}" style="font-weight: 700;">${escapeHtml(product.title)}</a>
                    <div style="font-size: 0.85rem; color: var(--text-muted);">Người bán: ${escapeHtml(product.sellerId?.fullName || '')}</div>
                    <div style="font-weight: 700; color: var(--primary); margin-top: 4px;">${formatVND(product.price)}</div>
                    ${
                      !isAvailable
                        ? `<div style="color: var(--danger); font-size: 0.82rem; font-weight: 600;">⚠️ ${escapeHtml(unavailableReason)}</div>`
                        : ''
                    }
                  </div>
                  <button class="btn btn-outline btn-sm" onclick="removeCartItem('${product._id}')">Xóa</button>
                </div>
              `
              )
              .join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-body">
            <h3 style="margin-bottom: 14px;">Tóm tắt đơn hàng</h3>
            <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
              <span>Số lượng sản phẩm:</span>
              <strong>${items.length} món</strong>
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 1.15rem; margin-bottom: 16px; padding-top: 10px; border-top: 1px solid var(--border);">
              <span>Tổng thanh toán:</span>
              <strong style="color: var(--primary);">${formatVND(totalAmount)}</strong>
            </div>
            ${
              hasUnavailable
                ? `<div style="color: var(--danger); font-size: 0.85rem; margin-bottom: 12px;">Vui lòng xóa các sản phẩm không còn khả dụng trước khi đặt hàng.</div>`
                : ''
            }
            <button class="btn btn-primary" style="width: 100%;" ${hasUnavailable ? 'disabled' : ''} onclick="window.location.href='/checkout.html'">
              Tiến hành đặt hàng →
            </button>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    root.innerHTML = `<div class="empty-box">${escapeHtml(err.message)}</div>`;
  }
}

window.removeCartItem = async (productId) => {
  try {
    await apiRequest(`/cart/items/${productId}`, { method: 'DELETE' });
    showToast('Đã xóa khỏi giỏ hàng', 'info');
    loadCart();
    updateHeaderCartCount();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

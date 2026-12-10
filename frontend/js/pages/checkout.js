document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth()) return;

  const user = AuthStorage.getUser();
  if (user) {
    document.getElementById('contactName').value = user.fullName || '';
    document.getElementById('contactPhone').value = user.phone || '';
    document.getElementById('shippingAddress').value = user.address || '';
  }

  await loadCheckoutSummary();
  document.getElementById('checkout-form').addEventListener('submit', handleCheckout);
});

async function loadCheckoutSummary() {
  const summaryEl = document.getElementById('checkout-summary');
  try {
    const res = await apiRequest('/cart');
    const { items, totalAmount } = res.data;

    if (!items || items.length === 0) {
      summaryEl.innerHTML = '<div class="empty-box">Giỏ hàng trống. <a href="/products.html" style="color:var(--primary);">Mua sắm ngay</a></div>';
      document.getElementById('place-order-btn').disabled = true;
      return;
    }

    summaryEl.innerHTML = `
      <div style="display: grid; gap: 10px; margin-bottom: 14px;">
        ${items
          .map(
            ({ product }) => `
            <div style="display:flex; justify-content:space-between; gap:10px; font-size:0.9rem;">
              <span>${escapeHtml(product.title)}</span>
              <strong>${formatVND(product.price)}</strong>
            </div>
          `
          )
          .join('')}
      </div>
      <div style="display:flex; justify-content:space-between; padding-top:12px; border-top:1px solid var(--border); font-size:1.1rem;">
        <strong>Tổng cộng:</strong>
        <strong style="color:var(--primary);">${formatVND(totalAmount)}</strong>
      </div>
    `;
  } catch (err) {
    summaryEl.innerHTML = `<div class="empty-box">${escapeHtml(err.message)}</div>`;
  }
}

async function handleCheckout(e) {
  e.preventDefault();
  const btn = document.getElementById('place-order-btn');
  btn.disabled = true;
  btn.textContent = 'Đang tạo đơn hàng...';

  try {
    const res = await apiRequest('/orders', {
      method: 'POST',
      body: JSON.stringify({
        contactName: document.getElementById('contactName').value.trim(),
        contactPhone: document.getElementById('contactPhone').value.trim(),
        shippingAddress: document.getElementById('shippingAddress').value.trim(),
        note: document.getElementById('note').value.trim()
      })
    });

    showToast(res.message, 'success');
    setTimeout(() => {
      window.location.href = '/my-orders.html';
    }, 600);
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = 'Xác nhận đặt hàng';
  }
}

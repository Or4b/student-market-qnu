document.addEventListener('DOMContentLoaded', () => {
  if (!requireAuth()) return;
  loadMyProducts();
});

async function loadMyProducts() {
  const root = document.getElementById('my-products-root');
  try {
    const res = await apiRequest('/products/my');
    const items = res.data || [];

    if (items.length === 0) {
      root.innerHTML = `
        <div class="empty-box">
          <p style="margin-bottom: 12px;">Bạn chưa đăng sản phẩm nào.</p>
          <a href="/post-product.html" class="btn btn-primary">Đăng sản phẩm đầu tiên</a>
        </div>
      `;
      return;
    }

    root.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Sản phẩm</th>
              <th>Danh mục</th>
              <th>Hình thức</th>
              <th>Giá</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map(
                (p) => `
                <tr>
                  <td>
                    <div style="display:flex; align-items:center; gap:10px;">
                      <img src="${escapeHtml(p.images[0])}" style="width:48px; height:48px; object-fit:cover; border-radius:6px;" />
                      <a href="/product-detail.html?id=${p._id}" style="font-weight:600;">${escapeHtml(p.title)}</a>
                    </div>
                  </td>
                  <td>${escapeHtml(p.categoryId?.name || '')}</td>
                  <td>${TRANSACTION_LABELS[p.transactionType]}</td>
                  <td>${p.transactionType === 'exchange_only' ? 'Trao đổi' : formatVND(p.price)}</td>
                  <td>${PRODUCT_STATUS_BADGE[p.status] || p.status}</td>
                  <td>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                      <a href="/post-product.html?id=${p._id}" class="btn btn-outline btn-sm">Sửa</a>
                      ${
                        ['available', 'hidden'].includes(p.status)
                          ? `<button class="btn btn-outline btn-sm" onclick="toggleStatus('${p._id}')">${p.status === 'hidden' ? 'Hiện lại' : 'Ẩn'}</button>`
                          : ''
                      }
                      ${
                        p.status !== 'in_transaction'
                          ? `<button class="btn btn-danger btn-sm" onclick="deleteProduct('${p._id}')">Xóa</button>`
                          : ''
                      }
                    </div>
                  </td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    root.innerHTML = `<div class="empty-box">${escapeHtml(err.message)}</div>`;
  }
}

window.toggleStatus = async (id) => {
  try {
    const res = await apiRequest(`/products/${id}/status`, { method: 'PATCH' });
    showToast(res.message, 'success');
    loadMyProducts();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

window.deleteProduct = async (id) => {
  if (!confirm('Bạn chắc chắn muốn xóa sản phẩm này?')) return;
  try {
    await apiRequest(`/products/${id}`, { method: 'DELETE' });
    showToast('Đã xóa sản phẩm', 'success');
    loadMyProducts();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

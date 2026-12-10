document.addEventListener('DOMContentLoaded', async () => {
  await Promise.all([
    loadCategories(),
    loadAiForYou(),
    loadSection('/products?featured=true&limit=4', 'featured-products'),
    loadSection('/products?sort=newest&limit=8', 'newest-products'),
    loadSection('/products?transactionType=sell&sort=price_asc&limit=4', 'budget-products'),
    loadSection('/products?transactionType=exchange&limit=4', 'exchange-products')
  ]);
});

async function loadAiForYou() {
  const section = document.getElementById('ai-for-you-section');
  const container = document.getElementById('ai-for-you-products');
  if (!section || !container) return;

  try {
    let recentIds = [];
    try {
      recentIds = JSON.parse(sessionStorage.getItem('sm_recent_viewed') || '[]');
    } catch (e) {}

    const qs = recentIds.length ? `?recentIds=${encodeURIComponent(recentIds.join(','))}&limit=4` : '?limit=4';
    const res = await apiRequest(`/ai/recommendations/for-you${qs}`);
    const items = res.data?.items || [];

    // Cách A: Chỉ hiển thị mục "Gợi ý dành cho bạn" khi đã có lịch sử xem / mua sắm
    if (!res.data?.personalized || items.length === 0) {
      section.style.display = 'none';
      return;
    }

    container.innerHTML = items.map(renderProductCard).join('');
    section.style.display = 'block';
  } catch (err) {
    section.style.display = 'none';
  }
}

async function loadCategories() {
  const container = document.getElementById('home-categories');
  try {
    const res = await apiRequest('/categories');
    const categories = res.data || [];
    if (categories.length === 0) {
      container.innerHTML = '<div class="empty-box" style="grid-column: 1 / -1;">Chưa có danh mục nào.</div>';
      return;
    }
    container.innerHTML = categories
      .map(
        (cat) => `
        <a href="/products.html?category=${cat._id}" class="category-chip">
          <span class="cat-icon">${escapeHtml(cat.icon || '📦')}</span>
          <span>${escapeHtml(cat.name)}</span>
        </a>
      `
      )
      .join('');
  } catch (err) {
    container.innerHTML = `<div class="empty-box" style="grid-column: 1 / -1;">${escapeHtml(err.message)}</div>`;
  }
}

async function loadSection(endpoint, containerId) {
  const container = document.getElementById(containerId);
  try {
    const res = await apiRequest(endpoint);
    const products = res.data?.products || [];
    if (products.length === 0) {
      container.innerHTML = '<div class="empty-box" style="grid-column: 1 / -1;">Chưa có sản phẩm phù hợp.</div>';
      return;
    }
    container.innerHTML = products.map(renderProductCard).join('');
  } catch (err) {
    container.innerHTML = `<div class="empty-box" style="grid-column: 1 / -1;">Lỗi tải dữ liệu: ${escapeHtml(err.message)}</div>`;
  }
}

let currentPage = 1;

document.addEventListener('DOMContentLoaded', async () => {
  await loadCategoryOptions();
  syncFiltersFromUrl();
  await fetchCatalog();

  document.getElementById('filter-form').addEventListener('submit', (e) => {
    e.preventDefault();
    currentPage = 1;
    fetchCatalog();
  });

  document.getElementById('reset-filter').addEventListener('click', () => {
    document.getElementById('filter-form').reset();
    currentPage = 1;
    window.history.replaceState({}, '', '/products.html');
    fetchCatalog();
  });
});

async function loadCategoryOptions() {
  try {
    const res = await apiRequest('/categories');
    const select = document.getElementById('filter-category');
    (res.data || []).forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat._id;
      opt.textContent = `${cat.icon} ${cat.name}`;
      select.appendChild(opt);
    });
  } catch (err) {
    showToast('Không thể tải danh mục', 'error');
  }
}

function syncFiltersFromUrl() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('search')) document.getElementById('filter-search').value = params.get('search');
  if (params.get('category')) document.getElementById('filter-category').value = params.get('category');
  if (params.get('transactionType')) document.getElementById('filter-type').value = params.get('transactionType');
  if (params.get('condition')) document.getElementById('filter-condition').value = params.get('condition');
  if (params.get('sort')) document.getElementById('filter-sort').value = params.get('sort');
}

async function fetchCatalog() {
  const container = document.getElementById('catalog-products');
  container.innerHTML = '<div class="loading-box" style="grid-column: 1 / -1;"><div class="spinner"></div>Đang tìm sản phẩm...</div>';

  const query = new URLSearchParams({
    page: currentPage,
    limit: 12,
    sort: document.getElementById('filter-sort').value
  });

  const search = document.getElementById('filter-search').value.trim();
  const category = document.getElementById('filter-category').value;
  const transactionType = document.getElementById('filter-type').value;
  const condition = document.getElementById('filter-condition').value;
  const minPrice = document.getElementById('filter-min').value;
  const maxPrice = document.getElementById('filter-max').value;
  const featured = new URLSearchParams(window.location.search).get('featured');

  if (search) query.set('search', search);
  if (category) query.set('category', category);
  if (transactionType) query.set('transactionType', transactionType);
  if (condition) query.set('condition', condition);
  if (minPrice) query.set('minPrice', minPrice);
  if (maxPrice) query.set('maxPrice', maxPrice);
  if (featured === 'true') query.set('featured', 'true');

  try {
    const res = await apiRequest(`/products?${query.toString()}`);
    const { products, pagination } = res.data;

    document.getElementById('result-count').textContent = `Tìm thấy ${pagination.total} sản phẩm`;

    if (products.length === 0) {
      container.innerHTML = '<div class="empty-box" style="grid-column: 1 / -1;">Không có sản phẩm nào khớp với bộ lọc của bạn.</div>';
      document.getElementById('catalog-pagination').innerHTML = '';
      return;
    }

    container.innerHTML = products.map(renderProductCard).join('');
    renderPagination(pagination);
  } catch (err) {
    container.innerHTML = `<div class="empty-box" style="grid-column: 1 / -1;">${escapeHtml(err.message)}</div>`;
  }
}

function renderPagination(pagination) {
  const el = document.getElementById('catalog-pagination');
  if (pagination.totalPages <= 1) {
    el.innerHTML = '';
    return;
  }

  let html = '';
  for (let i = 1; i <= pagination.totalPages; i++) {
    html += `<button class="btn btn-sm ${i === pagination.page ? 'btn-primary' : 'btn-outline'}" onclick="goToPage(${i})">${i}</button>`;
  }
  el.innerHTML = html;
}

window.goToPage = (page) => {
  currentPage = page;
  fetchCatalog();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

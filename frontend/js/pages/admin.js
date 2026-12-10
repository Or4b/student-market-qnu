let adminTab = 'users';
const adminData = {
  users: [],
  products: [],
  categories: [],
  orders: [],
  exchanges: []
};

const adminFilters = {
  users: { search: '', status: 'all', tier: 'all' },
  products: { search: '', category: 'all', status: 'all' },
  categories: { search: '' },
  orders: { search: '', status: 'all' },
  exchanges: { search: '', status: 'all' }
};

function normalizeVi(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

function matchesQuery(fields, query) {
  const q = normalizeVi(query);
  if (!q) return true;
  return fields.some((f) => normalizeVi(f).includes(q));
}

document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth()) return;
  const user = AuthStorage.getUser();
  if (user?.role !== 'admin') {
    showToast('Bạn không có quyền truy cập trang quản trị', 'error');
    window.location.href = '/index.html';
    return;
  }

  await loadStats();
  await loadAdminTab();
});

async function loadStats() {
  try {
    const res = await apiRequest('/admin/stats');
    const s = res.data;
    document.getElementById('admin-stats').innerHTML = `
      <div class="stat-card"><div class="stat-val">${s.totalUsers}</div><div class="stat-lbl">Sinh viên</div></div>
      <div class="stat-card"><div class="stat-val">${s.totalProducts}</div><div class="stat-lbl">Sản phẩm</div></div>
      <div class="stat-card"><div class="stat-val">${s.totalOrders}</div><div class="stat-lbl">Tổng đơn hàng</div></div>
      <div class="stat-card"><div class="stat-val">${s.completedOrders}</div><div class="stat-lbl">Đơn hoàn thành</div></div>
      <div class="stat-card"><div class="stat-val">${s.totalExchanges}</div><div class="stat-lbl">Đề nghị trao đổi</div></div>
    `;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

window.switchAdminTab = (tab, btn) => {
  adminTab = tab;
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  loadAdminTab();
};

async function loadAdminTab() {
  const root = document.getElementById('admin-content');
  root.innerHTML = '<div class="loading-box"><div class="spinner"></div>Đang tải...</div>';

  try {
    if (adminTab === 'users') {
      const res = await apiRequest('/admin/users');
      adminData.users = res.data || [];
      renderUsersTab();
    } else if (adminTab === 'products') {
      const [prodRes, catRes] = await Promise.all([
        apiRequest('/admin/products'),
        adminData.categories.length ? Promise.resolve({ data: adminData.categories }) : apiRequest('/categories')
      ]);
      adminData.products = prodRes.data || [];
      adminData.categories = catRes.data || [];
      renderProductsTab();
    } else if (adminTab === 'categories') {
      const res = await apiRequest('/categories');
      adminData.categories = res.data || [];
      renderCategoriesTab();
    } else if (adminTab === 'orders') {
      const res = await apiRequest('/admin/orders');
      adminData.orders = res.data || [];
      renderOrdersTab();
    } else if (adminTab === 'exchanges') {
      const res = await apiRequest('/admin/exchanges');
      adminData.exchanges = res.data || [];
      renderExchangesTab();
    }
  } catch (err) {
    root.innerHTML = `<div class="empty-box">${escapeHtml(err.message)}</div>`;
  }
}

/* ==================== TAB 1: NGƯỜI DÙNG ==================== */
function renderUsersTab() {
  const f = adminFilters.users;
  const root = document.getElementById('admin-content');
  root.innerHTML = `
    <div class="admin-toolbar">
      <input type="text" id="filter-users-search" class="form-control" placeholder="🔍 Tìm theo tên, email, trường..." value="${escapeHtml(f.search)}" />
      <select id="filter-users-status" class="form-control">
        <option value="all" ${f.status === 'all' ? 'selected' : ''}>Tất cả trạng thái</option>
        <option value="active" ${f.status === 'active' ? 'selected' : ''}>Đang hoạt động</option>
        <option value="locked" ${f.status === 'locked' ? 'selected' : ''}>Đã khóa</option>
      </select>
      <select id="filter-users-tier" class="form-control">
        <option value="all" ${f.tier === 'all' ? 'selected' : ''}>Tất cả mức uy tín</option>
        <option value="Uy tín cao" ${f.tier === 'Uy tín cao' ? 'selected' : ''}>Uy tín cao</option>
        <option value="Uy tín tốt" ${f.tier === 'Uy tín tốt' ? 'selected' : ''}>Uy tín tốt</option>
        <option value="Mới tham gia" ${f.tier === 'Mới tham gia' ? 'selected' : ''}>Mới tham gia</option>
        <option value="Cần cải thiện" ${f.tier === 'Cần cải thiện' ? 'selected' : ''}>Cần cải thiện</option>
      </select>
      <button type="button" class="btn btn-outline btn-sm" onclick="resetAdminFilter('users')">Đặt lại</button>
      <span class="admin-count" id="users-count"></span>
    </div>
    <div id="users-table-wrap"></div>
  `;

  document.getElementById('filter-users-search').addEventListener('input', (e) => {
    adminFilters.users.search = e.target.value;
    renderUsersRows();
  });
  document.getElementById('filter-users-status').addEventListener('change', (e) => {
    adminFilters.users.status = e.target.value;
    renderUsersRows();
  });
  document.getElementById('filter-users-tier').addEventListener('change', (e) => {
    adminFilters.users.tier = e.target.value;
    renderUsersRows();
  });

  renderUsersRows();
}

function renderUsersRows() {
  const f = adminFilters.users;
  const filtered = adminData.users.filter((u) => {
    if (!matchesQuery([u.fullName, u.email, u.university, u.studentId], f.search)) return false;
    if (f.status === 'active' && u.isLocked) return false;
    if (f.status === 'locked' && !u.isLocked) return false;
    const tier = u.reputation?.tier || 'Mới tham gia';
    if (f.tier !== 'all' && tier !== f.tier) return false;
    return true;
  });

  document.getElementById('users-count').textContent = `Hiển thị ${filtered.length} / ${adminData.users.length} tài khoản`;
  const wrap = document.getElementById('users-table-wrap');
  if (filtered.length === 0) {
    wrap.innerHTML = '<div class="empty-box">Không tìm thấy tài khoản phù hợp với bộ lọc.</div>';
    return;
  }

  wrap.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Họ tên</th><th>Email</th><th>Trường</th><th>Uy tín</th><th>Vai trò</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
        <tbody>
          ${filtered
            .map(
              (u) => `
              <tr>
                <td><strong>${escapeHtml(u.fullName)}</strong></td>
                <td>${escapeHtml(u.email)}</td>
                <td>${escapeHtml(u.university || '—')}</td>
                <td>${u.role === 'admin' ? '—' : `${escapeHtml(u.reputation?.tier || 'Mới tham gia')} ${u.reputation?.averageRating ? `(${u.reputation.averageRating}★)` : ''}`}</td>
                <td><span class="badge ${u.role === 'admin' ? 'badge-primary' : 'badge-gray'}">${u.role}</span></td>
                <td>${u.isLocked ? '<span class="badge badge-danger">Đã khóa</span>' : '<span class="badge badge-success">Hoạt động</span>'}</td>
                <td>
                  ${
                    u.role !== 'admin'
                      ? `<button class="btn btn-sm ${u.isLocked ? 'btn-success' : 'btn-danger'}" onclick="toggleLockUser('${u._id}')">${u.isLocked ? 'Mở khóa' : 'Khóa'}</button>`
                      : '—'
                  }
                </td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

/* ==================== TAB 2: KIỂM DUYỆT SẢN PHẨM ==================== */
function renderProductsTab() {
  const f = adminFilters.products;
  const root = document.getElementById('admin-content');
  const catOptions = adminData.categories
    .map((c) => `<option value="${c._id}" ${f.category === c._id ? 'selected' : ''}>${escapeHtml(c.icon || '')} ${escapeHtml(c.name)}</option>`)
    .join('');

  root.innerHTML = `
    <div class="admin-toolbar">
      <input type="text" id="filter-products-search" class="form-control" placeholder="🔍 Tìm theo tên sản phẩm, người đăng..." value="${escapeHtml(f.search)}" />
      <select id="filter-products-category" class="form-control">
        <option value="all">Tất cả danh mục</option>
        ${catOptions}
      </select>
      <select id="filter-products-status" class="form-control">
        <option value="all" ${f.status === 'all' ? 'selected' : ''}>Tất cả trạng thái</option>
        <option value="available" ${f.status === 'available' ? 'selected' : ''}>Còn hàng</option>
        <option value="in_transaction" ${f.status === 'in_transaction' ? 'selected' : ''}>Đang giao dịch</option>
        <option value="sold" ${f.status === 'sold' ? 'selected' : ''}>Đã bán</option>
        <option value="exchanged" ${f.status === 'exchanged' ? 'selected' : ''}>Đã trao đổi</option>
        <option value="hidden" ${f.status === 'hidden' ? 'selected' : ''}>Đã ẩn</option>
      </select>
      <button type="button" class="btn btn-outline btn-sm" onclick="resetAdminFilter('products')">Đặt lại</button>
      <span class="admin-count" id="products-count"></span>
    </div>
    <div id="products-table-wrap"></div>
  `;

  document.getElementById('filter-products-search').addEventListener('input', (e) => {
    adminFilters.products.search = e.target.value;
    renderProductsRows();
  });
  document.getElementById('filter-products-category').addEventListener('change', (e) => {
    adminFilters.products.category = e.target.value;
    renderProductsRows();
  });
  document.getElementById('filter-products-status').addEventListener('change', (e) => {
    adminFilters.products.status = e.target.value;
    renderProductsRows();
  });

  renderProductsRows();
}

function renderProductsRows() {
  const f = adminFilters.products;
  const filtered = adminData.products.filter((p) => {
    if (!matchesQuery([p.title, p.sellerId?.fullName, p.categoryId?.name], f.search)) return false;
    const catId = p.categoryId?._id || p.categoryId || '';
    if (f.category !== 'all' && String(catId) !== String(f.category)) return false;
    if (f.status !== 'all' && p.status !== f.status) return false;
    return true;
  });

  document.getElementById('products-count').textContent = `Hiển thị ${filtered.length} / ${adminData.products.length} sản phẩm`;
  const wrap = document.getElementById('products-table-wrap');
  if (filtered.length === 0) {
    wrap.innerHTML = '<div class="empty-box">Không tìm thấy sản phẩm phù hợp với bộ lọc.</div>';
    return;
  }

  wrap.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Sản phẩm</th><th>Người đăng</th><th>Danh mục</th><th>Giá</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
        <tbody>
          ${filtered
            .map(
              (p) => `
              <tr>
                <td><a href="/product-detail.html?id=${p._id}" style="font-weight:600;">${escapeHtml(p.title)}</a></td>
                <td>${escapeHtml(p.sellerId?.fullName || '')}</td>
                <td>${escapeHtml(p.categoryId?.name || '')}</td>
                <td>${p.transactionType === 'exchange_only' ? 'Trao đổi' : formatVND(p.price)}</td>
                <td>${PRODUCT_STATUS_BADGE[p.status] || p.status}</td>
                <td>
                  ${
                    ['available', 'hidden'].includes(p.status)
                      ? `<button class="btn btn-sm ${p.status === 'hidden' ? 'btn-success' : 'btn-outline'}" onclick="toggleHideProduct('${p._id}')">${p.status === 'hidden' ? 'Hiện lại' : 'Ẩn vi phạm'}</button>`
                      : '—'
                  }
                </td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

/* ==================== TAB 3: DANH MỤC ==================== */
function renderCategoriesTab() {
  const f = adminFilters.categories;
  const root = document.getElementById('admin-content');
  root.innerHTML = `
    <div class="card" style="margin-bottom:16px;">
      <div class="card-body">
        <form id="add-cat-form" style="display:flex; gap:10px; flex-wrap:wrap;">
          <input type="text" id="cat-icon" class="form-control" style="width:80px;" placeholder="📦" value="📦" />
          <input type="text" id="cat-name" class="form-control" style="flex:1;" placeholder="Tên danh mục mới..." required />
          <button type="submit" class="btn btn-primary">+ Thêm danh mục</button>
        </form>
      </div>
    </div>
    <div class="admin-toolbar">
      <input type="text" id="filter-categories-search" class="form-control" placeholder="🔍 Tìm danh mục..." value="${escapeHtml(f.search)}" />
      <span class="admin-count" id="categories-count"></span>
    </div>
    <div id="categories-table-wrap"></div>
  `;

  document.getElementById('add-cat-form').addEventListener('submit', createCategory);
  document.getElementById('filter-categories-search').addEventListener('input', (e) => {
    adminFilters.categories.search = e.target.value;
    renderCategoriesRows();
  });
  renderCategoriesRows();
}

function renderCategoriesRows() {
  const filtered = adminData.categories.filter((c) => matchesQuery([c.name, c.slug], adminFilters.categories.search));
  document.getElementById('categories-count').textContent = `Hiển thị ${filtered.length} / ${adminData.categories.length} danh mục`;
  const wrap = document.getElementById('categories-table-wrap');
  if (filtered.length === 0) {
    wrap.innerHTML = '<div class="empty-box">Không tìm thấy danh mục phù hợp.</div>';
    return;
  }

  wrap.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Icon</th><th>Tên danh mục</th><th>Slug</th><th>Thao tác</th></tr></thead>
        <tbody>
          ${filtered
            .map(
              (c) => `
              <tr>
                <td>${escapeHtml(c.icon)}</td>
                <td><strong>${escapeHtml(c.name)}</strong></td>
                <td>${escapeHtml(c.slug)}</td>
                <td><button class="btn btn-danger btn-sm" onclick="deleteCategory('${c._id}')">Xóa</button></td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

/* ==================== TAB 4: ĐƠN HÀNG ==================== */
function renderOrdersTab() {
  const f = adminFilters.orders;
  const root = document.getElementById('admin-content');
  root.innerHTML = `
    <div class="admin-toolbar">
      <input type="text" id="filter-orders-search" class="form-control" placeholder="🔍 Tìm mã đơn (SM-...), người mua, người bán..." value="${escapeHtml(f.search)}" />
      <select id="filter-orders-status" class="form-control">
        <option value="all" ${f.status === 'all' ? 'selected' : ''}>Tất cả trạng thái đơn</option>
        <option value="pending" ${f.status === 'pending' ? 'selected' : ''}>Chờ xác nhận</option>
        <option value="confirmed" ${f.status === 'confirmed' ? 'selected' : ''}>Đã xác nhận</option>
        <option value="completed" ${f.status === 'completed' ? 'selected' : ''}>Hoàn thành</option>
        <option value="cancelled" ${f.status === 'cancelled' ? 'selected' : ''}>Đã hủy</option>
      </select>
      <button type="button" class="btn btn-outline btn-sm" onclick="resetAdminFilter('orders')">Đặt lại</button>
      <span class="admin-count" id="orders-count"></span>
    </div>
    <div id="orders-table-wrap"></div>
  `;

  document.getElementById('filter-orders-search').addEventListener('input', (e) => {
    adminFilters.orders.search = e.target.value;
    renderOrdersRows();
  });
  document.getElementById('filter-orders-status').addEventListener('change', (e) => {
    adminFilters.orders.status = e.target.value;
    renderOrdersRows();
  });

  renderOrdersRows();
}

function renderOrdersRows() {
  const f = adminFilters.orders;
  const filtered = adminData.orders.filter((o) => {
    if (!matchesQuery([o.orderCode, o.buyerId?.fullName, o.sellerId?.fullName], f.search)) return false;
    if (f.status !== 'all' && o.status !== f.status) return false;
    return true;
  });

  document.getElementById('orders-count').textContent = `Hiển thị ${filtered.length} / ${adminData.orders.length} đơn hàng`;
  const wrap = document.getElementById('orders-table-wrap');
  if (filtered.length === 0) {
    wrap.innerHTML = '<div class="empty-box">Không tìm thấy đơn hàng phù hợp với bộ lọc.</div>';
    return;
  }

  wrap.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Mã đơn</th><th>Người mua</th><th>Người bán</th><th>Tổng tiền</th><th>Trạng thái</th><th>Ngày tạo</th></tr></thead>
        <tbody>
          ${filtered
            .map(
              (o) => `
              <tr>
                <td><strong>${escapeHtml(o.orderCode)}</strong></td>
                <td>${escapeHtml(o.buyerId?.fullName || '')}</td>
                <td>${escapeHtml(o.sellerId?.fullName || '')}</td>
                <td>${formatVND(o.totalAmount)}</td>
                <td>${ORDER_STATUS_BADGE[o.status] || o.status}</td>
                <td>${formatDate(o.createdAt)}</td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

/* ==================== TAB 5: TRAO ĐỔI ==================== */
function renderExchangesTab() {
  const f = adminFilters.exchanges;
  const root = document.getElementById('admin-content');
  root.innerHTML = `
    <div class="admin-toolbar">
      <input type="text" id="filter-exchanges-search" class="form-control" placeholder="🔍 Tìm tên sản phẩm, người gửi, người nhận..." value="${escapeHtml(f.search)}" />
      <select id="filter-exchanges-status" class="form-control">
        <option value="all" ${f.status === 'all' ? 'selected' : ''}>Tất cả trạng thái</option>
        <option value="pending" ${f.status === 'pending' ? 'selected' : ''}>Chờ phản hồi</option>
        <option value="accepted" ${f.status === 'accepted' ? 'selected' : ''}>Đã chấp nhận</option>
        <option value="completed" ${f.status === 'completed' ? 'selected' : ''}>Hoàn thành</option>
        <option value="rejected" ${f.status === 'rejected' ? 'selected' : ''}>Đã từ chối</option>
        <option value="cancelled" ${f.status === 'cancelled' ? 'selected' : ''}>Đã hủy</option>
      </select>
      <button type="button" class="btn btn-outline btn-sm" onclick="resetAdminFilter('exchanges')">Đặt lại</button>
      <span class="admin-count" id="exchanges-count"></span>
    </div>
    <div id="exchanges-table-wrap"></div>
  `;

  document.getElementById('filter-exchanges-search').addEventListener('input', (e) => {
    adminFilters.exchanges.search = e.target.value;
    renderExchangesRows();
  });
  document.getElementById('filter-exchanges-status').addEventListener('change', (e) => {
    adminFilters.exchanges.status = e.target.value;
    renderExchangesRows();
  });

  renderExchangesRows();
}

function renderExchangesRows() {
  const f = adminFilters.exchanges;
  const filtered = adminData.exchanges.filter((ex) => {
    if (
      !matchesQuery(
        [ex.senderId?.fullName, ex.receiverId?.fullName, ex.offeredProductId?.title, ex.targetProductId?.title],
        f.search
      )
    ) {
      return false;
    }
    if (f.status !== 'all' && ex.status !== f.status) return false;
    return true;
  });

  document.getElementById('exchanges-count').textContent = `Hiển thị ${filtered.length} / ${adminData.exchanges.length} đề nghị`;
  const wrap = document.getElementById('exchanges-table-wrap');
  if (filtered.length === 0) {
    wrap.innerHTML = '<div class="empty-box">Không tìm thấy đề nghị trao đổi phù hợp.</div>';
    return;
  }

  wrap.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Người gửi</th><th>Người nhận</th><th>SP đề nghị</th><th>SP mục tiêu</th><th>Trạng thái</th></tr></thead>
        <tbody>
          ${filtered
            .map(
              (ex) => `
              <tr>
                <td>${escapeHtml(ex.senderId?.fullName || '')}</td>
                <td>${escapeHtml(ex.receiverId?.fullName || '')}</td>
                <td>${escapeHtml(ex.offeredProductId?.title || '')}</td>
                <td>${escapeHtml(ex.targetProductId?.title || '')}</td>
                <td>${EXCHANGE_STATUS_BADGE[ex.status] || ex.status}</td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

window.resetAdminFilter = (tab) => {
  if (tab === 'users') {
    adminFilters.users = { search: '', status: 'all', tier: 'all' };
    renderUsersTab();
  } else if (tab === 'products') {
    adminFilters.products = { search: '', category: 'all', status: 'all' };
    renderProductsTab();
  } else if (tab === 'orders') {
    adminFilters.orders = { search: '', status: 'all' };
    renderOrdersTab();
  } else if (tab === 'exchanges') {
    adminFilters.exchanges = { search: '', status: 'all' };
    renderExchangesTab();
  }
};

window.toggleLockUser = async (id) => {
  try {
    const res = await apiRequest(`/admin/users/${id}/lock`, { method: 'PATCH' });
    showToast(res.message, 'success');
    await loadAdminTab();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

window.toggleHideProduct = async (id) => {
  try {
    const res = await apiRequest(`/admin/products/${id}/hide`, { method: 'PATCH' });
    showToast(res.message, 'success');
    await loadAdminTab();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

window.deleteCategory = async (id) => {
  if (!confirm('Xóa danh mục này?')) return;
  try {
    await apiRequest(`/admin/categories/${id}`, { method: 'DELETE' });
    showToast('Đã xóa danh mục', 'success');
    await loadAdminTab();
  } catch (err) {
    showToast(err.message, 'error');
  }
};

async function createCategory(e) {
  e.preventDefault();
  try {
    await apiRequest('/admin/categories', {
      method: 'POST',
      body: JSON.stringify({
        icon: document.getElementById('cat-icon').value.trim(),
        name: document.getElementById('cat-name').value.trim()
      })
    });
    showToast('Thêm danh mục thành công', 'success');
    await loadAdminTab();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

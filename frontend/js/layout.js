async function initLayout() {
  const headerEl = document.getElementById('site-header');
  const footerEl = document.getElementById('site-footer');
  const user = AuthStorage.getUser();

  if (headerEl) {
    headerEl.className = 'site-header';
    const currentSearch = new URLSearchParams(window.location.search).get('search') || '';

    const currentPath = window.location.pathname;
    const isProductsPage = currentPath.endsWith('/products.html');
    const isCartPage = currentPath.endsWith('/cart.html');

    headerEl.innerHTML = `
      <div class="container navbar">
        <a href="/index.html" class="brand">
          <span class="brand-badge">SM</span>
          <span>Student Market</span>
        </a>

        <form class="nav-search" id="global-search-form">
          <input type="text" id="global-search-input" placeholder="Tìm giáo trình, máy tính Casio, đồ dùng trọ..." value="${escapeHtml(currentSearch)}" />
          <button type="submit">Tìm kiếm</button>
        </form>

        <div class="nav-actions">
          <a href="/products.html" class="nav-link ${isProductsPage ? 'active' : ''}">Khám phá</a>
          ${
            user
              ? user.role === 'admin'
                ? `
                  <a href="/admin.html" class="btn btn-primary btn-sm">🛡️ Quản trị Admin</a>
                  <div class="user-menu">
                    <button type="button" class="user-trigger" id="user-menu-btn">
                      <img src="${escapeHtml(user.avatar || '/assets/images/default-avatar.svg')}" alt="Avatar" />
                      <span>${escapeHtml(user.fullName.split(' ').slice(-1)[0])}</span>
                    </button>
                    <div class="user-dropdown" id="user-dropdown">
                      <div class="user-dropdown-header">
                        <div class="user-dropdown-name">${escapeHtml(user.fullName)}</div>
                        <div class="user-dropdown-role">🛡️ Quản trị viên</div>
                      </div>
                      <a href="/admin.html">🛡️ Bảng điều khiển Admin</a>
                      <a href="/profile.html">👤 Hồ sơ cá nhân</a>
                      <div class="divider"></div>
                      <button type="button" id="logout-btn" style="color: var(--danger);">🚪 Đăng xuất</button>
                    </div>
                  </div>
                `
                : `
                  <a href="/post-product.html" class="btn btn-primary btn-sm">+ Đăng bán/đổi</a>
                  <a href="/cart.html" class="nav-link cart-link ${isCartPage ? 'active' : ''}">
                    🛒 Giỏ hàng
                    <span class="cart-badge" id="header-cart-count" style="display:none;">0</span>
                  </a>
                  <div class="notif-menu">
                    <button type="button" class="nav-link notif-trigger" id="notif-menu-btn" title="Thông báo">
                      🔔
                      <span class="cart-badge" id="header-notif-count" style="display:none;">0</span>
                    </button>
                    <div class="notif-dropdown" id="notif-dropdown">
                      <div class="notif-dropdown-header">
                        <span>🔔 Thông báo của bạn</span>
                        <span id="notif-summary-text" style="font-size:0.78rem; color:var(--text-muted);"></span>
                      </div>
                      <div class="notif-list" id="notif-list">
                        <div class="notif-empty">Đang tải thông báo...</div>
                      </div>
                    </div>
                  </div>
                  <div class="user-menu">
                    <button type="button" class="user-trigger" id="user-menu-btn">
                      <img src="${escapeHtml(user.avatar || '/assets/images/default-avatar.svg')}" alt="Avatar" />
                      <span>${escapeHtml(user.fullName.split(' ').slice(-1)[0])}</span>
                    </button>
                    <div class="user-dropdown" id="user-dropdown">
                      <div class="user-dropdown-header">
                        <div class="user-dropdown-name">${escapeHtml(user.fullName)}</div>
                        <div class="user-dropdown-role">🎓 Thành viên sinh viên</div>
                      </div>
                      <a href="/profile.html">👤 Hồ sơ cá nhân</a>
                      <a href="/my-products.html">📦 Sản phẩm của tôi</a>
                      <a href="/my-orders.html">🧾 Đơn hàng của tôi <span class="menu-pill" id="menu-orders-badge" style="display:none;">0</span></a>
                      <a href="/exchanges.html">🔄 Đề nghị trao đổi <span class="menu-pill" id="menu-exchanges-badge" style="display:none;">0</span></a>
                      <a href="/messages.html">💬 Nhắn tin <span class="menu-pill" id="menu-messages-badge" style="display:none;">0</span></a>
                      <div class="divider"></div>
                      <button type="button" id="logout-btn" style="color: var(--danger);">🚪 Đăng xuất</button>
                    </div>
                  </div>
                `
              : `
                <a href="/login.html" class="nav-link">Đăng nhập</a>
                <a href="/register.html" class="btn btn-primary btn-sm">Đăng ký ngay</a>
              `
          }
        </div>
      </div>
    `;

    const searchForm = document.getElementById('global-search-form');
    searchForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = document.getElementById('global-search-input').value.trim();
      window.location.href = q ? `/products.html?search=${encodeURIComponent(q)}` : '/products.html';
    });

    const userBtn = document.getElementById('user-menu-btn');
    const dropdown = document.getElementById('user-dropdown');
    const notifBtn = document.getElementById('notif-menu-btn');
    const notifDropdown = document.getElementById('notif-dropdown');

    userBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      notifDropdown?.classList.remove('open');
      dropdown.classList.toggle('open');
    });

    notifBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdown?.classList.remove('open');
      const willOpen = !notifDropdown?.classList.contains('open');
      notifDropdown?.classList.toggle('open');
      if (willOpen) {
        markNotificationsSeen();
      }
    });

    document.addEventListener('click', () => {
      dropdown?.classList.remove('open');
      notifDropdown?.classList.remove('open');
    });

    document.getElementById('logout-btn')?.addEventListener('click', () => {
      AuthStorage.clearSession();
      window.location.href = '/index.html';
    });

    if (user && user.role !== 'admin') {
      updateHeaderCartCount();
      updateHeaderNotifications();
      // Tự động kiểm tra thông báo mới mỗi 10 giây (hỗ trợ demo mở nhiều tab)
      setInterval(updateHeaderNotifications, 10000);
    }
  }

  if (footerEl) {
    footerEl.className = 'site-footer';
    footerEl.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <h4>🎓 Student Market</h4>
            <p>Sàn thương mại điện tử C2C dành riêng cho sinh viên: mua bán giáo trình cũ, đồ dùng phòng trọ và trao đổi 1–1 an toàn, tiết kiệm với độ uy tín minh bạch.</p>
          </div>
          <div>
            <h4>Khám phá</h4>
            <p><a href="/products.html">Tất cả sản phẩm</a></p>
            <p><a href="/products.html?transactionType=exchange">Đồ hỗ trợ trao đổi</a></p>
            <p><a href="/post-product.html">Đăng bán / trao đổi ngay</a></p>
          </div>
          <div>
            <h4>Học phần HTTT Hiện Đại</h4>
            <p>Trường Đại học Quy Nhơn</p>
            <p>Node.js · Express · MongoDB · Vanilla JS</p>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© 2026 Student Market — Nhóm thực hiện: Huỳnh Nguyên Gia Bảo &amp; Nguyễn Ngọc Tiến</span>
          <span>C2C Student Marketplace · Cổng kết nối sinh viên</span>
        </div>
      </div>
    `;
  }
}

async function updateHeaderCartCount() {
  const badge = document.getElementById('header-cart-count');
  if (!badge || !AuthStorage.isLoggedIn()) return;
  try {
    const res = await apiRequest('/cart');
    const count = res.data?.count || 0;
    badge.textContent = count;
    badge.style.display = count > 0 ? 'inline-grid' : 'none';
  } catch {
    // Bỏ qua nếu chưa đăng nhập
  }
}

document.addEventListener('DOMContentLoaded', initLayout);


async function updateHeaderNotifications() {
  const badge = document.getElementById('header-notif-count');
  const listEl = document.getElementById('notif-list');
  const summaryEl = document.getElementById('notif-summary-text');
  if (!badge || !AuthStorage.isLoggedIn()) return;

  try {
    const res = await apiRequest('/users/notifications');
    const { counts, items } = res.data || { counts: {}, items: [] };

    if (counts.total > 0) {
      badge.textContent = counts.total > 99 ? '99+' : counts.total;
      badge.style.display = 'inline-block';
    } else {
      badge.style.display = 'none';
    }

    const setMenuPill = (id, val) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (val > 0) {
        el.textContent = val;
        el.style.display = 'inline-block';
      } else {
        el.style.display = 'none';
      }
    };
    setMenuPill('menu-orders-badge', (counts.orders || 0) + (counts.reviews || 0));
    setMenuPill('menu-exchanges-badge', counts.exchanges || 0);
    setMenuPill('menu-messages-badge', counts.messages || 0);

    if (summaryEl) {
      summaryEl.textContent = counts.total > 0 ? `${counts.total} thông báo mới` : 'Đã xem hết';
    }

    if (listEl) {
      if (!items || items.length === 0) {
        listEl.innerHTML = '<div class="notif-empty">🎉 Hiện chưa có thông báo mới nào!</div>';
      } else {
        listEl.innerHTML = items
          .map(
            (it) => `
            <a href="${escapeHtml(it.url)}" class="notif-item ${it.isUnread ? 'notif-unread' : ''}">
              <span class="notif-icon">${escapeHtml(it.icon)}</span>
              <div class="notif-body">
                <div class="notif-title">${escapeHtml(it.title)}</div>
                <div class="notif-text">${escapeHtml(it.text)}</div>
                <div class="notif-time">${formatDate(it.createdAt)} ${it.isUnread ? '· Mới' : '· Đã xem'}</div>
              </div>
            </a>
          `
          )
          .join('');
      }
    }
  } catch {
    // Bỏ qua lỗi nền khi chưa đăng nhập hoặc mất mạng tạm thời
  }
}

async function markNotificationsSeen() {
  const badge = document.getElementById('header-notif-count');
  const summaryEl = document.getElementById('notif-summary-text');
  if (badge) {
    badge.style.display = 'none';
    badge.textContent = '0';
  }
  if (summaryEl) {
    summaryEl.textContent = 'Đã xem hết';
  }
  try {
    await apiRequest('/users/notifications/read', { method: 'PATCH' });
  } catch {
    // Bỏ qua nếu lỗi mạng tạm thời
  }
}

const API_BASE = '/api';

// Dùng sessionStorage để mỗi tab trình duyệt có phiên đăng nhập độc lập,
// cho phép mở đồng thời nhiều tab với nhiều tài khoản khác nhau (User A, User B, Admin...)
const AuthStorage = {
  getToken() {
    return sessionStorage.getItem('sm_token');
  },
  getUser() {
    try {
      const raw = sessionStorage.getItem('sm_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  setSession(token, user) {
    sessionStorage.setItem('sm_token', token);
    sessionStorage.setItem('sm_user', JSON.stringify(user));
  },
  updateUser(user) {
    sessionStorage.setItem('sm_user', JSON.stringify(user));
  },
  clearSession() {
    sessionStorage.removeItem('sm_token');
    sessionStorage.removeItem('sm_user');
    sessionStorage.removeItem('sm_recent_viewed');
  },
  isLoggedIn() {
    return Boolean(this.getToken());
  }
};

async function apiRequest(endpoint, options = {}) {
  const token = AuthStorage.getToken();
  const headers = { ...(options.headers || {}) };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  // Chỉ set Content-Type JSON nếu body không phải FormData
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({
    success: false,
    message: 'Phản hồi từ máy chủ không hợp lệ'
  }));

  if (!response.ok) {
    if (response.status === 401 && token) {
      AuthStorage.clearSession();
    }
    throw new Error(data.message || 'Đã xảy ra lỗi khi kết nối máy chủ');
  }

  return data;
}

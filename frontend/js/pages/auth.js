document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('login-submit');
      btn.disabled = true;
      btn.textContent = 'Đang đăng nhập...';

      try {
        const res = await apiRequest('/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: document.getElementById('email').value.trim(),
            password: document.getElementById('password').value
          })
        });

        AuthStorage.setSession(res.data.token, res.data.user);
        showToast('Đăng nhập thành công!', 'success');

        const redirect = new URLSearchParams(window.location.search).get('redirect');
        setTimeout(() => {
          window.location.href = redirect || (res.data.user.role === 'admin' ? '/admin.html' : '/index.html');
        }, 400);
      } catch (err) {
        showToast(err.message, 'error');
        btn.disabled = false;
        btn.textContent = 'Đăng nhập';
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('register-submit');
      btn.disabled = true;
      btn.textContent = 'Đang xử lý...';

      try {
        const res = await apiRequest('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            fullName: document.getElementById('fullName').value.trim(),
            email: document.getElementById('email').value.trim(),
            password: document.getElementById('password').value,
            phone: document.getElementById('phone').value.trim(),
            studentId: document.getElementById('studentId').value.trim(),
            university: document.getElementById('university').value.trim(),
            address: document.getElementById('address').value.trim()
          })
        });

        AuthStorage.setSession(res.data.token, res.data.user);
        showToast('Đăng ký tài khoản thành công!', 'success');
        setTimeout(() => {
          window.location.href = '/index.html';
        }, 500);
      } catch (err) {
        showToast(err.message, 'error');
        btn.disabled = false;
        btn.textContent = 'Đăng ký tài khoản';
      }
    });
  }
});

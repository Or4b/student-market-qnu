document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth()) return;

  try {
    const res = await apiRequest('/auth/me');
    const user = res.data;
    AuthStorage.updateUser(user);
    fillProfileForm(user);
  } catch (err) {
    showToast(err.message, 'error');
  }

  document.getElementById('profile-form').addEventListener('submit', saveProfile);
});

function fillProfileForm(u) {
  document.getElementById('profile-avatar-preview').src = u.avatar || '/assets/images/default-avatar.svg';
  document.getElementById('profile-name-title').textContent = u.fullName;
  document.getElementById('profile-email-title').textContent = u.email;
  const rep = u.reputation || {};
  document.getElementById('profile-reputation-badge').innerHTML = `
    <span class="badge badge-primary">${escapeHtml(rep.tier || 'Mới tham gia')}</span>
    <span style="font-size:0.85rem; margin-left:8px;">⭐ ${rep.averageRating || 0} (${rep.totalReviews || 0} đánh giá) · ${rep.completedTransactions || 0} giao dịch</span>
  `;

  document.getElementById('fullName').value = u.fullName || '';
  document.getElementById('phone').value = u.phone || '';
  document.getElementById('studentId').value = u.studentId || '';
  document.getElementById('university').value = u.university || '';
  document.getElementById('address').value = u.address || '';
  document.getElementById('bio').value = u.bio || '';
}

async function saveProfile(e) {
  e.preventDefault();
  const btn = document.getElementById('save-profile-btn');
  btn.disabled = true;
  btn.textContent = 'Đang lưu...';

  const formData = new FormData();
  formData.append('fullName', document.getElementById('fullName').value.trim());
  formData.append('phone', document.getElementById('phone').value.trim());
  formData.append('studentId', document.getElementById('studentId').value.trim());
  formData.append('university', document.getElementById('university').value.trim());
  formData.append('address', document.getElementById('address').value.trim());
  formData.append('bio', document.getElementById('bio').value.trim());

  const avatarFile = document.getElementById('avatar').files[0];
  if (avatarFile) {
    formData.append('avatar', avatarFile);
  }

  try {
    const res = await apiRequest('/users/profile', {
      method: 'PUT',
      body: formData
    });
    AuthStorage.updateUser(res.data);
    fillProfileForm(res.data);
    showToast('Cập nhật hồ sơ thành công!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Lưu thông tin';
  }
}

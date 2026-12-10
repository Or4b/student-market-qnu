document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth()) return;

  try {
    const res = await apiRequest('/auth/me');
    const user = res.data;
    AuthStorage.updateUser(user);
    fillProfileForm(user);
    if (user.role !== 'admin') {
      loadReceivedReviews(user._id);
    }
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
  const tierClass =
    rep.tier === 'Cần cải thiện'
      ? 'badge-danger'
      : rep.tier === 'Mới tham gia' || !rep.tier
        ? 'badge-gray'
        : 'badge-success';
  document.getElementById('profile-reputation-badge').innerHTML =
    u.role === 'admin'
      ? '<span class="badge badge-primary">🛡️ Quản trị viên hệ thống</span>'
      : `
        <span class="badge ${tierClass}">${escapeHtml(rep.tier || 'Mới tham gia')}</span>
        <span style="font-size:0.85rem; margin-left:8px;">⭐ ${rep.averageRating || 0} (${rep.totalReviews || 0} đánh giá) · ${rep.completedTransactions || 0} giao dịch</span>
      `;

  const pubLink = document.getElementById('public-profile-link');
  if (pubLink && u.role !== 'admin') {
    pubLink.href = `/seller-profile.html?id=${u._id}`;
    pubLink.style.display = 'inline-flex';
  }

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


async function loadReceivedReviews(userId) {
  const section = document.getElementById('my-reviews');
  const listEl = document.getElementById('my-reviews-list');
  if (!section || !listEl) return;

  section.style.display = 'block';
  try {
    const res = await apiRequest(`/reviews/seller/${userId}`);
    const reviews = res.data || [];
    if (reviews.length === 0) {
      listEl.innerHTML = '<div class="empty-box">Bạn chưa nhận được đánh giá nào từ người mua.</div>';
      return;
    }

    listEl.innerHTML = reviews
      .map(
        (r) => `
        <div class="card">
          <div class="card-body">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
              <strong>${escapeHtml(r.reviewerId?.fullName || 'Sinh viên')}</strong>
              <span style="color:#f59e0b; font-weight:700;">${renderStars(r.rating)} (${r.rating}/5)</span>
            </div>
            <div style="font-size:0.82rem; color:var(--text-muted); margin-bottom:6px;">
              Thái độ: ${r.attitudeRating}/5 · Đúng mô tả: ${r.accuracyRating}/5 · ${formatDate(r.createdAt)}
            </div>
            <p>${escapeHtml(r.comment || 'Không có nhận xét văn bản.')}</p>
          </div>
        </div>
      `
      )
      .join('');
  } catch (err) {
    listEl.innerHTML = `<div class="empty-box">${escapeHtml(err.message)}</div>`;
  }
}

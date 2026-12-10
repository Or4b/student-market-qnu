let activeConvId = new URLSearchParams(window.location.search).get('conversationId');
let conversations = [];
let pollTimer = null;

document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth()) return;
  await loadConversations();

  if (activeConvId) {
    selectConversation(activeConvId);
  }

  document.getElementById('chat-form').addEventListener('submit', handleSendMessage);

  // Polling định kỳ mỗi 3.5 giây để nhận tin nhắn mới
  pollTimer = setInterval(() => {
    if (activeConvId) {
      fetchMessages(activeConvId, false);
    }
    loadConversations(false);
  }, 3500);
});

window.addEventListener('beforeunload', () => {
  if (pollTimer) clearInterval(pollTimer);
});

async function loadConversations(showLoading = true) {
  const listEl = document.getElementById('conversation-list');
  if (showLoading) {
    listEl.innerHTML = '<div class="loading-box"><div class="spinner"></div>Đang tải...</div>';
  }

  try {
    const res = await apiRequest('/conversations');
    conversations = res.data || [];

    if (conversations.length === 0) {
      listEl.innerHTML = '<div class="empty-box" style="border:none;">Bạn chưa có cuộc trò chuyện nào.</div>';
      return;
    }

    const me = AuthStorage.getUser();
    listEl.innerHTML = conversations
      .map((conv) => {
        const partner = conv.participants.find((p) => p._id !== me._id) || conv.participants[0];
        const isActive = conv._id === activeConvId;
        return `
          <div class="conv-item ${isActive ? 'active' : ''}" onclick="selectConversation('${conv._id}')">
            <img src="${escapeHtml(partner?.avatar || '/assets/images/default-avatar.svg')}" style="width:42px; height:42px; border-radius:50%; object-fit:cover;" />
            <div style="flex:1; min-width:0;">
              <div style="font-weight:700; font-size:0.92rem;">${escapeHtml(partner?.fullName || 'Sinh viên')}</div>
              ${conv.productId ? `<div style="font-size:0.76rem; color:var(--primary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">📦 ${escapeHtml(conv.productId.title)}</div>` : ''}
              <div style="font-size:0.8rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(conv.lastMessage || 'Bắt đầu trò chuyện')}</div>
            </div>
          </div>
        `;
      })
      .join('');
  } catch (err) {
    if (showLoading) listEl.innerHTML = `<div class="empty-box">${escapeHtml(err.message)}</div>`;
  }
}

window.selectConversation = async (convId) => {
  activeConvId = convId;
  const conv = conversations.find((c) => c._id === convId);
  const me = AuthStorage.getUser();

  if (conv) {
    const partner = conv.participants.find((p) => p._id !== me._id) || conv.participants[0];
    document.getElementById('chat-header').innerHTML = `
      <div>
        <strong>${escapeHtml(partner?.fullName || '')}</strong>
        ${conv.productId ? `<div style="font-size:0.82rem; color:var(--text-muted);">Về: <a href="/product-detail.html?id=${conv.productId._id}" style="color:var(--primary);">${escapeHtml(conv.productId.title)}</a></div>` : ''}
      </div>
      <a href="/seller-profile.html?id=${partner?._id}" class="btn btn-outline btn-sm">Xem hồ sơ</a>
    `;
  }

  document.getElementById('chat-form').style.display = 'flex';
  loadConversations(false);
  await fetchMessages(convId, true);
};

async function fetchMessages(convId, scrollToBottom) {
  const msgEl = document.getElementById('chat-messages');
  try {
    const res = await apiRequest(`/conversations/${convId}/messages`);
    const messages = res.data || [];
    const me = AuthStorage.getUser();

    if (messages.length === 0) {
      msgEl.innerHTML = '<div class="empty-box" style="margin:auto;">Hãy gửi lời chào để bắt đầu thương lượng!</div>';
      return;
    }

    msgEl.innerHTML = messages
      .map((m) => {
        const isMine = m.senderId?._id === me._id;
        return `
          <div class="msg-bubble ${isMine ? 'msg-mine' : 'msg-theirs'}">
            <div>${escapeHtml(m.content)}</div>
            <div class="msg-time">
              ${formatDate(m.createdAt)} ${isMine ? (m.isRead ? '· Đã xem' : '· Đã gửi') : ''}
            </div>
          </div>
        `;
      })
      .join('');

    if (scrollToBottom) {
      msgEl.scrollTop = msgEl.scrollHeight;
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleSendMessage(e) {
  e.preventDefault();
  const input = document.getElementById('chat-input');
  const content = input.value.trim();
  if (!content || !activeConvId) return;

  input.value = '';
  try {
    await apiRequest(`/conversations/${activeConvId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content })
    });
    await fetchMessages(activeConvId, true);
    loadConversations(false);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

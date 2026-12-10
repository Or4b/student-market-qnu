const editId = new URLSearchParams(window.location.search).get('id');

document.addEventListener('DOMContentLoaded', async () => {
  if (!requireAuth()) return;

  await loadCategories();
  setupTransactionTypeToggle();
  setupImagePreview();
  setupAiAssistant();

  if (editId) {
    document.getElementById('page-heading').textContent = 'Chỉnh sửa sản phẩm';
    document.getElementById('submit-btn').textContent = 'Lưu thay đổi';
    await loadExistingProduct(editId);
  }

  document.getElementById('product-form').addEventListener('submit', handleSubmit);
});

async function loadCategories() {
  const select = document.getElementById('categoryId');
  const res = await apiRequest('/categories');
  select.innerHTML = (res.data || [])
    .map((c) => `<option value="${c._id}">${escapeHtml(c.icon)} ${escapeHtml(c.name)}</option>`)
    .join('');
}

function setupTransactionTypeToggle() {
  const typeSelect = document.getElementById('transactionType');
  const priceGroup = document.getElementById('price-group');
  const exchangeGroup = document.getElementById('exchange-pref-group');

  const updateFields = () => {
    const val = typeSelect.value;
    priceGroup.style.display = val === 'exchange_only' ? 'none' : 'block';
    exchangeGroup.style.display = val === 'sell_only' ? 'none' : 'block';
  };

  typeSelect.addEventListener('change', updateFields);
  updateFields();
}

function setupImagePreview() {
  const input = document.getElementById('images');
  const preview = document.getElementById('image-preview');
  input.addEventListener('change', () => {
    preview.innerHTML = '';
    Array.from(input.files).slice(0, 5).forEach((file) => {
      const img = document.createElement('img');
      img.src = URL.createObjectURL(file);
      img.style.cssText = 'width: 82px; height: 82px; object-fit: cover; border-radius: 8px; border: 1px solid var(--border);';
      preview.appendChild(img);
    });
  });
}

async function loadExistingProduct(id) {
  try {
    const res = await apiRequest(`/products/${id}`);
    const p = res.data;
    document.getElementById('title').value = p.title;
    document.getElementById('categoryId').value = p.categoryId?._id || p.categoryId;
    document.getElementById('condition').value = p.condition;
    document.getElementById('transactionType').value = p.transactionType;
    document.getElementById('transactionType').dispatchEvent(new Event('change'));
    document.getElementById('price').value = p.price;
    document.getElementById('exchangePreference').value = p.exchangePreference || '';
    document.getElementById('location').value = p.location || '';
    document.getElementById('description').value = p.description;

    const preview = document.getElementById('image-preview');
    preview.innerHTML = (p.images || [])
      .map((src) => `<img src="${escapeHtml(src)}" style="width: 82px; height: 82px; object-fit: cover; border-radius: 8px; border: 1px solid var(--border);" />`)
      .join('');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleSubmit(e) {
  e.preventDefault();
  const btn = document.getElementById('submit-btn');
  const files = document.getElementById('images').files;

  if (!editId && files.length === 0) {
    showToast('Vui lòng chọn ít nhất 1 ảnh sản phẩm', 'error');
    return;
  }

  const formData = new FormData();
  formData.append('title', document.getElementById('title').value.trim());
  formData.append('categoryId', document.getElementById('categoryId').value);
  formData.append('condition', document.getElementById('condition').value);
  formData.append('transactionType', document.getElementById('transactionType').value);
  formData.append('price', document.getElementById('price').value || '0');
  formData.append('exchangePreference', document.getElementById('exchangePreference').value.trim());
  formData.append('location', document.getElementById('location').value.trim());
  formData.append('description', document.getElementById('description').value.trim());

  Array.from(files).slice(0, 5).forEach((file) => {
    formData.append('images', file);
  });

  btn.disabled = true;
  btn.textContent = 'Đang lưu...';

  try {
    if (editId) {
      await apiRequest(`/products/${editId}`, { method: 'PUT', body: formData });
      showToast('Cập nhật sản phẩm thành công!', 'success');
    } else {
      await apiRequest('/products', { method: 'POST', body: formData });
      showToast('Đăng sản phẩm thành công!', 'success');
    }
    setTimeout(() => {
      window.location.href = '/my-products.html';
    }, 500);
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = editId ? 'Lưu thay đổi' : 'Đăng sản phẩm';
  }
}

function setupAiAssistant() {
  const btn = document.getElementById('ai-suggest-btn');
  if (!btn) return;
  btn.addEventListener('click', runAiSuggestion);
}

async function runAiSuggestion() {
  const title = document.getElementById('title').value.trim();
  const description = document.getElementById('description').value.trim();
  const condition = document.getElementById('condition').value;
  const btn = document.getElementById('ai-suggest-btn');
  const resultBox = document.getElementById('ai-suggest-result');

  if (!title && !description) {
    showToast('Hãy nhập tên sản phẩm (hoặc mô tả) trước khi bấm gợi ý!', 'error');
    document.getElementById('title').focus();
    return;
  }

  btn.disabled = true;
  btn.textContent = '⏳ Đang phân tích...';

  try {
    const res = await apiRequest('/ai/suggest-listing', {
      method: 'POST',
      body: JSON.stringify({ title, description, condition })
    });

    const { categorySuggestion, priceSuggestion } = res.data;

    if (categorySuggestion.predictedCategoryId) {
      document.getElementById('categoryId').value = categorySuggestion.predictedCategoryId;
    }

    const topChips = (categorySuggestion.topPredictions || [])
      .map(
        (p, idx) => `
        <button type="button" class="ai-cat-chip ${idx === 0 ? 'active' : ''}" onclick="applyAiCategory('${p.categoryId || ''}', this)">
          ${escapeHtml(p.icon || '📦')} ${escapeHtml(p.category)}
        </button>
      `
      )
      .join('');

    const refsHtml = (priceSuggestion?.referenceItems || []).length
      ? `<div class="ai-meta-line">Tham khảo sản phẩm tương tự: ${priceSuggestion.referenceItems
          .map((r) => `${escapeHtml(r.title)} (${formatVND(r.price)})`)
          .join(' · ')}</div>`
      : '';

    resultBox.innerHTML = `
      <div class="ai-result-grid">
        <div class="ai-result-block">
          <div class="ai-block-label">📂 Danh mục đề xuất:</div>
          <div class="ai-chip-list">${topChips}</div>
        </div>
        <div class="ai-result-block">
          <div class="ai-block-label">💰 Mức giá tham khảo:</div>
          <div class="ai-price-highlight">
            <span>${formatVND(priceSuggestion.minPrice)} – ${formatVND(priceSuggestion.maxPrice)}</span>
            <button type="button" class="btn btn-accent btn-sm" onclick="applyAiPrice(${priceSuggestion.suggestedPrice})">
              Áp dụng ${formatVND(priceSuggestion.suggestedPrice)}
            </button>
          </div>
          ${refsHtml}
        </div>
      </div>
    `;
    resultBox.style.display = 'block';
    showToast(`Đã chọn danh mục gợi ý "${categorySuggestion.predictedCategory}"`, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '✨ Gợi ý nhanh';
  }
}

window.applyAiCategory = (catId, btnEl) => {
  if (!catId) return;
  document.getElementById('categoryId').value = catId;
  document.querySelectorAll('.ai-cat-chip').forEach((el) => el.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  showToast('Đã chọn danh mục gợi ý!', 'success');
};

window.applyAiPrice = (price) => {
  const typeSelect = document.getElementById('transactionType');
  if (typeSelect.value === 'exchange_only') {
    typeSelect.value = 'both';
    typeSelect.dispatchEvent(new Event('change'));
  }
  document.getElementById('price').value = price;
  showToast(`Đã điền mức giá đề xuất ${formatVND(price)}`, 'success');
};

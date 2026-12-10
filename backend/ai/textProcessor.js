/**
 * Module xử lý ngôn ngữ tự nhiên (NLP) tiếng Việt thuần Node.js
 * Hỗ trợ: chuẩn hóa văn bản, tách từ (unigram + bigram), loại bỏ stopword,
 * và bổ sung dạng không dấu để tăng độ phủ khi người dùng gõ không dấu.
 */

const VIETNAMESE_STOPWORDS = new Set([
  'và', 'của', 'là', 'có', 'cho', 'với', 'các', 'được', 'trong', 'một',
  'những', 'này', 'khi', 'rất', 'đã', 'còn', 'bạn', 'mình', 'em', 'anh',
  'chị', 'tôi', 'nên', 'cần', 'bán', 'mua', 'đổi', 'nhượng', 'lại', 'thanh',
  'lý', 'giá', 'rẻ', 'tốt', 'đẹp', 'dùng', 'sử', 'dụng', 'nhiều', 'ít',
  'hơn', 'nhất', 'tại', 'ở', 'về', 'từ', 'đến', 'để', 'nhưng', 'vì',
  'do', 'nếu', 'thì', 'mà', 'hay', 'hoặc', 'cũng', 'vẫn', 'đang', 'sẽ',
  'không', 'chưa', 'hơi', 'khá', 'siêu', 'cực', 'luôn', 'nha', 'nhé', 'ạ',
  'pass', 'gấp', 'nhanh', 'sinh', 'viên', 'sv', 'ktx', 'trọ', 'phòng',
  'hàng', 'chính', 'hãng', 'nguyên', 'bản', 'còn', 'mới', 'cũ', 'qua',
  'va', 'cua', 'la', 'co', 'cho', 'voi', 'cac', 'duoc', 'trong', 'mot',
  'nhung', 'nay', 'khi', 'rat', 'da', 'con', 'ban', 'minh', 'can', 'mua',
  'doi', 'nhuong', 'lai', 'thanh', 'ly', 'gia', 're', 'tot', 'dep', 'dung',
  'su', 'nhieu', 'it', 'hon', 'nhat', 'tai', 'o', 've', 'tu', 'den', 'de',
  'khong', 'chua', 'hoi', 'kha', 'sinh', 'vien', 'phong', 'moi', 'cu'
]);

function removeVietnameseTones(str) {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function normalizeText(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Tách văn bản thành danh sách đặc trưng (unigram + bigram có dấu và không dấu)
 * @param {string} text
 * @returns {string[]}
 */
function tokenize(text) {
  const normalized = normalizeText(text);
  if (!normalized) return [];

  const rawWords = normalized.split(' ').filter((w) => w.length >= 2 && !VIETNAMESE_STOPWORDS.has(w));
  const tokens = [];

  for (let i = 0; i < rawWords.length; i++) {
    const w = rawWords[i];
    tokens.push(w);

    const folded = removeVietnameseTones(w);
    if (folded !== w && folded.length >= 2) {
      tokens.push(`nf:${folded}`);
    }

    if (i < rawWords.length - 1) {
      const next = rawWords[i + 1];
      tokens.push(`${w}_${next}`);
      const foldedNext = removeVietnameseTones(next);
      if (folded !== w || foldedNext !== next) {
        tokens.push(`nf:${folded}_${foldedNext}`);
      }
    }
  }

  return tokens;
}

module.exports = {
  VIETNAMESE_STOPWORDS,
  removeVietnameseTones,
  normalizeText,
  tokenize
};

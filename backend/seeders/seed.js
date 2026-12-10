const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const connectDB = require('../config/db');
const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const ExchangeRequest = require('../models/ExchangeRequest');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Review = require('../models/Review');
const { recalculateSellerReputation } = require('../services/reputationService');
const { slugify } = require('../utils/helpers');

const UPLOAD_PRODUCTS_DIR = path.join(__dirname, '..', 'uploads', 'products');

/**
 * Tạo ảnh SVG minh họa đồng bộ, sắc nét lưu cục bộ trong backend/uploads/products/
 * Đảm bảo 100% ảnh hiển thị ổn định, không phụ thuộc link ngoài bị lỗi.
 */
function ensureProductSvg(filename, { title, subtitle, bg1, bg2, icon }) {
  if (!fs.existsSync(UPLOAD_PRODUCTS_DIR)) {
    fs.mkdirSync(UPLOAD_PRODUCTS_DIR, { recursive: true });
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="600" fill="url(#g)"/>
  <circle cx="400" cy="235" r="110" fill="rgba(255,255,255,0.2)"/>
  <text x="400" y="265" font-size="110" text-anchor="middle" dominant-baseline="middle">${icon}</text>
  <rect x="60" y="395" width="680" height="140" rx="18" fill="rgba(15,23,42,0.45)"/>
  <text x="400" y="452" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="700" fill="#ffffff" text-anchor="middle">${title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>
  <text x="400" y="500" font-family="Segoe UI, Arial, sans-serif" font-size="20" fill="#e2e8f0" text-anchor="middle">${subtitle.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>
</svg>`;
  fs.writeFileSync(path.join(UPLOAD_PRODUCTS_DIR, filename), svg, 'utf8');
  return `/uploads/products/${filename}`;
}

const CATEGORIES_DATA = [
  { name: 'Giáo trình và sách tham khảo', icon: '📚', description: 'Giáo trình đại cương, chuyên ngành, đề thi cũ' },
  { name: 'Sách ngoại ngữ', icon: '🌐', description: 'Tài liệu TOEIC, IELTS, tiếng Nhật, tiếng Trung' },
  { name: 'Bàn ghế, giường và kệ', icon: '🪑', description: 'Bàn học gấp gọn, ghế xoay, kệ sách phòng trọ' },
  { name: 'Quạt, đèn và thiết bị điện', icon: '💡', description: 'Quạt đứng, đèn bàn chống cận, ổ cắm điện' },
  { name: 'Đồ dùng nhà bếp', icon: '🍳', description: 'Nồi cơm điện, ấm siêu tốc, bếp từ mini' },
  { name: 'Balo và túi xách', icon: '🎒', description: 'Balo laptop, túi đeo chéo, cặp đi học' },
  { name: 'Đồ dùng học tập', icon: '✏️', description: 'Máy tính Casio, vở, thước, bảng vẽ' },
  { name: 'Thiết bị điện tử', icon: '💻', description: 'Chuột, bàn phím, tai nghe, USB, giá đỡ laptop' },
  { name: 'Đồ dùng sinh hoạt cá nhân', icon: '🧴', description: 'Gương, móc áo, giỏ đựng đồ, bình giữ nhiệt' },
  { name: 'Các sản phẩm khác', icon: '📦', description: 'Vật dụng sinh viên khác' }
];

const seedDatabase = async () => {
  await connectDB();
  console.log('Đang dọn dẹp dữ liệu cũ để seed an toàn...');

  await Promise.all([
    Review.deleteMany({}),
    Message.deleteMany({}),
    Conversation.deleteMany({}),
    ExchangeRequest.deleteMany({}),
    Order.deleteMany({}),
    Cart.deleteMany({}),
    Product.deleteMany({}),
    Category.deleteMany({}),
    User.deleteMany({})
  ]);

  // 1. Tạo danh mục
  const categories = await Category.insertMany(
    CATEGORIES_DATA.map((c) => ({ ...c, slug: slugify(c.name) }))
  );
  const catMap = {};
  categories.forEach((c) => {
    catMap[c.name] = c._id;
  });

  // 2. Tạo 1 Admin và 6 User sinh viên
  const adminHash = await User.hashPassword('Admin@123');
  const userHash = await User.hashPassword('User@123');

  const users = await User.insertMany([
    {
      fullName: 'Quản trị viên Student Market',
      email: 'admin@studentmarket.edu.vn',
      passwordHash: adminHash,
      phone: '0900000001',
      university: 'Ban quản trị hệ thống',
      role: 'admin'
    },
    {
      fullName: 'Nguyễn Văn An',
      email: 'an.nguyen@sv.edu.vn',
      passwordHash: userHash,
      phone: '0901111222',
      studentId: '4551050001',
      university: 'ĐH Quy Nhơn – Khoa CNTT',
      address: 'KTX C2, ĐH Quy Nhơn',
      bio: 'Sinh viên năm 3 Khoa CNTT ĐH Quy Nhơn, hay thanh lý giáo trình và phụ kiện máy tính.'
    },
    {
      fullName: 'Trần Thị Bình',
      email: 'binh.tran@sv.edu.vn',
      passwordHash: userHash,
      phone: '0902222333',
      studentId: '4551020014',
      university: 'ĐH Quy Nhơn – Khoa Kinh tế & Kế toán',
      address: 'KTX C1, ĐH Quy Nhơn',
      bio: 'Thanh lý sách ngoại ngữ, giáo trình kinh tế và đồ dùng phòng trọ sạch đẹp.'
    },
    {
      fullName: 'Lê Minh Chí',
      email: 'chi.le@sv.edu.vn',
      passwordHash: userHash,
      phone: '0903333444',
      studentId: '4451080045',
      university: 'ĐH Quy Nhơn – Khoa Kỹ thuật & Công nghệ',
      address: 'Phường Ngô Mây, Quy Nhơn',
      bio: 'Sinh viên năm cuối ra trường cần nhượng lại đồ phòng trọ giá mềm gần trường.'
    },
    {
      fullName: 'Phạm Thùy Dung',
      email: 'dung.pham@sv.edu.vn',
      passwordHash: userHash,
      phone: '0904444555',
      studentId: '4651010089',
      university: 'ĐH Quy Nhơn – Khoa Toán & Thống kê',
      address: 'KTX C3, ĐH Quy Nhơn',
      bio: 'Thích trao đổi giáo trình, sách ngoại ngữ và đồ dùng học tập tại thư viện trường.'
    },
    {
      fullName: 'Hoàng Gia Em',
      email: 'em.hoang@sv.edu.vn',
      passwordHash: userHash,
      phone: '0905555666',
      studentId: '4551050120',
      university: 'ĐH Quy Nhơn – Khoa CNTT',
      address: 'Đường Nguyễn Thái Học, Quy Nhơn',
      bio: 'Chuyên đồ điện tử, phụ kiện laptop cho sinh viên ĐH Quy Nhơn.'
    },
    {
      fullName: 'Vũ Hương Giang',
      email: 'giang.vu@sv.edu.vn',
      passwordHash: userHash,
      phone: '0906666777',
      studentId: '4751030015',
      university: 'ĐH Quy Nhơn – Khoa Ngoại ngữ',
      address: 'KTX C4, ĐH Quy Nhơn',
      bio: 'Sinh viên năm nhất tìm mua và đổi giáo trình đại cương.'
    },
    {
      fullName: 'Đỗ Mạnh Hùng',
      email: 'hung.do@sv.edu.vn',
      passwordHash: userHash,
      phone: '0907777888',
      studentId: '4551050012',
      university: 'ĐH Quy Nhơn – Khoa CNTT',
      address: 'Đường An Dương Vương, Quy Nhơn',
      bio: 'Sinh viên năm 4 CNTT, chuyên thanh lý sách lập trình và phụ kiện công nghệ uy tín.'
    },
    {
      fullName: 'Võ Ngọc Khánh',
      email: 'khanh.vo@sv.edu.vn',
      passwordHash: userHash,
      phone: '0908888999',
      studentId: '4551040034',
      university: 'ĐH Quy Nhơn – Khoa Sư phạm',
      address: 'KTX C5, ĐH Quy Nhơn',
      bio: 'Thanh lý đồ dùng học tập và sách ngoại ngữ sạch đẹp.'
    },
    {
      fullName: 'Bùi Thị Thùy Linh',
      email: 'linh.bui@sv.edu.vn',
      passwordHash: userHash,
      phone: '0909999000',
      studentId: '4551020056',
      university: 'ĐH Quy Nhơn – Khoa Kinh tế & Kế toán',
      address: 'Phường Ngô Mây, Quy Nhơn',
      bio: 'Bán đồ dùng phòng trọ và vật dụng sinh viên.'
    },
    {
      fullName: 'Trần Quang Minh',
      email: 'minh.tran@sv.edu.vn',
      passwordHash: userHash,
      phone: '0911222333',
      studentId: '4651050078',
      university: 'ĐH Quy Nhơn – Khoa CNTT',
      address: 'Phường Nguyễn Văn Cừ, Quy Nhơn',
      bio: 'Tân sinh viên tìm mua giáo trình và bàn học gấp gọn.'
    },
    {
      fullName: 'Nguyễn Hoàng Nam',
      email: 'nam.nguyen@sv.edu.vn',
      passwordHash: userHash,
      phone: '0912333444',
      studentId: '4451080091',
      university: 'ĐH Quy Nhơn – Khoa Kỹ thuật & Công nghệ',
      address: 'Đường Hoàng Văn Thụ, Quy Nhơn',
      bio: 'Tài khoản bị khóa do đăng tin spam nhiều lần.',
      isLocked: true
    },
    {
      fullName: 'Lê Thị Kiều Oanh',
      email: 'oanh.le@sv.edu.vn',
      passwordHash: userHash,
      phone: '0913444555',
      studentId: '4451020105',
      university: 'ĐH Quy Nhơn – Khoa Kinh tế & Kế toán',
      address: 'KTX C6, ĐH Quy Nhơn',
      bio: 'Tài khoản bị khóa do báo cáo giao hàng sai mô tả.',
      isLocked: true
    }
  ]);

  const [, an, binh, chi, dung, em, giang, hung, khanh, linh, minh, nam, oanh] = users;

  // 3. Tạo 24 sản phẩm mẫu với ảnh cục bộ đồng bộ
  const rawProducts = [
    {
      sellerId: an._id,
      categoryId: catMap['Giáo trình và sách tham khảo'],
      title: 'Giáo trình Cấu trúc dữ liệu & Giải thuật',
      description: 'Sách còn mới 90%, không rách trang, có ghi chú các dạng bài tập thi cuối kỳ.',
      price: 45000,
      condition: 'like_new',
      transactionType: 'both',
      exchangePreference: 'Đổi lấy giáo trình Cơ sở dữ liệu hoặc Mạng máy tính',
      isFeatured: true,
      svg: { title: 'Giáo trình CTDL & Giải thuật', subtitle: '45.000đ · Như mới', bg1: '#1e3a8a', bg2: '#3b82f6', icon: '📘' }
    },
    {
      sellerId: an._id,
      categoryId: catMap['Giáo trình và sách tham khảo'],
      title: 'Bộ 3 cuốn Giải tích 1, 2 & Đại số tuyến tính',
      description: 'Bộ sách đại cương ĐH Quy Nhơn, tặng kèm tập đề cương ôn thi giữa kỳ.',
      price: 65000,
      condition: 'used',
      transactionType: 'sell_only',
      isFeatured: true,
      svg: { title: 'Giải tích & Đại số tuyến tính', subtitle: 'Bộ 3 cuốn · 65.000đ', bg1: '#0f766e', bg2: '#14b8a6', icon: '📐' }
    },
    {
      sellerId: binh._id,
      categoryId: catMap['Giáo trình và sách tham khảo'],
      title: 'Giáo trình Kinh tế vi mô (UEH)',
      description: 'Sách bản in chính thức, sạch sẽ, không viết bậy.',
      price: 0,
      condition: 'like_new',
      transactionType: 'exchange_only',
      exchangePreference: 'Muốn đổi lấy sách Nguyên lý kế toán hoặc Kinh tế vĩ mô',
      svg: { title: 'Giáo trình Kinh tế vi mô', subtitle: 'Chỉ trao đổi', bg1: '#c2410c', bg2: '#f97316', icon: '📊' }
    },
    {
      sellerId: binh._id,
      categoryId: catMap['Sách ngoại ngữ'],
      title: 'Combo ETS TOEIC 2024 (LC + RC)',
      description: 'Sách in rõ nét, chưa làm đáp án bằng bút bi, chỉ đánh dấu nhẹ bút chì.',
      price: 85000,
      condition: 'like_new',
      transactionType: 'both',
      exchangePreference: 'Đổi sách IELTS Cambridge 17 hoặc 18',
      isFeatured: true,
      svg: { title: 'Combo ETS TOEIC 2024', subtitle: '85.000đ · Như mới', bg1: '#4338ca', bg2: '#6366f1', icon: '🎧' }
    },
    {
      sellerId: giang._id,
      categoryId: catMap['Sách ngoại ngữ'],
      title: 'Giáo trình Minna no Nihongo Sơ cấp 1',
      description: 'Kèm bản dịch và giải thích ngữ pháp, phù hợp người mới học tiếng Nhật.',
      price: 55000,
      condition: 'used',
      transactionType: 'sell_only',
      svg: { title: 'Minna no Nihongo Sơ cấp 1', subtitle: '55.000đ · Đã sử dụng', bg1: '#be123c', bg2: '#f43f5e', icon: '🇯🇵' }
    },
    {
      sellerId: dung._id,
      categoryId: catMap['Sách ngoại ngữ'],
      title: 'Sách luyện thi IELTS Writing Task 1 & 2',
      description: 'Tài liệu tổng hợp bài mẫu band 7.5+, có ghi chú từ vựng hay.',
      price: 0,
      condition: 'like_new',
      transactionType: 'exchange_only',
      exchangePreference: 'Đổi lấy bình giữ nhiệt hoặc đèn bàn học',
      svg: { title: 'IELTS Writing Task 1 & 2', subtitle: 'Chỉ trao đổi', bg1: '#7c2d12', bg2: '#ea580c', icon: '✍️' }
    },
    {
      sellerId: chi._id,
      categoryId: catMap['Bàn ghế, giường và kệ'],
      title: 'Bàn học gỗ gấp gọn sinh viên 60x40cm',
      description: 'Mặt bàn phủ melamine chống nước, chân thép chắc chắn, tiện để trên giường hoặc sàn.',
      price: 90000,
      condition: 'used',
      transactionType: 'sell_only',
      svg: { title: 'Bàn học gỗ gấp gọn', subtitle: '90.000đ · Chắc chắn', bg1: '#78350f', bg2: '#d97706', icon: '🪑' }
    },
    {
      sellerId: chi._id,
      categoryId: catMap['Bàn ghế, giường và kệ'],
      title: 'Kệ sách gỗ 4 tầng lắp ghép phòng trọ',
      description: 'Cao 1m2, đựng được nhiều giáo trình nặng, dễ tháo lắp khi chuyển trọ.',
      price: 160000,
      condition: 'like_new',
      transactionType: 'sell_only',
      isFeatured: true,
      svg: { title: 'Kệ sách gỗ 4 tầng', subtitle: '160.000đ · Như mới', bg1: '#3f6212', bg2: '#65a30d', icon: '🗄️' }
    },
    {
      sellerId: binh._id,
      categoryId: catMap['Bàn ghế, giường và kệ'],
      title: 'Ghế xoay văn phòng lưới lưng thoáng khí',
      description: 'Nâng hạ thủy lực bình thường, bánh xe chạy êm, hơi xước nhẹ ở tay vịn.',
      price: 320000,
      condition: 'used',
      transactionType: 'sell_only',
      svg: { title: 'Ghế xoay lưới học bài', subtitle: '320.000đ · Êm ái', bg1: '#334155', bg2: '#64748b', icon: '💺' }
    },
    {
      sellerId: chi._id,
      categoryId: catMap['Quạt, đèn và thiết bị điện'],
      title: 'Quạt đứng Senko 3 cấp độ gió',
      description: 'Chạy êm, gió mạnh, đã vệ sinh cánh quạt sạch sẽ trước khi đăng.',
      price: 180000,
      condition: 'used',
      transactionType: 'sell_only',
      svg: { title: 'Quạt đứng Senko', subtitle: '180.000đ · Gió mát', bg1: '#0369a1', bg2: '#0ea5e9', icon: '🌀' }
    },
    {
      sellerId: dung._id,
      categoryId: catMap['Quạt, đèn và thiết bị điện'],
      title: 'Đèn bàn học LED chống cận Rạng Đông',
      description: 'Ánh sáng vàng dịu mắt, cần đèn gập linh hoạt, dùng rất giữ gìn.',
      price: 75000,
      condition: 'like_new',
      transactionType: 'both',
      exchangePreference: 'Đổi lấy ổ cắm điện Lioa hoặc balo đi học',
      svg: { title: 'Đèn bàn LED chống cận', subtitle: '75.000đ · Bảo vệ mắt', bg1: '#a16207', bg2: '#eab308', icon: '💡' }
    },
    {
      sellerId: em._id,
      categoryId: catMap['Quạt, đèn và thiết bị điện'],
      title: 'Ổ cắm điện đa năng 4 lỗ kèm cổng USB',
      description: 'Dây dài 3m, có công tắc riêng từng ổ, an toàn cho laptop và điện thoại.',
      price: 65000,
      condition: 'new',
      transactionType: 'sell_only',
      svg: { title: 'Ổ cắm điện 4 lỗ + USB', subtitle: '65.000đ · Mới 100%', bg1: '#1e293b', bg2: '#475569', icon: '🔌' }
    },
    {
      sellerId: chi._id,
      categoryId: catMap['Đồ dùng nhà bếp'],
      title: 'Nồi cơm điện mini 1.2L cho 1-2 người',
      description: 'Lòng nồi chống dính còn nguyên vẹn, nấu cơm nhanh, phù hợp sinh viên ở trọ.',
      price: 190000,
      condition: 'used',
      transactionType: 'sell_only',
      svg: { title: 'Nồi cơm điện mini 1.2L', subtitle: '190.000đ · Tiết kiệm điện', bg1: '#b91c1c', bg2: '#ef4444', icon: '🍚' }
    },
    {
      sellerId: binh._id,
      categoryId: catMap['Đồ dùng nhà bếp'],
      title: 'Ấm siêu tốc inox 1.8L Sunhouse',
      description: 'Đun sôi nhanh trong 3 phút, tự ngắt khi sôi, còn bảo hành 2 tháng.',
      price: 95000,
      condition: 'like_new',
      transactionType: 'both',
      exchangePreference: 'Đổi lấy kệ đựng đồ hoặc giáo trình TOEIC',
      svg: { title: 'Ấm siêu tốc Sunhouse 1.8L', subtitle: '95.000đ · Đun nhanh', bg1: '#0f766e', bg2: '#2dd4bf', icon: '🫖' }
    },
    {
      sellerId: giang._id,
      categoryId: catMap['Balo và túi xách'],
      title: 'Balo laptop 15.6 inch chống nước nhẹ',
      description: 'Nhiều ngăn tiện lợi, đệm vai êm, không sứt chỉ.',
      price: 140000,
      condition: 'like_new',
      transactionType: 'both',
      exchangePreference: 'Đổi lấy túi tote vải hoặc sách ngoại ngữ',
      svg: { title: 'Balo laptop 15.6 inch', subtitle: '140.000đ · Chống nước', bg1: '#1d4ed8', bg2: '#60a5fa', icon: '🎒' }
    },
    {
      sellerId: dung._id,
      categoryId: catMap['Balo và túi xách'],
      title: 'Túi đeo chéo canvas đi học nhỏ gọn',
      description: 'Đựng vừa iPad 11 inch, sổ tay và hộp bút.',
      price: 0,
      condition: 'like_new',
      transactionType: 'exchange_only',
      exchangePreference: 'Đổi lấy bình giữ nhiệt hoặc sách kỹ năng',
      svg: { title: 'Túi đeo chéo Canvas', subtitle: 'Chỉ trao đổi', bg1: '#9a3412', bg2: '#fb923c', icon: '👜' }
    },
    {
      sellerId: an._id,
      categoryId: catMap['Đồ dùng học tập'],
      title: 'Máy tính khoa học Casio FX-580VN X',
      description: 'Hàng chính hãng Bitex còn tem chống giả, phím bấm nhạy, pin mới thay.',
      price: 380000,
      condition: 'like_new',
      transactionType: 'sell_only',
      isFeatured: true,
      svg: { title: 'Casio FX-580VN X Chính hãng', subtitle: '380.000đ · Đủ tem Bitex', bg1: '#1e1b4b', bg2: '#4338ca', icon: '🧮' }
    },
    {
      sellerId: giang._id,
      categoryId: catMap['Đồ dùng học tập'],
      title: 'Combo 5 quyển vở Campus B5 + Bút highlight',
      description: 'Mua dư đầu học kỳ nên nhượng lại cho bạn nào cần.',
      price: 40000,
      condition: 'new',
      transactionType: 'both',
      exchangePreference: 'Đổi lấy 1 quyển giáo trình Triết học Mác-Lênin',
      svg: { title: 'Combo Vở Campus & Bút', subtitle: '40.000đ · Mới 100%', bg1: '#047857', bg2: '#34d399', icon: '📓' }
    },
    {
      sellerId: em._id,
      categoryId: catMap['Thiết bị điện tử'],
      title: 'Chuột không dây Logitech M331 Silent',
      description: 'Click siêu êm không ồn khi học ở thư viện, kèm đầu thu USB.',
      price: 165000,
      condition: 'like_new',
      transactionType: 'sell_only',
      isFeatured: true,
      svg: { title: 'Logitech M331 Silent', subtitle: '165.000đ · Siêu êm', bg1: '#312e81', bg2: '#6366f1', icon: '🖱️' }
    },
    {
      sellerId: em._id,
      categoryId: catMap['Thiết bị điện tử'],
      title: 'Bàn phím cơ DareU EK87 Blue Switch',
      description: 'Led đơn sắc, gõ nảy tốt cho dân IT code đồ án, vệ sinh sạch sẽ.',
      price: 290000,
      condition: 'used',
      transactionType: 'both',
      exchangePreference: 'Đổi lấy tai nghe chụp tai hoặc giá đỡ laptop nhôm',
      svg: { title: 'Bàn phím cơ DareU EK87', subtitle: '290.000đ · Blue Switch', bg1: '#4c1d95', bg2: '#8b5cf6', icon: '⌨️' }
    },
    {
      sellerId: an._id,
      categoryId: catMap['Thiết bị điện tử'],
      title: 'Tai nghe chụp tai Bluetooth Sony WH-CH510',
      description: 'Pin trâu 30 tiếng, kết nối ổn định, đệm tai còn êm.',
      price: 450000,
      condition: 'used',
      transactionType: 'sell_only',
      svg: { title: 'Tai nghe Sony WH-CH510', subtitle: '450.000đ · Pin 30h', bg1: '#0f172a', bg2: '#334155', icon: '🎧' }
    },
    {
      sellerId: dung._id,
      categoryId: catMap['Đồ dùng sinh hoạt cá nhân'],
      title: 'Bình giữ nhiệt Lock&Lock 500ml inox 304',
      description: 'Giữ nóng/lạnh 8 tiếng, chưa qua sử dụng, còn hộp.',
      price: 130000,
      condition: 'new',
      transactionType: 'both',
      exchangePreference: 'Đổi lấy đèn bàn học hoặc balo nhỏ',
      svg: { title: 'Bình giữ nhiệt Lock&Lock', subtitle: '130.000đ · Mới 100%', bg1: '#0e7490', bg2: '#22d3ee', icon: '🥤' }
    },
    {
      sellerId: giang._id,
      categoryId: catMap['Đồ dùng sinh hoạt cá nhân'],
      title: 'Gương soi toàn thân khung gỗ để góc phòng',
      description: 'Cao 1m5, soi rõ không méo hình, phù hợp phòng trọ nữ.',
      price: 150000,
      condition: 'like_new',
      transactionType: 'sell_only',
      svg: { title: 'Gương soi toàn thân', subtitle: '150.000đ · Khung gỗ', bg1: '#831843', bg2: '#ec4899', icon: '🪞' }
    },
    {
      sellerId: chi._id,
      categoryId: catMap['Các sản phẩm khác'],
      title: 'Giá đỡ laptop hợp kim nhôm gấp gọn',
      description: 'Nâng 6 nấc giúp ngồi code không bị mỏi cổ, tặng kèm túi vải.',
      price: 70000,
      condition: 'like_new',
      transactionType: 'sell_only',
      svg: { title: 'Giá đỡ laptop hợp kim nhôm', subtitle: '70.000đ · 6 nấc chỉnh', bg1: '#374151', bg2: '#6b7280', icon: '💻' }
    }
  ];

  // Bổ sung thêm 76 sản phẩm đa dạng để mỗi trong 10 danh mục có đúng 10 sản phẩm (Tổng 100 sản phẩm)
  const sellerPool = [an, binh, chi, dung, em, giang, hung, khanh, linh, minh];
  const categoryThemes = {
    'Giáo trình và sách tham khảo': { bg1: '#1e3a8a', bg2: '#3b82f6', icon: '📚' },
    'Sách ngoại ngữ': { bg1: '#4338ca', bg2: '#6366f1', icon: '🌐' },
    'Bàn ghế, giường và kệ': { bg1: '#78350f', bg2: '#d97706', icon: '🪑' },
    'Quạt, đèn và thiết bị điện': { bg1: '#0369a1', bg2: '#0ea5e9', icon: '💡' },
    'Đồ dùng nhà bếp': { bg1: '#b91c1c', bg2: '#ef4444', icon: '🍳' },
    'Balo và túi xách': { bg1: '#1d4ed8', bg2: '#60a5fa', icon: '🎒' },
    'Đồ dùng học tập': { bg1: '#047857', bg2: '#10b981', icon: '✏️' },
    'Thiết bị điện tử': { bg1: '#4c1d95', bg2: '#8b5cf6', icon: '💻' },
    'Đồ dùng sinh hoạt cá nhân': { bg1: '#0e7490', bg2: '#06b6d4', icon: '🧴' },
    'Các sản phẩm khác': { bg1: '#374151', bg2: '#6b7280', icon: '📦' }
  };

  const extraProductsSpec = [
    // +7 Giáo trình và sách tham khảo (tổng 10)
    ['Giáo trình và sách tham khảo', 'Giáo trình Cơ sở dữ liệu và SQL chuẩn', 'Sách chuyên ngành CNTT, có bài tập thiết kế ERD và câu truy vấn SQL ôn thi.', 50000, 'like_new', 'both', 'Đổi lấy giáo trình Mạng máy tính'],
    ['Giáo trình và sách tham khảo', 'Giáo trình Mạng máy tính & Truyền thông dữ liệu', 'Bản in rõ đẹp, không viết bậy, tặng kèm sơ đồ mô hình OSI và TCP/IP.', 55000, 'used', 'sell_only', ''],
    ['Giáo trình và sách tham khảo', 'Giáo trình Triết học Mác - Lênin bộ mới', 'Đã bọc bìa nilon sạch sẽ, còn mới 95%, phù hợp sinh viên năm nhất.', 35000, 'like_new', 'both', 'Đổi lấy giáo trình Kinh tế chính trị'],
    ['Giáo trình và sách tham khảo', 'Giáo trình Xác suất thống kê ứng dụng', 'Kèm bảng tra phân phối chuẩn và bộ đề thi mẫu các năm gần đây.', 42000, 'used', 'sell_only', ''],
    ['Giáo trình và sách tham khảo', 'Giáo trình Lập trình hướng đối tượng Java', 'Sách tham khảo thực hành OOP, nhiều ví dụ minh họa dễ hiểu.', 68000, 'like_new', 'sell_only', ''],
    ['Giáo trình và sách tham khảo', 'Giáo trình Nguyên lý kế toán doanh nghiệp', 'Kèm sách bài tập và lời giải chi tiết, không bị rách gáy.', 48000, 'used', 'both', 'Đổi lấy sách Kinh tế vĩ mô'],
    ['Giáo trình và sách tham khảo', 'Giáo trình Hệ điều hành Linux và Windows', 'Sách chuyên ngành Công nghệ thông tin, còn mới đẹp.', 58000, 'like_new', 'sell_only', ''],

    // +7 Sách ngoại ngữ (tổng 10)
    ['Sách ngoại ngữ', 'Bộ sách IELTS Cambridge 17 & 18 kèm đáp án', 'Giấy trắng sắc nét, chưa khoanh đáp án, tặng link file nghe audio.', 95000, 'like_new', 'both', 'Đổi lấy combo ETS TOEIC 2024'],
    ['Sách ngoại ngữ', 'Sách Hackers TOEIC Reading & Listening', 'Tài liệu luyện mục tiêu 750+ TOEIC, trình bày rõ ràng dễ tự học.', 90000, 'used', 'sell_only', ''],
    ['Sách ngoại ngữ', 'Giáo trình Hán ngữ 6 quyển tập 1 và tập 2', 'Phù hợp người mới bắt đầu học tiếng Trung HSK1 HSK2, sách sạch đẹp.', 75000, 'like_new', 'sell_only', ''],
    ['Sách ngoại ngữ', 'Giáo trình Tiếng Hàn tổng hợp Sơ cấp 1', 'Kèm sách bài tập luyện viết bảng chữ cái Hangul, còn rất mới.', 65000, 'like_new', 'both', 'Đổi lấy sách ngữ pháp tiếng Anh'],
    ['Sách ngoại ngữ', 'Sách 600 từ vựng thiết yếu cho kỳ thi TOEIC', 'Có phiên âm quốc tế và ví dụ câu sát đề thi thật.', 40000, 'used', 'sell_only', ''],
    ['Sách ngoại ngữ', 'Sách Ngữ pháp Tiếng Anh Mai Lan Hương', 'Bản có giải thích chi tiết kèm bài tập tự luyện ôn thi đầu ra.', 52000, 'used', 'sell_only', ''],
    ['Sách ngoại ngữ', 'Sách luyện đề JLPT N4 N5 tiếng Nhật', 'Tổng hợp đề đọc hiểu, Kanji và ngữ pháp sát cấu trúc đề JLPT.', 60000, 'like_new', 'sell_only', ''],

    // +7 Bàn ghế, giường và kệ (tổng 10)
    ['Bàn ghế, giường và kệ', 'Bàn học chân sắt chữ K mặt gỗ MDF 1m2', 'Rộng rãi để laptop và màn hình rời, khung sắt sơn tĩnh điện chắc chắn.', 310000, 'used', 'sell_only', ''],
    ['Bàn ghế, giường và kệ', 'Ghế tựa nhựa cao cấp ngồi học phòng trọ', 'Nhựa PP dày dặn, tựa lưng êm, không nứt vỡ.', 85000, 'like_new', 'sell_only', ''],
    ['Bàn ghế, giường và kệ', 'Kệ dép inox 4 tầng gọn gàng cho phòng trọ', 'Chống gỉ sét, chứa được 12 đôi giày dép, dễ tháo lắp.', 90000, 'like_new', 'both', 'Đổi lấy đèn bàn học chống cận'],
    ['Bàn ghế, giường và kệ', 'Tủ vải đựng quần áo khung thép 3 buồng', 'Khớp nối chắc chắn, vải không dệt chống bụi ẩm rất tiện cho sinh viên.', 175000, 'used', 'sell_only', ''],
    ['Bàn ghế, giường và kệ', 'Kệ đa năng 3 tầng có bánh xe đẩy', 'Đựng sách vở, đồ cá nhân hoặc đồ bếp, bánh xe trượt êm.', 140000, 'like_new', 'sell_only', ''],
    ['Bàn ghế, giường và kệ', 'Bàn trà ngồi bệt kiểu Nhật gỗ thông 70x45cm', 'Gỗ tự nhiên đã bào nhẵn, chắc chắn không rung lắc.', 135000, 'used', 'sell_only', ''],
    ['Bàn ghế, giường và kệ', 'Kệ gỗ để màn hình máy tính kèm hộc kéo', 'Nâng tầm mắt chống mỏi cổ khi học online, có ngăn để bàn phím.', 115000, 'like_new', 'both', 'Đổi lấy chuột không dây'],

    // +7 Quạt, đèn và thiết bị điện (tổng 10)
    ['Quạt, đèn và thiết bị điện', 'Quạt hộp tản gió nhỏ gọn để bàn học', 'Chạy êm, tiết kiệm điện, có hẹn giờ tắt ban đêm cho phòng trọ.', 150000, 'used', 'sell_only', ''],
    ['Quạt, đèn và thiết bị điện', 'Quạt tích điện mini kẹp bàn sạc Type-C', 'Dùng cực tiện khi mất điện hoặc ngồi học ở giường tầng KTX.', 110000, 'like_new', 'both', 'Đổi lấy ổ cắm điện Lioa'],
    ['Quạt, đèn và thiết bị điện', 'Đèn học kẹp bàn cảm ứng 3 chế độ ánh sáng', 'Chỉnh độ sáng tùy ý, không gây chói mắt bạn cùng phòng.', 95000, 'like_new', 'sell_only', ''],
    ['Quạt, đèn và thiết bị điện', 'Ổ cắm điện kéo dài Điện Quang 5m 6 lỗ', 'Chịu tải 2500W, dùng an toàn cho nồi cơm điện và ấm siêu tốc.', 90000, 'new', 'sell_only', ''],
    ['Quạt, đèn và thiết bị điện', 'Bàn ủi hơi nước cầm tay mini du lịch', 'Làm nóng nhanh 30 giây, ủi phẳng áo sơ mi trắng đi học.', 165000, 'like_new', 'sell_only', ''],
    ['Quạt, đèn và thiết bị điện', 'Máy sấy tóc 2 chiều nóng lạnh Panasonic', 'Gió mạnh sấy khô nhanh, có chế độ bảo vệ tóc, dùng rất bền.', 145000, 'used', 'sell_only', ''],
    ['Quạt, đèn và thiết bị điện', 'Vợt bắt muỗi sạc điện kèm đèn LED', 'Lưới 3 lớp an toàn, pin cầm lâu, cần thiết cho phòng trọ mùa mưa.', 65000, 'like_new', 'sell_only', ''],

    // +8 Đồ dùng nhà bếp (tổng 10)
    ['Đồ dùng nhà bếp', 'Bếp từ đơn mặt kính cường lực kèm nồi lẩu', 'Công suất 2000W, nấu nhanh tiết kiệm điện, phím cảm ứng nhạy.', 360000, 'used', 'sell_only', ''],
    ['Đồ dùng nhà bếp', 'Chảo chống dính đáy từ 24cm Elmich', 'Lớp chống dính còn nguyên, chiên rán không bị sát đáy.', 120000, 'like_new', 'sell_only', ''],
    ['Đồ dùng nhà bếp', 'Ca nấu mì điện mini đa năng có xửng hấp', 'Vừa nấu mì, luộc trứng vừa hấp bánh bao cực tiện cho sinh viên.', 115000, 'like_new', 'both', 'Đổi lấy bình giữ nhiệt inox'],
    ['Đồ dùng nhà bếp', 'Bộ hộp cơm giữ nhiệt 3 tầng inox kèm túi', 'Giữ ấm cơm mang lên trường học cả ngày, ron cao su chống tràn.', 135000, 'like_new', 'sell_only', ''],
    ['Đồ dùng nhà bếp', 'Nồi inox 3 đáy nắp kính 18cm nấu canh', 'Dùng được trên cả bếp từ và bếp gas mini, sáng bóng sạch sẽ.', 105000, 'used', 'sell_only', ''],
    ['Đồ dùng nhà bếp', 'Bếp gas mini Namilux chống nổ an toàn', 'Đánh lửa nhạy, lửa xanh tiết kiệm gas, ít dùng nên còn mới.', 160000, 'like_new', 'sell_only', ''],
    ['Đồ dùng nhà bếp', 'Máy xay sinh tố mini cầm tay sạc USB', '6 lưỡi dao inox sắc bén, xay sinh tố nhanh gọn tại phòng trọ.', 130000, 'like_new', 'sell_only', ''],
    ['Đồ dùng nhà bếp', 'Combo rổ nhựa, thau rửa rau và bộ tô chén sứ', 'Đầy đủ đồ bếp cơ bản cho tân sinh viên mới chuyển trọ.', 75000, 'used', 'sell_only', ''],

    // +8 Balo và túi xách (tổng 10)
    ['Balo và túi xách', 'Túi tote vải bố dày đi học có khóa kéo', 'Đựng vừa giáo trình A4 và bình nước, có ngăn phụ bên trong.', 55000, 'new', 'both', 'Đổi lấy sổ tay Planner'],
    ['Balo và túi xách', 'Balo thời trang Hàn Quốc đi học đại học', 'Form đứng đẹp, đựng vừa laptop 14 inch và nhiều sách vở.', 140000, 'like_new', 'sell_only', ''],
    ['Balo và túi xách', 'Túi chống sốc laptop 14 inch lót nhung mềm', 'Chống trầy xước máy, có thêm ngăn ngoài đựng sạc và chuột.', 85000, 'like_new', 'sell_only', ''],
    ['Balo và túi xách', 'Balo thể thao Nike dung tích lớn đi tập gym', 'Chất vải dù bền bỉ, có ngăn riêng đựng giày rất tiện.', 210000, 'used', 'sell_only', ''],
    ['Balo và túi xách', 'Cặp xách công sở đựng tài liệu và laptop', 'Kèm dây đeo vai tháo rời, phù hợp sinh viên năm cuối đi thực tập.', 175000, 'like_new', 'sell_only', ''],
    ['Balo và túi xách', 'Vali kéo cabin size 20 inch nhựa ABS', '4 bánh xoay 360 độ, khóa số an toàn tiện mang về quê dịp lễ Tết.', 390000, 'used', 'sell_only', ''],
    ['Balo và túi xách', 'Balo dây rút vải dù chống nước đi thể dục', 'Gọn nhẹ, dễ giặt, dây đeo chắc chắn.', 45000, 'new', 'sell_only', ''],
    ['Balo và túi xách', 'Balo sinh viên SimpleCarry chính hãng chống thấm', 'Đường may cực chắc, đệm lưng thoáng khí, ít sử dụng.', 260000, 'like_new', 'sell_only', ''],

    // +8 Đồ dùng học tập (tổng 10)
    ['Đồ dùng học tập', 'Máy tính bỏ túi Casio FX-570VN Plus', 'Màn hình sắc nét, phím nảy, được phép mang vào phòng thi đại học.', 230000, 'used', 'sell_only', ''],
    ['Đồ dùng học tập', 'Máy tính khoa học Vinacal 570ES Plus II', 'Hoạt động ổn định, giải phương trình ma trận nhanh, tiết kiệm chi phí.', 185000, 'used', 'both', 'Đổi lấy đèn bàn học LED'],
    ['Đồ dùng học tập', 'Bảng vẽ kỹ thuật A3 kèm thước T cho sinh viên', 'Mặt bảng phẳng, kẹp giấy chắc chắn không xê dịch khi vẽ đồ án.', 190000, 'like_new', 'sell_only', ''],
    ['Đồ dùng học tập', 'Bộ thước kỹ thuật, compa và bút kim vẽ đồ án', 'Đầy đủ dụng cụ học môn Hình học họa hình và Vẽ kỹ thuật.', 70000, 'like_new', 'sell_only', ''],
    ['Đồ dùng học tập', 'Hộp bút vải nhiều ngăn kèm bộ bút bi Thiên Long', 'Đựng vừa máy tính Casio và hơn 25 cây bút các loại.', 50000, 'new', 'sell_only', ''],
    ['Đồ dùng học tập', 'Bảng trắng mini viết bút lông 40x60cm', 'Tặng kèm 2 bút lông bảng và đồ lau nam châm để ghi chú deadline.', 95000, 'like_new', 'sell_only', ''],
    ['Đồ dùng học tập', 'Sổ tay kế hoạch Planner & giấy ghi chú sticky note', 'Giấy dày 100gsm chống lem mực, giúp quản lý lịch học tập.', 55000, 'new', 'both', 'Đổi lấy tập vở Campus'],
    ['Đồ dùng học tập', 'Giá đỡ sách đọc bài chống gù có kẹp trang', 'Điều chỉnh nhiều góc nghiêng, giữ chắc các quyển giáo trình dày.', 85000, 'like_new', 'sell_only', ''],

    // +7 Thiết bị điện tử (tổng 10)
    ['Thiết bị điện tử', 'USB Sandisk 64GB chuẩn 3.0 tốc độ cao', 'Sao chép slide bài giảng và đồ án nhóm cực nhanh, còn mới.', 105000, 'like_new', 'sell_only', ''],
    ['Thiết bị điện tử', 'Pin sạc dự phòng Anker 10000mAh sạc nhanh PD', 'Sạc đầy điện thoại 2–3 lần, nhỏ gọn bỏ túi đi học cả ngày.', 280000, 'like_new', 'sell_only', ''],
    ['Thiết bị điện tử', 'Loa Bluetooth mini JBL Go âm bass ấm', 'Kết nối Bluetooth 5.0 ổn định, chống nước nhẹ, pin tốt.', 340000, 'used', 'sell_only', ''],
    ['Thiết bị điện tử', 'Hub chuyển đổi Type-C ra HDMI và 3 cổng USB', 'Tiện cắm máy chiếu thuyết trình trên lớp cho laptop đời mới.', 175000, 'like_new', 'both', 'Đổi lấy chuột Logitech'],
    ['Thiết bị điện tử', 'Chuột gaming có dây Logitech G102 Lightsync', 'Cảm biến chính xác, LED RGB đẹp mắt, click nhạy.', 220000, 'used', 'sell_only', ''],
    ['Thiết bị điện tử', 'Tai nghe không dây TWS Bluetooth 5.3 kèm dock sạc', 'Nghe bài giảng tiếng Anh rõ nét, đeo êm tai không bị rơi.', 195000, 'like_new', 'sell_only', ''],
    ['Thiết bị điện tử', 'Đế tản nhiệt laptop 2 quạt lớn có đèn LED', 'Giảm nhiệt độ máy hiệu quả khi chạy code nặng hoặc làm đồ án.', 120000, 'used', 'sell_only', ''],

    // +8 Đồ dùng sinh hoạt cá nhân (tổng 10)
    ['Đồ dùng sinh hoạt cá nhân', 'Combo 20 móc phơi quần áo inox chống gỉ', 'Móc dày dặn không cong vênh khi phơi áo khoác hay quần jean.', 55000, 'new', 'sell_only', ''],
    ['Đồ dùng sinh hoạt cá nhân', 'Giỏ nhựa đựng quần áo bẩn có quai xách', 'Thiết kế lưới thoáng khí chống ẩm mốc, dung tích lớn.', 65000, 'like_new', 'sell_only', ''],
    ['Đồ dùng sinh hoạt cá nhân', 'Bộ chăn ga gối cotton thoáng mát 1m6', 'Đã giặt sạch thơm tho, chất vải mềm mịn không xù lông.', 220000, 'like_new', 'sell_only', ''],
    ['Đồ dùng sinh hoạt cá nhân', 'Màn chụp tự bung chống muỗi cho giường đơn', 'Bung ra trong 3 giây, gấp gọn dễ dàng cho giường KTX.', 110000, 'like_new', 'sell_only', ''],
    ['Đồ dùng sinh hoạt cá nhân', 'Ô dù gấp gọn tự động chống tia UV đi mưa nắng', 'Khung 8 nan chắc chắn chịu gió tốt, nhỏ gọn bỏ vừa balo.', 85000, 'new', 'both', 'Đổi lấy hộp bút hoặc vở'],
    ['Đồ dùng sinh hoạt cá nhân', 'Áo mưa cánh dơi vải dù siêu nhẹ chống thấm', 'Có kính chắn đèn xe máy, nhanh khô không mùi nhựa.', 70000, 'like_new', 'sell_only', ''],
    ['Đồ dùng sinh hoạt cá nhân', 'Bộ cây lau nhà thông minh tự vắt kèm thùng', 'Bông lau microfiber thấm hút tốt, dọn phòng trọ nhanh gọn.', 140000, 'used', 'sell_only', ''],
    ['Đồ dùng sinh hoạt cá nhân', 'Gối nằm cao su non hỗ trợ cổ vai gáy', 'Vỏ gối tháo giặt được, nằm êm đàn hồi tốt.', 135000, 'like_new', 'sell_only', ''],

    // +9 Các sản phẩm khác (tổng 10)
    ['Các sản phẩm khác', 'Đàn guitar acoustic gỗ thông cho người mới tập', 'Âm vang ấm, action thấp bấm êm tay, tặng kèm bao đàn và capo.', 620000, 'used', 'sell_only', ''],
    ['Các sản phẩm khác', 'Vợt cầu lông Yonex kèm 2 ống cầu tập luyện', 'Khung carbon nhẹ, lưới căng sẵn 10.5kg đánh thoát cầu.', 350000, 'like_new', 'both', 'Đổi lấy bàn phím cơ'],
    ['Các sản phẩm khác', 'Xe đạp thể thao đi học trong khu đại học', 'Bộ đề Shimano sang số mượt, phanh đĩa an toàn, tặng kèm khóa dây.', 1050000, 'used', 'sell_only', ''],
    ['Các sản phẩm khác', 'Mũ bảo hiểm 3/4 có kính chắn gió Royal', 'Đạt chuẩn CR, mút lót sạch sẽ tháo giặt được, kính còn trong.', 230000, 'like_new', 'sell_only', ''],
    ['Các sản phẩm khác', 'Thảm tập yoga TPE 6mm kèm túi dây đeo', 'Chống trơn trượt hai mặt, đàn hồi tốt cho tự tập tại phòng.', 130000, 'like_new', 'sell_only', ''],
    ['Các sản phẩm khác', 'Dây nhảy thể dục có bộ đếm vòng và tạ tay 2kg', 'Phù hợp sinh viên tự rèn luyện thể lực cuối ngày.', 105000, 'used', 'sell_only', ''],
    ['Các sản phẩm khác', 'Bộ cờ vua nam châm gấp gọn giải trí', 'Quân cờ có nam châm hút chắc, chơi giải trí cùng bạn cùng phòng.', 80000, 'like_new', 'both', 'Đổi lấy sách kỹ năng'],
    ['Các sản phẩm khác', 'Khóa chữ U thép tôi chống cắt cho xe máy xe đạp', 'Kèm 2 chìa khóa rãnh phay chống trộm an toàn cho khu trọ.', 135000, 'like_new', 'sell_only', ''],
    ['Các sản phẩm khác', 'Đàn ukulele soprano 21 inch kèm túi vải', 'Dây nylon mềm không đau tay, phù hợp sinh viên giải trí.', 280000, 'like_new', 'sell_only', '']
  ];

  extraProductsSpec.forEach(([catName, title, description, price, condition, transactionType, exchangePreference], idx) => {
    const seller = sellerPool[idx % sellerPool.length];
    const theme = categoryThemes[catName] || { bg1: '#1e293b', bg2: '#475569', icon: '📦' };
    const shortTitle = title.length > 34 ? `${title.slice(0, 32)}…` : title;
    rawProducts.push({
      sellerId: seller._id,
      categoryId: catMap[catName],
      title,
      description,
      price,
      condition,
      transactionType,
      exchangePreference: exchangePreference || undefined,
      svg: {
        title: shortTitle,
        subtitle: `${price.toLocaleString('vi-VN')}đ`,
        bg1: theme.bg1,
        bg2: theme.bg2,
        icon: theme.icon
      }
    });
  });

  // Phân bổ địa điểm giao dịch thực tế quanh Trường ĐH Quy Nhơn:
  // - Món nhỏ gọn (sách, vở, đồ học tập, điện tử nhỏ, balo): tại các dãy giảng đường A1–A7, Thư viện, Cổng 170 An Dương Vương
  // - Món lớn cồng kềnh (bàn ghế, kệ, quạt, bếp, đồ trọ, xe đạp, guitar): tại KTX C1–C6 và các phường/đường trọ quanh trường
  const compactCatIds = new Set([
    String(catMap['Giáo trình và sách tham khảo']),
    String(catMap['Sách ngoại ngữ']),
    String(catMap['Đồ dùng học tập']),
    String(catMap['Thiết bị điện tử']),
    String(catMap['Balo và túi xách'])
  ]);
  const campusStudyLocations = [
    'Giảng đường A1 – ĐH Quy Nhơn',
    'Giảng đường A2 – ĐH Quy Nhơn',
    'Giảng đường A3 – ĐH Quy Nhơn',
    'Giảng đường A4 – ĐH Quy Nhơn',
    'Giảng đường A5 – ĐH Quy Nhơn',
    'Giảng đường A6 – ĐH Quy Nhơn',
    'Giảng đường A7 – ĐH Quy Nhơn',
    'Thư viện Trường ĐH Quy Nhơn',
    'Cổng chính 170 An Dương Vương, ĐH Quy Nhơn'
  ];
  const dormAndNearbyLocations = [
    'KTX C1 – ĐH Quy Nhơn',
    'KTX C2 – ĐH Quy Nhơn',
    'KTX C3 – ĐH Quy Nhơn',
    'KTX C4 – ĐH Quy Nhơn',
    'KTX C5 – ĐH Quy Nhơn',
    'KTX C6 – ĐH Quy Nhơn',
    'Phường Ngô Mây, Quy Nhơn',
    'Phường Nguyễn Văn Cừ, Quy Nhơn',
    'Đường An Dương Vương, Quy Nhơn',
    'Đường Nguyễn Thái Học, Quy Nhơn',
    'Đường Hoàng Văn Thụ, Quy Nhơn'
  ];

  const productDocs = rawProducts.map((item, index) => {
    const filename = `product-${String(index + 1).padStart(2, '0')}.svg`;
    const imageUrl = ensureProductSvg(filename, item.svg);
    const { svg, ...rest } = item;
    const isCompact = compactCatIds.has(String(item.categoryId));
    const pool = isCompact ? campusStudyLocations : dormAndNearbyLocations;
    return {
      ...rest,
      images: [imageUrl],
      location: pool[index % pool.length]
    };
  });

  const products = await Product.insertMany(productDocs);

  // 4. Tạo các đơn hàng mẫu ở nhiều trạng thái (và cập nhật trạng thái sản phẩm tương ứng)
  // Đơn 1, 2, 3: Completed cho người bán An để An đạt cấp "Uy tín tốt/cao"
  // Đơn 4: Confirmed, Đơn 5: Pending, Đơn 6: Cancelled
  const order1 = await Order.create({
    orderCode: 'SM-20261201-AN01',
    buyerId: binh._id,
    sellerId: an._id,
    items: [{ productId: products[1]._id, title: products[1].title, price: products[1].price, image: products[1].images[0] }],
    totalAmount: products[1].price,
    contactName: binh.fullName,
    contactPhone: binh.phone,
    shippingAddress: 'Giảng đường A1 – ĐH Quy Nhơn',
    status: 'completed',
    isReviewed: true
  });

  const order2 = await Order.create({
    orderCode: 'SM-20261202-AN02',
    buyerId: dung._id,
    sellerId: an._id,
    items: [{ productId: products[16]._id, title: products[16].title, price: products[16].price, image: products[16].images[0] }],
    totalAmount: products[16].price,
    contactName: dung.fullName,
    contactPhone: dung.phone,
    shippingAddress: 'Thư viện Trường ĐH Quy Nhơn',
    status: 'completed',
    isReviewed: true
  });

  const order3 = await Order.create({
    orderCode: 'SM-20261203-AN03',
    buyerId: giang._id,
    sellerId: an._id,
    items: [{ productId: products[20]._id, title: products[20].title, price: products[20].price, image: products[20].images[0] }],
    totalAmount: products[20].price,
    contactName: giang.fullName,
    contactPhone: giang.phone,
    shippingAddress: 'Giảng đường A3 – ĐH Quy Nhơn',
    status: 'completed',
    isReviewed: true
  });

  // Đánh dấu 3 sản phẩm trên là đã bán? Để trang chủ vẫn phong phú, giữ products[16] và [20] available hoặc tạo thêm?
  // Tốt hơn: đánh dấu products[1] và products[20] là sold để đúng nghiệp vụ, giữ lại 22 sản phẩm available cho demo!
  await Product.updateMany({ _id: { $in: [products[1]._id, products[20]._id] } }, { status: 'sold' });

  // Đơn Pending của Chi (khóa sản phẩm products[6] sang in_transaction)
  await Order.create({
    orderCode: 'SM-20261205-CH01',
    buyerId: giang._id,
    sellerId: chi._id,
    items: [{ productId: products[6]._id, title: products[6].title, price: products[6].price, image: products[6].images[0] }],
    totalAmount: products[6].price,
    contactName: giang.fullName,
    contactPhone: giang.phone,
    shippingAddress: 'KTX C2 – ĐH Quy Nhơn, phòng 204',
    status: 'pending'
  });
  await Product.findByIdAndUpdate(products[6]._id, { status: 'in_transaction' });

  // Đơn Cancelled mẫu (người mua hủy)
  await Order.create({
    orderCode: 'SM-20261204-EM01',
    buyerId: an._id,
    sellerId: em._id,
    items: [{ productId: products[18]._id, title: products[18].title, price: products[18].price, image: products[18].images[0] }],
    totalAmount: products[18].price,
    contactName: an.fullName,
    contactPhone: an.phone,
    shippingAddress: 'KTX C1 – ĐH Quy Nhơn',
    status: 'cancelled',
    cancelledBy: 'buyer',
    cancelReason: 'Mình tìm được món gần ký túc xá hơn'
  });

  // 2 Đơn Confirmed mẫu (đã xác nhận, chờ giao nhận)
  await Order.create([
    {
      orderCode: 'SM-20261206-KH01',
      buyerId: minh._id,
      sellerId: khanh._id,
      items: [{ productId: products[25]._id, title: products[25].title, price: products[25].price, image: products[25].images[0] }],
      totalAmount: products[25].price,
      contactName: minh.fullName,
      contactPhone: minh.phone,
      shippingAddress: 'Cổng chính ĐH Quy Nhơn',
      status: 'confirmed'
    },
    {
      orderCode: 'SM-20261206-BI01',
      buyerId: khanh._id,
      sellerId: binh._id,
      items: [{ productId: products[26]._id, title: products[26].title, price: products[26].price, image: products[26].images[0] }],
      totalAmount: products[26].price,
      contactName: khanh.fullName,
      contactPhone: khanh.phone,
      shippingAddress: 'Thư viện ĐH Quy Nhơn',
      status: 'confirmed'
    }
  ]);
  await Product.updateMany({ _id: { $in: [products[25]._id, products[26]._id] } }, { status: 'in_transaction' });

  // 1 Đơn Pending thêm
  await Order.create({
    orderCode: 'SM-20261207-MI01',
    buyerId: minh._id,
    sellerId: hung._id,
    items: [{ productId: products[27]._id, title: products[27].title, price: products[27].price, image: products[27].images[0] }],
    totalAmount: products[27].price,
    contactName: minh.fullName,
    contactPhone: minh.phone,
    shippingAddress: 'KTX ĐH Quy Nhơn',
    status: 'pending'
  });
  await Product.findByIdAndUpdate(products[27]._id, { status: 'in_transaction' });

  // 5 Đơn Completed + 5 Đánh giá 5★ cho Hùng -> đạt hạng "Uy tín cao"
  const hungBuyers = [an, binh, chi, dung, minh];
  const hungOrders = [];
  for (let i = 0; i < 5; i++) {
    const prod = products[30 + i];
    const b = hungBuyers[i];
    const ord = await Order.create({
      orderCode: `SM-20261201-HU0${i + 1}`,
      buyerId: b._id,
      sellerId: hung._id,
      items: [{ productId: prod._id, title: prod.title, price: prod.price, image: prod.images[0] }],
      totalAmount: prod.price,
      contactName: b.fullName,
      contactPhone: b.phone,
      shippingAddress: 'Sảnh nhà A1 ĐH Quy Nhơn',
      status: 'completed',
      isReviewed: true
    });
    hungOrders.push({ ord, buyer: b });
  }
  await Product.updateMany({ _id: { $in: [products[30]._id, products[31]._id] } }, { status: 'sold' });

  // 3 Đơn Completed + 2 Đơn người bán tự hủy + 3 Đánh giá thấp cho Linh -> đạt hạng "Cần cải thiện"
  const linhBuyers = [an, binh, chi];
  const linhOrders = [];
  for (let i = 0; i < 3; i++) {
    const prod = products[40 + i];
    const b = linhBuyers[i];
    const ord = await Order.create({
      orderCode: `SM-20261202-LI0${i + 1}`,
      buyerId: b._id,
      sellerId: linh._id,
      items: [{ productId: prod._id, title: prod.title, price: prod.price, image: prod.images[0] }],
      totalAmount: prod.price,
      contactName: b.fullName,
      contactPhone: b.phone,
      shippingAddress: 'Phường Ngô Mây, Quy Nhơn',
      status: 'completed',
      isReviewed: true
    });
    linhOrders.push({ ord, buyer: b });
  }
  await Order.create([
    {
      orderCode: 'SM-20261203-LI04',
      buyerId: dung._id,
      sellerId: linh._id,
      items: [{ productId: products[43]._id, title: products[43].title, price: products[43].price, image: products[43].images[0] }],
      totalAmount: products[43].price,
      contactName: dung.fullName,
      contactPhone: dung.phone,
      shippingAddress: 'Cổng trường ĐH Quy Nhơn',
      status: 'cancelled',
      cancelledBy: 'seller',
      cancelReason: 'Người bán bận đột xuất không giao được'
    },
    {
      orderCode: 'SM-20261203-LI05',
      buyerId: em._id,
      sellerId: linh._id,
      items: [{ productId: products[44]._id, title: products[44].title, price: products[44].price, image: products[44].images[0] }],
      totalAmount: products[44].price,
      contactName: em.fullName,
      contactPhone: em.phone,
      shippingAddress: 'KTX ĐH Quy Nhơn',
      status: 'cancelled',
      cancelledBy: 'seller',
      cancelReason: 'Người bán làm thất lạc sản phẩm'
    }
  ]);

  // 2 Sản phẩm ở trạng thái "Đã ẩn" (Admin kiểm duyệt ẩn vi phạm)
  await Product.updateMany({ _id: { $in: [products[98]._id, products[99]._id] } }, { status: 'hidden' });

  // 5. Tạo các đề nghị trao đổi mẫu đủ cả 5 trạng thái (pending, accepted, completed, rejected, cancelled)
  await ExchangeRequest.insertMany([
    {
      senderId: dung._id,
      receiverId: binh._id,
      targetProductId: products[2]._id,
      offeredProductId: products[5]._id,
      message: 'Mình có sách IELTS Writing mới tinh, muốn đổi lấy giáo trình Kinh tế vi mô của bạn nhé!',
      status: 'pending'
    },
    {
      senderId: minh._id,
      receiverId: khanh._id,
      targetProductId: products[35]._id,
      offeredProductId: products[36]._id,
      message: 'Mình muốn đổi đồ dùng học tập, hẹn gặp ở thư viện trường nha!',
      status: 'pending'
    },
    {
      senderId: khanh._id,
      receiverId: hung._id,
      targetProductId: products[50]._id,
      offeredProductId: products[51]._id,
      message: 'Hai món ngang giá nhau, mình hẹn chiều mai đổi trực tiếp nhé!',
      status: 'accepted'
    },
    {
      senderId: giang._id,
      receiverId: an._id,
      targetProductId: products[0]._id,
      offeredProductId: products[17]._id,
      message: 'Mình đổi combo vở Campus mới 100% lấy giáo trình CTDL được không bạn?',
      status: 'rejected'
    },
    {
      senderId: chi._id,
      receiverId: em._id,
      targetProductId: products[52]._id,
      offeredProductId: products[53]._id,
      message: 'Mình xin hủy đề nghị vì đã đổi được với bạn cùng lớp rồi ạ.',
      status: 'cancelled'
    },
    {
      senderId: binh._id,
      receiverId: dung._id,
      targetProductId: products[15]._id,
      offeredProductId: products[13]._id,
      message: 'Đổi ấm siêu tốc lấy túi đeo chéo canvas nhé!',
      status: 'completed'
    }
  ]);
  await Product.updateMany({ _id: { $in: [products[50]._id, products[51]._id] } }, { status: 'in_transaction' });
  await Product.updateMany({ _id: { $in: [products[15]._id, products[13]._id] } }, { status: 'exchanged' });

  // 6. Tạo đánh giá mẫu cho An (Uy tín tốt), Hùng (Uy tín cao), và Linh (Cần cải thiện)
  await Review.insertMany([
    {
      orderId: order1._id,
      reviewerId: binh._id,
      sellerId: an._id,
      rating: 5,
      attitudeRating: 5,
      accuracyRating: 5,
      comment: 'Bạn An rất nhiệt tình, sách sạch đẹp đúng mô tả!'
    },
    {
      orderId: order2._id,
      reviewerId: dung._id,
      sellerId: an._id,
      rating: 5,
      attitudeRating: 5,
      accuracyRating: 5,
      comment: 'Máy tính Casio chính hãng, giao dịch nhanh gọn tại thư viện.'
    },
    {
      orderId: order3._id,
      reviewerId: giang._id,
      sellerId: an._id,
      rating: 4,
      attitudeRating: 5,
      accuracyRating: 4,
      comment: 'Tai nghe pin trâu, bạn bán dễ thương, hẹn đúng giờ.'
    },
    ...hungOrders.map(({ ord, buyer }, idx) => ({
      orderId: ord._id,
      reviewerId: buyer._id,
      sellerId: hung._id,
      rating: 5,
      attitudeRating: 5,
      accuracyRating: 5,
      comment: `Giao dịch lần ${idx + 1} với bạn Hùng cực kỳ uy tín, đúng hẹn và sản phẩm như mới!`
    })),
    ...linhOrders.map(({ ord, buyer }, idx) => ({
      orderId: ord._id,
      reviewerId: buyer._id,
      sellerId: linh._id,
      rating: idx === 0 ? 3 : 2,
      attitudeRating: 3,
      accuracyRating: 2,
      comment: 'Giao hàng hơi trễ so với hẹn và ngoại hình cũ hơn mô tả một chút.'
    }))
  ]);

  // Tính lại điểm uy tín thực tế cho tất cả 12 sinh viên
  const allStudents = [an, binh, chi, dung, em, giang, hung, khanh, linh, minh, nam, oanh];
  for (const u of allStudents) {
    await recalculateSellerReputation(u._id);
  }

  // 7. Tạo cuộc trò chuyện & tin nhắn mẫu
  const conv1 = await Conversation.create({
    participants: [giang._id, an._id],
    productId: products[0]._id,
    lastMessage: 'Chiều 4h mình mang qua sảnh giảng đường A1 nhé!',
    lastMessageAt: new Date()
  });

  await Message.insertMany([
    {
      conversationId: conv1._id,
      senderId: giang._id,
      content: 'Chào bạn, giáo trình CTDL & Giải thuật còn không ạ?',
      isRead: true
    },
    {
      conversationId: conv1._id,
      senderId: an._id,
      content: 'Chào Giang, sách vẫn còn nhé. Bạn muốn mua hay trao đổi?',
      isRead: true
    },
    {
      conversationId: conv1._id,
      senderId: giang._id,
      content: 'Mình muốn mua luôn ạ, chiều nay bạn rảnh giờ nào?',
      isRead: true
    },
    {
      conversationId: conv1._id,
      senderId: an._id,
      content: 'Chiều 4h mình mang qua sảnh giảng đường A1 nhé!',
      isRead: false
    }
  ]);

  console.log('=== SEED DỮ LIỆU THÀNH CÔNG ===');
  console.log('Admin: admin@studentmarket.edu.vn / Admin@123');
  console.log('User mẫu: an.nguyen@sv.edu.vn / User@123 (và binh.tran, chi.le, dung.pham, em.hoang, giang.vu)');
  console.log(`Đã tạo: ${categories.length} danh mục, ${products.length} sản phẩm, ${allStudents.length} sinh viên + 1 admin.`);
  process.exit(0);
};

seedDatabase().catch((err) => {
  console.error('Lỗi khi seed dữ liệu:', err);
  process.exit(1);
});

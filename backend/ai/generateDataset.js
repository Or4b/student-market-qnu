/**
 * Script sinh bộ dữ liệu huấn luyện & kiểm thử (400 mẫu sản phẩm sinh viên Việt Nam)
 * trải đều trên 10 danh mục chuẩn của Student Market.
 * Sử dụng bộ sinh số giả ngẫu nhiên cố định (Mulberry32) để đảm bảo kết quả tái lập 100%.
 */

const fs = require('fs');
const path = require('path');

function createRng(seed = 20261208) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CONDITION_MULTIPLIER = {
  new: 1.0,
  like_new: 0.84,
  used: 0.64,
  worn: 0.44
};

const CONDITION_DESCRIPTIONS = {
  new: [
    'Mới 100% chưa bóc tem, mua dư đầu học kỳ nên nhượng lại.',
    'Hàng mới nguyên hộp, chưa qua sử dụng lần nào.',
    'Vừa mua nhưng không có nhu cầu dùng tới, còn nguyên seal.'
  ],
  like_new: [
    'Còn mới 95%, giữ gìn rất cẩn thận, gần như không trầy xước.',
    'Mới dùng vài tuần, ngoại hình như mới, hoạt động hoàn hảo.',
    'Sử dụng ít, sạch sẽ như mới, đầy đủ phụ kiện đi kèm.'
  ],
  used: [
    'Đã qua sử dụng 1 học kỳ, còn dùng rất tốt, không lỗi vặt.',
    'Có dấu hiệu dùng nhẹ nhưng vẫn chắc chắn và bền đẹp.',
    'Dùng ổn định, ngoại hình khoảng 80%, phù hợp sinh viên tiết kiệm.'
  ],
  worn: [
    'Dùng lâu nên hơi cũ bên ngoài, chức năng vẫn hoạt động bình thường.',
    'Có vết trầy xước và hao mòn theo thời gian, để giá mềm cho sinh viên.',
    'Ngoại hình cũ khoảng 65%, vẫn xài tốt cho nhu cầu cơ bản.'
  ]
};

// 10 danh mục chuẩn khớp 100% với backend/seeders/seed.js
const CATEGORY_TEMPLATES = [
  {
    category: 'Giáo trình và sách tham khảo',
    items: [
      { title: 'Giáo trình Cấu trúc dữ liệu và Giải thuật', basePrice: 65000, extra: 'Có ghi chú các dạng bài tập thi cuối kỳ, không rách trang.' },
      { title: 'Giáo trình Giải tích 1 và Giải tích 2 ĐHQG', basePrice: 80000, extra: 'Kèm tập đề cương ôn thi giữa kỳ và cuối kỳ đại cương.' },
      { title: 'Giáo trình Đại số tuyến tính bản in chuẩn', basePrice: 55000, extra: 'Sách đại cương toán cao cấp, giấy trắng rõ chữ.' },
      { title: 'Giáo trình Cơ sở dữ liệu và SQL', basePrice: 70000, extra: 'Phù hợp sinh viên CNTT năm 2, có bài tập thiết kế ERD.' },
      { title: 'Giáo trình Kinh tế vi mô trường Kinh tế', basePrice: 60000, extra: 'Sách bản in chính thức, không gạch xóa bằng bút bi.' },
      { title: 'Giáo trình Kinh tế vĩ mô kèm sách bài tập', basePrice: 75000, extra: 'Combo 2 quyển lý thuyết và trắc nghiệm ôn thi.' },
      { title: 'Giáo trình Triết học Mác Lênin bộ mới', basePrice: 45000, extra: 'Bản xuất bản mới nhất, đã bọc bìa nilon cẩn thận.' },
      { title: 'Giáo trình Tư tưởng Hồ Chí Minh đại cương', basePrice: 40000, extra: 'Sách sạch sẽ, tặng kèm sơ đồ tư duy ôn thi.' },
      { title: 'Giáo trình Mạng máy tính và Truyền thông dữ liệu', basePrice: 85000, extra: 'Sách chuyên ngành Công nghệ thông tin, đầy đủ chương.' },
      { title: 'Giáo trình Nguyên lý kế toán doanh nghiệp', basePrice: 68000, extra: 'Kèm mẫu sổ sách và đề thi thử các năm trước.' },
      { title: 'Sách tham khảo Lập trình hướng đối tượng Java', basePrice: 95000, extra: 'Giải thích dễ hiểu, nhiều ví dụ code thực hành.' },
      { title: 'Giáo trình Xác suất thống kê ứng dụng', basePrice: 58000, extra: 'Có bảng tra phân phối chuẩn và bài giải mẫu.' },
      { title: 'Giáo trình Hệ điều hành Linux và Windows', basePrice: 78000, extra: 'Tài liệu học phần chuyên ngành kỹ thuật phần mềm.' },
      { title: 'Sách tham khảo Marketing căn bản Philip Kotler', basePrice: 120000, extra: 'Bản dịch tiếng Việt đầy đủ, giấy đẹp dễ đọc.' }
    ]
  },
  {
    category: 'Sách ngoại ngữ',
    items: [
      { title: 'Combo sách ETS TOEIC 2024 Listening và Reading', basePrice: 110000, extra: 'In rõ nét, chưa khoanh đáp án, kèm link file nghe audio.' },
      { title: 'Bộ sách IELTS Cambridge 15 16 17 18', basePrice: 130000, extra: 'Trọn bộ 4 quyển luyện đề IELTS chuẩn, tặng đáp án chi tiết.' },
      { title: 'Giáo trình tiếng Nhật Minna no Nihongo Sơ cấp 1', basePrice: 85000, extra: 'Kèm quyển bản dịch và giải thích ngữ pháp tiếng Việt.' },
      { title: 'Sách luyện thi IELTS Writing Task 1 và Task 2', basePrice: 90000, extra: 'Tổng hợp bài mẫu band 7.5 và từ vựng học thuật.' },
      { title: 'Giáo trình Hán ngữ 6 quyển tập 1 và 2', basePrice: 95000, extra: 'Phù hợp người mới bắt đầu học tiếng Trung HSK1 HSK2.' },
      { title: 'Sách Hackers TOEIC Reading và Listening', basePrice: 125000, extra: 'Sách luyện mục tiêu 750+ TOEIC, trình bày khoa học.' },
      { title: 'Giáo trình tiếng Hàn tổng hợp sơ cấp 1', basePrice: 80000, extra: 'Kèm sách bài tập và bảng chữ cái Hangul.' },
      { title: 'Sách ngữ pháp tiếng Anh Mai Lan Hương', basePrice: 65000, extra: 'Giải thích ngữ pháp cơ bản kèm bài tập tự luyện.' },
      { title: 'Sách 600 từ vựng thiết yếu cho kỳ thi TOEIC', basePrice: 55000, extra: 'Có phiên âm quốc tế và ví dụ câu thực tế.' },
      { title: 'Sách luyện nghe IELTS Listening Tactics', basePrice: 75000, extra: 'Chia theo chủ đề, phù hợp luyện thi chứng chỉ tiếng Anh.' },
      { title: 'Từ điển Anh Việt bỏ túi cho sinh viên', basePrice: 60000, extra: 'Hơn 50.000 mục từ, tiện mang lên giảng đường.' },
      { title: 'Sách luyện đề JLPT N4 N5 tiếng Nhật', basePrice: 70000, extra: 'Gồm đề đọc hiểu, Kanji và ngữ pháp sát đề thật.' }
    ]
  },
  {
    category: 'Bàn ghế, giường và kệ',
    items: [
      { title: 'Bàn học gỗ gấp gọn sinh viên 60x40cm', basePrice: 135000, extra: 'Mặt bàn phủ melamine chống nước, chân thép gấp gọn tiện lợi.' },
      { title: 'Kệ sách gỗ 4 tầng lắp ghép phòng trọ', basePrice: 210000, extra: 'Cao 1m2, chịu lực tốt đựng nhiều giáo trình, dễ tháo lắp.' },
      { title: 'Ghế xoay văn phòng lưng lưới thoáng khí', basePrice: 480000, extra: 'Nâng hạ thủy lực êm ái, bánh xe di chuyển nhẹ nhàng.' },
      { title: 'Bàn học chân sắt chữ K mặt gỗ MDF 1m2', basePrice: 450000, extra: 'Rộng rãi để laptop và màn hình rời, khung sắt sơn tĩnh điện.' },
      { title: 'Ghế tựa nhựa cao cấp ngồi học bài', basePrice: 110000, extra: 'Nhựa PP dày dặn, tựa lưng thoải mái cho phòng trọ.' },
      { title: 'Kệ dép inox 4 tầng để cửa phòng trọ', basePrice: 120000, extra: 'Nhỏ gọn, chống gỉ sét, chứa được 12 đôi giày dép.' },
      { title: 'Giường xếp gấp gọn khung thép có nệm', basePrice: 550000, extra: 'Gấp lại tiết kiệm diện tích phòng trọ, nằm êm lưng.' },
      { title: 'Tủ vải đựng quần áo khung thép 3 buồng', basePrice: 240000, extra: 'Khớp nối chắc chắn, vải không dệt chống bụi ẩm.' },
      { title: 'Kệ đa năng 3 tầng có bánh xe đẩy', basePrice: 190000, extra: 'Đựng sách vở, mỹ phẩm hoặc đồ bếp rất gọn gàng.' },
      { title: 'Bàn trà ngồi bệt kiểu Nhật gỗ thông', basePrice: 180000, extra: 'Gỗ tự nhiên đã bào nhẵn, chắc chắn không rung lắc.' },
      { title: 'Ghế đôn inox tròn sinh viên', basePrice: 75000, extra: 'Chân inox chắc chắn, dễ xếp chồng gọn gàng.' },
      { title: 'Kệ để màn hình máy tính kèm hộc kéo', basePrice: 160000, extra: 'Nâng tầm mắt chống mỏi cổ, có ngăn để bàn phím bên dưới.' }
    ]
  },
  {
    category: 'Quạt, đèn và thiết bị điện',
    items: [
      { title: 'Quạt đứng Senko 3 cấp độ gió', basePrice: 280000, extra: 'Động cơ chạy êm, gió mát sâu, đã vệ sinh cánh quạt sạch sẽ.' },
      { title: 'Đèn bàn học LED chống cận Rạng Đông', basePrice: 115000, extra: 'Ánh sáng vàng dịu bảo vệ mắt, cần đèn gập linh hoạt.' },
      { title: 'Ổ cắm điện đa năng Lioa 4 lỗ kèm cổng USB', basePrice: 95000, extra: 'Dây dài 3m lõi đồng, có công tắc riêng an toàn chống quá tải.' },
      { title: 'Quạt hộp tản gió nhỏ gọn để bàn học', basePrice: 210000, extra: 'Tiết kiệm điện, an toàn, có hẹn giờ tắt ban đêm.' },
      { title: 'Quạt tích điện mini kẹp bàn dùng khi mất điện', basePrice: 145000, extra: 'Pin sạc cổng Type-C, chạy liên tục 6 tiếng.' },
      { title: 'Đèn học kẹp bàn cảm ứng 3 chế độ màu', basePrice: 130000, extra: 'Chỉnh độ sáng tùy ý, kẹp chắc chắn vào cạnh bàn học.' },
      { title: 'Ổ cắm điện kéo dài Điện Quang 5m 6 lỗ', basePrice: 120000, extra: 'Chịu tải 2500W, dùng được cho nồi cơm và ấm siêu tốc.' },
      { title: 'Đèn ngủ LED cảm biến ánh sáng hình nấm', basePrice: 65000, extra: 'Tự bật khi tắt đèn phòng, ánh sáng dịu không chói mắt.' },
      { title: 'Bàn ủi hơi nước cầm tay mini du lịch', basePrice: 230000, extra: 'Làm nóng nhanh 30 giây, ủi phẳng áo sơ mi đi học.' },
      { title: 'Quạt treo tường điều khiển từ xa Asia', basePrice: 360000, extra: 'Có remote tiện lợi, tiết kiệm không gian phòng trọ.' },
      { title: 'Máy sấy tóc 2 chiều nóng lạnh Panasonic', basePrice: 195000, extra: 'Gió mạnh sấy khô nhanh, có chế độ bảo vệ tóc.' },
      { title: 'Vợt bắt muỗi sạc điện kèm đèn LED', basePrice: 90000, extra: 'Lưới 3 lớp an toàn, pin cầm lâu.' }
    ]
  },
  {
    category: 'Đồ dùng nhà bếp',
    items: [
      { title: 'Nồi cơm điện mini 1.2L cho 1 đến 2 người', basePrice: 290000, extra: 'Lòng nồi chống dính còn nguyên, nấu cơm chín đều tiết kiệm điện.' },
      { title: 'Ấm siêu tốc inox 1.8L Sunhouse', basePrice: 140000, extra: 'Đun sôi nhanh trong 3 phút, tự động ngắt điện khi sôi.' },
      { title: 'Bếp từ đơn mặt kính cường lực kèm nồi lẩu', basePrice: 480000, extra: 'Công suất 2000W, nhiều chế độ nấu lẩu chiên xào cho phòng trọ.' },
      { title: 'Chảo chống dính đáy từ 24cm Elmich', basePrice: 165000, extra: 'Lớp chống dính bền, chiên trứng rán đậu không bị sát.' },
      { title: 'Ca nấu mì điện mini đa năng có xửng hấp', basePrice: 155000, extra: 'Vừa nấu mì, luộc trứng vừa hấp bánh bao tiện lợi.' },
      { title: 'Bộ hộp cơm giữ nhiệt 3 tầng inox kèm túi', basePrice: 175000, extra: 'Giữ ấm thức ăn mang đi học cả ngày, ron chống tràn.' },
      { title: 'Nồi inox 3 đáy nắp kính 18cm nấu canh', basePrice: 145000, extra: 'Dùng được trên bếp từ và bếp gas mini.' },
      { title: 'Bếp gas mini Namilux chống nổ an toàn', basePrice: 220000, extra: 'Đánh lửa nhạy, lửa xanh tiết kiệm gas.' },
      { title: 'Bộ dao thớt inox và kệ úp chén bát phòng trọ', basePrice: 130000, extra: 'Đầy đủ dụng cụ nấu ăn cơ bản cho tân sinh viên.' },
      { title: 'Máy xay sinh tố mini cầm tay sạc USB', basePrice: 180000, extra: '6 lưỡi dao inox sắc bén, xay đá nhỏ và trái cây nhanh.' },
      { title: 'Rổ nhựa, thau rửa rau và bộ tô chén sứ', basePrice: 95000, extra: 'Combo đồ bếp sạch sẽ, không sứt mẻ.' },
      { title: 'Nồi chiên không dầu 3.5L Lock and Lock', basePrice: 720000, extra: 'Chiên nướng đồ ăn nhanh gọn không tốn dầu mỡ.' }
    ]
  },
  {
    category: 'Balo và túi xách',
    items: [
      { title: 'Balo laptop 15.6 inch chống nước nhiều ngăn', basePrice: 220000, extra: 'Đệm vai êm ái, ngăn chống sốc dày dặn cho laptop.' },
      { title: 'Túi đeo chéo vải canvas đi học nhỏ gọn', basePrice: 95000, extra: 'Đựng vừa iPad 11 inch, sổ tay, ví tiền và hộp bút.' },
      { title: 'Túi tote vải bố dày in chữ tối giản', basePrice: 70000, extra: 'Có khóa kéo miệng và ngăn phụ nhỏ bên trong.' },
      { title: 'Balo thời trang Hàn Quốc đi học đại học', basePrice: 185000, extra: 'Form đứng đẹp, đựng vừa tập A4 và giáo trình dày.' },
      { title: 'Túi chống sốc laptop 14 inch lót lông mềm', basePrice: 115000, extra: 'Chống trầy xước máy, có thêm ngăn đựng sạc chuột.' },
      { title: 'Balo thể thao Nike dung tích lớn đi tập gym', basePrice: 290000, extra: 'Chất vải bền bỉ, có ngăn riêng đựng giày.' },
      { title: 'Cặp xách công sở đựng tài liệu và laptop', basePrice: 240000, extra: 'Kèm dây đeo vai tháo rời, phù hợp đi thực tập.' },
      { title: 'Túi bao tử đeo ngực chống thấm nước', basePrice: 110000, extra: 'Khóa kéo mượt, tiện đựng điện thoại và chìa khóa.' },
      { title: 'Vali kéo cabin size 20 inch nhựa ABS', basePrice: 520000, extra: '4 bánh xoay 360 độ, khóa số an toàn để về quê.' },
      { title: 'Balo dây rút vải dù chống nước đi thể dục', basePrice: 60000, extra: 'Gọn nhẹ, dễ giặt sạch, dây đeo chắc chắn.' },
      { title: 'Túi đựng mỹ phẩm và đồ cá nhân du lịch', basePrice: 80000, extra: 'Nhiều ngăn lưới phân loại gọn gàng.' },
      { title: 'Balo học sinh sinh viên SimpleCarry chính hãng', basePrice: 360000, extra: 'Đường may chắc chắn, chống thấm trượt nước.' }
    ]
  },
  {
    category: 'Đồ dùng học tập',
    items: [
      { title: 'Máy tính khoa học Casio FX-580VN X chính hãng', basePrice: 520000, extra: 'Còn tem chống giả Bitex, phím bấm nảy, pin mới thay.' },
      { title: 'Máy tính bỏ túi Casio FX-570VN Plus', basePrice: 310000, extra: 'Màn hình hiển thị rõ nét, giải phương trình ma trận nhanh.' },
      { title: 'Combo 5 quyển vở Campus B5 kèm bút highlight', basePrice: 55000, extra: 'Giấy dày chống lem mực, phù hợp ghi chép giảng đường.' },
      { title: 'Bảng vẽ kỹ thuật A3 kèm thước T cho kiến trúc', basePrice: 260000, extra: 'Mặt bảng phẳng, kẹp giấy chắc chắn không xê dịch.' },
      { title: 'Bộ thước kỹ thuật, compa và bút kim vẽ đồ án', basePrice: 95000, extra: 'Đầy đủ dụng cụ vẽ hình học họa hình.' },
      { title: 'Hộp bút vải nhiều ngăn kèm bộ bút bi Thiên Long', basePrice: 65000, extra: 'Đựng được máy tính cầm tay và 30 cây bút.' },
      { title: 'Kẹp tài liệu nhựa A4 và bìa trình ký đồ án', basePrice: 50000, extra: 'Combo 10 bìa lỗ và 2 kẹp file sạch đẹp.' },
      { title: 'Bảng trắng mini viết bút lông 40x60cm', basePrice: 125000, extra: 'Tặng kèm 2 bút lông bảng và đồ lau nam châm.' },
      { title: 'Sổ tay kế hoạch Planner và giấy ghi chú sticky note', basePrice: 70000, extra: 'Giấy định lượng 100gsm, giúp quản lý deadline học tập.' },
      { title: 'Máy tính khoa học Vinacal 570ES Plus II', basePrice: 260000, extra: 'Hoạt động ổn định, được phép mang vào phòng thi đại học.' },
      { title: 'Bộ bút màu marker 48 màu vẽ phác thảo', basePrice: 160000, extra: 'Mực còn đầy, hai đầu ngòi tiện tô mảng và đi nét.' },
      { title: 'Giá đỡ sách đọc bài chống gù có kẹp trang', basePrice: 110000, extra: 'Điều chỉnh nhiều góc nghiêng, giữ giáo trình dày.' }
    ]
  },
  {
    category: 'Thiết bị điện tử',
    items: [
      { title: 'Chuột không dây Logitech M331 Silent chống ồn', basePrice: 290000, extra: 'Click siêu êm dùng ở thư viện, kèm đầu thu USB receiver.' },
      { title: 'Bàn phím cơ DareU EK87 switch Blue có LED', basePrice: 460000, extra: 'Gõ nảy đầm tay, phù hợp sinh viên lập trình code đồ án.' },
      { title: 'Tai nghe chụp tai Bluetooth Sony chống ồn', basePrice: 680000, extra: 'Pin nghe liên tục 20 giờ, đệm tai êm không đau tai.' },
      { title: 'Giá đỡ laptop hợp kim nhôm tản nhiệt gấp gọn', basePrice: 140000, extra: 'Nâng cao góc nhìn chống mỏi cổ, chắc chắn cho máy 15 inch.' },
      { title: 'USB Sandisk 64GB chuẩn 3.0 tốc độ cao', basePrice: 135000, extra: 'Sao chép slide và bài tập nhóm nhanh chóng.' },
      { title: 'Pin sạc dự phòng Anker 10000mAh sạc nhanh PD', basePrice: 380000, extra: 'Sạc đầy điện thoại 2 đến 3 lần, nhỏ gọn bỏ túi.' },
      { title: 'Loa Bluetooth mini JBL Go âm bass ấm', basePrice: 490000, extra: 'Kết nối Bluetooth 5.0 ổn định, chống nước nhẹ.' },
      { title: 'Hub chuyển đổi Type-C ra HDMI và 3 cổng USB', basePrice: 240000, extra: 'Tiện cắm máy chiếu thuyết trình trên lớp cho MacBook.' },
      { title: 'Chuột gaming có dây Logitech G102 Lightsync', basePrice: 320000, extra: 'Cảm biến chính xác, LED RGB đẹp mắt.' },
      { title: 'Tai nghe nhét tai không dây TWS Bluetooth 5.3', basePrice: 270000, extra: 'Nghe nhạc học tiếng Anh rõ nét, kèm dock sạc.' },
      { title: 'Đế tản nhiệt laptop 2 quạt lớn có đèn LED', basePrice: 170000, extra: 'Giảm nhiệt độ máy khi render video hoặc chạy code nặng.' },
      { title: 'Webcam Full HD 1080p có mic học online', basePrice: 310000, extra: 'Cắm cổng USB nhận ngay, hình ảnh sắc nét.' }
    ]
  },
  {
    category: 'Đồ dùng sinh hoạt cá nhân',
    items: [
      { title: 'Bình giữ nhiệt inox 304 Lock and Lock 500ml', basePrice: 210000, extra: 'Giữ đá lạnh 12 tiếng, giữ nóng 8 tiếng, nắp kín không rỉ nước.' },
      { title: 'Gương soi toàn thân khung gỗ để phòng trọ', basePrice: 240000, extra: 'Gương trong không méo hình, có chân đứng gấp gọn.' },
      { title: 'Combo 20 móc phơi quần áo inox chống gỉ', basePrice: 75000, extra: 'Móc dày dặn không cong vênh khi phơi áo khoác.' },
      { title: 'Giỏ nhựa đựng quần áo bẩn có quai xách', basePrice: 85000, extra: 'Lưới thoáng khí chống ẩm mốc, dung tích lớn.' },
      { title: 'Bộ chăn ga gối cotton thoáng mát 1m6', basePrice: 320000, extra: 'Đã giặt sạch thơm tho, chất vải mềm mịn không xù lông.' },
      { title: 'Màn chụp tự bung chống muỗi cho giường đơn', basePrice: 150000, extra: 'Bung ra trong 3 giây, gấp gọn dễ dàng.' },
      { title: 'Ô dù gấp gọn tự động chống tia UV đi mưa nắng', basePrice: 110000, extra: 'Khung 8 nan chắc chắn chịu gió tốt.' },
      { title: 'Áo mưa cánh dơi vải dù siêu nhẹ chống thấm', basePrice: 95000, extra: 'Có kính chắn đèn xe máy, không mùi nhựa.' },
      { title: 'Kệ nhựa đựng sữa tắm dầu gội góc nhà tắm', basePrice: 70000, extra: 'Dán tường chịu lực tốt không cần khoan.' },
      { title: 'Bộ cây lau nhà thông minh tự vắt kèm thùng', basePrice: 190000, extra: 'Bông lau microfiber thấm hút tốt, dễ vệ sinh phòng.' },
      { title: 'Thảm trải sàn phòng ngủ lông ngắn chống trượt', basePrice: 160000, extra: 'Kích thước 1m2 x 1m6, dễ giặt sạch.' },
      { title: 'Gối nằm cao su non hỗ trợ cổ vai gáy', basePrice: 185000, extra: 'Vỏ gối tháo giặt được, nằm êm không bị xẹp.' }
    ]
  },
  {
    category: 'Các sản phẩm khác',
    items: [
      { title: 'Đàn guitar acoustic gỗ thông cho người mới tập', basePrice: 850000, extra: 'Âm vang ấm, action thấp bấm êm tay, tặng kèm bao đàn và capo.' },
      { title: 'Vợt cầu lông Yonex kèm 2 ống cầu tập luyện', basePrice: 460000, extra: 'Khung carbon nhẹ, lưới căng sẵn 10.5kg đánh rất thoát cầu.' },
      { title: 'Xe đạp thể thao đi học trong khu đại học', basePrice: 1450000, extra: 'Bộ đề Shimano sang số mượt, phanh đĩa an toàn, có khóa dây.' },
      { title: 'Mũ bảo hiểm 3/4 có kính chắn gió Royal', basePrice: 320000, extra: 'Đạt chuẩn CR, mút lót tháo giặt được.' },
      { title: 'Thảm tập yoga TPE 6mm kèm túi dây đeo', basePrice: 180000, extra: 'Chống trơn trượt hai mặt, đàn hồi tốt.' },
      { title: 'Dây nhảy thể dục có bộ đếm vòng và tạ tay 2kg', basePrice: 140000, extra: 'Phù hợp tự rèn luyện thể lực tại phòng trọ.' },
      { title: 'Bộ cờ vua nam châm gấp gọn giải trí', basePrice: 110000, extra: 'Quân cờ có nam châm hút chắc, chơi cùng bạn cùng phòng.' },
      { title: 'Khóa chữ U thép tôi chống cắt cho xe máy xe đạp', basePrice: 175000, extra: 'Kèm 2 chìa khóa rãnh phay an toàn.' },
      { title: 'Chậu cây sen đá và xương rồng mini để bàn học', basePrice: 65000, extra: 'Dễ chăm sóc, trang trí góc học tập xanh mát.' },
      { title: 'Bóng đá size 5 da mềm khâu tay tặng bơm kim', basePrice: 210000, extra: 'Đá sân cỏ nhân tạo rất đầm chân.' },
      { title: 'Gậy chụp ảnh tripod bluetooth 3 chân gấp gọn', basePrice: 130000, extra: 'Có remote điều khiển từ xa chụp ảnh kỷ yếu nhóm.' },
      { title: 'Đàn ukulele soprano 21 inch kèm túi vải', basePrice: 390000, extra: 'Dây nylon mềm không đau tay, phù hợp sinh viên giải trí.' }
    ]
  }
];

function generateDataset(samplesPerCategory = 40) {
  const rng = createRng(20261208);
  const conditions = ['new', 'like_new', 'used', 'worn'];
  const titlePrefixes = ['', 'Pass ', 'Thanh lý ', 'Cần nhượng ', 'Bán nhanh ', 'Dư dùng bán ', ''];
  const titleSuffixes = ['', ' giá sinh viên', ' còn tốt', ' giao khu KTX', ' ở Quy Nhơn', ' cho SV', ''];
  const extraNotes = [
    'Giao dịch trực tiếp tại cổng trường hoặc KTX.',
    'Có thể thương lượng nhẹ cho bạn nào qua lấy sớm.',
    'Hỗ trợ xem hàng trực tiếp trước khi nhận.',
    'Ưu tiên sinh viên cùng trường, nhận trao đổi đồ tương đương.',
    'Mình sắp ra trường nên dọn phòng nhượng lại giá mềm.',
    'Cần bán nhanh trong tuần để chuyển trọ.'
  ];

  const dataset = [];
  let idCounter = 1;

  for (const group of CATEGORY_TEMPLATES) {
    for (let i = 0; i < samplesPerCategory; i++) {
      const templateIdx = i % group.items.length;
      const template = group.items[templateIdx];
      const cond = conditions[Math.floor(rng() * conditions.length)];
      const prefix = titlePrefixes[Math.floor(rng() * titlePrefixes.length)];
      const suffix = titleSuffixes[Math.floor(rng() * titleSuffixes.length)];
      const condDescs = CONDITION_DESCRIPTIONS[cond];
      const condDesc = condDescs[Math.floor(rng() * condDescs.length)];
      const note = extraNotes[Math.floor(rng() * extraNotes.length)];

      // Với 15% mẫu, rút gọn tiêu đề hoặc bỏ bớt phần mô tả phụ để mô phỏng tin đăng thực tế ngắn gọn
      let titleText = `${prefix}${template.title}${suffix}`.trim();
      let descText = `${template.extra} ${condDesc} ${note}`;
      const styleRoll = rng();
      if (styleRoll < 0.12) {
        // Tin đăng rất ngắn (sinh viên lười gõ mô tả)
        const words = template.title.split(' ');
        titleText = `${prefix}${words.slice(0, Math.max(3, Math.ceil(words.length * 0.65))).join(' ')}`.trim();
        descText = `${condDesc} ${note}`;
      } else if (styleRoll < 0.22) {
        // Bỏ dấu tiếng Việt ở tiêu đề (nhiều sinh viên gõ không dấu)
        const { removeVietnameseTones } = require('./textProcessor');
        titleText = removeVietnameseTones(titleText);
      }

      // Biến thiên giá tự nhiên ±14% quanh mức (basePrice * conditionMultiplier)
      const jitter = 0.86 + rng() * 0.28;
      const rawPrice = template.basePrice * CONDITION_MULTIPLIER[cond] * jitter;
      const price = Math.max(15000, Math.round(rawPrice / 5000) * 5000);

      dataset.push({
        id: idCounter++,
        title: titleText,
        description: descText,
        category: group.category,
        condition: cond,
        price
      });
    }
  }

  return dataset;
}

if (require.main === module) {
  const dataset = generateDataset(40);
  const outPath = path.join(__dirname, 'dataset.json');
  fs.writeFileSync(outPath, JSON.stringify(dataset, null, 2), 'utf8');
  console.log(`Đã sinh ${dataset.length} mẫu dữ liệu huấn luyện/kiểm thử tại ${outPath}`);
}

module.exports = { generateDataset, CATEGORY_TEMPLATES, CONDITION_MULTIPLIER };

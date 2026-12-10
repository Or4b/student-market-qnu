# Student Market – Sàn Thương Mại Điện Tử C2C Dành Cho Sinh Viên ĐH Quy Nhơn

**Đề tài:** Xây dựng Hệ thống Thông tin Thương mại Điện tử C2C cho sinh viên Trường Đại học Quy Nhơn (170 An Dương Vương, Quy Nhơn) đăng bán/trao đổi giáo trình, đồ dùng học tập và đồ dùng phòng trọ theo danh mục, giỏ hàng tách đơn, nhắn tin trao đổi, thông báo tự động, đánh giá độ uy tín người bán và tích hợp Trí tuệ nhân tạo (Machine Learning & NLP thuần Node.js).

---

## 1. Tính năng nổi bật

- **Mua bán & Trao đổi 1–1 an toàn:** Giỏ hàng tự động tách đơn theo từng người bán, lưu snapshot hóa đơn, khóa nguyên tử (`findOneAndUpdate`) chống đặt trùng và chống đổi trùng.
- **Đánh giá độ uy tín xác thực (Reputation Engine):** Chỉ cho phép đánh giá 1 lần duy nhất sau khi đơn hàng hoàn thành; tự động xếp hạng (*Mới tham gia*, *Uy tín tốt*, *Uy tín cao*, *Cần cải thiện*).
- **Ứng dụng Trí tuệ nhân tạo thuần Node.js (`backend/ai/`):**
  1. **Phân loại danh mục tự động** (`TF-IDF + Multinomial Naive Bayes`, hỗ trợ tiếng Việt không dấu — Unseen Accuracy **96.67%**, Top-3 **100%**).
  2. **Dự báo khoảng giá bán** (`Weighted TF-IDF KNN`, $K = 7$ + hệ số tình trạng — Test **MAE = 29.000đ**, **$R^2 = 0.8724$**).
  3. **Gợi ý sản phẩm tương tự & Gợi ý dành cho bạn** (`Hybrid Content-Based Filtering` — **Precision@4 = 100%**).
- **Thông báo tự động (🔔) & Đa phiên theo tab:** Chuông thông báo tin nhắn mới, đơn hàng chờ xác nhận, đề nghị trao đổi và đơn chưa đánh giá; dùng `sessionStorage` cho phép mở nhiều tab với nhiều tài khoản song song.
- **Phân quyền RBAC chặt chẽ (`adminOnly` & `userOnly`):** Admin chỉ quản trị, kiểm duyệt, tìm kiếm/lọc nhanh trên 5 tab (khóa tài khoản tự động ẩn sản phẩm đang bán), không tham gia mua bán/trao đổi.
- **Chuẩn hóa địa điểm khu vực ĐH Quy Nhơn:** Giảng đường A1–A7, Thư viện ĐH Quy Nhơn, Cổng 170 An Dương Vương (món nhỏ gọn) và KTX C1–C6, P. Ngô Mây, P. Nguyễn Văn Cừ, đường An Dương Vương (đồ lớn cồng kềnh).

---

## 2. Công nghệ sử dụng

- **Backend:** Node.js, Express.js, Mongoose, RESTful API (43 endpoints / 11 nhóm), JWT Authentication, `bcryptjs`, `multer`, AI/ML Engine thuần JavaScript (`backend/ai/`).
- **Database:** MongoDB (9 collections: `users`, `categories`, `products`, `carts`, `orders`, `exchangeRequests`, `conversations`, `messages`, `reviews`).
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+), Fetch API, Responsive Design.

---

## 3. Hướng dẫn cài đặt và chạy dự án

### Bước 1: Yêu cầu môi trường
- **Node.js** (v18+ khuyến nghị)
- **MongoDB Community Server** chạy cục bộ tại `mongodb://127.0.0.1:27017`

### Bước 2: Cài đặt thư viện & Cấu hình môi trường
```bash
cd backend
npm install
```
Tạo file `backend/.env` từ mẫu `backend/.env.example`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/student_market
JWT_SECRET=student_market_dev_secret_2026
JWT_EXPIRES_IN=7d
CLIENT_URL=http://127.0.0.1:5000
```

### Bước 3: Huấn luyện mô hình AI & Nạp dữ liệu mẫu (Seed Database)
Từ thư mục gốc dự án:
```bash
npm run train-ai
npm run seed
```
Dữ liệu mẫu gồm **10 danh mục**, **100 sản phẩm** (10 SP/danh mục), **12 tài khoản sinh viên ĐH Quy Nhơn + 1 Admin**, đủ mọi trạng thái đơn hàng, trao đổi, tin nhắn và 4 mức uy tín.

### Bước 4: Khởi động server
```bash
npm start
```
Truy cập trình duyệt tại: **http://localhost:5000**

---

## 4. Nhóm thực hiện
- **Học phần:** Các Hệ Thống Thông Tin Hiện Đại — Khoa Công nghệ Thông tin, Trường Đại học Quy Nhơn
- **Giảng viên hướng dẫn:** Võ Lê Minh
- **Sinh viên thực hiện:** Huỳnh Nguyên Gia Bảo & Nguyễn Ngọc Tiến

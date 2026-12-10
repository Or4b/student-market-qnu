const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const app = express();

// Middleware cơ bản
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Phục vụ file ảnh tĩnh (upload sản phẩm và ảnh đại diện)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Phục vụ giao diện Frontend tĩnh để chạy đồng bộ trên cùng cổng
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Route kiểm tra trạng thái server
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Student Market API đang hoạt động bình thường',
    timestamp: new Date().toISOString()
  });
});

// Mount toàn bộ REST API routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/categories', require('./routes/categoryRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/cart', require('./routes/cartRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/exchanges', require('./routes/exchangeRoutes'));
app.use('/api/conversations', require('./routes/chatRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/ai', require('./routes/aiRoutes'));

// Middleware xử lý 404 cho API và lỗi tập trung
app.use('/api', notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Server Student Market đang chạy tại http://localhost:${PORT}`);
  });
};

if (require.main === module) {
  startServer();
}

module.exports = app;

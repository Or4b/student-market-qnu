const mongoose = require('mongoose');

/**
 * Kết nối tới MongoDB local sử dụng Mongoose.
 * Được gọi khi khởi động server hoặc chạy script seed.
 */
const connectDB = async () => {
  try {
    const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/student_market';
    const conn = await mongoose.connect(uri);
    console.log(`MongoDB đã kết nối thành công: ${conn.connection.host}/${conn.connection.name}`);
  } catch (error) {
    console.error('Lỗi kết nối MongoDB:', error.message);
    process.exit(1);
  }
};

module.exports = connectDB;

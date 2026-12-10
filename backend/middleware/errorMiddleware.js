/**
 * Lớp lỗi nghiệp vụ tùy chỉnh kèm HTTP status code.
 */
class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
  }
}

const notFound = (req, res, next) => {
  next(new AppError(`Không tìm thấy đường dẫn API: ${req.originalUrl}`, 404));
};

const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Lỗi máy chủ nội bộ';

  // Lỗi CastError của Mongoose (ObjectId không hợp lệ)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = 'ID dữ liệu không hợp lệ';
  }

  // Lỗi trùng lặp dữ liệu (Unique index)
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || {})[0] || 'dữ liệu';
    message = `Giá trị của ${field} đã tồn tại trong hệ thống`;
  }

  // Lỗi Validation của Mongoose
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((val) => val.message)
      .join('; ');
  }

  // Lỗi upload Multer
  if (err.name === 'MulterError') {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Kích thước ảnh vượt quá giới hạn 5MB';
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'Số lượng hoặc trường tải ảnh không hợp lệ';
    }
  }

  if (statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message
  });
};

module.exports = {
  AppError,
  notFound,
  errorHandler
};

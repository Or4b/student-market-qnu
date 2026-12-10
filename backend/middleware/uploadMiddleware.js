const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { AppError } = require('./errorMiddleware');

const createStorage = (subFolder) => {
  const targetDir = path.join(__dirname, '..', 'uploads', subFolder);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, targetDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
      cb(null, uniqueName);
    }
  });
};

const imageFileFilter = (req, file, cb) => {
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new AppError('Chỉ chấp nhận file ảnh (JPG, PNG, WEBP, GIF)', 400), false);
  }
};

const uploadProductImages = multer({
  storage: createStorage('products'),
  fileFilter: imageFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB / ảnh
    files: 5
  }
});

const uploadAvatar = multer({
  storage: createStorage('avatars'),
  fileFilter: imageFileFilter,
  limits: {
    fileSize: 3 * 1024 * 1024, // 3MB
    files: 1
  }
});

module.exports = {
  uploadProductImages,
  uploadAvatar
};

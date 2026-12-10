const Category = require('../models/Category');
const { asyncHandler } = require('../utils/helpers');

const getCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ createdAt: 1 });
  res.json({
    success: true,
    data: categories
  });
});

module.exports = {
  getCategories
};

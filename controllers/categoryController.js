const Category = require('../models/Category');
const Product = require('../models/Product');
const ApiResponse = require('../utils/ApiResponse');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Category Controller
 * Handles category CRUD and hierarchy management
 */

/**
 * @desc    Get all categories
 * @route   GET /api/categories
 * @access  Public
 */
const getCategories = asyncHandler(async (req, res) => {
  const { parent, includeInactive } = req.query;

  // Build filter
  const filter = {};
  
  if (!includeInactive || req.user?.role !== 'admin') {
    filter.isActive = true;
  }

  if (parent === 'null' || parent === '') {
    filter.parent = null;
  } else if (parent) {
    filter.parent = parent;
  }

  const categories = await Category.find(filter)
    .populate('parent', 'name slug')
    .sort({ order: 1, name: 1 });

  ApiResponse.success(
    res,
    { categories },
    'Categories retrieved successfully'
  );
});

/**
 * @desc    Get category tree (hierarchical)
 * @route   GET /api/categories/tree
 * @access  Public
 */
const getCategoryTree = asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true })
    .sort({ order: 1, name: 1 })
    .lean();

  // Build tree structure
  const buildTree = (parentId = null) => {
    return categories
      .filter((cat) =>
        parentId === null
          ? !cat.parent
          : cat.parent?.toString() === parentId.toString()
      )
      .map((cat) => ({
        ...cat,
        children: buildTree(cat._id),
      }));
  };

  const tree = buildTree();

  ApiResponse.success(
    res,
    { categories: tree },
    'Category tree retrieved successfully'
  );
});

/**
 * @desc    Get single category by ID
 * @route   GET /api/categories/:id
 * @access  Public
 */
const getCategoryById = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id)
    .populate('parent', 'name slug')
    .populate('subcategories', 'name slug image isActive');

  if (!category) {
    throw ApiError.notFound('Category not found');
  }

  // Get product count
  const productCount = await Product.countDocuments({
    category: category._id,
    isActive: true,
  });

  ApiResponse.success(
    res,
    {
      category: {
        ...category.toObject(),
        productCount,
      },
    },
    'Category retrieved successfully'
  );
});

/**
 * @desc    Get category by slug
 * @route   GET /api/categories/slug/:slug
 * @access  Public
 */
const getCategoryBySlug = asyncHandler(async (req, res) => {
  const category = await Category.findOne({
    slug: req.params.slug,
    isActive: true,
  })
    .populate('parent', 'name slug')
    .populate('subcategories', 'name slug image isActive');

  if (!category) {
    throw ApiError.notFound('Category not found');
  }

  // Get products in this category
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 12;
  const skip = (page - 1) * limit;

  const products = await Product.find({
    category: category._id,
    isActive: true,
  })
    .populate('category', 'name slug')
    .sort('-createdAt')
    .skip(skip)
    .limit(limit);

  const total = await Product.countDocuments({
    category: category._id,
    isActive: true,
  });

  ApiResponse.success(
    res,
    {
      category,
      products,
      pagination: {
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
      },
    },
    'Category retrieved successfully'
  );
});

/**
 * @desc    Create new category (Admin only)
 * @route   POST /api/categories
 * @access  Private/Admin
 */
const createCategory = asyncHandler(async (req, res) => {
  const {
    name,
    description,
    image,
    parent,
    order,
    metaTitle,
    metaDescription,
  } = req.body;

  // Check if parent category exists
  if (parent) {
    const parentCategory = await Category.findById(parent);
    if (!parentCategory) {
      throw ApiError.notFound('Parent category not found');
    }
  }

  const category = await Category.create({
    name,
    description,
    image,
    parent,
    order,
    metaTitle,
    metaDescription,
  });

  ApiResponse.created(
    res,
    { category },
    'Category created successfully'
  );
});

/**
 * @desc    Update category (Admin only)
 * @route   PUT /api/categories/:id
 * @access  Private/Admin
 */
const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);

  if (!category) {
    throw ApiError.notFound('Category not found');
  }

  // Prevent setting self as parent
  if (req.body.parent && req.body.parent === req.params.id) {
    throw ApiError.badRequest('Category cannot be its own parent');
  }

  // Check parent if being updated
  if (req.body.parent) {
    const parentCategory = await Category.findById(req.body.parent);
    if (!parentCategory) {
      throw ApiError.notFound('Parent category not found');
    }
  }

  const updatedCategory = await Category.findByIdAndUpdate(
    req.params.id,
    req.body,
    { new: true, runValidators: true }
  ).populate('parent', 'name slug');

  ApiResponse.success(
    res,
    { category: updatedCategory },
    'Category updated successfully'
  );
});

/**
 * @desc    Delete category (Admin only)
 * @route   DELETE /api/categories/:id
 * @access  Private/Admin
 */
const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);

  if (!category) {
    throw ApiError.notFound('Category not found');
  }

  // Check if category has subcategories
  const hasSubcategories = await Category.exists({ parent: req.params.id });
  if (hasSubcategories) {
    throw ApiError.badRequest(
      'Cannot delete category with subcategories. Delete subcategories first.'
    );
  }

  // Check if category has products
  const hasProducts = await Product.exists({ category: req.params.id });
  if (hasProducts) {
    throw ApiError.badRequest(
      'Cannot delete category with products. Reassign or delete products first.'
    );
  }

  await Category.findByIdAndDelete(req.params.id);

  ApiResponse.success(res, null, 'Category deleted successfully');
});

/**
 * @desc    Toggle category status (Admin only)
 * @route   PATCH /api/categories/:id/toggle
 * @access  Private/Admin
 */
const toggleCategoryStatus = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);

  if (!category) {
    throw ApiError.notFound('Category not found');
  }

  category.isActive = !category.isActive;
  await category.save();

  ApiResponse.success(
    res,
    { category },
    `Category ${category.isActive ? 'activated' : 'deactivated'} successfully`
  );
});

/**
 * @desc    Reorder categories (Admin only)
 * @route   PUT /api/categories/reorder
 * @access  Private/Admin
 */
const reorderCategories = asyncHandler(async (req, res) => {
  const { orders } = req.body; // Array of { id, order }

  if (!Array.isArray(orders)) {
    throw ApiError.badRequest('Orders must be an array');
  }

  const bulkOps = orders.map((item) => ({
    updateOne: {
      filter: { _id: item.id },
      update: { order: item.order },
    },
  }));

  await Category.bulkWrite(bulkOps);

  ApiResponse.success(res, null, 'Categories reordered successfully');
});

module.exports = {
  getCategories,
  getCategoryTree,
  getCategoryById,
  getCategoryBySlug,
  createCategory,
  updateCategory,
  deleteCategory,
  toggleCategoryStatus,
  reorderCategories,
};

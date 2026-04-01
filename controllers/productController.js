const Product = require('../models/Product');
const Category = require('../models/Category');
const ApiResponse = require('../utils/ApiResponse');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Product Controller
 * Handles product CRUD, search, and filtering operations
 */

/**
 * @desc    Get all products with filtering and pagination
 * @route   GET /api/products
 * @access  Public
 */
const getProducts = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 12;
  const skip = (page - 1) * limit;
  const sort = req.query.sort || '-createdAt';

  // Build filter object
  const filter = { isActive: true };

  // Category filter
  if (req.query.category) {
    filter.category = req.query.category;
  }

  // Price range filter
  if (req.query.minPrice || req.query.maxPrice) {
    filter.price = {};
    if (req.query.minPrice) filter.price.$gte = parseFloat(req.query.minPrice);
    if (req.query.maxPrice) filter.price.$lte = parseFloat(req.query.maxPrice);
  }

  // Brand filter
  if (req.query.brand) {
    filter.brand = { $in: req.query.brand.split(',') };
  }

  // Rating filter
  if (req.query.minRating) {
    filter['ratings.average'] = { $gte: parseFloat(req.query.minRating) };
  }

  // Featured products
  if (req.query.featured === 'true') {
    filter.isFeatured = true;
  }

  // In stock filter
  if (req.query.inStock === 'true') {
    filter.quantity = { $gt: 0 };
  }

  // Search
  if (req.query.search) {
    filter.$text = { $search: req.query.search };
  }

  // Tags filter
  if (req.query.tags) {
    filter.tags = { $in: req.query.tags.split(',') };
  }

  // Execute query
  let query = Product.find(filter)
    .populate('category', 'name slug')
    .sort(sort)
    .skip(skip)
    .limit(limit);

  // If text search, add score
  if (req.query.search) {
    query = query.select('-__v');
  }

  const products = await query;
  const total = await Product.countDocuments(filter);

  // Format products with computed fields
  const formattedProducts = products.map((product) => ({
    id: product._id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    shortDescription: product.shortDescription,
    sku: product.sku,
    category: product.category,
    brand: product.brand,
    price: product.price,
    comparePrice: product.comparePrice,
    discountPercentage: product.discountPercentage,
    quantity: product.quantity,
    inStock: product.inStock,
    images: product.images,
    primaryImage: product.primaryImage,
    attributes: product.attributes,
    variants: product.variants,
    tags: product.tags,
    ratings: product.ratings,
    isFeatured: product.isFeatured,
    weight: product.weight,
    dimensions: product.dimensions,
    createdAt: product.createdAt,
  }));

  ApiResponse.paginated(
    res,
    { products: formattedProducts },
    {
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      totalItems: total,
    },
    'Products retrieved successfully'
  );
});

/**
 * @desc    Get single product by ID
 * @route   GET /api/products/:id
 * @access  Public
 */
const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id)
    .populate('category', 'name slug')
    .populate({
      path: 'reviews.user',
      select: 'fullName avatar',
    });

  if (!product || !product.isActive) {
    throw ApiError.notFound('Product not found');
  }

  // Increment view count
  product.viewCount += 1;
  await product.save({ validateBeforeSave: false });

  ApiResponse.success(
    res,
    {
      product: {
        id: product._id,
        name: product.name,
        slug: product.slug,
        description: product.description,
        shortDescription: product.shortDescription,
        sku: product.sku,
        category: product.category,
        brand: product.brand,
        price: product.price,
        comparePrice: product.comparePrice,
        discountPercentage: product.discountPercentage,
        quantity: product.quantity,
        inStock: product.inStock,
        images: product.images,
        primaryImage: product.primaryImage,
        attributes: product.attributes,
        variants: product.variants,
        tags: product.tags,
        ratings: product.ratings,
        reviews: product.reviews,
        isFeatured: product.isFeatured,
        weight: product.weight,
        dimensions: product.dimensions,
        metaTitle: product.metaTitle,
        metaDescription: product.metaDescription,
        seoKeywords: product.seoKeywords,
        viewCount: product.viewCount,
        salesCount: product.salesCount,
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
      },
    },
    'Product retrieved successfully'
  );
});

/**
 * @desc    Get product by slug
 * @route   GET /api/products/slug/:slug
 * @access  Public
 */
const getProductBySlug = asyncHandler(async (req, res) => {
  const product = await Product.findOne({
    slug: req.params.slug,
    isActive: true,
  })
    .populate('category', 'name slug')
    .populate({
      path: 'reviews.user',
      select: 'fullName avatar',
    });

  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  // Increment view count
  product.viewCount += 1;
  await product.save({ validateBeforeSave: false });

  ApiResponse.success(
    res,
    {
      product: {
        id: product._id,
        name: product.name,
        slug: product.slug,
        description: product.description,
        shortDescription: product.shortDescription,
        sku: product.sku,
        category: product.category,
        brand: product.brand,
        price: product.price,
        comparePrice: product.comparePrice,
        discountPercentage: product.discountPercentage,
        quantity: product.quantity,
        inStock: product.inStock,
        images: product.images,
        primaryImage: product.primaryImage,
        attributes: product.attributes,
        variants: product.variants,
        tags: product.tags,
        ratings: product.ratings,
        reviews: product.reviews,
        isFeatured: product.isFeatured,
        weight: product.weight,
        dimensions: product.dimensions,
        viewCount: product.viewCount,
        salesCount: product.salesCount,
        createdAt: product.createdAt,
      },
    },
    'Product retrieved successfully'
  );
});

/**
 * @desc    Create new product (Admin only)
 * @route   POST /api/products
 * @access  Private/Admin
 */
const createProduct = asyncHandler(async (req, res) => {
  const {
    name,
    description,
    shortDescription,
    sku,
    category,
    brand,
    price,
    comparePrice,
    costPrice,
    quantity,
    images,
    attributes,
    variants,
    tags,
    weight,
    dimensions,
    metaTitle,
    metaDescription,
    seoKeywords,
    isFeatured,
  } = req.body;

  // Check if category exists
  const categoryExists = await Category.findById(category);
  if (!categoryExists) {
    throw ApiError.notFound('Category not found');
  }

  // Check if SKU already exists
  const existingProduct = await Product.findOne({ sku: sku.toUpperCase() });
  if (existingProduct) {
    throw ApiError.conflict('Product with this SKU already exists');
  }

  const product = await Product.create({
    name,
    description,
    shortDescription,
    sku: sku.toUpperCase(),
    category,
    brand,
    price,
    comparePrice,
    costPrice,
    quantity,
    images,
    attributes,
    variants,
    tags,
    weight,
    dimensions,
    metaTitle,
    metaDescription,
    seoKeywords,
    isFeatured,
  });

  ApiResponse.created(
    res,
    {
      product: {
        id: product._id,
        name: product.name,
        slug: product.slug,
        sku: product.sku,
        price: product.price,
        quantity: product.quantity,
      },
    },
    'Product created successfully'
  );
});

/**
 * @desc    Update product (Admin only)
 * @route   PUT /api/products/:id
 * @access  Private/Admin
 */
const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  // Check SKU uniqueness if being updated
  if (req.body.sku && req.body.sku.toUpperCase() !== product.sku) {
    const existingProduct = await Product.findOne({
      sku: req.body.sku.toUpperCase(),
    });
    if (existingProduct) {
      throw ApiError.conflict('Product with this SKU already exists');
    }
  }

  // Check category if being updated
  if (req.body.category) {
    const categoryExists = await Category.findById(req.body.category);
    if (!categoryExists) {
      throw ApiError.notFound('Category not found');
    }
  }

  const updatedProduct = await Product.findByIdAndUpdate(
    req.params.id,
    { ...req.body, updatedAt: Date.now() },
    { new: true, runValidators: true }
  ).populate('category', 'name slug');

  ApiResponse.success(
    res,
    {
      product: {
        id: updatedProduct._id,
        name: updatedProduct.name,
        slug: updatedProduct.slug,
        sku: updatedProduct.sku,
        price: updatedProduct.price,
        quantity: updatedProduct.quantity,
        isActive: updatedProduct.isActive,
      },
    },
    'Product updated successfully'
  );
});

/**
 * @desc    Delete product (Admin only)
 * @route   DELETE /api/products/:id
 * @access  Private/Admin
 */
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  // Soft delete by setting isActive to false
  product.isActive = false;
  await product.save({ validateBeforeSave: false });

  ApiResponse.success(res, null, 'Product deleted successfully');
});

/**
 * @desc    Hard delete product (Admin only - permanent)
 * @route   DELETE /api/products/:id/permanent
 * @access  Private/Admin
 */
const permanentDeleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  await Product.findByIdAndDelete(req.params.id);

  ApiResponse.success(res, null, 'Product permanently deleted');
});

/**
 * @desc    Add product review
 * @route   POST /api/products/:id/reviews
 * @access  Private
 */
const addReview = asyncHandler(async (req, res) => {
  const { rating, comment, images } = req.body;

  const product = await Product.findById(req.params.id);

  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  // Check if user already reviewed
  const alreadyReviewed = product.reviews.find(
    (r) => r.user.toString() === req.user._id.toString()
  );

  if (alreadyReviewed) {
    throw ApiError.conflict('You have already reviewed this product');
  }

  // Add review
  product.reviews.push({
    user: req.user._id,
    rating,
    comment,
    images,
    createdAt: new Date(),
  });

  // Update ratings
  await product.updateRatings();

  ApiResponse.created(
    res,
    {
      review: product.reviews[product.reviews.length - 1],
      ratings: product.ratings,
    },
    'Review added successfully'
  );
});

/**
 * @desc    Get related products
 * @route   GET /api/products/:id/related
 * @access  Public
 */
const getRelatedProducts = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  const relatedProducts = await Product.find({
    category: product.category,
    _id: { $ne: product._id },
    isActive: true,
  })
    .populate('category', 'name slug')
    .limit(8);

  ApiResponse.success(
    res,
    { products: relatedProducts },
    'Related products retrieved successfully'
  );
});

/**
 * @desc    Get featured products
 * @route   GET /api/products/featured/list
 * @access  Public
 */
const getFeaturedProducts = asyncHandler(async (req, res) => {
  const limit = parseInt(req.query.limit) || 8;

  const products = await Product.find({
    isFeatured: true,
    isActive: true,
  })
    .populate('category', 'name slug')
    .sort('-createdAt')
    .limit(limit);

  ApiResponse.success(
    res,
    { products },
    'Featured products retrieved successfully'
  );
});

/**
 * @desc    Get product statistics (Admin only)
 * @route   GET /api/products/stats/overview
 * @access  Private/Admin
 */
const getProductStats = asyncHandler(async (req, res) => {
  const stats = await Product.aggregate([
    {
      $group: {
        _id: null,
        totalProducts: { $sum: 1 },
        activeProducts: {
          $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] },
        },
        outOfStock: {
          $sum: { $cond: [{ $eq: ['$quantity', 0] }, 1, 0] },
        },
        totalValue: { $sum: { $multiply: ['$price', '$quantity'] } },
        avgPrice: { $avg: '$price' },
      },
    },
  ]);

  const categoryStats = await Product.aggregate([
    {
      $group: {
        _id: '$category',
        count: { $sum: 1 },
      },
    },
    {
      $lookup: {
        from: 'categories',
        localField: '_id',
        foreignField: '_id',
        as: 'category',
      },
    },
    {
      $unwind: '$category',
    },
    {
      $project: {
        name: '$category.name',
        count: 1,
      },
    },
  ]);

  ApiResponse.success(
    res,
    {
      overview: stats[0] || {},
      byCategory: categoryStats,
    },
    'Product statistics retrieved successfully'
  );
});

module.exports = {
  getProducts,
  getProductById,
  getProductBySlug,
  createProduct,
  updateProduct,
  deleteProduct,
  permanentDeleteProduct,
  addReview,
  getRelatedProducts,
  getFeaturedProducts,
  getProductStats,
};

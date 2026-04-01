const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/productController');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth');
const { productValidation, paginationValidation } = require('../middleware/validator');

/**
 * Product Routes
 * Base path: /api/products
 */

// Public routes
router.get('/', paginationValidation, getProducts);
router.get('/featured/list', getFeaturedProducts);
router.get('/slug/:slug', getProductBySlug);
router.get('/:id/related', getRelatedProducts);
router.get('/:id', productValidation.getById, getProductById);

// Protected routes (reviews)
router.post('/:id/reviews', authenticate, addReview);

// Admin only routes
router.get('/stats/overview', authenticate, authorize('admin'), getProductStats);
router.post('/', authenticate, authorize('admin', 'manager'), productValidation.create, createProduct);
router.put('/:id', authenticate, authorize('admin', 'manager'), productValidation.update, updateProduct);
router.delete('/:id', authenticate, authorize('admin', 'manager'), deleteProduct);
router.delete('/:id/permanent', authenticate, authorize('admin'), permanentDeleteProduct);

module.exports = router;

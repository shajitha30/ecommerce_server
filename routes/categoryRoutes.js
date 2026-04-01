const express = require('express');
const router = express.Router();
const {
  getCategories,
  getCategoryTree,
  getCategoryById,
  getCategoryBySlug,
  createCategory,
  updateCategory,
  deleteCategory,
  toggleCategoryStatus,
  reorderCategories,
} = require('../controllers/categoryController');
const { authenticate, authorize } = require('../middleware/auth');
const { categoryValidation } = require('../middleware/validator');

/**
 * Category Routes
 * Base path: /api/categories
 */

// Public routes
router.get('/tree', getCategoryTree);
router.get('/slug/:slug', getCategoryBySlug);
router.get('/:id', getCategoryById);
router.get('/', getCategories);

// Admin only routes
router.post('/', authenticate, authorize('admin', 'manager'), categoryValidation.create, createCategory);
router.put('/reorder', authenticate, authorize('admin'), reorderCategories);
router.put('/:id', authenticate, authorize('admin', 'manager'), categoryValidation.update, updateCategory);
router.patch('/:id/toggle', authenticate, authorize('admin'), toggleCategoryStatus);
router.delete('/:id', authenticate, authorize('admin'), deleteCategory);

module.exports = router;

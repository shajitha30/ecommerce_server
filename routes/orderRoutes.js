const express = require('express');
const router = express.Router();
const {
  createOrder,
  getUserOrders,
  getOrderById,
  cancelOrder,
  getAllOrders,
  getOrderByIdAdmin,
  updateOrderStatus,
  updatePaymentStatus,
  addTrackingUpdate,
  getOrderStats,
} = require('../controllers/orderController');
const { authenticate, authorize } = require('../middleware/auth');
const { orderValidation, paginationValidation } = require('../middleware/validator');

/**
 * Order Routes
 * Base path: /api/orders
 */

// Protected routes (authenticated users)
router.post('/', authenticate, orderValidation.create, createOrder);
router.get('/', authenticate, paginationValidation, getUserOrders);
router.get('/:id', authenticate, getOrderById);
router.put('/:id/cancel', authenticate, cancelOrder);

// Admin only routes
router.get('/admin/all', authenticate, authorize('admin', 'manager'), paginationValidation, getAllOrders);
router.get('/admin/stats', authenticate, authorize('admin'), getOrderStats);
router.get('/admin/:id', authenticate, authorize('admin', 'manager'), getOrderByIdAdmin);
router.put('/admin/:id/status', authenticate, authorize('admin', 'manager'), orderValidation.updateStatus, updateOrderStatus);
router.put('/admin/:id/payment', authenticate, authorize('admin'), updatePaymentStatus);
router.post('/admin/:id/tracking', authenticate, authorize('admin', 'manager'), addTrackingUpdate);

module.exports = router;

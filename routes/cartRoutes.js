const express = require('express');
const router = express.Router();
const {
  getCart,
  addItem,
  updateItemQuantity,
  removeItem,
  clearCart,
  applyCoupon,
  removeCoupon,
  mergeCart,
} = require('../controllers/cartController');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { cartValidation } = require('../middleware/validator');

/**
 * Cart Routes
 * Base path: /api/cart
 */

// Public routes (with optional auth for guest carts)
router.get('/', optionalAuth, getCart);
router.post('/items', optionalAuth, cartValidation.addItem, addItem);
router.put('/items', optionalAuth, cartValidation.updateItem, updateItemQuantity);
router.delete('/items', optionalAuth, cartValidation.removeItem, removeItem);
router.delete('/', optionalAuth, clearCart);
router.post('/coupon', optionalAuth, applyCoupon);
router.delete('/coupon', optionalAuth, removeCoupon);

// Protected routes (authenticated users)
router.post('/merge', authenticate, mergeCart);

module.exports = router;

const express = require('express');
const router = express.Router();
const {
  updateProfile,
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
  getWishlist,
  addToWishlist,
  removeFromWishlist,
  clearWishlist,
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
} = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const { userValidation, paginationValidation } = require('../middleware/validator');

/**
 * User Routes
 * Base path: /api/users
 */

// Profile routes (authenticated users)
router.get('/profile', authenticate, (req, res) => {
  // Reuse getMe from auth controller
  const { getMe } = require('../controllers/authController');
  getMe(req, res);
});
router.put('/profile', authenticate, userValidation.updateProfile, updateProfile);

// Address routes
router.get('/addresses', authenticate, getAddresses);
router.post('/addresses', authenticate, userValidation.addAddress, addAddress);
router.put('/addresses/:addressId', authenticate, userValidation.updateAddress, updateAddress);
router.delete('/addresses/:addressId', authenticate, deleteAddress);
router.put('/addresses/:addressId/default', authenticate, setDefaultAddress);

// Wishlist routes
router.get('/wishlist', authenticate, getWishlist);
router.post('/wishlist', authenticate, addToWishlist);
router.delete('/wishlist/:productId', authenticate, removeFromWishlist);
router.delete('/wishlist', authenticate, clearWishlist);

// Admin only routes
router.get('/', authenticate, authorize('admin', 'manager'), paginationValidation, getAllUsers);
router.get('/:id', authenticate, authorize('admin', 'manager'), getUserById);
router.put('/:id', authenticate, authorize('admin'), updateUser);
router.delete('/:id', authenticate, authorize('admin'), deleteUser);

module.exports = router;

const express = require('express');
const router = express.Router();
const {
  register,
  login,
  getMe,
  refreshToken,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
} = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { authValidation } = require('../middleware/validator');

/**
 * Auth Routes
 * Base path: /api/auth
 */

// Public routes
router.post('/register', authValidation.register, register);
router.post('/login', authValidation.login, login);
router.post('/refresh', refreshToken);
router.post('/forgot-password', authValidation.forgotPassword, forgotPassword);
router.post('/reset-password/:token', authValidation.resetPassword, resetPassword);

// Protected routes
router.get('/me', authenticate, getMe);
router.post('/logout', authenticate, logout);
router.post('/change-password', authenticate, changePassword);

module.exports = router;

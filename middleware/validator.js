const { body, param, query, validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Validation Middleware
 * Input validation rules for all API endpoints
 */

// Handle validation errors
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map((err) => ({
      field: err.path,
      message: err.msg,
    }));
    throw ApiError.validation('Validation failed', errorMessages);
  }
  next();
};

// Auth Validations
const authValidation = {
  register: [
    body('fullName')
      .trim()
      .notEmpty()
      .withMessage('Full name is required')
      .isLength({ min: 2, max: 100 })
      .withMessage('Name must be between 2 and 100 characters'),
    body('email')
      .trim()
      .notEmpty()
      .withMessage('Email is required')
      .isEmail()
      .withMessage('Please enter a valid email address')
      .normalizeEmail(),
    body('phone')
      .trim()
      .notEmpty()
      .withMessage('Phone number is required')
      .matches(/^\+?[\d\s\-]{7,15}$/)
      .withMessage('Please enter a valid phone number'),
    body('password')
      .notEmpty()
      .withMessage('Password is required')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters')
      .matches(/(?=.*[A-Z])/)
      .withMessage('Password must contain at least one uppercase letter')
      .matches(/(?=.*\d)/)
      .withMessage('Password must contain at least one number'),
    body('confirmPassword')
      .notEmpty()
      .withMessage('Confirm password is required')
      .custom((value, { req }) => {
        if (value !== req.body.password) {
          throw new Error('Passwords do not match');
        }
        return true;
      }),
    handleValidationErrors,
  ],

  login: [
    body('email')
      .trim()
      .notEmpty()
      .withMessage('Email is required')
      .isEmail()
      .withMessage('Please enter a valid email address')
      .normalizeEmail(),
    body('password')
      .notEmpty()
      .withMessage('Password is required'),
    handleValidationErrors,
  ],

  forgotPassword: [
    body('email')
      .trim()
      .notEmpty()
      .withMessage('Email is required')
      .isEmail()
      .withMessage('Please enter a valid email address')
      .normalizeEmail(),
    handleValidationErrors,
  ],

  resetPassword: [
    body('password')
      .notEmpty()
      .withMessage('Password is required')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters'),
    body('confirmPassword')
      .notEmpty()
      .withMessage('Confirm password is required')
      .custom((value, { req }) => {
        if (value !== req.body.password) {
          throw new Error('Passwords do not match');
        }
        return true;
      }),
    handleValidationErrors,
  ],
};

// User Validations
const userValidation = {
  updateProfile: [
    body('fullName')
      .optional()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Name must be between 2 and 100 characters'),
    body('phone')
      .optional()
      .trim()
      .matches(/^\+?[\d\s\-]{7,15}$/)
      .withMessage('Please enter a valid phone number'),
    handleValidationErrors,
  ],

  addAddress: [
    body('street')
      .trim()
      .notEmpty()
      .withMessage('Street address is required'),
    body('city')
      .trim()
      .notEmpty()
      .withMessage('City is required'),
    body('state')
      .trim()
      .notEmpty()
      .withMessage('State is required'),
    body('zipCode')
      .trim()
      .notEmpty()
      .withMessage('ZIP code is required'),
    body('country')
      .optional()
      .trim(),
    body('isDefault')
      .optional()
      .isBoolean()
      .withMessage('isDefault must be a boolean'),
    body('label')
      .optional()
      .isIn(['home', 'work', 'other'])
      .withMessage('Label must be home, work, or other'),
    handleValidationErrors,
  ],

  updateAddress: [
    param('addressId')
      .isMongoId()
      .withMessage('Invalid address ID'),
    body('street')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('Street address cannot be empty'),
    body('city')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('City cannot be empty'),
    body('state')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('State cannot be empty'),
    body('zipCode')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('ZIP code cannot be empty'),
    handleValidationErrors,
  ],
};

// Product Validations
const productValidation = {
  create: [
    body('name')
      .trim()
      .notEmpty()
      .withMessage('Product name is required')
      .isLength({ max: 200 })
      .withMessage('Name cannot exceed 200 characters'),
    body('description')
      .trim()
      .notEmpty()
      .withMessage('Description is required'),
    body('sku')
      .trim()
      .notEmpty()
      .withMessage('SKU is required')
      .toUpperCase(),
    body('category')
      .notEmpty()
      .withMessage('Category is required')
      .isMongoId()
      .withMessage('Invalid category ID'),
    body('price')
      .notEmpty()
      .withMessage('Price is required')
      .isFloat({ min: 0 })
      .withMessage('Price must be a positive number'),
    body('quantity')
      .optional()
      .isInt({ min: 0 })
      .withMessage('Quantity must be a non-negative integer'),
    handleValidationErrors,
  ],

  update: [
    param('id')
      .isMongoId()
      .withMessage('Invalid product ID'),
    body('name')
      .optional()
      .trim()
      .isLength({ max: 200 })
      .withMessage('Name cannot exceed 200 characters'),
    body('price')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Price must be a positive number'),
    body('quantity')
      .optional()
      .isInt({ min: 0 })
      .withMessage('Quantity must be a non-negative integer'),
    handleValidationErrors,
  ],

  getById: [
    param('id')
      .isMongoId()
      .withMessage('Invalid product ID'),
    handleValidationErrors,
  ],
};

// Category Validations
const categoryValidation = {
  create: [
    body('name')
      .trim()
      .notEmpty()
      .withMessage('Category name is required')
      .isLength({ max: 100 })
      .withMessage('Name cannot exceed 100 characters'),
    body('parent')
      .optional()
      .isMongoId()
      .withMessage('Invalid parent category ID'),
    handleValidationErrors,
  ],

  update: [
    param('id')
      .isMongoId()
      .withMessage('Invalid category ID'),
    body('name')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('Name cannot be empty'),
    handleValidationErrors,
  ],
};

// Cart Validations
const cartValidation = {
  addItem: [
    body('productId')
      .notEmpty()
      .withMessage('Product ID is required')
      .isMongoId()
      .withMessage('Invalid product ID'),
    body('quantity')
      .optional()
      .isInt({ min: 1 })
      .withMessage('Quantity must be at least 1'),
    handleValidationErrors,
  ],

  updateItem: [
    body('productId')
      .notEmpty()
      .withMessage('Product ID is required')
      .isMongoId()
      .withMessage('Invalid product ID'),
    body('quantity')
      .notEmpty()
      .withMessage('Quantity is required')
      .isInt({ min: 0 })
      .withMessage('Quantity must be a non-negative integer'),
    handleValidationErrors,
  ],

  removeItem: [
    body('productId')
      .notEmpty()
      .withMessage('Product ID is required')
      .isMongoId()
      .withMessage('Invalid product ID'),
    handleValidationErrors,
  ],
};

// Order Validations
const orderValidation = {
  create: [
    body('shippingAddress')
      .notEmpty()
      .withMessage('Shipping address is required'),
    body('shippingAddress.fullName')
      .notEmpty()
      .withMessage('Full name is required'),
    body('shippingAddress.phone')
      .notEmpty()
      .withMessage('Phone is required'),
    body('shippingAddress.street')
      .notEmpty()
      .withMessage('Street address is required'),
    body('shippingAddress.city')
      .notEmpty()
      .withMessage('City is required'),
    body('shippingAddress.state')
      .notEmpty()
      .withMessage('State is required'),
    body('shippingAddress.zipCode')
      .notEmpty()
      .withMessage('ZIP code is required'),
    body('paymentMethod')
      .notEmpty()
      .withMessage('Payment method is required')
      .isIn(['card', 'upi', 'cod', 'wallet', 'netbanking'])
      .withMessage('Invalid payment method'),
    handleValidationErrors,
  ],

  updateStatus: [
    param('id')
      .isMongoId()
      .withMessage('Invalid order ID'),
    body('status')
      .notEmpty()
      .withMessage('Status is required')
      .isIn(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'])
      .withMessage('Invalid status'),
    handleValidationErrors,
  ],
};

// Pagination Validation
const paginationValidation = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
    .toInt(),
  query('sort')
    .optional()
    .trim(),
  handleValidationErrors,
];

module.exports = {
  authValidation,
  userValidation,
  productValidation,
  categoryValidation,
  cartValidation,
  orderValidation,
  paginationValidation,
  handleValidationErrors,
};

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const connectDB = require('./db/connection');
const { errorHandler, notFound } = require('./middleware/errorHandler');

// Import routes
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const productRoutes = require('./routes/productRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const cartRoutes = require('./routes/cartRoutes');
const orderRoutes = require('./routes/orderRoutes');

/**
 * Express Application
 * Enterprise-level E-commerce Backend API
 */

const app = express();

// Connect to database
connectDB();

// Security middleware
app.use(helmet());

// CORS configuration
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Session-Id'],
  })
);

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Stricter rate limiting for auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later.',
  },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging middleware
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to E-commerce API',
    version: '1.0.0',
    documentation: '/api/docs',
    health: '/health',
  });
});

// API documentation endpoint
app.get('/api/docs', (req, res) => {
  res.json({
    success: true,
    message: 'API Documentation',
    endpoints: {
      auth: {
        base: '/api/auth',
        routes: [
          { method: 'POST', path: '/register', description: 'Register new user' },
          { method: 'POST', path: '/login', description: 'Login user' },
          { method: 'GET', path: '/me', description: 'Get current user' },
          { method: 'POST', path: '/refresh', description: 'Refresh token' },
          { method: 'POST', path: '/logout', description: 'Logout user' },
          { method: 'POST', path: '/forgot-password', description: 'Forgot password' },
          { method: 'POST', path: '/reset-password/:token', description: 'Reset password' },
          { method: 'POST', path: '/change-password', description: 'Change password' },
        ],
      },
      users: {
        base: '/api/users',
        routes: [
          { method: 'GET', path: '/', description: 'Get all users (Admin)' },
          { method: 'GET', path: '/profile', description: 'Get user profile' },
          { method: 'PUT', path: '/profile', description: 'Update profile' },
          { method: 'GET', path: '/addresses', description: 'Get addresses' },
          { method: 'POST', path: '/addresses', description: 'Add address' },
          { method: 'GET', path: '/wishlist', description: 'Get wishlist' },
          { method: 'POST', path: '/wishlist', description: 'Add to wishlist' },
        ],
      },
      products: {
        base: '/api/products',
        routes: [
          { method: 'GET', path: '/', description: 'Get all products' },
          { method: 'GET', path: '/:id', description: 'Get product by ID' },
          { method: 'GET', path: '/slug/:slug', description: 'Get product by slug' },
          { method: 'POST', path: '/', description: 'Create product (Admin)' },
          { method: 'PUT', path: '/:id', description: 'Update product (Admin)' },
          { method: 'DELETE', path: '/:id', description: 'Delete product (Admin)' },
        ],
      },
      categories: {
        base: '/api/categories',
        routes: [
          { method: 'GET', path: '/', description: 'Get all categories' },
          { method: 'GET', path: '/tree', description: 'Get category tree' },
          { method: 'POST', path: '/', description: 'Create category (Admin)' },
        ],
      },
      cart: {
        base: '/api/cart',
        routes: [
          { method: 'GET', path: '/', description: 'Get cart' },
          { method: 'POST', path: '/items', description: 'Add item to cart' },
          { method: 'PUT', path: '/items', description: 'Update item quantity' },
          { method: 'DELETE', path: '/items', description: 'Remove item from cart' },
          { method: 'POST', path: '/coupon', description: 'Apply coupon' },
        ],
      },
      orders: {
        base: '/api/orders',
        routes: [
          { method: 'GET', path: '/', description: 'Get user orders' },
          { method: 'POST', path: '/', description: 'Create order' },
          { method: 'GET', path: '/:id', description: 'Get order details' },
          { method: 'PUT', path: '/:id/cancel', description: 'Cancel order' },
        ],
      },
    },
  });
});

// Error handling middleware
app.use(notFound);
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║                                                            ║
║     🚀 E-Commerce API Server Running on Port ${PORT}        ║
║                                                            ║
║     Environment: ${process.env.NODE_ENV || 'development'}                                ║
║     Database: MongoDB                                      ║
║                                                            ║
╚════════════════════════════════════════════════════════════╝
  `);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err.message);
  console.error(err.stack);
  // Close server & exit process
  server.close(() => process.exit(1));
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err.message);
  console.error(err.stack);
  process.exit(1);
});

module.exports = app;

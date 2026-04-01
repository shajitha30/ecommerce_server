const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const User = require('../models/User');
const ApiResponse = require('../utils/ApiResponse');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Order Controller
 * Handles order creation, management, and tracking
 */

/**
 * @desc    Create new order
 * @route   POST /api/orders
 * @access  Private
 */
const createOrder = asyncHandler(async (req, res) => {
  const {
    shippingAddress,
    billingAddress,
    paymentMethod,
    notes,
  } = req.body;

  const userId = req.user._id;

  // Get user's cart
  const cart = await Cart.findOne({ user: userId }).populate({
    path: 'items.product',
    select: 'name price quantity sku images',
  });

  if (!cart || cart.items.length === 0) {
    throw ApiError.badRequest('Cart is empty');
  }

  // Validate stock and prepare order items
  const orderItems = [];
  for (const cartItem of cart.items) {
    const product = cartItem.product;

    if (!product) {
      throw ApiError.notFound('Product in cart no longer exists');
    }

    if (product.quantity < cartItem.quantity) {
      throw ApiError.badRequest(
        `Insufficient stock for ${product.name}. Available: ${product.quantity}`
      );
    }

    const price = cartItem.variant ? cartItem.variant.price : product.price;

    orderItems.push({
      product: product._id,
      name: product.name,
      sku: cartItem.variant ? cartItem.variant.sku : product.sku,
      image: product.images && product.images.length > 0 ? product.images[0].url : null,
      price,
      quantity: cartItem.quantity,
      variant: cartItem.variant,
      total: price * cartItem.quantity,
    });

    // Reduce product stock
    product.quantity -= cartItem.quantity;
    product.salesCount += cartItem.quantity;
    await product.save({ validateBeforeSave: false });
  }

  // Calculate pricing
  const subtotal = orderItems.reduce((sum, item) => sum + item.total, 0);
  const discount = cart.discountAmount || 0;
  const shippingCost = subtotal > 500 ? 0 : 50; // Free shipping over 500
  const tax = Math.round(subtotal * 0.18); // 18% GST
  const total = subtotal - discount + shippingCost + tax;

  // Create order
  const order = await Order.create({
    user: userId,
    items: orderItems,
    shippingAddress: {
      fullName: shippingAddress.fullName,
      phone: shippingAddress.phone,
      street: shippingAddress.street,
      city: shippingAddress.city,
      state: shippingAddress.state,
      zipCode: shippingAddress.zipCode,
      country: shippingAddress.country || 'India',
    },
    billingAddress: billingAddress
      ? {
          fullName: billingAddress.fullName,
          phone: billingAddress.phone,
          street: billingAddress.street,
          city: billingAddress.city,
          state: billingAddress.state,
          zipCode: billingAddress.zipCode,
          country: billingAddress.country || 'India',
        }
      : {
          fullName: shippingAddress.fullName,
          phone: shippingAddress.phone,
          street: shippingAddress.street,
          city: shippingAddress.city,
          state: shippingAddress.state,
          zipCode: shippingAddress.zipCode,
          country: shippingAddress.country || 'India',
        },
    pricing: {
      subtotal,
      discount,
      couponCode: cart.coupon?.code,
      shippingCost,
      tax,
      total,
    },
    payment: {
      method: paymentMethod,
      status: paymentMethod === 'cod' ? 'pending' : 'pending',
    },
    shipping: {
      status: 'pending',
      shippingCost,
    },
    notes: {
      customer: notes,
    },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  // Clear cart after order creation
  await cart.clear();

  ApiResponse.created(
    res,
    {
      order: {
        id: order._id,
        orderNumber: order.orderNumber,
        items: order.items,
        pricing: order.pricing,
        shippingAddress: order.shippingAddress,
        payment: order.payment,
        status: order.status,
        createdAt: order.createdAt,
      },
    },
    'Order created successfully'
  );
});

/**
 * @desc    Get user orders
 * @route   GET /api/orders
 * @access  Private
 */
const getUserOrders = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;
  const status = req.query.status;

  const filter = { user: req.user._id };
  if (status) {
    filter.status = status;
  }

  const orders = await Order.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Order.countDocuments(filter);

  ApiResponse.paginated(
    res,
    {
      orders: orders.map((order) => ({
        id: order._id,
        orderNumber: order.orderNumber,
        items: order.items,
        pricing: order.pricing,
        status: order.status,
        payment: order.payment,
        shipping: order.shipping,
        createdAt: order.createdAt,
      })),
    },
    {
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      totalItems: total,
    },
    'Orders retrieved successfully'
  );
});

/**
 * @desc    Get order by ID
 * @route   GET /api/orders/:id
 * @access  Private
 */
const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findOne({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!order) {
    throw ApiError.notFound('Order not found');
  }

  ApiResponse.success(
    res,
    {
      order: {
        id: order._id,
        orderNumber: order.orderNumber,
        items: order.items,
        shippingAddress: order.shippingAddress,
        billingAddress: order.billingAddress,
        pricing: order.pricing,
        payment: order.payment,
        shipping: order.shipping,
        status: order.status,
        notes: order.notes,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      },
    },
    'Order retrieved successfully'
  );
});

/**
 * @desc    Cancel order
 * @route   PUT /api/orders/:id/cancel
 * @access  Private
 */
const cancelOrder = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const order = await Order.findOne({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!order) {
    throw ApiError.notFound('Order not found');
  }

  // Check if order can be cancelled
  if (!['pending', 'confirmed'].includes(order.status)) {
    throw ApiError.badRequest(
      'Order cannot be cancelled at this stage'
    );
  }

  // Restore product stock
  for (const item of order.items) {
    const product = await Product.findById(item.product);
    if (product) {
      product.quantity += item.quantity;
      product.salesCount -= item.quantity;
      await product.save({ validateBeforeSave: false });
    }
  }

  // Update order status
  order.status = 'cancelled';
  order.cancelledAt = new Date();
  order.cancelReason = reason || 'Cancelled by customer';
  await order.save();

  ApiResponse.success(
    res,
    {
      order: {
        id: order._id,
        orderNumber: order.orderNumber,
        status: order.status,
        cancelledAt: order.cancelledAt,
      },
    },
    'Order cancelled successfully'
  );
});

// Admin Controllers

/**
 * @desc    Get all orders (Admin only)
 * @route   GET /api/orders/admin/all
 * @access  Private/Admin
 */
const getAllOrders = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.paymentStatus) filter['payment.status'] = req.query.paymentStatus;
  if (req.query.startDate && req.query.endDate) {
    filter.createdAt = {
      $gte: new Date(req.query.startDate),
      $lte: new Date(req.query.endDate),
    };
  }

  const orders = await Order.find(filter)
    .populate('user', 'fullName email phone')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await Order.countDocuments(filter);

  ApiResponse.paginated(
    res,
    { orders },
    {
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      totalItems: total,
    },
    'Orders retrieved successfully'
  );
});

/**
 * @desc    Get order by ID (Admin only)
 * @route   GET /api/orders/admin/:id
 * @access  Private/Admin
 */
const getOrderByIdAdmin = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate('user', 'fullName email phone');

  if (!order) {
    throw ApiError.notFound('Order not found');
  }

  ApiResponse.success(res, { order }, 'Order retrieved successfully');
});

/**
 * @desc    Update order status (Admin only)
 * @route   PUT /api/orders/admin/:id/status
 * @access  Private/Admin
 */
const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const order = await Order.findById(req.params.id);

  if (!order) {
    throw ApiError.notFound('Order not found');
  }

  await order.updateStatus(status);

  ApiResponse.success(
    res,
    {
      order: {
        id: order._id,
        orderNumber: order.orderNumber,
        status: order.status,
      },
    },
    'Order status updated successfully'
  );
});

/**
 * @desc    Update payment status (Admin only)
 * @route   PUT /api/orders/admin/:id/payment
 * @access  Private/Admin
 */
const updatePaymentStatus = asyncHandler(async (req, res) => {
  const { status, transactionId } = req.body;
  const order = await Order.findById(req.params.id);

  if (!order) {
    throw ApiError.notFound('Order not found');
  }

  order.payment.status = status;
  if (transactionId) order.payment.transactionId = transactionId;
  if (status === 'completed') order.payment.paidAt = new Date();

  await order.save();

  ApiResponse.success(
    res,
    {
      order: {
        id: order._id,
        orderNumber: order.orderNumber,
        payment: order.payment,
      },
    },
    'Payment status updated successfully'
  );
});

/**
 * @desc    Add tracking update (Admin only)
 * @route   POST /api/orders/admin/:id/tracking
 * @access  Private/Admin
 */
const addTrackingUpdate = asyncHandler(async (req, res) => {
  const { status, location, description, carrier, trackingNumber } = req.body;
  const order = await Order.findById(req.params.id);

  if (!order) {
    throw ApiError.notFound('Order not found');
  }

  if (carrier) order.shipping.carrier = carrier;
  if (trackingNumber) order.shipping.trackingNumber = trackingNumber;

  await order.addTrackingUpdate(status, location, description);

  ApiResponse.success(
    res,
    {
      order: {
        id: order._id,
        orderNumber: order.orderNumber,
        shipping: order.shipping,
      },
    },
    'Tracking update added successfully'
  );
});

/**
 * @desc    Get order statistics (Admin only)
 * @route   GET /api/orders/admin/stats
 * @access  Private/Admin
 */
const getOrderStats = asyncHandler(async (req, res) => {
  const stats = await Order.aggregate([
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        totalRevenue: { $sum: '$pricing.total' },
        avgOrderValue: { $avg: '$pricing.total' },
        pendingOrders: {
          $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] },
        },
        deliveredOrders: {
          $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] },
        },
        cancelledOrders: {
          $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
        },
      },
    },
  ]);

  const dailyStats = await Order.aggregate([
    {
      $match: {
        createdAt: {
          $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        orders: { $sum: 1 },
        revenue: { $sum: '$pricing.total' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  ApiResponse.success(
    res,
    {
      overview: stats[0] || {},
      dailyStats,
    },
    'Order statistics retrieved successfully'
  );
});

module.exports = {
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
};
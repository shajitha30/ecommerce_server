const Cart = require('../models/Cart');
const Product = require('../models/Product');
const ApiResponse = require('../utils/ApiResponse');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { v4: uuidv4 } = require('uuid');

/**
 * Cart Controller
 * Handles shopping cart operations for both authenticated and guest users
 */

/**
 * Get or create cart for user/guest
 */
const getOrCreateCart = async (userId, sessionId) => {
  let cart;

  if (userId) {
    // Find cart by user
    cart = await Cart.findOne({ user: userId });
    
    // If no cart exists, create one
    if (!cart) {
      cart = await Cart.create({ user: userId });
    }
  } else if (sessionId) {
    // Find cart by session
    cart = await Cart.findOne({ sessionId });
    
    // If no cart exists, create one with new session
    if (!cart) {
      const newSessionId = uuidv4();
      cart = await Cart.create({ sessionId: newSessionId });
    }
  } else {
    // Create new guest cart
    const newSessionId = uuidv4();
    cart = await Cart.create({ sessionId: newSessionId });
  }

  return cart;
};

/**
 * @desc    Get cart
 * @route   GET /api/cart
 * @access  Public (with optional auth)
 */
const getCart = asyncHandler(async (req, res) => {
  const sessionId = req.headers['x-session-id'] || null;
  const userId = req.user?._id || null;

  const cart = await getOrCreateCart(userId, sessionId);

  // Populate cart items with product details
  await cart.populate({
    path: 'items.product',
    select: 'name slug price images quantity sku',
  });

  // Filter out items where product is null (deleted products)
  cart.items = cart.items.filter((item) => item.product !== null);

  ApiResponse.success(
    res,
    {
      cart: {
        id: cart._id,
        sessionId: cart.sessionId,
        items: cart.items.map((item) => ({
          product: item.product,
          quantity: item.quantity,
          variant: item.variant,
          addedAt: item.addedAt,
        })),
        coupon: cart.coupon,
        currency: cart.currency,
        subtotal: cart.subtotal,
        discountAmount: cart.discountAmount,
        total: cart.total,
        totalItems: cart.totalItems,
      },
    },
    'Cart retrieved successfully'
  );
});

/**
 * @desc    Add item to cart
 * @route   POST /api/cart/items
 * @access  Public (with optional auth)
 */
const addItem = asyncHandler(async (req, res) => {
  const { productId, quantity = 1, variant } = req.body;
  const sessionId = req.headers['x-session-id'] || null;
  const userId = req.user?._id || null;

  // Validate product
  const product = await Product.findById(productId);
  if (!product || !product.isActive) {
    throw ApiError.notFound('Product not found');
  }

  // Check stock
  if (product.quantity < quantity) {
    throw ApiError.badRequest('Insufficient stock');
  }

  // Get or create cart
  const cart = await getOrCreateCart(userId, sessionId);

  // If user is logged in but cart has sessionId, update it
  if (userId && cart.sessionId && !cart.user) {
    cart.user = userId;
    cart.sessionId = null;
  }

  // Prepare variant data if provided
  const variantData = variant
    ? {
        name: variant.name,
        sku: variant.sku,
        price: variant.price || product.price,
      }
    : null;

  // Add item to cart
  await cart.addItem(productId, quantity, variantData);

  // Populate and return updated cart
  await cart.populate({
    path: 'items.product',
    select: 'name slug price images quantity sku',
  });

  ApiResponse.success(
    res,
    {
      cart: {
        id: cart._id,
        items: cart.items,
        subtotal: cart.subtotal,
        discountAmount: cart.discountAmount,
        total: cart.total,
        totalItems: cart.totalItems,
      },
    },
    'Item added to cart'
  );
});

/**
 * @desc    Update item quantity
 * @route   PUT /api/cart/items
 * @access  Public (with optional auth)
 */
const updateItemQuantity = asyncHandler(async (req, res) => {
  const { productId, quantity, variantSku } = req.body;
  const sessionId = req.headers['x-session-id'] || null;
  const userId = req.user?._id || null;

  if (quantity < 0) {
    throw ApiError.badRequest('Quantity cannot be negative');
  }

  const cart = await getOrCreateCart(userId, sessionId);

  // If removing item (quantity = 0)
  if (quantity === 0) {
    await cart.removeItem(productId, variantSku);
  } else {
    // Check stock
    const product = await Product.findById(productId);
    if (!product || !product.isActive) {
      throw ApiError.notFound('Product not found');
    }

    if (product.quantity < quantity) {
      throw ApiError.badRequest('Insufficient stock');
    }

    await cart.updateItemQuantity(productId, quantity, variantSku);
  }

  await cart.populate({
    path: 'items.product',
    select: 'name slug price images quantity sku',
  });

  ApiResponse.success(
    res,
    {
      cart: {
        id: cart._id,
        items: cart.items,
        subtotal: cart.subtotal,
        discountAmount: cart.discountAmount,
        total: cart.total,
        totalItems: cart.totalItems,
      },
    },
    'Cart updated successfully'
  );
});

/**
 * @desc    Remove item from cart
 * @route   DELETE /api/cart/items
 * @access  Public (with optional auth)
 */
const removeItem = asyncHandler(async (req, res) => {
  const { productId, variantSku } = req.body;
  const sessionId = req.headers['x-session-id'] || null;
  const userId = req.user?._id || null;

  const cart = await getOrCreateCart(userId, sessionId);
  await cart.removeItem(productId, variantSku);

  await cart.populate({
    path: 'items.product',
    select: 'name slug price images quantity sku',
  });

  ApiResponse.success(
    res,
    {
      cart: {
        id: cart._id,
        items: cart.items,
        subtotal: cart.subtotal,
        discountAmount: cart.discountAmount,
        total: cart.total,
        totalItems: cart.totalItems,
      },
    },
    'Item removed from cart'
  );
});

/**
 * @desc    Clear cart
 * @route   DELETE /api/cart
 * @access  Public (with optional auth)
 */
const clearCart = asyncHandler(async (req, res) => {
  const sessionId = req.headers['x-session-id'] || null;
  const userId = req.user?._id || null;

  const cart = await getOrCreateCart(userId, sessionId);
  await cart.clear();

  ApiResponse.success(
    res,
    {
      cart: {
        id: cart._id,
        items: [],
        subtotal: 0,
        discountAmount: 0,
        total: 0,
        totalItems: 0,
      },
    },
    'Cart cleared successfully'
  );
});

/**
 * @desc    Apply coupon
 * @route   POST /api/cart/coupon
 * @access  Public (with optional auth)
 */
const applyCoupon = asyncHandler(async (req, res) => {
  const { code } = req.body;
  const sessionId = req.headers['x-session-id'] || null;
  const userId = req.user?._id || null;

  // In a real implementation, validate coupon against database
  // This is a simplified example
  const validCoupons = {
    'WELCOME10': { discount: 10, type: 'percentage' },
    'SAVE20': { discount: 20, type: 'percentage' },
    'FLAT500': { discount: 500, type: 'fixed' },
  };

  const coupon = validCoupons[code.toUpperCase()];
  if (!coupon) {
    throw ApiError.badRequest('Invalid coupon code');
  }

  const cart = await getOrCreateCart(userId, sessionId);
  await cart.applyCoupon(code.toUpperCase(), coupon.discount, coupon.type);

  ApiResponse.success(
    res,
    {
      cart: {
        id: cart._id,
        coupon: cart.coupon,
        subtotal: cart.subtotal,
        discountAmount: cart.discountAmount,
        total: cart.total,
      },
    },
    'Coupon applied successfully'
  );
});

/**
 * @desc    Remove coupon
 * @route   DELETE /api/cart/coupon
 * @access  Public (with optional auth)
 */
const removeCoupon = asyncHandler(async (req, res) => {
  const sessionId = req.headers['x-session-id'] || null;
  const userId = req.user?._id || null;

  const cart = await getOrCreateCart(userId, sessionId);
  await cart.removeCoupon();

  ApiResponse.success(
    res,
    {
      cart: {
        id: cart._id,
        coupon: cart.coupon,
        subtotal: cart.subtotal,
        discountAmount: cart.discountAmount,
        total: cart.total,
      },
    },
    'Coupon removed successfully'
  );
});

/**
 * @desc    Merge guest cart with user cart (after login)
 * @route   POST /api/cart/merge
 * @access  Private
 */
const mergeCart = asyncHandler(async (req, res) => {
  const { sessionId } = req.body;
  const userId = req.user._id;

  if (!sessionId) {
    throw ApiError.badRequest('Session ID is required');
  }

  // Find guest cart
  const guestCart = await Cart.findOne({ sessionId });
  if (!guestCart || guestCart.items.length === 0) {
    // No guest cart to merge, just return user cart
    const userCart = await getOrCreateCart(userId, null);
    await userCart.populate({
      path: 'items.product',
      select: 'name slug price images quantity sku',
    });

    return ApiResponse.success(
      res,
      { cart: userCart },
      'No guest cart to merge'
    );
  }

  // Find or create user cart
  let userCart = await Cart.findOne({ user: userId });
  if (!userCart) {
    userCart = new Cart({
      user: userId,
      items: [],
    });
  }

  // Merge items from guest cart
  for (const guestItem of guestCart.items) {
    const existingItemIndex = userCart.items.findIndex(
      (item) =>
        item.product.toString() === guestItem.product.toString() &&
        ((!guestItem.variant && !item.variant) ||
          (guestItem.variant &&
            item.variant &&
            guestItem.variant.sku === item.variant.sku))
    );

    if (existingItemIndex > -1) {
      // Update quantity if item exists
      userCart.items[existingItemIndex].quantity += guestItem.quantity;
    } else {
      // Add new item
      userCart.items.push(guestItem);
    }
  }

  // Apply coupon if user cart doesn't have one
  if (!userCart.coupon.code && guestCart.coupon.code) {
    userCart.coupon = guestCart.coupon;
  }

  await userCart.save();

  // Delete guest cart
  await Cart.findByIdAndDelete(guestCart._id);

  await userCart.populate({
    path: 'items.product',
    select: 'name slug price images quantity sku',
  });

  ApiResponse.success(
    res,
    {
      cart: {
        id: userCart._id,
        items: userCart.items,
        subtotal: userCart.subtotal,
        discountAmount: userCart.discountAmount,
        total: userCart.total,
        totalItems: userCart.totalItems,
      },
    },
    'Cart merged successfully'
  );
});

module.exports = {
  getCart,
  addItem,
  updateItemQuantity,
  removeItem,
  clearCart,
  applyCoupon,
  removeCoupon,
  mergeCart,
};

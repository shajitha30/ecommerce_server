const mongoose = require('mongoose');

/**
 * Cart Schema
 * Shopping cart model for user and guest sessions
 */

const cartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
      default: 1,
    },
    variant: {
      name: String,
      sku: String,
      price: Number,
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null, // Null for guest carts
      index: true,
    },
    sessionId: {
      type: String,
      default: null, // For guest users
      index: true,
    },
    items: [cartItemSchema],
    coupon: {
      code: {
        type: String,
        default: null,
      },
      discount: {
        type: Number,
        default: 0,
      },
      discountType: {
        type: String,
        enum: ['percentage', 'fixed'],
        default: 'percentage',
      },
    },
    currency: {
      type: String,
      default: 'INR',
    },
    lastActivity: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Compound index for user/session lookup
cartSchema.index({ user: 1, sessionId: 1 });

// Virtual for subtotal
cartSchema.virtual('subtotal').get(function () {
  return this.items.reduce((total, item) => {
    const price = item.variant ? item.variant.price : item.product.price;
    return total + price * item.quantity;
  }, 0);
});

// Virtual for total items count
cartSchema.virtual('totalItems').get(function () {
  return this.items.reduce((count, item) => count + item.quantity, 0);
});

// Virtual for total discount
cartSchema.virtual('discountAmount').get(function () {
  const subtotal = this.subtotal;
  if (this.coupon && this.coupon.code) {
    if (this.coupon.discountType === 'percentage') {
      return Math.round((subtotal * this.coupon.discount) / 100);
    }
    return this.coupon.discount;
  }
  return 0;
});

// Virtual for total
cartSchema.virtual('total').get(function () {
  return Math.max(0, this.subtotal - this.discountAmount);
});

// Method to add item to cart
cartSchema.methods.addItem = async function (productId, quantity = 1, variant = null) {
  const existingItemIndex = this.items.findIndex(
    (item) =>
      item.product.toString() === productId.toString() &&
      ((!variant && !item.variant) ||
        (variant && item.variant && item.variant.sku === variant.sku))
  );

  if (existingItemIndex > -1) {
    this.items[existingItemIndex].quantity += quantity;
  } else {
    this.items.push({
      product: productId,
      quantity,
      variant,
      addedAt: new Date(),
    });
  }

  this.lastActivity = new Date();
  return await this.save();
};

// Method to update item quantity
cartSchema.methods.updateItemQuantity = async function (productId, quantity, variantSku = null) {
  const itemIndex = this.items.findIndex(
    (item) =>
      item.product.toString() === productId.toString() &&
      ((!variantSku && !item.variant) ||
        (variantSku && item.variant && item.variant.sku === variantSku))
  );

  if (itemIndex === -1) {
    throw new Error('Item not found in cart');
  }

  if (quantity <= 0) {
    this.items.splice(itemIndex, 1);
  } else {
    this.items[itemIndex].quantity = quantity;
  }

  this.lastActivity = new Date();
  return await this.save();
};

// Method to remove item from cart
cartSchema.methods.removeItem = async function (productId, variantSku = null) {
  this.items = this.items.filter(
    (item) =>
      !(
        item.product.toString() === productId.toString() &&
        ((!variantSku && !item.variant) ||
          (variantSku && item.variant && item.variant.sku === variantSku))
      )
  );

  this.lastActivity = new Date();
  return await this.save();
};

// Method to clear cart
cartSchema.methods.clear = async function () {
  this.items = [];
  this.coupon = { code: null, discount: 0, discountType: 'percentage' };
  this.lastActivity = new Date();
  return await this.save();
};

// Method to apply coupon
cartSchema.methods.applyCoupon = async function (code, discount, discountType = 'percentage') {
  this.coupon = { code, discount, discountType };
  this.lastActivity = new Date();
  return await this.save();
};

// Method to remove coupon
cartSchema.methods.removeCoupon = async function () {
  this.coupon = { code: null, discount: 0, discountType: 'percentage' };
  this.lastActivity = new Date();
  return await this.save();
};

module.exports = mongoose.model('Cart', cartSchema);

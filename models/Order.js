const mongoose = require('mongoose');

/**
 * Order Schema
 * Comprehensive order management with payment and shipping tracking
 */

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    sku: {
      type: String,
      required: true,
    },
    image: {
      type: String,
    },
    price: {
      type: Number,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    variant: {
      name: String,
      sku: String,
    },
    total: {
      type: Number,
      required: true,
    },
  },
  { _id: false }
);

const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
      required: true,
    },
    street: {
      type: String,
      required: true,
    },
    city: {
      type: String,
      required: true,
    },
    state: {
      type: String,
      required: true,
    },
    zipCode: {
      type: String,
      required: true,
    },
    country: {
      type: String,
      default: 'India',
    },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    method: {
      type: String,
      enum: ['card', 'upi', 'cod', 'wallet', 'netbanking'],
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'refunded', 'partially_refunded'],
      default: 'pending',
    },
    transactionId: {
      type: String,
    },
    paidAt: {
      type: Date,
    },
    refundAmount: {
      type: Number,
      default: 0,
    },
    refundReason: {
      type: String,
    },
  },
  { _id: false }
);

const shippingSchema = new mongoose.Schema(
  {
    carrier: {
      type: String,
    },
    trackingNumber: {
      type: String,
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'shipped', 'in_transit', 'out_for_delivery', 'delivered', 'cancelled', 'returned'],
      default: 'pending',
    },
    estimatedDelivery: {
      type: Date,
    },
    shippedAt: {
      type: Date,
    },
    deliveredAt: {
      type: Date,
    },
    trackingHistory: [
      {
        status: String,
        location: String,
        timestamp: { type: Date, default: Date.now },
        description: String,
      },
    ],
    shippingCost: {
      type: Number,
      default: 0,
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    items: [orderItemSchema],
    shippingAddress: shippingAddressSchema,
    billingAddress: shippingAddressSchema,
    pricing: {
      subtotal: {
        type: Number,
        required: true,
      },
      discount: {
        type: Number,
        default: 0,
      },
      couponCode: {
        type: String,
      },
      shippingCost: {
        type: Number,
        default: 0,
      },
      tax: {
        type: Number,
        default: 0,
      },
      total: {
        type: Number,
        required: true,
      },
    },
    payment: paymentSchema,
    shipping: shippingSchema,
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded', 'returned'],
      default: 'pending',
    },
    notes: {
      customer: {
        type: String,
        maxlength: 500,
      },
      internal: {
        type: String,
        maxlength: 1000,
      },
    },
    cancelledAt: {
      type: Date,
    },
    cancelReason: {
      type: String,
    },
    ipAddress: {
      type: String,
      select: false,
    },
    userAgent: {
      type: String,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for performance
orderSchema.index({ orderNumber: 1 });
orderSchema.index({ user: 1 });
orderSchema.index({ status: 1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ 'payment.status': 1 });
orderSchema.index({ 'shipping.status': 1 });

// Pre-save middleware to generate order number
orderSchema.pre('save', async function (next) {
  if (this.isNew && !this.orderNumber) {
    const date = new Date();
    const prefix = 'ORD';
    const timestamp = date.getTime().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    this.orderNumber = `${prefix}-${timestamp}-${random}`;
  }
  next();
});

// Method to calculate totals
orderSchema.methods.calculateTotals = function () {
  this.pricing.subtotal = this.items.reduce((sum, item) => sum + item.total, 0);
  this.pricing.total =
    this.pricing.subtotal -
    this.pricing.discount +
    this.pricing.shippingCost +
    this.pricing.tax;
  return this.pricing.total;
};

// Method to update status
orderSchema.methods.updateStatus = async function (status) {
  this.status = status;
  
  if (status === 'shipped' && !this.shipping.shippedAt) {
    this.shipping.shippedAt = new Date();
  }
  
  if (status === 'delivered' && !this.shipping.deliveredAt) {
    this.shipping.deliveredAt = new Date();
    this.shipping.status = 'delivered';
  }
  
  if (status === 'cancelled' && !this.cancelledAt) {
    this.cancelledAt = new Date();
  }
  
  return await this.save();
};

// Method to add tracking update
orderSchema.methods.addTrackingUpdate = async function (status, location, description) {
  this.shipping.trackingHistory.push({
    status,
    location,
    description,
    timestamp: new Date(),
  });
  this.shipping.status = status;
  return await this.save();
};

// Method to process refund
orderSchema.methods.processRefund = async function (amount, reason) {
  this.payment.refundAmount += amount;
  this.payment.refundReason = reason;
  
  if (this.payment.refundAmount >= this.pricing.total) {
    this.payment.status = 'refunded';
    this.status = 'refunded';
  } else if (this.payment.refundAmount > 0) {
    this.payment.status = 'partially_refunded';
  }
  
  return await this.save();
};

module.exports = mongoose.model('Order', orderSchema);

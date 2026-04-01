const User = require('../models/User');
const Product = require('../models/Product');
const ApiResponse = require('../utils/ApiResponse');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * User Controller
 * Handles user profile management, addresses, and wishlist
 */

/**
 * @desc    Update user profile
 * @route   PUT /api/users/profile
 * @access  Private
 */
const updateProfile = asyncHandler(async (req, res) => {
  const { fullName, phone, avatar } = req.body;

  const user = await User.findByIdAndUpdate(
    req.user._id,
    {
      fullName,
      phone,
      avatar,
    },
    { new: true, runValidators: true }
  );

  ApiResponse.success(res, {
    user: {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      avatar: user.avatar,
      role: user.role,
    },
  }, 'Profile updated successfully');
});

/**
 * @desc    Get all addresses
 * @route   GET /api/users/addresses
 * @access  Private
 */
const getAddresses = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('addresses');

  ApiResponse.success(res, {
    addresses: user.addresses,
  }, 'Addresses retrieved successfully');
});

/**
 * @desc    Add new address
 * @route   POST /api/users/addresses
 * @access  Private
 */
const addAddress = asyncHandler(async (req, res) => {
  const { street, city, state, zipCode, country, isDefault, label } = req.body;

  const user = await User.findById(req.user._id);

  // If this is the first address or isDefault is true, set it as default
  const shouldBeDefault = isDefault || user.addresses.length === 0;

  // If setting as default, unset other defaults
  if (shouldBeDefault) {
    user.addresses.forEach((addr) => {
      addr.isDefault = false;
    });
  }

  // Add new address
  user.addresses.push({
    street,
    city,
    state,
    zipCode,
    country: country || 'India',
    isDefault: shouldBeDefault,
    label: label || 'home',
  });

  await user.save();

  ApiResponse.created(res, {
    address: user.addresses[user.addresses.length - 1],
    addresses: user.addresses,
  }, 'Address added successfully');
});

/**
 * @desc    Update address
 * @route   PUT /api/users/addresses/:addressId
 * @access  Private
 */
const updateAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params;
  const { street, city, state, zipCode, country, isDefault, label } = req.body;

  const user = await User.findById(req.user._id);

  // Find address
  const address = user.addresses.id(addressId);
  if (!address) {
    throw ApiError.notFound('Address not found');
  }

  // Update fields
  if (street) address.street = street;
  if (city) address.city = city;
  if (state) address.state = state;
  if (zipCode) address.zipCode = zipCode;
  if (country) address.country = country;
  if (label) address.label = label;

  // Handle default address
  if (isDefault && !address.isDefault) {
    user.addresses.forEach((addr) => {
      addr.isDefault = false;
    });
    address.isDefault = true;
  }

  await user.save();

  ApiResponse.success(res, {
    address,
    addresses: user.addresses,
  }, 'Address updated successfully');
});

/**
 * @desc    Delete address
 * @route   DELETE /api/users/addresses/:addressId
 * @access  Private
 */
const deleteAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params;

  const user = await User.findById(req.user._id);

  // Find and remove address
  const address = user.addresses.id(addressId);
  if (!address) {
    throw ApiError.notFound('Address not found');
  }

  const wasDefault = address.isDefault;
  user.addresses.pull(addressId);

  // If deleted address was default, set first remaining as default
  if (wasDefault && user.addresses.length > 0) {
    user.addresses[0].isDefault = true;
  }

  await user.save();

  ApiResponse.success(res, {
    addresses: user.addresses,
  }, 'Address deleted successfully');
});

/**
 * @desc    Set default address
 * @route   PUT /api/users/addresses/:addressId/default
 * @access  Private
 */
const setDefaultAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params;

  const user = await User.findById(req.user._id);

  // Find address
  const address = user.addresses.id(addressId);
  if (!address) {
    throw ApiError.notFound('Address not found');
  }

  // Unset all defaults and set this one
  user.addresses.forEach((addr) => {
    addr.isDefault = false;
  });
  address.isDefault = true;

  await user.save();

  ApiResponse.success(res, {
    addresses: user.addresses,
  }, 'Default address updated successfully');
});

/**
 * @desc    Get wishlist
 * @route   GET /api/users/wishlist
 * @access  Private
 */
const getWishlist = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id)
    .populate({
      path: 'wishlist',
      select: 'name slug price comparePrice images ratings brand',
    });

  ApiResponse.success(res, {
    wishlist: user.wishlist,
    count: user.wishlist.length,
  }, 'Wishlist retrieved successfully');
});

/**
 * @desc    Add to wishlist
 * @route   POST /api/users/wishlist
 * @access  Private
 */
const addToWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.body;

  // Check if product exists
  const product = await Product.findById(productId);
  if (!product) {
    throw ApiError.notFound('Product not found');
  }

  const user = await User.findById(req.user._id);

  // Check if already in wishlist
  if (user.wishlist.includes(productId)) {
    throw ApiError.conflict('Product already in wishlist');
  }

  user.wishlist.push(productId);
  await user.save();

  // Populate and return
  await user.populate({
    path: 'wishlist',
    select: 'name slug price comparePrice images ratings brand',
  });

  ApiResponse.success(res, {
    wishlist: user.wishlist,
    count: user.wishlist.length,
  }, 'Product added to wishlist');
});

/**
 * @desc    Remove from wishlist
 * @route   DELETE /api/users/wishlist/:productId
 * @access  Private
 */
const removeFromWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.params;

  const user = await User.findById(req.user._id);

  // Remove from wishlist
  user.wishlist = user.wishlist.filter(
    (id) => id.toString() !== productId
  );

  await user.save();

  // Populate and return
  await user.populate({
    path: 'wishlist',
    select: 'name slug price comparePrice images ratings brand',
  });

  ApiResponse.success(res, {
    wishlist: user.wishlist,
    count: user.wishlist.length,
  }, 'Product removed from wishlist');
});

/**
 * @desc    Clear wishlist
 * @route   DELETE /api/users/wishlist
 * @access  Private
 */
const clearWishlist = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  user.wishlist = [];
  await user.save();

  ApiResponse.success(res, {
    wishlist: [],
    count: 0,
  }, 'Wishlist cleared successfully');
});

// Admin Controllers

/**
 * @desc    Get all users (Admin only)
 * @route   GET /api/users
 * @access  Private/Admin
 */
const getAllUsers = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip = (page - 1) * limit;
  const search = req.query.search || '';
  const role = req.query.role;

  // Build query
  let query = {};
  
  if (search) {
    query.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }
  
  if (role) {
    query.role = role;
  }

  const users = await User.find(query)
    .select('-password -addresses -wishlist')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await User.countDocuments(query);

  ApiResponse.paginated(
    res,
    { users },
    {
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      totalItems: total,
    },
    'Users retrieved successfully'
  );
});

/**
 * @desc    Get user by ID (Admin only)
 * @route   GET /api/users/:id
 * @access  Private/Admin
 */
const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id)
    .select('-password')
    .populate('wishlist', 'name slug price');

  if (!user) {
    throw ApiError.notFound('User not found');
  }

  ApiResponse.success(res, { user }, 'User retrieved successfully');
});

/**
 * @desc    Update user (Admin only)
 * @route   PUT /api/users/:id
 * @access  Private/Admin
 */
const updateUser = asyncHandler(async (req, res) => {
  const { fullName, phone, role, isActive } = req.body;

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { fullName, phone, role, isActive },
    { new: true, runValidators: true }
  ).select('-password');

  if (!user) {
    throw ApiError.notFound('User not found');
  }

  ApiResponse.success(res, { user }, 'User updated successfully');
});

/**
 * @desc    Delete user (Admin only)
 * @route   DELETE /api/users/:id
 * @access  Private/Admin
 */
const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    throw ApiError.notFound('User not found');
  }

  // Prevent deleting own account
  if (user._id.toString() === req.user._id.toString()) {
    throw ApiError.badRequest('Cannot delete your own account');
  }

  await User.findByIdAndDelete(req.params.id);

  ApiResponse.success(res, null, 'User deleted successfully');
});

module.exports = {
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
};

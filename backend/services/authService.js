const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { env } = require('../config/env');
const ApiError = require('../utils/ApiError');
const { AUTH_LOCK_CONFIG, ROLES } = require('../utils/constants');

function signToken(user) {
  return jwt.sign(
    { userId: user._id.toString(), role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

async function registerCustomer({ name, email, password, phone = '' }) {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  // Always enforce customer role on public registration
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    phone: phone.trim(),
    role: ROLES.CUSTOMER,
  });

  const token = signToken(user);
  return { token, user: user.toJSON() };
}

async function loginUser({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
  if (!user || user.isDeleted) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (user.isActive === false) {
    throw new ApiError(403, 'Your account has been deactivated. Please contact an administrator.');
  }

  if (user.isLocked()) {
    const remainingMinutes = Math.max(1, Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000));
    throw new ApiError(
      429,
      `Too many failed login attempts. Account is locked. Try again in ${remainingMinutes} minute(s).`
    );
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
    if (user.failedLoginAttempts >= AUTH_LOCK_CONFIG.MAX_FAILED_ATTEMPTS) {
      user.lockUntil = new Date(Date.now() + AUTH_LOCK_CONFIG.LOCK_DURATION_MS);
      await user.save();
      throw new ApiError(
        429,
        'Too many failed login attempts. Account locked for 15 minutes.'
      );
    }
    await user.save();
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (user.failedLoginAttempts > 0 || user.lockUntil) {
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();
  }

  const token = signToken(user);
  return { token, user: user.toJSON() };
}

async function updateProfile(userId, { name, phone }) {
  const user = await User.findById(userId);
  if (!user || user.isDeleted) {
    throw new ApiError(404, 'User account not found.');
  }

  if (name !== undefined) user.name = name.trim();
  if (phone !== undefined) user.phone = phone.trim();

  await user.save();
  return { user: user.toJSON() };
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+password');
  if (!user || user.isDeleted) {
    throw new ApiError(404, 'User account not found.');
  }

  const matchesCurrent = await user.comparePassword(currentPassword);
  if (!matchesCurrent) {
    throw new ApiError(400, 'Current password is incorrect.');
  }

  if (newPassword === currentPassword) {
    throw new ApiError(400, 'New password must be different from your current password.');
  }

  user.password = newPassword;
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  await user.save();

  return { user: user.toJSON() };
}

async function forgotPassword({ email, newPassword }) {
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

  if (!user || user.isDeleted) {
    throw new ApiError(404, 'No active account found with this email address.');
  }

  if (user.isActive === false) {
    throw new ApiError(403, 'Your account has been deactivated. Please contact an administrator.');
  }

  user.password = newPassword;
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  await user.save();

  return { reset: true };
}

module.exports = {
  signToken,
  registerCustomer,
  loginUser,
  updateProfile,
  changePassword,
  forgotPassword,
};

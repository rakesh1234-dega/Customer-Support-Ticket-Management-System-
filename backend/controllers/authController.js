const authService = require('../services/authService');
const { sendSuccess } = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const register = asyncHandler(async (req, res) => {
  const data = await authService.registerCustomer(req.body);
  return sendSuccess(res, 201, 'Registration successful.', data);
});

const login = asyncHandler(async (req, res) => {
  const data = await authService.loginUser(req.body);
  return sendSuccess(res, 200, 'Login successful.', data);
});

const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, 200, 'Authenticated user profile retrieved.', {
    user: req.user,
  });
});

const updateMe = asyncHandler(async (req, res) => {
  const data = await authService.updateProfile(req.user._id, req.body);
  return sendSuccess(res, 200, 'Profile updated successfully.', data);
});

const changePassword = asyncHandler(async (req, res) => {
  const data = await authService.changePassword(req.user._id, req.body);
  return sendSuccess(res, 200, 'Password changed successfully.', data);
});

const forgotPassword = asyncHandler(async (req, res) => {
  await authService.forgotPassword(req.body);
  return sendSuccess(res, 200, 'Password has been reset. You may now sign in.');
});

module.exports = {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  forgotPassword,
};

const userService = require('../services/userService');
const { sendSuccess } = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getUsers = asyncHandler(async (req, res) => {
  const data = await userService.listUsers(req.query);
  return sendSuccess(res, 200, 'Users retrieved successfully.', data);
});

const getEmployees = asyncHandler(async (req, res) => {
  const data = await userService.listEmployees(req.query);
  return sendSuccess(res, 200, 'Employees retrieved successfully.', data);
});

const getMentionableStaff = asyncHandler(async (_req, res) => {
  const data = await userService.listMentionableStaff();
  return sendSuccess(res, 200, 'Staff directory retrieved successfully.', data);
});

const createEmployee = asyncHandler(async (req, res) => {
  const data = await userService.createEmployee(req.body);
  return sendSuccess(res, 201, 'Support employee account created successfully.', data);
});

const getUserById = asyncHandler(async (req, res) => {
  const data = await userService.getUserById(req.params.id);
  return sendSuccess(res, 200, 'User details retrieved successfully.', data);
});

const updateUser = asyncHandler(async (req, res) => {
  const data = await userService.updateUser(req.params.id, req.body, req.user);
  return sendSuccess(res, 200, 'User updated successfully.', data);
});

const resetUserPassword = asyncHandler(async (req, res) => {
  const data = await userService.resetUserPassword(req.params.id, req.body.newPassword);
  return sendSuccess(res, 200, 'User password reset successfully.', data);
});

const deleteUser = asyncHandler(async (req, res) => {
  const data = await userService.deleteUser(req.params.id, req.user);
  return sendSuccess(res, 200, 'User soft-deleted successfully.', data);
});

const restoreUser = asyncHandler(async (req, res) => {
  const data = await userService.restoreUser(req.params.id);
  return sendSuccess(res, 200, 'User restored successfully.', data);
});

module.exports = {
  getUsers,
  getEmployees,
  getMentionableStaff,
  createEmployee,
  getUserById,
  updateUser,
  resetUserPassword,
  deleteUser,
  restoreUser,
};

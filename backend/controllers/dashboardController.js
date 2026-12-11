const dashboardService = require('../services/dashboardService');
const { sendSuccess } = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getCustomerDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getCustomerDashboard(req.user._id);
  return sendSuccess(res, 200, 'Customer dashboard retrieved.', data);
});

const getEmployeeDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getEmployeeDashboard(req.user._id);
  return sendSuccess(res, 200, 'Employee dashboard retrieved.', data);
});

const getAdminDashboard = asyncHandler(async (_req, res) => {
  const data = await dashboardService.getAdminDashboard();
  return sendSuccess(res, 200, 'Admin dashboard retrieved.', data);
});

module.exports = {
  getCustomerDashboard,
  getEmployeeDashboard,
  getAdminDashboard,
};

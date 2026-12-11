const settingsService = require('../services/settingsService');
const { sendSuccess } = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getSettings = asyncHandler(async (_req, res) => {
  const data = await settingsService.getSettings();
  return sendSuccess(res, 200, 'System settings retrieved successfully.', data);
});

const updateSettings = asyncHandler(async (req, res) => {
  const data = await settingsService.updateSettings(req.body, req.user);
  return sendSuccess(res, 200, 'System settings updated successfully.', data);
});

module.exports = {
  getSettings,
  updateSettings,
};

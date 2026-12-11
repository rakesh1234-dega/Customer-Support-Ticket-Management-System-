const notificationService = require('../services/notificationService');
const { sendSuccess } = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const listNotifications = asyncHandler(async (req, res) => {
  const data = await notificationService.listNotifications(req.user, req.query);
  return sendSuccess(res, 200, 'Notifications retrieved.', data);
});

const markAsRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markAsRead(req.params.id, req.user);
  return sendSuccess(res, 200, 'Notification marked as read.', data);
});

const markAllAsRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markAllAsRead(req.user);
  return sendSuccess(res, 200, 'All notifications marked as read.', data);
});

module.exports = {
  listNotifications,
  markAsRead,
  markAllAsRead,
};

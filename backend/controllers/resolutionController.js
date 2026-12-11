const resolutionService = require('../services/resolutionService');
const { sendSuccess } = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const resolveTicket = asyncHandler(async (req, res) => {
  const data = await resolutionService.resolveTicket(
    req.params.id,
    req.body.solution,
    req.user
  );
  return sendSuccess(res, 201, 'Ticket marked as resolved.', data);
});

const rejectResolution = asyncHandler(async (req, res) => {
  const data = await resolutionService.rejectResolution(
    req.params.id,
    req.body.reason,
    req.user
  );
  return sendSuccess(res, 200, 'Resolution rejected and returned to support team.', data);
});

const closeTicket = asyncHandler(async (req, res) => {
  const data = await resolutionService.closeTicket(req.params.id, req.body || {}, req.user);
  return sendSuccess(res, 200, 'Ticket confirmed and closed.', data);
});

const rateTicket = asyncHandler(async (req, res) => {
  const data = await resolutionService.rateTicket(req.params.id, req.body, req.user);
  return sendSuccess(res, 200, 'Thank you for rating the resolution.', data);
});

const reopenTicket = asyncHandler(async (req, res) => {
  const data = await resolutionService.reopenTicket(req.params.id, req.body.reason, req.user);
  return sendSuccess(res, 200, 'Ticket reopened successfully.', data);
});

module.exports = {
  resolveTicket,
  rejectResolution,
  closeTicket,
  rateTicket,
  reopenTicket,
};

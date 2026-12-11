const ticketService = require('../services/ticketService');
const { sendSuccess } = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const createTicket = asyncHandler(async (req, res) => {
  const data = await ticketService.createTicket(req.body, req.user, req.files);
  return sendSuccess(res, 201, 'Support ticket created successfully.', data);
});

const getTickets = asyncHandler(async (req, res) => {
  const data = await ticketService.listTickets(req.query, req.user);
  return sendSuccess(res, 200, 'Tickets retrieved successfully.', data);
});

const getTicketById = asyncHandler(async (req, res) => {
  const data = await ticketService.getTicketDetail(req.params.id, req.user);
  return sendSuccess(res, 200, 'Ticket details retrieved successfully.', data);
});

const updateTicket = asyncHandler(async (req, res) => {
  const data = await ticketService.updateTicket(req.params.id, req.body, req.user);
  return sendSuccess(res, 200, 'Ticket updated successfully.', data);
});

const updateTags = asyncHandler(async (req, res) => {
  const data = await ticketService.updateTicketTags(req.params.id, req.body.tags, req.user);
  return sendSuccess(res, 200, 'Ticket tags updated successfully.', data);
});

const updateSla = asyncHandler(async (req, res) => {
  const data = await ticketService.updateTicketSla(req.params.id, req.body, req.user);
  return sendSuccess(res, 200, 'SLA deadline updated successfully.', data);
});

const addWatcher = asyncHandler(async (req, res) => {
  const data = await ticketService.addWatcher(req.params.id, req.body?.userId, req.user);
  return sendSuccess(res, 200, 'Watcher added to ticket.', data);
});

const removeWatcher = asyncHandler(async (req, res) => {
  const data = await ticketService.removeWatcher(req.params.id, req.params.userId, req.user);
  return sendSuccess(res, 200, 'Watcher removed from ticket.', data);
});

const deleteTicket = asyncHandler(async (req, res) => {
  const data = await ticketService.deleteTicket(req.params.id, req.user);
  return sendSuccess(res, 200, 'Ticket moved to trash successfully.', data);
});

const restoreTicket = asyncHandler(async (req, res) => {
  const data = await ticketService.restoreTicket(req.params.id, req.user);
  return sendSuccess(res, 200, 'Ticket restored successfully.', data);
});

const assignTicket = asyncHandler(async (req, res) => {
  const data = await ticketService.assignTicket(
    req.params.id,
    req.body.assignedTo,
    req.user
  );
  return sendSuccess(res, 200, 'Ticket assigned successfully.', data);
});

const updateTicketStatus = asyncHandler(async (req, res) => {
  const data = await ticketService.updateTicketStatus(
    req.params.id,
    req.body.status,
    req.user
  );
  return sendSuccess(res, 200, 'Ticket status updated successfully.', data);
});

const bulkAction = asyncHandler(async (req, res) => {
  const data = await ticketService.bulkAction(req.body, req.user);
  return sendSuccess(res, 200, 'Bulk action completed.', data);
});

module.exports = {
  createTicket,
  getTickets,
  getTicketById,
  updateTicket,
  updateTags,
  updateSla,
  addWatcher,
  removeWatcher,
  deleteTicket,
  restoreTicket,
  assignTicket,
  updateTicketStatus,
  bulkAction,
};

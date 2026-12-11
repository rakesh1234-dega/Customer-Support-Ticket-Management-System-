const Resolution = require('../models/Resolution');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { ACTIVITY_ACTIONS, ROLES, TICKET_STATUS } = require('../utils/constants');
const { logActivity } = require('./activityService');
const {
  notifyResolutionRejected,
  notifyResolutionSubmitted,
  notifyTicketClosed,
  notifyTicketReopened,
} = require('./notificationService');
const { assertActiveTicket } = require('./ticketService');

async function getPopulatedTicket(ticketId) {
  return Ticket.findById(ticketId)
    .populate('createdBy', 'name email phone')
    .populate('assignedTo', 'name email')
    .populate('watchers', 'name email role')
    .populate('attachments.uploadedBy', 'name role');
}

async function getPopulatedResolution(resolutionId) {
  return Resolution.findById(resolutionId)
    .populate('resolvedBy', 'name email')
    .populate('history.resolvedBy', 'name email');
}

async function resolveTicket(ticketId, solution, employeeUser) {
  const ticket = await Ticket.findById(ticketId);
  assertActiveTicket(ticket, employeeUser);

  if (!ticket.assignedTo || ticket.assignedTo.toString() !== employeeUser._id.toString()) {
    throw new ApiError(403, 'You can only resolve tickets assigned to you.');
  }

  if (
    ticket.status !== TICKET_STATUS.IN_PROGRESS &&
    ticket.status !== TICKET_STATUS.ASSIGNED
  ) {
    throw new ApiError(
      400,
      `Ticket cannot be resolved while its status is ${ticket.status}.`
    );
  }

  let resolution = await Resolution.findOne({ ticket: ticket._id });
  if (resolution) {
    if (resolution.status !== 'REJECTED') {
      throw new ApiError(409, 'A resolution has already been recorded for this ticket.');
    }
    resolution.solution = solution.trim();
    resolution.resolvedBy = employeeUser._id;
    resolution.resolvedAt = new Date();
    resolution.status = 'SUBMITTED';
    resolution.rejectionReason = '';
    resolution.rejectedAt = null;
    await resolution.save();
  } else {
    resolution = await Resolution.create({
      ticket: ticket._id,
      resolvedBy: employeeUser._id,
      solution: solution.trim(),
      resolvedAt: new Date(),
      status: 'SUBMITTED',
    });
  }

  const now = new Date();
  const previousStatus = ticket.status;
  ticket.status = TICKET_STATUS.RESOLVED;
  ticket.resolvedAt = now;
  if (!ticket.firstResponseAt) {
    ticket.firstResponseAt = now;
  }
  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: employeeUser._id,
    action: ACTIVITY_ACTIONS.TICKET_RESOLVED,
    previousValue: previousStatus,
    newValue: TICKET_STATUS.RESOLVED,
  });

  await notifyResolutionSubmitted(ticket, employeeUser);

  const [populatedTicket, populatedResolution] = await Promise.all([
    getPopulatedTicket(ticket._id),
    getPopulatedResolution(resolution._id),
  ]);

  return { ticket: populatedTicket, resolution: populatedResolution };
}

async function rejectResolution(ticketId, reason, customerUser) {
  const ticket = await Ticket.findById(ticketId);
  assertActiveTicket(ticket, customerUser);

  if (ticket.createdBy.toString() !== customerUser._id.toString()) {
    throw new ApiError(403, 'Only the ticket creator can reject a resolution.');
  }

  if (ticket.status !== TICKET_STATUS.RESOLVED) {
    throw new ApiError(400, 'Only RESOLVED tickets can have their resolution rejected.');
  }

  const resolution = await Resolution.findOne({ ticket: ticket._id });
  if (!resolution) {
    throw new ApiError(404, 'No resolution found to reject.');
  }

  const now = new Date();
  const trimmedReason = String(reason || '').trim();

  resolution.history.push({
    solution: resolution.solution,
    resolvedBy: resolution.resolvedBy,
    resolvedAt: resolution.resolvedAt,
    rejectionReason: trimmedReason,
    rejectedAt: now,
  });
  resolution.status = 'REJECTED';
  resolution.rejectionReason = trimmedReason;
  resolution.rejectedAt = now;
  await resolution.save();

  ticket.status = TICKET_STATUS.IN_PROGRESS;
  ticket.resolvedAt = null;
  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: customerUser._id,
    action: ACTIVITY_ACTIONS.RESOLUTION_REJECTED,
    previousValue: TICKET_STATUS.RESOLVED,
    newValue: trimmedReason,
  });

  await notifyResolutionRejected(ticket, trimmedReason, customerUser);

  const [populatedTicket, populatedResolution] = await Promise.all([
    getPopulatedTicket(ticket._id),
    getPopulatedResolution(resolution._id),
  ]);

  return { ticket: populatedTicket, resolution: populatedResolution };
}

async function closeTicket(ticketId, payload = {}, customerUser) {
  const ticket = await Ticket.findById(ticketId);
  assertActiveTicket(ticket, customerUser);

  if (ticket.createdBy.toString() !== customerUser._id.toString()) {
    throw new ApiError(403, 'Only the ticket creator can confirm and close this ticket.');
  }

  if (ticket.status !== TICKET_STATUS.RESOLVED) {
    throw new ApiError(400, 'Only RESOLVED tickets can be confirmed and closed.');
  }

  const ratingValue =
    payload?.rating !== undefined && payload?.rating !== null && payload?.rating !== ''
      ? Number(payload.rating)
      : null;
  const feedbackValue = String(payload?.feedback || '').trim();

  const resolution = await Resolution.findOne({ ticket: ticket._id });
  if (resolution) {
    resolution.status = 'ACCEPTED';
    if (ratingValue) {
      resolution.rating = ratingValue;
      resolution.feedback = feedbackValue;
      resolution.ratedAt = new Date();
    }
    await resolution.save();
  }

  ticket.status = TICKET_STATUS.CLOSED;
  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: customerUser._id,
    action: ACTIVITY_ACTIONS.TICKET_CLOSED,
    previousValue: TICKET_STATUS.RESOLVED,
    newValue: TICKET_STATUS.CLOSED,
  });

  if (ratingValue) {
    await logActivity({
      ticketId: ticket._id,
      performedBy: customerUser._id,
      action: ACTIVITY_ACTIONS.TICKET_RATED,
      newValue: `${ratingValue} / 5 stars`,
    });
  }

  await notifyTicketClosed(ticket, ratingValue, customerUser);

  const [populatedTicket, populatedResolution] = await Promise.all([
    getPopulatedTicket(ticket._id),
    resolution ? getPopulatedResolution(resolution._id) : Promise.resolve(null),
  ]);

  return { ticket: populatedTicket, resolution: populatedResolution };
}

async function rateTicket(ticketId, { rating, feedback = '' }, customerUser) {
  const ticket = await Ticket.findById(ticketId);
  assertActiveTicket(ticket, customerUser);

  if (ticket.createdBy.toString() !== customerUser._id.toString()) {
    throw new ApiError(403, 'Only the ticket creator can rate this ticket resolution.');
  }

  if (ticket.status !== TICKET_STATUS.CLOSED) {
    throw new ApiError(400, 'Please close the ticket before submitting a standalone rating.');
  }

  const resolution = await Resolution.findOne({ ticket: ticket._id });
  if (!resolution) {
    throw new ApiError(404, 'No resolution record found to rate.');
  }

  resolution.rating = Number(rating);
  resolution.feedback = String(feedback || '').trim();
  resolution.ratedAt = new Date();
  await resolution.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: customerUser._id,
    action: ACTIVITY_ACTIONS.TICKET_RATED,
    newValue: `${resolution.rating} / 5 stars`,
  });

  const populatedResolution = await getPopulatedResolution(resolution._id);
  return { resolution: populatedResolution };
}

async function reopenTicket(ticketId, reason, user) {
  const ticket = await Ticket.findById(ticketId);
  assertActiveTicket(ticket, user);

  const isOwner = ticket.createdBy.toString() === user._id.toString();
  if (user.role !== ROLES.ADMIN && !isOwner) {
    throw new ApiError(403, 'Only the ticket owner or an administrator can reopen a closed ticket.');
  }

  if (ticket.status !== TICKET_STATUS.CLOSED) {
    throw new ApiError(400, 'Only CLOSED tickets can be reopened.');
  }

  let nextStatus = TICKET_STATUS.OPEN;
  if (ticket.assignedTo) {
    const assignee = await User.findById(ticket.assignedTo).select('role isActive isDeleted');
    if (assignee && !assignee.isDeleted && assignee.isActive !== false && assignee.role === ROLES.EMPLOYEE) {
      nextStatus = TICKET_STATUS.IN_PROGRESS;
    } else {
      ticket.assignedTo = null;
    }
  }

  const now = new Date();
  const trimmedReason = String(reason || '').trim();

  ticket.status = nextStatus;
  ticket.resolvedAt = null;
  ticket.reopenCount = (ticket.reopenCount || 0) + 1;
  await ticket.save();

  const resolution = await Resolution.findOne({ ticket: ticket._id });
  if (resolution && resolution.status !== 'REJECTED') {
    resolution.history.push({
      solution: resolution.solution,
      resolvedBy: resolution.resolvedBy,
      resolvedAt: resolution.resolvedAt,
      rejectionReason: `Reopened: ${trimmedReason}`,
      rejectedAt: now,
    });
    resolution.status = 'REJECTED';
    resolution.rejectionReason = `Reopened: ${trimmedReason}`;
    resolution.rejectedAt = now;
    await resolution.save();
  }

  await logActivity({
    ticketId: ticket._id,
    performedBy: user._id,
    action: ACTIVITY_ACTIONS.TICKET_REOPENED,
    previousValue: TICKET_STATUS.CLOSED,
    newValue: trimmedReason,
  });

  await notifyTicketReopened(ticket, trimmedReason, user);

  const [populatedTicket, populatedResolution] = await Promise.all([
    getPopulatedTicket(ticket._id),
    resolution ? getPopulatedResolution(resolution._id) : Promise.resolve(null),
  ]);

  return { ticket: populatedTicket, resolution: populatedResolution };
}

module.exports = {
  resolveTicket,
  rejectResolution,
  closeTicket,
  rateTicket,
  reopenTicket,
};

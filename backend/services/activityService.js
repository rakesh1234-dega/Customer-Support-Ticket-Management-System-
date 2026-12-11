const TicketActivity = require('../models/TicketActivity');
const { ROLES } = require('../utils/constants');

async function logActivity({
  ticketId,
  performedBy,
  action,
  previousValue = null,
  newValue = null,
  isInternal = false,
}) {
  return TicketActivity.create({
    ticket: ticketId,
    performedBy,
    action,
    previousValue,
    newValue,
    isInternal,
  });
}

async function getTicketActivities(ticketId, user = null) {
  const filter = { ticket: ticketId };
  if (user && user.role === ROLES.CUSTOMER) {
    filter.isInternal = { $ne: true };
  }

  return TicketActivity.find(filter)
    .populate('performedBy', 'name email role')
    .sort({ createdAt: 1 })
    .lean();
}

module.exports = { logActivity, getTicketActivities };

const ApiError = require('./ApiError');
const { ROLES } = require('./constants');

function getIdString(entity) {
  if (!entity) return null;
  return entity._id ? entity._id.toString() : entity.toString();
}

function isWatcher(ticket, userId) {
  if (!Array.isArray(ticket?.watchers)) return false;
  return ticket.watchers.some((watcher) => getIdString(watcher) === userId);
}

function assertTicketAccess(ticket, user) {
  if (user.role === ROLES.ADMIN) return;

  const userId = user._id.toString();
  if (user.role === ROLES.CUSTOMER && getIdString(ticket.createdBy) === userId) {
    return;
  }
  if (user.role === ROLES.EMPLOYEE && getIdString(ticket.assignedTo) === userId) {
    return;
  }
  if (isWatcher(ticket, userId)) {
    return;
  }

  throw new ApiError(403, 'You are not authorized to access this ticket.');
}

module.exports = {
  getIdString,
  isWatcher,
  assertTicketAccess,
};

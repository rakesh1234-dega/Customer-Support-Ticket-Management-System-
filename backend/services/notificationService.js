const Notification = require('../models/Notification');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { NOTIFICATION_TYPES, ROLES, TICKET_STATUS } = require('../utils/constants');
const { getIdString } = require('../utils/ticketAccess');

function getTicketLinkForRole(role, ticketId) {
  const id = getIdString(ticketId);
  if (!id) return '/';
  if (role === ROLES.ADMIN) return `/admin/tickets/${id}`;
  if (role === ROLES.EMPLOYEE) return `/employee/tickets/${id}`;
  return `/customer/tickets/${id}`;
}

async function getActiveAdmins() {
  return User.find({
    role: ROLES.ADMIN,
    isActive: { $ne: false },
    isDeleted: { $ne: true },
  })
    .select('_id role name')
    .lean();
}

async function resolveActiveRecipients(rawRecipients, excludeIds = []) {
  const excludeSet = new Set(excludeIds.map((id) => getIdString(id)).filter(Boolean));
  const roleKnown = new Map();
  const idsToLookup = [];

  for (const item of rawRecipients || []) {
    if (!item) continue;
    const idStr = getIdString(item);
    if (!idStr || excludeSet.has(idStr) || roleKnown.has(idStr)) continue;

    if (typeof item === 'object' && item.role) {
      if (item.isDeleted || item.isActive === false) continue;
      roleKnown.set(idStr, { _id: idStr, role: item.role });
    } else {
      roleKnown.set(idStr, null);
      idsToLookup.push(idStr);
    }
  }

  if (idsToLookup.length > 0) {
    const users = await User.find({
      _id: { $in: idsToLookup },
      isActive: { $ne: false },
      isDeleted: { $ne: true },
    })
      .select('_id role')
      .lean();

    for (const u of users) {
      roleKnown.set(u._id.toString(), { _id: u._id.toString(), role: u.role });
    }
  }

  return Array.from(roleKnown.values()).filter(Boolean);
}

async function createNotifications({
  recipients,
  excludeIds = [],
  actorId = null,
  ticketId,
  type,
  title,
  message,
  dedupeKey = undefined,
}) {
  const effectiveExclude = [...excludeIds];
  if (actorId) effectiveExclude.push(actorId);

  const resolved = await resolveActiveRecipients(recipients, effectiveExclude);
  if (!resolved.length) return [];

  let targetUsers = resolved;
  if (dedupeKey) {
    const existing = await Notification.find({
      dedupeKey,
      recipient: { $in: resolved.map((r) => r._id) },
    })
      .select('recipient')
      .lean();
    const existingSet = new Set(existing.map((n) => n.recipient.toString()));
    targetUsers = resolved.filter((r) => !existingSet.has(r._id));
    if (!targetUsers.length) return [];
  }

  const cleanTitle = String(title || '').trim().slice(0, 140);
  const cleanMessage = String(message || '').trim().slice(0, 400);

  const docs = targetUsers.map((recipient) => ({
    recipient: recipient._id,
    actor: actorId || null,
    ticket: ticketId || null,
    type,
    title: cleanTitle,
    message: cleanMessage,
    link: getTicketLinkForRole(recipient.role, ticketId),
    isRead: false,
    ...(dedupeKey ? { dedupeKey } : {}),
  }));

  try {
    return await Notification.insertMany(docs, { ordered: false });
  } catch (err) {
    if (err.code === 11000) {
      return [];
    }
    throw err;
  }
}

async function notifyTicketCreated(ticket, customer) {
  const admins = await getActiveAdmins();
  return createNotifications({
    recipients: admins,
    actorId: customer._id,
    ticketId: ticket._id,
    type: NOTIFICATION_TYPES.TICKET_CREATED,
    title: `New ticket ${ticket.ticketNumber}`,
    message: `${customer.name} submitted "${ticket.subject}" (${ticket.priority}).`,
  });
}

async function notifyTicketAssigned(ticket, employee, adminUser, isReassignment) {
  const type = isReassignment
    ? NOTIFICATION_TYPES.TICKET_REASSIGNED
    : NOTIFICATION_TYPES.TICKET_ASSIGNED;

  await createNotifications({
    recipients: [employee],
    actorId: adminUser._id,
    ticketId: ticket._id,
    type,
    title: `${isReassignment ? 'Reassigned' : 'Assigned'}: ${ticket.ticketNumber}`,
    message: `${adminUser.name} assigned "${ticket.subject}" to you.`,
  });

  await createNotifications({
    recipients: [ticket.createdBy],
    actorId: adminUser._id,
    ticketId: ticket._id,
    type,
    title: `Agent assigned to ${ticket.ticketNumber}`,
    message: `${employee.name} is now handling your ticket "${ticket.subject}".`,
  });
}

async function notifyStatusChanged(ticket, previousStatus, newStatus, actorUser) {
  const admins = await getActiveAdmins();
  return createNotifications({
    recipients: [ticket.createdBy, ticket.assignedTo, ...admins],
    actorId: actorUser._id,
    ticketId: ticket._id,
    type: NOTIFICATION_TYPES.STATUS_CHANGED,
    title: `${ticket.ticketNumber} status: ${newStatus}`,
    message: `${actorUser.name} updated status from ${previousStatus} to ${newStatus}.`,
  });
}

async function notifySlaUpdated(ticket, adminUser) {
  if (!ticket.assignedTo) return [];
  const dueText = ticket.slaDueAt ? new Date(ticket.slaDueAt).toLocaleString('en-US') : 'updated';
  return createNotifications({
    recipients: [ticket.assignedTo],
    actorId: adminUser._id,
    ticketId: ticket._id,
    type: NOTIFICATION_TYPES.SLA_UPDATED,
    title: `Deadline updated for ${ticket.ticketNumber}`,
    message: `${adminUser.name} set the target resolution time (${dueText}).`,
  });
}

async function notifyCommentAdded(ticket, comment, actorUser, mentionIds = []) {
  const cleanPreview = String(comment.message || '').trim().slice(0, 120);
  const mentionedIdsStr = [];

  if (mentionIds.length > 0) {
    const mentionedStaff = await resolveActiveRecipients(mentionIds, [actorUser._id]);
    const validStaffIds = mentionedStaff.filter(
      (u) => u.role === ROLES.EMPLOYEE || u.role === ROLES.ADMIN
    );
    validStaffIds.forEach((u) => mentionedIdsStr.push(u._id));

    await createNotifications({
      recipients: validStaffIds,
      actorId: actorUser._id,
      ticketId: ticket._id,
      type: NOTIFICATION_TYPES.MENTION,
      title: `${actorUser.name} mentioned you on ${ticket.ticketNumber}`,
      message: cleanPreview,
    });
  }

  if (comment.isInternal) {
    const admins = await getActiveAdmins();
    const staffOnly = await resolveActiveRecipients([ticket.assignedTo, ...admins], [
      actorUser._id,
      ...mentionedIdsStr,
    ]);
    const nonCustomerRecipients = staffOnly.filter(
      (u) => u.role === ROLES.EMPLOYEE || u.role === ROLES.ADMIN
    );

    return createNotifications({
      recipients: nonCustomerRecipients,
      actorId: actorUser._id,
      ticketId: ticket._id,
      type: NOTIFICATION_TYPES.INTERNAL_NOTE_ADDED,
      title: `Internal note on ${ticket.ticketNumber}`,
      message: `${actorUser.name}: ${cleanPreview}`,
    });
  }

  if (actorUser.role === ROLES.CUSTOMER) {
    const fallbackAdmins = ticket.assignedTo ? [] : await getActiveAdmins();
    return createNotifications({
      recipients: [ticket.assignedTo, ...fallbackAdmins],
      excludeIds: mentionedIdsStr,
      actorId: actorUser._id,
      ticketId: ticket._id,
      type: NOTIFICATION_TYPES.COMMENT_ADDED,
      title: `Customer replied on ${ticket.ticketNumber}`,
      message: `${actorUser.name}: ${cleanPreview}`,
    });
  }

  return createNotifications({
    recipients: [ticket.createdBy, ticket.assignedTo],
    excludeIds: mentionedIdsStr,
    actorId: actorUser._id,
    ticketId: ticket._id,
    type: NOTIFICATION_TYPES.COMMENT_ADDED,
    title: `New reply on ${ticket.ticketNumber}`,
    message: `${actorUser.name}: ${cleanPreview}`,
  });
}

async function notifyResolutionSubmitted(ticket, employeeUser) {
  const admins = await getActiveAdmins();
  return createNotifications({
    recipients: [ticket.createdBy, ...admins],
    actorId: employeeUser._id,
    ticketId: ticket._id,
    type: NOTIFICATION_TYPES.TICKET_RESOLVED,
    title: `Resolution submitted: ${ticket.ticketNumber}`,
    message: `${employeeUser.name} marked "${ticket.subject}" as resolved.`,
  });
}

async function notifyResolutionRejected(ticket, reason, customerUser) {
  const admins = await getActiveAdmins();
  return createNotifications({
    recipients: [ticket.assignedTo, ...admins],
    actorId: customerUser._id,
    ticketId: ticket._id,
    type: NOTIFICATION_TYPES.RESOLUTION_REJECTED,
    title: `Resolution rejected: ${ticket.ticketNumber}`,
    message: `${customerUser.name} rejected the solution: "${String(reason || '').trim().slice(0, 120)}"`,
  });
}

async function notifyTicketClosed(ticket, ratingValue, actorUser) {
  const admins = await getActiveAdmins();
  const ratingText = ratingValue ? ` (${ratingValue}/5 stars)` : '';
  return createNotifications({
    recipients: [ticket.assignedTo, ...admins],
    actorId: actorUser._id,
    ticketId: ticket._id,
    type: NOTIFICATION_TYPES.TICKET_CLOSED,
    title: `Ticket closed: ${ticket.ticketNumber}`,
    message: `${actorUser.name} confirmed resolution and closed this ticket${ratingText}.`,
  });
}

async function notifyTicketReopened(ticket, reason, actorUser) {
  const admins = await getActiveAdmins();
  return createNotifications({
    recipients: [ticket.createdBy, ticket.assignedTo, ...admins],
    actorId: actorUser._id,
    ticketId: ticket._id,
    type: NOTIFICATION_TYPES.TICKET_REOPENED,
    title: `Ticket reopened: ${ticket.ticketNumber}`,
    message: `${actorUser.name} reopened "${ticket.subject}": "${String(reason || '').trim().slice(0, 120)}"`,
  });
}

async function syncOverdueNotificationsForUser(user) {
  if (!user || (user.role !== ROLES.ADMIN && user.role !== ROLES.EMPLOYEE)) {
    return;
  }

  const filter = {
    isDeleted: { $ne: true },
    slaDueAt: { $lt: new Date() },
    status: { $nin: [TICKET_STATUS.RESOLVED, TICKET_STATUS.CLOSED] },
  };

  if (user.role === ROLES.EMPLOYEE) {
    filter.assignedTo = user._id;
  }

  const overdueTickets = await Ticket.find(filter)
    .select('_id ticketNumber subject priority slaDueAt')
    .sort({ slaDueAt: 1 })
    .limit(25)
    .lean();

  if (!overdueTickets.length) return;

  await Promise.all(
    overdueTickets.map((ticket) => {
      const dueIso = new Date(ticket.slaDueAt).toISOString();
      return createNotifications({
        recipients: [{ _id: user._id.toString(), role: user.role }],
        ticketId: ticket._id,
        type: NOTIFICATION_TYPES.SLA_OVERDUE,
        title: `SLA Overdue: ${ticket.ticketNumber}`,
        message: `"${ticket.subject}" (${ticket.priority}) passed its target resolution time.`,
        dedupeKey: `SLA_OVERDUE:${ticket._id}:${dueIso}`,
      });
    })
  );
}

async function listNotifications(user, query = {}) {
  try {
    await syncOverdueNotificationsForUser(user);
  } catch {
    // Do not fail notification polling if overdue check encounters transient issue
  }

  const limit = Math.min(Math.max(Number.parseInt(query.limit, 10) || 20, 1), 50);
  const filter = { recipient: user._id };
  if (query.unreadOnly === 'true') {
    filter.isRead = false;
  }

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter)
      .populate('actor', 'name role')
      .populate('ticket', 'ticketNumber subject status')
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean(),
    Notification.countDocuments({ recipient: user._id, isRead: false }),
  ]);

  return { notifications, unreadCount };
}

async function markAsRead(notificationId, user) {
  const notification = await Notification.findOne({
    _id: notificationId,
    recipient: user._id,
  });

  if (!notification) {
    throw new ApiError(404, 'Notification not found.');
  }

  if (!notification.isRead) {
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
  }

  const unreadCount = await Notification.countDocuments({
    recipient: user._id,
    isRead: false,
  });

  return { notification, unreadCount };
}

async function markAllAsRead(user) {
  const result = await Notification.updateMany(
    { recipient: user._id, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );

  return {
    modifiedCount: result.modifiedCount || 0,
    unreadCount: 0,
  };
}

module.exports = {
  getTicketLinkForRole,
  createNotifications,
  notifyTicketCreated,
  notifyTicketAssigned,
  notifyStatusChanged,
  notifySlaUpdated,
  notifyCommentAdded,
  notifyResolutionSubmitted,
  notifyResolutionRejected,
  notifyTicketClosed,
  notifyTicketReopened,
  listNotifications,
  markAsRead,
  markAllAsRead,
};

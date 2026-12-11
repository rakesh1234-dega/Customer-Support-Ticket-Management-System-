const mongoose = require('mongoose');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const Resolution = require('../models/Resolution');
const ApiError = require('../utils/ApiError');
const {
  ACTIVITY_ACTIONS,
  DEFAULT_SLA_HOURS,
  EMPLOYEE_TRANSITIONS,
  PRIORITY_RANK,
  ROLES,
  TICKET_PRIORITIES,
  TICKET_PRIORITY,
  TICKET_STATUS,
  TICKET_STATUSES,
} = require('../utils/constants');
const { generateTicketNumber } = require('../utils/generateTicketNumber');
const { assertTicketAccess, getIdString } = require('../utils/ticketAccess');
const { getTicketActivities, logActivity } = require('./activityService');
const { uploadFilesToGridFS } = require('./attachmentService');
const {
  notifySlaUpdated,
  notifyStatusChanged,
  notifyTicketAssigned,
  notifyTicketCreated,
} = require('./notificationService');
const { assertValidCategory, calculateSlaDueDate, getSettings } = require('./settingsService');

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assertActiveTicket(ticket, user) {
  if (!ticket || (ticket.isDeleted && user?.role !== ROLES.ADMIN)) {
    throw new ApiError(404, 'Support ticket not found.');
  }
  if (ticket.isDeleted) {
    throw new ApiError(400, 'Cannot modify a deleted ticket. Restore it first.');
  }
}

function normalizeTags(rawTags) {
  let list = [];
  if (Array.isArray(rawTags)) {
    list = rawTags;
  } else if (typeof rawTags === 'string') {
    const trimmed = rawTags.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) list = parsed;
      } catch {
        list = trimmed.split(',');
      }
    } else {
      list = trimmed.split(',');
    }
  }

  const normalized = [];
  const seen = new Set();
  for (const raw of list) {
    const clean = String(raw || '')
      .trim()
      .replace(/^#+/, '')
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 30);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      normalized.push(clean);
    }
    if (normalized.length >= 10) break;
  }
  return normalized;
}

function findPopulatedTicket(ticketId) {
  return Ticket.findById(ticketId)
    .populate('createdBy', 'name email phone')
    .populate('assignedTo', 'name email')
    .populate('watchers', 'name email role')
    .populate('deletedBy', 'name email')
    .populate('attachments.uploadedBy', 'name role');
}

async function createTicket({ subject, description, category, priority, tags }, customer, files = []) {
  const validCategory = await assertValidCategory(category);
  const effectivePriority = priority || 'MEDIUM';
  const normalizedTags = tags !== undefined ? normalizeTags(tags) : [];
  const slaDueAt = await calculateSlaDueDate(effectivePriority);

  const maxAttempts = 5;
  let ticket = null;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const ticketNumber = await generateTicketNumber(attempt);
      ticket = await Ticket.create({
        ticketNumber,
        subject: subject.trim(),
        description: description.trim(),
        category: validCategory,
        priority: effectivePriority,
        status: TICKET_STATUS.OPEN,
        createdBy: customer._id,
        assignedTo: null,
        tags: normalizedTags,
        slaDueAt,
      });
      break;
    } catch (err) {
      if (err.code === 11000 && err.keyPattern?.ticketNumber && attempt < maxAttempts - 1) {
        continue;
      }
      throw err;
    }
  }

  if (files && files.length > 0) {
    const uploaded = await uploadFilesToGridFS(files, {
      ticketId: ticket._id,
      uploadedBy: customer._id,
      isInternal: false,
    });
    ticket.attachments = uploaded;
    await ticket.save();
  }

  await logActivity({
    ticketId: ticket._id,
    performedBy: customer._id,
    action: ACTIVITY_ACTIONS.TICKET_CREATED,
    newValue: TICKET_STATUS.OPEN,
  });

  await notifyTicketCreated(ticket, customer);

  if (files && files.length > 0) {
    await logActivity({
      ticketId: ticket._id,
      performedBy: customer._id,
      action: ACTIVITY_ACTIONS.ATTACHMENT_ADDED,
      newValue: ticket.attachments.map((item) => item.filename).join(', '),
    });
  }

  const populated = await findPopulatedTicket(ticket._id);
  return { ticket: populated };
}

function parseDateBound(raw, isEndOfDay = false) {
  const str = String(raw || '').trim();
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiError(400, `Invalid date filter: ${str}`);
  }
  if (isEndOfDay && /^\d{4}-\d{2}-\d{2}$/.test(str)) {
    parsed.setUTCHours(23, 59, 59, 999);
  }
  return parsed;
}

async function listTickets(query, user) {
  const filter = { isDeleted: { $ne: true } };
  const andConditions = [];

  if (user.role === ROLES.ADMIN) {
    if (query.onlyDeleted === 'true') {
      filter.isDeleted = true;
    } else if (query.includeDeleted === 'true') {
      delete filter.isDeleted;
    }
  }

  if (user.role === ROLES.CUSTOMER) {
    filter.createdBy = user._id;
  } else if (user.role === ROLES.EMPLOYEE) {
    andConditions.push({
      $or: [{ assignedTo: user._id }, { watchers: user._id }],
    });
  } else if (query.assignedTo === 'unassigned') {
    filter.assignedTo = null;
  } else if (query.assignedTo) {
    if (!mongoose.Types.ObjectId.isValid(query.assignedTo)) {
      throw new ApiError(400, 'Invalid assignedTo employee ID filter.');
    }
    filter.assignedTo = query.assignedTo;
  }

  if (query.status) {
    const statuses = String(query.status)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    filter.status = statuses.length > 1 ? { $in: statuses } : statuses[0];
  }
  if (query.priority) filter.priority = query.priority;
  if (query.category) filter.category = query.category;

  if (query.tag && String(query.tag).trim()) {
    const cleanTags = normalizeTags([query.tag]);
    if (cleanTags.length) {
      filter.tags = cleanTags[0];
    }
  }

  if (query.overdue === 'true') {
    andConditions.push({
      slaDueAt: { $lt: new Date() },
      status: { $nin: [TICKET_STATUS.RESOLVED, TICKET_STATUS.CLOSED] },
    });
  }

  if (query.dateFrom || query.dateTo) {
    const createdAtRange = {};
    if (query.dateFrom) createdAtRange.$gte = parseDateBound(query.dateFrom, false);
    if (query.dateTo) createdAtRange.$lte = parseDateBound(query.dateTo, true);
    filter.createdAt = createdAtRange;
  }

  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(escapeRegex(String(query.search).trim()), 'i');
    andConditions.push({
      $or: [
        { ticketNumber: regex },
        { subject: regex },
        { description: regex },
        { tags: regex },
      ],
    });
  }

  if (andConditions.length > 0) {
    filter.$and = andConditions;
  }

  const SORT_FIELD_MAP = {
    createdAt: 'createdAt',
    updatedAt: 'updatedAt',
    priority: 'priorityRank',
    slaDueAt: 'slaDueAt',
    status: 'status',
  };
  const sortField = SORT_FIELD_MAP[query.sortBy] || 'createdAt';
  const sortDir = query.sortOrder === 'asc' ? 1 : -1;
  const sortObj =
    sortField === 'createdAt' ? { createdAt: sortDir } : { [sortField]: sortDir, createdAt: -1 };

  const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(Number.parseInt(query.limit, 10) || 10, 1), 100);
  const skip = (page - 1) * limit;

  const [tickets, total] = await Promise.all([
    Ticket.find(filter)
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('watchers', 'name email role')
      .sort(sortObj)
      .skip(skip)
      .limit(limit)
      .lean(),
    Ticket.countDocuments(filter),
  ]);

  return {
    tickets,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    },
  };
}

async function getTicketDetail(ticketId, user) {
  const ticket = await findPopulatedTicket(ticketId);

  if (!ticket || (ticket.isDeleted && user.role !== ROLES.ADMIN)) {
    throw new ApiError(404, 'Support ticket not found.');
  }

  assertTicketAccess(ticket, user);

  const [activities, resolution] = await Promise.all([
    user.role === ROLES.ADMIN ? getTicketActivities(ticket._id, user) : Promise.resolve([]),
    Resolution.findOne({ ticket: ticket._id })
      .populate('resolvedBy', 'name email')
      .populate('history.resolvedBy', 'name email')
      .lean(),
  ]);

  return { ticket, activities, resolution };
}

async function updateTicket(ticketId, updates, user) {
  const ticket = await Ticket.findById(ticketId);
  assertActiveTicket(ticket, user);

  if (user.role === ROLES.EMPLOYEE) {
    throw new ApiError(403, 'Employees cannot edit ticket complaint fields.');
  }

  if (user.role === ROLES.CUSTOMER) {
    if (getIdString(ticket.createdBy) !== user._id.toString()) {
      throw new ApiError(403, 'You can only update your own tickets.');
    }
    if (ticket.status !== TICKET_STATUS.OPEN) {
      throw new ApiError(400, 'Tickets can only be edited while their status is OPEN.');
    }
  } else if (user.role === ROLES.ADMIN && ticket.status === TICKET_STATUS.CLOSED) {
    throw new ApiError(400, 'Closed tickets cannot be modified.');
  }

  const changedFields = [];
  if (updates.subject !== undefined && updates.subject.trim() !== ticket.subject) {
    ticket.subject = updates.subject.trim();
    changedFields.push('subject');
  }
  if (updates.description !== undefined && updates.description.trim() !== ticket.description) {
    ticket.description = updates.description.trim();
    changedFields.push('description');
  }
  if (updates.category !== undefined && updates.category.trim() !== ticket.category) {
    ticket.category = await assertValidCategory(updates.category);
    changedFields.push('category');
  }
  if (updates.priority !== undefined && updates.priority !== ticket.priority) {
    ticket.priority = updates.priority;
    changedFields.push('priority');
    if (!ticket.slaOverridden) {
      ticket.slaDueAt = await calculateSlaDueDate(ticket.priority, ticket.createdAt);
    }
  }
  if (updates.tags !== undefined) {
    const nextTags = normalizeTags(updates.tags);
    if (JSON.stringify(nextTags) !== JSON.stringify(ticket.tags || [])) {
      ticket.tags = nextTags;
      changedFields.push('tags');
    }
  }

  if (!changedFields.length) {
    const unchanged = await findPopulatedTicket(ticket._id);
    return { ticket: unchanged };
  }

  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: user._id,
    action: ACTIVITY_ACTIONS.TICKET_UPDATED,
    newValue: `Updated ${changedFields.join(', ')}`,
  });

  const populated = await findPopulatedTicket(ticket._id);
  return { ticket: populated };
}

async function updateTicketTags(ticketId, rawTags, user) {
  const ticket = await Ticket.findById(ticketId);
  assertActiveTicket(ticket, user);
  assertTicketAccess(ticket, user);

  if (user.role === ROLES.CUSTOMER && ticket.status !== TICKET_STATUS.OPEN) {
    throw new ApiError(400, 'Customers can only edit tags while the ticket is OPEN.');
  }
  if (ticket.status === TICKET_STATUS.CLOSED && user.role !== ROLES.ADMIN) {
    throw new ApiError(400, 'Cannot modify tags on a closed ticket.');
  }

  const previous = (ticket.tags || []).join(', ') || 'None';
  const nextTags = normalizeTags(rawTags);
  ticket.tags = nextTags;
  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: user._id,
    action: ACTIVITY_ACTIONS.TAGS_UPDATED,
    previousValue: previous,
    newValue: nextTags.join(', ') || 'None',
  });

  const populated = await findPopulatedTicket(ticket._id);
  return { ticket: populated };
}

async function updateTicketSla(ticketId, { slaDueAt, resetToAuto }, user) {
  const ticket = await Ticket.findById(ticketId);
  assertActiveTicket(ticket, user);
  assertTicketAccess(ticket, user);

  if (user.role !== ROLES.ADMIN) {
    throw new ApiError(403, 'Only administrators can set or modify SLA deadlines.');
  }
  if (ticket.status === TICKET_STATUS.CLOSED) {
    throw new ApiError(400, 'SLA cannot be changed on a closed ticket.');
  }

  const prevValue = ticket.slaDueAt ? ticket.slaDueAt.toISOString() : 'None';

  if (resetToAuto) {
    ticket.slaDueAt = await calculateSlaDueDate(ticket.priority, ticket.createdAt);
    ticket.slaOverridden = false;
  } else {
    if (!slaDueAt) {
      throw new ApiError(400, 'Please provide an SLA due date or enable resetToAuto.');
    }
    const nextDate = new Date(slaDueAt);
    if (Number.isNaN(nextDate.getTime())) {
      throw new ApiError(400, 'Invalid SLA due date.');
    }
    ticket.slaDueAt = nextDate;
    ticket.slaOverridden = true;
  }

  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: user._id,
    action: ACTIVITY_ACTIONS.SLA_UPDATED,
    previousValue: prevValue,
    newValue: ticket.slaDueAt ? ticket.slaDueAt.toISOString() : 'None',
  });

  await notifySlaUpdated(ticket, user);

  const populated = await findPopulatedTicket(ticket._id);
  return { ticket: populated };
}

async function addWatcher(ticketId, targetUserId, actorUser) {
  const ticket = await Ticket.findById(ticketId);
  assertActiveTicket(ticket, actorUser);

  const effectiveTargetId = targetUserId || actorUser._id.toString();
  const isSelf = effectiveTargetId === actorUser._id.toString();

  if (actorUser.role === ROLES.CUSTOMER) {
    if (getIdString(ticket.createdBy) !== actorUser._id.toString() || !isSelf) {
      throw new ApiError(403, 'Customers can only follow their own tickets.');
    }
  } else if (actorUser.role === ROLES.EMPLOYEE && !isSelf) {
    assertTicketAccess(ticket, actorUser);
  }

  const targetUser = await User.findById(effectiveTargetId).select('name email role isActive isDeleted');
  if (!targetUser || targetUser.isDeleted || targetUser.isActive === false) {
    throw new ApiError(404, 'Target watcher user not found or inactive.');
  }
  if (!isSelf && targetUser.role === ROLES.CUSTOMER) {
    throw new ApiError(400, 'Only support employees or administrators can be added as watchers.');
  }

  const alreadyWatching = (ticket.watchers || []).some(
    (w) => getIdString(w) === targetUser._id.toString()
  );
  if (!alreadyWatching) {
    ticket.watchers.push(targetUser._id);
    await ticket.save();

    await logActivity({
      ticketId: ticket._id,
      performedBy: actorUser._id,
      action: ACTIVITY_ACTIONS.WATCHER_ADDED,
      newValue: targetUser.name,
      isInternal: targetUser.role !== ROLES.CUSTOMER,
    });
  }

  const populated = await findPopulatedTicket(ticket._id);
  return { ticket: populated };
}

async function removeWatcher(ticketId, targetUserId, actorUser) {
  const ticket = await Ticket.findById(ticketId);
  assertActiveTicket(ticket, actorUser);

  const effectiveTargetId = targetUserId || actorUser._id.toString();
  const isSelf = effectiveTargetId === actorUser._id.toString();

  if (!isSelf && actorUser.role !== ROLES.ADMIN) {
    const isAssigned = getIdString(ticket.assignedTo) === actorUser._id.toString();
    if (!isAssigned) {
      throw new ApiError(403, 'You can only remove yourself as a watcher.');
    }
  }

  const existingIdx = (ticket.watchers || []).findIndex(
    (w) => getIdString(w) === effectiveTargetId
  );
  if (existingIdx === -1) {
    throw new ApiError(404, 'User is not watching this ticket.');
  }

  const targetUser = await User.findById(effectiveTargetId).select('name role');
  ticket.watchers.splice(existingIdx, 1);
  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: actorUser._id,
    action: ACTIVITY_ACTIONS.WATCHER_REMOVED,
    previousValue: targetUser?.name || effectiveTargetId,
    isInternal: targetUser?.role !== ROLES.CUSTOMER,
  });

  const populated = await findPopulatedTicket(ticket._id);
  return { ticket: populated };
}

async function deleteTicket(ticketId, user) {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket || ticket.isDeleted) {
    throw new ApiError(404, 'Support ticket not found.');
  }

  if (user.role === ROLES.EMPLOYEE) {
    throw new ApiError(403, 'Employees are not permitted to delete tickets.');
  }

  if (user.role === ROLES.CUSTOMER) {
    if (getIdString(ticket.createdBy) !== user._id.toString()) {
      throw new ApiError(403, 'You can only delete your own tickets.');
    }
    if (ticket.status !== TICKET_STATUS.OPEN) {
      throw new ApiError(400, 'Only OPEN tickets can be deleted.');
    }
  }

  ticket.isDeleted = true;
  ticket.deletedAt = new Date();
  ticket.deletedBy = user._id;
  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: user._id,
    action: ACTIVITY_ACTIONS.TICKET_SOFT_DELETED,
    previousValue: ticket.status,
    newValue: 'Archived (Soft-Deleted)',
  });

  return { ticketId: ticket._id };
}

async function restoreTicket(ticketId, adminUser) {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new ApiError(404, 'Support ticket not found.');
  }
  if (!ticket.isDeleted) {
    throw new ApiError(400, 'Ticket is not deleted.');
  }

  ticket.isDeleted = false;
  ticket.deletedAt = null;
  ticket.deletedBy = null;
  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: adminUser._id,
    action: ACTIVITY_ACTIONS.TICKET_RESTORED,
    previousValue: 'Archived (Soft-Deleted)',
    newValue: ticket.status,
  });

  const populated = await findPopulatedTicket(ticket._id);
  return { ticket: populated };
}

async function assignTicket(ticketId, employeeId, adminUser) {
  const [ticket, employee] = await Promise.all([
    Ticket.findById(ticketId).populate('assignedTo', 'name email'),
    User.findById(employeeId),
  ]);

  assertActiveTicket(ticket, adminUser);

  if (ticket.status === TICKET_STATUS.RESOLVED || ticket.status === TICKET_STATUS.CLOSED) {
    throw new ApiError(400, 'Resolved or closed tickets cannot be assigned.');
  }

  if (!employee || employee.isDeleted || employee.role !== ROLES.EMPLOYEE) {
    throw new ApiError(400, 'Target user must be a valid support employee.');
  }

  if (employee.isActive === false) {
    throw new ApiError(400, 'Cannot assign a ticket to an inactive employee.');
  }

  if (ticket.assignedTo && ticket.assignedTo._id.toString() === employee._id.toString()) {
    throw new ApiError(400, 'Ticket is already assigned to this employee.');
  }

  const previousAssignee = ticket.assignedTo ? ticket.assignedTo.name : 'Unassigned';
  const isReassignment = Boolean(ticket.assignedTo);
  const previousStatus = ticket.status;

  ticket.assignedTo = employee._id;
  if (ticket.status === TICKET_STATUS.OPEN) {
    ticket.status = TICKET_STATUS.ASSIGNED;
  }

  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: adminUser._id,
    action: isReassignment ? ACTIVITY_ACTIONS.TICKET_REASSIGNED : ACTIVITY_ACTIONS.TICKET_ASSIGNED,
    previousValue: previousAssignee,
    newValue: employee.name,
  });

  if (previousStatus !== ticket.status) {
    await logActivity({
      ticketId: ticket._id,
      performedBy: adminUser._id,
      action: ACTIVITY_ACTIONS.STATUS_CHANGED,
      previousValue: previousStatus,
      newValue: ticket.status,
    });
  }

  await notifyTicketAssigned(ticket, employee, adminUser, isReassignment);

  const populated = await findPopulatedTicket(ticket._id);
  return { ticket: populated };
}

async function updateTicketStatus(ticketId, newStatus, user) {
  const ticket = await Ticket.findById(ticketId);
  assertActiveTicket(ticket, user);
  assertTicketAccess(ticket, user);

  if (newStatus === TICKET_STATUS.RESOLVED) {
    throw new ApiError(400, 'Please submit resolution details via the resolve endpoint.');
  }

  if (newStatus === TICKET_STATUS.CLOSED) {
    throw new ApiError(400, 'Only the customer can close a resolved ticket.');
  }

  if (ticket.status === newStatus) {
    return { ticket };
  }

  if (user.role === ROLES.EMPLOYEE) {
    const allowedNext = EMPLOYEE_TRANSITIONS[ticket.status] || [];
    if (!allowedNext.includes(newStatus)) {
      throw new ApiError(
        400,
        `Invalid status transition from ${ticket.status} to ${newStatus}.`
      );
    }
  } else if (user.role === ROLES.CUSTOMER) {
    throw new ApiError(403, 'Customers cannot manually change ticket workflow status.');
  }

  const previousStatus = ticket.status;
  ticket.status = newStatus;
  if (!ticket.firstResponseAt && (user.role === ROLES.EMPLOYEE || user.role === ROLES.ADMIN)) {
    ticket.firstResponseAt = new Date();
  }
  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: user._id,
    action: ACTIVITY_ACTIONS.STATUS_CHANGED,
    previousValue: previousStatus,
    newValue: newStatus,
  });

  await notifyStatusChanged(ticket, previousStatus, newStatus, user);

  const populated = await findPopulatedTicket(ticket._id);
  return { ticket: populated };
}

async function bulkAction({ ticketIds, action, value }, adminUser) {
  const uniqueIds = [...new Set(ticketIds.map((id) => id.toString()))];

  if (action === 'assign' && (!value || !mongoose.Types.ObjectId.isValid(value))) {
    throw new ApiError(400, 'Select a valid employee for bulk assignment.');
  }
  if (action === 'priority' && !TICKET_PRIORITIES.includes(value)) {
    throw new ApiError(400, 'Select a valid priority for bulk update.');
  }
  if (
    action === 'status' &&
    (!TICKET_STATUSES.includes(value) ||
      value === TICKET_STATUS.RESOLVED ||
      value === TICKET_STATUS.CLOSED)
  ) {
    throw new ApiError(400, 'Bulk status only supports OPEN, ASSIGNED, or IN_PROGRESS.');
  }
  if (action === 'addTags') {
    const clean = normalizeTags(value);
    if (!clean.length) {
      throw new ApiError(400, 'Provide at least one valid tag to add.');
    }
  }

  let updatedCount = 0;
  const skipped = [];

  for (const id of uniqueIds) {
    try {
      if (action === 'assign') {
        await assignTicket(id, value, adminUser);
      } else if (action === 'status') {
        await updateTicketStatus(id, value, adminUser);
      } else if (action === 'priority') {
        await updateTicket(id, { priority: value }, adminUser);
      } else if (action === 'addTags') {
        const existing = await Ticket.findById(id).select('tags isDeleted status');
        if (!existing || existing.isDeleted) {
          throw new ApiError(404, 'Ticket not found or deleted.');
        }
        const merged = [...(existing.tags || []), ...normalizeTags(value)];
        await updateTicketTags(id, merged, adminUser);
      } else if (action === 'softDelete') {
        await deleteTicket(id, adminUser);
      }
      updatedCount += 1;
    } catch (err) {
      skipped.push({ ticketId: id, reason: err.message });
    }
  }

  if (updatedCount === 0 && skipped.length > 0) {
    throw new ApiError(400, skipped[0].reason || 'No selected tickets could be updated.');
  }

  return {
    updatedCount,
    skippedCount: skipped.length,
    skipped,
  };
}

async function backfillMissingSlaDates() {
  const ticketsWithoutSla = await Ticket.find({ slaDueAt: null }).select('_id priority createdAt').lean();
  if (!ticketsWithoutSla.length) {
    return 0;
  }

  const { settings } = await getSettings();
  const hoursMap = settings?.slaHoursByPriority || DEFAULT_SLA_HOURS;

  await Promise.all(
    ticketsWithoutSla.map((ticket) => {
      const hours = Number(hoursMap[ticket.priority]) || DEFAULT_SLA_HOURS[ticket.priority] || 48;
      const baseMs = ticket.createdAt ? new Date(ticket.createdAt).getTime() : Date.now();
      return Ticket.updateOne(
        { _id: ticket._id, slaDueAt: null },
        {
          $set: {
            slaDueAt: new Date(baseMs + hours * 60 * 60 * 1000),
            priorityRank: PRIORITY_RANK[ticket.priority] || PRIORITY_RANK[TICKET_PRIORITY.MEDIUM],
          },
        }
      );
    })
  );

  return ticketsWithoutSla.length;
}

module.exports = {
  assertTicketAccess,
  assertActiveTicket,
  normalizeTags,
  backfillMissingSlaDates,
  createTicket,
  listTickets,
  getTicketDetail,
  updateTicket,
  updateTicketTags,
  updateTicketSla,
  addWatcher,
  removeWatcher,
  deleteTicket,
  restoreTicket,
  assignTicket,
  updateTicketStatus,
  bulkAction,
};

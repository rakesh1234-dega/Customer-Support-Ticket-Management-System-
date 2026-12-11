const mongoose = require('mongoose');
const Comment = require('../models/Comment');
const Ticket = require('../models/Ticket');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { ACTIVITY_ACTIONS, ROLES, TICKET_STATUS } = require('../utils/constants');
const { assertTicketAccess, getIdString } = require('../utils/ticketAccess');
const { logActivity } = require('./activityService');
const { uploadFilesToGridFS } = require('./attachmentService');
const { notifyCommentAdded } = require('./notificationService');

function assertActiveTicketForComment(ticket, user) {
  if (!ticket || (ticket.isDeleted && user?.role !== ROLES.ADMIN)) {
    throw new ApiError(404, 'Support ticket not found.');
  }
  if (ticket.isDeleted) {
    throw new ApiError(400, 'Cannot modify a deleted ticket. Restore it first.');
  }
}

async function resolveMentionedStaff(rawMentions, message, author) {
  if (author.role !== ROLES.EMPLOYEE && author.role !== ROLES.ADMIN) {
    return [];
  }

  let parsedIds = [];
  if (Array.isArray(rawMentions)) {
    parsedIds = rawMentions;
  } else if (typeof rawMentions === 'string' && rawMentions.trim()) {
    try {
      const jsonVal = JSON.parse(rawMentions);
      if (Array.isArray(jsonVal)) parsedIds = jsonVal;
    } catch {
      parsedIds = rawMentions.split(',').map((s) => s.trim());
    }
  }

  const validObjectIds = parsedIds.filter((id) => mongoose.Types.ObjectId.isValid(id));
  const emailMatches = [...String(message || '').matchAll(/@([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g)].map(
    (m) => m[1].toLowerCase()
  );

  if (validObjectIds.length === 0 && emailMatches.length === 0) {
    return [];
  }

  const orQuery = [];
  if (validObjectIds.length) orQuery.push({ _id: { $in: validObjectIds } });
  if (emailMatches.length) orQuery.push({ email: { $in: emailMatches } });

  const mentionedUsers = await User.find({
    $or: orQuery,
    role: { $in: [ROLES.EMPLOYEE, ROLES.ADMIN] },
    isActive: { $ne: false },
    isDeleted: { $ne: true },
  })
    .select('_id')
    .lean();

  return mentionedUsers.map((u) => u._id);
}

async function getComments(ticketId, user) {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket || (ticket.isDeleted && user.role !== ROLES.ADMIN)) {
    throw new ApiError(404, 'Support ticket not found.');
  }

  assertTicketAccess(ticket, user);

  const filter = { ticket: ticket._id, isDeleted: { $ne: true } };
  if (user.role === ROLES.CUSTOMER) {
    filter.isInternal = { $ne: true };
  }

  const comments = await Comment.find(filter)
    .populate('user', 'name email role')
    .populate('mentions', 'name email role')
    .populate('attachments.uploadedBy', 'name role')
    .sort({ createdAt: 1 })
    .lean();

  return { comments };
}

async function addComment(ticketId, payload, files = [], user) {
  const message = typeof payload === 'string' ? payload : payload?.message;
  const rawInternal = typeof payload === 'object' ? payload?.isInternal : false;
  const isInternal = rawInternal === true || rawInternal === 'true';
  const rawMentions = typeof payload === 'object' ? payload?.mentions : undefined;

  const ticket = await Ticket.findById(ticketId);
  assertActiveTicketForComment(ticket, user);
  assertTicketAccess(ticket, user);

  if (ticket.status === TICKET_STATUS.CLOSED) {
    throw new ApiError(400, 'Comments cannot be added to a closed ticket.');
  }

  if (isInternal && user.role === ROLES.CUSTOMER) {
    throw new ApiError(403, 'Customers cannot post internal team notes.');
  }

  const mentionIds = await resolveMentionedStaff(rawMentions, message, user);

  const comment = new Comment({
    ticket: ticket._id,
    user: user._id,
    message: String(message || '').trim(),
    isInternal,
    mentions: mentionIds,
  });

  if (files && files.length > 0) {
    comment.attachments = await uploadFilesToGridFS(files, {
      ticketId: ticket._id,
      commentId: comment._id,
      uploadedBy: user._id,
      isInternal,
    });
  }

  await comment.save();

  let ticketDirty = false;
  if (!isInternal && (user.role === ROLES.EMPLOYEE || user.role === ROLES.ADMIN) && !ticket.firstResponseAt) {
    ticket.firstResponseAt = new Date();
    ticketDirty = true;
  }

  if (mentionIds.length > 0) {
    const existingWatcherIds = new Set((ticket.watchers || []).map((w) => getIdString(w)));
    const assignedId = getIdString(ticket.assignedTo);
    for (const mId of mentionIds) {
      const mStr = mId.toString();
      if (mStr !== assignedId && !existingWatcherIds.has(mStr)) {
        ticket.watchers.push(mId);
        existingWatcherIds.add(mStr);
        ticketDirty = true;
      }
    }
  }

  if (ticketDirty) {
    await ticket.save();
  }

  await logActivity({
    ticketId: ticket._id,
    performedBy: user._id,
    action: ACTIVITY_ACTIONS.COMMENT_ADDED,
    newValue: isInternal ? 'Internal team note added' : null,
    isInternal,
  });

  await notifyCommentAdded(ticket, comment, user, mentionIds);

  const populated = await Comment.findById(comment._id)
    .populate('user', 'name email role')
    .populate('mentions', 'name email role')
    .populate('attachments.uploadedBy', 'name role')
    .lean();

  return { comment: populated };
}

async function editComment(ticketId, commentId, message, user) {
  const ticket = await Ticket.findById(ticketId);
  assertActiveTicketForComment(ticket, user);
  assertTicketAccess(ticket, user);

  if (ticket.status === TICKET_STATUS.CLOSED) {
    throw new ApiError(400, 'Comments cannot be edited on a closed ticket.');
  }

  const comment = await Comment.findOne({
    _id: commentId,
    ticket: ticket._id,
    isDeleted: { $ne: true },
  });

  if (!comment) {
    throw new ApiError(404, 'Comment not found.');
  }

  if (comment.user.toString() !== user._id.toString()) {
    throw new ApiError(403, 'You can only edit your own comments.');
  }

  comment.message = String(message || '').trim();
  comment.editedAt = new Date();
  await comment.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: user._id,
    action: ACTIVITY_ACTIONS.COMMENT_EDITED,
    isInternal: comment.isInternal,
  });

  const populated = await Comment.findById(comment._id)
    .populate('user', 'name email role')
    .populate('mentions', 'name email role')
    .populate('attachments.uploadedBy', 'name role')
    .lean();

  return { comment: populated };
}

async function deleteComment(ticketId, commentId, user) {
  const ticket = await Ticket.findById(ticketId);
  assertActiveTicketForComment(ticket, user);
  assertTicketAccess(ticket, user);

  if (ticket.status === TICKET_STATUS.CLOSED && user.role !== ROLES.ADMIN) {
    throw new ApiError(400, 'Comments cannot be deleted on a closed ticket.');
  }

  const comment = await Comment.findOne({
    _id: commentId,
    ticket: ticket._id,
    isDeleted: { $ne: true },
  });

  if (!comment) {
    throw new ApiError(404, 'Comment not found.');
  }

  const isAuthor = comment.user.toString() === user._id.toString();
  if (!isAuthor && user.role !== ROLES.ADMIN) {
    throw new ApiError(403, 'You can only delete your own comments.');
  }

  comment.isDeleted = true;
  comment.deletedAt = new Date();
  comment.deletedBy = user._id;
  await comment.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: user._id,
    action: ACTIVITY_ACTIONS.COMMENT_DELETED,
    isInternal: comment.isInternal,
  });

  return { commentId: comment._id };
}

module.exports = {
  getComments,
  addComment,
  editComment,
  deleteComment,
};

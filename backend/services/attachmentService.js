const path = require('path');
const { Readable } = require('stream');
const mongoose = require('mongoose');
const Comment = require('../models/Comment');
const Ticket = require('../models/Ticket');
const ApiError = require('../utils/ApiError');
const { ACTIVITY_ACTIONS, ATTACHMENT_CONFIG, ROLES, TICKET_STATUS } = require('../utils/constants');
const { assertTicketAccess } = require('../utils/ticketAccess');
const { logActivity } = require('./activityService');

const BUCKET_NAME = 'attachments';

function getBucket() {
  if (!mongoose.connection?.db) {
    throw new ApiError(500, 'Database connection is not ready for file storage.');
  }
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: BUCKET_NAME });
}

function sanitizeFilename(originalName) {
  const base = path.basename(String(originalName || 'attachment')).replace(/[^\w.\-() ]+/g, '_');
  return base.slice(0, 180) || 'attachment';
}

function assertTicketAccessForAttachment(ticket, user) {
  try {
    assertTicketAccess(ticket, user);
  } catch (_err) {
    throw new ApiError(403, 'You are not authorized to access attachments for this ticket.');
  }
}

async function uploadSingleFile(bucket, file, metadata) {
  const filename = sanitizeFilename(file.originalname);
  return new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(filename, {
      metadata: {
        ...metadata,
        mimeType: file.mimetype,
        size: file.size,
      },
    });

    Readable.from(file.buffer)
      .pipe(uploadStream)
      .on('error', reject)
      .on('finish', () => {
        resolve({
          fileId: uploadStream.id,
          filename,
          mimeType: file.mimetype,
          size: file.size,
          uploadedBy: metadata.uploadedBy,
          uploadedAt: new Date(),
        });
      });
  });
}

async function uploadFilesToGridFS(files, { ticketId, commentId = null, uploadedBy, isInternal = false }) {
  if (!files || files.length === 0) return [];
  const bucket = getBucket();
  const uploaded = [];
  for (const file of files) {
    const record = await uploadSingleFile(bucket, file, {
      ticketId: new mongoose.Types.ObjectId(ticketId),
      commentId: commentId ? new mongoose.Types.ObjectId(commentId) : null,
      uploadedBy: new mongoose.Types.ObjectId(uploadedBy),
      isInternal: Boolean(isInternal),
    });
    uploaded.push(record);
  }
  return uploaded;
}

async function deleteGridFSFile(fileId) {
  try {
    const bucket = getBucket();
    await bucket.delete(new mongoose.Types.ObjectId(fileId));
  } catch (err) {
    if (!/File not found|FileNotFound/i.test(err.message || '')) {
      throw err;
    }
  }
}

async function addTicketAttachments(ticketId, files, user) {
  if (!files || files.length === 0) {
    throw new ApiError(400, 'Please select at least one file to upload.');
  }

  const ticket = await Ticket.findById(ticketId);
  if (!ticket || (ticket.isDeleted && user.role !== ROLES.ADMIN)) {
    throw new ApiError(404, 'Support ticket not found.');
  }
  if (ticket.isDeleted) {
    throw new ApiError(400, 'Cannot modify a deleted ticket. Restore it first.');
  }

  assertTicketAccessForAttachment(ticket, user);

  if (ticket.status === TICKET_STATUS.CLOSED) {
    throw new ApiError(400, 'Cannot add attachments to a closed ticket.');
  }

  if ((ticket.attachments?.length || 0) + files.length > ATTACHMENT_CONFIG.MAX_TOTAL_PER_TICKET) {
    throw new ApiError(
      400,
      `A ticket can hold at most ${ATTACHMENT_CONFIG.MAX_TOTAL_PER_TICKET} direct attachments.`
    );
  }

  const uploaded = await uploadFilesToGridFS(files, {
    ticketId: ticket._id,
    uploadedBy: user._id,
    isInternal: false,
  });

  ticket.attachments.push(...uploaded);
  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: user._id,
    action: ACTIVITY_ACTIONS.ATTACHMENT_ADDED,
    newValue: uploaded.map((item) => item.filename).join(', '),
  });

  const populated = await Ticket.findById(ticket._id)
    .populate('createdBy', 'name email phone')
    .populate('assignedTo', 'name email')
    .populate('attachments.uploadedBy', 'name role');

  return { ticket: populated, attachments: uploaded };
}

async function removeTicketAttachment(ticketId, fileId, user) {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket || (ticket.isDeleted && user.role !== ROLES.ADMIN)) {
    throw new ApiError(404, 'Support ticket not found.');
  }
  if (ticket.isDeleted) {
    throw new ApiError(400, 'Cannot modify a deleted ticket. Restore it first.');
  }

  assertTicketAccessForAttachment(ticket, user);

  if (ticket.status === TICKET_STATUS.CLOSED && user.role !== ROLES.ADMIN) {
    throw new ApiError(400, 'Attachments cannot be removed from a closed ticket.');
  }

  const targetIndex = (ticket.attachments || []).findIndex(
    (att) => att.fileId.toString() === fileId.toString()
  );
  if (targetIndex === -1) {
    throw new ApiError(404, 'Attachment not found on this ticket.');
  }

  const target = ticket.attachments[targetIndex];
  const isUploader = target.uploadedBy.toString() === user._id.toString();
  if (user.role !== ROLES.ADMIN && !isUploader) {
    throw new ApiError(403, 'You can only remove attachments you uploaded.');
  }

  ticket.attachments.splice(targetIndex, 1);
  await ticket.save();
  await deleteGridFSFile(fileId);

  await logActivity({
    ticketId: ticket._id,
    performedBy: user._id,
    action: ACTIVITY_ACTIONS.ATTACHMENT_REMOVED,
    previousValue: target.filename,
  });

  return { fileId };
}

async function streamAttachment(fileId, user, { download = false } = {}, res) {
  if (!mongoose.Types.ObjectId.isValid(fileId)) {
    throw new ApiError(400, 'Invalid attachment ID.');
  }

  const objectId = new mongoose.Types.ObjectId(fileId);
  const bucket = getBucket();
  const files = await bucket.find({ _id: objectId }).toArray();
  const fileDoc = files[0];

  if (!fileDoc) {
    throw new ApiError(404, 'Attachment file not found.');
  }

  const meta = fileDoc.metadata || {};
  if (!meta.ticketId) {
    throw new ApiError(404, 'Attachment metadata is missing.');
  }

  const ticket = await Ticket.findById(meta.ticketId);
  if (!ticket || (ticket.isDeleted && user.role !== ROLES.ADMIN)) {
    throw new ApiError(404, 'Support ticket not found.');
  }

  assertTicketAccessForAttachment(ticket, user);

  if (meta.isInternal && user.role === ROLES.CUSTOMER) {
    throw new ApiError(403, 'You are not authorized to access internal attachments.');
  }

  if (meta.commentId) {
    const comment = await Comment.findById(meta.commentId).select('isDeleted isInternal');
    if (!comment || (comment.isDeleted && user.role !== ROLES.ADMIN)) {
      throw new ApiError(404, 'Attachment comment no longer exists.');
    }
    if (comment.isInternal && user.role === ROLES.CUSTOMER) {
      throw new ApiError(403, 'You are not authorized to access internal attachments.');
    }
  }

  const safeName = sanitizeFilename(fileDoc.filename).replace(/"/g, '');
  const mimeType = meta.mimeType || 'application/octet-stream';
  const disposition = download ? 'attachment' : 'inline';

  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, max-age=300');

  const downloadStream = bucket.openDownloadStream(objectId);
  downloadStream.on('error', () => {
    if (!res.headersSent) {
      res.status(404).json({ success: false, message: 'Failed to read attachment stream.' });
    } else {
      res.end();
    }
  });
  downloadStream.pipe(res);
}

module.exports = {
  uploadFilesToGridFS,
  deleteGridFSFile,
  addTicketAttachments,
  removeTicketAttachment,
  streamAttachment,
};

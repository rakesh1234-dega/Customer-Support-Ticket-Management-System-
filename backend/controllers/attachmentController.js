const attachmentService = require('../services/attachmentService');
const { sendSuccess } = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const uploadTicketAttachments = asyncHandler(async (req, res) => {
  const data = await attachmentService.addTicketAttachments(req.params.id, req.files, req.user);
  return sendSuccess(res, 201, 'Attachment(s) uploaded successfully.', data);
});

const deleteTicketAttachment = asyncHandler(async (req, res) => {
  const data = await attachmentService.removeTicketAttachment(
    req.params.id,
    req.params.fileId,
    req.user
  );
  return sendSuccess(res, 200, 'Attachment removed successfully.', data);
});

const downloadAttachment = asyncHandler(async (req, res) => {
  const download = req.query.download === 'true';
  await attachmentService.streamAttachment(req.params.fileId, req.user, { download }, res);
});

module.exports = {
  uploadTicketAttachments,
  deleteTicketAttachment,
  downloadAttachment,
};

const express = require('express');
const attachmentController = require('../controllers/attachmentController');
const commentController = require('../controllers/commentController');
const resolutionController = require('../controllers/resolutionController');
const ticketController = require('../controllers/ticketController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { uploadAttachments, uploadOptionalAttachments } = require('../middleware/uploadMiddleware');
const { handleValidation, validateObjectId } = require('../middleware/validateMiddleware');
const { ROLES } = require('../utils/constants');
const {
  assignTicketRules,
  bulkActionRules,
  closeTicketRules,
  commentRules,
  createTicketRules,
  ratingRules,
  reasonRules,
  resolutionRules,
  slaRules,
  statusUpdateRules,
  tagsRules,
  updateTicketRules,
} = require('../validators/ticketValidator');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .post(
    authorize(ROLES.CUSTOMER),
    uploadOptionalAttachments,
    createTicketRules,
    handleValidation,
    ticketController.createTicket
  )
  .get(ticketController.getTickets);

router.post(
  '/bulk',
  authorize(ROLES.ADMIN),
  bulkActionRules,
  handleValidation,
  ticketController.bulkAction
);

router
  .route('/:id')
  .get(validateObjectId('id'), ticketController.getTicketById)
  .put(
    validateObjectId('id'),
    authorize(ROLES.CUSTOMER, ROLES.ADMIN),
    updateTicketRules,
    handleValidation,
    ticketController.updateTicket
  )
  .delete(
    validateObjectId('id'),
    authorize(ROLES.CUSTOMER, ROLES.ADMIN),
    ticketController.deleteTicket
  );

router.post(
  '/:id/restore',
  validateObjectId('id'),
  authorize(ROLES.ADMIN),
  ticketController.restoreTicket
);

router.put(
  '/:id/tags',
  validateObjectId('id'),
  tagsRules,
  handleValidation,
  ticketController.updateTags
);

router.put(
  '/:id/sla',
  validateObjectId('id'),
  authorize(ROLES.ADMIN),
  slaRules,
  handleValidation,
  ticketController.updateSla
);

router.post(
  '/:id/watchers',
  validateObjectId('id'),
  ticketController.addWatcher
);

router.delete(
  '/:id/watchers',
  validateObjectId('id'),
  ticketController.removeWatcher
);

router.delete(
  '/:id/watchers/:userId',
  validateObjectId('id'),
  validateObjectId('userId'),
  ticketController.removeWatcher
);

router.post(
  '/:id/attachments',
  validateObjectId('id'),
  uploadAttachments,
  attachmentController.uploadTicketAttachments
);

router.delete(
  '/:id/attachments/:fileId',
  validateObjectId('id'),
  validateObjectId('fileId'),
  attachmentController.deleteTicketAttachment
);

router.put(
  '/:id/assign',
  validateObjectId('id'),
  authorize(ROLES.ADMIN),
  assignTicketRules,
  handleValidation,
  ticketController.assignTicket
);

router.put(
  '/:id/status',
  validateObjectId('id'),
  authorize(ROLES.EMPLOYEE, ROLES.ADMIN),
  statusUpdateRules,
  handleValidation,
  ticketController.updateTicketStatus
);

router
  .route('/:id/comments')
  .get(validateObjectId('id'), commentController.getComments)
  .post(
    validateObjectId('id'),
    uploadOptionalAttachments,
    commentRules,
    handleValidation,
    commentController.addComment
  );

router
  .route('/:id/comments/:commentId')
  .put(
    validateObjectId('id'),
    validateObjectId('commentId'),
    commentRules,
    handleValidation,
    commentController.editComment
  )
  .delete(
    validateObjectId('id'),
    validateObjectId('commentId'),
    commentController.deleteComment
  );

router.post(
  '/:id/resolve',
  validateObjectId('id'),
  authorize(ROLES.EMPLOYEE),
  resolutionRules,
  handleValidation,
  resolutionController.resolveTicket
);

router.post(
  '/:id/reject-resolution',
  validateObjectId('id'),
  authorize(ROLES.CUSTOMER),
  reasonRules,
  handleValidation,
  resolutionController.rejectResolution
);

router.post(
  '/:id/close',
  validateObjectId('id'),
  authorize(ROLES.CUSTOMER),
  closeTicketRules,
  handleValidation,
  resolutionController.closeTicket
);

router.post(
  '/:id/rating',
  validateObjectId('id'),
  authorize(ROLES.CUSTOMER),
  ratingRules,
  handleValidation,
  resolutionController.rateTicket
);

router.post(
  '/:id/reopen',
  validateObjectId('id'),
  authorize(ROLES.CUSTOMER, ROLES.ADMIN),
  reasonRules,
  handleValidation,
  resolutionController.reopenTicket
);

module.exports = router;

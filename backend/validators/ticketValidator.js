const { body } = require('express-validator');
const {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} = require('../utils/constants');

const createTicketRules = [
  body('subject')
    .trim()
    .isLength({ min: 5, max: 150 })
    .withMessage('Subject must be between 5 and 150 characters.'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 5000 })
    .withMessage('Description must be between 10 and 5000 characters.'),
  body('category')
    .isString()
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage('Please select a valid ticket category.'),
  body('priority')
    .optional()
    .isIn(TICKET_PRIORITIES)
    .withMessage('Please select a valid ticket priority.'),
];

const updateTicketRules = [
  body('subject')
    .optional()
    .trim()
    .isLength({ min: 5, max: 150 })
    .withMessage('Subject must be between 5 and 150 characters.'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 10, max: 5000 })
    .withMessage('Description must be between 10 and 5000 characters.'),
  body('category')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage('Please select a valid ticket category.'),
  body('priority')
    .optional()
    .isIn(TICKET_PRIORITIES)
    .withMessage('Please select a valid ticket priority.'),
];

const assignTicketRules = [
  body('assignedTo')
    .isMongoId()
    .withMessage('Please provide a valid support employee ID.'),
];

const statusUpdateRules = [
  body('status')
    .isIn(TICKET_STATUSES)
    .withMessage('Invalid ticket status.'),
];

const commentRules = [
  body('message')
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage('Comment message must be between 1 and 2000 characters.'),
  body('isInternal')
    .optional()
    .isBoolean()
    .withMessage('isInternal must be a boolean.'),
];

const resolutionRules = [
  body('solution')
    .trim()
    .isLength({ min: 10, max: 5000 })
    .withMessage('Resolution details must be between 10 and 5000 characters.'),
];

const reasonRules = [
  body('reason')
    .trim()
    .isLength({ min: 5, max: 1000 })
    .withMessage('Please provide a reason (between 5 and 1000 characters).'),
];

const closeTicketRules = [
  body('rating')
    .optional({ values: 'falsy' })
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be an integer between 1 and 5.')
    .toInt(),
  body('feedback')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Feedback cannot exceed 1000 characters.'),
];

const ratingRules = [
  body('rating')
    .isInt({ min: 1, max: 5 })
    .withMessage('Please select a rating between 1 and 5 stars.')
    .toInt(),
  body('feedback')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Feedback cannot exceed 1000 characters.'),
];

const tagsRules = [
  body('tags')
    .custom((val) => Array.isArray(val) || typeof val === 'string')
    .withMessage('Tags must be an array or comma-separated string.'),
];

const slaRules = [
  body('resetToAuto').optional().isBoolean().withMessage('resetToAuto must be a boolean.'),
  body('slaDueAt')
    .optional({ values: 'falsy' })
    .isISO8601()
    .withMessage('Please provide a valid ISO date/time for SLA due date.'),
];

const bulkActionRules = [
  body('ticketIds')
    .isArray({ min: 1, max: 50 })
    .withMessage('Select between 1 and 50 tickets for bulk actions.'),
  body('ticketIds.*').isMongoId().withMessage('Each ticket ID must be valid.'),
  body('action')
    .isIn(['assign', 'status', 'priority', 'addTags', 'softDelete'])
    .withMessage('Unsupported bulk action.'),
];

module.exports = {
  createTicketRules,
  updateTicketRules,
  assignTicketRules,
  statusUpdateRules,
  commentRules,
  resolutionRules,
  reasonRules,
  closeTicketRules,
  ratingRules,
  tagsRules,
  slaRules,
  bulkActionRules,
};

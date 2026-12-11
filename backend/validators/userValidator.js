const { body } = require('express-validator');
const { ROLES } = require('../utils/constants');
const { strongPasswordRule } = require('./commonRules');

const createEmployeeRules = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters.'),
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .toLowerCase(),
  strongPasswordRule('password', 'Password'),
  body('phone')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ min: 7, max: 20 })
    .withMessage('Phone number must be between 7 and 20 characters.'),
];

const updateUserRules = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters.'),
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .toLowerCase(),
  body('phone')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 20 })
    .withMessage('Phone number cannot exceed 20 characters.'),
  body('role')
    .optional()
    .isIn(Object.values(ROLES))
    .withMessage('Role must be customer, employee, or admin.'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean.'),
];

const adminResetPasswordRules = [strongPasswordRule('newPassword', 'New password')];

module.exports = {
  createEmployeeRules,
  updateUserRules,
  adminResetPasswordRules,
};

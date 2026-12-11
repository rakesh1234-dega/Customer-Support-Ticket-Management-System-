const express = require('express');
const userController = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { handleValidation, validateObjectId } = require('../middleware/validateMiddleware');
const { ROLES } = require('../utils/constants');
const {
  adminResetPasswordRules,
  createEmployeeRules,
  updateUserRules,
} = require('../validators/userValidator');

const router = express.Router();

router.get(
  '/mentionable',
  protect,
  authorize(ROLES.EMPLOYEE, ROLES.ADMIN),
  userController.getMentionableStaff
);

router.use(protect, authorize(ROLES.ADMIN));

router.get('/', userController.getUsers);

router
  .route('/employees')
  .get(userController.getEmployees)
  .post(createEmployeeRules, handleValidation, userController.createEmployee);

router
  .route('/:id')
  .get(validateObjectId('id'), userController.getUserById)
  .put(
    validateObjectId('id'),
    updateUserRules,
    handleValidation,
    userController.updateUser
  )
  .delete(validateObjectId('id'), userController.deleteUser);

router.put(
  '/:id/reset-password',
  validateObjectId('id'),
  adminResetPasswordRules,
  handleValidation,
  userController.resetUserPassword
);

router.post(
  '/:id/restore',
  validateObjectId('id'),
  userController.restoreUser
);

module.exports = router;

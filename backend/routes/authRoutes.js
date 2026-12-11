const express = require('express');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const {
  forgotPasswordRateLimiter,
  loginRateLimiter,
} = require('../middleware/rateLimitMiddleware');
const { handleValidation } = require('../middleware/validateMiddleware');
const {
  changePasswordRules,
  forgotPasswordRules,
  loginRules,
  registerRules,
  updateProfileRules,
} = require('../validators/authValidator');

const router = express.Router();

router.post('/register', registerRules, handleValidation, authController.register);
router.post('/login', loginRateLimiter, loginRules, handleValidation, authController.login);
router.post(
  '/forgot-password',
  forgotPasswordRateLimiter,
  forgotPasswordRules,
  handleValidation,
  authController.forgotPassword
);
router.get('/me', protect, authController.getMe);
router.put('/me', protect, updateProfileRules, handleValidation, authController.updateMe);
router.put(
  '/change-password',
  protect,
  changePasswordRules,
  handleValidation,
  authController.changePassword
);

module.exports = router;

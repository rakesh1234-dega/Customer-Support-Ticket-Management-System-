const { rateLimit } = require('express-rate-limit');
const ApiError = require('../utils/ApiError');

function createAuthRateLimiter({ windowMs, limit, message }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip(req) {
      return process.env.NODE_ENV === 'test' && req.headers['x-test-rate-limit'] !== '1';
    },
    handler(_req, _res, next) {
      next(new ApiError(429, message));
    },
  });
}

const loginRateLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Too many login attempts from this IP. Please try again in 15 minutes.',
});

const forgotPasswordRateLimiter = createAuthRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  message: 'Too many password reset attempts. Please try again in 15 minutes.',
});

module.exports = {
  createAuthRateLimiter,
  loginRateLimiter,
  forgotPasswordRateLimiter,
};

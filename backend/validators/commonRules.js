const { body } = require('express-validator');
const { STRONG_PASSWORD_MESSAGE, STRONG_PASSWORD_REGEX } = require('../utils/constants');

function strongPasswordRule(field = 'password', label = 'Password') {
  return body(field)
    .isString()
    .withMessage(`${label} is required.`)
    .matches(STRONG_PASSWORD_REGEX)
    .withMessage(STRONG_PASSWORD_MESSAGE);
}

module.exports = { strongPasswordRule };

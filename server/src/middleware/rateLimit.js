const rateLimit = require('express-rate-limit');

const tooMany = (message) => ({ success: false, message });

// General limit for the whole API
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany('Too many requests. Please try again later.'),
});

// Strict limit for login/register to block brute force.
// Successful logins are not counted.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany('Too many attempts. Please try again in 15 minutes.'),
});

module.exports = { apiLimiter, authLimiter };

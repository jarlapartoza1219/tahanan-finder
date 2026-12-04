const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { COOKIE_NAME } = require('../utils/token');

// Requires a valid login. Sets req.user.
async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null;

  const token = req.cookies?.[COOKIE_NAME] || bearerToken;
  if (!token) throw new AppError('Please log in to continue.', 401);

  let payload;
  try {
    payload = jwt.verify(token, env.jwt.secret, { algorithms: ['HS256'] });
  } catch {
    throw new AppError('Session expired or invalid. Please log in again.', 401);
  }

  // Re-check the database so a deactivated user or changed role takes effect immediately
  const [rows] = await pool.query(
    'SELECT id, full_name, email, role, user_type, is_active FROM users WHERE id = ?',
    [payload.id]
  );
  const user = rows[0];
  if (!user || !user.is_active) throw new AppError('Account not available.', 401);

  req.user = user;
  next();
}

// Usage: router.get('/x', authenticate, authorize('admin'), handler)
function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new AppError('You do not have permission to do that.', 403);
    }
    next();
  };
}

module.exports = { authenticate, authorize };
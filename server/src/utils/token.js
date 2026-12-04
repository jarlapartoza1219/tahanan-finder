const jwt = require('jsonwebtoken');
const env = require('../config/env');

const COOKIE_NAME = 'token';

// The cookie lives as long as the JWT (1 day by default)
function cookieOptions() {
  return {
    httpOnly: true,                                // JavaScript in the browser cannot read it (blocks XSS theft)
    secure: env.isProduction,                      // HTTPS only in production (required when sameSite is 'none')
    sameSite: env.isProduction ? 'none' : 'lax',   // 'none' allows cross-site cookies between Vercel and Render
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  };
}

function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, env.jwt.secret, {
    expiresIn: env.jwt.expiresIn,
    algorithm: 'HS256',
  });
}

module.exports = { COOKIE_NAME, cookieOptions, signToken };
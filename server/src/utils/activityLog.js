const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const env = require('../config/env');
const { COOKIE_NAME } = require('./token');

// The vocabulary of the log. The admin filters and the report use these lists.
const ENTITIES = ['user', 'room', 'application', 'tenant', 'payment', 'report', 'setting'];
const ACTIONS = [
  'login', 'login_failed', 'logout', 'register',
  'create', 'update', 'delete',
  'submit', 'approve', 'decline', 'move_in', 'move_out',
  'mark_paid', 'generate', 'export',
];

const cleanIp = (ip) => (ip || '').replace(/^::ffff:/, '').slice(0, 45) || null;

// Writes one row to the activity log.
//   await logActivity(req, { action: 'create', entity: 'room', entityId: 5, description: '...' })
// The actor is req.user by default. Pass a user (or null) as the third argument when
// nobody is authenticated yet (login, register, failed login).
// A logging problem must NEVER break the real action, so errors are only printed.
async function logActivity(req, { action, entity, entityId = null, description }, actor = req.user) {
  try {
    await pool.query(
      `INSERT INTO activity_logs (user_id, user_name, user_role, action, entity, entity_id, description, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        actor?.id ?? null, actor?.full_name ?? null, actor?.role ?? null,
        action, entity, entityId, String(description).slice(0, 255), cleanIp(req.ip),
      ]
    );
  } catch (err) {
    console.error('Could not write the activity log:', err.message);
  }
}

// For logout, which does not require a valid login: find out who it is, if we can.
async function whoIsLoggedIn(req) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.jwt.secret, { algorithms: ['HS256'] });
    const [rows] = await pool.query('SELECT id, full_name, role FROM users WHERE id = ?', [payload.id]);
    return rows[0] || null;
  } catch {
    return null;
  }
}

module.exports = { logActivity, whoIsLoggedIn, ENTITIES, ACTIONS };

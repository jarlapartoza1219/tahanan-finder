const bcrypt = require('bcrypt');
const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { logActivity } = require('../utils/activityLog');
const { parseId, oneOf, str, paging, pageInfo } = require('../utils/query');

// Never select password_hash
const COLS = 'id, full_name, email, phone, role, user_type, is_active, created_at';

async function findUser(id) {
  const [rows] = await pool.query(`SELECT ${COLS} FROM users WHERE id = ?`, [id]);
  if (!rows[0]) throw new AppError('User not found.', 404);
  return rows[0];
}

async function listUsers(req, res) {
  const p = paging(req.query);
  const where = [];
  const params = [];

  const role = oneOf(req.query.role, ['admin', 'user']);
  if (role) { where.push('role = ?'); params.push(role); }
  if (req.query.is_active === '0' || req.query.is_active === '1') {
    where.push('is_active = ?'); params.push(Number(req.query.is_active));
  }
  const q = str(req.query.q);
  if (q) { where.push('(full_name LIKE ? OR email LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM users ${clause}`, params);
  const [rows] = await pool.query(
    `SELECT ${COLS} FROM users ${clause} ORDER BY id DESC LIMIT ? OFFSET ?`, [...params, p.limit, p.offset]
  );
  res.json({ success: true, data: rows, pagination: pageInfo(p, total) });
}

async function getUser(req, res) {
  res.json({ success: true, data: await findUser(parseId(req.params.id)) });
}

// Admin can create users of either role (public sign-up can only create 'user')
async function createUser(req, res) {
  const { full_name, email, password, phone, role, user_type } = req.body;
  const hash = await bcrypt.hash(password, 12);
  const [result] = await pool.query(
    `INSERT INTO users (full_name, email, password_hash, phone, role, user_type)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [full_name, email, hash, phone || null, role, role === 'admin' ? null : user_type || null]
  );
  await logActivity(req, {
    action: 'create', entity: 'user', entityId: result.insertId,
    description: `Created ${role === 'admin' ? 'an admin' : 'a user'} account for ${full_name} (${email})`,
  });
  res.status(201).json({ success: true, data: await findUser(result.insertId) });
}

async function updateUser(req, res) {
  const id = parseId(req.params.id);
  const before = await findUser(id);
  const { full_name, phone, role, user_type, is_active, password } = req.body;

  if (id === req.user.id && (role !== 'admin' || !is_active)) {
    throw new AppError('You cannot remove your own admin access or deactivate yourself.', 400);
  }

  const fields = {
    full_name,
    phone: phone || null,
    role,
    user_type: role === 'admin' ? null : user_type || null,
    is_active: is_active ? 1 : 0,
  };
  if (password) fields.password_hash = await bcrypt.hash(password, 12);

  await pool.query('UPDATE users SET ? WHERE id = ?', [fields, id]);

  // Never write the password itself, only the fact that it was reset
  const changes = [];
  if (full_name !== before.full_name) changes.push(`name "${before.full_name}" -> "${full_name}"`);
  if (role !== before.role) changes.push(`role ${before.role} -> ${role}`);
  if (Boolean(is_active) !== Boolean(before.is_active)) changes.push(is_active ? 'account activated' : 'account deactivated');
  if (password) changes.push('password reset');
  await logActivity(req, {
    action: 'update', entity: 'user', entityId: id,
    description: `Updated the account of ${full_name}${changes.length ? `: ${changes.join(', ')}` : ''}`,
  });
  res.json({ success: true, data: await findUser(id) });
}

async function deleteUser(req, res) {
  const id = parseId(req.params.id);
  if (id === req.user.id) throw new AppError('You cannot delete your own account.', 400);
  const target = await findUser(id);

  // Blocked with 409 if the user has a tenant record. Deactivate instead in that case.
  await pool.query('DELETE FROM users WHERE id = ?', [id]);
  await logActivity(req, {
    action: 'delete', entity: 'user', entityId: id,
    description: `Deleted the account of ${target.full_name} (${target.email})`,
  });
  res.json({ success: true, message: 'User deleted.' });
}

module.exports = { listUsers, getUser, createUser, updateUser, deleteUser };

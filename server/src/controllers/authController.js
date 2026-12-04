const bcrypt = require('bcrypt');
const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { logActivity, whoIsLoggedIn } = require('../utils/activityLog');
const { COOKIE_NAME, cookieOptions, signToken } = require('../utils/token');

const SALT_ROUNDS = 12;
// Used when the email does not exist, so login takes the same time either way
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', SALT_ROUNDS);

const publicUser = (u) => ({
  id: u.id,
  full_name: u.full_name,
  email: u.email,
  phone: u.phone ?? null,
  role: u.role,
  user_type: u.user_type ?? null,
});

async function register(req, res) {
  const { full_name, email, password, phone, user_type } = req.body;
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  let result;
  try {
    // Role is hard-coded to 'user'. Public sign-up can never create an admin.
    [result] = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, phone, role, user_type)
       VALUES (?, ?, ?, ?, 'user', ?)`,
      [full_name, email, passwordHash, phone ?? null, user_type]
    );
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      throw new AppError('That email is already registered.', 409);
    }
    throw err;
  }

  const user = { id: result.insertId, full_name, email, phone, role: 'user', user_type };
  const token = signToken(user);
  res.cookie(COOKIE_NAME, token, cookieOptions());
  await logActivity(req, {
    action: 'register', entity: 'user', entityId: user.id,
    description: `${full_name} created an account (${user_type})`,
  }, user);
  res.status(201).json({ success: true, token, user: publicUser(user) });
}

async function login(req, res) {
  const { email, password } = req.body;

  const [rows] = await pool.query(
    `SELECT id, full_name, email, phone, password_hash, role, user_type, is_active
     FROM users WHERE email = ?`,
    [email]
  );
  const user = rows[0];

  const passwordOk = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);

  // One generic message for every failure, so attackers learn nothing
  if (!user || !passwordOk || !user.is_active) {
    // The log is for the owner, so it can say more than the screen does
    await logActivity(req, {
      action: 'login_failed', entity: 'user', entityId: user?.id ?? null,
      description: `Failed login attempt for ${email}${user && !user.is_active ? ' (account is deactivated)' : ''}`,
    }, null);
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signToken(user);
  res.cookie(COOKIE_NAME, token, cookieOptions());
  await logActivity(req, {
    action: 'login', entity: 'user', entityId: user.id, description: `${user.full_name} logged in`,
  }, user);
  res.json({ success: true, token, user: publicUser(user) });
}

async function logout(req, res) {
  const who = await whoIsLoggedIn(req);
  if (who) {
    await logActivity(req, {
      action: 'logout', entity: 'user', entityId: who.id, description: `${who.full_name} logged out`,
    }, who);
  }
  const { maxAge, ...options } = cookieOptions();
  res.clearCookie(COOKIE_NAME, options);
  res.json({ success: true, message: 'Logged out.' });
}

function me(req, res) {
  res.json({ success: true, user: publicUser(req.user) });
}

module.exports = { register, login, logout, me };
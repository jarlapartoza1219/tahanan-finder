const bcrypt = require('bcrypt');
const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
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
  res.cookie(COOKIE_NAME, signToken(user), cookieOptions());
  res.status(201).json({ success: true, user: publicUser(user) });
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
    throw new AppError('Invalid email or password.', 401);
  }

  res.cookie(COOKIE_NAME, signToken(user), cookieOptions());
  res.json({ success: true, user: publicUser(user) });
}

function logout(req, res) {
  const { maxAge, ...options } = cookieOptions();
  res.clearCookie(COOKIE_NAME, options);
  res.json({ success: true, message: 'Logged out.' });
}

function me(req, res) {
  res.json({ success: true, user: publicUser(req.user) });
}

module.exports = { register, login, logout, me };

// Usage (from the server folder):
//   node scripts/createAdmin.js "Admin Name" admin@tahanan.test "StrongPass123"
const bcrypt = require('bcrypt');
const { pool } = require('../src/config/db');

async function main() {
  const [name, email, password] = process.argv.slice(2);

  if (!name || !email || !password || password.length < 8) {
    console.error('Usage: node scripts/createAdmin.js "Full Name" email "Password (8+ chars)"');
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role, user_type)
     VALUES (?, ?, ?, 'admin', NULL)`,
    [name, email.toLowerCase(), hash]
  );
  console.log(`Admin created: ${email}`);
}

main()
  .catch((err) => {
    console.error(err.code === 'ER_DUP_ENTRY' ? 'That email already exists.' : err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

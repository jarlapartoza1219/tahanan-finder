const mysql = require('mysql2/promise');
const env = require('./env');

const pool = mysql.createPool({
  ...env.db,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  decimalNumbers: true, // DECIMAL columns come back as numbers, not strings
  dateStrings: true, // return DATE/DATETIME as plain strings, avoids timezone shifts
  // A brand-new MySQL 8 server needs either TLS or the server's public key for the first login of an
  // account (caching_sha2_password). Allowing it is fine on a developer's own computer. In production,
  // connect over TLS instead, so this is switched off.
  allowPublicKeyRetrieval: !env.isProduction,
});

async function testConnection() {
  const conn = await pool.getConnection();
  await conn.ping();
  conn.release();
}

module.exports = { pool, testConnection };

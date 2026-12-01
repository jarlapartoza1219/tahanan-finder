const { pool } = require('../config/db');

// Flips unpaid -> overdue once the due date has passed.
// Called before any read of payments or dashboard numbers.
async function markOverdue() {
  await pool.query(
    "UPDATE payments SET status = 'overdue' WHERE status = 'unpaid' AND due_date < CURDATE()"
  );
}

module.exports = { markOverdue };

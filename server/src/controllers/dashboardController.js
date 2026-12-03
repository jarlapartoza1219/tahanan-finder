const { pool } = require('../config/db');
const { markOverdue } = require('../utils/payments');

// ADMIN: the numbers behind the dashboard cards
async function summary(req, res) {
  await markOverdue();

  const [[rooms]] = await pool.query(`
    SELECT COUNT(*) AS total,
           COALESCE(SUM(status = 'vacant'), 0)      AS vacant,
           COALESCE(SUM(status = 'occupied'), 0)    AS occupied,
           COALESCE(SUM(status = 'maintenance'), 0) AS maintenance
    FROM rooms`);

  const [[applications]] = await pool.query(`
    SELECT COALESCE(SUM(status = 'submitted'), 0) AS pending,
           COALESCE(SUM(status = 'approved'), 0)  AS approved,
           COALESCE(SUM(status = 'moved_in'), 0)  AS moved_in,
           COALESCE(SUM(status = 'declined'), 0)  AS declined
    FROM applications`);

  // Beds: each room has capacity beds; every active tenant takes one
  const [[bedRows]] = await pool.query(`
    SELECT COALESCE(SUM(capacity), 0) AS total,
           COALESCE(SUM(CASE WHEN status = 'maintenance' THEN capacity END), 0) AS maintenance
    FROM rooms`);

  const [[{ active }]] = await pool.query(
    "SELECT COUNT(*) AS active FROM tenants WHERE status = 'active'"
  );

  const [[payments]] = await pool.query(`
    SELECT COALESCE(SUM(status IN ('unpaid','overdue')), 0) AS unpaid_count,
           COALESCE(SUM(CASE WHEN status IN ('unpaid','overdue') THEN amount END), 0) AS unpaid_amount,
           COALESCE(SUM(status = 'overdue'), 0) AS overdue_count,
           COALESCE(SUM(status = 'pending'), 0) AS pending_count,
           COALESCE(SUM(CASE WHEN status = 'pending' THEN amount END), 0) AS pending_amount,
           COALESCE(SUM(CASE WHEN status = 'paid'
                 AND DATE_FORMAT(paid_date, '%Y-%m') = DATE_FORMAT(CURDATE(), '%Y-%m')
                 THEN amount END), 0) AS collected_this_month
    FROM payments`);

  const [recentApplications] = await pool.query(`
    SELECT a.id, a.applicant_name, a.status, a.created_at, r.title AS room_title
    FROM applications a JOIN rooms r ON r.id = a.room_id
    ORDER BY a.id DESC LIMIT 5`);

  const [recentActivity] = await pool.query(`
    SELECT id, user_name, user_role, action, entity, description, created_at
    FROM activity_logs ORDER BY id DESC LIMIT 6`);

  res.json({
    success: true,
    data: {
      rooms,
      beds: {
        total: bedRows.total,
        occupied: active,
        maintenance: bedRows.maintenance,
        available: bedRows.total - bedRows.maintenance - active,
      },
      applications,
      tenants: { active },
      payments,
      recent_applications: recentApplications,
      recent_activity: recentActivity,
    },
  });
}

// ['2026-06', ..., '2026-11']: the last n months, ending with this month
function lastMonths(n) {
  const now = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}

// ADMIN: the data for the dashboard charts
async function charts(req, res) {
  await markOverdue();
  const months = lastMonths(6);
  const from = `${months[0]}-01`;

  // Rent billed per month: how much was paid and how much is still owed
  const [rent] = await pool.query(
    `SELECT DATE_FORMAT(due_date, '%Y-%m') AS month,
            COALESCE(SUM(CASE WHEN status = 'paid' THEN amount END), 0)  AS paid,
            COALESCE(SUM(CASE WHEN status <> 'paid' THEN amount END), 0) AS unpaid
     FROM payments WHERE due_date >= ?
     GROUP BY DATE_FORMAT(due_date, '%Y-%m')`, [from]
  );

  const [apps] = await pool.query(
    `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS count
     FROM applications WHERE created_at >= ?
     GROUP BY DATE_FORMAT(created_at, '%Y-%m')`, [from]
  );

  // Beds per room type: taken, free, and out of service (maintenance)
  const [types] = await pool.query(`
    SELECT r.capacity,
           SUM(r.capacity) AS total_beds,
           SUM(CASE WHEN r.status = 'maintenance' THEN r.capacity ELSE 0 END) AS maintenance,
           COALESCE(SUM(occ.n), 0) AS taken
    FROM rooms r
    LEFT JOIN (SELECT room_id, COUNT(*) AS n FROM tenants WHERE status = 'active' GROUP BY room_id) occ
           ON occ.room_id = r.id
    GROUP BY r.capacity
    ORDER BY r.capacity`);

  const byMonth = (rows) => Object.fromEntries(rows.map((r) => [r.month, r]));
  const rentMap = byMonth(rent);
  const appMap = byMonth(apps);

  res.json({
    success: true,
    data: {
      rent_by_month: months.map((m) => ({ month: m, paid: rentMap[m]?.paid ?? 0, unpaid: rentMap[m]?.unpaid ?? 0 })),
      applications_by_month: months.map((m) => ({ month: m, count: appMap[m]?.count ?? 0 })),
      beds_by_type: types.map((t) => ({
        capacity: t.capacity,
        taken: t.taken,
        maintenance: t.maintenance,
        free: t.total_beds - t.maintenance - t.taken,
      })),
    },
  });
}

module.exports = { summary, charts };

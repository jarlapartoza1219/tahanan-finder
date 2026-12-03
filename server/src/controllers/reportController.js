const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { markOverdue } = require('../utils/payments');
const { toCsv, sendCsv } = require('../utils/csv');
const { today } = require('../utils/dates');
const { logActivity, ACTIONS } = require('../utils/activityLog');
const { oneOf, isDate } = require('../utils/query');

const ROOM_TYPE = `CASE r.capacity WHEN 1 THEN 'Solo' ELSE CONCAT(r.capacity, ' persons') END`;
// Beds in rooms that are usable (not under maintenance)
const USABLE_BEDS = `(SUM(r.capacity) - SUM(CASE WHEN r.status = 'maintenance' THEN r.capacity ELSE 0 END))`;

// Every report is plain SQL. Two kinds:
//   group "list"    : rows joined from several tables
//   group "summary" : totals using GROUP BY, SUM, COUNT, AVG and HAVING
// Fields: select, from, baseWhere, statusCol/statuses (status filter), dateCol (from/to filter),
//         groupBy, having, order, columns (CSV headers), overdue (refresh overdue payments first)
const REPORTS = {
  // ---------------- lists (joins) ----------------
  rooms: {
    group: 'list', title: 'Rooms',
    select: `r.id, r.title, r.location, r.price, r.capacity,
             (SELECT COUNT(*) FROM tenants t WHERE t.room_id = r.id AND t.status = 'active') AS occupants,
             r.status, r.created_at`,
    from: 'FROM rooms r',
    statusCol: 'r.status', statuses: ['vacant', 'occupied', 'maintenance'],
    dateCol: 'r.created_at', order: 'r.id',
    columns: [
      { key: 'id', label: 'ID' }, { key: 'title', label: 'Room' }, { key: 'location', label: 'Location' },
      { key: 'price', label: 'Price per Person' }, { key: 'capacity', label: 'Room Type (people)' },
      { key: 'occupants', label: 'Current Occupants' },
      { key: 'status', label: 'Status' }, { key: 'created_at', label: 'Created' },
    ],
  },
  applications: {
    group: 'list', title: 'Applications',
    select: `a.id, a.applicant_name, u.email, a.phone, r.title AS room, a.school_or_workplace,
             a.desired_move_in_date, a.status, a.terms_accepted_at, a.created_at`,
    from: 'FROM applications a JOIN users u ON u.id = a.user_id JOIN rooms r ON r.id = a.room_id',
    statusCol: 'a.status', statuses: ['submitted', 'approved', 'moved_in', 'declined'],
    dateCol: 'a.created_at', order: 'a.id',
    columns: [
      { key: 'id', label: 'ID' }, { key: 'applicant_name', label: 'Applicant' }, { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' }, { key: 'room', label: 'Room' },
      { key: 'school_or_workplace', label: 'School/Workplace' },
      { key: 'desired_move_in_date', label: 'Desired Move-in' }, { key: 'status', label: 'Status' },
      { key: 'terms_accepted_at', label: 'Terms Accepted' }, { key: 'created_at', label: 'Submitted' },
    ],
  },
  tenants: {
    group: 'list', title: 'Tenants',
    select: `t.id, u.full_name AS tenant, u.email, u.phone, r.title AS room, t.move_in_date,
             t.move_out_date, t.deposit_amount, t.monthly_rent, t.status`,
    from: 'FROM tenants t JOIN users u ON u.id = t.user_id JOIN rooms r ON r.id = t.room_id',
    statusCol: 't.status', statuses: ['active', 'moved_out'],
    dateCol: 't.move_in_date', order: 't.id',
    columns: [
      { key: 'id', label: 'ID' }, { key: 'tenant', label: 'Tenant' }, { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' }, { key: 'room', label: 'Room' },
      { key: 'move_in_date', label: 'Move-in' }, { key: 'move_out_date', label: 'Move-out' },
      { key: 'deposit_amount', label: 'Deposit' }, { key: 'monthly_rent', label: 'Monthly Rent' },
      { key: 'status', label: 'Status' },
    ],
  },
  payments: {
    group: 'list', title: 'Payments', overdue: true,
    select: `p.id, u.full_name AS tenant, r.title AS room, p.amount, p.due_date, p.paid_date,
             p.status, p.method, p.reference_no, p.notes`,
    from: `FROM payments p JOIN tenants t ON t.id = p.tenant_id
           JOIN users u ON u.id = t.user_id JOIN rooms r ON r.id = t.room_id`,
    statusCol: 'p.status', statuses: ['paid', 'unpaid', 'overdue', 'pending'],
    dateCol: 'p.due_date', order: 'p.due_date DESC, p.id DESC',
    columns: [
      { key: 'id', label: 'ID' }, { key: 'tenant', label: 'Tenant' }, { key: 'room', label: 'Room' },
      { key: 'amount', label: 'Amount' }, { key: 'due_date', label: 'Due Date' },
      { key: 'paid_date', label: 'Paid Date' }, { key: 'status', label: 'Status' },
      { key: 'method', label: 'Method' }, { key: 'reference_no', label: 'Reference No.' }, { key: 'notes', label: 'Notes' },
    ],
  },
  activity: {
    group: 'list', title: 'Activity log',
    select: 'l.id, l.created_at, l.user_name, l.user_role, l.action, l.entity, l.entity_id, l.description, l.ip_address',
    from: 'FROM activity_logs l',
    statusCol: 'l.action', statuses: ACTIONS, // the "status" filter is the action here
    dateCol: 'l.created_at', order: 'l.id DESC',
    columns: [
      { key: 'id', label: 'ID' }, { key: 'created_at', label: 'When' }, { key: 'user_name', label: 'User' },
      { key: 'user_role', label: 'Role' }, { key: 'action', label: 'Action' }, { key: 'entity', label: 'Type' },
      { key: 'entity_id', label: 'Record ID' }, { key: 'description', label: 'Description' },
      { key: 'ip_address', label: 'IP Address' },
    ],
  },

  // ---------------- summaries (GROUP BY / HAVING) ----------------
  revenue: {
    group: 'summary', title: 'Revenue by month', overdue: true,
    select: `DATE_FORMAT(p.due_date, '%Y-%m') AS month,
             COUNT(*) AS records,
             SUM(p.status = 'paid') AS paid_records,
             SUM(CASE WHEN p.status = 'paid' THEN p.amount ELSE 0 END) AS collected,
             SUM(CASE WHEN p.status = 'unpaid' THEN p.amount ELSE 0 END) AS unpaid,
             SUM(CASE WHEN p.status = 'overdue' THEN p.amount ELSE 0 END) AS overdue,
             SUM(CASE WHEN p.status = 'pending' THEN p.amount ELSE 0 END) AS awaiting,
             ROUND(100 * SUM(CASE WHEN p.status = 'paid' THEN p.amount ELSE 0 END) / SUM(p.amount), 1) AS collection_rate`,
    from: 'FROM payments p',
    dateCol: 'p.due_date', groupBy: "DATE_FORMAT(p.due_date, '%Y-%m')", order: 'month DESC',
    columns: [
      { key: 'month', label: 'Month' }, { key: 'records', label: 'Rent Records' }, { key: 'paid_records', label: 'Paid Records' },
      { key: 'collected', label: 'Collected' }, { key: 'unpaid', label: 'Unpaid' }, { key: 'overdue', label: 'Overdue' },
      { key: 'awaiting', label: 'Awaiting Confirmation' }, { key: 'collection_rate', label: 'Collection Rate (%)' },
    ],
  },
  occupancy: {
    group: 'summary', title: 'Occupancy by room type',
    select: `${ROOM_TYPE} AS room_type,
             COUNT(*) AS rooms,
             SUM(r.capacity) AS total_beds,
             COALESCE(SUM(occ.n), 0) AS beds_taken,
             SUM(CASE WHEN r.status = 'maintenance' THEN r.capacity ELSE 0 END) AS maintenance_beds,
             ${USABLE_BEDS} - COALESCE(SUM(occ.n), 0) AS beds_free,
             ROUND(100 * COALESCE(SUM(occ.n), 0) / NULLIF(${USABLE_BEDS}, 0), 1) AS occupancy_rate,
             ROUND(AVG(r.price), 2) AS avg_price_per_person`,
    from: `FROM rooms r
           LEFT JOIN (SELECT room_id, COUNT(*) AS n FROM tenants WHERE status = 'active' GROUP BY room_id) occ
                  ON occ.room_id = r.id`,
    groupBy: 'r.capacity', order: 'r.capacity',
    columns: [
      { key: 'room_type', label: 'Room Type' }, { key: 'rooms', label: 'Rooms' }, { key: 'total_beds', label: 'Total Beds' },
      { key: 'beds_taken', label: 'Beds Taken' }, { key: 'maintenance_beds', label: 'Maintenance Beds' },
      { key: 'beds_free', label: 'Beds Free' }, { key: 'occupancy_rate', label: 'Occupancy Rate (%)' },
      { key: 'avg_price_per_person', label: 'Average Price per Person' },
    ],
  },
  room_income: {
    group: 'summary', title: 'Income per room', overdue: true,
    select: `r.title AS room, r.location, ${ROOM_TYPE} AS room_type, r.capacity, r.price,
             COALESCE(t.occupants, 0) AS occupants,
             COALESCE(t.monthly_income, 0) AS monthly_income,
             COALESCE(p.collected, 0) AS collected,
             COALESCE(p.outstanding, 0) AS outstanding`,
    from: `FROM rooms r
           LEFT JOIN (SELECT room_id, COUNT(*) AS occupants, SUM(monthly_rent) AS monthly_income
                      FROM tenants WHERE status = 'active' GROUP BY room_id) t ON t.room_id = r.id
           LEFT JOIN (SELECT t2.room_id,
                             SUM(CASE WHEN p2.status = 'paid' THEN p2.amount ELSE 0 END) AS collected,
                             SUM(CASE WHEN p2.status <> 'paid' THEN p2.amount ELSE 0 END) AS outstanding
                      FROM payments p2 JOIN tenants t2 ON t2.id = p2.tenant_id
                      GROUP BY t2.room_id) p ON p.room_id = r.id`,
    order: 'collected DESC, r.title',
    columns: [
      { key: 'room', label: 'Room' }, { key: 'location', label: 'Location' }, { key: 'room_type', label: 'Room Type' },
      { key: 'price', label: 'Price per Person' }, { key: 'occupants', label: 'Occupants' },
      { key: 'monthly_income', label: 'Monthly Income' }, { key: 'collected', label: 'Total Collected' },
      { key: 'outstanding', label: 'Outstanding' },
    ],
  },
  balances: {
    group: 'summary', title: 'Tenants with unpaid balances', overdue: true,
    select: `u.full_name AS tenant, u.email, r.title AS room,
             COUNT(*) AS unpaid_records,
             SUM(p.amount) AS balance,
             MIN(p.due_date) AS oldest_due_date,
             GREATEST(0, DATEDIFF(CURDATE(), MIN(p.due_date))) AS days_overdue`,
    from: `FROM payments p
           JOIN tenants t ON t.id = p.tenant_id
           JOIN users u ON u.id = t.user_id
           JOIN rooms r ON r.id = t.room_id`,
    baseWhere: ["p.status IN ('unpaid', 'overdue')"],
    dateCol: 'p.due_date',
    groupBy: 't.id, u.full_name, u.email, r.title', having: 'SUM(p.amount) > 0', order: 'balance DESC',
    columns: [
      { key: 'tenant', label: 'Tenant' }, { key: 'email', label: 'Email' }, { key: 'room', label: 'Room' },
      { key: 'unpaid_records', label: 'Unpaid Records' }, { key: 'balance', label: 'Balance' },
      { key: 'oldest_due_date', label: 'Oldest Due Date' }, { key: 'days_overdue', label: 'Days Overdue' },
    ],
  },
  applications_summary: {
    group: 'summary', title: 'Applications by month',
    select: `DATE_FORMAT(a.created_at, '%Y-%m') AS month,
             COUNT(*) AS applications,
             SUM(a.status = 'submitted') AS pending,
             SUM(a.status = 'approved') AS approved,
             SUM(a.status = 'moved_in') AS moved_in,
             SUM(a.status = 'declined') AS declined,
             ROUND(100 * SUM(a.status = 'moved_in') / COUNT(*), 1) AS move_in_rate`,
    from: 'FROM applications a',
    dateCol: 'a.created_at', groupBy: "DATE_FORMAT(a.created_at, '%Y-%m')", order: 'month DESC',
    columns: [
      { key: 'month', label: 'Month' }, { key: 'applications', label: 'Applications' }, { key: 'pending', label: 'Pending' },
      { key: 'approved', label: 'Approved' }, { key: 'moved_in', label: 'Moved In' }, { key: 'declined', label: 'Declined' },
      { key: 'move_in_rate', label: 'Move-in Rate (%)' },
    ],
  },
};

// GET /api/reports/:type?status=&from=YYYY-MM-DD&to=YYYY-MM-DD[&format=json]
// Default output is a CSV download. format=json returns rows for on-screen tables.
async function runReport(req, res) {
  const type = oneOf(req.params.type, Object.keys(REPORTS));
  if (!type) throw new AppError('Unknown report.', 404);
  const report = REPORTS[type];

  if (report.overdue) await markOverdue();

  const where = [...(report.baseWhere || [])];
  const params = [];
  const status = report.statusCol && oneOf(req.query.status, report.statuses);
  if (status) { where.push(`${report.statusCol} = ?`); params.push(status); }
  if (report.dateCol && isDate(req.query.from)) { where.push(`DATE(${report.dateCol}) >= ?`); params.push(req.query.from); }
  if (report.dateCol && isDate(req.query.to)) { where.push(`DATE(${report.dateCol}) <= ?`); params.push(req.query.to); }

  const sql = [
    `SELECT ${report.select}`,
    report.from,
    where.length ? `WHERE ${where.join(' AND ')}` : '',
    report.groupBy ? `GROUP BY ${report.groupBy}` : '',
    report.having ? `HAVING ${report.having}` : '',
    `ORDER BY ${report.order}`,
  ].join('\n');
  const [rows] = await pool.query(sql, params);

  if (req.query.format === 'json') return res.json({ success: true, data: rows });

  await logActivity(req, {
    action: 'export', entity: 'report',
    description: `Downloaded the "${report.title}" report as CSV (${rows.length} row${rows.length === 1 ? '' : 's'})`,
  });
  sendCsv(res, `${type}-report-${today()}.csv`, toCsv(rows, report.columns));
}

module.exports = { runReport };

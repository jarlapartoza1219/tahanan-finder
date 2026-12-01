const { pool } = require('../config/db');
const { oneOf, str, isDate, paging, pageInfo } = require('../utils/query');
const { ACTIONS, ENTITIES } = require('../utils/activityLog');

// ADMIN: q, entity, action, from, to, page, limit. The log is read-only through the API.
async function listLogs(req, res) {
  const p = paging(req.query);
  const where = [];
  const params = [];

  const q = str(req.query.q);
  if (q) { where.push('(l.description LIKE ? OR l.user_name LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
  const entity = oneOf(req.query.entity, ENTITIES);
  if (entity) { where.push('l.entity = ?'); params.push(entity); }
  const action = oneOf(req.query.action, ACTIONS);
  if (action) { where.push('l.action = ?'); params.push(action); }
  if (isDate(req.query.from)) { where.push('DATE(l.created_at) >= ?'); params.push(req.query.from); }
  if (isDate(req.query.to)) { where.push('DATE(l.created_at) <= ?'); params.push(req.query.to); }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM activity_logs l ${clause}`, params);
  const [rows] = await pool.query(
    `SELECT l.id, l.user_id, l.user_name, l.user_role, l.action, l.entity, l.entity_id,
            l.description, l.ip_address, l.created_at
     FROM activity_logs l ${clause} ORDER BY l.id DESC LIMIT ? OFFSET ?`,
    [...params, p.limit, p.offset]
  );
  res.json({ success: true, data: rows, pagination: pageInfo(p, total) });
}

module.exports = { listLogs };

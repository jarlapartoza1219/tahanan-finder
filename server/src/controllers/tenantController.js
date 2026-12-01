const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { withTransaction } = require('../utils/transaction');
const { markOverdue } = require('../utils/payments');
const { logActivity } = require('../utils/activityLog');
const { peso } = require('../utils/money');
const { today } = require('../utils/dates');
const { parseId, oneOf, str, paging, pageInfo } = require('../utils/query');

const SELECT_TENANT = `
  SELECT t.*, u.full_name AS tenant_name, u.email, u.phone,
         r.title AS room_title, r.location AS room_location,
         (SELECT COUNT(*) FROM payments p
           WHERE p.tenant_id = t.id AND p.status IN ('unpaid','overdue')) AS unpaid_count
  FROM tenants t
  JOIN users u ON u.id = t.user_id
  JOIN rooms r ON r.id = t.room_id`;

async function findTenant(id) {
  const [rows] = await pool.query(`${SELECT_TENANT} WHERE t.id = ?`, [id]);
  if (!rows[0]) throw new AppError('Tenant not found.', 404);
  return rows[0];
}

// Tenants are created by moving an approved application in (see applicationController).

async function listTenants(req, res) {
  await markOverdue();
  const p = paging(req.query);
  const where = [];
  const params = [];

  const status = oneOf(req.query.status, ['active', 'moved_out']);
  if (status) { where.push('t.status = ?'); params.push(status); }
  const q = str(req.query.q);
  if (q) { where.push('(u.full_name LIKE ? OR r.title LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM tenants t JOIN users u ON u.id = t.user_id
     JOIN rooms r ON r.id = t.room_id ${clause}`, params
  );
  const [rows] = await pool.query(
    `${SELECT_TENANT} ${clause} ORDER BY t.id DESC LIMIT ? OFFSET ?`, [...params, p.limit, p.offset]
  );
  res.json({ success: true, data: rows, pagination: pageInfo(p, total) });
}

async function getTenant(req, res) {
  await markOverdue();
  const tenant = await findTenant(parseId(req.params.id));
  const [payments] = await pool.query(
    'SELECT * FROM payments WHERE tenant_id = ? ORDER BY due_date DESC', [tenant.id]
  );
  res.json({ success: true, data: { ...tenant, payments } });
}

async function updateTenant(req, res) {
  const id = parseId(req.params.id);
  const before = await findTenant(id);
  const { move_in_date, deposit_amount, monthly_rent } = req.body;
  await pool.query(
    'UPDATE tenants SET move_in_date = ?, deposit_amount = ?, monthly_rent = ? WHERE id = ?',
    [move_in_date, deposit_amount, monthly_rent, id]
  );

  const changes = [];
  if (move_in_date !== before.move_in_date) changes.push(`move-in ${before.move_in_date} -> ${move_in_date}`);
  if (Number(deposit_amount) !== Number(before.deposit_amount)) changes.push(`deposit ${peso(before.deposit_amount)} -> ${peso(deposit_amount)}`);
  if (Number(monthly_rent) !== Number(before.monthly_rent)) changes.push(`rent ${peso(before.monthly_rent)} -> ${peso(monthly_rent)}`);
  await logActivity(req, {
    action: 'update', entity: 'tenant', entityId: id,
    description: `Updated the tenant record of ${before.tenant_name}${changes.length ? `: ${changes.join(', ')}` : ' (no changes)'}`,
  });
  res.json({ success: true, data: await findTenant(id) });
}

// Ends the tenancy and frees the room
async function moveOut(req, res) {
  const id = parseId(req.params.id);
  const moveOutDate = req.body.move_out_date || today();

  await withTransaction(async (conn) => {
    const [[tenant]] = await conn.query('SELECT * FROM tenants WHERE id = ? FOR UPDATE', [id]);
    if (!tenant) throw new AppError('Tenant not found.', 404);
    if (tenant.status !== 'active') throw new AppError('This tenant has already moved out.', 409);
    if (moveOutDate < tenant.move_in_date) {
      throw new AppError('Move-out date cannot be before the move-in date.', 400);
    }
    await conn.query(
      "UPDATE tenants SET status = 'moved_out', move_out_date = ? WHERE id = ?", [moveOutDate, id]
    );
    await conn.query("UPDATE rooms SET status = 'vacant' WHERE id = ? AND status = 'occupied'", [tenant.room_id]);
  });

  const tenant = await findTenant(id);
  await logActivity(req, {
    action: 'move_out', entity: 'tenant', entityId: id,
    description: `${tenant.tenant_name} moved out of ${tenant.room_title} (${moveOutDate})`,
  });
  res.json({ success: true, data: tenant });
}

// Only former tenants can be deleted. Their payment records are deleted too.
async function deleteTenant(req, res) {
  const tenant = await findTenant(parseId(req.params.id));
  if (tenant.status !== 'moved_out') {
    throw new AppError('Move the tenant out before deleting the record.', 409);
  }
  await pool.query('DELETE FROM tenants WHERE id = ?', [tenant.id]);
  await logActivity(req, {
    action: 'delete', entity: 'tenant', entityId: tenant.id,
    description: `Deleted the tenant record of ${tenant.tenant_name} (${tenant.room_title})`,
  });
  res.json({ success: true, message: 'Tenant record deleted.' });
}

module.exports = { listTenants, getTenant, updateTenant, moveOut, deleteTenant };

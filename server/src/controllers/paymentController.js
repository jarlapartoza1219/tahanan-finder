const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { markOverdue } = require('../utils/payments');
const { logActivity } = require('../utils/activityLog');
const { readPaymentSettings } = require('./settingsController');
const { peso } = require('../utils/money');
const { today } = require('../utils/dates');
const { parseId, oneOf, paging, pageInfo } = require('../utils/query');

const METHODS = { cash: 'Cash', gcash: 'GCash' };

const SELECT_PAYMENT = `
  SELECT p.*, t.user_id, u.full_name AS tenant_name, r.title AS room_title
  FROM payments p
  JOIN tenants t ON t.id = p.tenant_id
  JOIN users u ON u.id = t.user_id
  JOIN rooms r ON r.id = t.room_id`;

async function findPayment(id) {
  const [rows] = await pool.query(`${SELECT_PAYMENT} WHERE p.id = ?`, [id]);
  if (!rows[0]) throw new AppError('Payment not found.', 404);
  return rows[0];
}

// ADMIN: list (status, tenant_id, month=YYYY-MM, page, limit)
async function listPayments(req, res) {
  await markOverdue();
  const p = paging(req.query);
  const where = [];
  const params = [];

  const status = oneOf(req.query.status, ['paid', 'unpaid', 'overdue', 'pending']);
  if (status) { where.push('p.status = ?'); params.push(status); }
  if (/^\d+$/.test(req.query.tenant_id || '')) { where.push('p.tenant_id = ?'); params.push(Number(req.query.tenant_id)); }
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(req.query.month || '')) {
    where.push("DATE_FORMAT(p.due_date, '%Y-%m') = ?"); params.push(req.query.month);
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM payments p ${clause}`, params);
  const [rows] = await pool.query(
    `${SELECT_PAYMENT} ${clause} ORDER BY p.due_date DESC, p.id DESC LIMIT ? OFFSET ?`,
    [...params, p.limit, p.offset]
  );
  res.json({ success: true, data: rows, pagination: pageInfo(p, total) });
}

// USER: only my own payments
async function listMine(req, res) {
  await markOverdue();
  const [rows] = await pool.query(
    `${SELECT_PAYMENT} WHERE t.user_id = ? ORDER BY p.due_date DESC`, [req.user.id]
  );
  res.json({ success: true, data: rows });
}

async function createPayment(req, res) {
  const { tenant_id, amount, due_date, method, notes } = req.body;
  const [[tenant]] = await pool.query('SELECT id FROM tenants WHERE id = ?', [tenant_id]);
  if (!tenant) throw new AppError('Tenant not found.', 404);

  const [result] = await pool.query(
    'INSERT INTO payments (tenant_id, amount, due_date, method, notes) VALUES (?, ?, ?, ?, ?)',
    [tenant_id, amount, due_date, method || null, notes || null]
  );
  const payment = await findPayment(result.insertId);
  await logActivity(req, {
    action: 'create', entity: 'payment', entityId: payment.id,
    description: `Added a ${peso(payment.amount)} payment due ${payment.due_date} for ${payment.tenant_name}`,
  });
  res.status(201).json({ success: true, data: payment });
}

async function updatePayment(req, res) {
  const id = parseId(req.params.id);
  const before = await findPayment(id);
  const { amount, due_date, status, paid_date, method, notes } = req.body;

  // A payment that is back to unpaid/overdue has nothing left to confirm
  const clearReference = status === 'unpaid' || status === 'overdue';
  await pool.query(
    `UPDATE payments SET amount=?, due_date=?, status=?, paid_date=?, method=?, notes=?,
       reference_no = IF(?, NULL, reference_no), submitted_at = IF(?, NULL, submitted_at), reject_reason = NULL
     WHERE id=?`,
    [amount, due_date, status, status === 'paid' ? paid_date || today() : null,
     method || null, notes || null, clearReference, clearReference, id]
  );

  const changes = [];
  if (Number(amount) !== Number(before.amount)) changes.push(`amount ${peso(before.amount)} -> ${peso(amount)}`);
  if (due_date !== before.due_date) changes.push(`due date ${before.due_date} -> ${due_date}`);
  if (status !== before.status) changes.push(`status ${before.status} -> ${status}`);
  await logActivity(req, {
    action: 'update', entity: 'payment', entityId: id,
    description: `Updated payment #${id} of ${before.tenant_name}${changes.length ? `: ${changes.join(', ')}` : ''}`,
  });
  res.json({ success: true, data: await findPayment(id) });
}

// One-click "mark as paid"
async function markPaid(req, res) {
  const id = parseId(req.params.id);
  const payment = await findPayment(id);
  if (payment.status === 'paid') throw new AppError('This payment is already paid.', 409);

  await pool.query(
    "UPDATE payments SET status = 'paid', paid_date = ?, method = COALESCE(?, method), reject_reason = NULL WHERE id = ?",
    [req.body.paid_date || today(), req.body.method || null, id]
  );
  const paid = await findPayment(id);
  await logActivity(req, {
    action: 'mark_paid', entity: 'payment', entityId: id,
    description: `Marked the ${peso(paid.amount)} rent of ${paid.tenant_name} (due ${paid.due_date}) as paid${paid.method ? ` via ${paid.method}` : ''}`,
  });
  res.json({ success: true, data: paid });
}

async function deletePayment(req, res) {
  const id = parseId(req.params.id);
  const payment = await findPayment(id);
  await pool.query('DELETE FROM payments WHERE id = ?', [id]);
  await logActivity(req, {
    action: 'delete', entity: 'payment', entityId: id,
    description: `Deleted the ${peso(payment.amount)} payment due ${payment.due_date} of ${payment.tenant_name}`,
  });
  res.json({ success: true, message: 'Payment deleted.' });
}

// Creates the rent record for a month (YYYY-MM) for every active tenant. Safe to run twice.
async function generateMonthly(req, res) {
  const { month } = req.body;
  const [tenants] = await pool.query(
    "SELECT id, monthly_rent, move_in_date FROM tenants WHERE status = 'active'"
  );

  let created = 0;
  for (const t of tenants) {
    if (t.move_in_date.slice(0, 7) > month) continue; // had not moved in yet

    const [[exists]] = await pool.query(
      "SELECT id FROM payments WHERE tenant_id = ? AND DATE_FORMAT(due_date, '%Y-%m') = ?",
      [t.id, month]
    );
    if (exists) continue;

    const day = Math.min(Number(t.move_in_date.slice(8, 10)), 28);
    await pool.query('INSERT INTO payments (tenant_id, amount, due_date) VALUES (?, ?, ?)', [
      t.id, t.monthly_rent, `${month}-${String(day).padStart(2, '0')}`,
    ]);
    created += 1;
  }
  await logActivity(req, {
    action: 'generate', entity: 'payment',
    description: `Generated the monthly rent for ${month}: ${created} record${created === 1 ? '' : 's'} created`,
  });
  res.status(201).json({ success: true, message: `${created} payment record(s) created.`, created });
}


// ---------------------------------------------------------------------------
// Tenant pays, owner confirms
//   unpaid/overdue --(tenant: I paid, with a method)--> pending
//   pending --(owner confirms)--> paid
//   pending --(owner rejects)--> unpaid (with a reason the tenant can read)
//   pending --(tenant cancels)--> unpaid
// ---------------------------------------------------------------------------

// TENANT: "I have paid", by cash or GCash
async function submitPayment(req, res) {
  const id = parseId(req.params.id);
  const payment = await findPayment(id);
  // Other people's payments look like they do not exist
  if (payment.user_id !== req.user.id) throw new AppError('Payment not found.', 404);
  if (payment.status === 'paid') throw new AppError('This payment is already paid.', 409);
  if (payment.status === 'pending') {
    throw new AppError('This payment is already waiting for the owner to confirm it.', 409);
  }

  const { method, reference_no } = req.body;
  const reference = method === 'gcash' ? reference_no : null;

  if (method === 'gcash') {
    const settings = await readPaymentSettings();
    if (!settings.gcash_number) {
      throw new AppError('GCash payments are not available right now. Please pay in cash or ask the owner.', 409);
    }
    // The same GCash receipt cannot pay for two different rents
    const [[reused]] = await pool.query(
      "SELECT id FROM payments WHERE reference_no = ? AND id <> ? AND status IN ('pending', 'paid')",
      [reference, id]
    );
    if (reused) throw new AppError('That reference number was already used for another payment.', 409);
  }

  // The status check inside the UPDATE stops two quick clicks from both going through
  const [result] = await pool.query(
    `UPDATE payments
     SET status = 'pending', method = ?, reference_no = ?, submitted_at = NOW(), reject_reason = NULL
     WHERE id = ? AND status IN ('unpaid', 'overdue')`,
    [METHODS[method], reference, id]
  );
  if (!result.affectedRows) {
    throw new AppError('This payment was just updated. Please refresh the page and try again.', 409);
  }

  const updated = await findPayment(id);
  await logActivity(req, {
    action: 'submit', entity: 'payment', entityId: id,
    description: `${req.user.full_name} reported a ${METHODS[method]} payment of ${peso(updated.amount)} (due ${updated.due_date})${reference ? `, ref ${reference}` : ''}. Waiting for confirmation`,
  });
  res.json({ success: true, data: updated });
}

// TENANT: take back a payment report (for example, a wrong reference number)
async function cancelPayment(req, res) {
  const id = parseId(req.params.id);
  const payment = await findPayment(id);
  if (payment.user_id !== req.user.id) throw new AppError('Payment not found.', 404);
  if (payment.status !== 'pending') throw new AppError('Only a payment that is waiting for confirmation can be cancelled.', 409);

  const [result] = await pool.query(
    `UPDATE payments SET status = 'unpaid', method = NULL, reference_no = NULL, submitted_at = NULL
     WHERE id = ? AND status = 'pending'`, [id]
  );
  if (!result.affectedRows) throw new AppError('This payment was just updated. Please refresh the page.', 409);

  await logActivity(req, {
    action: 'update', entity: 'payment', entityId: id,
    description: `${req.user.full_name} cancelled the payment report of ${peso(payment.amount)} (due ${payment.due_date})`,
  });
  res.json({ success: true, data: await findPayment(id) });
}

// ADMIN: the money arrived
async function confirmPayment(req, res) {
  const id = parseId(req.params.id);
  const payment = await findPayment(id);
  if (payment.status !== 'pending') {
    throw new AppError('Only a payment that is waiting for confirmation can be confirmed.', 409);
  }

  const [result] = await pool.query(
    "UPDATE payments SET status = 'paid', paid_date = ?, reject_reason = NULL WHERE id = ? AND status = 'pending'",
    [today(), id]
  );
  if (!result.affectedRows) throw new AppError('This payment was just updated. Please refresh the page.', 409);

  await logActivity(req, {
    action: 'mark_paid', entity: 'payment', entityId: id,
    description: `Confirmed the ${payment.method || ''} payment of ${peso(payment.amount)} from ${payment.tenant_name} (due ${payment.due_date})${payment.reference_no ? `, ref ${payment.reference_no}` : ''}`.replace('  ', ' '),
  });
  res.json({ success: true, data: await findPayment(id) });
}

// ADMIN: the money did not arrive. The tenant sees the reason and can try again.
async function rejectPayment(req, res) {
  const id = parseId(req.params.id);
  const payment = await findPayment(id);
  if (payment.status !== 'pending') {
    throw new AppError('Only a payment that is waiting for confirmation can be rejected.', 409);
  }
  const reason = req.body.reason || 'The owner could not confirm this payment.';

  const [result] = await pool.query(
    `UPDATE payments
     SET status = 'unpaid', method = NULL, reference_no = NULL, submitted_at = NULL, reject_reason = ?
     WHERE id = ? AND status = 'pending'`, [reason, id]
  );
  if (!result.affectedRows) throw new AppError('This payment was just updated. Please refresh the page.', 409);

  await logActivity(req, {
    action: 'decline', entity: 'payment', entityId: id,
    description: `Did not confirm the ${payment.method || ''} payment of ${peso(payment.amount)} from ${payment.tenant_name}. Reason: ${reason}`.replace('  ', ' '),
  });
  res.json({ success: true, data: await findPayment(id) });
}

module.exports = {
  listPayments, listMine, createPayment, updatePayment, markPaid, deletePayment, generateMonthly,
  submitPayment, cancelPayment, confirmPayment, rejectPayment,
};

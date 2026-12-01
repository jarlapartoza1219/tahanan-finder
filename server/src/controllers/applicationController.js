const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { withTransaction } = require('../utils/transaction');
const { parseId, oneOf, str, paging, pageInfo } = require('../utils/query');
const { logActivity } = require('../utils/activityLog');

const STATUSES = ['submitted', 'approved', 'moved_in', 'declined'];
// Allowed status changes. moved_in and declined are final.
const TRANSITIONS = { submitted: ['approved', 'declined'], approved: ['moved_in', 'declined'] };

const SELECT_APP = `
  SELECT a.*, r.title AS room_title, r.location AS room_location, r.price AS room_price,
         r.capacity AS room_capacity,
         u.email AS user_email
  FROM applications a
  JOIN rooms r ON r.id = a.room_id
  JOIN users u ON u.id = a.user_id`;

// USER: submit an application (T&C must be accepted, enforced by schema + database)
async function createApplication(req, res) {
  const b = req.body;

  const { id, roomTitle } = await withTransaction(async (conn) => {
    const [[room]] = await conn.query('SELECT id, title, status FROM rooms WHERE id = ? FOR UPDATE', [b.room_id]);
    if (!room) throw new AppError('Room not found.', 404);
    if (room.status === 'maintenance') throw new AppError('This room is under maintenance right now.', 409);
    if (room.status !== 'vacant') throw new AppError('This room is full. Please choose another room.', 409);

    const [[tenancy]] = await conn.query(
      "SELECT id FROM tenants WHERE user_id = ? AND status = 'active'", [req.user.id]
    );
    if (tenancy) throw new AppError('You already have an active room.', 409);

    const [[dup]] = await conn.query(
      "SELECT id FROM applications WHERE user_id = ? AND room_id = ? AND status IN ('submitted','approved')",
      [req.user.id, b.room_id]
    );
    if (dup) throw new AppError('You already have an open application for this room.', 409);

    const [result] = await conn.query(
      `INSERT INTO applications
        (user_id, room_id, applicant_name, phone, school_or_workplace, emergency_contact_name,
         emergency_contact_phone, desired_move_in_date, message, terms_accepted, terms_accepted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())`,
      [req.user.id, b.room_id, b.applicant_name, b.phone, b.school_or_workplace,
       b.emergency_contact_name, b.emergency_contact_phone, b.desired_move_in_date, b.message || null]
    );
    await conn.query(
      `INSERT INTO application_history (application_id, old_status, new_status, changed_by, note)
       VALUES (?, NULL, 'submitted', ?, 'Application submitted')`,
      [result.insertId, req.user.id]
    );
    return { id: result.insertId, roomTitle: room.title };
  });

  await logActivity(req, {
    action: 'submit', entity: 'application', entityId: id,
    description: `${b.applicant_name} applied for ${roomTitle}`,
  });
  res.status(201).json({ success: true, data: { id } });
}

// USER: my own applications
async function listMine(req, res) {
  const [rows] = await pool.query(`${SELECT_APP} WHERE a.user_id = ? ORDER BY a.id DESC`, [req.user.id]);
  res.json({ success: true, data: rows });
}

// ADMIN: all applications (status, q, page, limit)
async function listAll(req, res) {
  const p = paging(req.query);
  const where = [];
  const params = [];

  const status = oneOf(req.query.status, STATUSES);
  if (status) { where.push('a.status = ?'); params.push(status); }
  const q = str(req.query.q);
  if (q) { where.push('(a.applicant_name LIKE ? OR r.title LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM applications a JOIN rooms r ON r.id = a.room_id ${clause}`, params
  );
  const [rows] = await pool.query(
    `${SELECT_APP} ${clause} ORDER BY a.id DESC LIMIT ? OFFSET ?`, [...params, p.limit, p.offset]
  );
  res.json({ success: true, data: rows, pagination: pageInfo(p, total) });
}

// OWNER or ADMIN: one application with its status timeline
async function getApplication(req, res) {
  const id = parseId(req.params.id);
  const [rows] = await pool.query(`${SELECT_APP} WHERE a.id = ?`, [id]);
  const app = rows[0];

  // Other people's applications look like they don't exist
  if (!app || (req.user.role !== 'admin' && app.user_id !== req.user.id)) {
    throw new AppError('Application not found.', 404);
  }

  const [history] = await pool.query(
    `SELECT h.old_status, h.new_status, h.note, h.created_at, u.full_name AS changed_by_name
     FROM application_history h LEFT JOIN users u ON u.id = h.changed_by
     WHERE h.application_id = ? ORDER BY h.id`,
    [id]
  );
  res.json({ success: true, data: { ...app, history } });
}

// ADMIN: approve / decline / move in
async function updateStatus(req, res) {
  const id = parseId(req.params.id);
  const { status, note, move_in_date, deposit_amount, monthly_rent, room_id } = req.body;

  await withTransaction(async (conn) => {
    const [[app]] = await conn.query('SELECT * FROM applications WHERE id = ? FOR UPDATE', [id]);
    if (!app) throw new AppError('Application not found.', 404);

    if (!(TRANSITIONS[app.status] || []).includes(status)) {
      throw new AppError(`An application that is ${app.status} cannot become ${status}.`, 409);
    }

    let historyNote = note || null;

    if (status === 'moved_in') {
      // The applicant picked a room TYPE (Solo, 2, 4, 6 or 8 people). The owner decides
      // where to place them: the room they applied for, or another room of the same type.
      const [[requested]] = await conn.query('SELECT capacity FROM rooms WHERE id = ?', [app.room_id]);
      const [[room]] = await conn.query(
        'SELECT id, title, price, capacity, status FROM rooms WHERE id = ? FOR UPDATE',
        [room_id ?? app.room_id]
      );
      if (!room) throw new AppError('Room not found.', 404);
      if (room.capacity !== requested.capacity) {
        throw new AppError('Choose a room of the same type the applicant applied for.', 400);
      }
      if (room.status === 'maintenance') throw new AppError('That room is under maintenance.', 409);

      const [[{ occupants }]] = await conn.query(
        "SELECT COUNT(*) AS occupants FROM tenants WHERE room_id = ? AND status = 'active'", [room.id]
      );
      if (occupants >= room.capacity) throw new AppError('That room is full. Choose another room.', 409);

      const moveIn = move_in_date || app.desired_move_in_date;
      const rent = monthly_rent ?? room.price; // price per person

      const [tenant] = await conn.query(
        `INSERT INTO tenants (user_id, room_id, application_id, move_in_date, deposit_amount, monthly_rent)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [app.user_id, room.id, app.id, moveIn, deposit_amount ?? 0, rent]
      );
      // A room counts as "occupied" (full) only when every bed is taken
      await conn.query('UPDATE rooms SET status = ? WHERE id = ?', [
        occupants + 1 >= room.capacity ? 'occupied' : 'vacant', room.id,
      ]);
      if (room.id !== app.room_id) {
        await conn.query('UPDATE applications SET room_id = ? WHERE id = ?', [room.id, app.id]);
        historyNote = note || `Placed in ${room.title}`;
      }
      // First month's rent is due on move-in day
      await conn.query('INSERT INTO payments (tenant_id, amount, due_date) VALUES (?, ?, ?)', [
        tenant.insertId, rent, moveIn,
      ]);
    }

    await conn.query(
      'UPDATE applications SET status = ?, decline_reason = ?, reviewed_by = ? WHERE id = ?',
      [status, status === 'declined' ? note || null : null, req.user.id, id]
    );
    await conn.query(
      `INSERT INTO application_history (application_id, old_status, new_status, changed_by, note)
       VALUES (?, ?, ?, ?, ?)`,
      [id, app.status, status, req.user.id, historyNote]
    );
  });

  // Names for the log (read after the change, so a placement in another room shows correctly)
  const [[info]] = await pool.query(
    `SELECT a.applicant_name, r.title AS room_title
     FROM applications a JOIN rooms r ON r.id = a.room_id WHERE a.id = ?`, [id]
  );
  const who = `${info.applicant_name}`;
  const text = {
    approved: ['approve', `Approved application #${id} of ${who} for ${info.room_title}`],
    declined: ['decline', `Declined application #${id} of ${who} for ${info.room_title}${note ? `. Reason: ${note}` : ''}`],
    moved_in: ['move_in', `Moved ${who} into ${info.room_title} (application #${id})`],
  }[status];
  await logActivity(req, { action: text[0], entity: 'application', entityId: id, description: text[1] });

  res.json({ success: true, message: `Application ${status.replace('_', ' ')}.` });
}

// ADMIN: delete (blocked automatically if a tenant record uses it)
async function deleteApplication(req, res) {
  const id = parseId(req.params.id);
  const [[app]] = await pool.query('SELECT applicant_name FROM applications WHERE id = ?', [id]);
  if (!app) throw new AppError('Application not found.', 404);

  await pool.query('DELETE FROM applications WHERE id = ?', [id]); // blocked (409) if a tenant record uses it
  await logActivity(req, {
    action: 'delete', entity: 'application', entityId: id,
    description: `Deleted application #${id} of ${app.applicant_name}`,
  });
  res.json({ success: true, message: 'Application deleted.' });
}

module.exports = {
  createApplication, listMine, listAll, getApplication, updateStatus, deleteApplication,
};

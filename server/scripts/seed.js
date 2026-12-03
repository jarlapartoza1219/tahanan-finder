// Fills the database with demo data for the project defense.
//
// Usage (from the server folder):
//   node scripts/seed.js --confirm
//
// WARNING: this DELETES all existing users, rooms, applications, tenants and payments
// (including your admin account) and replaces them with the demo data below.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const env = require('../src/config/env');
const { pool } = require('../src/config/db');
const { withTransaction } = require('../src/utils/transaction');

const DEMO_PASSWORD = 'Demo12345';

if (env.isProduction) {
  console.error('Refusing to seed a production database.');
  process.exit(1);
}
if (!process.argv.includes('--confirm')) {
  console.log('This will DELETE all existing data and load demo data.');
  console.log('If that is what you want, run:  node scripts/seed.js --confirm');
  process.exit(0);
}

// ---------- date helpers (everything is relative to today, so the data always looks fresh) ----------
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = (d, hour) => `${ymd(d)} ${pad(hour)}:00:00`;
const midnight = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const today = midnight();
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const monthsFrom = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, d.getDate());

// Tenants moved in on a fixed day of the month (max 28, same rule the app uses)
const dinoMoveIn = new Date(today.getFullYear(), today.getMonth() - 8, 5);   // paid up
const elenaMoveIn = new Date(today.getFullYear(), today.getMonth() - 6, 20); // behind on rent

// ---------- the data ----------
const USERS = [
  { key: 'admin', full_name: 'Rosario Reyes (Owner)', email: 'admin@tahanan.test', role: 'admin', type: null, phone: '09171110000' },
  { key: 'ana', full_name: 'Ana Lopez', email: 'ana@demo.test', role: 'user', type: 'student', phone: '09171110001' },
  { key: 'ben', full_name: 'Ben Garcia', email: 'ben@demo.test', role: 'user', type: 'worker', phone: '09171110002' },
  { key: 'carla', full_name: 'Carla Mendoza', email: 'carla@demo.test', role: 'user', type: 'student', phone: '09171110003' },
  { key: 'dino', full_name: 'Dino Ramos', email: 'dino@demo.test', role: 'user', type: 'worker', phone: '09171110004' },
  { key: 'elena', full_name: 'Elena Cruz', email: 'elena@demo.test', role: 'user', type: 'student', phone: '09171110005' },
  { key: 'felipe', full_name: 'Felipe Santos', email: 'felipe@demo.test', role: 'user', type: 'worker', phone: '09171110006' },
];

// price = per person, per month. Bigger rooms are cheaper per person.
const ROOMS = [
  { key: 'r101', title: 'Room 101 - Solo', location: 'Sapang Palay', price: 3800, capacity: 1, status: 'vacant', description: 'Private single room with a window and fan. Shared bathroom down the hall.' },
  { key: 'r102', title: 'Room 102 - Solo with CR', location: 'Sapang Palay', price: 4500, capacity: 1, status: 'vacant', description: 'Private room with your own comfort room. Quiet corner of the second floor.' },
  { key: 'r103', title: 'Room 103 - 2 Persons', location: 'Sapang Palay', price: 3000, capacity: 2, status: 'vacant', description: 'Shared by two people. Two beds, two lockers, and a shared study table.' },
  { key: 'r104', title: 'Room 104 - 4 Persons', location: 'Sapang Palay', price: 2000, capacity: 4, status: 'vacant', description: 'Bed space in a room shared by four. Lockers and a study area for each person.' },
  { key: 'r105', title: 'Room 105 - 8 Persons', location: 'Sapang Palay', price: 1500, capacity: 8, status: 'vacant', description: 'Our most affordable option: a bunk-bed room shared by eight, with a locker for each person.' },
  { key: 'r201', title: 'Room 201 - Solo Studio', location: 'Muzon', price: 5200, capacity: 1, status: 'occupied', description: 'Private studio with a small kitchenette and its own bathroom.' },
  { key: 'r202', title: 'Room 202 - 2 Persons', location: 'Muzon', price: 3400, capacity: 2, status: 'vacant', description: 'Shared by two. Own bathroom and a balcony.' },
  { key: 'r203', title: 'Room 203 - 4 Persons', location: 'Muzon', price: 2300, capacity: 4, status: 'vacant', description: 'Bed space in a room shared by four, with its own bathroom.' },
  { key: 'r204', title: 'Room 204 - 6 Persons', location: 'Muzon', price: 1800, capacity: 6, status: 'maintenance', description: 'Room shared by six. Currently being repainted.' },
  { key: 'r301', title: 'Room 301 - 2 Persons', location: 'Francisco Homes', price: 3200, capacity: 2, status: 'vacant', description: 'Shared by two in a quiet subdivision with 24-hour security.' },
  { key: 'r302', title: 'Room 302 - 6 Persons', location: 'Francisco Homes', price: 1900, capacity: 6, status: 'vacant', description: 'Bed space in a room shared by six, with shared kitchen access.' },
  { key: 'r303', title: 'Room 303 - 8 Persons', location: 'Francisco Homes', price: 1600, capacity: 8, status: 'vacant', description: 'Budget bunk-bed room shared by eight, near the main gate.' },
];

const APPLICATIONS = [
  // Pending: shows the admin queue (Ana applied to a Solo room and a 2-person room)
  { user: 'ana', room: 'r101', status: 'submitted', created: addDays(today, -2), desired: addDays(today, 12), place: 'Bulacan State University', em: ['Rosa Lopez', '09181110001'], message: 'I need a quiet room near campus.' },
  { user: 'ana', room: 'r103', status: 'submitted', created: addDays(today, -1), desired: addDays(today, 14), place: 'Bulacan State University', em: ['Rosa Lopez', '09181110001'], message: 'I would not mind sharing with one classmate.' },
  { user: 'ben', room: 'r104', status: 'submitted', created: addDays(today, -3), desired: addDays(today, 10), place: 'Sales associate, SM City SJDM', em: ['Luis Garcia', '09181110002'], message: null },
  // Approved: ready to be placed. Room 203 already has Elena, so Carla would be the 2nd of 4.
  { user: 'carla', room: 'r203', status: 'approved', created: addDays(today, -6), desired: addDays(today, 7), place: 'Bulacan Polytechnic College', em: ['Nena Mendoza', '09181110003'], message: 'I can move in right after my exams.' },
  // Moved in: these became tenants. Dino has the Solo studio (full), Elena shares a 4-person room.
  { user: 'dino', room: 'r201', status: 'moved_in', created: addDays(dinoMoveIn, -7), desired: dinoMoveIn, place: 'Call center, Quezon City', em: ['Ramon Ramos', '09181110004'], message: null,
    tenant: { moveIn: dinoMoveIn, deposit: 5200, rent: 5200, plan: 'paid_up' } },
  { user: 'elena', room: 'r203', status: 'moved_in', created: addDays(elenaMoveIn, -7), desired: elenaMoveIn, place: 'Bulacan State University', em: ['Tess Cruz', '09181110005'], message: null,
    tenant: { moveIn: elenaMoveIn, deposit: 2300, rent: 2300, plan: 'behind' } },
  // Declined
  { user: 'felipe', room: 'r302', status: 'declined', created: addDays(today, -9), desired: addDays(today, 3), place: 'Construction, Quezon City', em: ['Alma Santos', '09181110006'], message: null,
    reason: 'No bed was available for your preferred move-in date.' },
];

// ---------- run ----------
async function main() {
  const hash = await bcrypt.hash(DEMO_PASSWORD, 12);

  const oldImages = await withTransaction(async (conn) => {
    const [imgs] = await conn.query('SELECT image_path FROM room_images');

    // Wipe in an order that respects foreign keys
    for (const table of ['activity_logs', 'payments', 'tenants', 'application_history', 'applications', 'room_images', 'rooms', 'users']) {
      await conn.query(`DELETE FROM ${table}`);
    }

    const userId = {};
    for (const u of USERS) {
      const [r] = await conn.query(
        `INSERT INTO users (full_name, email, password_hash, phone, role, user_type) VALUES (?, ?, ?, ?, ?, ?)`,
        [u.full_name, u.email, hash, u.phone, u.role, u.type]
      );
      userId[u.key] = r.insertId;
    }
    const adminId = userId.admin;

    // Everything that happened, so the Activity log page is not empty. Sorted by time at the end.
    const logs = [];
    const nameOf = (key) => USERS.find((u) => u.key === key).full_name;
    const addLog = (when, userKey, action, entity, entityId, description) =>
      logs.push({ when, userKey, action, entity, entityId, description });

    const roomId = {};
    for (const r of ROOMS) {
      const [res] = await conn.query(
        `INSERT INTO rooms (title, description, location, price, capacity, status) VALUES (?, ?, ?, ?, ?, ?)`,
        [r.title, r.description, r.location, r.price, r.capacity, r.status]
      );
      roomId[r.key] = res.insertId;
      addLog(at(addDays(today, -60), 9), 'admin', 'create', 'room', res.insertId,
        `Created room "${r.title}" (${r.capacity === 1 ? 'Solo' : `${r.capacity} persons`}, ₱${r.price.toLocaleString('en-PH')} per person)`);
    }

    const history = (appId, from, to, by, note, when) =>
      conn.query(
        `INSERT INTO application_history (application_id, old_status, new_status, changed_by, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [appId, from, to, by, note, when]
      );

    const tenants = [];
    const registered = new Set();
    for (const a of APPLICATIONS) {
      const user = USERS.find((u) => u.key === a.user);
      const submittedAt = at(a.created, 9);
      const [res] = await conn.query(
        `INSERT INTO applications
          (user_id, room_id, applicant_name, phone, school_or_workplace, emergency_contact_name,
           emergency_contact_phone, desired_move_in_date, message, terms_accepted, terms_accepted_at,
           status, decline_reason, reviewed_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)`,
        [userId[a.user], roomId[a.room], user.full_name, user.phone, a.place, a.em[0], a.em[1],
         ymd(a.desired), a.message, submittedAt, a.status, a.reason || null,
         a.status === 'submitted' ? null : adminId, submittedAt]
      );
      const appId = res.insertId;
      const roomTitle = ROOMS.find((r) => r.key === a.room).title;
      if (!registered.has(a.user)) {
        registered.add(a.user);
        addLog(at(addDays(a.created, -1), 8), a.user, 'register', 'user', userId[a.user],
          `${user.full_name} created an account (${user.type})`);
      }
      addLog(submittedAt, a.user, 'submit', 'application', appId, `${user.full_name} applied for ${roomTitle}`);

      await history(appId, null, 'submitted', userId[a.user], 'Application submitted', submittedAt);
      if (a.status === 'approved' || a.status === 'moved_in') {
        await history(appId, 'submitted', 'approved', adminId, null, at(addDays(a.created, 1), 14));
        addLog(at(addDays(a.created, 1), 14), 'admin', 'approve', 'application', appId,
          `Approved application #${appId} of ${user.full_name} for ${roomTitle}`);
      }
      if (a.status === 'moved_in') {
        await history(appId, 'approved', 'moved_in', adminId, 'Moved in', at(a.tenant.moveIn, 10));
        addLog(at(a.tenant.moveIn, 10), 'admin', 'move_in', 'application', appId,
          `Moved ${user.full_name} into ${roomTitle} (application #${appId})`);
        tenants.push({ app: a, appId });
      }
      if (a.status === 'declined') {
        await history(appId, 'submitted', 'declined', adminId, a.reason, at(addDays(a.created, 2), 11));
        addLog(at(addDays(a.created, 2), 11), 'admin', 'decline', 'application', appId,
          `Declined application #${appId} of ${user.full_name} for ${roomTitle}. Reason: ${a.reason}`);
      }
    }

    // Tenants and their monthly rent records
    for (const { app, appId } of tenants) {
      const t = app.tenant;
      const [res] = await conn.query(
        `INSERT INTO tenants (user_id, room_id, application_id, move_in_date, deposit_amount, monthly_rent, status)
         VALUES (?, ?, ?, ?, ?, ?, 'active')`,
        [userId[app.user], roomId[app.room], appId, ymd(t.moveIn), t.deposit, t.rent]
      );
      const tenantId = res.insertId;

      // Dino: one record per month since move-in, all paid.
      // Elena: paid for the first four months, then behind (overdue) and one coming up.
      const months = t.plan === 'paid_up' ? 8 : 6;
      for (let k = 0; k <= months; k++) {
        const due = monthsFrom(t.moveIn, k);
        let status = 'paid';
        if (t.plan === 'behind' && k > 3) status = due < today ? 'overdue' : 'unpaid';
        // Elena's latest rent: she says she paid by GCash and is waiting for the owner to confirm
        const awaiting = t.plan === 'behind' && k === months;
        if (awaiting) status = 'pending';
        // Her older overdue rent was rejected once, so the tenant page shows a reason
        const rejected = t.plan === 'behind' && k === 4;
        const paidOn = status === 'paid' ? (due <= today ? due : today) : null;
        await conn.query(
          `INSERT INTO payments (tenant_id, amount, due_date, paid_date, status, method, reference_no, submitted_at, reject_reason, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [tenantId, t.rent, ymd(due), paidOn ? ymd(paidOn) : null, status,
           status === 'paid' ? (k % 2 ? 'GCash' : 'Cash') : awaiting ? 'GCash' : null,
           awaiting ? '4012345678901' : null,
           awaiting ? at(addDays(today, -1), 15) : null,
           rejected ? 'We could not find that GCash reference number. Please check it and try again.' : null,
           k === 0 ? 'First month rent' : null]
        );
        if (awaiting) {
          addLog(at(addDays(today, -1), 15), app.user, 'submit', 'payment', null,
            `${nameOf(app.user)} reported a GCash payment of \u20b1${t.rent.toLocaleString('en-PH')} (due ${ymd(due)}), ref 4012345678901. Waiting for confirmation`);
        }
        if (rejected) {
          addLog(at(addDays(today, -3), 11), 'admin', 'decline', 'payment', null,
            `Did not confirm the GCash payment of \u20b1${t.rent.toLocaleString('en-PH')} from ${nameOf(app.user)}. Reason: We could not find that GCash reference number. Please check it and try again.`);
        }
        if (status === 'paid') {
          addLog(at(paidOn, 10), 'admin', 'mark_paid', 'payment', null,
            `Marked the ₱${t.rent.toLocaleString('en-PH')} rent of ${nameOf(app.user)} (due ${ymd(due)}) as paid via ${k % 2 ? 'GCash' : 'Cash'}`);
        }
      }
    }
    // A few recent logins, plus one failed attempt, to show the security side of the log
    addLog(at(addDays(today, -1), 17), 'admin', 'login', 'user', adminId, `${nameOf('admin')} logged in`);
    addLog(at(addDays(today, -1), 18), null, 'login_failed', 'user', null, 'Failed login attempt for admin@tahanan.tset');
    addLog(at(today, 8), 'admin', 'login', 'user', adminId, `${nameOf('admin')} logged in`);

    // Demo GCash details (only filled in if the owner has not entered real ones yet)
    for (const [name, value] of [['gcash_number', '0917 123 4567'], ['gcash_name', 'Rosario Reyes'],
      ['cash_note', 'Hand the exact amount to the owner at the boarding house office.']]) {
      await conn.query('INSERT IGNORE INTO settings (name, value) VALUES (?, ?)', [name, '']);
      await conn.query("UPDATE settings SET value = ? WHERE name = ? AND value = ''", [value, name]);
    }

    logs.sort((x, y) => (x.when < y.when ? -1 : x.when > y.when ? 1 : 0)); // oldest first, so ids follow time
    for (const l of logs) {
      const u = l.userKey ? USERS.find((x) => x.key === l.userKey) : null;
      await conn.query(
        `INSERT INTO activity_logs (user_id, user_name, user_role, action, entity, entity_id, description, ip_address, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, '127.0.0.1', ?)`,
        [l.userKey ? userId[l.userKey] : null, u ? u.full_name : null, u ? u.role : null,
         l.action, l.entity, l.entityId, l.description, l.when]
      );
    }
    return imgs;
  });

  // Delete photo files that belonged to the rooms we just removed
  const uploads = path.join(__dirname, '..', 'uploads');
  await Promise.all(
    oldImages.map((i) => fs.promises.unlink(path.join(uploads, path.basename(i.image_path))).catch(() => {}))
  );

  const [[c]] = await pool.query(`
    SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM rooms) AS rooms,
           (SELECT COUNT(*) FROM applications) AS applications, (SELECT COUNT(*) FROM tenants) AS tenants,
           (SELECT COUNT(*) FROM payments) AS payments, (SELECT COUNT(*) FROM activity_logs) AS logs`);
  console.log('\nSeed complete.');
  console.log(`  ${c.users} users, ${c.rooms} rooms, ${c.applications} applications, ${c.tenants} tenants, ${c.payments} payments, ${c.logs} activity log entries\n`);
  console.log(`Demo accounts (the password for ALL of them is: ${DEMO_PASSWORD})`);
  const roles = {
    admin: 'ADMIN: dashboard, CRUD, reports', ana: 'two SUBMITTED applications', ben: 'one SUBMITTED application',
    carla: 'APPROVED application (ready to be placed in a room)', dino: 'TENANT, rent all paid', elena: 'TENANT, has overdue rent',
    felipe: 'DECLINED application',
  };
  for (const u of USERS) console.log(`  ${u.email.padEnd(22)} ${roles[u.key]}`);
  console.log('\nThese are demo accounts. Do not keep them on a real deployment.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    if (err.code === 'ER_NO_SUCH_TABLE' || err.code === 'ER_BAD_FIELD_ERROR' || err.code === 'WARN_DATA_TRUNCATED') {
      console.error('The database is missing a recent update. In MySQL Workbench, run server/database/migration-activity-logs.sql and then server/database/migration-payments.sql, and try again.');
    }
    process.exitCode = 1;
  })
  .finally(() => pool.end());

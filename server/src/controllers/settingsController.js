const { pool } = require('../config/db');
const { logActivity } = require('../utils/activityLog');

const KEYS = ['gcash_number', 'gcash_name', 'cash_note'];

// { gcash_number, gcash_name, cash_note }. Missing rows count as empty.
async function readPaymentSettings() {
  const [rows] = await pool.query('SELECT name, value FROM settings WHERE name IN (?)', [KEYS]);
  const out = Object.fromEntries(KEYS.map((k) => [k, '']));
  for (const r of rows) out[r.name] = r.value;
  return out;
}

// 09171234567 / +639171234567 / 0917-123-4567  ->  0917 123 4567
function formatNumber(value) {
  let d = value.replace(/[\s-]/g, '');
  if (d.startsWith('+63')) d = `0${d.slice(3)}`;
  return d ? `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}` : '';
}

// Any logged-in user: tenants need these to know where to pay. Not public.
async function getPaymentSettings(req, res) {
  res.json({ success: true, data: await readPaymentSettings() });
}

// ADMIN
async function updatePaymentSettings(req, res) {
  const before = await readPaymentSettings();
  const next = {
    gcash_number: formatNumber(req.body.gcash_number),
    gcash_name: req.body.gcash_name,
    cash_note: req.body.cash_note,
  };

  for (const key of KEYS) {
    await pool.query('INSERT IGNORE INTO settings (name, value) VALUES (?, ?)', [key, '']);
    await pool.query('UPDATE settings SET value = ? WHERE name = ?', [next[key], key]);
  }

  const changed = [];
  if (next.gcash_number !== before.gcash_number) changed.push('GCash number');
  if (next.gcash_name !== before.gcash_name) changed.push('GCash account name');
  if (next.cash_note !== before.cash_note) changed.push('cash note');
  await logActivity(req, {
    action: 'update', entity: 'setting',
    description: `Updated the payment settings${changed.length ? `: ${changed.join(', ')}` : ' (no changes)'}`,
  });
  res.json({ success: true, data: next });
}

module.exports = { readPaymentSettings, getPaymentSettings, updatePaymentSettings };

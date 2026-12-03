const { z } = require('zod');
const { today } = require('../utils/dates');
const { ROOM_SIZES } = require('../utils/roomSizes');

// ---------- building blocks ----------
const validDate = (s) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};
const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD.')
  .refine(validDate, 'Invalid date.');

const phone = z.string().trim().regex(/^[0-9+\-\s]{7,20}$/, 'Enter a valid phone number.');
const money = z.coerce.number().min(0, 'Cannot be negative.').max(10000000);
const positiveMoney = z.coerce.number().positive('Must be greater than 0.').max(10000000);
const text = (min, max, label) =>
  z.string().trim().min(min, `${label} is required.`).max(max, `${label} is too long.`);
const optionalText = (max) => z.string().trim().max(max).optional();

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password must be at most 72 characters.')
  .regex(/[A-Za-z]/, 'Password must contain a letter.')
  .regex(/[0-9]/, 'Password must contain a number.');

// ---------- rooms ----------
const roomSchema = z.object({
  title: text(2, 120, 'Title'),
  description: optionalText(2000),
  location: text(2, 150, 'Location'),
  price: positiveMoney,
  // Solo, 2, 4, 6 or 8 people share a room. price is per person.
  capacity: z.coerce.number().refine((n) => ROOM_SIZES.includes(n), 'Choose Solo, 2, 4, 6 or 8 people.'),
  // 'occupied' (full) is automatic. Only 'maintenance' is really chosen by the admin.
  status: z.enum(['vacant', 'occupied', 'maintenance']).default('vacant'),
});

// ---------- applications ----------
const applicationSchema = z.object({
  room_id: z.coerce.number().int().positive(),
  applicant_name: text(2, 100, 'Full name'),
  phone,
  school_or_workplace: text(2, 150, 'School or workplace'),
  emergency_contact_name: text(2, 100, 'Emergency contact name'),
  emergency_contact_phone: phone,
  desired_move_in_date: dateStr.refine((d) => d >= today(), 'Move-in date cannot be in the past.'),
  message: optionalText(1000),
  terms_accepted: z.literal(true, { message: 'You must accept the Terms and Conditions.' }),
});

const statusSchema = z.object({
  status: z.enum(['approved', 'declined', 'moved_in']),
  note: optionalText(255),
  // only used when status = moved_in
  move_in_date: dateStr.optional(),
  deposit_amount: money.optional(),
  monthly_rent: positiveMoney.optional(),
  // optional: place the applicant in a different room of the same type
  room_id: z.coerce.number().int().positive().optional(),
});

// ---------- tenants ----------
const tenantUpdateSchema = z.object({
  move_in_date: dateStr,
  deposit_amount: money,
  monthly_rent: positiveMoney,
});

const moveOutSchema = z.object({ move_out_date: dateStr.optional() });

// ---------- payments ----------
const paymentCreateSchema = z.object({
  tenant_id: z.coerce.number().int().positive(),
  amount: positiveMoney,
  due_date: dateStr,
  method: optionalText(30),
  notes: optionalText(255),
});

const paymentUpdateSchema = z.object({
  amount: positiveMoney,
  due_date: dateStr,
  status: z.enum(['paid', 'unpaid', 'overdue', 'pending']),
  paid_date: dateStr.optional(),
  method: optionalText(30),
  notes: optionalText(255),
});

const paySchema = z.object({ paid_date: dateStr.optional(), method: optionalText(30) });

// The tenant says "I paid" and how. GCash needs the reference number so the owner can check it.
const paymentSubmitSchema = z
  .object({
    method: z.enum(['cash', 'gcash'], { message: 'Choose how you paid.' }),
    reference_no: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9 -]{6,40}$/, 'Enter the reference number from your GCash receipt (6 to 40 letters or numbers).')
      .optional(),
  })
  .refine((d) => d.method !== 'gcash' || d.reference_no, {
    message: 'Enter the GCash reference number.',
    path: ['reference_no'],
  });

const paymentRejectSchema = z.object({ reason: optionalText(255) });

// The owner's payment details. Leave GCash number and name both empty to switch GCash off.
const paymentSettingsSchema = z
  .object({
    gcash_number: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || /^(09|\+639)\d{9}$/.test(v.replace(/[\s-]/g, '')),
        'Enter a valid GCash number, like 0917 123 4567.'
      ),
    gcash_name: z.string().trim().max(60, 'The name is too long.'),
    cash_note: z.string().trim().max(255, 'The note is too long.'),
  })
  .refine((d) => (d.gcash_number === '') === (d.gcash_name === ''), {
    message: 'Enter both the GCash number and the account name, or leave both empty.',
    path: ['gcash_name'],
  });

const generateSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use the format YYYY-MM.'),
});

// ---------- users (admin) ----------
const userCreateSchema = z.object({
  full_name: text(2, 100, 'Full name'),
  email: z.string().trim().toLowerCase().email('Enter a valid email.').max(150),
  password,
  phone: phone.optional(),
  role: z.enum(['admin', 'user']),
  user_type: z.enum(['student', 'worker']).nullable().optional(),
});

const userUpdateSchema = z.object({
  full_name: text(2, 100, 'Full name'),
  phone: phone.nullable().optional(),
  role: z.enum(['admin', 'user']),
  user_type: z.enum(['student', 'worker']).nullable().optional(),
  is_active: z.coerce.boolean(),
  password: password.optional(), // only to reset someone's password
});

module.exports = {
  roomSchema, applicationSchema, statusSchema, tenantUpdateSchema, moveOutSchema,
  paymentCreateSchema, paymentUpdateSchema, paySchema, generateSchema,
  paymentSubmitSchema, paymentRejectSchema, paymentSettingsSchema,
  userCreateSchema, userUpdateSchema,
};

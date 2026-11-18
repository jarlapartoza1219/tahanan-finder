const { z } = require('zod');

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password must be at most 72 characters.') // bcrypt ignores anything past 72 bytes
  .regex(/[A-Za-z]/, 'Password must contain a letter.')
  .regex(/[0-9]/, 'Password must contain a number.');

// NOTE: there is no "role" field here. Zod drops unknown keys,
// so a client cannot sneak in role: "admin".
const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required.').max(100),
  email: z.string().trim().toLowerCase().email('Enter a valid email.').max(150),
  password,
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,20}$/, 'Enter a valid phone number.')
    .optional(),
  user_type: z.enum(['student', 'worker'], {
    message: 'Choose student or worker.',
  }),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email.'),
  password: z.string().min(1, 'Password is required.').max(72),
});

module.exports = { registerSchema, loginSchema };

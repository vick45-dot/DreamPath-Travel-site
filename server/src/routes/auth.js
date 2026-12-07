const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { query } = require('../db/pool');
const { HttpError, asyncHandler } = require('../lib/errors');
const { normalizePhone } = require('../lib/phone');
const { requireAuth, signToken } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Enter your full name').max(80),
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(120),
    phone: z.string().transform((v, ctx) => {
      const p = normalizePhone(v);
      if (!p) ctx.addIssue({ code: 'custom', message: 'Enter a Safaricom number like 0712 345 678' });
      return p;
    }),
    password: z.string().min(8, 'Use at least 8 characters').max(100)
      .regex(/[A-Za-z]/, 'Include at least one letter').regex(/\d/, 'Include at least one number'),
    role: z.enum(['traveller', 'vendor']).default('traveller'),
    business_name: z.string().trim().max(80).optional(),
    consent: z.literal(true, { errorMap: () => ({ message: 'Agree to the data notice to create an account' }) }),
  })
  .refine((v) => v.role !== 'vendor' || (v.business_name && v.business_name.length >= 2), {
    path: ['business_name'], message: 'Enter your business name',
  });

const publicUser = (u) => ({
  user_id: u.user_id, full_name: u.full_name, email: u.email, phone: u.phone,
  role: u.role, vendor_status: u.vendor_status, business_name: u.business_name,
});

router.post('/register', validate(registerSchema), asyncHandler(async (req, res) => {
  const d = req.body;
  const hash = await bcrypt.hash(d.password, 10);
  try {
    const r = await query(
      `INSERT INTO users (full_name, phone, email, password_hash, role, vendor_status, business_name)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [d.full_name, d.phone, d.email, hash, d.role, d.role === 'vendor' ? 'pending' : null, d.role === 'vendor' ? d.business_name : null]
    );
    res.status(201).json({ token: signToken(r.rows[0]), user: publicUser(r.rows[0]) });
  } catch (err) {
    if (err.code === '23505') {
      throw new HttpError(409, err.constraint && err.constraint.includes('phone')
        ? 'That phone number already has an account' : 'That email already has an account');
    }
    throw err;
  }
}));

const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });

router.post('/login', validate(loginSchema), asyncHandler(async (req, res) => {
  const r = await query('SELECT * FROM users WHERE email = $1', [req.body.email]);
  const user = r.rows[0];
  const ok = await bcrypt.compare(req.body.password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, 'Email or password is incorrect');
  res.json({ token: signToken(user), user: publicUser(user) });
}));

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

module.exports = router;

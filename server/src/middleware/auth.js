const jwt = require('jsonwebtoken');
const config = require('../config');
const { query } = require('../db/pool');
const { HttpError, asyncHandler } = require('../lib/errors');

const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Log in to continue');
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch (_) {
    throw new HttpError(401, 'Your session has expired. Log in again.');
  }
  const res = await query(
    'SELECT user_id, full_name, email, phone, role, vendor_status, business_name FROM users WHERE user_id = $1',
    [payload.sub]
  );
  if (!res.rowCount) throw new HttpError(401, 'Account not found');
  req.user = res.rows[0];
  next();
});

const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user.role) ? next() : next(new HttpError(403, 'You do not have access to this'));

const signToken = (user) => jwt.sign({ sub: user.user_id, role: user.role }, config.jwtSecret, { expiresIn: config.jwtTtl });

module.exports = { requireAuth, requireRole, signToken };

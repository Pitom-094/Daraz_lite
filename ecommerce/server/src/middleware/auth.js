const jwt = require('jsonwebtoken');
const pool = require('../db');
const { HttpError } = require('../utils');

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) {
    return next(new HttpError(401, 'UNAUTHORIZED', 'Authentication token required'));
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return next(new HttpError(401, 'INVALID_TOKEN', 'Invalid or expired token'));
  }

  try {
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [payload.id]);
    if (!rows[0]) {
      return next(new HttpError(401, 'UNAUTHORIZED', 'User no longer exists'));
    }
    req.user = rows[0];
    next();
  } catch (err) {
    next(err);
  }
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(
        new HttpError(403, 'FORBIDDEN', `Requires role: ${roles.join(' or ')}`)
      );
    }
    next();
  };
}

function requireAdmin(req, res, next) {
  return requireRoles('ADMIN')(req, res, next);
}

module.exports = { requireAuth, requireAdmin, requireRoles };

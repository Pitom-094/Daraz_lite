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

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'ADMIN') {
    return next(new HttpError(403, 'FORBIDDEN', 'Admin access required'));
  }
  next();
}

module.exports = { requireAuth, requireAdmin };

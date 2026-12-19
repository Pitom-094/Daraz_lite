/**
 * Shared helpers for the e-commerce server.
 */

class HttpError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

function requireFields(body, fields) {
  const missing = fields.filter(
    (f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === ''
  );
  if (missing.length) {
    throw new HttpError(400, 'VALIDATION_ERROR', `Missing required field(s): ${missing.join(', ')}`);
  }
}

// Strip sensitive fields before sending a user object to the client
function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    bank_account: user.bank_account || null,
    bankSetupDone: Boolean(user.bank_account && user.bank_secret),
    created_at: user.created_at,
  };
}

module.exports = { HttpError, asyncHandler, requireFields, publicUser };

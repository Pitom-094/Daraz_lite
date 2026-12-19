/**
 * Shared helpers for the supplier service.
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

module.exports = { HttpError, asyncHandler, requireFields };

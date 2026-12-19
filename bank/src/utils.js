/**
 * Small shared helpers for the bank service.
 */

// Error with an HTTP status and a machine-readable code,
// e.g. new HttpError(400, 'INSUFFICIENT_FUNDS', 'Not enough balance')
class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Express 4 does not catch errors thrown in async handlers.
// Wrap every async route with this so errors reach the error handler.
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// Throws 400 if any of the given fields is missing/empty in body.
function requireFields(body, fields) {
  const missing = fields.filter(
    (f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === ''
  );
  if (missing.length) {
    throw new HttpError(400, 'VALIDATION_ERROR', `Missing required field(s): ${missing.join(', ')}`);
  }
}

// Validates a money amount: positive (or zero if allowed), max 2 decimals.
function parseAmount(value, { allowZero = false } = {}) {
  const n = Number(value);
  const ok = Number.isFinite(n) && (allowZero ? n >= 0 : n > 0);
  if (!ok) {
    throw new HttpError(400, 'INVALID_AMOUNT', `Amount must be a ${allowZero ? 'non-negative' : 'positive'} number`);
  }
  if (Math.abs(Math.round(n * 100) - n * 100) > 1e-6) {
    throw new HttpError(400, 'INVALID_AMOUNT', 'Amount can have at most 2 decimal places');
  }
  if (n > 9999999999.99) {
    throw new HttpError(400, 'INVALID_AMOUNT', 'Amount is too large');
  }
  return Math.round(n * 100) / 100;
}

// Remove the secret before sending an account to a client.
function publicAccount(acc) {
  if (!acc) return acc;
  const { secret, ...rest } = acc;
  return rest;
}

module.exports = { HttpError, asyncHandler, requireFields, parseAmount, publicAccount };

/**
 * Shared hardening helpers used by Bank, Supplier and E-commerce.
 * Each organisation still runs as its own process with its own database;
 * this package only removes duplicated infrastructure code.
 */
const { applyHardening, rateLimiter } = require('./hardening');
const { startServer } = require('./server');
const { httpRequest } = require('./httpClient');
const { TTLCache } = require('./cache');

module.exports = { applyHardening, rateLimiter, startServer, httpRequest, TTLCache };

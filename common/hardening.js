const crypto = require('crypto');
const helmet = require('helmet');
const compression = require('compression');
const { rateLimit } = require('express-rate-limit');

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/**
 * Rate limiter factory.
 * In development, requests from localhost are not limited, so local testing,
 * the smoke tests and service-to-service calls on one machine are never throttled.
 * In production (NODE_ENV=production) every client IP is limited.
 */
function rateLimiter({ windowMs = 60_000, limit = 600, name = 'api' } = {}) {
  const max = Number(process.env.RATE_LIMIT_MAX) || limit;
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (req) => process.env.NODE_ENV !== 'production' && LOOPBACK.has(req.ip),
    handler: (req, res) => {
      res.status(429).json({
        error: `Too many requests to ${name}. Please slow down and try again shortly.`,
        code: 'RATE_LIMITED',
      });
    },
  });
}

/**
 * Applies production middleware to an Express app:
 * - security headers (helmet)
 * - gzip compression
 * - request id + slow/error request logging
 * - JSON body size limit
 * - global rate limit
 */
function applyHardening(app, { serviceName, express, jsonLimit = '100kb', rateLimit: rl = 600 }) {
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // correct client IPs behind a load balancer / reverse proxy

  app.use(
    helmet({
      contentSecurityPolicy: false, // dashboards use inline scripts; React loads remote product photos
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(compression());

  // Request id + timing. Logs only slow (>1s) or failed (5xx) requests by default,
  // so logging itself doesn't become a bottleneck under heavy traffic.
  const logAll = process.env.LOG_LEVEL === 'debug';
  app.use((req, res, next) => {
    req.id = req.get('x-request-id') || crypto.randomUUID();
    res.setHeader('x-request-id', req.id);
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      if (logAll || res.statusCode >= 500 || ms > 1000) {
        console.log(
          `[${serviceName}] pid=${process.pid} ${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms id=${req.id}`
        );
      }
    });
    next();
  });

  app.use(express.json({ limit: jsonLimit }));
  app.use('/api', rateLimiter({ limit: rl, name: serviceName }));
}

module.exports = { applyHardening, rateLimiter };

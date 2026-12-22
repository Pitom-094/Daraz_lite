const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const { applyHardening, rateLimiter, startServer } = require('common');
const pool = require('./db');
const authRoutes = require('./routes/auth');
const catalogRoutes = require('./routes/catalog');
const orderRoutes = require('./routes/orders');
const roleRoutes = require('./routes/roles');

const PORT = Number(process.env.PORT) || 4000;

function buildApp() {
  const app = express();
  app.use(cors());
  applyHardening(app, { serviceName: 'ecommerce', express, rateLimit: 600 });

  // Stricter limits on expensive / abuse-prone endpoints (enforced in production)
  app.use(['/api/auth/login', '/api/auth/register'], rateLimiter({ limit: 30, name: 'login' }));
  app.use('/api/orders', rateLimiter({ limit: 120, name: 'checkout' }));

  app.get('/api/health', async (req, res) => {
    let db = 'down';
    try {
      await pool.query('SELECT 1');
      db = 'up';
    } catch (err) {
      db = `down (${err.code || err.message})`;
    }
    res.status(db === 'up' ? 200 : 503).json({
      service: 'ecommerce',
      status: db === 'up' ? 'ok' : 'degraded',
      db,
      pid: process.pid,
      uptime_s: Math.round(process.uptime()),
    });
  });

  app.use('/api', authRoutes);
  app.use('/api', catalogRoutes);
  app.use('/api', orderRoutes);
  app.use('/api', roleRoutes);

  // Serve built React UI (if built) so http://localhost:4000 also shows the website
  const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    // Hashed asset files can be cached for a long time; index.html must not be
    app.use('/assets', express.static(path.join(clientDist, 'assets'), { maxAge: '30d', immutable: true }));
    app.use(express.static(clientDist, { maxAge: 0 }));
    app.get(/^\/(?!api).*/, (req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use((req, res) => {
    res.status(404).json({ error: 'Route not found', code: 'NOT_FOUND' });
  });

  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON body', code: 'INVALID_JSON' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request body too large', code: 'PAYLOAD_TOO_LARGE' });
    }
    if (err.message === 'Queue limit reached.') {
      return res.status(503).json({ error: 'Server is busy, please retry', code: 'OVERLOADED' });
    }
    const status = err.status || 500;
    if (status >= 500) console.error(`[ecommerce] id=${req.id}`, err);
    res.status(status).json({
      error: status >= 500 && !err.code ? 'Internal server error' : err.message,
      code: err.code || 'INTERNAL_ERROR',
      ...(err.extra || {}),
    });
  });

  return app;
}

startServer({ name: 'E-commerce', port: PORT, buildApp, pool });

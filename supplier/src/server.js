const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const { applyHardening, startServer } = require('common');
const pool = require('./db');
const infoRoutes = require('./routes/info');
const supplyRoutes = require('./routes/supply');

const PORT = Number(process.env.PORT) || 4002;

function buildApp() {
  const app = express();
  app.use(cors());
  applyHardening(app, { serviceName: 'supplier', express, rateLimit: 5000 });
  app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: '1h' }));

  app.get('/api/health', async (req, res) => {
    let db = 'down';
    try {
      await pool.query('SELECT 1');
      db = 'up';
    } catch (err) {
      db = `down (${err.code || err.message})`;
    }
    res.status(db === 'up' ? 200 : 503).json({
      service: 'supplier',
      status: db === 'up' ? 'ok' : 'degraded',
      db,
      pid: process.pid,
      uptime_s: Math.round(process.uptime()),
    });
  });

  // API routes
  app.use('/api', infoRoutes);
  app.use('/api', supplyRoutes);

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
      return res.status(503).json({ error: 'Supplier is overloaded, please retry', code: 'OVERLOADED' });
    }
    const status = err.status || 500;
    if (status >= 500) console.error(`[supplier] id=${req.id}`, err);
    res.status(status).json({
      error: status >= 500 && !err.code ? 'Internal server error' : err.message,
      code: err.code || 'INTERNAL_ERROR',
      ...(err.extra || {}),
    });
  });

  return app;
}

startServer({ name: 'Supplier', port: PORT, buildApp, pool });

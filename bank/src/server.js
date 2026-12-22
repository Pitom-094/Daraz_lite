const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const { applyHardening, startServer } = require('common');
const pool = require('./db');
const accountRoutes = require('./routes/accounts');
const { transferRouter, txnRouter } = require('./routes/transactions');

const PORT = Number(process.env.PORT) || 4001;

function buildApp() {
  const app = express();
  app.use(cors());
  // Bank is called by other services, so its limit is high (only enforced in production)
  applyHardening(app, { serviceName: 'bank', express, rateLimit: 5000 });
  app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: '1h' }));

  // Health check - also tells us whether MySQL is reachable
  app.get('/api/health', async (req, res) => {
    let db = 'down';
    try {
      await pool.query('SELECT 1');
      db = 'up';
    } catch (err) {
      db = `down (${err.code || err.message})`;
    }
    res.status(db === 'up' ? 200 : 503).json({
      service: 'bank',
      status: db === 'up' ? 'ok' : 'degraded',
      db,
      pid: process.pid,
      uptime_s: Math.round(process.uptime()),
    });
  });

  // API routes
  app.use('/api/accounts', accountRoutes);
  app.use('/api/transfer', transferRouter);
  app.use('/api/transactions', txnRouter);

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({ error: 'Route not found', code: 'NOT_FOUND' });
  });

  // Central error handler
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON body', code: 'INVALID_JSON' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request body too large', code: 'PAYLOAD_TOO_LARGE' });
    }
    if (err.code === 'ER_LOCK_DEADLOCK' || err.code === 'ER_LOCK_WAIT_TIMEOUT') {
      return res.status(503).json({ error: 'Bank is busy, please retry', code: 'BANK_BUSY' });
    }
    if (err.message === 'Queue limit reached.') {
      return res.status(503).json({ error: 'Bank is overloaded, please retry', code: 'OVERLOADED' });
    }
    const status = err.status || 500;
    if (status >= 500) console.error(`[bank] id=${req.id}`, err);
    res.status(status).json({
      error: status >= 500 ? 'Internal server error' : err.message,
      code: status >= 500 ? 'INTERNAL_ERROR' : err.code || 'ERROR',
    });
  });

  return app;
}

startServer({ name: 'Bank', port: PORT, buildApp, pool });

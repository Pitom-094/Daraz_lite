const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const pool = require('./db');
const accountRoutes = require('./routes/accounts');
const { transferRouter, txnRouter } = require('./routes/transactions');

const app = express();
const PORT = process.env.PORT || 4001;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// Root - simple info so the browser doesn't show 404
app.get('/', (req, res) => {
  res.json({ service: 'Bank API', health: '/api/health' });
});

// Health check - also tells us whether MySQL is reachable
app.get('/api/health', async (req, res) => {
  let db = 'down';
  try {
    await pool.query('SELECT 1');
    db = 'up';
  } catch (err) {
    db = `down (${err.code || err.message})`;
  }
  res.json({ service: 'bank', status: 'ok', db });
});

// API routes
app.use('/api/accounts', accountRoutes);
app.use('/api/transfer', transferRouter);
app.use('/api/transactions', txnRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Central error handler
app.use((err, req, res, next) => {
  // Invalid JSON body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body', code: 'INVALID_JSON' });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    error: status >= 500 && !err.code ? 'Internal server error' : err.message,
    code: err.code || 'INTERNAL_ERROR',
  });
});

app.listen(PORT, () => {
  console.log(`Bank service running on http://localhost:${PORT}`);
});

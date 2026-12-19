const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const pool = require('./db');
const infoRoutes = require('./routes/info');
const supplyRoutes = require('./routes/supply');

const app = express();
const PORT = process.env.PORT || 4002;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// Root - simple info so the browser doesn't show 404
app.get('/', (req, res) => {
  res.json({ service: 'Supplier API', health: '/api/health' });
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
  res.json({ service: 'supplier', status: 'ok', db });
});

// API routes
app.use('/api', infoRoutes);
app.use('/api', supplyRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Central error handler
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body', code: 'INVALID_JSON' });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    error: status >= 500 && !err.code ? 'Internal server error' : err.message,
    code: err.code || 'INTERNAL_ERROR',
    ...(err.extra || {}),
  });
});

app.listen(PORT, () => {
  console.log(`Supplier service running on http://localhost:${PORT}`);
});

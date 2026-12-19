const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const pool = require('./db');
const authRoutes = require('./routes/auth');
const catalogRoutes = require('./routes/catalog');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// Root - simple info so the browser doesn't show 404
app.get('/', (req, res) => {
  res.json({ service: 'E-commerce API', health: '/api/health' });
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
  res.json({ service: 'ecommerce', status: 'ok', db });
});

// Part 4 routes: auth, bank-setup, products, balance
app.use('/api', authRoutes);
app.use('/api', catalogRoutes);
// TODO (Part 5): orders + supplier callback routes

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
  console.log(`E-commerce service running on http://localhost:${PORT}`);
});

const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const pool = require('./db');
const authRoutes = require('./routes/auth');
const catalogRoutes = require('./routes/catalog');
const orderRoutes = require('./routes/orders');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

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

// Part 4 & 5 routes
app.use('/api', authRoutes);
app.use('/api', catalogRoutes);
app.use('/api', orderRoutes);

// Serve built React UI (if built) so http://localhost:4000 also shows the website
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^\/(?!api).*/, (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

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

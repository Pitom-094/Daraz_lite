const mysql = require('mysql2/promise');

// In cluster mode each worker gets its own pool, so split the connection budget
// across workers to stay under MySQL's max_connections (default 151).
const workers = Number(process.env.WEB_WORKERS) || 1;
const poolSize =
  Number(process.env.DB_POOL_SIZE) || (workers > 1 ? Math.max(3, Math.floor(40 / workers)) : 15);

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: poolSize,
  queueLimit: Number(process.env.DB_QUEUE_LIMIT) || 1000, // fail fast instead of queueing forever under overload
  enableKeepAlive: true,
  keepAliveInitialDelay: 10_000,
  decimalNumbers: true, // return DECIMAL columns as JS numbers, not strings
});

module.exports = pool;

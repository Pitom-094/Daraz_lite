/**
 * Recreates the bank database from scratch:
 *   DROP + CREATE database  ->  run schema.sql  ->  run seed.sql
 * Usage: npm run db:init   (inside /bank, or from the root for all services)
 */
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mysql = require('mysql2/promise');

async function main() {
  const dbName = process.env.DB_NAME;
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });

  console.log(`[bank] Recreating database "${dbName}"...`);
  await conn.query(`DROP DATABASE IF EXISTS \`${dbName}\``);
  await conn.query(`CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.query(`USE \`${dbName}\``);

  const sqlDir = path.join(__dirname, '..', 'sql');
  await conn.query(fs.readFileSync(path.join(sqlDir, 'schema.sql'), 'utf8'));
  console.log('[bank] Schema created.');
  await conn.query(fs.readFileSync(path.join(sqlDir, 'seed.sql'), 'utf8'));
  console.log('[bank] Seed data inserted.');

  await conn.end();
  console.log('[bank] Done.');
}

main().catch((err) => {
  console.error('[bank] DB init failed:', err.code || '', err.message || '');
  if (err.code === 'ECONNREFUSED') console.error('  -> MySQL is not running. Start the MySQL80 service.');
  if (err.code === 'ER_ACCESS_DENIED_ERROR') console.error('  -> Wrong DB_USER / DB_PASSWORD in .env');
  process.exit(1);
});

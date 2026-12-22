/**
 * Recreates the e-commerce database from scratch:
 *   DROP + CREATE database -> schema.sql -> seed.sql -> admin user
 * Usage: npm run db:init
 */
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function main() {
  const dbName = process.env.DB_NAME;
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });

  console.log(`[ecommerce] Recreating database "${dbName}"...`);
  await conn.query(`DROP DATABASE IF EXISTS \`${dbName}\``);
  await conn.query(`CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.query(`USE \`${dbName}\``);

  const sqlDir = path.join(__dirname, '..', 'sql');
  await conn.query(fs.readFileSync(path.join(sqlDir, 'schema.sql'), 'utf8'));
  console.log('[ecommerce] Schema created.');
  await conn.query(fs.readFileSync(path.join(sqlDir, 'seed.sql'), 'utf8'));
  console.log('[ecommerce] Products inserted.');

  // Seeded multilayer role accounts
  const seedUsers = [
    ['Daraz Admin', 'admin@daraz.com', 'admin123', 'ADMIN'],
    ['Daraz Official Seller', 'seller@daraz.com', 'seller123', 'SELLER'],
    ['Kamrul Rider (Delivery)', 'delivery@daraz.com', 'delivery123', 'DELIVERY'],
    ['Sajib Rider (Delivery)', 'delivery2@daraz.com', 'delivery123', 'DELIVERY'],
  ];
  for (const [name, email, pass, role] of seedUsers) {
    const hash = await bcrypt.hash(pass, 10);
    await conn.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [name, email, hash, role]
    );
    console.log(`[ecommerce] ${role} account created (${email} / ${pass}).`);
  }

  await conn.end();
  console.log('[ecommerce] Done.');
}

main().catch((err) => {
  console.error('[ecommerce] DB init failed:', err.code || '', err.message || '');
  if (err.code === 'ECONNREFUSED') console.error('  -> MySQL is not running. Start the MySQL80 service.');
  if (err.code === 'ER_ACCESS_DENIED_ERROR') console.error('  -> Wrong DB_USER / DB_PASSWORD in .env');
  process.exit(1);
});

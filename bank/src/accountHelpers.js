const { HttpError } = require('./utils');

/**
 * Loads an account and checks its secret.
 * - 404 ACCOUNT_NOT_FOUND if it doesn't exist
 * - 401 INVALID_SECRET   if the secret is wrong
 *
 * `conn` can be the pool or a transaction connection.
 * Pass { lock: true } inside a transaction to lock the row (SELECT ... FOR UPDATE).
 */
async function authenticateAccount(conn, accountNo, secret, { lock = false } = {}) {
  const [rows] = await conn.query(
    `SELECT * FROM accounts WHERE account_no = ? ${lock ? 'FOR UPDATE' : ''}`,
    [String(accountNo)]
  );
  const account = rows[0];
  if (!account) {
    throw new HttpError(404, 'ACCOUNT_NOT_FOUND', `Account ${accountNo} does not exist`);
  }
  if (account.secret !== String(secret)) {
    throw new HttpError(401, 'INVALID_SECRET', 'Invalid account secret');
  }
  return account;
}

/**
 * Locks two accounts (FOR UPDATE) in a fixed order (by account_no)
 * so that concurrent transfers can never deadlock each other.
 * Returns a map { [account_no]: accountRow }.
 */
async function lockAccounts(conn, accountNos) {
  const [rows] = await conn.query(
    'SELECT * FROM accounts WHERE account_no IN (?) ORDER BY account_no FOR UPDATE',
    [accountNos.map(String)]
  );
  const map = {};
  rows.forEach((r) => (map[r.account_no] = r));
  return map;
}

// Runs `work(conn)` inside a MySQL transaction: COMMIT on success, ROLLBACK on error.
// Under heavy concurrency MySQL may abort a transaction with a deadlock or lock-wait
// timeout; those are safe to retry because the whole transaction was rolled back.
const RETRYABLE_DB_ERRORS = new Set(['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT']);

async function withTransaction(pool, work, { retries = 3 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await work(conn);
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback().catch(() => {});
      if (RETRYABLE_DB_ERRORS.has(err.code) && attempt < retries) {
        await new Promise((r) => setTimeout(r, 20 * 2 ** attempt + Math.random() * 20));
        continue;
      }
      throw err;
    } finally {
      conn.release();
    }
  }
}

module.exports = { authenticateAccount, lockAccounts, withTransaction };

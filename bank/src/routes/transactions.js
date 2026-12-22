/**
 * Transaction routes
 *
 * POST /api/transfer                     instant transfer (user -> e-commerce)
 * POST /api/transactions                 create a COLLECTABLE record (e-commerce -> supplier)
 * POST /api/transactions/:id/collect     receiver collects the record (single use)
 * POST /api/transactions/:id/cancel      payer cancels a pending record
 * GET  /api/transactions/:id             view one transaction
 * GET  /api/transactions                 list transactions (bank dashboard)
 *
 * Every money movement runs inside a MySQL transaction with the involved
 * rows locked (SELECT ... FOR UPDATE), so balances always stay consistent
 * and a record can never be collected twice.
 */
const express = require('express');
const pool = require('../db');
const { HttpError, asyncHandler, requireFields, parseAmount } = require('../utils');
const { authenticateAccount, lockAccounts, withTransaction } = require('../accountHelpers');

const transferRouter = express.Router();
const txnRouter = express.Router();

async function getTxn(conn, id, { lock = false } = {}) {
  const [rows] = await conn.query(
    `SELECT * FROM transactions WHERE id = ? ${lock ? 'FOR UPDATE' : ''}`,
    [id]
  );
  return rows[0];
}

function parseTxnId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid transaction id');
  }
  return id;
}

// Idempotency key from the `Idempotency-Key` header or body. Same key => same transaction.
function getIdempotencyKey(req) {
  const raw = req.get('idempotency-key') || req.body.idempotency_key;
  if (!raw) return null;
  const key = String(raw).trim();
  if (!key) return null;
  if (key.length > 100) throw new HttpError(400, 'VALIDATION_ERROR', 'Idempotency key too long (max 100)');
  return key;
}

async function findByIdempotencyKey(conn, key) {
  const [rows] = await conn.query('SELECT * FROM transactions WHERE idempotency_key = ?', [key]);
  return rows[0];
}

// A replayed request must describe exactly the same payment, otherwise it's a client bug
function assertSameRequest(existing, { from, to, amount, kind }) {
  if (
    existing.from_account !== from ||
    existing.to_account !== to ||
    Number(existing.amount) !== amount ||
    existing.kind !== kind
  ) {
    throw new HttpError(
      409,
      'IDEMPOTENCY_CONFLICT',
      'This idempotency key was already used for a different transaction'
    );
  }
}

// ---------------------------------------------------------------
// POST /api/transfer  - instant transfer
// body: { from_account, secret, to_account, amount, note?, idempotency_key? }
// If the same idempotency key is sent again (e.g. the caller timed out and retried),
// the original transaction is returned and money is NOT moved a second time.
// ---------------------------------------------------------------
transferRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['from_account', 'secret', 'to_account', 'amount']);
    const from = String(req.body.from_account);
    const to = String(req.body.to_account);
    const amount = parseAmount(req.body.amount);
    const note = req.body.note ? String(req.body.note).slice(0, 255) : null;
    const idemKey = getIdempotencyKey(req);

    if (from === to) throw new HttpError(400, 'SAME_ACCOUNT', 'Cannot transfer to the same account');

    const replay = async () => {
      const existing = await findByIdempotencyKey(pool, idemKey);
      if (!existing) return false;
      assertSameRequest(existing, { from, to, amount, kind: 'TRANSFER' });
      const payer = await authenticateAccount(pool, from, req.body.secret);
      res.status(200).json({
        message: 'Transfer already processed',
        replayed: true,
        transaction: existing,
        balance: payer.balance,
      });
      return true;
    };

    if (idemKey && (await replay())) return;

    let result;
    try {
      result = await withTransaction(pool, async (conn) => {
        const accounts = await lockAccounts(conn, [from, to]);
        const payer = accounts[from];
        const receiver = accounts[to];

        if (!payer) throw new HttpError(404, 'ACCOUNT_NOT_FOUND', `Account ${from} does not exist`);
        if (!receiver) throw new HttpError(404, 'ACCOUNT_NOT_FOUND', `Account ${to} does not exist`);
        if (payer.secret !== String(req.body.secret)) {
          throw new HttpError(401, 'INVALID_SECRET', 'Invalid account secret');
        }
        if (payer.balance < amount) {
          throw new HttpError(400, 'INSUFFICIENT_FUNDS', `Insufficient balance. Available: ${payer.balance}`);
        }

        await conn.query('UPDATE accounts SET balance = balance - ? WHERE account_no = ?', [amount, from]);
        await conn.query('UPDATE accounts SET balance = balance + ? WHERE account_no = ?', [amount, to]);
        const [ins] = await conn.query(
          `INSERT INTO transactions (from_account, to_account, amount, kind, status, note, idempotency_key, completed_at)
           VALUES (?, ?, ?, 'TRANSFER', 'COMPLETED', ?, ?, NOW())`,
          [from, to, amount, note, idemKey]
        );

        const txn = await getTxn(conn, ins.insertId);
        const [[{ balance }]] = await conn.query('SELECT balance FROM accounts WHERE account_no = ?', [from]);
        return { txn, balance };
      });
    } catch (err) {
      // Two identical requests raced: the loser's whole transaction (incl. balance changes)
      // was rolled back by the UNIQUE constraint, so return the winner's result.
      if (idemKey && err.code === 'ER_DUP_ENTRY' && (await replay())) return;
      throw err;
    }

    res.status(201).json({
      message: 'Transfer successful',
      transaction: result.txn,
      balance: result.balance, // payer's new balance
    });
  })
);

// ---------------------------------------------------------------
// POST /api/transactions  - create a COLLECTABLE record
// body: { from_account, secret, to_account, amount, note?, idempotency_key? }
// Money is NOT moved yet; the receiver collects it later.
// ---------------------------------------------------------------
txnRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['from_account', 'secret', 'to_account', 'amount']);
    const from = String(req.body.from_account);
    const to = String(req.body.to_account);
    const amount = parseAmount(req.body.amount);
    const note = req.body.note ? String(req.body.note).slice(0, 255) : null;
    const idemKey = getIdempotencyKey(req);

    if (from === to) throw new HttpError(400, 'SAME_ACCOUNT', 'Payer and receiver cannot be the same account');

    const payer = await authenticateAccount(pool, from, req.body.secret);

    const replay = async () => {
      const existing = await findByIdempotencyKey(pool, idemKey);
      if (!existing) return false;
      assertSameRequest(existing, { from, to, amount, kind: 'COLLECTABLE' });
      res.status(200).json({ message: 'Transaction record already exists', replayed: true, transaction: existing });
      return true;
    };
    if (idemKey && (await replay())) return;

    const [[receiver]] = await pool.query('SELECT account_no FROM accounts WHERE account_no = ?', [to]);
    if (!receiver) throw new HttpError(404, 'ACCOUNT_NOT_FOUND', `Account ${to} does not exist`);

    // Early check so we don't create records that can never be paid
    if (payer.balance < amount) {
      throw new HttpError(400, 'INSUFFICIENT_FUNDS', `Insufficient balance. Available: ${payer.balance}`);
    }

    let ins;
    try {
      [ins] = await pool.query(
        `INSERT INTO transactions (from_account, to_account, amount, kind, status, note, idempotency_key)
         VALUES (?, ?, ?, 'COLLECTABLE', 'PENDING', ?, ?)`,
        [from, to, amount, note, idemKey]
      );
    } catch (err) {
      if (idemKey && err.code === 'ER_DUP_ENTRY' && (await replay())) return;
      throw err;
    }
    const txn = await getTxn(pool, ins.insertId);
    res.status(201).json({ message: 'Transaction record created', transaction: txn });
  })
);

// ---------------------------------------------------------------
// POST /api/transactions/:id/collect  - receiver collects the money
// body: { account_no, secret, expected_amount? }
// ---------------------------------------------------------------
txnRouter.post(
  '/:id/collect',
  asyncHandler(async (req, res) => {
    const id = parseTxnId(req.params.id);
    requireFields(req.body, ['account_no', 'secret']);
    const collectorNo = String(req.body.account_no);

    const result = await withTransaction(pool, async (conn) => {
      // Lock the record first, so two collect requests can't both succeed
      const txn = await getTxn(conn, id, { lock: true });
      if (!txn) throw new HttpError(404, 'TXN_NOT_FOUND', `Transaction ${id} does not exist`);
      if (txn.kind !== 'COLLECTABLE') {
        throw new HttpError(400, 'TXN_NOT_COLLECTABLE', 'This transaction cannot be collected');
      }
      if (txn.to_account !== collectorNo) {
        throw new HttpError(403, 'NOT_RECIPIENT', 'This transaction is not addressed to your account');
      }

      const accounts = await lockAccounts(conn, [txn.from_account, txn.to_account]);
      const payer = accounts[txn.from_account];
      const collector = accounts[txn.to_account];

      if (collector.secret !== String(req.body.secret)) {
        throw new HttpError(401, 'INVALID_SECRET', 'Invalid account secret');
      }
      if (txn.status === 'COMPLETED') {
        throw new HttpError(409, 'TXN_ALREADY_COLLECTED', 'This transaction has already been collected');
      }
      if (txn.status === 'CANCELLED') {
        throw new HttpError(409, 'TXN_CANCELLED', 'This transaction has been cancelled');
      }
      if (req.body.expected_amount !== undefined && parseAmount(req.body.expected_amount) !== txn.amount) {
        throw new HttpError(400, 'AMOUNT_MISMATCH', `Transaction amount is ${txn.amount}, expected ${req.body.expected_amount}`);
      }
      if (payer.balance < txn.amount) {
        throw new HttpError(400, 'INSUFFICIENT_FUNDS', 'Payer does not have enough balance to cover this transaction');
      }

      await conn.query('UPDATE accounts SET balance = balance - ? WHERE account_no = ?', [txn.amount, txn.from_account]);
      await conn.query('UPDATE accounts SET balance = balance + ? WHERE account_no = ?', [txn.amount, txn.to_account]);
      await conn.query(
        "UPDATE transactions SET status = 'COMPLETED', completed_at = NOW() WHERE id = ?",
        [id]
      );

      const updated = await getTxn(conn, id);
      const [[{ balance }]] = await conn.query('SELECT balance FROM accounts WHERE account_no = ?', [collectorNo]);
      return { txn: updated, balance };
    });

    res.json({
      message: 'Transaction collected successfully',
      transaction: result.txn,
      balance: result.balance, // collector's new balance
    });
  })
);

// ---------------------------------------------------------------
// POST /api/transactions/:id/cancel  - payer cancels a PENDING record
// body: { account_no, secret }
// ---------------------------------------------------------------
txnRouter.post(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const id = parseTxnId(req.params.id);
    requireFields(req.body, ['account_no', 'secret']);

    const txn = await withTransaction(pool, async (conn) => {
      const t = await getTxn(conn, id, { lock: true });
      if (!t) throw new HttpError(404, 'TXN_NOT_FOUND', `Transaction ${id} does not exist`);
      if (t.from_account !== String(req.body.account_no)) {
        throw new HttpError(403, 'NOT_PAYER', 'Only the payer can cancel this transaction');
      }
      await authenticateAccount(conn, req.body.account_no, req.body.secret);
      if (t.kind !== 'COLLECTABLE' || t.status !== 'PENDING') {
        throw new HttpError(409, 'TXN_NOT_PENDING', `Only pending records can be cancelled (status: ${t.status})`);
      }
      await conn.query("UPDATE transactions SET status = 'CANCELLED' WHERE id = ?", [id]);
      return getTxn(conn, id);
    });

    res.json({ message: 'Transaction cancelled', transaction: txn });
  })
);

// ---------------------------------------------------------------
// GET /api/transactions/:id  - view a transaction record
// ---------------------------------------------------------------
txnRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseTxnId(req.params.id);
    const txn = await getTxn(pool, id);
    if (!txn) throw new HttpError(404, 'TXN_NOT_FOUND', `Transaction ${id} does not exist`);
    res.json({ transaction: txn });
  })
);

// ---------------------------------------------------------------
// GET /api/transactions?account=&status=&kind=&limit=
// Bank dashboard listing
// ---------------------------------------------------------------
txnRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    if (req.query.account) {
      where.push('(from_account = ? OR to_account = ?)');
      params.push(String(req.query.account), String(req.query.account));
    }
    if (req.query.status) {
      where.push('status = ?');
      params.push(String(req.query.status).toUpperCase());
    }
    if (req.query.kind) {
      where.push('kind = ?');
      params.push(String(req.query.kind).toUpperCase());
    }
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const [rows] = await pool.query(
      `SELECT * FROM transactions ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY id DESC LIMIT ${limit}`,
      params
    );
    res.json({ transactions: rows });
  })
);

module.exports = { transferRouter, txnRouter };

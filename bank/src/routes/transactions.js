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

// ---------------------------------------------------------------
// POST /api/transfer  - instant transfer
// body: { from_account, secret, to_account, amount, note? }
// ---------------------------------------------------------------
transferRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['from_account', 'secret', 'to_account', 'amount']);
    const from = String(req.body.from_account);
    const to = String(req.body.to_account);
    const amount = parseAmount(req.body.amount);
    const note = req.body.note ? String(req.body.note).slice(0, 255) : null;

    if (from === to) throw new HttpError(400, 'SAME_ACCOUNT', 'Cannot transfer to the same account');

    const result = await withTransaction(pool, async (conn) => {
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
        `INSERT INTO transactions (from_account, to_account, amount, kind, status, note, completed_at)
         VALUES (?, ?, ?, 'TRANSFER', 'COMPLETED', ?, NOW())`,
        [from, to, amount, note]
      );

      const txn = await getTxn(conn, ins.insertId);
      const [[{ balance }]] = await conn.query('SELECT balance FROM accounts WHERE account_no = ?', [from]);
      return { txn, balance };
    });

    res.status(201).json({
      message: 'Transfer successful',
      transaction: result.txn,
      balance: result.balance, // payer's new balance
    });
  })
);

// ---------------------------------------------------------------
// POST /api/transactions  - create a COLLECTABLE record
// body: { from_account, secret, to_account, amount, note? }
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

    if (from === to) throw new HttpError(400, 'SAME_ACCOUNT', 'Payer and receiver cannot be the same account');

    const payer = await authenticateAccount(pool, from, req.body.secret);
    const [[receiver]] = await pool.query('SELECT account_no FROM accounts WHERE account_no = ?', [to]);
    if (!receiver) throw new HttpError(404, 'ACCOUNT_NOT_FOUND', `Account ${to} does not exist`);

    // Early check so we don't create records that can never be paid
    if (payer.balance < amount) {
      throw new HttpError(400, 'INSUFFICIENT_FUNDS', `Insufficient balance. Available: ${payer.balance}`);
    }

    const [ins] = await pool.query(
      `INSERT INTO transactions (from_account, to_account, amount, kind, status, note)
       VALUES (?, ?, ?, 'COLLECTABLE', 'PENDING', ?)`,
      [from, to, amount, note]
    );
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

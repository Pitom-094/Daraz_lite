/**
 * Account routes  (mounted at /api/accounts)
 *
 * POST /api/accounts            open a new account
 * GET  /api/accounts            list all accounts (bank dashboard, no secrets)
 * POST /api/accounts/verify     check account_no + secret
 * POST /api/accounts/balance    get balance (needs secret)
 * POST /api/accounts/statement  get own transaction history (needs secret)
 */
const express = require('express');
const pool = require('../db');
const { HttpError, asyncHandler, requireFields, parseAmount, publicAccount } = require('../utils');
const { authenticateAccount } = require('../accountHelpers');

const router = express.Router();
const ACCOUNT_TYPES = ['USER', 'ECOMMERCE', 'SUPPLIER'];

// Open a new account. Account number = highest existing number + 1.
router.post(
  '/',
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['holder_name', 'secret']);
    const holderName = String(req.body.holder_name).trim();
    const secret = String(req.body.secret);
    const type = (req.body.type || 'USER').toUpperCase();
    const initialBalance =
      req.body.initial_balance === undefined ? 0 : parseAmount(req.body.initial_balance, { allowZero: true });

    if (!ACCOUNT_TYPES.includes(type)) {
      throw new HttpError(400, 'VALIDATION_ERROR', `type must be one of ${ACCOUNT_TYPES.join(', ')}`);
    }
    if (secret.length < 4) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Secret must be at least 4 characters');
    }

    // Retry a few times in case two accounts are opened at the same moment
    for (let attempt = 0; attempt < 3; attempt++) {
      const [[{ maxNo }]] = await pool.query(
        'SELECT COALESCE(MAX(CAST(account_no AS UNSIGNED)), 3000) AS maxNo FROM accounts'
      );
      const accountNo = String(Number(maxNo) + 1);
      try {
        await pool.query(
          'INSERT INTO accounts (account_no, holder_name, secret, balance, type) VALUES (?, ?, ?, ?, ?)',
          [accountNo, holderName, secret, initialBalance, type]
        );
        const [[account]] = await pool.query('SELECT * FROM accounts WHERE account_no = ?', [accountNo]);
        return res.status(201).json({ message: 'Account opened successfully', account: publicAccount(account) });
      } catch (err) {
        if (err.code !== 'ER_DUP_ENTRY') throw err;
      }
    }
    throw new HttpError(500, 'ACCOUNT_CREATE_FAILED', 'Could not generate an account number, try again');
  })
);

// List all accounts (for the bank dashboard). Secrets are never returned.
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      'SELECT account_no, holder_name, balance, type, created_at FROM accounts ORDER BY account_no'
    );
    res.json({ accounts: rows });
  })
);

// Verify account number + secret (used by e-commerce during bank setup)
router.post(
  '/verify',
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['account_no', 'secret']);
    const account = await authenticateAccount(pool, req.body.account_no, req.body.secret);
    res.json({
      valid: true,
      account_no: account.account_no,
      holder_name: account.holder_name,
      type: account.type,
    });
  })
);

// Get balance
router.post(
  '/balance',
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['account_no', 'secret']);
    const account = await authenticateAccount(pool, req.body.account_no, req.body.secret);
    res.json({
      account_no: account.account_no,
      holder_name: account.holder_name,
      balance: account.balance,
    });
  })
);

// Get own transaction history
router.post(
  '/statement',
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['account_no', 'secret']);
    const account = await authenticateAccount(pool, req.body.account_no, req.body.secret);
    const [txns] = await pool.query(
      `SELECT * FROM transactions
       WHERE from_account = ? OR to_account = ?
       ORDER BY id DESC LIMIT 100`,
      [account.account_no, account.account_no]
    );
    res.json({
      account_no: account.account_no,
      holder_name: account.holder_name,
      balance: account.balance,
      transactions: txns,
    });
  })
);

module.exports = router;

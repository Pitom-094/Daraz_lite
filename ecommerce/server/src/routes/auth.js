/**
 * Auth & bank-setup routes (mounted at /api)
 *
 * POST /api/auth/register   create a user account
 * POST /api/auth/login      get JWT token
 * GET  /api/me              current user + bankSetupDone flag
 * POST /api/bank-setup      link a bank account (verified against Bank API)
 */
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const { HttpError, asyncHandler, requireFields, publicUser } = require('../utils');
const { requireAuth } = require('../middleware/auth');
const { setupBankAccount } = require('../clients');

const router = express.Router();

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
}

router.post(
  '/auth/register',
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['name', 'email', 'password']);
    const name = String(req.body.name).trim();
    const email = String(req.body.email).trim().toLowerCase();
    const password = String(req.body.password);

    if (password.length < 4) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Password must be at least 4 characters');
    }

    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      throw new HttpError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
    }

    const allowedRoles = ['USER', 'SELLER', 'DELIVERY'];
    const requestedRole = String(req.body.role || 'USER').toUpperCase();
    const role = allowedRoles.includes(requestedRole) ? requestedRole : 'USER';

    const passwordHash = await bcrypt.hash(password, 10);
    const [ins] = await pool.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [name, email, passwordHash, role]
    );

    const [[user]] = await pool.query('SELECT * FROM users WHERE id = ?', [ins.insertId]);
    res.status(201).json({
      message: 'Registration successful',
      token: signToken(user),
      user: publicUser(user),
    });
  })
);

router.post(
  '/auth/login',
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['email', 'password']);
    const email = String(req.body.email).trim().toLowerCase();
    const password = String(req.body.password);

    const [[user]] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (!user) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    res.json({
      message: 'Login successful',
      token: signToken(user),
      user: publicUser(user),
    });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: publicUser(req.user) });
  })
);

router.post(
  '/bank-setup',
  requireAuth,
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['account_no', 'secret']);
    const accountNo = String(req.body.account_no).trim();
    const secret = String(req.body.secret);

    // Verify existing account OR create this account_no + secret instantly in Bank
    const bankInfo = await setupBankAccount(
      accountNo,
      secret,
      req.user.name,
      req.body.initial_balance
    );

    await pool.query('UPDATE users SET bank_account = ?, bank_secret = ? WHERE id = ?', [
      bankInfo.account_no,
      secret,
      req.user.id,
    ]);

    const [[updated]] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    res.json({
      message: bankInfo.created
        ? 'Bank account created and linked!'
        : 'Existing bank account linked successfully!',
      user: publicUser(updated),
      bank: bankInfo,
    });
  })
);

module.exports = router;

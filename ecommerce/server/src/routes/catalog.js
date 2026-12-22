/**
 * Catalog & user balance routes (mounted at /api)
 *
 * GET /api/products   list the 3 products
 * GET /api/balance    get the logged-in user's bank balance
 */
const express = require('express');
const { TTLCache } = require('common');
const pool = require('../db');
const { HttpError, asyncHandler } = require('../utils');
const { requireAuth } = require('../middleware/auth');
const { getBankBalance } = require('../clients');

const router = express.Router();
const productCache = new TTLCache(30_000); // cache the 3 products for 30s

router.get(
  '/products',
  asyncHandler(async (req, res) => {
    const rows = await productCache.wrap('products', async () => {
      const [r] = await pool.query(
        'SELECT id, sku, name, description, image_url, price FROM products ORDER BY id'
      );
      return r;
    });
    res.setHeader('Cache-Control', 'public, max-age=30');
    res.json({ products: rows });
  })
);

router.get(
  '/balance',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user.bank_account || !req.user.bank_secret) {
      throw new HttpError(400, 'BANK_NOT_LINKED', 'Please complete your bank account setup first');
    }
    const data = await getBankBalance(req.user.bank_account, req.user.bank_secret);
    res.json(data);
  })
);

module.exports = router;

/**
 * Catalog & user balance routes (mounted at /api)
 *
 * GET /api/products   list products (cached 30s, invalidated when Seller edits catalog)
 * GET /api/balance    get the logged-in user's bank balance
 */
const express = require('express');
const { TTLCache } = require('common');
const pool = require('../db');
const { HttpError, asyncHandler } = require('../utils');
const { requireAuth } = require('../middleware/auth');
const { getBankBalance } = require('../clients');

const router = express.Router();
const productCache = new TTLCache(30_000);

function clearProductCache() {
  productCache.clear();
}

router.get(
  '/products',
  asyncHandler(async (req, res) => {
    const rows = await productCache.wrap('products', async () => {
      const [r] = await pool.query(
        'SELECT id, sku, name, description, image_url, price, discount_percent FROM products ORDER BY id'
      );
      return r.map((p) => {
        const discount = Number(p.discount_percent || 0);
        const effectivePrice =
          discount > 0 ? Math.round(p.price * (1 - discount / 100) * 100) / 100 : Number(p.price);
        return {
          ...p,
          price: Number(p.price),
          discount_percent: discount,
          effective_price: effectivePrice,
        };
      });
    });
    res.setHeader('Cache-Control', 'public, max-age=15');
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
    const data = await getBankBalance(req.user.bank_account, req.user.bank_secret, req.id);
    res.json(data);
  })
);

router.clearProductCache = clearProductCache;
module.exports = router;

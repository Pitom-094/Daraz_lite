/**
 * Info routes for the supplier (mounted at /api)
 *
 * GET /api/products   list products and supplier unit costs
 * GET /api/balance    get supplier's own bank balance via Bank API
 */
const express = require('express');
const pool = require('../db');
const { asyncHandler } = require('../utils');
const { getBankBalance } = require('../clients');

const router = express.Router();

router.get(
  '/products',
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query('SELECT id, sku, name, unit_cost, stock FROM products ORDER BY id');
    res.json({ products: rows });
  })
);

router.get(
  '/balance',
  asyncHandler(async (req, res) => {
    const data = await getBankBalance();
    res.json(data);
  })
);

module.exports = router;

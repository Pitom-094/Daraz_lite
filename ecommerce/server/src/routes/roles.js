/**
 * Role-based portal routes for Seller & Delivery Man (mounted at /api)
 *
 * GET  /api/seller/overview            products, sales metrics, and recent orders (SELLER / ADMIN)
 * GET  /api/delivery/orders            delivery queue with customer & item info (DELIVERY / ADMIN)
 * POST /api/delivery/orders/:id/deliver mark an order as SUPPLIED (DELIVERY / ADMIN)
 */
const express = require('express');
const pool = require('../db');
const { HttpError, asyncHandler } = require('../utils');
const { requireAuth, requireRoles } = require('../middleware/auth');

const router = express.Router();

// ---------------------------------------------------------------
// GET /api/seller/overview
// ---------------------------------------------------------------
router.get(
  '/seller/overview',
  requireAuth,
  requireRoles('SELLER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const [products] = await pool.query(
      `SELECT p.id, p.sku, p.name, p.description, p.price, p.supplier_cost,
              COALESCE(SUM(oi.quantity), 0) AS units_sold,
              COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS revenue,
              COALESCE(SUM(oi.quantity * (oi.unit_price - oi.unit_supplier_cost)), 0) AS profit
       FROM products p
       LEFT JOIN order_items oi ON oi.product_id = p.id
       GROUP BY p.id
       ORDER BY p.id`
    );

    const [orders] = await pool.query(
      `SELECT o.*, u.name AS user_name, u.email AS user_email
       FROM orders o
       JOIN users u ON u.id = o.user_id
       ORDER BY o.id DESC LIMIT 50`
    );

    if (orders.length) {
      const ids = orders.map((o) => o.id);
      const [items] = await pool.query(
        `SELECT oi.order_id, oi.quantity, oi.unit_price, p.name, p.sku
         FROM order_items oi
         JOIN products p ON p.id = oi.product_id
         WHERE oi.order_id IN (?)`,
        [ids]
      );
      const map = new Map();
      for (const it of items) {
        if (!map.has(it.order_id)) map.set(it.order_id, []);
        map.get(it.order_id).push(it);
      }
      for (const o of orders) o.items = map.get(o.id) || [];
    }

    const totalRevenue = products.reduce((s, p) => s + Number(p.revenue), 0);
    const totalProfit = products.reduce((s, p) => s + Number(p.profit), 0);
    const totalUnits = products.reduce((s, p) => s + Number(p.units_sold), 0);

    res.json({
      summary: {
        total_revenue: Math.round(totalRevenue * 100) / 100,
        total_profit: Math.round(totalProfit * 100) / 100,
        total_units_sold: totalUnits,
        total_orders: orders.length,
      },
      products: products.map((p) => ({
        ...p,
        units_sold: Number(p.units_sold),
        revenue: Number(p.revenue),
        profit: Number(p.profit),
      })),
      orders,
    });
  })
);

// ---------------------------------------------------------------
// GET /api/delivery/orders
// ---------------------------------------------------------------
router.get(
  '/delivery/orders',
  requireAuth,
  requireRoles('DELIVERY', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const [orders] = await pool.query(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email
       FROM orders o
       JOIN users u ON u.id = o.user_id
       ORDER BY FIELD(o.status, 'PROCESSING', 'PAID', 'SUPPLIED', 'FAILED'), o.id DESC
       LIMIT 100`
    );

    if (orders.length) {
      const ids = orders.map((o) => o.id);
      const [items] = await pool.query(
        `SELECT oi.order_id, oi.quantity, p.name, p.sku
         FROM order_items oi
         JOIN products p ON p.id = oi.product_id
         WHERE oi.order_id IN (?)`,
        [ids]
      );
      const map = new Map();
      for (const it of items) {
        if (!map.has(it.order_id)) map.set(it.order_id, []);
        map.get(it.order_id).push(it);
      }
      for (const o of orders) o.items = map.get(o.id) || [];
    }

    res.json({ orders });
  })
);

// ---------------------------------------------------------------
// POST /api/delivery/orders/:id/deliver
// ---------------------------------------------------------------
router.post(
  '/delivery/orders/:id/deliver',
  requireAuth,
  requireRoles('DELIVERY', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid order id');
    }

    const [[order]] = await pool.query('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', `Order #${orderId} not found`);
    if (order.status === 'FAILED') {
      throw new HttpError(409, 'INVALID_STATE', 'Failed orders cannot be delivered');
    }

    await pool.query(
      "UPDATE orders SET status = 'SUPPLIED', failure_reason = NULL, supplied_at = COALESCE(supplied_at, NOW()) WHERE id = ?",
      [orderId]
    );
    const [[updated]] = await pool.query('SELECT * FROM orders WHERE id = ?', [orderId]);
    res.json({ message: `Order #${orderId} marked as delivered!`, order: updated });
  })
);

module.exports = router;

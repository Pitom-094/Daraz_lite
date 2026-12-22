/**
 * Role-based portal routes for Seller & Delivery Man (mounted at /api)
 *
 * GET    /api/seller/overview            profile, catalog, sales metrics & recent orders (SELLER / ADMIN)
 * POST   /api/seller/products            add a new product with optional discount (SELLER / ADMIN)
 * PUT    /api/seller/products/:id        modify product details, price, cost, or discount (SELLER / ADMIN)
 * DELETE /api/seller/products/:id        delete a product not used in past orders (SELLER / ADMIN)
 * POST   /api/seller/orders/:id/assign-delivery  assign a delivery man to an order (SELLER / ADMIN)
 *
 * GET    /api/delivery/orders            delivery queue assigned to this rider (DELIVERY / ADMIN)
 * POST   /api/delivery/orders/:id/deliver mark an order as SUPPLIED (DELIVERY / ADMIN)
 */
const express = require('express');
const pool = require('../db');
const { HttpError, asyncHandler, requireFields } = require('../utils');
const { requireAuth, requireRoles } = require('../middleware/auth');
const catalogRoutes = require('./catalog');

const router = express.Router();

function parseMoney(val, name) {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) {
    throw new HttpError(400, 'INVALID_AMOUNT', `${name} must be a positive number`);
  }
  return Math.round(n * 100) / 100;
}

function parseDiscount(val) {
  if (val === undefined || val === null || val === '') return 0;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0 || n > 90) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Discount must be between 0% and 90%');
  }
  return Math.round(n * 100) / 100;
}

// ---------------------------------------------------------------
// GET /api/seller/overview
// ---------------------------------------------------------------
router.get(
  '/seller/overview',
  requireAuth,
  requireRoles('SELLER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const [products] = await pool.query(
      `SELECT p.id, p.sku, p.name, p.description, p.image_url, p.price, p.supplier_cost, p.discount_percent,
              COALESCE(SUM(oi.quantity), 0) AS units_sold,
              COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS revenue,
              COALESCE(SUM(oi.quantity * (oi.unit_price - oi.unit_supplier_cost)), 0) AS profit
       FROM products p
       LEFT JOIN order_items oi ON oi.product_id = p.id
       GROUP BY p.id
       ORDER BY p.id DESC`
    );

    const [orders] = await pool.query(
      `SELECT o.*, u.name AS user_name, u.email AS user_email, d.name AS delivery_man_name
       FROM orders o
       JOIN users u ON u.id = o.user_id
       LEFT JOIN users d ON d.id = o.delivery_man_id
       ORDER BY o.id DESC LIMIT 100`
    );

    const [deliveryMen] = await pool.query(
      "SELECT id, name, email FROM users WHERE role = 'DELIVERY' ORDER BY id"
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

    const mappedProducts = products.map((p) => {
      const price = Number(p.price);
      const discount = Number(p.discount_percent || 0);
      const effectivePrice =
        discount > 0 ? Math.round(price * (1 - discount / 100) * 100) / 100 : price;
      return {
        ...p,
        price,
        supplier_cost: Number(p.supplier_cost),
        discount_percent: discount,
        effective_price: effectivePrice,
        units_sold: Number(p.units_sold),
        revenue: Number(p.revenue),
        profit: Number(p.profit),
      };
    });

    const totalRevenue = mappedProducts.reduce((s, p) => s + p.revenue, 0);
    const totalProfit = mappedProducts.reduce((s, p) => s + p.profit, 0);
    const totalUnits = mappedProducts.reduce((s, p) => s + p.units_sold, 0);
    const activeDiscounts = mappedProducts.filter((p) => p.discount_percent > 0).length;

    res.json({
      profile: {
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        joined_at: req.user.created_at,
      },
      summary: {
        total_revenue: Math.round(totalRevenue * 100) / 100,
        total_profit: Math.round(totalProfit * 100) / 100,
        total_units_sold: totalUnits,
        total_orders: orders.length,
        total_products: mappedProducts.length,
        active_discounts: activeDiscounts,
      },
      products: mappedProducts,
      orders,
      delivery_men: deliveryMen,
    });
  })
);

// ---------------------------------------------------------------
// POST /api/seller/products  - Add a new product
// ---------------------------------------------------------------
router.post(
  '/seller/products',
  requireAuth,
  requireRoles('SELLER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['sku', 'name', 'price', 'supplier_cost']);
    const sku = String(req.body.sku).trim().toUpperCase().replace(/\s+/g, '-');
    const name = String(req.body.name).trim();
    const description = req.body.description ? String(req.body.description).trim() : '';
    const imageUrl = req.body.image_url ? String(req.body.image_url).trim() : null;
    const price = parseMoney(req.body.price, 'Price');
    const supplierCost = parseMoney(req.body.supplier_cost, 'Supplier cost');
    const discountPercent = parseDiscount(req.body.discount_percent);

    const [dup] = await pool.query('SELECT id FROM products WHERE sku = ?', [sku]);
    if (dup.length > 0) {
      throw new HttpError(409, 'SKU_EXISTS', `Product SKU "${sku}" already exists`);
    }

    const [ins] = await pool.query(
      `INSERT INTO products (sku, name, description, image_url, price, supplier_cost, discount_percent)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [sku, name, description, imageUrl, price, supplierCost, discountPercent]
    );
    catalogRoutes.clearProductCache();
    const [[created]] = await pool.query('SELECT * FROM products WHERE id = ?', [ins.insertId]);
    res.status(201).json({ message: 'Product added successfully', product: created });
  })
);

// ---------------------------------------------------------------
// PUT /api/seller/products/:id  - Modify product / discount
// ---------------------------------------------------------------
router.put(
  '/seller/products/:id',
  requireAuth,
  requireRoles('SELLER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid product id');
    }

    const [[existing]] = await pool.query('SELECT * FROM products WHERE id = ?', [id]);
    if (!existing) throw new HttpError(404, 'PRODUCT_NOT_FOUND', `Product #${id} not found`);

    const name = req.body.name !== undefined ? String(req.body.name).trim() : existing.name;
    const description =
      req.body.description !== undefined ? String(req.body.description).trim() : existing.description;
    const imageUrl =
      req.body.image_url !== undefined ? (String(req.body.image_url).trim() || null) : existing.image_url;
    const price = req.body.price !== undefined ? parseMoney(req.body.price, 'Price') : existing.price;
    const supplierCost =
      req.body.supplier_cost !== undefined
        ? parseMoney(req.body.supplier_cost, 'Supplier cost')
        : existing.supplier_cost;
    const discountPercent =
      req.body.discount_percent !== undefined
        ? parseDiscount(req.body.discount_percent)
        : existing.discount_percent;

    await pool.query(
      `UPDATE products
       SET name = ?, description = ?, image_url = ?, price = ?, supplier_cost = ?, discount_percent = ?
       WHERE id = ?`,
      [name, description, imageUrl, price, supplierCost, discountPercent, id]
    );
    catalogRoutes.clearProductCache();
    const [[updated]] = await pool.query('SELECT * FROM products WHERE id = ?', [id]);
    res.json({ message: 'Product updated successfully', product: updated });
  })
);

// ---------------------------------------------------------------
// DELETE /api/seller/products/:id
// ---------------------------------------------------------------
router.delete(
  '/seller/products/:id',
  requireAuth,
  requireRoles('SELLER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid product id');
    }
    const [[existing]] = await pool.query('SELECT id FROM products WHERE id = ?', [id]);
    if (!existing) throw new HttpError(404, 'PRODUCT_NOT_FOUND', `Product #${id} not found`);

    try {
      await pool.query('DELETE FROM products WHERE id = ?', [id]);
    } catch (err) {
      if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        throw new HttpError(
          409,
          'PRODUCT_HAS_ORDERS',
          'Cannot delete a product that already has customer orders. Edit its price or discount instead.'
        );
      }
      throw err;
    }
    catalogRoutes.clearProductCache();
    res.json({ message: 'Product deleted successfully' });
  })
);

// ---------------------------------------------------------------
// POST /api/seller/orders/:id/assign-delivery
// body: { delivery_man_id }
// ---------------------------------------------------------------
router.post(
  '/seller/orders/:id/assign-delivery',
  requireAuth,
  requireRoles('SELLER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid order id');
    }
    const riderId = req.body.delivery_man_id ? Number(req.body.delivery_man_id) : null;
    if (riderId !== null) {
      if (!Number.isInteger(riderId) || riderId <= 0) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid delivery_man_id');
      }
      const [[rider]] = await pool.query(
        "SELECT id, name FROM users WHERE id = ? AND role = 'DELIVERY'",
        [riderId]
      );
      if (!rider) {
        throw new HttpError(404, 'RIDER_NOT_FOUND', 'Selected delivery man does not exist');
      }
    }

    const [[order]] = await pool.query('SELECT id FROM orders WHERE id = ?', [orderId]);
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', `Order #${orderId} not found`);

    await pool.query('UPDATE orders SET delivery_man_id = ? WHERE id = ?', [riderId, orderId]);
    const [[updated]] = await pool.query(
      `SELECT o.*, d.name AS delivery_man_name
       FROM orders o
       LEFT JOIN users d ON d.id = o.delivery_man_id
       WHERE o.id = ?`,
      [orderId]
    );
    res.json({
      message: riderId
        ? `Order #${orderId} assigned to ${updated.delivery_man_name}`
        : `Order #${orderId} unassigned`,
      order: updated,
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
    const isAdmin = req.user.role === 'ADMIN';
    const [orders] = await pool.query(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email, d.name AS delivery_man_name
       FROM orders o
       JOIN users u ON u.id = o.user_id
       LEFT JOIN users d ON d.id = o.delivery_man_id
       ${isAdmin ? '' : 'WHERE o.delivery_man_id = ?'}
       ORDER BY FIELD(o.status, 'PROCESSING', 'PAID', 'SUPPLIED', 'FAILED'), o.id DESC
       LIMIT 100`,
      isAdmin ? [] : [req.user.id]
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
    if (req.user.role === 'DELIVERY' && order.delivery_man_id !== req.user.id) {
      throw new HttpError(403, 'FORBIDDEN', 'This order is not assigned to you');
    }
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

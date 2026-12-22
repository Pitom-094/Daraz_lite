/**
 * Orders, checkout, supplier callback & admin routes (mounted at /api)
 *
 * POST /api/orders                 checkout: charge user -> create bank record -> call supplier
 * GET  /api/orders                 logged-in user's orders
 * GET  /api/orders/:id             single order (owner or admin)
 * POST /api/orders/:id/retry       retry supplier step if supplier was down
 * POST /api/supplier/callback      supplier notifies that order is SUPPLIED
 * GET  /api/admin/orders           all orders (admin)
 * GET  /api/admin/balance          e-commerce org's bank balance (admin)
 */
const express = require('express');
const pool = require('../db');
const { HttpError, asyncHandler, requireFields } = require('../utils');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const {
  getBankBalance,
  transferBank,
  createBankTransaction,
  requestSupply,
} = require('../clients');

const router = express.Router();

const ECOM_ACC = () => process.env.ECOM_BANK_ACCOUNT || '1001';
const ECOM_SEC = () => process.env.ECOM_BANK_SECRET || 'ecom123';
const SUPPLIER_ACC = () => process.env.SUPPLIER_BANK_ACCOUNT || '2001';

function parseOrderItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'items must be a non-empty array of { product_id, quantity }');
  }
  const merged = new Map();
  for (const item of rawItems) {
    const productId = Number(item?.product_id);
    const quantity = Number(item?.quantity);
    if (!Number.isInteger(productId) || productId <= 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Each item must have a valid product_id');
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Each item quantity must be a positive integer');
    }
    merged.set(productId, (merged.get(productId) || 0) + quantity);
  }
  return Array.from(merged.entries()).map(([product_id, quantity]) => ({ product_id, quantity }));
}

async function attachItems(orders) {
  if (!orders.length) return [];
  const ids = orders.map((o) => o.id);
  const [items] = await pool.query(
    `SELECT oi.order_id, oi.product_id, oi.quantity, oi.unit_price, oi.unit_supplier_cost,
            p.sku, p.name, p.image_url
     FROM order_items oi
     JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id IN (?)
     ORDER BY oi.id`,
    [ids]
  );
  const byOrder = new Map();
  for (const it of items) {
    if (!byOrder.has(it.order_id)) byOrder.set(it.order_id, []);
    byOrder.get(it.order_id).push(it);
  }
  return orders.map((o) => ({ ...o, items: byOrder.get(o.id) || [] }));
}

async function getFullOrder(orderId) {
  const [rows] = await pool.query('SELECT * FROM orders WHERE id = ?', [orderId]);
  if (!rows[0]) return null;
  const [full] = await attachItems(rows);
  return full;
}

// ---------------------------------------------------------------
// POST /api/orders  - checkout flow (supports Idempotency-Key)
// body: { items: [{ product_id, quantity }], auto_deliver?, payment_method?, bank_secret?, idempotency_key? }
// ---------------------------------------------------------------
router.post(
  '/orders',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user.bank_account || !req.user.bank_secret) {
      throw new HttpError(400, 'BANK_NOT_LINKED', 'Please complete your bank account setup first');
    }

    const rawKey = req.get('idempotency-key') || req.body.idempotency_key;
    const idemKey = rawKey ? String(rawKey).trim().slice(0, 100) : null;

    // Replay check: if this user already placed an order with this key, return it immediately
    if (idemKey) {
      const [existing] = await pool.query(
        'SELECT id FROM orders WHERE user_id = ? AND idempotency_key = ?',
        [req.user.id, idemKey]
      );
      if (existing[0]) {
        const order = await getFullOrder(existing[0].id);
        const bal = await getBankBalance(req.user.bank_account, req.user.bank_secret, req.id).catch(() => null);
        return res.status(200).json({
          message: 'Order already processed',
          replayed: true,
          order,
          user_balance: bal?.balance ?? null,
        });
      }
    }

    const requestedItems = parseOrderItems(req.body.items);
    const productIds = requestedItems.map((i) => i.product_id);
    const [products] = await pool.query('SELECT * FROM products WHERE id IN (?)', [productIds]);
    const prodMap = Object.fromEntries(products.map((p) => [p.id, p]));

    let totalAmount = 0;
    let supplierAmount = 0;
    const lineItems = [];
    const supplierItems = [];

    for (const reqItem of requestedItems) {
      const prod = prodMap[reqItem.product_id];
      if (!prod) {
        throw new HttpError(400, 'INVALID_PRODUCT', `Product #${reqItem.product_id} does not exist`);
      }
      const discount = Number(prod.discount_percent || 0);
      const effectivePrice =
        discount > 0 ? Math.round(prod.price * (1 - discount / 100) * 100) / 100 : Number(prod.price);
      totalAmount += effectivePrice * reqItem.quantity;
      supplierAmount += prod.supplier_cost * reqItem.quantity;
      lineItems.push({
        product_id: prod.id,
        quantity: reqItem.quantity,
        unit_price: effectivePrice,
        unit_supplier_cost: prod.supplier_cost,
      });
      supplierItems.push({ sku: prod.sku, quantity: reqItem.quantity });
    }

    totalAmount = Math.round(totalAmount * 100) / 100;
    supplierAmount = Math.round(supplierAmount * 100) / 100;

    const allowedMethods = ['TRUSTBANK', 'BKASH', 'NAGAD', 'ROCKET', 'CARD'];
    const rawMethod = String(req.body.payment_method || 'TRUSTBANK').toUpperCase();
    const paymentMethod = allowedMethods.includes(rawMethod) ? rawMethod : 'TRUSTBANK';
    const mobileTag = req.body.mobile_number ? ` · ${String(req.body.mobile_number).trim()}` : '';
    const checkoutSecret =
      req.body.bank_secret !== undefined && String(req.body.bank_secret).trim() !== ''
        ? String(req.body.bank_secret)
        : req.user.bank_secret;

    // 1. Charge the user via Bank API (if this fails, no order is created)
    const payRes = await transferBank(
      req.user.bank_account,
      checkoutSecret,
      ECOM_ACC(),
      totalAmount,
      `[${paymentMethod}${mobileTag}] Order payment by ${req.user.email}`,
      { idempotencyKey: idemKey ? `pay:${req.user.id}:${idemKey}` : undefined, requestId: req.id }
    );

    // 2. Save the PAID order + items in ecommerce_db
    const conn = await pool.getConnection();
    let orderId;
    try {
      await conn.beginTransaction();
      const [ins] = await conn.query(
        `INSERT INTO orders (user_id, total_amount, supplier_amount, status, payment_method, idempotency_key, payment_txn_id)
         VALUES (?, ?, ?, 'PAID', ?, ?, ?)`,
        [req.user.id, totalAmount, supplierAmount, paymentMethod, idemKey, payRes.transaction.id]
      );
      orderId = ins.insertId;

      for (const li of lineItems) {
        await conn.query(
          `INSERT INTO order_items (order_id, product_id, quantity, unit_price, unit_supplier_cost)
           VALUES (?, ?, ?, ?, ?)`,
          [orderId, li.product_id, li.quantity, li.unit_price, li.unit_supplier_cost]
        );
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      // Parallel duplicate checkout with the same idempotency key: return the winner's order
      if (idemKey && err.code === 'ER_DUP_ENTRY') {
        const [existing] = await pool.query(
          'SELECT id FROM orders WHERE user_id = ? AND idempotency_key = ?',
          [req.user.id, idemKey]
        );
        if (existing[0]) {
          const order = await getFullOrder(existing[0].id);
          return res.status(200).json({
            message: 'Order already processed',
            replayed: true,
            order,
            user_balance: payRes.balance,
          });
        }
      }
      throw err;
    } finally {
      conn.release();
    }

    // 3. Create COLLECTABLE record on Bank (e-commerce -> supplier), idempotent by orderId
    let supplyTxnId = null;
    let supplierError = null;

    try {
      const txnRes = await createBankTransaction(
        ECOM_ACC(),
        ECOM_SEC(),
        SUPPLIER_ACC(),
        supplierAmount,
        `Supply for order #${orderId}`,
        { idempotencyKey: `supply:order:${orderId}`, requestId: req.id }
      );
      supplyTxnId = txnRes.transaction.id;
      await pool.query(
        "UPDATE orders SET supply_txn_id = ?, status = 'PROCESSING' WHERE id = ?",
        [supplyTxnId, orderId]
      );
    } catch (err) {
      supplierError = `Bank record creation failed: ${err.message}`;
      await pool.query('UPDATE orders SET failure_reason = ? WHERE id = ?', [
        supplierError.slice(0, 255),
        orderId,
      ]);
    }

    // 4. Submit supply request to Supplier with the transaction record
    if (supplyTxnId) {
      try {
        await requestSupply(orderId, supplyTxnId, supplierItems, req.body.auto_deliver, req.id);
      } catch (err) {
        supplierError = `Supplier request pending: ${err.message}`;
        await pool.query('UPDATE orders SET failure_reason = ? WHERE id = ?', [
          supplierError.slice(0, 255),
          orderId,
        ]);
      }
    }

    const order = await getFullOrder(orderId);
    res.status(201).json({
      message:
        order.status === 'SUPPLIED'
          ? 'Payment successful and products supplied!'
          : 'Payment successful! Order is being processed by the supplier.',
      order,
      user_balance: payRes.balance,
      ...(supplierError ? { warning: supplierError } : {}),
    });
  })
);

// ---------------------------------------------------------------
// POST /api/orders/:id/retry  - retry supplier step if pending
// ---------------------------------------------------------------
router.post(
  '/orders/:id/retry',
  requireAuth,
  asyncHandler(async (req, res) => {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid order id');
    }

    const order = await getFullOrder(orderId);
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', `Order #${orderId} not found`);
    if (order.user_id !== req.user.id && req.user.role !== 'ADMIN') {
      throw new HttpError(403, 'FORBIDDEN', 'Not allowed to access this order');
    }
    if (order.status === 'SUPPLIED') {
      return res.json({ message: 'Order is already supplied', order });
    }
    if (order.status === 'FAILED') {
      throw new HttpError(409, 'INVALID_STATE', 'Failed orders cannot be retried');
    }

    let supplyTxnId = order.supply_txn_id;
    if (!supplyTxnId) {
      const txnRes = await createBankTransaction(
        ECOM_ACC(),
        ECOM_SEC(),
        SUPPLIER_ACC(),
        order.supplier_amount,
        `Supply for order #${orderId}`
      );
      supplyTxnId = txnRes.transaction.id;
      await pool.query(
        "UPDATE orders SET supply_txn_id = ?, status = 'PROCESSING', failure_reason = NULL WHERE id = ?",
        [supplyTxnId, orderId]
      );
    }

    const supplierItems = order.items.map((it) => ({ sku: it.sku, quantity: it.quantity }));
    await requestSupply(orderId, supplyTxnId, supplierItems, req.body.auto_deliver);
    await pool.query('UPDATE orders SET failure_reason = NULL WHERE id = ?', [orderId]);

    const updated = await getFullOrder(orderId);
    res.json({ message: 'Supply request processed', order: updated });
  })
);

// ---------------------------------------------------------------
// POST /api/supplier/callback  - called by Supplier when delivered
// body: { ecom_order_id, supply_id?, txn_id?, status }
// ---------------------------------------------------------------
router.post(
  '/supplier/callback',
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['ecom_order_id', 'status']);
    const orderId = Number(req.body.ecom_order_id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid ecom_order_id');
    }

    const order = await getFullOrder(orderId);
    if (!order) {
      throw new HttpError(404, 'ORDER_NOT_FOUND', `Order #${orderId} not found`);
    }

    if (String(req.body.status).toUpperCase() === 'SUPPLIED') {
      await pool.query(
        "UPDATE orders SET status = 'SUPPLIED', failure_reason = NULL, supplied_at = COALESCE(supplied_at, NOW()) WHERE id = ?",
        [orderId]
      );
    }

    const updated = await getFullOrder(orderId);
    res.json({ message: 'Order updated from supplier callback', order: updated });
  })
);

// ---------------------------------------------------------------
// GET /api/orders?page=&limit=  - current user's orders (paginated)
// ---------------------------------------------------------------
router.get(
  '/orders',
  requireAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const offset = (page - 1) * limit;
    const [[rows], [[{ total }]]] = await Promise.all([
      pool.query(
        'SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT ? OFFSET ?',
        [req.user.id, limit, offset]
      ),
      pool.query('SELECT COUNT(*) AS total FROM orders WHERE user_id = ?', [req.user.id]),
    ]);
    const orders = await attachItems(rows);
    res.json({ orders, page, limit, total });
  })
);

// ---------------------------------------------------------------
// GET /api/orders/:id  - single order
// ---------------------------------------------------------------
router.get(
  '/orders/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const orderId = Number(req.params.id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid order id');
    }
    const order = await getFullOrder(orderId);
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', `Order #${orderId} not found`);
    if (order.user_id !== req.user.id && req.user.role !== 'ADMIN') {
      throw new HttpError(403, 'FORBIDDEN', 'Not allowed to view this order');
    }
    res.json({ order });
  })
);

// ---------------------------------------------------------------
// Admin routes: org balance + all orders
// ---------------------------------------------------------------
router.get(
  '/admin/balance',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = await getBankBalance(ECOM_ACC(), ECOM_SEC());
    res.json(data);
  })
);

router.get(
  '/admin/orders',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const offset = (page - 1) * limit;
    const [[rows], [[{ total }]]] = await Promise.all([
      pool.query(
        `SELECT o.*, u.name AS user_name, u.email AS user_email
         FROM orders o
         JOIN users u ON u.id = o.user_id
         ORDER BY o.id DESC LIMIT ? OFFSET ?`,
        [limit, offset]
      ),
      pool.query('SELECT COUNT(*) AS total FROM orders'),
    ]);
    const orders = await attachItems(rows);
    res.json({ orders, page, limit, total });
  })
);

module.exports = router;

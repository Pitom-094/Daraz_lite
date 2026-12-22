/**
 * Supply routes (mounted at /api)
 *
 * POST /api/supply                receive a supply request from e-commerce,
 *                                 collect payment from the bank, and optionally deliver
 * GET  /api/supplies              list all supply requests (dashboard)
 * GET  /api/supplies/:id          get one supply request
 * POST /api/supplies/:id/deliver  mark PAID supply as SUPPLIED & notify e-commerce
 */
const express = require('express');
const pool = require('../db');
const { HttpError, asyncHandler, requireFields } = require('../utils');
const { collectBankTransaction, notifyEcommerceSupplied } = require('../clients');

const router = express.Router();

function parseItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'items must be a non-empty array of { sku, quantity }');
  }
  const merged = new Map();
  for (const item of rawItems) {
    if (!item || !item.sku) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Each item must have a sku');
    }
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', `Invalid quantity for ${item.sku}`);
    }
    const sku = String(item.sku).trim();
    merged.set(sku, (merged.get(sku) || 0) + qty);
  }
  return Array.from(merged.entries()).map(([sku, quantity]) => ({ sku, quantity }));
}

async function getSupplyById(id) {
  const [rows] = await pool.query('SELECT * FROM supplies WHERE id = ?', [id]);
  return rows[0];
}

// Mark a PAID supply as SUPPLIED and notify the e-commerce service
async function deliverSupply(supply) {
  await notifyEcommerceSupplied(supply.ecom_order_id, supply.id, supply.txn_id);
  await pool.query(
    "UPDATE supplies SET status = 'SUPPLIED', note = 'Supplied and e-commerce notified' WHERE id = ?",
    [supply.id]
  );
  return getSupplyById(supply.id);
}

// ---------------------------------------------------------------
// POST /api/supply
// body: { ecom_order_id, txn_id, items: [{ sku, quantity }], auto_deliver? }
// ---------------------------------------------------------------
router.post(
  '/supply',
  asyncHandler(async (req, res) => {
    requireFields(req.body, ['ecom_order_id', 'txn_id']);
    const ecomOrderId = Number(req.body.ecom_order_id);
    const txnId = Number(req.body.txn_id);
    if (!Number.isInteger(ecomOrderId) || ecomOrderId <= 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid ecom_order_id');
    }
    if (!Number.isInteger(txnId) || txnId <= 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid txn_id');
    }

    const items = parseItems(req.body.items);

    // Prevent duplicate supply requests for the same bank transaction
    const [existing] = await pool.query('SELECT id, status FROM supplies WHERE txn_id = ?', [txnId]);
    if (existing.length > 0) {
      throw new HttpError(
        409,
        'DUPLICATE_TXN',
        `Transaction ${txnId} already has a supply record (#${existing[0].id}, status: ${existing[0].status})`
      );
    }

    // Look up SKUs in supplier's own catalog and calculate expected cost
    const skus = items.map((i) => i.sku);
    const [products] = await pool.query('SELECT * FROM products WHERE sku IN (?)', [skus]);
    const productBySku = Object.fromEntries(products.map((p) => [p.sku, p]));

    let expectedAmount = 0;
    for (const item of items) {
      const prod = productBySku[item.sku];
      if (!prod) {
        throw new HttpError(400, 'UNKNOWN_SKU', `Unknown product SKU: ${item.sku}`);
      }
      if (prod.stock < item.quantity) {
        throw new HttpError(400, 'OUT_OF_STOCK', `Not enough stock for ${prod.name} (available: ${prod.stock})`);
      }
      expectedAmount += prod.unit_cost * item.quantity;
    }
    expectedAmount = Math.round(expectedAmount * 100) / 100;

    // 1. Record the incoming request as RECEIVED
    const [ins] = await pool.query(
      `INSERT INTO supplies (ecom_order_id, txn_id, items, amount, status, note)
       VALUES (?, ?, ?, ?, 'RECEIVED', 'Validating transaction with bank')`,
      [ecomOrderId, txnId, JSON.stringify(items), expectedAmount]
    );
    const supplyId = ins.insertId;

    // 2. Validate & collect the transaction from the Bank
    let bankResult;
    try {
      bankResult = await collectBankTransaction(txnId, expectedAmount);
    } catch (err) {
      if (err.status < 500) {
        await pool.query("UPDATE supplies SET status = 'REJECTED', note = ? WHERE id = ?", [
          err.message.slice(0, 255),
          supplyId,
        ]);
      } else {
        await pool.query('UPDATE supplies SET note = ? WHERE id = ?', [
          err.message.slice(0, 255),
          supplyId,
        ]);
      }
      throw err;
    }

    // 3. Bank payment succeeded -> deduct stock and mark PAID
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      for (const item of items) {
        await conn.query('UPDATE products SET stock = stock - ? WHERE sku = ?', [item.quantity, item.sku]);
      }
      await conn.query(
        "UPDATE supplies SET status = 'PAID', note = 'Payment collected from bank' WHERE id = ?",
        [supplyId]
      );
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    let supply = await getSupplyById(supplyId);

    // 4. Auto-deliver if enabled (default: true unless AUTO_DELIVER=false or auto_deliver:false)
    const shouldAutoDeliver =
      req.body.auto_deliver !== undefined
        ? Boolean(req.body.auto_deliver)
        : process.env.AUTO_DELIVER !== 'false';

    if (shouldAutoDeliver) {
      try {
        supply = await deliverSupply(supply);
      } catch (err) {
        // Payment already succeeded; keep status PAID so delivery/callback can be retried
        await pool.query('UPDATE supplies SET note = ? WHERE id = ?', [
          `Paid; callback pending (${err.message})`.slice(0, 255),
          supplyId,
        ]);
        supply = await getSupplyById(supplyId);
      }
    }

    res.status(201).json({
      message: supply.status === 'SUPPLIED' ? 'Supply paid and delivered' : 'Supply paid, ready for delivery',
      supply,
      bank_balance: bankResult.balance,
    });
  })
);

// ---------------------------------------------------------------
// POST /api/supplies/:id/deliver  - deliver a PAID supply & notify e-commerce
// ---------------------------------------------------------------
router.post(
  '/supplies/:id/deliver',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid supply id');
    }

    const supply = await getSupplyById(id);
    if (!supply) {
      throw new HttpError(404, 'SUPPLY_NOT_FOUND', `Supply #${id} does not exist`);
    }
    if (supply.status === 'SUPPLIED') {
      return res.json({ message: 'Supply already delivered', supply });
    }
    if (supply.status !== 'PAID') {
      throw new HttpError(409, 'INVALID_STATE', `Only PAID supplies can be delivered (status: ${supply.status})`);
    }

    const updated = await deliverSupply(supply);
    res.json({ message: 'Supply delivered and e-commerce notified', supply: updated });
  })
);

// ---------------------------------------------------------------
// GET /api/supplies?status=&page=&limit=
// ---------------------------------------------------------------
router.get(
  '/supplies',
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    if (req.query.status) {
      where.push('status = ?');
      params.push(String(req.query.status).toUpperCase());
    }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const offset = (page - 1) * limit;
    const [[rows], [[{ total }]]] = await Promise.all([
      pool.query(
        `SELECT * FROM supplies ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
        [...params, limit, offset]
      ),
      pool.query(`SELECT COUNT(*) AS total FROM supplies ${whereSql}`, params),
    ]);
    res.json({ supplies: rows, page, limit, total });
  })
);

// ---------------------------------------------------------------
// GET /api/supplies/:id
// ---------------------------------------------------------------
router.get(
  '/supplies/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid supply id');
    }
    const supply = await getSupplyById(id);
    if (!supply) throw new HttpError(404, 'SUPPLY_NOT_FOUND', `Supply #${id} does not exist`);
    res.json({ supply });
  })
);

module.exports = router;

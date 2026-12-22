/**
 * HTTP clients for talking to the Bank and E-commerce services.
 * Uses the shared resilient HTTP client (timeouts, retries on transient errors, request tracing).
 */
const { httpRequest } = require('common');
const { HttpError } = require('./utils');

const BANK_API = () => process.env.BANK_API_URL || 'http://localhost:4001/api';
const ECOM_API = () => process.env.ECOMMERCE_API_URL || 'http://localhost:4000/api';

async function postJson(url, body, serviceName, { retries = 0, requestId, idempotencyKey } = {}) {
  let res;
  try {
    res = await httpRequest(url, {
      method: 'POST',
      body,
      retries,
      requestId,
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
    });
  } catch (err) {
    throw new HttpError(
      err.code === 'UPSTREAM_TIMEOUT' ? 504 : 502,
      `${serviceName.toUpperCase()}_UNAVAILABLE`,
      `Could not reach ${serviceName} service (${err.message})`
    );
  }

  if (!res.ok) {
    throw new HttpError(
      res.status,
      res.data?.code || `${serviceName.toUpperCase()}_ERROR`,
      res.data?.error || `${serviceName} request failed (${res.status})`,
      { remote: res.data }
    );
  }

  return res.data;
}

// Ask the Bank for the supplier's current balance (read-only, safe to retry)
async function getBankBalance(requestId) {
  return postJson(
    `${BANK_API()}/accounts/balance`,
    {
      account_no: process.env.SUPPLIER_BANK_ACCOUNT,
      secret: process.env.SUPPLIER_BANK_SECRET,
    },
    'bank',
    { retries: 2, requestId }
  );
}

// Validate & collect a COLLECTABLE transaction from the Bank
async function collectBankTransaction(txnId, expectedAmount, requestId) {
  return postJson(
    `${BANK_API()}/transactions/${txnId}/collect`,
    {
      account_no: process.env.SUPPLIER_BANK_ACCOUNT,
      secret: process.env.SUPPLIER_BANK_SECRET,
      expected_amount: expectedAmount,
    },
    'bank',
    { retries: 0, requestId }
  );
}

// Notify the E-commerce organisation that an order has been supplied (idempotent callback, safe to retry)
async function notifyEcommerceSupplied(ecomOrderId, supplyId, txnId, requestId) {
  return postJson(
    `${ECOM_API()}/supplier/callback`,
    {
      ecom_order_id: ecomOrderId,
      supply_id: supplyId,
      txn_id: txnId,
      status: 'SUPPLIED',
    },
    'ecommerce',
    { retries: 2, requestId }
  );
}

module.exports = {
  getBankBalance,
  collectBankTransaction,
  notifyEcommerceSupplied,
};

/**
 * HTTP clients for talking to the Bank and E-commerce services.
 * All inter-organisation communication happens strictly over HTTP APIs.
 */
const { HttpError } = require('./utils');

const BANK_API = () => process.env.BANK_API_URL || 'http://localhost:4001/api';
const ECOM_API = () => process.env.ECOMMERCE_API_URL || 'http://localhost:4000/api';

async function postJson(url, body, serviceName) {
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new HttpError(
      502,
      `${serviceName.toUpperCase()}_UNAVAILABLE`,
      `Could not reach ${serviceName} service (${err.cause?.code || err.message})`
    );
  }

  let data = {};
  try {
    data = await res.json();
  } catch {}

  if (!res.ok) {
    throw new HttpError(
      res.status,
      data.code || `${serviceName.toUpperCase()}_ERROR`,
      data.error || `${serviceName} request failed (${res.status})`,
      { remote: data }
    );
  }

  return data;
}

// Ask the Bank for the supplier's current balance
async function getBankBalance() {
  return postJson(
    `${BANK_API()}/accounts/balance`,
    {
      account_no: process.env.SUPPLIER_BANK_ACCOUNT,
      secret: process.env.SUPPLIER_BANK_SECRET,
    },
    'bank'
  );
}

// Validate & collect a COLLECTABLE transaction from the Bank
async function collectBankTransaction(txnId, expectedAmount) {
  return postJson(
    `${BANK_API()}/transactions/${txnId}/collect`,
    {
      account_no: process.env.SUPPLIER_BANK_ACCOUNT,
      secret: process.env.SUPPLIER_BANK_SECRET,
      expected_amount: expectedAmount,
    },
    'bank'
  );
}

// Notify the E-commerce organisation that an order has been supplied
async function notifyEcommerceSupplied(ecomOrderId, supplyId, txnId) {
  return postJson(
    `${ECOM_API()}/supplier/callback`,
    {
      ecom_order_id: ecomOrderId,
      supply_id: supplyId,
      txn_id: txnId,
      status: 'SUPPLIED',
    },
    'ecommerce'
  );
}

module.exports = {
  getBankBalance,
  collectBankTransaction,
  notifyEcommerceSupplied,
};

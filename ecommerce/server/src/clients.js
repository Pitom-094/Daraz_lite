/**
 * HTTP clients for Bank and Supplier APIs.
 * Uses the shared resilient HTTP client (timeouts, retries on idempotent calls, request tracing).
 */
const { httpRequest } = require('common');
const { HttpError } = require('./utils');

const BANK_API = () => process.env.BANK_API_URL || 'http://localhost:4001/api';
const SUPPLIER_API = () => process.env.SUPPLIER_API_URL || 'http://localhost:4002/api';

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

async function verifyBankAccount(accountNo, secret, requestId) {
  return postJson(
    `${BANK_API()}/accounts/verify`,
    { account_no: accountNo, secret },
    'bank',
    { retries: 2, requestId }
  );
}

async function setupBankAccount(accountNo, secret, holderName, initialBalance, requestId) {
  const body = { account_no: accountNo, secret, holder_name: holderName };
  if (initialBalance !== undefined && initialBalance !== '') {
    body.initial_balance = initialBalance;
  }
  return postJson(`${BANK_API()}/accounts/setup`, body, 'bank', { retries: 1, requestId });
}

async function getBankBalance(accountNo, secret, requestId) {
  return postJson(
    `${BANK_API()}/accounts/balance`,
    { account_no: accountNo, secret },
    'bank',
    { retries: 2, requestId }
  );
}

// Instant transfer: user -> e-commerce (retries only when an idempotencyKey is provided)
async function transferBank(fromAccount, secret, toAccount, amount, note, { idempotencyKey, requestId } = {}) {
  return postJson(
    `${BANK_API()}/transfer`,
    { from_account: fromAccount, secret, to_account: toAccount, amount, note },
    'bank',
    { retries: idempotencyKey ? 2 : 0, idempotencyKey, requestId }
  );
}

// Create a COLLECTABLE record: e-commerce -> supplier
async function createBankTransaction(fromAccount, secret, toAccount, amount, note, { idempotencyKey, requestId } = {}) {
  return postJson(
    `${BANK_API()}/transactions`,
    { from_account: fromAccount, secret, to_account: toAccount, amount, note },
    'bank',
    { retries: idempotencyKey ? 2 : 0, idempotencyKey, requestId }
  );
}

// Ask the Supplier service to validate the txn and supply the items
async function requestSupply(ecomOrderId, txnId, items, autoDeliver, requestId) {
  const body = { ecom_order_id: ecomOrderId, txn_id: txnId, items };
  if (autoDeliver !== undefined) body.auto_deliver = autoDeliver;
  return postJson(`${SUPPLIER_API()}/supply`, body, 'supplier', { retries: 0, requestId });
}

module.exports = {
  BANK_API,
  SUPPLIER_API,
  postJson,
  verifyBankAccount,
  setupBankAccount,
  getBankBalance,
  transferBank,
  createBankTransaction,
  requestSupply,
};

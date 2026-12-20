/**
 * HTTP clients for Bank and Supplier APIs.
 */
const { HttpError } = require('./utils');

const BANK_API = () => process.env.BANK_API_URL || 'http://localhost:4001/api';
const SUPPLIER_API = () => process.env.SUPPLIER_API_URL || 'http://localhost:4002/api';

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

async function verifyBankAccount(accountNo, secret) {
  return postJson(`${BANK_API()}/accounts/verify`, { account_no: accountNo, secret }, 'bank');
}

async function setupBankAccount(accountNo, secret, holderName, initialBalance) {
  const body = { account_no: accountNo, secret, holder_name: holderName };
  if (initialBalance !== undefined && initialBalance !== '') {
    body.initial_balance = initialBalance;
  }
  return postJson(`${BANK_API()}/accounts/setup`, body, 'bank');
}

async function getBankBalance(accountNo, secret) {
  return postJson(`${BANK_API()}/accounts/balance`, { account_no: accountNo, secret }, 'bank');
}

// Instant transfer: user -> e-commerce
async function transferBank(fromAccount, secret, toAccount, amount, note) {
  return postJson(
    `${BANK_API()}/transfer`,
    { from_account: fromAccount, secret, to_account: toAccount, amount, note },
    'bank'
  );
}

// Create a COLLECTABLE record: e-commerce -> supplier
async function createBankTransaction(fromAccount, secret, toAccount, amount, note) {
  return postJson(
    `${BANK_API()}/transactions`,
    { from_account: fromAccount, secret, to_account: toAccount, amount, note },
    'bank'
  );
}

// Ask the Supplier service to validate the txn and supply the items
async function requestSupply(ecomOrderId, txnId, items, autoDeliver) {
  const body = { ecom_order_id: ecomOrderId, txn_id: txnId, items };
  if (autoDeliver !== undefined) body.auto_deliver = autoDeliver;
  return postJson(`${SUPPLIER_API()}/supply`, body, 'supplier');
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

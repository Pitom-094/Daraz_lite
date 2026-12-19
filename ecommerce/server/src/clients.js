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

async function getBankBalance(accountNo, secret) {
  return postJson(`${BANK_API()}/accounts/balance`, { account_no: accountNo, secret }, 'bank');
}

module.exports = {
  BANK_API,
  SUPPLIER_API,
  postJson,
  verifyBankAccount,
  getBankBalance,
};

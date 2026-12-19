/**
 * Supplier API smoke test.
 * Usage: npm run test -w supplier   (or npm run test:supplier from root)
 *
 * Automatically starts Bank (:4001), Supplier (:4002), and a tiny mock
 * E-commerce callback listener if they are not already running.
 */
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const BANK = process.env.BANK_URL || 'http://localhost:4001/api';
const SUPPLIER = process.env.SUPPLIER_URL || 'http://localhost:4002/api';

const children = [];
let mockEcomServer = null;
const receivedCallbacks = [];

let passed = 0;
let failed = 0;

async function call(base, method, urlPath, body) {
  const res = await fetch(base + urlPath, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {}
  return { status: res.status, data };
}

function check(name, condition, info) {
  if (condition) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    console.log(`  FAIL  ${name}`, info !== undefined ? JSON.stringify(info) : '');
  }
}

async function isUp(base) {
  try {
    const res = await fetch(base + '/health', { signal: AbortSignal.timeout(1500) });
    if (!res.ok) return { up: false };
    const data = await res.json();
    return { up: true, db: data.db };
  } catch {
    return { up: false };
  }
}

async function startService(name, scriptPath, baseUrl, extraEnv = {}) {
  const status = await isUp(baseUrl);
  if (status.up) {
    if (status.db !== 'up') {
      console.error(`${name} is running, but MySQL is not ready: ${status.db}`);
      cleanup();
      process.exit(1);
    }
    console.log(`${name} is already running - using it.`);
    return false;
  }
  console.log(`Starting ${name} for this test...`);
  let output = '';
  const proc = spawn(process.execPath, [scriptPath], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, ...extraEnv },
  });
  children.push(proc);
  proc.stdout.on('data', (d) => (output += d));
  proc.stderr.on('data', (d) => (output += d));

  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 250));
    if (proc.exitCode !== null) break;
    const s = await isUp(baseUrl);
    if (s.up) {
      if (s.db !== 'up') {
        console.error(`${name} started, but MySQL is not ready: ${s.db}`);
        cleanup();
        process.exit(1);
      }
      return true;
    }
  }
  console.error(`Could not start ${name}. Output:\n` + output);
  cleanup();
  process.exit(1);
}

function startMockCallback() {
  return new Promise((resolve) => {
    mockEcomServer = http.createServer((req, res) => {
      if (req.method === 'POST' && req.url === '/api/supplier/callback') {
        let raw = '';
        req.on('data', (c) => (raw += c));
        req.on('end', () => {
          try {
            receivedCallbacks.push(JSON.parse(raw));
          } catch {}
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
        });
        return;
      }
      res.writeHead(404);
      res.end();
    });
    mockEcomServer.listen(0, '127.0.0.1', () => {
      const { port } = mockEcomServer.address();
      resolve(`http://127.0.0.1:${port}/api`);
    });
  });
}

function cleanup() {
  for (const p of children) {
    if (p && p.exitCode === null) p.kill();
  }
  if (mockEcomServer) mockEcomServer.close();
}

async function main() {
  console.log(`Testing supplier at ${SUPPLIER}\n`);

  await startService('Bank', path.join(__dirname, '..', '..', 'bank', 'src', 'server.js'), BANK);
  const mockUrl = await startMockCallback();
  const startedSupplier = await startService(
    'Supplier',
    path.join(__dirname, '..', 'src', 'server.js'),
    SUPPLIER,
    { ECOMMERCE_API_URL: mockUrl }
  );

  // ---------- Products & Balance ----------
  console.log('Products & Balance');
  let r = await call(SUPPLIER, 'GET', '/products');
  check('GET /products returns 3 seeded products', r.status === 200 && r.data.products.length === 3, r.data);
  const budsBefore = r.data.products.find((p) => p.sku === 'SKU-BUDS');
  check('SKU-BUDS unit_cost = 2500', budsBefore && budsBefore.unit_cost === 2500, budsBefore);

  r = await call(SUPPLIER, 'GET', '/balance');
  check('GET /balance returns supplier bank balance', r.status === 200 && typeof r.data.balance === 'number', r.data);
  const startSupBalance = r.data.balance;

  // ---------- Valid Supply Flow (auto_deliver: false -> then manual deliver) ----------
  console.log('\nValid Supply Flow');
  const txnRes = await call(BANK, 'POST', '/transactions', {
    from_account: '1001',
    secret: 'ecom123',
    to_account: '2001',
    amount: 5000, // 2 x 2500
    note: 'Test supply 2x SKU-BUDS',
  });
  check('Bank created collectable txn (5000)', txnRes.status === 201, txnRes.data);
  const txnId = txnRes.data.transaction.id;

  r = await call(SUPPLIER, 'POST', '/supply', {
    ecom_order_id: 101,
    txn_id: txnId,
    items: [{ sku: 'SKU-BUDS', quantity: 2 }],
    auto_deliver: false,
  });
  check('POST /supply -> 201 PAID', r.status === 201 && r.data.supply.status === 'PAID', r.data);
  check('supply amount = 5000', r.data.supply.amount === 5000, r.data);
  const supplyId = r.data.supply.id;

  r = await call(SUPPLIER, 'GET', '/balance');
  check('supplier bank balance increased by 5000', r.data.balance === startSupBalance + 5000, r.data);

  r = await call(SUPPLIER, 'GET', '/products');
  const budsAfter = r.data.products.find((p) => p.sku === 'SKU-BUDS');
  check('SKU-BUDS stock decreased by 2', budsAfter.stock === budsBefore.stock - 2, budsAfter);

  // Deliver step (only expect 200 if we spawned Supplier with the mock callback,
  // or if E-commerce Part 5 callback is already running)
  r = await call(SUPPLIER, 'POST', `/supplies/${supplyId}/deliver`);
  if (startedSupplier) {
    check('POST /supplies/:id/deliver -> SUPPLIED', r.status === 200 && r.data.supply.status === 'SUPPLIED', r.data);
    check(
      'e-commerce callback received order 101',
      receivedCallbacks.length > 0 && receivedCallbacks[0].ecom_order_id === 101 && receivedCallbacks[0].status === 'SUPPLIED',
      receivedCallbacks[0]
    );
  } else {
    check('POST /supplies/:id/deliver reachable', r.status === 200 || r.status === 404 || r.status === 502, r.data);
  }

  // ---------- Failure Cases ----------
  console.log('\nFailure Cases');
  r = await call(SUPPLIER, 'POST', '/supply', {
    ecom_order_id: 102,
    txn_id: txnId,
    items: [{ sku: 'SKU-BUDS', quantity: 2 }],
  });
  check('duplicate txn_id -> 409 DUPLICATE_TXN', r.status === 409 && r.data.code === 'DUPLICATE_TXN', r.data);

  const fakeTxnId = Math.floor(900000 + Math.random() * 90000);
  r = await call(SUPPLIER, 'POST', '/supply', {
    ecom_order_id: 103,
    txn_id: fakeTxnId,
    items: [{ sku: 'SKU-BUDS', quantity: 1 }],
  });
  check('fake txn_id -> 404 TXN_NOT_FOUND', r.status === 404 && r.data.code === 'TXN_NOT_FOUND', r.data);

  const badAmtTxn = await call(BANK, 'POST', '/transactions', {
    from_account: '1001',
    secret: 'ecom123',
    to_account: '2001',
    amount: 100, // wrong: SKU-PHONE costs 20000
  });
  r = await call(SUPPLIER, 'POST', '/supply', {
    ecom_order_id: 104,
    txn_id: badAmtTxn.data.transaction.id,
    items: [{ sku: 'SKU-PHONE', quantity: 1 }],
  });
  check('amount mismatch -> 400 AMOUNT_MISMATCH', r.status === 400 && r.data.code === 'AMOUNT_MISMATCH', r.data);

  r = await call(SUPPLIER, 'POST', '/supply', {
    ecom_order_id: 105,
    txn_id: fakeTxnId + 1,
    items: [{ sku: 'SKU-NOPE', quantity: 1 }],
  });
  check('unknown SKU -> 400 UNKNOWN_SKU', r.status === 400 && r.data.code === 'UNKNOWN_SKU', r.data);

  r = await call(SUPPLIER, 'GET', '/supplies?status=REJECTED');
  check('rejected supplies recorded in DB', r.status === 200 && r.data.supplies.length >= 2, r.data);

  console.log(`\n${passed} passed, ${failed} failed`);
  cleanup();
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('Test run crashed:', err.message);
  cleanup();
  process.exit(1);
});

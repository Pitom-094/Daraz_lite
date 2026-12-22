/**
 * E-commerce Backend (Part 4) smoke test.
 * Usage: npm run test -w ecommerce-server  (or npm run test:ecom from root)
 *
 * Auto-starts Bank (:4001) and E-commerce (:4000) if not already running.
 */
const path = require('path');
const { spawn } = require('child_process');

const BANK = process.env.BANK_URL || 'http://localhost:4001/api';
const SUPPLIER = process.env.SUPPLIER_URL || 'http://localhost:4002/api';
const ECOM = process.env.ECOM_URL || 'http://localhost:4000/api';

const children = [];
let passed = 0;
let failed = 0;

async function call(base, method, urlPath, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(base + urlPath, {
    method,
    headers,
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

async function startService(name, scriptPath, baseUrl) {
  const status = await isUp(baseUrl);
  if (status.up) {
    if (status.db !== 'up') {
      console.error(`${name} is running, but MySQL is not ready: ${status.db}`);
      cleanup();
      process.exit(1);
    }
    console.log(`${name} is already running - using it.`);
    return;
  }
  console.log(`Starting ${name} for this test...`);
  let output = '';
  const proc = spawn(process.execPath, [scriptPath], { stdio: ['ignore', 'pipe', 'pipe'] });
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
      return;
    }
  }
  console.error(`Could not start ${name}. Output:\n` + output);
  cleanup();
  process.exit(1);
}

function cleanup() {
  for (const p of children) {
    if (p && p.exitCode === null) p.kill();
  }
}

async function main() {
  console.log(`Testing e-commerce (Parts 4 & 5) at ${ECOM}\n`);

  await startService('Bank', path.join(__dirname, '..', '..', '..', 'bank', 'src', 'server.js'), BANK);
  await startService('Supplier', path.join(__dirname, '..', '..', '..', 'supplier', 'src', 'server.js'), SUPPLIER);
  await startService('E-commerce', path.join(__dirname, '..', 'src', 'server.js'), ECOM);

  const email = `rahim_${Date.now()}@test.com`;

  // ---------- Auth ----------
  console.log('Auth');
  let r = await call(ECOM, 'POST', '/auth/register', { name: 'Rahim Test', email, password: 'pass123' });
  check('register -> 201 with token', r.status === 201 && Boolean(r.data.token), r.data);
  check('bankSetupDone is false initially', r.data.user?.bankSetupDone === false, r.data.user);
  check('password_hash & bank_secret hidden', !('password_hash' in r.data.user) && !('bank_secret' in r.data.user));

  r = await call(ECOM, 'POST', '/auth/register', { name: 'Dup', email, password: 'pass123' });
  check('duplicate email -> 409 EMAIL_EXISTS', r.status === 409 && r.data.code === 'EMAIL_EXISTS', r.data);

  r = await call(ECOM, 'POST', '/auth/login', { email, password: 'wrong' });
  check('wrong password -> 401', r.status === 401 && r.data.code === 'INVALID_CREDENTIALS', r.data);

  r = await call(ECOM, 'POST', '/auth/login', { email, password: 'pass123' });
  check('login -> 200 with token', r.status === 200 && Boolean(r.data.token), r.data);
  const token = r.data.token;

  r = await call(ECOM, 'GET', '/me');
  check('/me without token -> 401', r.status === 401, r.data);

  r = await call(ECOM, 'GET', '/me', null, token);
  check('/me with token -> 200', r.status === 200 && r.data.user.email === email, r.data);

  // ---------- Products & Balance before bank setup ----------
  console.log('\nProducts & Bank Setup');
  r = await call(ECOM, 'GET', '/products');
  check('GET /products returns 3 products', r.status === 200 && r.data.products.length === 3, r.data);
  check('supplier_cost is not exposed on public products', !('supplier_cost' in r.data.products[0]));

  r = await call(ECOM, 'GET', '/balance', null, token);
  check('GET /balance before bank setup -> 400 BANK_NOT_LINKED', r.status === 400 && r.data.code === 'BANK_NOT_LINKED', r.data);

  r = await call(ECOM, 'POST', '/bank-setup', { account_no: '3001', secret: 'wrong' }, token);
  check('bank setup wrong secret -> 401 INVALID_SECRET', r.status === 401 && r.data.code === 'INVALID_SECRET', r.data);

  // Instant custom bank account creation (not predefined)
  const customAcc = String(7000 + Math.floor(Math.random() * 2000));
  r = await call(ECOM, 'POST', '/bank-setup', { account_no: customAcc, secret: '9876', initial_balance: 75000 }, token);
  check('instant custom bank setup -> 200 & created=true', r.status === 200 && r.data.bank?.created === true && r.data.bank?.balance === 75000, r.data);

  r = await call(ECOM, 'POST', '/bank-setup', { account_no: '3001', secret: '1111' }, token);
  check('bank setup valid (3001) -> 200 & bankSetupDone=true', r.status === 200 && r.data.user.bankSetupDone === true, r.data);

  r = await call(ECOM, 'GET', '/balance', null, token);
  check('GET /balance returns numeric balance', r.status === 200 && typeof r.data.balance === 'number' && r.data.balance >= 20000, r.data);

  // ---------- Admin login check ----------
  r = await call(ECOM, 'POST', '/auth/login', { email: 'admin@daraz.com', password: 'admin123' });
  check('admin login -> 200 role=ADMIN', r.status === 200 && r.data.user.role === 'ADMIN', r.data);
  const adminToken = r.data.token;

  r = await call(ECOM, 'GET', '/admin/orders', null, token);
  check('normal user blocked from /admin/orders -> 403', r.status === 403, r.data);

  // ---------- Part 5: End-to-End Checkout Flow ----------
  console.log('\nEnd-to-End Checkout (User -> Bank -> Ecom -> Supplier)');
  const userStart = (await call(ECOM, 'GET', '/balance', null, token)).data.balance;
  const ecomStart = (await call(ECOM, 'GET', '/admin/balance', null, adminToken)).data.balance;
  const supStart = (await call(SUPPLIER, 'GET', '/balance')).data.balance;

  const productsRes = await call(ECOM, 'GET', '/products');
  const buds = productsRes.data.products.find((p) => p.sku === 'SKU-BUDS');
  const watch = productsRes.data.products.find((p) => p.sku === 'SKU-WATCH');
  const phone = productsRes.data.products.find((p) => p.sku === 'SKU-PHONE');

  // Buy 2x Earbuds (2*3500=7000, cost 5000) + 1x Watch (6000, cost 4500) => total 13000, supplier 9500, profit 3500
  r = await call(
    ECOM,
    'POST',
    '/orders',
    {
      items: [
        { product_id: buds.id, quantity: 2 },
        { product_id: watch.id, quantity: 1 },
      ],
    },
    token
  );
  check('POST /orders -> 201 SUPPLIED', r.status === 201 && r.data.order?.status === 'SUPPLIED', r.data);
  check('order total = 13000, supplier_amount = 9500', r.data.order?.total_amount === 13000 && r.data.order?.supplier_amount === 9500, r.data.order);
  check('order has 2 line items', r.data.order?.items?.length === 2, r.data.order?.items);

  const userEnd = (await call(ECOM, 'GET', '/balance', null, token)).data.balance;
  const ecomEnd = (await call(ECOM, 'GET', '/admin/balance', null, adminToken)).data.balance;
  const supEnd = (await call(SUPPLIER, 'GET', '/balance')).data.balance;

  check('user balance dropped by 13000', Math.abs((userStart - userEnd) - 13000) < 0.01, { userStart, userEnd });
  check('ecom balance rose by profit (3500)', Math.abs((ecomEnd - ecomStart) - 3500) < 0.01, { ecomStart, ecomEnd });
  check('supplier balance rose by 9500', Math.abs((supEnd - supStart) - 9500) < 0.01, { supStart, supEnd });

  r = await call(ECOM, 'GET', '/orders', null, token);
  check('GET /orders shows user order as SUPPLIED', r.status === 200 && r.data.orders[0]?.status === 'SUPPLIED', r.data);

  r = await call(ECOM, 'GET', '/admin/orders', null, adminToken);
  check('GET /admin/orders lists order for admin', r.status === 200 && r.data.orders.length >= 1, r.data);

  // Manual deliver mode (auto_deliver: false -> PROCESSING -> deliver -> SUPPLIED)
  r = await call(
    ECOM,
    'POST',
    '/orders',
    { items: [{ product_id: buds.id, quantity: 1 }], auto_deliver: false },
    token
  );
  check('auto_deliver=false -> order stays PROCESSING', r.status === 201 && r.data.order?.status === 'PROCESSING', r.data);
  const procOrderId = r.data.order.id;

  const supList = await call(SUPPLIER, 'GET', '/supplies?status=PAID');
  const matchingSupply = supList.data.supplies.find((s) => s.ecom_order_id === procOrderId);
  check('supplier has PAID supply waiting for delivery', Boolean(matchingSupply), supList.data);

  if (matchingSupply) {
    await call(SUPPLIER, 'POST', `/supplies/${matchingSupply.id}/deliver`);
    const ordCheck = await call(ECOM, 'GET', `/orders/${procOrderId}`, null, token);
    check('after supplier deliver -> order becomes SUPPLIED', ordCheck.data.order?.status === 'SUPPLIED', ordCheck.data);
  }

  // Idempotency test: same Idempotency-Key sent twice in parallel -> charged ONCE, same order returned
  const idemKey = `test-idem-${Date.now()}`;
  const balBeforeIdem = (await call(ECOM, 'GET', '/balance', null, token)).data.balance;
  const [i1, i2] = await Promise.all([
    call(ECOM, 'POST', '/orders', { items: [{ product_id: buds.id, quantity: 1 }], idempotency_key: idemKey }, token),
    call(ECOM, 'POST', '/orders', { items: [{ product_id: buds.id, quantity: 1 }], idempotency_key: idemKey }, token),
  ]);
  const balAfterIdem = (await call(ECOM, 'GET', '/balance', null, token)).data.balance;
  check(
    'parallel duplicate checkout with same idempotency_key -> same order, charged once',
    i1.data?.order?.id && i1.data.order.id === i2.data?.order?.id && Math.abs((balBeforeIdem - balAfterIdem) - 3500) < 0.01,
    { id1: i1.data?.order?.id, id2: i2.data?.order?.id, diff: balBeforeIdem - balAfterIdem }
  );

  // Low-balance failure test (Fatima 3003 has 2000, phone costs 25000)
  const lowEmail = `fatima_${Date.now()}@test.com`;
  const regLow = await call(ECOM, 'POST', '/auth/register', { name: 'Fatima', email: lowEmail, password: 'pass' });
  const lowToken = regLow.data.token;
  await call(ECOM, 'POST', '/bank-setup', { account_no: '3003', secret: '3333' }, lowToken);
  r = await call(ECOM, 'POST', '/orders', { items: [{ product_id: phone.id, quantity: 1 }] }, lowToken);
  check('insufficient funds -> 400 INSUFFICIENT_FUNDS', r.status === 400 && r.data.code === 'INSUFFICIENT_FUNDS', r.data);

  const lowOrders = await call(ECOM, 'GET', '/orders', null, lowToken);
  check('failed payment creates no order', lowOrders.data.orders.length === 0, lowOrders.data);

  console.log(`\n${passed} passed, ${failed} failed`);
  cleanup();
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('Test run crashed:', err.message);
  cleanup();
  process.exit(1);
});

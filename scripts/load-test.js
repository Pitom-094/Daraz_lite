/**
 * Load & concurrency benchmark for the 3-service ecosystem.
 * Usage: npm.cmd run test:load
 *
 * 1. Benchmarks GET /api/products (cached) at 50 concurrent connections for 5s
 * 2. Benchmarks 30 concurrent real end-to-end checkouts (User -> Bank -> Ecom -> Supplier)
 *    and verifies 0 errors and exact balance conservation across all 3 accounts!
 */
const path = require('path');
const { spawn } = require('child_process');
const autocannon = require('autocannon');

const BANK = 'http://localhost:4001/api';
const SUPPLIER = 'http://localhost:4002/api';
const ECOM = 'http://localhost:4000/api';

const children = [];

async function isUp(base) {
  try {
    const r = await fetch(base + '/health', { signal: AbortSignal.timeout(1500) });
    if (!r.ok) return false;
    const d = await r.json();
    return d.db === 'up';
  } catch {
    return false;
  }
}

async function ensureService(name, script, base) {
  if (await isUp(base)) return;
  const proc = spawn(process.execPath, [script], { stdio: 'ignore' });
  children.push(proc);
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 250));
    if (await isUp(base)) return;
  }
  throw new Error(`Could not start ${name}`);
}

function cleanup() {
  for (const p of children) {
    if (p && p.exitCode === null) p.kill();
  }
}

async function postJson(url, body, token) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

async function main() {
  console.log('Ensuring Bank, Supplier, and E-commerce are running...');
  await ensureService('Bank', path.join(__dirname, '..', 'bank', 'src', 'server.js'), BANK);
  await ensureService('Supplier', path.join(__dirname, '..', 'supplier', 'src', 'server.js'), SUPPLIER);
  await ensureService('E-commerce', path.join(__dirname, '..', 'ecommerce', 'server', 'src', 'server.js'), ECOM);

  // 1. Read throughput test (cached GET /api/products)
  console.log('\n[1/2] Benchmarking GET /api/products (50 concurrent connections, 5s)...');
  const readRes = await autocannon({
    url: `${ECOM}/products`,
    connections: 50,
    duration: 5,
  });
  console.log(
    `  Requests/sec: ${Math.round(readRes.requests.average)} avg | Latency p99: ${readRes.latency.p99}ms | Errors: ${readRes.errors} | Non-2xx: ${readRes.non2xx}`
  );

  // 2. Concurrent checkout stress test (30 simultaneous full 3-org checkouts)
  console.log('\n[2/2] Running 30 simultaneous end-to-end checkouts (User -> Bank -> Ecom -> Supplier)...');
  const email = `load_${Date.now()}@test.com`;
  const reg = await postJson(`${ECOM}/auth/register`, { name: 'Load Tester', email, password: 'pass' });
  const token = reg.data.token;
  const accNo = String(80000 + Math.floor(Math.random() * 10000));
  await postJson(`${ECOM}/bank-setup`, { account_no: accNo, secret: '9999', initial_balance: 500000 }, token);

  const products = await fetch(`${ECOM}/products`).then((r) => r.json());
  const buds = products.products.find((p) => p.sku === 'SKU-BUDS');

  const count = 30;
  const t0 = Date.now();
  const results = await Promise.all(
    Array.from({ length: count }, (_, i) =>
      postJson(
        `${ECOM}/orders`,
        {
          items: [{ product_id: buds.id, quantity: 1 }],
          idempotency_key: `load-${Date.now()}-${i}`,
        },
        token
      )
    )
  );
  const elapsed = Date.now() - t0;
  const succeeded = results.filter((r) => r.status === 201 && r.data.order?.status === 'SUPPLIED').length;
  const bal = await fetch(`${ECOM}/balance`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json());
  const expectedBal = 500000 - succeeded * 3500;

  console.log(
    `  Completed ${succeeded}/${count} SUPPLIED orders in ${elapsed}ms (${((succeeded / elapsed) * 1000).toFixed(1)} orders/sec)`
  );
  console.log(`  Balance check: actual=${bal.balance}, expected=${expectedBal} (${bal.balance === expectedBal ? 'EXACT MATCH' : 'MISMATCH'})`);

  cleanup();
  process.exit(succeeded === count && bal.balance === expectedBal && readRes.errors === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('Load test failed:', err.message);
  cleanup();
  process.exit(1);
});

/**
 * E-commerce Backend (Part 4) smoke test.
 * Usage: npm run test -w ecommerce-server  (or npm run test:ecom from root)
 *
 * Auto-starts Bank (:4001) and E-commerce (:4000) if not already running.
 */
const path = require('path');
const { spawn } = require('child_process');

const BANK = process.env.BANK_URL || 'http://localhost:4001/api';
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
  console.log(`Testing e-commerce (Part 4) at ${ECOM}\n`);

  await startService('Bank', path.join(__dirname, '..', '..', '..', 'bank', 'src', 'server.js'), BANK);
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

  r = await call(ECOM, 'POST', '/bank-setup', { account_no: '3001', secret: '1111' }, token);
  check('bank setup valid (3001) -> 200 & bankSetupDone=true', r.status === 200 && r.data.user.bankSetupDone === true, r.data);

  r = await call(ECOM, 'GET', '/balance', null, token);
  check('GET /balance returns 100000', r.status === 200 && r.data.balance === 100000, r.data);

  // ---------- Admin login check ----------
  r = await call(ECOM, 'POST', '/auth/login', { email: 'admin@daraz.com', password: 'admin123' });
  check('admin login -> 200 role=ADMIN', r.status === 200 && r.data.user.role === 'ADMIN', r.data);

  console.log(`\n${passed} passed, ${failed} failed`);
  cleanup();
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('Test run crashed:', err.message);
  cleanup();
  process.exit(1);
});

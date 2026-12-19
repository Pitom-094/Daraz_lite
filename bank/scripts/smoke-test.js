/**
 * Bank API smoke test.
 * Start the bank first (npm run dev), then:  npm run test -w bank
 *
 * Creates its OWN fresh accounts, so it does not depend on / break the seed data
 * (it only adds a few extra test accounts + transactions).
 */
const BASE = process.env.BANK_URL || 'http://localhost:4001/api';
const path = require('path');
const { spawn } = require('child_process');

let serverProcess = null; // set if this script had to start the bank itself

async function isUp() {
  try {
    const res = await fetch(BASE + '/health');
    return res.ok;
  } catch {
    return false;
  }
}

// If the bank isn't running, start it as a child process and wait for it.
async function ensureServer() {
  if (await isUp()) {
    console.log('Bank is already running - using it.');
    return;
  }
  console.log('Bank is not running - starting it for this test...');
  let output = '';
  serverProcess = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'server.js')], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  serverProcess.stdout.on('data', (d) => (output += d));
  serverProcess.stderr.on('data', (d) => (output += d));

  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 250));
    if (serverProcess.exitCode !== null) break; // crashed
    if (await isUp()) return;
  }
  console.error('Could not start the bank server. Its output was:\n' + output);
  stopServer();
  process.exit(1);
}

function stopServer() {
  if (serverProcess && serverProcess.exitCode === null) serverProcess.kill();
}

let passed = 0;
let failed = 0;

async function call(method, path, body) {
  const res = await fetch(BASE + path, {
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

async function main() {
  console.log(`Testing bank at ${BASE}\n`);
  await ensureServer();

  const health = await call('GET', '/health');
  if (health.data?.db !== 'up') {
    console.error('Bank is running but MySQL is not reachable:', health.data?.db);
    stopServer();
    process.exit(1);
  }

  // ---------- Accounts ----------
  console.log('Accounts');
  const u = await call('POST', '/accounts', { holder_name: 'Test User', secret: '9999', initial_balance: 10000 });
  check('open user account (201)', u.status === 201 && u.data.account.balance === 10000, u.data);
  check('secret not returned', u.data?.account && !('secret' in u.data.account));
  const userAcc = u.data.account.account_no;

  const e = await call('POST', '/accounts', { holder_name: 'Test Ecom', secret: 'ecom', initial_balance: 5000, type: 'ECOMMERCE' });
  const ecomAcc = e.data.account.account_no;
  const s = await call('POST', '/accounts', { holder_name: 'Test Supplier', secret: 'supp', type: 'SUPPLIER' });
  const supAcc = s.data.account.account_no;
  check('open ecom + supplier accounts', e.status === 201 && s.status === 201);

  let r = await call('POST', '/accounts', { holder_name: 'X' });
  check('missing secret -> 400 VALIDATION_ERROR', r.status === 400 && r.data.code === 'VALIDATION_ERROR', r.data);

  r = await call('POST', '/accounts/verify', { account_no: userAcc, secret: '9999' });
  check('verify correct secret', r.status === 200 && r.data.valid === true, r.data);
  r = await call('POST', '/accounts/verify', { account_no: userAcc, secret: 'wrong' });
  check('verify wrong secret -> 401 INVALID_SECRET', r.status === 401 && r.data.code === 'INVALID_SECRET', r.data);
  r = await call('POST', '/accounts/verify', { account_no: '999999', secret: 'x' });
  check('verify unknown account -> 404', r.status === 404 && r.data.code === 'ACCOUNT_NOT_FOUND', r.data);

  r = await call('POST', '/accounts/balance', { account_no: userAcc, secret: '9999' });
  check('balance = 10000', r.status === 200 && r.data.balance === 10000, r.data);

  r = await call('GET', '/accounts');
  check('list accounts (no secrets)', r.status === 200 && r.data.accounts.length >= 3 && !('secret' in r.data.accounts[0]));

  // ---------- Transfer: user -> ecom ----------
  console.log('\nTransfer (user -> e-commerce)');
  r = await call('POST', '/transfer', { from_account: userAcc, secret: '9999', to_account: ecomAcc, amount: 3500.5, note: 'test order' });
  check('transfer 3500.50 (201)', r.status === 201 && r.data.transaction.status === 'COMPLETED', r.data);
  check('payer new balance = 6499.50', r.data.balance === 6499.5, r.data);

  r = await call('POST', '/transfer', { from_account: userAcc, secret: 'bad', to_account: ecomAcc, amount: 10 });
  check('wrong secret -> 401', r.status === 401 && r.data.code === 'INVALID_SECRET', r.data);
  r = await call('POST', '/transfer', { from_account: userAcc, secret: '9999', to_account: ecomAcc, amount: 999999 });
  check('too much -> 400 INSUFFICIENT_FUNDS', r.status === 400 && r.data.code === 'INSUFFICIENT_FUNDS', r.data);
  r = await call('POST', '/transfer', { from_account: userAcc, secret: '9999', to_account: ecomAcc, amount: -5 });
  check('negative amount -> 400 INVALID_AMOUNT', r.status === 400 && r.data.code === 'INVALID_AMOUNT', r.data);
  r = await call('POST', '/transfer', { from_account: userAcc, secret: '9999', to_account: ecomAcc, amount: 1.234 });
  check('3 decimals -> 400 INVALID_AMOUNT', r.status === 400 && r.data.code === 'INVALID_AMOUNT', r.data);
  r = await call('POST', '/transfer', { from_account: userAcc, secret: '9999', to_account: userAcc, amount: 1 });
  check('same account -> 400 SAME_ACCOUNT', r.status === 400 && r.data.code === 'SAME_ACCOUNT', r.data);

  // ---------- Collectable: ecom -> supplier ----------
  console.log('\nCollectable record (e-commerce -> supplier)');
  r = await call('POST', '/transactions', { from_account: ecomAcc, secret: 'ecom', to_account: supAcc, amount: 2500, note: 'order #1' });
  check('create record (201, PENDING)', r.status === 201 && r.data.transaction.status === 'PENDING', r.data);
  const txnId = r.data.transaction.id;

  r = await call('POST', '/accounts/balance', { account_no: ecomAcc, secret: 'ecom' });
  check('ecom balance unchanged until collected (8500.50)', r.data.balance === 8500.5, r.data);

  r = await call('GET', `/transactions/${txnId}`);
  check('get record by id', r.status === 200 && r.data.transaction.id === txnId, r.data);

  r = await call('POST', `/transactions/${txnId}/collect`, { account_no: userAcc, secret: '9999' });
  check('wrong collector -> 403 NOT_RECIPIENT', r.status === 403 && r.data.code === 'NOT_RECIPIENT', r.data);
  r = await call('POST', `/transactions/${txnId}/collect`, { account_no: supAcc, secret: 'bad' });
  check('collector wrong secret -> 401', r.status === 401, r.data);
  r = await call('POST', `/transactions/${txnId}/collect`, { account_no: supAcc, secret: 'supp', expected_amount: 100 });
  check('wrong expected_amount -> 400 AMOUNT_MISMATCH', r.status === 400 && r.data.code === 'AMOUNT_MISMATCH', r.data);

  r = await call('POST', `/transactions/${txnId}/collect`, { account_no: supAcc, secret: 'supp', expected_amount: 2500 });
  check('collect OK -> COMPLETED', r.status === 200 && r.data.transaction.status === 'COMPLETED', r.data);
  check('supplier balance = 2500', r.data.balance === 2500, r.data);

  r = await call('POST', `/transactions/${txnId}/collect`, { account_no: supAcc, secret: 'supp' });
  check('collect twice -> 409 TXN_ALREADY_COLLECTED', r.status === 409 && r.data.code === 'TXN_ALREADY_COLLECTED', r.data);

  r = await call('POST', '/accounts/balance', { account_no: ecomAcc, secret: 'ecom' });
  check('ecom balance = 6000.50', r.data.balance === 6000.5, r.data);

  r = await call('POST', '/transactions/999999/collect', { account_no: supAcc, secret: 'supp' });
  check('fake txn id -> 404 TXN_NOT_FOUND', r.status === 404 && r.data.code === 'TXN_NOT_FOUND', r.data);

  // ---------- Concurrency: two collects at the same time ----------
  console.log('\nConcurrency');
  r = await call('POST', '/transactions', { from_account: ecomAcc, secret: 'ecom', to_account: supAcc, amount: 1000 });
  const raceId = r.data.transaction.id;
  const results = await Promise.all([
    call('POST', `/transactions/${raceId}/collect`, { account_no: supAcc, secret: 'supp' }),
    call('POST', `/transactions/${raceId}/collect`, { account_no: supAcc, secret: 'supp' }),
    call('POST', `/transactions/${raceId}/collect`, { account_no: supAcc, secret: 'supp' }),
  ]);
  const ok = results.filter((x) => x.status === 200).length;
  check('3 parallel collects -> exactly 1 succeeds', ok === 1, results.map((x) => x.status));
  r = await call('POST', '/accounts/balance', { account_no: supAcc, secret: 'supp' });
  check('supplier balance = 3500 (paid once)', r.data.balance === 3500, r.data);

  // ---------- Cancel ----------
  console.log('\nCancel');
  r = await call('POST', '/transactions', { from_account: ecomAcc, secret: 'ecom', to_account: supAcc, amount: 100 });
  const cancelId = r.data.transaction.id;
  r = await call('POST', `/transactions/${cancelId}/cancel`, { account_no: supAcc, secret: 'supp' });
  check('non-payer cancel -> 403', r.status === 403, r.data);
  r = await call('POST', `/transactions/${cancelId}/cancel`, { account_no: ecomAcc, secret: 'ecom' });
  check('payer cancels -> CANCELLED', r.status === 200 && r.data.transaction.status === 'CANCELLED', r.data);
  r = await call('POST', `/transactions/${cancelId}/collect`, { account_no: supAcc, secret: 'supp' });
  check('collect cancelled -> 409 TXN_CANCELLED', r.status === 409 && r.data.code === 'TXN_CANCELLED', r.data);

  r = await call('POST', '/transactions', { from_account: ecomAcc, secret: 'ecom', to_account: supAcc, amount: 999999 });
  check('record bigger than balance -> 400', r.status === 400 && r.data.code === 'INSUFFICIENT_FUNDS', r.data);

  // ---------- Statement + money conservation ----------
  console.log('\nStatement & totals');
  r = await call('POST', '/accounts/statement', { account_no: ecomAcc, secret: 'ecom' });
  check('statement lists ecom transactions', r.status === 200 && r.data.transactions.length >= 4, r.data);

  const bal = async (acc, sec) => (await call('POST', '/accounts/balance', { account_no: acc, secret: sec })).data.balance;
  const total = (await bal(userAcc, '9999')) + (await bal(ecomAcc, 'ecom')) + (await bal(supAcc, 'supp'));
  check('money conserved: total = 15000', Math.abs(total - 15000) < 0.001, total);

  r = await call('GET', '/nope');
  check('unknown route -> 404', r.status === 404);

  console.log(`\n${passed} passed, ${failed} failed`);
  stopServer();
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('Test run crashed:', err.message, err.cause ? `(${err.cause.code || err.cause.message})` : '');
  stopServer();
  process.exit(1);
});

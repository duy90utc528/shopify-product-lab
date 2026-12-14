import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import Lab from '../core.js';
import { compileWorker } from '../scripts/build-worker.mjs';
import { localD1 } from '../scripts/local-d1.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'https://private.example';
const compiled = compileWorker();
const worker = (await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'))).default;
const files = ['index.html', 'app.js', 'styles.css', 'core.js', 'pilot-us-2026-12.json',
  'research-trends.html', 'research-trends.js', 'keyword-lab.html', 'keyword-lab.js',
  'keyword-lab.css', 'marketing-lab.html', 'marketing-lab.js', 'marketing-lab.css', 'discovery.html', 'discovery.js', 'discovery.css',
  'discovery-engine.js', 'discovery-sample.json', 'radar.js', 'catalog-radar.js', 'community-radar.js', 'demand-crosscheck.js', 'planner-inbox.js','opportunity.html','opportunity.css','opportunity-core.js','opportunity.js'];
const pilot = () => JSON.parse(readFileSync(join(root, 'pilot-us-2026-12.json'), 'utf8'));
function legacy() {
  const p = Lab.draftProduct('Giá đỡ', 'STAND-001');
  const state = { schema: 'onelab/v1', demo: false, active: p.id, products: [p] };
  p.orders = [{ ref: 'S-0000111122223333', date: '2025-03-02', due: '', qty: 1, paid: 12,
    refunded: 0, note: 'Gửi lại', status: 'Đang giao', sync: 'PAID · FULFILLED · NO_RETURN' }];
  p.metrics = [{ date: '2025-03-02', channel: 'reels', medium: 'organic', creative: 'unknown',
    sessions: 12, cart: 4, checkout: 3, orders: 1, customers: 1, refundOrders: 0,
    revenue: 12, refunds: 0, cost: 8, content: 1, spend: 0 }];
  return state;
}
function dbFor(t) {
  const db = localD1();
  t.after(() => db.close());
  return db;
}
function call(DB, { path = '/api/workspace', method = 'GET', user = 'alice', headers = {}, body } = {}) {
  const h = new Headers();
  if (user) h.set('oai-authenticated-user-id', user);
  if (method === 'PUT') {
    h.set('origin', origin);
    h.set('content-type', 'application/json; charset=utf-8');
  }
  for (const [k, v] of Object.entries(headers)) if (v === null) h.delete(k); else h.set(k, v);
  const request = new Request(origin + path, { method, headers: h, body });
  return worker.fetch(request, { DB });
}
const put = (db, revision, state, user = 'alice') =>
  call(db, { method: 'PUT', body: JSON.stringify({ revision, state }), user });
const history = async (db, user = 'alice') => (await (await call(db, { path: '/api/history', user })).json()).events;
const read = async (db, user = 'alice') => (await call(db, { user })).json();

test('CLI produces the same ESM worker, manifest and migration, never local code or stale output', t => {
  const stage = mkdtempSync(join(tmpdir(), 'onelab-bundle-'));
  t.after(() => rmSync(stage, { recursive: true, force: true }));
  for (const f of [...files, 'server', 'drizzle', 'scripts/build-worker.mjs']) {
    cpSync(join(root, f), join(stage, f), { recursive: true });
  }
  mkdirSync(join(stage, '.openai'));
  const manifest = join(stage, '.openai/hosting.json');
  const config = { project_id: 'fixture-private-id', d1: 'DB' };
  const run = () => execFileSync(process.execPath, ['scripts/build-worker.mjs'], { cwd: stage, stdio: 'pipe' });
  writeFileSync(manifest, JSON.stringify({ ...config, static: {} }));
  assert.throws(run, /no static setting/);
  writeFileSync(manifest, JSON.stringify(config));
  run();
  const built = file => readFileSync(join(stage, 'dist', file), 'utf8');
  assert.equal(built('server/index.js'), compiled);
  assert.doesNotMatch(compiled, /synthetic-local-preview|fixture-private-id|node:sqlite|localD1/);
  assert.deepEqual(JSON.parse(built('.openai/hosting.json')), config);
  assert.equal(built('.openai/drizzle/0000_workspace.sql'), readFileSync(join(root, 'drizzle/0000_workspace.sql'), 'utf8'));
  writeFileSync(join(stage, 'dist/.env'), 'dummy-file');
  assert.throws(run, /clean dist/);
});

test('only intended assets are served, without inline scripts, public caches or CORS', async () => {
  for (const file of files) {
    const r = await call(null, { path: '/' + file, user: null });
    assert.equal(r.status, 200);
    assert.equal(await r.text(), readFileSync(join(root, file), 'utf8'));
    assert.match(r.headers.get('cache-control'), /no-store/);
    assert.match(r.headers.get('content-security-policy'), /script-src 'self';/);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.has('access-control-allow-origin'), false);
  }
  assert.equal((await call(null, { path: '/' })).status, 200);
  assert.equal(await (await call(null, { path: '/app.js', method: 'HEAD' })).text(), '');
  assert.equal((await call(null, { path: '/index.html', method: 'POST' })).status, 405);
  for (const path of ['/.openai/hosting.json', '/scripts/local-d1.mjs', '/drizzle/0000_workspace.sql', '/constructor', '/server/index.js', '/api/extra']) {
    assert.equal((await call(null, { path })).status, 404, path);
  }
});

test('workspace and history reject anonymous, mixed-origin and unintended methods before accessing D1', async () => {
  for (const path of ['/api/workspace', '/api/history']) {
    for (const user of [null, 'alice, bob', 'alice bob']) {
      const r = await call(null, { path, user, headers: { 'oai-authenticated-user-email': 'test@example.invalid' } });
      assert.equal(r.status, 401);
      assert.equal(r.headers.has('access-control-allow-origin'), false);
    }
    for (const method of ['POST', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']) {
      assert.equal((await call(null, { path, method })).status, 405);
    }
    assert.equal((await call(null, { path, headers: { 'sec-fetch-site': 'same-site' } })).status, 403);
    assert.equal((await call(null, { path, headers: { origin: 'https://other.example' } })).status, 403);
    assert.equal((await call(null, { path })).status, 503);
  }
  assert.equal((await call(null, { path: '/api/history', method: 'PUT' })).status, 405);
  for (const headers of [{ origin: null }, { origin: 'null' }, { origin: 'http://private.example' }, { 'sec-fetch-site': 'cross-site' }]) {
    assert.equal((await call(null, { method: 'PUT', headers })).status, 403);
  }
});

test('V1 backup, V2 nominee/sample and pilot round-trip; identity, data and history stay isolated', async t => {
  const db = dbFor(t);
  assert.deepEqual(await read(db), { revision: 0, state: null });
  const state = legacy(), p = state.products[0];
  const result = await (await put(db, 0, state)).json();
  assert.equal(result.revision, 1);
  assert.ok(Number.isFinite(Date.parse(result.updatedAt)));
  assert.deepEqual(await read(db), { ...result, state });
  assert.deepEqual(await read(db, 'bob'), { revision: 0, state: null });
  assert.deepEqual(await history(db, 'bob'), []);
  const other = pilot();
  assert.equal((await put(db, 0, other, 'bob')).status, 200);
  assert.deepEqual((await read(db, 'bob')).state, other);
  state.nominee = p.id;
  p.quotes.push({ id: 'q1', name: 'Studio', unit: 1, ship: 2, duty: 0, days: 5, note: '' });
  p.selected = 'q1';
  p.sample = { quote: 'q1', result: 'pass', date: '2025-03-01', note: 'Đã kiểm' };
  const r = await (await put(db, 1, state)).json();
  assert.equal(r.revision, 2);
  assert.deepEqual(await read(db), { ...r, state });
  assert.deepEqual(await history(db), [{ ...r, productCount: 1 }, { ...result, productCount: 1 }]);
  assert.equal((await history(db, 'bob'))[0].productCount, other.products.length);
  const first = db.prepare('SELECT owner_key FROM workspaces LIMIT 1').bind().first();
  assert.match(first.owner_key, /^[a-f0-9]{64}$/);
});

test('simultaneous first writes and updates cannot silently overwrite one another or create phantom events', async t => {
  const db = dbFor(t);
  const a = legacy(), b = pilot();
  assert.deepEqual(await (await put(db, 7, a)).json(), { error: 'revision_conflict', revision: 0 });
  for (let n = 0; n < 2; n++) {
    const writes = await Promise.all([put(db, n, a), put(db, n, b)]);
    assert.deepEqual(writes.map(w => w.status).sort(), [200, 409]);
    const winner = writes.findIndex(w => w.status === 200);
    assert.deepEqual(await writes[1 - winner].json(), { error: 'revision_conflict', revision: n + 1 });
    assert.deepEqual((await read(db)).state, [a, b][winner]);
    assert.equal((await history(db)).length, n + 1);
  }
  assert.equal((await put(db, 0, a)).status, 409);
  assert.equal((await put(db, 40, a)).status, 409);
  assert.equal((await history(db)).length, 2);
});

test('failed audit rolls back data; details are not returned to browser', async t => {
  const db = dbFor(t);
  const before = legacy();
  assert.equal((await put(db, 0, before)).status, 200);
  db.prepare("CREATE TRIGGER test_failure BEFORE INSERT ON workspace_events BEGIN SELECT RAISE(ABORT, 'internal test failure'); END").bind().run();
  const r = await put(db, 1, pilot());
  assert.equal(r.status, 503);
  assert.deepEqual(await r.json(), { error: 'storage_unavailable' });
  assert.deepEqual((await read(db)).state, before);
  assert.equal((await history(db)).length, 1);
});

test('latest twenty audit rows shown, at most one hundred kept; no snapshots in events', async t => {
  const db = dbFor(t), state = legacy();
  for (let i = 0; i < 102; i++) assert.equal((await put(db, i, state)).status, 200);
  const events = await history(db);
  assert.equal(events.length, 20);
  assert.equal(events[0].revision, 102);
  assert.equal(events[19].revision, 83);
  assert.deepEqual(Object.keys(events[0]).sort(), ['productCount', 'revision', 'updatedAt']);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM workspace_events').bind().first().n, 100);
});

test('bad JSON, non-UTF8, oversize declared or streamed bytes, and wrong content types cannot write', async t => {
  const db = dbFor(t);
  const send = (body, headers) => call(db, { method: 'PUT', body, headers });
  for (const body of ['', '{', new Uint8Array([255, 250])]) assert.equal((await send(body)).status, 400);
  assert.equal((await send('{}', { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await send('{}', { 'content-length': '1800001' })).status, 413);
  assert.equal((await send('ạ'.repeat(600001))).status, 413);
  assert.deepEqual(await read(db), { revision: 0, state: null });
});

test('reject foreign keys, nested objects, demo state, malformed records, likely credentials and contact data', async t => {
  const db = dbFor(t);
  for (const revision of [-1, 2.5, '1', null, Number.MAX_SAFE_INTEGER])
    assert.equal((await put(db, revision, legacy())).status, 422);
  for (const mutate of [
    s => { s.demo = true; },
    s => { s.products = []; },
    s => { s.owner = 'bob'; },
    s => { s.nominee = 'missing'; },
    s => { s.products[0].orders[0].customer = 'unknown'; },
    s => { s.products[0].orders[0].note = '+1 (415) 555-1234'; },
    s => { s.products[0].orders[0].sync = {}; },
    s => { s.products[0].metrics[0].channel = ['tiktok']; },
    s => { s.products[0].metrics[0].spend = 20; },
    s => { s.products[0].angles[0] = 'contact@example.invalid'; },
    s => { s.products[0].buyer = 'shpat_' + 'x'.repeat(16); },
    s => { s.products[0].offer.url = 'https://example.invalid/?access_token=abc'; },
    s => { s.products[0].posts[0].link = 'javascript:bad'; },
    s => { s.products[0].costs = { ...s.products[0].costs, extra: true }; },
    s => { s.products[0].sample = { result: 'pass', quote: '', date: '', note: '' }; },
    s => { s.products[0].offer.title = 'z'.repeat(5001); }
  ]) {
    const state = legacy();
    mutate(state);
    const r = await put(db, 0, state);
    assert.equal(r.status, 422, mutate.toString());
  }
  const outer = { revision: 0, state: legacy(), user: 'bob' };
  assert.equal((await call(db, { method: 'PUT', body: JSON.stringify(outer) })).status, 422);
  assert.deepEqual(await read(db), { revision: 0, state: null });
  assert.deepEqual(await history(db), []);
});

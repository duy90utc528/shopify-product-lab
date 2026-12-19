import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { snapshot } from './shopify-export.mjs';

const cli = fileURLToPath(new URL('./shopify-export.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8',
  env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot ?? '' } });
const env = { SHOPIFY_SHOP: 'demo.myshopify.com', SHOPIFY_ADMIN_TOKEN: 'X'.repeat(20), SHOPIFY_REF_KEY: 'ab'.repeat(32) };
const now = new Date('2026-12-13T12:10:00Z');
const config = { env, now, sleep: async () => {} };
const money = amount => ({ shopMoney: { amount, currencyCode: 'USD' } });
const lines = (...skus) => ({ nodes: skus.map(sku => ({ sku, quantity: 1 })), pageInfo: { hasNextPage: false } });
const order = (id, patch = {}) => ({
  id: 'gid://shopify/Order/' + id, createdAt: '2026-12-10T01:00:00+07:00', test: false, cancelledAt: null,
  displayFinancialStatus: 'PAID', displayFulfillmentStatus: 'FULFILLED', returnStatus: 'NO_RETURN',
  totalReceivedSet: money('12.30'), totalRefundedSet: money('0.0'), lineItems: lines('TEST_3'),
  ...patch
});
const page = (nodes, endCursor = null, currencyCode = 'USD') => Response.json({ data: {
  shop: { currencyCode }, orders: { pageInfo: { endCursor, hasNextPage: !!endCursor }, nodes }
} });
const once = (...rows) => () => page(rows);

test('CLI demo uses no secrets and produces known sample amounts, not sales claims', () => {
  const p = run('--demo');
  assert.equal(p.status, 0, p.stderr);
  const data = JSON.parse(p.stdout);
  assert.equal(data.schema, 'shopify-ops/v1');
  assert.equal(data.demo, true);
  assert.equal(data.currency, 'USD');
  assert.equal(data.orders[0].sku, 'DEMO-01');
  assert.equal(data.totals.netPayments, 78);
  assert.equal(data.totals.orders, 2);
  assert.equal(data.totals.units, 3);
  assert.equal(run('--help').status, 0);
  assert.equal(run('--demo', '--out', cli + '.json').status, 1);
  const invalid = run('--token', 'SENSITIVE_VALUE');
  assert.equal(invalid.status, 1);
  assert.doesNotMatch(invalid.stderr, /SENSITIVE_VALUE/);
});

test('Opt-in Shopify UTM keeps only a matching single organic visit and drops raw journey data', async () => {
  const visit = { utmParameters: { source:'tiktok', medium:'organic_social', campaign:'us_test_3_o1', content:'a1h1v1' },
    landingPage:'private-landing-marker' };
  const journey = { ready:true, momentsCount:{ count:1,precision:'EXACT' }, firstVisit:visit, lastVisit:visit };
  const data = await snapshot({ ...config, includeOrganicUtm:true, fetcher:async (_url, options)=>{
    const {query}=JSON.parse(options.body);
    assert.match(query,/customerJourneySummary/);
    assert.doesNotMatch(query,/landingPage|referrerUrl|email|phone/);
    return page([
      order(100,{customerJourneySummary:journey}),
      order(101,{customerJourneySummary:{...journey,momentsCount:{count:2,precision:'EXACT'}}}),
      order(102,{customerJourneySummary:{...journey,lastVisit:null}}),
      order(103)
    ]);
  } });
  assert.deepEqual(data.orders.map(row=>row.organicUtm),[
    {channel:'tiktok',clip:'a1h1v1',campaign:'us_test_3_o1'},undefined,undefined,undefined
  ]);
  assert.ok(data.orders.every(row=>row.source==='unknown'));
  assert.doesNotMatch(JSON.stringify(data),/private-landing-marker|customerJourneySummary/);
});

test('Read-only GraphQL, next cursor, UTC day window, money and statuses', async () => {
  const cursors = [];
  const result = await snapshot({ ...config, days: 5, fetcher: async (url, options) => {
    assert.equal(url, 'https://demo.myshopify.com/admin/api/2026-10/graphql.json');
    assert.equal(options.redirect, 'error');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers['X-Shopify-Access-Token'], env.SHOPIFY_ADMIN_TOKEN);
    const { query, variables } = JSON.parse(options.body);
    assert.match(query, /^query Ops/);
    assert.doesNotMatch(query, /\b(mutation|email|phone|customer|shippingAddress|billingAddress|name|note|landingPage)\b/i);
    assert.equal(variables.filter, "created_at:>='2026-12-09T00:00:00.000Z' created_at:<='2026-12-13T12:10:00.000Z'");
    cursors.push(variables.after);
    return variables.after === null ? page([order(100, { lineItems: lines('A', 'A') })], 'p2') :
      page([order(101, { totalReceivedSet: money('0.1000'), totalRefundedSet: money('0.01'),
        displayFinancialStatus: 'PARTIALLY_REFUNDED', returnStatus: 'IN_PROGRESS', cancelledAt: '2026-12-12T12:01:00Z' })]);
  } });
  assert.deepEqual(cursors, [null, 'p2']);
  assert.equal(result.orders[0].date, '2026-12-09');
  assert.equal(result.orders[0].source, 'unknown');
  assert.equal(result.orders[0].qty, 2);
  assert.equal(result.orders[1].refunded, 0.01);
  assert.equal(result.totals.netPayments, 12.39);
  assert.equal(result.totals.cancelled, 1);
  assert.equal(result.totals.units, 3);
  assert.equal(result.totals.returns.IN_PROGRESS, 1);
  assert.equal(result.totals.financial.PAID, 1);
  assert.equal(result.totals.fulfillment.FULFILLED, 2);
});

test('No raw order IDs, optional PII, API credentials or domains in output; keyed references are stable', async () => {
  const fetcher = once(order(11, { customer: { email: 'do-not-export@example.test' }, displayFinancialStatus: null }));
  const data = await snapshot({ ...config, fetcher });
  const again = await snapshot({ ...config, fetcher, env: { ...env, SHOPIFY_ADMIN_TOKEN: 'Z'.repeat(22) } });
  const other = await snapshot({ ...config, fetcher, env: { ...env, SHOPIFY_REF_KEY: 'cd'.repeat(32) } });
  const anotherShop = await snapshot({ ...config, fetcher, env: { ...env, SHOPIFY_SHOP: 'other.myshopify.com' } });
  assert.equal(data.orders[0].financialStatus, 'UNKNOWN');
  assert.match(data.orders[0].ref, /^S-[a-f0-9]{16}$/);
  assert.equal(again.orders[0].ref, data.orders[0].ref);
  assert.notEqual(other.orders[0].ref, data.orders[0].ref);
  assert.match(data.sourceId,/^SH-[a-f0-9]{24}$/);
  assert.equal(again.sourceId,data.sourceId);
  assert.notEqual(other.sourceId,data.sourceId);
  assert.notEqual(anotherShop.sourceId,data.sourceId);
  for (const marker of [...Object.values(env), 'gid://', 'do-not-export']) {
    assert.ok(!JSON.stringify(data).includes(marker));
  }
});

test('Skips test, mixed, unsupported, empty and oversized baskets without assigning revenue', async () => {
  const data = await snapshot({ ...config, fetcher: once(order(1, { test: true }),
    order(2, { lineItems: lines('A', 'B') }), order(3, { lineItems: lines(null) }),
    order(4, { lineItems: lines('someone@example.test') }), order(5, { lineItems: lines() }),
    order(6, { lineItems: { ...lines('J'), pageInfo: { hasNextPage: true } } }),
    order(7, { lineItems: lines('SKU WITH SPACE') })) });
  assert.deepEqual(data.excluded, { test: 1, mixedSku: 1, invalidSku: 4, tooManyLines: 1 });
  assert.equal(data.orders.length, 0);
  assert.equal(data.totals.netPayments, 0);
});

test('Invalid destination, keys and date bounds fail before fetch', async () => {
  let calls = 0;
  const fetcher = () => { calls++; return page([]); };
  for (const domain of ['https://fake.myshopify.com','a.myshopify.com@x.test','foo.myshopify.com.evil.test',
    'x.test','store.myshopify.com:9090','demo.myshopify.com/path','demo.one.myshopify.com']) {
    await assert.rejects(snapshot({ ...config, fetcher, env: { ...env, SHOPIFY_SHOP: domain } }), /SHOPIFY_SHOP/);
  }
  for (const days of [-1, 0, 61, 2.5, '1e1']) await assert.rejects(snapshot({ ...config, fetcher, days }));
  for (const k of ['SHOPIFY_ADMIN_TOKEN','SHOPIFY_REF_KEY']) {
    await assert.rejects(snapshot({ ...config, fetcher, env: { ...env, [k]: '' } }));
  }
  assert.equal(calls, 0);
});

test('Throttle retry is bounded: 429 → THROTTLED → success or fail closed after four total attempts', async () => {
  let count = 0;
  const waits = [];
  const throttled = () => Response.json({ errors: [{ extensions: { code: 'THROTTLED' } }] });
  const result = await snapshot({ ...config, sleep: async n => waits.push(n), fetcher: () => {
    count++;
    if (count === 1) return new Response(null, { status: 429, headers: { 'Retry-After': '3' } });
    return count === 2 ? throttled() : page([order(7)]);
  } });
  assert.equal(result.orders.length, 1);
  assert.deepEqual(waits, [3000, 2000]);
  count = 0;
  await assert.rejects(snapshot({ ...config, fetcher: () => { count++; return throttled(); } }));
  assert.equal(count, 4);
});

test('Malformed, duplicate, out-of-range, stale or partial results abort without leaking body details', async () => {
  for (const fetcher of [
    once(order(1, { totalReceivedSet: money('1.507') })),
    once(order(1, { createdAt: '2025-01-01T00:00:00Z' })),
    once(order(1), order(1)),
    () => page([], 'same-cursor'),
    () => page([], null, 'VND'),
    () => Response.json({ data: {}, errors: [{ message: 'SENSITIVE_VALUE' }] }),
    () => { throw new Error('SENSITIVE_VALUE'); },
    () => Response.json({}, { headers: { 'X-Shopify-API-Version': '2099-01' } }),
    () => new Response('SENSITIVE_VALUE', { status: 403 })
  ]) {
    await assert.rejects(snapshot({ ...config, fetcher }), error => !error.message.includes('SENSITIVE_VALUE'));
  }
});


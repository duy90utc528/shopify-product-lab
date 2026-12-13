// No live requests. Every upstream call passes through a per-test fake fetch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorker } from '../server/worker.mjs';
import { localD1 } from '../scripts/local-d1.mjs';

const base = 'https://private.example', email = 'owner@example.invalid';
const grantUrl = 'https://api.ebay.com/identity/v1/oauth2/token';
const searchUrl = 'https://api.ebay.com/buy/browse/v1/item_summary/search';
const key = 'fixture-app-id-not-real', secret = 'fixture-secret-not-real', token = 'fixture-token-not-real';
const query = { provider: 'ebay_browse', keyword: 'travel mug' };
const response = (body, status = 200) => new Response(JSON.stringify(body), { status });
const grant = () => response({ access_token: token, expires_in: 7200, token_type: 'Application Access Token' });
function item(n, extra = {}) {
  const id = String(140000000000 + n);
  return {
    itemId: 'v1|' + id + '|0', title: 'Travel mug ' + n, conditionId: '1000',
    price: { value: '15.95', currency: 'USD' }, buyingOptions: ['FIXED_PRICE', 'BEST_OFFER'],
    shippingOptions: [{ shippingCostType: 'FIXED', shippingCost: { value: '0.00', currency: 'USD' } }],
    listingMarketplaceId: 'EBAY_US', itemLocation: { country: 'US', postalCode: '00000' },
    itemWebUrl: 'https://www.ebay.com/itm/' + id + '?hash=sensitive-metadata',
    seller: { username: 'private-seller', feedbackScore: 120 }, image: { imageUrl: 'https://private.invalid' },
    ...extra
  };
}

function setup(t, search, auth = grant) {
  const DB = localD1(), worker = createWorker(null, {}), calls = [];
  const env = { DB, RESEARCH_OWNER_EMAIL: email, EBAY_CLIENT_ID: key, EBAY_CLIENT_SECRET: secret };
  t.after(() => DB.close());
  let now = Date.parse('2026-12-13T03:04:05Z');
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, ...options });
    if (url === grantUrl) return auth();
    if (!url.startsWith(searchUrl + '?')) throw Error('Unexpected endpoint');
    return search();
  });
  async function call(body = query, extra = {}) {
    const path = body ? 'query' : 'capabilities';
    const headers = new Headers({ 'oai-authenticated-user-id': 'owner', 'oai-authenticated-user-email': email,
      'content-type': 'application/json', origin: base, 'sec-fetch-site': 'same-origin' });
    for (const [k, v] of Object.entries(extra)) if (v === null) headers.delete(k); else headers.set(k, v);
    const req = new Request(base + '/api/research/' + path, {
      headers, method: body ? 'POST' : 'GET', body: body ? JSON.stringify(body) : undefined
    });
    const res = await worker.fetch(req, env);
    assert.match(res.headers.get('cache-control'), /no-store/);
    const raw = await res.text();
    for (const value of [key, secret, token, email, 'private-seller', 'sensitive-metadata', btoa(key + ':' + secret)])
      assert.equal(raw.includes(value), false, 'must not return credentials, seller fields or tracking parameters');
    return { status: res.status, body: JSON.parse(raw) };
  }
  return { call, DB, env, calls, advance: ms => { now += ms; } };
}

test('eBay permission pin and fixed request shape: no API call on page load, missing credentials or invalid request', async t => {
  const { call, calls, env } = setup(t);
  assert.equal((await call(null)).body.ebay_browse, true);
  assert.equal((await call(null, { 'oai-authenticated-user-email': 'other@example.invalid' })).body.ebay_browse, false);
  assert.equal((await call(query, { 'oai-authenticated-user-id': null })).status, 401);
  assert.equal((await call(query, { origin: null })).status, 403);
  assert.equal((await call(query, { origin: 'https://other.example' })).status, 403);
  assert.equal((await call(query, { 'oai-authenticated-user-email': 'other@example.invalid' })).status, 503);
  for (const bad of [{ url: 'https://untrusted.invalid' }, { seller: 'private-seller' },
    { scope: 'other' }, { platform: 'ebay' }, { keyword: 'test@example.invalid' }]) {
    assert.equal((await call({ ...query, ...bad })).status, 400);
  }
  env.EBAY_CLIENT_ID = 'fake-SBX-key-123456';
  assert.equal((await call(null)).body.ebay_browse, false);
  env.EBAY_CLIENT_ID = key;
  delete env.EBAY_CLIENT_SECRET;
  assert.equal((await call()).body.error, 'provider_not_configured');
  assert.equal(calls.length, 0);
});

test('production application OAuth, locked Browse GET and strictly projected USD listing without tracking', async t => {
  const { call, calls, DB } = setup(t, () => response({ total: 1, itemSummaries: [item(1)] }));
  const r = await call();
  assert.equal(r.status, 200);
  assert.equal(r.body.provider, 'ebay_browse');
  assert.deepEqual(r.body.rows, [{ itemId: 'v1|140000000001|0', title: 'Travel mug 1',
    price: 15.95, currency: 'USD', url: 'https://www.ebay.com/itm/140000000001' }]);
  assert.equal(Date.parse(r.body.expiresAt) - Date.parse(r.body.runAt), 1800000);
  assert.match(r.body.limits.join(' '), /Không phải giá đã bán/);
  assert.equal(calls.length, 2);
  const [auth, browse] = calls;
  assert.equal(auth.method, 'POST');
  assert.equal(auth.url, grantUrl);
  assert.equal(auth.headers['content-type'], 'application/x-www-form-urlencoded');
  assert.equal(auth.headers.authorization, 'Basic ' + btoa(key + ':' + secret));
  assert.deepEqual(Object.fromEntries(new URLSearchParams(auth.body)), {
    grant_type: 'client_credentials', scope: 'https://api.ebay.com/oauth/api_scope'
  });
  const url = new URL(browse.url);
  assert.equal(url.origin + url.pathname, searchUrl);
  assert.deepEqual(Object.fromEntries(url.searchParams), { q: 'travel mug', limit: '30',
    filter: 'conditionIds:{1000},deliveryCountry:US,itemLocationCountry:US' });
  assert.equal(browse.method, 'GET');
  assert.equal(browse.headers.authorization, 'Bearer ' + token);
  assert.equal(browse.headers['x-ebay-c-marketplace-id'], 'EBAY_US');
  assert.equal(auth.signal, browse.signal);
  for (const http of calls) {
    assert.equal(http.redirect, 'error');
    assert.equal(http.credentials, 'omit');
    assert.equal(http.cache, 'no-store');
    assert.equal(http.url.includes(token), false);
  }
  for (const table of ['workspaces', 'workspace_events', 'research_limits'])
    assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM ' + table).bind().first().n, 0);
  const data = DB.prepare('SELECT * FROM ebay_research_limits').bind().first();
  assert.deepEqual(Object.keys(data).sort(), ['attempts', 'bucket', 'last_run_ms', 'utc_day']);
  assert.equal(data.attempts, 1);
});

test('eBay rejects used, non-US, auction, ended, virtual, missing shipment and mismatched item URLs', async t => {
  const bad = [
    { conditionId: '3000' }, { itemLocation: { country: 'GB' } }, { listingMarketplaceId: 'EBAY_CA' },
    { buyingOptions: ['AUCTION', 'FIXED_PRICE'] }, { buyingOptions: ['AUCTION'] },
    { price: { currency: 'CAD', value: '5.95' } }, { price: { currency: 'USD', value: '0' } },
    { shippingOptions: [] }, { shippingOptions: [{ shippingCostType: 'PICKUP' }] },
    { title: 'Pattern PDF instant download' }, { title: 'Contact owner@example.invalid' },
    { itemWebUrl: 'https://www.ebay.com.fake.example/itm/140000000001' },
    { itemWebUrl: 'https://www.ebay.com/itm/140000000000' }, { itemEndDate: '2026-01-01T00:00:00Z' },
    { adultOnly: true }, { soldOut: true }
  ].map((v, i) => item(i + 1, v));
  const variation = item(66, { itemId: 'v1|140000000066|199999999999' });
  const { call } = setup(t, () => response({ itemSummaries: [...bad, variation, variation] }));
  const result = await call();
  assert.equal(result.status, 200);
  assert.deepEqual(result.body.rows.map(r => r.url), ['https://www.ebay.com/itm/140000000066?var=199999999999']);
});

test('eBay caps listings at 12; token reuse, invalidation on secret rotation and expiration are isolate-local', async t => {
  const items = Array.from({ length: 30 }, (_, i) => item(i));
  const { call, calls, advance, env } = setup(t, () => response({ itemSummaries: items }));
  assert.equal((await call()).body.rows.length, 12);
  advance(3000);
  assert.equal((await call()).status, 200);
  assert.equal(calls.filter(c => c.url === grantUrl).length, 1);
  env.EBAY_CLIENT_SECRET = secret + '-rotated';
  advance(3000);
  assert.equal((await call()).status, 200);
  assert.equal(calls.filter(c => c.url === grantUrl).length, 2);
  advance(7200000);
  assert.equal((await call()).status, 200);
  assert.equal(calls.filter(c => c.url === grantUrl).length, 3);
});

test('eBay shares one UTC quota across tabs and counts attempts, not listings or OAuth grants', async t => {
  const { call, calls, advance } = setup(t, () => response({ total: 0 }));
  assert.deepEqual((await Promise.all([call(), call()])).map(r => r.status).sort(), [200, 429]);
  for (let i = 1; i < 20; i++) {
    advance(3000);
    assert.deepEqual((await call()).body.rows, []);
  }
  advance(3000);
  assert.equal((await call()).body.error, 'rate_limited');
  assert.equal(calls.filter(c => c.url.startsWith(searchUrl)).length, 20);
  advance(86400000);
  assert.equal((await call()).status, 200);
});

test('eBay OAuth failures stop before search, and responses never echo raw diagnostics', async t => {
  let mode = 0;
  const { call, calls, advance } = setup(t, null, () => {
    if (!mode++) return response({ error: 'invalid_client', error_description: secret }, 400);
    return response({ access_token: token, token_type: 'User Access Token', expires_in: 7200 });
  });
  assert.equal((await call()).body.error, 'provider_auth_failed');
  advance(3000);
  assert.equal((await call()).body.error, 'provider_auth_failed');
  assert.deepEqual(calls.map(c => c.url), [grantUrl, grantUrl]);
});

test('eBay partial results, authentication, provider quota, credential echoes and timeout do not trigger retries', async t => {
  const outcomes = [
    [() => response({ message: secret }, 401), 'provider_auth_failed'],
    [() => response({ errors: [{ message: secret }] }, 429), 'provider_quota'],
    [() => response({ itemSummaries: [item(1)], warnings: [{ message: 'filter ignored' }] }), 'provider_invalid_response'],
    [() => response({ itemSummaries: [item(1, { title: token })] }), 'provider_invalid_response'],
    [() => { throw new DOMException(secret, 'AbortError'); }, 'provider_timeout']
  ];
  let i = 0;
  const { call, calls, advance } = setup(t, () => outcomes[i++][0]());
  for (const [, error] of outcomes) {
    assert.deepEqual((await call()).body, { error });
    advance(3000);
  }
  assert.equal(calls.filter(c => c.url.startsWith(searchUrl)).length, outcomes.length);
  assert.equal(calls.filter(c => c.url === grantUrl).length, 2);
});

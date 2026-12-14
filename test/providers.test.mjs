// All upstream HTTP calls are stubbed. This file never uses a paid service,
// platform account, real credentials, uploaded files or the network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compileWorker } from '../scripts/build-worker.mjs';
import { localD1 } from '../scripts/local-d1.mjs';

const source = Buffer.from(compileWorker()).toString('base64');
const worker = (await import('data:text/javascript;base64,' + source)).default;
const origin = 'https://shop.example', owner = 'owner@example.invalid';
const keywords = 'travel bottle';
const demo = {
  RESEARCH_OWNER_EMAIL: owner, DATAFORSEO_LOGIN: 'mock-login', DATAFORSEO_PASSWORD: 'mock-pass-only',
  KEYWORDTOOL_API_KEY: 'mock-keywordtool-test-only', YOUTUBE_API_KEY: 'mock-youtube-key-test-only',
  GSC_SITE_URL: 'sc-domain:example.com', GSC_ACCESS_TOKEN: 'mock-oauth-test-only-1234'
};
const flags = enabled => ({ fastmoss_radar: false, ebay_browse: false, google_planner:false,google_trending:true,discussion_history:true, ...Object.fromEntries(['dataforseo', 'dataforseo_ideas', 'keywordtool', 'youtube', 'gsc']
  .map(key => [key, enabled])) });
const answer = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json' }
});
const seed = (provider, extra = {}) => ({ provider, keyword: keywords, ...extra });
const paid = (provider = 'dataforseo', extra = {}) => seed(provider, { acknowledgePaid: true, ...extra });
const kt = (platform = 'google', suggestionKind = 'suggestions') => paid('keywordtool', { platform, suggestionKind });
const dataRow = (extra = {}) => ({
  keyword: keywords, location_code: 2840, language_code: 'en', search_partners: false,
  search_volume: 90, competition: 'HIGH', competition_index: 83, cpc: 1.5,
  monthly_searches: [
    { year: 2026, month: 4, search_volume: 100 },
    { year: 2026, month: 3, search_volume: null },
    { year: 2026, month: 2, search_volume: 0 }
  ], ...extra
});
const dfs = (rows, task = {}, root = {}) => ({
  status_code: 20000, cost: 0.031, tasks_count: 1, tasks_error: 0,
  tasks: [{ status_code: 20000, result_count: rows.length, result: rows, ...task }], ...root
});

function setup(t, upstream, config = {}) {
  const DB = localD1();
  t.after(() => DB.close());
  const env = { ...demo, DB, ...config }, sent = [];
  let now = Date.parse('2026-03-10T06:59:01Z'); // March 9 in LA, just after DST.
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    sent.push({ url: new URL(url), ...init, body: init.body && (/^[{[]/.test(String(init.body))?JSON.parse(init.body):new URLSearchParams(init.body)) });
    if (!upstream) throw Error('Unexpected call');
    return upstream(sent.length);
  });
  async function request(body, options = {}) {
    const path = options.path || (body ? 'query' : 'capabilities');
    const method = options.method || (body ? 'POST' : 'GET');
    const h = new Headers({
      'oai-authenticated-user-id': 'owner-id', 'oai-authenticated-user-email': owner,
      'sec-fetch-site': 'same-origin', 'content-type': 'application/json', origin
    });
    for (const [k, v] of Object.entries(options.headers || {})) {
      if (v == null) h.delete(k); else h.set(k, v);
    }
    const req = new Request(origin + '/api/research/' + path, {
      method, headers: h, body: method === 'POST' ? (options.raw ?? JSON.stringify(body)) : undefined
    });
    const response = await worker.fetch(req, env);
    assert.match(response.headers.get('cache-control'), /no-store/);
    assert.equal(response.headers.has('access-control-allow-origin'), false);
    const content = await response.text();
    for (const key of Object.values(demo)) assert.ok(!content.includes(key), 'leaked config');
    return { status: response.status, body: JSON.parse(content) };
  }
  return { request, sent, DB, advance: delta => { now += delta; } };
}

test('capabilities are boolean flags, not a remote health check or an owner identifier', async t => {
  const { request, sent } = setup(t);
  assert.deepEqual(await request(), { status: 200, body: flags(true) });
  assert.deepEqual((await request(null, { headers: { 'oai-authenticated-user-email': 'other@example.invalid' } })).body, flags(false));
  assert.deepEqual((await request(null, { headers: { 'oai-authenticated-user-email': null } })).body, flags(false));
  assert.equal((await request(null, { headers: { 'oai-authenticated-user-id': null } })).status, 401);
  assert.equal(sent.length, 0);
});

test('preview without owner pin, invalid property and missing secrets fail closed', async t => {
  const { request, sent } = setup(t, null, { RESEARCH_OWNER_EMAIL: undefined });
  assert.deepEqual((await request()).body, flags(false));
  assert.deepEqual(await request(paid()), { status: 503, body: { error: 'provider_not_configured' } });
  assert.equal(sent.length, 0);
});

test('credentials and configuration must meet shape and URL restrictions', async t => {
  const { request, sent } = setup(t, null, {
    GSC_SITE_URL: 'https://example.com/path/?private=1', DATAFORSEO_LOGIN: 'demo:injected',
    YOUTUBE_API_KEY: 'bad', KEYWORDTOOL_API_KEY: undefined
  });
  assert.deepEqual((await request()).body, flags(false));
  for (const q of [paid(), paid('dataforseo_ideas'), seed('youtube'), kt(), seed('gsc')])
    assert.equal((await request(q)).status, 503);
  assert.equal(sent.length, 0);
});

test('bad actor, method, origin, body, mode, location and injected cost bypass are rejected before quota', async t => {
  const { request, sent, DB } = setup(t);
  for (const [option, status] of [
    [{ method: 'OPTIONS' }, 405], [{ method: 'GET' }, 405], [{ method: 'PUT' }, 405],
    [{ path: 'capabilities' }, 405], [{ path: 'query?apikey=forbidden' }, 400],
    [{ headers: { 'oai-authenticated-user-id': null } }, 401],
    [{ headers: { 'oai-authenticated-user-email': 'others@example.invalid' } }, 503],
    [{ headers: { origin: null } }, 403], [{ headers: { origin: 'https://evil.example' } }, 403],
    [{ headers: { 'sec-fetch-site': 'same-site' } }, 403],
    [{ headers: { 'content-type': 'text/plain' } }, 415], [{ raw: '{' }, 400], [{ raw: 'x'.repeat(1025) }, 413]
  ]) assert.equal((await request(paid(), option)).status, status);
  for (const body of [
    {}, seed('constructor'), seed('__proto__'), seed(['gsc']), paid('dataforseo', { url: 'https://attacker.example' }),
    paid('dataforseo', { acknowledgePaid: 1 }), paid('dataforseo', { keyword: 'x'.repeat(81) }),
    paid('dataforseo', { keyword: 'contact@example.invalid' }), paid('dataforseo', { keyword: 'phone 1234567890' }),
    paid('dataforseo', { keyword: 'one two three four five six seven eight nine ten eleven' }),
    seed('gsc', { siteUrl: 'https://foreign.example/' }), seed('youtube', { platform: 'ebay' }),
    kt('constructor'), kt('ebay', 'related'), kt('amazon', 'questions'), kt('tiktok', 'prepositions'),
    kt('youtube', 'related'), kt('google', 'shop'), kt('https://evil.example/')
  ]) assert.equal((await request(body)).status, 400);
  for (const q of [seed('dataforseo'), seed('dataforseo_ideas'), { ...kt(), acknowledgePaid: false }])
    assert.deepEqual(await request(q), { status: 422, body: { error: 'paid_confirmation_required' } });
  assert.equal(sent.length, 0);
  assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM research_limits').bind().first().n, 0);
});

test('DataForSEO sends one US English Google task; preserves zero vs missing by month and provider cost', async t => {
  const { request, sent, DB } = setup(t, () => answer(dfs([dataRow()])));
  const { status, body } = await request(paid());
  assert.equal(status, 200);
  assert.deepEqual(body.rows, [{ keyword: keywords, volume: 90, cpc: 1.5, competition: 'HIGH', competitionIndex: 83,
    monthly: [{ month: '2026-02', volume: 0 }, { month: '2026-03', volume: null }, { month: '2026-04', volume: 100 }] }]);
  assert.equal(body.currency, 'USD');
  assert.equal(body.costUsd, 0.031);
  assert.equal(body.runAt, new Date(Date.now()).toISOString());
  assert.ok(body.limits.length);
  assert.equal(sent.length, 1);
  const http = sent[0];
  assert.equal(http.url.href, 'https://api.dataforseo.com/v3/keywords_data/google_ads/search_volume/live');
  assert.equal(http.headers.authorization, 'Basic ' + btoa(demo.DATAFORSEO_LOGIN + ':' + demo.DATAFORSEO_PASSWORD));
  assert.deepEqual(http.body, [{ keywords: [keywords], location_code: 2840, language_code: 'en', search_partners: false }]);
  assert.equal(http.method, 'POST');
  assert.equal(http.redirect, 'error');
  assert.equal(http.cache, 'no-store');
  assert.equal(http.credentials, 'omit');
  assert.ok(http.signal instanceof AbortSignal);
  for (const table of ['workspaces', 'workspace_events']) assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM ' + table).bind().first().n, 0);
  const counter = DB.prepare('SELECT * FROM research_limits').bind().first();
  assert.deepEqual(Object.keys(counter).sort(), ['attempts', 'bucket', 'last_run_ms', 'utc_day']);
});

test('large DataForSEO discovery response: read bounded prefix and cap 30 well-formed rows in provider order', async t => {
  const rows = Array.from({ length: 2500 }, (_, i) => dataRow({ keyword: 'test "{,}[' + i + ']' }));
  const { request, sent } = setup(t, () => answer(dfs(rows)));
  const result = await request(paid('dataforseo_ideas'));
  assert.equal(result.status, 200);
  assert.equal(result.body.rows.length, 30);
  assert.equal(result.body.rows.at(-1).keyword, rows[29].keyword);
  assert.match(sent[0].url.pathname, /\/keywords_for_keywords\/live$/);
  assert.equal(sent[0].body[0].sort_by, 'relevance');
  assert.equal(sent[0].body[0].include_adult_keywords, false);
  assert.equal(sent.length, 1);
});

test('Keyword Tool: five verified locales, prefix groups, no follow-up volume calls and nullable values', async t => {
  const payload = { results: { '': [{ string: 'bag', volume: null, cmp: 0.83, m2_year: 2025, m2_month: 11, m2: 20,
    m1_year: 2025, m1_month: 12, m1: 0 }], b: [{ string: 'BAG' }, { string: 'bag charm', cpc: 0.55 }] }, total_keywords: 3 };
  const { request, sent, advance } = setup(t, () => answer(payload));
  for (const [platform, kind, language] of [['google', 'related', 'en'], ['ebay', 'prepositions', 'en-US'],
    ['youtube', 'questions', 'en'], ['tiktok', 'shop', 'en'], ['amazon', 'suggestions', 'en_US']]) {
    const { status, body } = await request(kt(platform, kind));
    assert.equal(status, 200);
    assert.equal(body.platform, platform);
    assert.equal(body.suggestionKind, kind);
    assert.equal(body.currency, 'USD');
    assert.equal(body.rows.length, 2);
    assert.equal(body.rows[0].competitionIndex, 83);
    assert.equal(body.rows[0].volume, null);
    assert.deepEqual(body.rows[0].monthly, [{ month: '2025-11', volume: 20 }, { month: '2025-12', volume: 0 }]);
    assert.equal(body.rows[1].competitionIndex, null);
    assert.equal(body.rows[1].cpc, 0.55);
    const req = sent.at(-1);
    assert.equal(req.url.href, 'https://api.keywordtool.io/v2/search/suggestions/' + platform);
    assert.equal(req.method, 'POST');
    assert.deepEqual(req.body, {
      keyword: keywords, type: kind, apikey: demo.KEYWORDTOOL_API_KEY, country: 'US', language, metrics: true,
      metrics_currency: 'USD', complete: false, output: 'json',
      ...(platform === 'google' ? { metrics_location: [2840], metrics_language: ['en'], metrics_network: 'googlesearch' } : {})
    });
    advance(6000);
  }
  assert.equal(sent.length, 5);
});

test('YouTube returns ordered text and canonical links only, without statistics, credentials in URL or channel data persistence', async t => {
  const items = ['ab123456789', 'ZZ123456789'].map((videoId, i) => ({
    id: { videoId }, snippet: { title: 'Clip ' + i, channelTitle: 'Example', publishedAt: '2026-01-01T01:02:03Z' },
    statistics: { viewCount: String(i * 1000) }
  }));
  const { request, sent, DB } = setup(t, () => answer({ items }));
  const { status, body } = await request(seed('youtube'));
  assert.equal(status, 200);
  assert.deepEqual(body.rows.map(r => r.videoId), items.map(r => r.id.videoId));
  assert.equal(body.rows[0].url, 'https://www.youtube.com/watch?v=ab123456789');
  assert.deepEqual(Object.keys(body.rows[0]).sort(), ['channel', 'publishedAt', 'title', 'url', 'videoId']);
  assert.equal(sent[0].method, 'GET');
  assert.equal(sent[0].headers['x-goog-api-key'], demo.YOUTUBE_API_KEY);
  assert.equal(sent[0].url.origin + sent[0].url.pathname, 'https://youtube.googleapis.com/youtube/v3/search');
  assert.deepEqual(Object.fromEntries(sent[0].url.searchParams), {
    q: keywords, type: 'video', part: 'snippet', order: 'relevance', regionCode: 'US', relevanceLanguage: 'en',
    safeSearch: 'strict', maxResults: '8'
  });
  assert.equal(DB.prepare('SELECT COUNT(*) AS n FROM workspaces').bind().first().n, 0);
});

test('Search Console binds one verified property and a 28-day, US web, Pacific calendar window across DST', async t => {
  const sample = { responseAggregationType: 'byProperty', rows: [
    { keys: ['travel bottle sling'], clicks: 2, impressions: 9, ctr: 2 / 9, position: 4.5 },
    { keys: ['private@example.invalid'], clicks: 0, impressions: 1, ctr: 0, position: 2 }
  ] };
  const { request, sent } = setup(t, () => answer(sample));
  const { status, body } = await request(seed('gsc'));
  assert.equal(status, 200);
  assert.deepEqual(body.rows, [{ query: 'travel bottle sling', clicks: 2, impressions: 9, ctr: 2 / 9, position: 4.5 }]);
  assert.equal(body.startDate, '2026-02-07');
  assert.equal(body.endDate, '2026-03-06');
  const http = sent[0];
  assert.equal(http.headers.authorization, 'Bearer ' + demo.GSC_ACCESS_TOKEN);
  assert.equal(http.url.href, 'https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Aexample.com/searchAnalytics/query');
  assert.deepEqual(http.body, {
    startDate: body.startDate, endDate: body.endDate, dimensions: ['query'], type: 'web', dataState: 'final',
    aggregationType: 'byProperty', rowLimit: 30, dimensionFilterGroups: [{ groupType: 'and', filters: [
      { dimension: 'country', operator: 'equals', expression: 'USA' },
      { dimension: 'query', operator: 'contains', expression: keywords }
    ] }]
  });
});

test('same-day hard cap and cooldown are shared across both paid Google Ads endpoints; UTC rollover reopens', async t => {
  const { request, sent, advance } = setup(t, () => answer(dfs([])));
  const racing = await Promise.all([request(paid()), request(paid('dataforseo_ideas'))]);
  assert.deepEqual(racing.map(r => r.status).sort(), [200, 429]);
  for (let i = 1; i < 10; i++) { advance(6000); assert.equal((await request(paid())).status, 200); }
  advance(6000);
  assert.equal((await request(paid())).body.error, 'rate_limited');
  assert.equal(sent.length, 10);
  advance(86400000);
  assert.equal((await request(paid())).status, 200);
  assert.equal(sent.length, 11);
});

test('provider failures, timeouts, echoes and partial reports never leak secrets, retry or report fake zeroes', async t => {
  const cases = [
    [paid(), () => answer(dfs([], { status_code: 40202 })), 'provider_quota'],
    [paid(), () => answer(dfs([dataRow({ language_code: 'fr' })])), 'provider_invalid_response'],
    [paid(), () => answer(dfs([dataRow({ competition_index: 101 })])), 'provider_invalid_response'],
    [paid(), () => answer(dfs([dataRow({ keyword: demo.DATAFORSEO_PASSWORD })])), 'provider_invalid_response'],
    [paid(), () => answer({ status_code: 40100, status_message: demo.DATAFORSEO_PASSWORD }), 'provider_auth_failed'],
    [kt(), () => answer({ notice: { code: 10 }, results: {} }), 'provider_unavailable'],
    [kt(), () => answer({ error: { code: 5, message: demo.KEYWORDTOOL_API_KEY } }, 404), 'provider_auth_failed'],
    [kt(), () => answer({ results: { '': [{ string: 'test', cmp: 2 }] } }), 'provider_invalid_response'],
    [seed('gsc'), () => new Response('private', { status: 401 }), 'provider_auth_failed'],
    [seed('gsc'), () => answer({ rows: [{ keys: ['query'], clicks: 0, impressions: 3, ctr: 2 }] }), 'provider_invalid_response'],
    [seed('youtube'), () => answer({ items: [{ id: { videoId: 'bad' } }] }), 'provider_invalid_response'],
    [seed('youtube'), () => answer({ error: { errors: [{ reason: 'quotaExceeded' }] } }, 403), 'provider_quota'],
    [seed('youtube'), () => new Response('x'.repeat(600000)), 'provider_invalid_response'],
    [seed('youtube'), () => { throw new DOMException('private', 'AbortError'); }, 'provider_timeout'],
    [seed('youtube'), () => { throw Error(demo.YOUTUBE_API_KEY); }, 'provider_unavailable']
  ];
  const { request, sent, advance } = setup(t, n => cases[n - 1][1]());
  for (const [q, , expected] of cases) {
    const result = await request(q);
    assert.deepEqual(result.body, { error: expected });
    advance(6000);
  }
  assert.equal(sent.length, cases.length);
});

const plannerConfig={
 GOOGLE_ADS_CUSTOMER_ID:'4200001111',GOOGLE_ADS_LOGIN_CUSTOMER_ID:'4200002222',
 GOOGLE_ADS_CLIENT_ID:'demo-oauth-client-123.apps.googleusercontent.com',
 GOOGLE_ADS_CLIENT_SECRET:'fake-oauth-client-secret-only',GOOGLE_ADS_REFRESH_TOKEN:'fake-refresh-token-only-12345'
};
test('native Planner without a legacy developer token reads only historical Google Search in the US; handles variants, explicit zero and missing months',async t=>{
 const oauth='test-bearer-token-do-not-export';
 const {request,sent}=setup(t,n=>n===1?answer({token_type:'Bearer',access_token:oauth}):answer({
  results:[{text:'travel water bottle',closeVariants:[keywords],keywordMetrics:{avgMonthlySearches:'40',
   monthlySearchVolumes:[{year:'2026',month:'FEBRUARY',monthlySearches:'0'},{year:'2026',month:'JANUARY'}]}}]
 }),plannerConfig);
 const capabilities=await request();assert.equal(capabilities.body.google_planner,true);
 assert.equal((await request(seed('google_planner'),{headers:{'oai-authenticated-user-email':'other@example.invalid'}})).status,503);
 assert.equal(sent.length,0);
 const r=await request(seed('google_planner'));
 assert.equal(r.status,200);
 assert.deepEqual(r.body,{kind:'google_ads_historical',market:'US',network:'GOOGLE_SEARCH',language:'en',keyword:keywords,
   runAt:'2026-03-10T06:59:01.000Z',status:'reported',match:'close_variant',averageMonthly:40,
   months:[{month:'2026-01',searches:null},{month:'2026-02',searches:0}]});
 for(const secret of [oauth,...Object.values(plannerConfig)])assert.ok(!JSON.stringify(r.body).includes(secret));
 assert.equal(sent[0].url.href,'https://oauth2.googleapis.com/token');
 assert.equal(sent[0].body.get('grant_type'),'refresh_token');
 assert.equal(sent[1].url.href,'https://googleads.googleapis.com/v26/customers/4200001111:generateKeywordHistoricalMetrics');
 assert.deepEqual(sent[1].body,{keywords:[keywords],geoTargetConstants:['geoTargetConstants/2840'],language:'languageConstants/1000',keywordPlanNetwork:'GOOGLE_SEARCH'});
 assert.ok(!Object.hasOwn(sent[1].headers,'developer-token'));
 assert.equal(sent[1].headers.authorization,'Bearer '+oauth);
 assert.equal(sent[1].headers['login-customer-id'],plannerConfig.GOOGLE_ADS_LOGIN_CUSTOMER_ID);
 assert.equal(sent[1].redirect,'error');
 assert.equal((await request(seed('google_planner'))).status,429);
});
test('native Planner without credentials cannot make an upstream request',async t=>{
 const no=setup(t);assert.equal((await no.request(seed('google_planner'))).status,503);assert.equal(no.sent.length,0);
});
test('native Planner does not retry, echo OAuth provider errors, or perform campaign calls',async t=>{
 const {request,sent}=setup(t,()=>answer({error_description:'secret-echo-from-Google'},400),plannerConfig);
 assert.deepEqual(await request(seed('google_planner')),{status:502,body:{error:'provider_auth_failed'}});
 assert.equal(sent.length,1);
});
test('US Trending Now RSS uses one public endpoint and reports absence without implying zero or extending to historical Trends',async t=>{
 const rss='<rss version="2.0"><channel><title>Trending Now</title>'+
  '<item><title>Travel bottle</title><pubDate>Tue, 10 Mar 2026 06:50:00 GMT</pubDate></item>'+
  '<item><title>Some unrelated topic</title><pubDate>Tue, 10 Mar 2026 05:50:00 GMT</pubDate></item></channel></rss>';
 const {request,sent,advance}=setup(t,()=>new Response(rss,{headers:{'content-type':'application/rss+xml; charset=UTF-8'}}));
 const r=await request(seed('google_trending'));
 assert.equal(r.status,200);assert.equal(r.body.status,'exact_title_match');assert.equal(r.body.topicsChecked,2);
 assert.equal(sent[0].url.href,'https://trends.google.com/trending/rss?geo=US');
 assert.equal(sent[0].credentials,'omit');
 advance(11000);
 const none=(await request({provider:'google_trending',keyword:'small closet shelf'})).body;
 assert.equal(none.status,'not_in_snapshot');
 assert.equal(sent.length,1);assert.equal(Object.hasOwn(none,'volume'),false);
});
test('malformed/unsafe top-trends feed fails explicitly',async t=>{
 const rss='<!DOCTYPE rss [<!ENTITY unsafe SYSTEM "https://forbidden.invalid">]><rss><channel></channel></rss>';
 const {request,sent,advance}=setup(t,()=>new Response(rss,{headers:{'content-type':'text/xml'}}));
 advance(16*60000); // expire the valid snapshot held by this test isolate
 assert.deepEqual(await request(seed('google_trending')),{status:502,body:{error:'provider_invalid_response'}});
 assert.equal(sent.length,1);
});

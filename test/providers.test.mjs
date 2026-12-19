// All upstream HTTP calls are stubbed. This file never uses a paid service,
// platform account, real credentials, uploaded files or the network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compileWorker } from '../scripts/build-worker.mjs';
import { localD1 } from '../scripts/local-d1.mjs';
import { plannerWebCookie, plannerWebFixture, plannerWebToken } from '../test-support/planner-web.mjs';

const source = Buffer.from(compileWorker()).toString('base64');
const worker = (await import('data:text/javascript;base64,' + source)).default;
const origin = 'https://shop.example', owner = 'owner@example.invalid';
const keywords = 'travel bottle';
const demo = {
  RESEARCH_OWNER_EMAIL: owner, DATAFORSEO_LOGIN: 'mock-login', DATAFORSEO_PASSWORD: 'mock-pass-only',
  KEYWORDTOOL_API_KEY: 'mock-keywordtool-test-only', YOUTUBE_API_KEY: 'mock-youtube-key-test-only',
  GSC_SITE_URL: 'sc-domain:example.com', GSC_ACCESS_TOKEN: 'mock-oauth-test-only-1234'
};
const flags = enabled => ({ fastmoss_radar: false, ebay_browse: false, google_planner:false,google_planner_web:false,google_trending:true,discussion_history:true, ...Object.fromEntries(['dataforseo', 'dataforseo_ideas', 'keywordtool', 'youtube', 'gsc']
  .map(key => [key, enabled])) });
const answer = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json' }
});
function plannerWebAnswer(rows, status = 0, months = [2], chartMonths = [], chartStatus = status) {
  const rpc = code => ({ '1': { '3': { '1': code } } });
  const axis = values => ({ '2': values.map(m => ({ '2': { '1': 2026, '2': m } })) });
  const table = { ...rpc(status), '2': { '1': rows }, ...(months ? { '3': axis(months) } : {}) };
  const chart = { ...rpc(chartStatus), '2': chartMonths.length ? axis(chartMonths) : {} };
  return new Response(")]}'\n" + JSON.stringify({ '2': [table, chart].map(x => JSON.stringify(x)) }));
}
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
    return { status: response.status, body: JSON.parse(content),
      ...(options.retryHeader?{ retryAfter: response.headers.get('retry-after') }: {}),
      ...(options.plannerWait?{ plannerWait:['limit','after','at'].map(key=>response.headers.get('x-onelab-planner-retry-'+key)) }: {}) };
  }
  return { request, sent, DB, advance: delta => { now += delta; } };
}

test('web Planner reads one fixed HTTPS batch, replaces both seeds, and returns exact and related rows', async t => {
  const session = plannerWebFixture();
  const { request, sent } = setup(t, () => plannerWebAnswer([
    { '1': keywords, '1000': '50000', '1001': 3 },
    { '1': 'travel water bottle', '1000': '0', '1001': 1 },
    { '1': 'foldable travel bottle' },
    { '1': plannerWebToken, '1000': '70' },
    { '1': keywords.toUpperCase(), '1000': '80' }
  ]), { GOOGLE_PLANNER_WEB_SESSION: session });
  assert.equal((await request()).body.google_planner_web, true);
  const byOtherOwner = await request(seed('google_planner_web'), { headers: { 'oai-authenticated-user-email': 'other@example.invalid' } });
  assert.equal(byOtherOwner.status, 503);
  const { status, body } = await request(seed('google_planner_web'));
  assert.equal(status, 200);
  assert.deepEqual(body, { kind: 'google_ads_web_ideas', market: 'US', language: 'en', network: 'GOOGLE_SEARCH',
    keyword: keywords, period: ['2026-02', '2026-02'], exactInPage: true,
    rows: [{ keyword: keywords, monthlyVolume: 50000, competitionCode: 3 },
      { keyword: 'travel water bottle', monthlyVolume: 0, competitionCode: 1 },
      { keyword: 'foldable travel bottle', monthlyVolume: null, competitionCode: null }] });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url.origin + sent[0].url.pathname, 'https://ads.google.com/ga/_/AwKeywordPlanner/_/rpc/BatchService/Batch');
  assert.equal(sent[0].method, 'POST');
  assert.equal(sent[0].redirect, 'manual');
  assert.equal(sent[0].headers.cookie, plannerWebCookie);
  assert.equal(sent[0].headers['x-framework-xsrf-token'], plannerWebToken);
  for (const part of JSON.parse(sent[0].body.get('__ar'))['2'].map(x => JSON.parse(x))) {
    const query = part['2'];
    assert.deepEqual(query['2'].find(x => x['1'] === 'keyword_seed')['4'], [{ '6': keywords }]);
    assert.deepEqual(query['4'], { '1': { '1': 2025, '2': 3, '3': 1 }, '2': { '1': 2026, '2': 2, '3': 28 } });
  }
  assert.equal((await request(seed('google_planner_web'))).status, 429);
});

test('web Planner does not send a wrong scope or accept a failed inner RPC', async t => {
  let response;
  const { request, sent, advance } = setup(t, () => response, { GOOGLE_PLANNER_WEB_SESSION: plannerWebFixture() });
  response = plannerWebAnswer([], 7);
  assert.deepEqual(await request(seed('google_planner_web')), { status: 502, body: { error: 'provider_invalid_response' } });
  advance(11000);
  response = new Response('expired session', { status: 403 });
  assert.deepEqual(await request(seed('google_planner_web')), { status: 502, body: { error: 'provider_auth_failed' } });
  assert.equal(sent.length, 2);
  const other = setup(t, null, { GOOGLE_PLANNER_WEB_SESSION: plannerWebFixture('2704') });
  assert.equal((await other.request(seed('google_planner_web'))).status, 503);
  assert.equal(other.sent.length, 0);
});

test('local Planner skips rejected sessions before reserving another lookup', async t => {
  const health = { status: 'unverified' };
  const { request, sent, advance, DB } = setup(t, call => {
    if (call === 1) return plannerWebAnswer([]);
    return plannerWebAnswer([], 16);
  }, { GOOGLE_PLANNER_WEB_SESSION: plannerWebFixture(), ONELAB_LOCAL_PLANNER_HEALTH: health });
  assert.equal((await request(seed('google_planner_web'))).status, 200);
  assert.equal(health.status, 'accepted');
  advance(11000);
  assert.deepEqual(await request(seed('google_planner_web')), { status: 502, body: { error: 'provider_auth_failed' } });
  assert.equal(health.status, 'rejected');
  advance(11000);
  assert.equal((await request(seed('google_planner_web'))).body.error, 'provider_auth_failed');
  assert.equal((await request(seed('google_planner_web'), { headers: { 'oai-authenticated-user-email': 'other@example.invalid' } })).status, 503);
  assert.equal(sent.length, 2);
  const limit = await DB.prepare('SELECT attempts FROM google_planner_web_limits').bind().first();
  assert.equal(limit.attempts, 2);
});

test('web Planner reports a Google login redirect without following it or returning its location',async t=>{
  const {request,sent,advance}=setup(t,call=>new Response(null,{status:302,headers:{
    location:call===1?'https://accounts.google.com/ServiceLogin?continue=fixture-sensitive-location':
      'https://accounts.google.com.example.invalid/ServiceLogin'
  }}),{GOOGLE_PLANNER_WEB_SESSION:plannerWebFixture()});
  assert.deepEqual(await request(seed('google_planner_web')),{status:502,body:{error:'provider_auth_failed'}});
  advance(11000);
  assert.deepEqual(await request(seed('google_planner_web')),{status:502,body:{error:'provider_unavailable'}});
  assert.equal(sent.length,2);
  assert.ok(sent.every(item=>item.redirect==='manual'&&item.url.hostname==='ads.google.com'));
});

test('web Planner reads monthly series only on an aligned axis and distinguishes missing values from zero', async t => {
  let axis=[1,2];
  const {request,advance,sent}=setup(t,()=>plannerWebAnswer([
    {'1':keywords,'1000':'30','1021':['0','missing']},
    {'1':'travel water bottle','1000':'10','1021':['10']},
    {'1':'foldable travel bottle','1000':'10','1021':['missing',null]}
  ],0,[1,2],axis),{GOOGLE_PLANNER_WEB_SESSION:plannerWebFixture()});
  const first=await request(seed('google_planner_web'));
  assert.equal(first.status,200);
  assert.deepEqual(first.body.rows[0].monthly,[{month:'2026-01',volume:0},{month:'2026-02',volume:null}]);
  assert.ok(first.body.rows.slice(1).every(row=>!Object.hasOwn(row,'monthly')));
  axis=[1,3];advance(11000);
  const mismatch=await request(seed('google_planner_web'));
  assert.equal(mismatch.status,200);
  assert.ok(mismatch.body.rows.every(row=>!Object.hasOwn(row,'monthly')));
  assert.equal(mismatch.body.rows[0].monthlyVolume,30);
  assert.equal(sent.length,2);
});

test('Planner keeps a successful table after transient chart errors and reports the table errors separately', async t => {
  const reading = [{ '1': keywords, '1000': 0, '1021': [0, null] }];
  const health = { status: 'unverified' };
  let response;
  const { request, sent, advance } = setup(t, () => response, {
    GOOGLE_PLANNER_WEB_SESSION: plannerWebFixture(), ONELAB_LOCAL_PLANNER_HEALTH: health,
  });
  response = plannerWebAnswer(reading, 0, [1,2], [1,3], 14);
  const usable = await request(seed('google_planner_web'));
  assert.equal(usable.status, 200);
  assert.deepEqual(usable.body.rows[0].monthly, [{ month:'2026-01', volume:0 }, { month:'2026-02', volume:null }]);
  assert.equal(health.status, 'accepted');

  advance(11000);
  response = plannerWebAnswer(reading, 0, null, [1,2], 8);
  const volumeOnly = await request(seed('google_planner_web'));
  assert.equal(volumeOnly.status, 200);
  assert.equal(volumeOnly.body.period, null);
  assert.equal(volumeOnly.body.rows[0].monthlyVolume, 0);
  assert.equal(Object.hasOwn(volumeOnly.body.rows[0], 'monthly'), false);

  for (const [rpc, status, error] of [
    [8, 429, 'provider_quota'], [4, 504, 'provider_timeout'], [14, 502, 'provider_unavailable'],
  ]) {
    advance(11000);
    response = plannerWebAnswer(reading, rpc, [1,2], [1,2], 0);
    assert.deepEqual(await request(seed('google_planner_web')), { status, body:{ error } });
    assert.equal(health.status, 'accepted');
  }

  advance(11000);
  response = new Response('gateway timed out', { status:504 });
  assert.deepEqual(await request(seed('google_planner_web')), { status:504, body:{ error:'provider_timeout' } });
  assert.equal(health.status, 'accepted');

  advance(11000);
  response = plannerWebAnswer(reading, 0, [1,2], [1,2], 16);
  assert.deepEqual(await request(seed('google_planner_web')), { status:502, body:{ error:'provider_auth_failed' } });
  assert.equal(health.status, 'rejected');
  assert.equal(sent.length, 7);
});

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

test('YouTube product research scopes the search and links only public counts for returned videos', async t => {
  const ids = ['ab123456789', 'ZZ123456789'];
  const items = ids.map(videoId => ({ id: { videoId }, snippet: {
    title: 'Example demo', channelTitle: 'Example channel', publishedAt: '2026-01-01T01:02:03Z'
  } }));
  const { request, sent, advance } = setup(t, call => {
    if (call % 2 === 1) return answer({ items });
    if (call === 4) return answer({ error: { code: 403 } }, 403);
    return answer({ items: [
      { id: ids[0], statistics: { viewCount: '124', commentCount: '0', likeCount: '15' } },
      { id: 'XX123456789', statistics: { viewCount: '200' } }
    ] });
  });
  const query = seed('youtube', { videoResearch: true });
  const { status, body } = await request(query);
  assert.equal(status, 200);
  assert.equal(body.videoResearch, true);
  assert.deepEqual(body.rows.map(({ videoId, views, comments }) => [videoId, views, comments]), [
    [ids[0], 124, 0], [ids[1], null, null]
  ]);
  assert.ok(!Object.hasOwn(body.rows[0], 'likeCount'));
  assert.equal(sent[0].url.searchParams.get('videoDuration'), 'short');
  assert.equal(sent[0].url.searchParams.get('publishedAfter'),
    new Date(Date.parse('2026-03-10T06:59:01Z') - 180 * 86400000).toISOString());
  assert.equal(sent[1].url.pathname, '/youtube/v3/videos');
  assert.equal(sent[1].url.searchParams.get('id'), ids.join(','));
  assert.equal(sent[1].headers['x-goog-api-key'], demo.YOUTUBE_API_KEY);
  advance(3500);
  const partial = await request(query);
  assert.equal(partial.status, 200);
  assert.ok(partial.body.rows.every(row => row.views === null && row.comments === null));
});

test('local discovery measures earlier YouTube videos even when search results change', async t => {
  const prior = 'ab123456789';
  const {request, sent} = setup(t, call => call === 1 ? answer({items: []}) :
    answer({items:[{id:prior,statistics:{viewCount:'1320',commentCount:'4'}}]}),
    {ONELAB_RADAR_VIDEO_IDS:[prior,prior,'invalid']});
  const query = seed('youtube', {videoResearch:true, discoverRecent:true});
  const {status,body} = await request(query);
  assert.equal(status, 200);
  assert.deepEqual(body.rows, []);
  assert.deepEqual(body.rechecked, [{id:prior,views:1320,comments:4}]);
  assert.equal(sent[0].url.searchParams.get('maxResults'), '24');
  assert.equal(sent[1].url.searchParams.get('id'), prior);
  assert.equal((await request({...query,previous:[prior]})).status, 400);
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

test('web Planner persists valid Google Retry-After across tabs and ignores invalid dates',async t=>{
  const {request,sent,advance,DB}=setup(t,index=>{
    if(index>=4)return plannerWebAnswer([]);
    const hint=index===1?'45':index===2?new Date(Date.now()+60000).toUTCString():'unusable';
    return new Response(null,{status:index===2?503:429,headers:{'Retry-After':hint}});
  },{GOOGLE_PLANNER_WEB_SESSION:plannerWebFixture()});
  const lookup=seed('google_planner_web');
  const first=await request(lookup,{retryHeader:true,plannerWait:true});
  assert.deepEqual(first,{status:429,body:{error:'provider_quota'},retryAfter:'45',plannerWait:['upstream','45','2026-03-10T06:59:46.000Z']});
  advance(11000);
  assert.deepEqual((await request(undefined,{plannerWait:true})).plannerWait,['upstream','34','2026-03-10T06:59:46.000Z']);
  assert.equal((await request(lookup)).body.limit,'upstream');
  assert.equal(sent.length,1);
  assert.equal(DB.prepare('SELECT attempts FROM google_planner_web_limits').bind().first().attempts,1);
  advance(34000);
  const second=await request(lookup,{retryHeader:true,plannerWait:true});
  assert.deepEqual(second,{status:502,body:{error:'provider_unavailable'},retryAfter:'60',plannerWait:['upstream','60','2026-03-10T07:00:46.000Z']});
  advance(60000);
  const invalid=await request(lookup,{retryHeader:true,plannerWait:true});
  assert.equal(invalid.retryAfter,null);
  assert.equal(invalid.plannerWait[0],'cooldown');
  advance(10000);
  assert.equal((await request(lookup)).status,200);
  assert.equal(sent.length,4);
});

test('web Planner reports both daily limits and cooldown across UTC midnight without sending an extra request',async t=>{
  const {request,sent,advance}=setup(t,()=>plannerWebAnswer([]),{GOOGLE_PLANNER_WEB_SESSION:plannerWebFixture()});
  const lookup=seed('google_planner_web');
  advance(Date.parse('2026-03-10T23:56:49Z')-Date.parse('2026-03-10T06:59:01Z'));
  for(let i=0;i<20;i++){
    if(i)advance(10000);
    const accepted=await request(lookup,{plannerWait:true});
    assert.equal(accepted.status,200);
    assert.deepEqual(accepted.plannerWait.slice(0,2),[i===19?'daily':'cooldown','10']);
  }
  assert.deepEqual((await request(undefined,{plannerWait:true})).plannerWait,['daily','10','2026-03-11T00:00:09.000Z']);
  assert.deepEqual((await request(undefined,{plannerWait:true,headers:{'oai-authenticated-user-email':'other@example.invalid'}})).plannerWait,[null,null,null]);
  const daily=await request(lookup,{retryHeader:true});
  assert.deepEqual(daily,{status:429,retryAfter:'10',body:{error:'rate_limited',limit:'daily',retryAfterSeconds:10,
    retryAt:'2026-03-11T00:00:09.000Z'}});
  advance(1000);
  const cooldown=await request(lookup,{retryHeader:true});
  assert.deepEqual(cooldown,{status:429,retryAfter:'9',body:{error:'rate_limited',limit:'cooldown',retryAfterSeconds:9,
    retryAt:'2026-03-11T00:00:09.000Z'}});
  assert.equal(sent.length,20);
  advance(9000);
  assert.deepEqual((await request(undefined,{plannerWait:true})).plannerWait,[null,null,null]);
  assert.equal((await request(lookup)).status,200);
  assert.equal(sent.length,21);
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

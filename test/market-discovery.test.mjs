import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { discoverMarket, acceleration } from '../scripts/market-discovery.mjs';
import { localD1 } from '../scripts/local-d1.mjs';
import { createAutopilot } from '../scripts/autopilot.mjs';
import { createMcpDispatcher } from '../scripts/onelab-mcp.mjs';
const topic = 'Indoor activities for dogs';
const signals = JSON.parse(readFileSync(new URL('../examples/dog-enrichment.json', import.meta.url)));
const today = '2026-12-22';
const options = { today, sleep: async () => {} };

test('historical example finds a problem before a solution, with existing marketplace counterevidence', async () => {
  const report = await discoverMarket({ topic, signals }, options);
  assert.equal(report.requests, 0);
  assert.equal(report.unique, 3);
  assert.equal(report.problems.length, 1);
  const [g] = report.problems;
  assert.equal(g.id, 'movement');
  assert.equal(g.recentVerified, 0);
  assert.deepEqual(g.periods, [0, 0, 0]);
  assert.equal(g.competitors[0].source, 'walmart');
  assert.equal(g.solution, null);
  assert.deepEqual(report.trends, []);
});
test('canonical URL, copied content, dates, sensitive text and unapproved hosts cannot inflate the sample', async () => {
  const batch = [signals[0], { ...signals[0], url: signals[0].url + '/title/?utm_source=post' },
    { ...signals[0], url: 'https://facebook.com/groups/example/posts/11' },
    { ...signals[1], url: 'https://notreddit.com/comments/abc' },
    { ...signals[1], date: '2027-01-01' }, { ...signals[1], text: 'Contact buyer@example.com' }];
  const r = await discoverMarket({ topic, signals: batch }, options);
  assert.equal(r.discarded, 3);
  assert.equal(r.duplicates, 2);
  assert.equal(r.unique, 1);
  assert.deepEqual(r.problems, []);
});
test('complaints, requests, launch dates, supplier coverage and US dates use separate evidence', async () => {
  const reports = [
    { url: 'https://reddit.com/comments/ex1', text: 'My cat keeps sliding the tray on the floor', usVerified: true, date: '2026-12-15' },
    { url: 'https://www.facebook.com/groups/test/posts/101', text: 'How can I stop the tray from sliding?', usVerified: true, date: '2026-11-12' },
    { url: 'https://amazon.com/review/fixture', kind: 'review', text: 'Tray slides around', date: '2026-12-20' },
    { url: 'https://kickstarter.com/projects/demo/widget', title: 'Suction base tray', date: '2026-11-19' },
    { url: 'https://item.taobao.com/item.htm?id=1234&utm=abc', title: '吸盘' },
    { url: 'https://detail.1688.com/offer/1234.html', text: 'non-slip pet tray' },
    { url: 'https://cjdropshipping.com/item/no-slip', title: 'weighted cat tray' }
  ];
  const { problems: [g] } = await discoverMarket({ topic: 'Indoor cats', signals: reports }, options);
  assert.equal(g.sourceCount, 3);
  assert.deepEqual(g.periods, [0, 1, 1]);
  assert.equal(g.launches[0].recentLaunch, true);
  assert.equal(g.suppliers.length, 3);
  assert.equal(g.competitors.length, 0);
  assert.equal(g.suppliers[0].url, 'https://item.taobao.com/item.htm?id=1234');
});
function weekly(blocks, country = 'US') {
  const lines = ['Week,indoor puzzle: (' + country + ')'];
  for (let i = 0; i < blocks.length * 4; i++) {
    lines.push(new Date(Date.parse(today) - (blocks.length * 4 - i) * 604800000).toISOString().slice(0, 10) + ',' + blocks[Math.floor(i / 4)]);
  }
  return lines.join('\n');
}
test('acceleration distinguishes increasing growth, slowing growth, weak baselines and missing periods', () => {
  const check = (b, geo) => acceleration(weekly(b, geo), today)[0];
  assert.equal(check([20, 25, 50]).lowerAccelerationPp, 75);
  assert.equal(check([20, 25, 50]).accelerating, true);
  assert.equal(check([20, 40, 50]).accelerating, false);
  assert.equal(check([20, 40]).accelerating, null);
  assert.equal(check([1, 25, 50]).accelerating, null);
  assert.equal(check([20, 25, 50], 'UK').accelerating, null);
});
test('opt-in search queries discussions before products, stops on quota and never verifies an index snippet', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    assert.equal(url.origin, 'https://api.search.brave.com');
    assert.equal(init.redirect, 'error');
    assert.equal(init.headers['X-Subscription-Token'], 'fake');
    const site = url.searchParams.get('q').split(' ')[0].slice(5);
    calls.push(site);
    if (site === '1688.com') return new Response('', {status: 429});
    return Response.json({ web: { results: signals.map(x => ({ url: x.url, description: x.text })) } });
  };
  await assert.rejects(discoverMarket({ topic, search: true }, options), /search_key_missing/);
  const report = await discoverMarket({ topic, search: true }, { ...options, token: 'fake', fetchImpl });
  assert.deepEqual(calls, ['reddit.com', 'facebook.com', 'tiktok.com', 'kickstarter.com', '1688.com']);
  assert.equal(report.requests, calls.length);
  assert.equal(report.sources.ali1688.status, 'http_429');
  assert.equal(report.sources.amazon.status, 'skipped');
  assert.equal(report.problems[0].recentVerified, 0);
  assert.ok(report.problems[0].evidence.every(x => x.indexOnly && !x.date));
  assert.ok(!JSON.stringify(report).includes('fake'));
});
test('zero repeated problems means no secondary product search and no fictitious winners', async () => {
  const report = await discoverMarket({ topic, search: true }, { ...options, token: 'fake',
    fetchImpl: async () => Response.json({ web: { results: [] } }) });
  assert.equal(report.requests, 3);
  assert.equal(report.problems.length, 0);
  assert.equal(report.sources.walmart.status, 'not_scanned');
});
test('Muse can persist a study without a SKU and nominate only a pending card with preserved provenance', async t => {
  const db = localD1(':memory:');
  t.after(() => db.close());
  const ap = createAutopilot({ db, worker: {}, env: {}, now: () => Date.parse(today) });
  const dispatch = createMcpDispatcher(ap);
  const call = async (name, args) => {
    const msg = await dispatch({ jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name, arguments: args } });
    assert.equal(msg.result.isError, false, msg.result.content[0].text);
    return JSON.parse(msg.result.content[0].text);
  };
  const study = await call('discover_market_problems', { topic, signals });
  assert.deepEqual(study.candidates, []);
  const key = { runId: study.run.runId, problemId: 'movement', keyword: 'snuffle mat' };
  const next = await call('propose_market_solution', key);
  assert.equal(next.candidates[0].marketGap.status, 'pending');
  assert.equal(next.candidates[0].signals.review.complaints.length, 0);
  assert.equal(next.muse[0].action, 'research');
  assert.equal(next.muse[0].organic, null);
  assert.throws(() => ap.proposeSolution(key), /duplicate_solution/);
  const ref = { runId: key.runId, candidateKey: key.keyword };
  ap.reviewGap({ ...ref, review: { edge: 'none' }, revision: 0 });
  const latest = ap.getLatest({ runId: key.runId });
  assert.equal(latest.run.sources.discovery.problems[0].evidenceCount, 2);
  assert.equal(latest.candidates[0].problemId, 'movement');
  assert.equal(latest.muse[0].action, 'stop');
  assert.equal(ap.generateBrief(ref).error, 'market_gap_reject');
});

test('a dated launch and a growing sample generate an investigation only, with no automatic SKU', async () => {
  const reviews = [74, 49, 34, 20, 11, 1].map((age, i) => ({
    url: 'https://reddit.com/comments/problem' + i, text: 'My pet keeps flipping the mat, incident ' + i,
    date: new Date(Date.parse(today) - age * 86400000).toISOString().slice(0, 10), usVerified: true
  }));
  const launch = { url: 'https://kickstarter.com/projects/demo/tray', title: 'Suction grip dog mat', date: today };
  const study = async item => (await discoverMarket({ topic, signals: reviews.concat(item) }, options)).problems[0];
  const p = await study(launch);
  assert.deepEqual(p.periods, [1, 2, 3]);
  assert.equal(p.emergingLead, true);
  assert.equal((await study({ ...launch, date: '2022-12-22' })).emergingLead, false);
  assert.equal((await study({ ...launch, date: undefined })).emergingLead, false);
  assert.equal((await study([])).emergingLead, false);
  assert.deepEqual(acceleration(weekly([20,25,50]).replace(/([\d-]{10}),/g, '"$1",'), today), acceleration(weekly([20,25,50]), today));
});

test('organic results use only the owner’s linked non-demo SKU, separate reported sales from delivery and hide customer details', async t => {
  const { default: Lab } = await import('../core.js');
  const { createHash } = await import('node:crypto');
  const { marketReview } = await import('../test-support/gap-fixture.mjs');
  const { compileWorker } = await import('../scripts/build-worker.mjs');
  const source = Buffer.from(compileWorker()).toString('base64');
  const { default: worker } = await import('data:text/javascript;base64,' + source);
  const db = localD1(':memory:');
  t.after(() => db.close());
  const day = new Date().toISOString().slice(0,10);
  const ap = createAutopilot({ db, worker, env: {}, now: () => Date.parse(day) });
  const study = await ap.discoverProblems({ topic, signals });
  const ref = { runId: study.run.runId, candidateKey: 'drawer lid clips' };
  ap.proposeSolution({ runId: ref.runId, problemId: 'movement', keyword: ref.candidateKey });
  const csvText = 'Week,drawer lid clips: (US)\n' + Array.from({ length: 8 }, (_, i) =>
    new Date(Date.parse(day) - (8-i) * 604800000).toISOString().slice(0, 10) + ',' + (i < 4 ? 40 : 60)).join('\n');
  ap.attachTrends({ ...ref, csvText });
  const review = marketReview(day);
  ap.reviewGap({ ...ref, review, priceUsd: 29.99, revision: 0 });
  const result = await ap.createOpportunity(ref);
  assert.equal(result.ok, true, result.error);
  const read = () => ap.getLatest({ runId: ref.runId }).muse[0];
  assert.equal(read().action, 'validate_sample');
  assert.equal(read().results, null);
  const owner = createHash('sha256').update('onelab-local-owner').digest('hex');
  const p = Lab.draftProduct('Clips', 'CLIP-12');
  p.opportunity = { id: result.id, revision: 1 };
  p.id = 'op-' + result.id;
  const save = (key, demo) => db.prepare('INSERT OR REPLACE INTO workspaces(owner_key,revision,snapshot,write_id,updated_at) VALUES(?,1,?,?,?)')
    .bind(key, JSON.stringify({ products: [p], demo }), 'example', day).run();
  save('different-owner', false);
  assert.equal(read().results, null);
  save(owner, true);
  assert.equal(read().results, null);
  save(owner, false);
  assert.equal(read().results.reportedOrders, null);
  p.selected = 'q1';
  p.sample = { date: day, quote: 'q1', result: 'pass', note: 'fixture' };
  p.checks[0] = true;
  const id = p.posts[0].id;
  Object.assign(p.posts[0], { status: 'Đã đăng', date: day, channel: 'tiktok', hook: 'Test', demo: 'Show the clip', link: 'https://example.org/clip' });
  const row = { date: day, channel: 'tiktok', medium: 'organic', creative: id, sessions: 44,
    cart: 3, checkout: 3, orders: 2, customers: 2, refundOrders: 0, revenue: 40, refunds: 0, cost: 16, content: 2, spend: 0 };
  p.metrics = [row, { ...row, medium: 'paid' }, { ...row, date: '2020-03-01' }];
  p.orders = [{ date: day, status: 'Đã giao', orderSource: 'organic', organicChannel: 'tiktok', organicClip: id,
    paid: 20, refunded: 0, ref: 'private-information' }];
  save(owner, false);
  const action = read();
  assert.equal(action.action, 'review_organic');
  assert.equal(action.results.reportedOrders, 2);
  assert.equal(action.results.deliveredOrganic, 1);
  assert.equal(action.results.reportedProfitUsd, 22);
  assert.equal(action.results.needsReconciliation, true);
  assert.ok(!JSON.stringify(action).includes('private-information'));
  p.orders[0].status = 'Yêu cầu trả';
  save(owner, false);
  assert.equal(read().action, 'stop');
  assert.equal(read().organic, null);
});

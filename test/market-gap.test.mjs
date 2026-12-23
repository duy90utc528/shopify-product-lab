import test from 'node:test';
import assert from 'node:assert/strict';
import Core from '../autopilot-core.js';
import { marketReview } from '../test-support/gap-fixture.mjs';
import { createAutopilot } from '../scripts/autopilot.mjs';
import { createMcpDispatcher } from '../scripts/onelab-mcp.mjs';
import { localD1 } from '../scripts/local-d1.mjs';

const today = '2026-12-17';
const base = (key = 'drawer lid clips') => ({
  candidateKey: key, primaryKeyword: key, productName: key, sector: 'general',
  priceUsd: 30, review: marketReview(), pains: [], painSites: [], painThemes: [], videos: [],
  trends: { us: true, term: key, verdict: 'alive', minChangePct: 25, vsPrior: 25,
    period: { recent: ['2026-11-15', '2026-12-12'] }, property: 'shopping' }
});
const assess = c => Core.scoreCandidate(c, 1, today).marketGap;
const rejects = (g, id) => {
  assert.equal(g.status, 'reject');
  assert.equal(g.score, null);
  assert.ok(g.checks.some(c => c.id === id && c.state === 'reject'));
};

test('Snuffle Mat regression: bad landed cost and equivalent cheaper faster offer each veto high signals', () => {
  const c = base('snuffle mat');
  c.priceUsd = 29.99;
  c.review.quotes[2].landedUsd = 14.50;
  c.communityMentions = c.communityStated = c.communityRecent90 = 40;
  c.painSites = ['pets', 'diy'];
  c.planner = { status: 'ok', monthlyVolume: 850, ideas: [], months: [] };
  c.videos = [1, 2, 3, 4].map(i => ({ id: String(i), views: 5000000, recent30d: true }));
  const card = Core.scoreCandidate(c, 1, today);
  assert.ok(card.score >= 65);
  assert.equal(card.confidence, 'high');
  assert.equal(card.marketGap.economics.landedPct, 48.35);
  assert.equal(card.marketGap.economics.maxCostUsd, 10.49);
  rejects(card.marketGap, 'landed');
  c.review.quotes[2].landedUsd = 8;
  c.review.comparisons[0].match = 'same';
  rejects(assess(c), 'competition');
  c.review.comparisons[0].match = 'different';
  c.review.edge = 'none';
  rejects(assess(c), 'advantage');
});
test('35% uses integer cents, worst ZIP, and strictly positive net', () => {
  const c = base();
  c.review.quotes[2].landedUsd = 10.5;
  assert.equal(assess(c).status, 'eligible');
  c.review.quotes[2].landedUsd = 10.51;
  rejects(assess(c), 'landed');
  c.review.quotes[2].landedUsd = 10.5;
  c.review.variableUsd = 19.5;
  rejects(assess(c), 'margin');
});
test('missing evidence never earns points and negative findings take precedence', () => {
  for (const field of Object.keys(marketReview())) {
    const c = base();
    delete c.review[field];
    assert.equal(assess(c).status, 'pending', field);
    assert.equal(assess(c).score, null);
  }
  const c = base();
  c.review.comparisons.pop();
  assert.equal(assess(c).status, 'pending');
  c.review.supply = 'blocked';
  rejects(assess(c), 'supply');
  c.review.risk = 'blocked';
  rejects(assess(c), 'risk');
});
test('same alternative must match a ZIP and be beaten on price or speed, including equal ties', () => {
  const c = base();
  Object.assign(c.review.comparisons[0], { match: 'same', zip: '33333' });
  assert.equal(assess(c).status, 'pending');
  Object.assign(c.review.comparisons[0], { zip: '60601', priceUsd: 30, days: 6 });
  rejects(assess(c), 'competition');
  c.review.comparisons[0].days++;
  assert.equal(assess(c).status, 'eligible');
});
test('flat alive, weak, stale, non-US, mismatched and single-spike signals cannot pass', () => {
  const c = base();
  for (const change of [{ minChangePct: 0 }, { minChangePct: 10 }, { minChangePct: (44 / 40 - 1) * 100 }, { us: false }, { term: 'different' },
    { property: 'youtube' }, { period: null }, { verdict: 'spike' }, { verdict: 'low_baseline' }, { verdict: 'cooling' }]) {
    assert.notEqual(assess({ ...c, trends: { ...c.trends, ...change } }).status, 'eligible');
  }
  const idea = Core.normalizePlannerEvidence('drawer lid clips', { rows: [{ keyword: 'drawer lid clips sale', monthlyVolume: 900 }] });
  assert.equal(idea.status, 'not_reported');
  assert.equal(idea.monthlyVolume, null);
  assert.equal(idea.ideas[0].volume, 900);
});
test('unsafe input, spoofed domains, duplicate sources and invalid costs are rejected', () => {
  for (const mutate of [
    r => r.complaints.push(r.complaints[0]), r => r.quotes.push(r.quotes[0]),
    r => r.comparisons[0].url = 'https://amazon.com.other.org/fake', r => r.quotes[0].landedUsd = -1,
    r => r.organicUrl = 'javascript:alert(1)', r => r.riskNote = 'Email person@example.com',
    r => r.reviewedOn = '2026-12-18', r => r.complaints[0].url += '?token=secret',
    r => r.variableUsd = '0', r => r.quotes[0].landedUsd = 0.001, r => r.status = 'eligible'
  ]) {
    const c = base();
    mutate(c.review);
    assert.throws(() => assess(c), /invalid_market/);
  }
});
test('ranking prioritizes eligible cards, then research, then vetoed cards', () => {
  const a = base('alpha clips'), b = base('beta clips'), c = base('zulu clips');
  a.review.edge = 'none';
  b.review = {};
  const cards = Core.rankCandidates([a, b, c], { today });
  assert.deepEqual(cards.map(x => x.marketGap.status), ['eligible', 'pending', 'reject']);
  const g = cards[0].marketGap;
  assert.equal(g.score, Object.values(g.points).reduce((sum, x) => sum + x, 0));
});
test('offline needs intake, MCP review, stale revisions, scoped Trends, rehydration and expiry in SQLite', async t => {
  const db = localD1(':memory:');
  t.after(() => db.close());
  let day = today;
  const ap = createAutopilot({ db, worker: {}, env: {}, now: () => Date.parse(day) });
  const dispatch = createMcpDispatcher(ap);
  async function call(name, args) {
    const msg = await dispatch({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name, arguments: args } });
    return JSON.parse(msg.result.content[0].text);
  }
  const { segment, problem, complaints } = marketReview();
  const records = complaints.map(x => ({ ...x, keyword: 'drawer lid clips', segment, problem }));
  assert.throws(() => ap.discoverNeeds({ records: [...records, records[0]] }), /duplicate/);
  assert.equal(ap.getLatest().run, null);
  const start = await call('discover_needs', { records });
  assert.equal(start.candidates.length, 1);
  assert.equal(start.run.summary.topProduct, null);
  const ref = { runId: start.run.runId, candidateKey: records[0].keyword };
  const args = { ...ref, review: marketReview(), priceUsd: 29, revision: 0 };
  const reviewed = await call('review_market_gap', args);
  assert.equal(reviewed.card.reviewRevision, 1);
  assert.equal(ap.reviewGap(args).error, 'review_revision_conflict');
  assert.equal((await ap.lookupPlanner({ ...ref, keyword: 'another keyword' })).error, 'planner_keyword_mismatch');
  const csv = 'Week,drawer lid clips: (US)\n' + Array.from({ length: 8 }, (_, i) =>
    new Date(Date.parse('2026-10-17') + 604800000 * i).toISOString().slice(0, 10) + ',' + (i < 4 ? 40 : 60)).join('\n');
  assert.equal(ap.attachTrends({ ...ref, csvText: csv.replace('drawer lid clips', 'unrelated') }).error, 'trend_keyword_mismatch');
  const saved = ap.attachTrends({ ...ref, csvText: csv });
  assert.equal(saved.card.marketGap.status, 'eligible');
  assert.equal(ap.getLatest().run.summary.counts.eligible, 1);
  assert.equal(ap.generateBrief(ref).ok, true);
  assert.equal(ap.attachTrends({ ...ref, priceUsd: 32 }).card.marketGap.status, 'pending');
  assert.equal(ap.reviewGap(args).error, 'review_revision_conflict');
  assert.equal(ap.reviewGap({ ...args, revision: 2 }).card.marketGap.status, 'eligible');
  day = '2027-01-24';
  const old = ap.getLatest();
  assert.equal(old.candidates[0].marketGap.status, 'pending');
  assert.equal(old.run.summary.topProduct, null);
  assert.equal(ap.generateBrief({ ...ref, input: {} }).error, 'market_gap_pending');
  assert.equal((await ap.createOpportunity(ref)).error, 'market_gap_pending');
});

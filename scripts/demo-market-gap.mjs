// Self-contained policy walkthrough. Uses the real intake, Trends reader, SQLite
// and scoring code with made-up examples and a fixed clock. No remote calls.
import { localD1 } from './local-d1.mjs';
import { createAutopilot } from './autopilot.mjs';
import { marketReview } from '../test-support/gap-fixture.mjs';

const db = localD1(':memory:');
try {
  const now = () => Date.parse('2026-12-17T12:00:00Z');
  const ap = createAutopilot({ db, now, env: {}, worker: {} });
  const cases = ['snuffle mat', 'drawer lid clips', 'tray divider'];
  const examples = cases.map((keyword, i) => {
    const review = marketReview();
    if (i === 0) {
      Object.assign(review, { segment: 'Dog owners', problem: 'The dog flips the mat.',
        reason: 'No verified benefit.', edge: 'none', sku: 'MAT-45' });
      review.quotes[2].landedUsd = 14.50;
      Object.assign(review.comparisons[1], { match: 'same', priceUsd: 13.99, note: 'Equivalent mat' });
      review.complaints.forEach(c => { c.note = 'Mat flips over.'; });
    }
    if (i === 2) review.quotes.length = 1;
    return { keyword, review };
  });
  const records = examples.flatMap(({ keyword, review }) =>
    review.complaints.map(c => ({ ...c, segment: review.segment, problem: review.problem, keyword })));
  const { run: { runId } } = ap.discoverNeeds({ records });
  for (const { keyword, review } of examples) {
    const ref = { runId, candidateKey: keyword };
    const csvText = 'Week,' + keyword + ': (US)\n' + Array.from({ length: 8 }, (_, i) =>
      new Date(now() - (8 - i) * 604800000).toISOString().slice(0, 10) + ',' + (i < 4 ? 40 : 60)).join('\n');
    ap.attachTrends({ ...ref, csvText });
    ap.reviewGap({ ...ref, revision: 0, priceUsd: 29.99, review });
  }
  const { candidates } = ap.getLatest({ runId });
  console.log('DỮ LIỆU MÔ PHỎNG · Không có báo giá hay doanh số thực · SQLite trong bộ nhớ');
  for (const c of candidates) {
    const g = c.marketGap;
    console.log('\n' + c.primaryKeyword + '  |  ' + c.verdictLabel + '  |  ' + (g.score ?? '—') + ' / 100');
    console.log('Vốn cao nhất $' + g.economics.worstLandedUsd.toFixed(2) + '  |  ' + g.economics.landedPct + '%');
    for (const item of g.checks.filter(x => x.state !== 'pass')) console.log('  • ' + item.message);
    if (g.status === 'eligible') console.log('  ' + g.next);
  }
  if (candidates.map(c => c.marketGap.status).join() !== 'eligible,pending,reject') throw Error('unexpected_demo_result');
} finally {
  db.close();
}

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import S from '../app-studio.js';
import R from '../app-intelligence.js';
import F from '../app-feedback.js';
import Survey from '../app-survey.js';
import pilot from '../app-pilot.js';
import { appCommand } from '../scripts/app-study.mjs';

const stamp = Date.parse('2026-12-20T14:00:00Z');
test.beforeEach((t) => t.mock.timers.enable({ apis: ['Date'], now: stamp }));
const study = () => R.analyze(pilot).ranked.find((s) => s.id === 'reading');
const start = () => S.attach(S.create(pilot, 'reading'), 'demo', 'recovery');
function done(s) {
  const result = JSON.parse(S.pack(s)['RESULT.template.json']);
  return {
    ...result,
    status: 'done',
    summary: 'Fixture only',
    proof: 'Synthetic verification',
    tasks: result.tasks.map((t) => ({ ...t, status: 'done', proof: 'Synthetic test ' + t.id }))
  };
}
test('Internal permission is scoped, explicit and separate from customer demand and all public activity', () => {
  const s = start();
  assert.throws(() => S.authorizeInternal(s, true));
  const planned = S.review(s, done(s), 'accept');
  assert.throws(() => S.authorizeInternal(planned, false));
  assert.throws(() => S.approve(planned, true));
  const dev = S.authorizeInternal(planned, true);
  const status = S.summary(dev);
  assert.equal(status.internalOnly, true);
  assert.equal(status.canCode, true);
  assert.equal(status.demand.eligible, false);
  assert.deepEqual(status.demand, S.summary(s).demand);
  assert.deepEqual(
    status.findings.tasks.map((t) => t.authorized),
    [true, true, true, true, false]
  );
  assert.match(S.pack(dev)['TASK.md'], /Owner authorization/);
  assert.throws(() => S.normalize({ ...dev, approval: { ...dev.approval, feature: 'ink' } }));
  assert.equal(S.summary(S.attach(dev, 'demo', 'ink')).ownerApproved, false);
  const verify = S.review(dev, done(dev), 'accept');
  assert.deepEqual(
    S.summary(verify).findings.tasks.map((t) => t.authorized),
    [false, false, false, false, true]
  );
  assert.throws(() => S.review(verify, done(verify), 'accept'));
  const qa = {
    ticket: verify.ticket,
    platform: 'android',
    runs: S.checks('android').map((command) => ({ command, exit: 0 }))
  };
  const hold = S.review(verify, done(verify), 'accept', qa);
  assert.equal(S.summary(hold).canHandOff, false);
  assert.throws(() => S.pack(hold));
  assert.throws(() => S.approve(hold, true));
});
const raw = {
  version: 'app-response-2',
  code: 'anon-A',
  study: 'reading',
  route: 'sample',
  price: 6.99,
  date: '2026-12-20',
  responses: ['teacher', 'paper', 'lost notes', 'protected PDF'],
  authority: 'self',
  budget: 8,
  offerId: 'recovery',
  again: true,
  consent: true,
  pain: 'yes',
  trial: 'yes',
  pay: 'yes'
};
const follow = {
  version: 'app-followup-1',
  code: raw.code,
  study: raw.study,
  route: raw.route,
  date: raw.date,
  price: raw.price,
  offerId: raw.offerId,
  finished: true,
  consent: true,
  choice: 'buy'
};
function answered(patch = {}) {
  const entry = Survey.review(pilot, study(), { ...raw, ...patch });
  assert.equal(entry.confirmed, false);
  return R.recordContact(pilot, { ...entry, confirmed: true, target: true });
}
const profile = (d) => R.analyze(d).ranked.find((s) => s.id === 'reading');
test('Budget is requested before showing the quote. Reconfirmation requires consent and an operator check', () => {
  const html = Survey.survey(study(), pilot.routes[0]);
  assert.ok(html.indexOf('name="budget"') < html.indexOf('id="quote" hidden disabled'));
  assert.match(html, /Recover saved handwritten/);
  assert.doesNotMatch(html, /LawFirm|anon-A|fetch\(/);
  const data = answered(),
    s = profile(data);
  assert.equal(s.priceEvidence.budgetMatched, 1);
  const studio = S.create(data, 'reading');
  assert.equal(S.summary(S.attach(studio, 'demo', 'recovery')).demand.acceptedPrice, 1);
  assert.equal(S.summary(S.attach(studio, 'demo', 'ink')).demand.acceptedPrice, 0);
  assert.equal(s.priceEvidence.repeatedAfterTrial, 0);
  const pending = Survey.reviewFollowUp(data, s, follow);
  assert.equal(pending.priceTest.follow.reviewed, false);
  assert.throws(() => R.recordContact(data, pending));
  assert.throws(() => Survey.confirmFollowUp(data, s, follow, false));
  const next = Survey.confirmFollowUp(data, s, follow, true);
  assert.equal(profile(next).priceEvidence.repeatedAfterTrial, 1);
  assert.equal(profile(next).trials, 1);
  assert.equal(profile(next).paying, 1);
  assert.throws(() => Survey.confirmFollowUp(next, s, follow, true));
  const changed = Survey.confirmFollowUp(data, s, { ...follow, choice: 'stay' }, true);
  assert.equal(profile(changed).priceEvidence.changedMind, 1);
  assert.equal(profile(changed).paying, 0);
  const withdrawn = R.recordContact(next, { ...next.contacts[0], stage: 'declined' });
  assert.equal(profile(withdrawn).priceEvidence.quoted, 0);
  assert.equal(withdrawn.contacts[0].priceTest, undefined);
  assert.throws(() => Survey.confirmFollowUp(withdrawn, s, follow, true));
  assert.equal(appCommand({ demo: true, format: 'followup', study: 'reading', route: 'sample' }).exitCode, 0);
});
test('A lack of budget, permission, task completion or matching offer cannot verify price intent', () => {
  for (const patch of [
    { budget: 0 },
    { budget: 6 },
    { authority: 'recommend' },
    { authority: 'unknown' },
    { budget: null }
  ]) {
    const s = profile(answered(patch));
    assert.equal(s.paying, 0);
    assert.equal(s.priceEvidence.declared, 1);
  }
  for (const patch of [{ offerId: 'ocr' }, { budget: -2 }, { authority: 'malformed' }, { budget: 8.123 }])
    assert.throws(() => answered(patch));
  const data = answered();
  assert.throws(() => Survey.confirmFollowUp(answered({ again: false }), study(), follow, true));
  for (const patch of [
    { consent: false },
    { offerId: 'ocr' },
    { price: 0.99 },
    { date: '2026-12-18' },
    { code: 'other' },
    { route: 'other' },
    { choice: 'yes' },
    { date: '2026-12-22' }
  ]) {
    assert.throws(() => Survey.confirmFollowUp(data, study(), { ...follow, ...patch }, true));
  }
  const untested = Survey.confirmFollowUp(data, study(), { ...follow, finished: false }, true);
  assert.equal(profile(untested).priceEvidence.repeatedAfterTrial, 0);
  assert.equal(profile(untested).paying, 0);
});
test('Order reconciliation strips IDs and segregates reversals, duplicates, other currencies and test orders', () => {
  const header = 'order_id,sku,platform,date,currency,amount,status,environment\n';
  const line = (id, state = 'paid', price = '6.99') =>
    [id, 'P01', 'android', '2026-12-20', 'USD', price, state, 'live'].join(',');
  const csv =
    header +
    [
      line('private-1'),
      line('private-1'),
      line('2', 'refunded'),
      line('2'),
      line('3').replace('USD', 'EUR'),
      line('4', 'disputed'),
      line('5', 'pending'),
      line('6', 'paid', '0'),
      line('7').replace('live', 'test'),
      line('8').replace('P01', 'P02'),
      line('9', 'paid', '5.99'),
      line('10').replace('2026', '2025')
    ].join('\n');
  const summary = F.orders(csv, study(), 'P01');
  assert.equal(summary.paid, 2);
  assert.equal(summary.atPrice, 1);
  assert.equal(summary.unmatched, 2);
  assert.equal(summary.duplicateRows, 1);
  assert.equal(summary.reversed, 2);
  assert.equal(summary.otherCurrency, 1);
  assert.equal(summary.outOfPeriod, 1);
  assert.equal(summary.notSettled, 2);
  assert.doesNotMatch(JSON.stringify(summary), /private-1/);
  assert.throws(() => F.orders(header + line('1') + '\n' + line('1').replace('P01', 'P02'), study(), 'P01'));
  assert.throws(() => F.orders(csv.replace('2026-12-20', '2028-01-01'), study(), 'P01'));
});
test('Bulk price leads remain pending, outside demand even after reading and classification', () => {
  const s = start();
  const row = {
    ...S.samples.reading[0],
    state: 'pending',
    read: false,
    note: '',
    signal: 'conditional',
    sig: '12345678'
  };
  const data = { version: F.version, study: s.study, rows: [row] };
  const next = S.attach(s, data, '');
  assert.equal(S.summary(next).findings.priceLeads, 1);
  assert.equal(S.view(next).analysis.groups.length, 0);
  assert.equal(S.summary(next).findings.priceSignals[0].reviewed, 0);
  const read = S.attach(next, { ...data, rows: [{ ...S.samples.reading[0], signal: 'conditional' }] }, 'recovery');
  assert.deepEqual(S.summary(read).demand, S.summary(s).demand);
  assert.equal(S.summary(read).findings.priceSignals[0].reviewed, 1);
});
test('Python review queues, date validation, deduplication, safe stopping and paging work offline', () => {
  const run = spawnSync(process.platform === 'win32' ? 'python' : 'python3', ['-B', 'test/review_collector.py'], {
    encoding: 'utf8'
  });
  assert.equal(run.status, 0, run.stderr);
});

test('A new CSV price hint stays unverified and exact reviewed rows can replace pending records once', () => {
  const s = study();
  const pending = F.fromCSV(
    'url,text,date,rating\nhttps://feedback.example/123,I would not pay for this,2026-12-19,2',
    s,
    'com.adobe.reader'
  ).data;
  assert.equal(pending.rows[0].signal, 'refusal');
  const accepted = {
    ...pending,
    rows: [{ ...pending.rows[0], read: true, note: 'Operator summary', state: 'excluded' }]
  };
  const merged = F.merge(pending, accepted, s);
  assert.equal(merged.rows.length, 1);
  assert.equal(merged.rows[0].state, 'excluded');
  assert.equal(F.report(merged, s).stats.priceLeads, 0);
  assert.equal(F.merge(merged, pending, s).rows[0].state, 'excluded');
  const another = { ...accepted, rows: [{ ...accepted.rows[0], date: '2026-12-18' }] };
  assert.equal(F.merge(pending, another, s).rows[0].state, 'pending');
});

test('Manually checked Android reports separate watermark complaints from lost annotations and buyer evidence', () => {
  const data = JSON.parse(readFileSync(new URL('../docs/apps/READING-CHECKED.json', import.meta.url), 'utf8'));
  const s = S.attach(S.create(pilot, 'reading'), data);
  const { analysis } = S.view(s);
  assert.equal(analysis.entries.length, 14);
  assert.equal(analysis.stats.verified, 3);
  assert.equal(analysis.groups.find((g) => g.name.includes('hình mờ')).items.length, 2);
  assert.ok(analysis.groups.every((g) => g.theme !== 'recovery' && g.confidence === 'thin'));
  assert.equal(S.summary(s).demand.acceptedPrice, 0);
  assert.throws(() => S.attach(s, data, 'recovery'));
});

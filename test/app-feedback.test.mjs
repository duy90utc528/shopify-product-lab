import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import S from '../app-studio.js';
import Spec from '../app-spec.js';
import F from '../app-feedback.js';
import R from '../app-intelligence.js';
import pilot from '../app-pilot.js';
import zip from '../app-studio-zip.js';
import { studioCommand } from '../scripts/app-studio.mjs';
import { createMcpDispatcher } from '../scripts/onelab-mcp.mjs';

const stamp = Date.parse('2026-12-20T14:00:00Z');
test.beforeEach((t) => t.mock.timers.enable({ apis: ['Date'], now: stamp }));
const session = () => S.create(pilot, 'reading');
const study = () => S.view(session()).s;
const row = (i, overrides = {}) => ({
  ...S.samples.reading[0],
  url: 'https://source' + i + '.example/note',
  note: 'Testing issue ' + i,
  ...overrides
});
const ledger = (...rows) => ({ version: F.version, study: 'reading', rows });
const matrixText = `feature,area,priority,original,clone,notes
Read,PDF,must,yes,yes,verified
Autosave,PDF,should,yes,partial,fixture
Undo,PDF,could,yes,no,fixture
New,PDF,could,no,no,proposed
Skip,PDF,must,yes,skip,excluded`;

test('Public feedback keeps the four products and nine thin issues distinct from demand', () => {
  const stats = [];
  for (const [id, n, active, apps] of [
    ['pdfdesk', 6, 3, 1],
    ['reading', 9, 4, 2],
    ['history', 3, 2, 1]
  ]) {
    const original = S.create(pilot, id);
    const state = S.attach(original, 'demo');
    const { findings, demand } = S.summary(state);
    assert.deepEqual(demand, S.summary(original).demand);
    assert.deepEqual(
      [findings.rows, findings.verified, findings.competitors, findings.excluded],
      [n, active, apps, n - active]
    );
    assert.equal(findings.themes.length, active);
    assert.ok(findings.themes.every((t) => t.confidence === 'thin' && t.count === 1));
    stats.push(...findings.competitorsReviewed.map((a) => a.app));
    for (const t of findings.themes) {
      const focus = S.attach(state, state.feedback, t.id);
      assert.equal(S.summary(focus).canCode, false);
      assert.equal(S.view(focus).card.tasks.length, 5);
      assert.doesNotThrow(() => zip(S.pack(focus)));
    }
  }
  assert.equal(new Set(stats).size, 4);
  assert.throws(() => S.attach(S.create(pilot, 'photos'), 'demo'));
});

test('Quoted Replica input remains pending and private. Drop invalid dates and duplicate evidence', () => {
  const s = study(),
    app = 'com.adobe.reader';
  const csv =
    '\uFEFFsource,url,date,rating,text\r\n' +
    'forum,https://a.example/item?utm_source=abc,2026-10,1,"Lost notes, ""original""\nprivate excerpt"\r\n' +
    'forum,https://a.example/item,2026-10,2,"new text same URL"\r\n' +
    'forum,https://b.example/item,2026-10,1,"lost notes Original private excerpt"\r\n' +
    'forum,https://c.example/item,2026-02-29,3,"invalid date"\r\n' +
    'store,https://play.google.com/store/apps/details?id=wrong,2026-10,4,wrong app\r\n' +
    'forum,https://d.example/item,2026-10,8,"invalid stars"\r\n' +
    'forum,https://e.example/item,2026-10,2,\r\n';
  const { data, snippets } = F.fromCSV(csv, s, app);
  assert.deepEqual([data.rows.length, data.duplicates, data.dropped], [1, 2, 4]);
  assert.equal(data.rows[0].theme, 'recovery');
  assert.match(snippets.get(data.rows[0].sig), /original"\nprivate excerpt/);
  assert.doesNotMatch(JSON.stringify(data), /utm_source|excerpt/);
  assert.equal(F.report(data, s).stats.pending, 1);
  assert.throws(() => S.attach(session(), data, 'recovery'));
  const read = { ...data.rows[0], state: 'complaint', note: 'Lỗi ghi chú' };
  assert.throws(() => S.attach(session(), ledger(read)));
  const merged = F.merge(ledger({ ...read, read: true }), data, s);
  assert.equal(merged.duplicates, 3);
  const state = S.attach(session(), merged, 'recovery');
  assert.doesNotMatch(JSON.stringify(S.pack(state)), /excerpt|original private/);
  for (const text of [
    'url,text\nbad,"unclosed',
    'url,url,text\n1,2,3',
    'text,url\nbad,number,fields',
    'text,url\nbad,javascript:alert()'
  ])
    assert.throws(() => F.fromCSV(text, s, app));
});

test('Checked dates, product, platform, source types and contradictory feedback control eligibility', () => {
  const s = study();
  for (const patch of [
    { app: 'XPDF9VL4D5XR9W' },
    { date: '2026-12-21' },
    { checked: '2026-10-01' },
    { read: false },
    { url: 'https://play.google.com/store/apps/details?id=com.other' },
    { url: 'https://apps.microsoft.com/detail/XPDF9VL4D5XR9W' },
    { url: 'https://local.test/?token=abc' },
    { url: 'https://127.0.0.1/' },
    { note: 'a@example.com' },
    { theme: 'constructor' }
  ]) {
    assert.throws(() => F.normalize(ledger(row(1, patch)), s));
  }
  const data = ledger(
    row(1, { date: '' }),
    row(2, { date: '2024-11' }),
    row(3, { date: '2026-12' }),
    row(4, { state: 'resolved' }),
    row(5, { state: 'positive' }),
    row(6, { state: 'excluded' })
  );
  assert.equal(F.report(data, s).groups.length, 0);
  assert.throws(() => S.attach(session(), data, 'recovery'));
  const state = S.attach(session(), F.merge(data, ledger(row(7)), s), 'recovery');
  assert.equal(S.view(state).card.counter.length, 2);
  assert.equal(S.view(state).card.historical, 3);
  const pack = S.pack(state);
  assert.match(pack['replica/feedback.md'], /source4\.example/);
  assert.doesNotMatch(pack['replica/feedback.md'], /source6\.example/);
  assert.deepEqual(JSON.parse(pack['TRACE.json']).evidence, ['E007']);
});

test('Repeated issues require distinct domains. Weight by rating and effort, keep search hints separate', () => {
  const s = study();
  const rows = [1, 2, 3].map((i) => row(i, { url: 'https://same.example/' + i, rating: i === 2 ? 5 : 1 }));
  const single = F.report(ledger(...rows), s).groups[0];
  assert.equal(single.confidence, 'thin');
  assert.equal(single.score, 0.73);
  rows[0].url = 'https://another.example/1';
  const result = F.report(ledger(...rows, row(5, { theme: 'focus', rating: 1 })), s);
  assert.deepEqual(
    result.groups.map((g) => g.confidence),
    ['repeated', 'thin']
  );
  assert.equal(result.stats.verified, 4);
  const qs = F.searches(result.apps[0]);
  assert.equal(qs.length, 3);
  assert.ok(qs.every((x) => new URL(x.url).searchParams.get('q').includes('Android after:')));
});

test('Feature coverage roundtrips Replica columns, skips extras, guards formula cells and rejects duplicates', () => {
  const matrix = F.fromFeatures(matrixText);
  const { percent, total, gaps } = F.parity(matrix);
  assert.equal(percent, 66.7);
  assert.equal(total, 6);
  assert.deepEqual(
    gaps.map((x) => x.feature),
    ['Autosave', 'Undo']
  );
  assert.deepEqual(F.fromFeatures(F.featureCSV({ matrix })), matrix);
  assert.equal(F.parity(matrix.slice(3)).percent, null);
  assert.ok(F.featureCSV({ matrix: [{ ...matrix[0], feature: '=SUM(A1)' }] }).includes("'=SUM"));
  assert.throws(() => F.parity([...matrix, matrix[0]]));
  assert.throws(() => F.fromFeatures(matrixText.replace('excluded', '')));
});

test('Spec Kit files map approved evidence to requirements, tasks and target tests, without code authorization', async () => {
  const s = S.attach(session(), 'demo', 'recovery'),
    files = S.pack(s),
    dir = 'specs/001-recovery/';
  assert.equal(Object.keys(files).length, 16);
  const trace = JSON.parse(files['TRACE.json']);
  assert.equal(trace.ticket, s.ticket);
  assert.equal(trace.sources[0].app, 'com.adobe.reader');
  assert.equal(trace.sources[0].url, S.samples.reading[0].url);
  assert.equal(trace.checks.length, 3);
  assert.ok(trace.checks.every((r) => r.coveredBy.length && r.evidence.includes('E001')));
  assert.ok(trace.steps.every((t) => !t.authorized && t.path));
  assert.deepEqual(
    trace.steps.map((t) => t.after),
    [[], ['T001'], ['T002'], ['T003'], ['T004']]
  );
  assert.equal(files[dir + 'tasks.md'].match(/^- \[ \] T\d{3} \[US1\] /gm).length, 5);
  assert.match(files[dir + 'tasks.md'], /scenario_test\.dart/);
  assert.match(files[dir + 'spec.md'], /2 nét/);
  assert.match(files[dir + 'checklists/requirements.md'], /CHK005/);
  assert.equal(F.parity(F.fromFeatures(files['replica/features.csv'])).percent, null);
  assert.match(files['TASK.md'], /Planning only/);
  assert.deepEqual(JSON.parse(files['RESULT.template.json']).tasks, []);
  assert.ok((await zip(files).arrayBuffer()).byteLength > 1000);
  for (const path of [
    'specs/001-x/../../file',
    'replica/../other.txt',
    '.specify/memory/x.js',
    'specs/001-a\\b/spec.md'
  ])
    assert.throws(() => zip({ [path]: 'bad' }));
});

test('Named custom issues stay separate and never become arbitrary file paths', () => {
  const data = ledger(
    row(1, { theme: 'other', custom: 'Đổi trang nhanh' }),
    row(2, { theme: 'other', custom: 'Tìm bảng' })
  );
  const { groups } = F.report(data, study());
  assert.equal(groups.length, 2);
  const theme = groups.find((g) => g.name === 'Đổi trang nhanh').theme;
  assert.match(theme, /^custom-doi-trang-nhanh-[a-f0-9]{8}$/);
  const selected = S.attach(session(), data, theme);
  const files = S.pack(selected);
  assert.match(files['specs/001-' + theme + '/tasks.md'], /Đổi trang nhanh/);
  assert.doesNotThrow(() => zip(files));
  assert.throws(() => S.attach(session(), data, '../../secret'));
  assert.throws(() => S.attach(session(), ledger(row(1, { theme: 'other' }))));
});

function result(s) {
  const template = JSON.parse(S.pack(s)['RESULT.template.json']);
  return {
    ...template,
    status: 'done',
    summary: 'Fixture only',
    proof: 'Tested with synthetic inputs',
    tasks: template.tasks.map((t) => ({ ...t, status: 'done', proof: 'Fixture for ' + t.id }))
  };
}
function qualified() {
  const data = structuredClone(pilot);
  const date = R.today();
  const study = 'reading';
  for (const i of [1, 2, 3]) {
    data.evidence.push({
      ...pilot.evidence[0],
      study,
      url: 'https://public' + i + '.example/problem',
      note: 'Synthetic test only',
      date,
      checked: date
    });
    data.contacts.push({
      study,
      route: 'sample',
      stage: 'reply',
      code: 'private' + i,
      date,
      confirmed: true,
      target: true,
      consent: true,
      pain: 'yes',
      trial: 'yes',
      pay: i === 3 ? 'no' : 'yes',
      price: data.studies.find((s) => s.id === study).price,
      note: 'private response'
    });
  }
  const plan = S.attach(S.create(data, study), 'demo', 'recovery');
  return S.approve(S.review(plan, result(plan), 'accept'), true);
}
test('Only qualified approved build and QA tasks can be accepted, with separate proof per ID', () => {
  const plan = S.attach(session(), 'demo', 'recovery');
  assert.throws(() => S.approve(S.review(plan, result(plan), 'accept'), true));
  const build = qualified(),
    files = S.pack(build);
  assert.equal(S.summary(build).canCode, true);
  assert.doesNotMatch(JSON.stringify(files), /private response|private1|public1.example/);
  assert.deepEqual(
    JSON.parse(files['TRACE.json']).steps.map((x) => x.authorized),
    [true, true, true, true, false]
  );
  const completed = result(build);
  for (const tasks of [
    null,
    [],
    completed.tasks.slice(0, 3),
    [...completed.tasks.slice(0, 3), completed.tasks[0]],
    completed.tasks.map((t) => ({ ...t, proof: '' })),
    completed.tasks.map((t) => ({ ...t, status: 'blocked' }))
  ]) {
    assert.throws(() => S.review(build, { ...completed, tasks }, 'accept'));
  }
  const revised = S.review(build, { ...completed, tasks: [], status: 'blocked' }, 'revise');
  assert.notEqual(revised.ticket, build.ticket);
  const next = S.review(build, completed, 'accept');
  assert.deepEqual(
    S.view(next).card.tasks.map((t) => t.completed),
    [true, true, true, true, false]
  );
  assert.equal(S.pack(next)['specs/001-recovery/tasks.md'].match(/^- \[x\] T/gm).length, 4);
  const back = S.review(next, result(next), 'back');
  assert.ok(S.view(back).card.tasks.every((t) => !t.completed));
  const qa = {
    ticket: next.ticket,
    platform: 'android',
    runs: S.checks('android').map((command) => ({ command, exit: 0 }))
  };
  assert.deepEqual(
    JSON.parse(S.pack(next)['TRACE.json']).steps.map((x) => x.authorized),
    [false, false, false, false, true]
  );
  assert.throws(() => S.review(next, result(next), 'accept'));
  assert.throws(() => S.review(next, { ...result(next), tasks: [] }, 'accept', qa));
  assert.equal(S.summary(S.review(next, result(next), 'accept', qa)).task, 'trial');
  const invalid = structuredClone(next);
  invalid.log.at(-1).tasks.pop();
  assert.throws(() => S.normalize(invalid));
  const changed = S.attach(next, next.feedback, 'focus');
  assert.equal(changed.approval, null);
  assert.equal(S.summary(changed).task, 'plan');
  assert.throws(() => S.review(changed, completed, 'accept'));
});

test('Selected evidence expires even in an open planning session', (t) => {
  const before = S.attach(session(), 'demo', 'recovery');
  t.mock.timers.setTime(stamp + 550 * 86400000);
  assert.equal(S.view(before).expired, true);
  assert.equal(S.summary(before).canHandOff, false);
  assert.throws(() => S.pack(before));
  assert.throws(() => S.attach(before, before.feedback, 'recovery'));
});
test('CLI supports CSV and standalone coverage, creates nested handoffs once, never promotes a raw review', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'onelab-reviews-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const out = join(dir, 'new');
  const features = join(dir, 'features.csv'),
    feedback = join(dir, 'reviews.csv');
  writeFileSync(features, matrixText);
  writeFileSync(feedback, 'url,text,date,rating\nhttps://feedback.example/p,"lost notes",2026-12-01,2');
  const flags = { demo: true, study: 'reading' };
  assert.equal(studioCommand({ ...flags, features }).json.findings.coverage, 66.7);
  assert.equal(studioCommand({ ...flags, feedback, app: 'com.adobe.reader' }).json.findings.pending, 1);
  assert.equal(studioCommand({ ...flags, feedback, app: 'com.adobe.reader', focus: 'recovery' }).exitCode, 1);
  const request = { ...flags, features, feedback: 'demo', focus: 'recovery', out };
  const first = studioCommand(request);
  assert.equal(first.exitCode, 0);
  const nested = join(out, 'handoff', 'specs', '001-recovery', 'tasks.md');
  assert.match(readFileSync(nested, 'utf8'), /T005/);
  assert.ok(existsSync(join(out, 'handoff', '.specify', 'memory', 'constitution.md')));
  const html = join(dir, 'review.html');
  const reloaded = studioCommand({ session: join(out, 'session.private.json'), html });
  assert.equal(reloaded.json.ticket, first.json.ticket);
  const page = readFileSync(html, 'utf8');
  assert.match(page, /AppFeedback/);
  assert.doesNotMatch(page, /<script src=/);
  assert.equal(studioCommand(request).exitCode, 1);
});
test('MCP can preview the same specification but never approve it', async () => {
  const dispatch = createMcpDispatcher({});
  const args = { demo: true, study: 'pdfdesk', feedback: 'demo', focus: 'ocr' };
  const call = async (input) =>
    (
      await dispatch({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'plan_app_handoff', arguments: input }
      })
    ).result;
  const first = await call(args);
  assert.equal(first.isError, false);
  const preview = JSON.parse(first.content[0].text);
  assert.equal(preview.canCode, false);
  assert.match(preview.files['specs/001-ocr/tasks.md'], /DEMO-240/);
  assert.match(preview.files['replica/feedback.md'], /206493/);
  assert.equal((await call({ ...args, approve: true })).isError, true);
  assert.equal((await call({ ...args, focus: 'recovery' })).isError, true);
});

test('Spec analysis detects a missing test, broken reference, dependency cycle or evidence gap', () => {
  const card = S.view(S.attach(session(), 'demo', 'recovery')).card;
  const mutate = (fn) => {
    const broken = structuredClone(card);
    fn(broken);
    assert.throws(() => Spec.analyze(broken, []));
  };
  mutate((c) => c.tasks[0].after.push('T003'));
  mutate((c) => c.tasks[2].req.push('FR-999'));
  mutate((c) => (c.tasks[3].req = ['FR-003']));
  mutate((c) => (c.evidence = []));
});

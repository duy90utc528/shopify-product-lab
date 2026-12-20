import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import R from '../app-intelligence.js';
import Survey from '../app-survey.js';
import pilot from '../app-pilot.js';
import { runCli } from '../scripts/onelab-cli.mjs';

const today = '2025-05-20';
function sample() {
  const studies = [{ ...pilot.studies[0], id: 'pdf' }];
  const routes = [{ ...pilot.routes[0], id: 'open', checked: today }];
  const evidence = ['a/111', 'b/222', 'a/333'].map((v) => {
    const [sub, post] = v.split('/');
    return {
      ...pilot.evidence[0],
      study: 'pdf',
      date: today,
      checked: today,
      url: 'https://reddit.com/r/' + sub + '/comments/' + post
    };
  });
  return { version: pilot.version, studies, routes, evidence, contacts: [], apps: [], queue: [] };
}
const reply = (code) => ({
  study: 'pdf',
  route: 'open',
  code,
  stage: 'reply',
  date: today,
  note: 'Testing only',
  confirmed: true,
  target: true,
  consent: true,
  pain: 'yes',
  trial: 'yes',
  pay: 'yes',
  price: 29
});
const chosen = (data) => R.analyze(data, today, 90).ranked[0];
const directory = (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'onelab-apps-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test('Public snapshot has real store ids and no fabricated leads', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-20T14:00:00Z') });
  const report = R.analyze(pilot);
  assert.deepEqual(report.stats, {
    reviewed: 34,
    requests: 8,
    buyers: 1,
    pending: 59,
    windows: 100,
    android: 100,
    replies: 0,
    recommend: 0
  });
  assert.equal(report.ranked[0].id, 'pdfdesk');
  assert.equal(report.ranked[0].requests, 2);
  assert.deepEqual(
    report.ranked[0].ready.map((c) => c.id),
    ['sample']
  );
  assert.equal(pilot.contacts.length, 0);
  assert.ok(
    report.data.apps.every((x) => ['apps.microsoft.com', 'play.google.com'].includes(new URL(x.url).hostname))
  );
  assert.ok(report.ranked.every((s) => s.recommend === false));
});

test('Only distinct, reviewed, dated requests count. UTM, slugs and shortened Reddit URLs collapse', () => {
  const d = sample();
  const item = d.evidence[0];
  for (const url of ['https://old.reddit.com/r/a/comments/111/other/?utm_source=x', 'https://redd.it/111']) {
    assert.throws(() => chosen({ ...d, evidence: [item, { ...item, url }] }), /Trùng/);
  }
  assert.throws(() => chosen({ ...d, evidence: [{ ...item, opened: false }] }), /đọc/);
  d.evidence[1].duplicateOf = item.url;
  d.evidence[2].intent = 'pain';
  for (const [i, intent, date] of [
    [4, 'author', today],
    [5, 'counter', today],
    [6, 'request', ''],
    [7, 'request', '2025-05']
  ]) {
    d.evidence.push({ ...item, intent, date, url: 'https://example.org/' + i });
  }
  assert.equal(chosen(d).requests, 1);
  assert.equal(chosen(d).eligible.length, 2);
  assert.equal(R.inPeriod('2025-04', today, 90), true);
  assert.equal(R.inPeriod('2025-04', today, 30), false);
  assert.equal(R.inPeriod('2025-05-14', today, 7), true);
  assert.equal(R.inPeriod('2025-05-13', today, 7), false);
  assert.throws(() => R.analyze(d, today, 28));
});

test('Gate requires distinct communities, opt-in, task fit, three trials and two exact accepted prices', () => {
  const d = sample();
  d.contacts = ['a', 'b', 'c'].map(reply);
  assert.equal(chosen(d).recommend, true);
  d.contacts[0].pay = 'no';
  assert.equal(chosen(d).recommend, true);
  d.contacts[1].price = 4.99;
  assert.equal(chosen(d).recommend, false);
  d.contacts[1].price = 29;
  for (const [field, value] of [
    ['target', false],
    ['pain', 'no'],
    ['trial', 'unknown']
  ]) {
    const next = structuredClone(d);
    next.contacts[0][field] = value;
    assert.equal(chosen(next).recommend, false);
  }
  d.evidence[1].url = 'https://www.reddit.com/r/A/comments/222';
  assert.equal(chosen(d).venues.length, 1);
  assert.equal(chosen(d).recommend, false);
  assert.throws(() => chosen({ ...d, contacts: [reply('A'), reply('a')] }), /Trùng/);
  assert.throws(() => chosen({ ...d, contacts: [{ ...reply('X'), consent: false }] }));
  assert.throws(() => chosen({ ...d, contacts: [{ ...reply('X'), confirmed: false }] }));
});

test('Logged withdrawal removes answers and prevents another contact with the same anonymous code', () => {
  const first = R.recordContact(sample(), reply('P1'), today);
  const updated = R.recordContact(first, { ...reply('P1'), pay: 'no' }, today);
  assert.equal(updated.contacts.length, 1);
  assert.equal(chosen(updated).paying, 0);
  const removed = R.recordContact(updated, { ...reply('P1'), stage: 'declined' }, today);
  assert.equal(removed.contacts[0].note, '');
  assert.equal(removed.contacts[0].price, null);
  assert.equal(chosen(removed).replies, 0);
  assert.throws(() => R.recordContact(removed, reply('p1'), today), /từ chối/);
});

test('No invitation or recording on an expired, unrelated, unverified or listening-only channel', () => {
  const d = sample(),
    c = d.routes[0],
    s = d.studies[0];
  assert.match(R.invitation(s, c, 'https://example.org/survey?utm_source=x', today), /Marketing/);
  assert.throws(() => R.invitation(s, c, 'http://example.org', today));
  for (const change of [
    { mode: 'listen' },
    { verified: false },
    { noFee: false },
    { studies: ['other'] },
    { checked: '2025-04-19' }
  ]) {
    const route = { ...c, ...change };
    assert.throws(() => R.invitation(s, route, '', today));
    assert.throws(() => R.recordContact({ ...d, routes: [route] }, reply('a'), today));
  }
  d.contacts = ['a', 'b', 'c'].map(reply);
  const report = R.analyze(d, '2025-06-21');
  assert.equal(report.ranked[0].ready.length, 0);
  assert.equal(report.ranked[0].recommend, false);
});

test('Standalone public questionnaire exposes only public prompts. Response needs operator review', () => {
  const d = sample(),
    s = d.studies[0];
  const html = Survey.survey({ ...s, query: 'x </script><script>bad()' }, d.routes[0], today);
  assert.equal(html.match(/<script>/g).length, 1);
  assert.doesNotMatch(html, /bad\(\)<\/script>|LawFirm|reddit\.com|AppPilot|fetch\(/);
  const raw = { ...reply('guest'), version: 'app-response-1', responses: ['role', 'tools', 'issue', 'keep'] };
  const entry = Survey.review(d, s, raw, today);
  assert.equal(entry.confirmed, false);
  assert.equal(entry.target, false);
  assert.equal(d.contacts.length, 0);
  assert.throws(() => R.recordContact(d, entry, today));
  for (const bad of [
    { consent: false },
    { study: 'other' },
    { price: 3 },
    { route: 'other' },
    { responses: ['a@b.c', '1', '2', '3'] }
  ]) {
    assert.throws(() => Survey.review(d, s, { ...raw, ...bad }, today));
  }
  d.contacts = [reply('guest')];
  assert.throws(() => Survey.review(d, s, raw, today));
});

test('Unsafe links, accidental private details and unsupported identifiers are rejected', () => {
  const d = sample();
  for (const url of [
    'javascript:alert(1)',
    'https://user:pass@example.org',
    'https://example.org/?token=private',
    'file:///etc/passwd'
  ]) {
    assert.throws(() => R.identity(url));
  }
  d.evidence[0].note = 'person@example.com';
  assert.throws(() => chosen(d));
  assert.throws(() => chosen({ ...sample(), apps: [{ ...pilot.apps[0], id: '../bad' }] }));
});

test('Muse CLI isolates new collection, preserves existing research and never overwrites a report', async (t) => {
  const dir = directory(t);
  const cli = (...args) =>
    runCli(['app-study', ...args], {
      open: () => {
        throw Error('unexpected_sqlite');
      }
    });
  const file = join(dir, 'input.json'),
    out = join(dir, 'dashboard.html');
  const d = sample();
  d.studies[0].name = '</script><img onerror=bad()>';
  writeFileSync(file, JSON.stringify(d));
  writeFileSync(join(dir, 'windows-web.json'), JSON.stringify({ items: [{ ...pilot.apps[0], checked: today }] }));
  let result = await cli('--run', dir);
  assert.equal(result.json.stats.reviewed, 0);
  assert.equal(result.json.stats.windows, 1);
  assert.equal(result.json.stats.android, 0);
  result = await cli('--run', dir, '--file', file, '--format', 'json');
  assert.equal(result.json.evidence.length, 3);
  const args = ['--file', file, '--days', '7', '--format', 'html', '--out', out];
  assert.equal((await cli(...args)).exitCode, 0);
  const html = readFileSync(out, 'utf8');
  assert.match(html, /value="7" selected/);
  assert.doesNotMatch(html, /<script src|<img onerror|\.\/app-intelligence\.css/);
  assert.equal((await cli(...args)).json.error, 'EEXIST');
  assert.equal((await cli('--file', file, '--demo')).exitCode, 1);
  assert.equal((await cli('--file', file, '--days', '8')).exitCode, 1);
  assert.equal((await cli('--file', file, '--format', 'survey', '--study', 'pdf', '--route', 'open')).exitCode, 1);
  const response = join(dir, 'response.json');
  writeFileSync(response, JSON.stringify(reply('ok')));
  assert.equal((await cli('--file', file, '--response', response)).exitCode, 1);
  const updated = join(dir, 'updated.json');
  assert.equal(
    (await cli('--file', file, '--response', response, '--format', 'json', '--out', updated)).exitCode,
    0
  );
  assert.equal(JSON.parse(readFileSync(updated, 'utf8')).contacts.length, 1);
});
test('Offline Python fixtures test real collector parsers and stop conditions', () => {
  const r = spawnSync(process.platform === 'win32' ? 'python' : 'python3', ['-B', 'test/app_collect_cases.py'], {
    encoding: 'utf8'
  });
  assert.equal(r.status, 0, r.stderr);
});

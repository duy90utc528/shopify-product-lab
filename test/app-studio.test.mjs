import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import S from '../app-studio.js';
import R from '../app-intelligence.js';
import zip from '../app-studio-zip.js';
import pilot from '../app-pilot.js';
import { runCli } from '../scripts/onelab-cli.mjs';
import { createMcpDispatcher } from '../scripts/onelab-mcp.mjs';
import { dashboard } from '../scripts/app-studio.mjs';
const sandbox = (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'onelab-studio-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};
function fixture(platform = 'windows') {
  const date = R.today();
  const study = { ...pilot.studies[0], id: 'example', platform };
  const data = { version: pilot.version, studies: [study], evidence: [], apps: [], routes: [], contacts: [] };
  data.routes.push({ ...pilot.routes[0], id: 'survey', checked: date });
  for (const i of [0, 1, 2]) {
    data.evidence.push({
      ...pilot.evidence[0],
      study: 'example',
      url: 'https://public' + i + '.example/problem',
      date,
      checked: date
    });
    data.contacts.push({
      study: 'example',
      route: 'survey',
      stage: 'reply',
      code: 'private' + i,
      date,
      confirmed: true,
      target: true,
      consent: true,
      pain: 'yes',
      trial: 'yes',
      pay: i === 2 ? 'no' : 'yes',
      price: study.price,
      note: 'private response'
    });
  }
  return data;
}
function result(s, status = 'done') {
  const { ticket, task, agent } = S.summary(s);
  return { ticket, step: task, agent, status, summary: 'Synthetic only', proof: 'Checked fixture' };
}
const accept = (s) => S.review(s, result(s), 'accept');
const start = (platform) => S.approve(accept(S.create(fixture(platform))), true);
const qa = (s) => ({
  ticket: s.ticket,
  platform: S.summary(s).platform,
  runs: S.checks(S.summary(s).platform).map((command) => ({ command, exit: 0 }))
});
test('No pilot authorizations. Planning is available for all studies, including after the dates expire', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-05-20T14:00:00Z') });
  for (const study of pilot.studies) {
    let s = S.create(pilot, study.id, 'antigravity');
    assert.equal(S.summary(s).canCode, false);
    assert.match(S.pack(s)['TASK.md'], /Planning only/);
    assert.equal(S.pack(s)['CHECK.mjs'], undefined);
    s = accept(s);
    assert.equal(S.summary(s).canHandOff, false);
    assert.throws(() => S.pack(s));
    assert.throws(() => S.approve(s, true));
  }
});
test('Only current owner-approved scope unlocks programming. Withdrawal and repricing prevent stale approval', () => {
  const data = fixture();
  let s = S.create(data);
  assert.throws(() => S.approve(s, true));
  s = accept(s);
  assert.throws(() => S.approve(s, false));
  assert.equal(S.summary(s).canCode, false);
  s = S.approve(s, true);
  assert.equal(S.summary(s).canCode, true);
  const changed = structuredClone(data);
  changed.studies[0].price = 9;
  assert.throws(() => S.refresh(s, changed));
  const withdrawn = R.recordContact(data, { ...data.contacts[0], stage: 'declined' });
  assert.equal(S.summary(S.refresh(s, withdrawn)).canCode, false);
  s = S.setScope(s, { ...s.scope, goal: 'New job' });
  assert.equal(S.summary(s).task, 'plan');
  assert.equal(s.approval, null);
  assert.equal(s.log.length, 0);
});
test('A handoff omits contacts, respects the assigned agent and rejects stale, blocked or replayed responses', () => {
  const s = start(),
    files = S.pack(s);
  assert.doesNotMatch(JSON.stringify(files), /private response|private0|public0.example/);
  assert.match(files['MUSE.md'], /codex -C/);
  const next = S.assign(s, 'antigravity');
  assert.match(S.pack(next)['MUSE.md'], /antigravity-ide/);
  assert.throws(() => S.review(next, result(s), 'accept'));
  assert.throws(() => S.review(next, { ...result(next), step: 'store' }, 'accept'));
  assert.throws(() => S.review(next, result(next, 'blocked'), 'accept'));
  const redo = S.review(next, result(next, 'blocked'), 'revise', null, 'Check cancellation again');
  assert.match(S.pack(redo)['PRODUCT.json'], /Check cancellation again/);
  assert.equal(S.summary(redo).task, 'build');
  assert.throws(() => S.review(redo, result(next), 'accept'));
  assert.throws(() => S.review(next, { ...result(next), proof: 'secret@example.org' }, 'accept'));
});
test('Two targets require their own QA proof before manual validation and store documentation', () => {
  for (const platform of ['windows', 'android']) {
    const s = accept(start(platform)),
      report = qa(s);
    assert.equal(S.summary(s).task, 'verify');
    assert.ok(
      S.pack(s)['CHECK.mjs'].includes(
        platform === 'windows' ? 'flutter build windows --debug' : 'flutter build apk --debug'
      )
    );
    assert.throws(() => S.review(s, result(s), 'accept'));
    for (const bad of [
      { ticket: 'other' },
      { platform: 'other' },
      { runs: [] },
      { runs: report.runs.map((r) => ({ ...r, exit: 1 })) }
    ]) {
      assert.throws(() => S.review(s, result(s), 'accept', { ...report, ...bad }));
    }
    const trial = S.review(s, result(s), 'accept', report);
    assert.equal(S.summary(trial).agent, 'muse');
    assert.equal(S.summary(S.review(trial, result(trial), 'back')).task, 'build');
    const store = accept(trial);
    assert.equal(S.summary(store).task, 'store');
    assert.match(S.pack(store)['TASK.md'], /No real customer data/);
    const done = accept(store);
    assert.equal(S.summary(done).task, 'complete');
    assert.throws(() => S.pack(done));
    assert.throws(() => S.normalize({ ...store, log: [store.log.at(-1)] }));
  }
});
test('Generated task package is standard ZIP. QA script fails closed when app directory is absent', async (t) => {
  const dir = sandbox(t),
    s = accept(start('android')),
    files = S.pack(s);
  const file = join(dir, 'task.zip');
  writeFileSync(file, new Uint8Array(await zip(files).arrayBuffer()));
  const r = spawnSync(
    process.platform === 'win32' ? 'python' : 'python3',
    [
      '-B',
      '-c',
      'import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None and "CHECK.mjs" in z.namelist() and len(z.namelist())==7; z.read("PRODUCT.json").decode("utf-8")',
      file
    ],
    { encoding: 'utf8' }
  );
  assert.equal(r.status, 0, r.stderr);
  assert.throws(() => zip({ '../a': 'bad' }));
  const script = join(dir, 'CHECK.mjs');
  writeFileSync(script, files['CHECK.mjs']);
  const check = spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8' });
  assert.notEqual(check.status, 0);
  const report = JSON.parse(readFileSync(join(dir, 'QA.json'), 'utf8'));
  assert.equal(report.ticket, s.ticket);
  assert.throws(() => S.review(s, result(s), 'accept', report));
});

test('CLI isolates private state, exports a portable HTML and refuses to overwrite or skip ahead', async (t) => {
  const cli = (...args) =>
    runCli(['app-studio', ...args], {
      open: () => {
        throw Error('sqlite_not_expected');
      }
    });
  const dir = sandbox(t),
    file = join(dir, 'data.json'),
    out = join(dir, 'private'),
    res = join(dir, 'result.json');
  const d = fixture();
  d.studies[0].name = '</script><img onerror=bad>';
  writeFileSync(file, JSON.stringify(d));
  const args = ['--file', file, '--out', out];
  const { json } = await cli(...args);
  assert.equal(json.ok, true);
  assert.equal((await cli(...args)).json.error, 'EEXIST');
  assert.ok(existsSync(join(out, 'handoff', 'AGENTS.md')));
  assert.equal(readdirSync(join(out, 'handoff')).length, 6);
  const session = join(out, 'session.private.json'),
    s = JSON.parse(readFileSync(session, 'utf8'));
  const html = dashboard(s);
  assert.doesNotMatch(html, /<script src|<link rel="stylesheet"|<img onerror/);
  assert.equal(s.ticket, json.ticket);
  writeFileSync(res, JSON.stringify(result(s)));
  const review = ['--session', session, '--result', res, '--decision', 'accept', '--out', join(dir, 'next')];
  const after = await cli(...review);
  assert.equal(after.json.canCode, false);
  assert.equal(after.json.handoff, null);
  assert.equal(existsSync(join(dir, 'next', 'handoff')), false);
  assert.equal((await cli('--session', session, '--approve')).exitCode, 1);
  assert.equal((await cli('--doctor')).json.ok, true);
  assert.ok((await cli('--repos')).json.repos.every((x) => /^[\da-f]{40}$/.test(x.sha)));
});
test('MCP previews a plan without executing or embedding private records', async () => {
  const dispatch = createMcpDispatcher({});
  const call = async (args) =>
    (
      await dispatch({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'plan_app_handoff', arguments: args }
      })
    ).result;
  const first = await call({ data: fixture(), agent: 'codex' });
  assert.equal(first.isError, false);
  const parsed = JSON.parse(first.content[0].text);
  assert.equal(parsed.task, 'plan');
  assert.equal(parsed.canCode, false);
  assert.doesNotMatch(first.content[0].text, /private response/);
  assert.equal((await call({ data: fixture(), approve: true })).isError, true);
  assert.equal((await call({ data: fixture(), demo: true })).isError, true);
});

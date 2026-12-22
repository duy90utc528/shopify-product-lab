import { marketReview } from '../test-support/gap-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { rmSync, copyFileSync, existsSync, mkdtempSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import Lab from '../core.js';
import Opportunity from '../opportunity-core.js';
import { plannerWebFixture } from '../test-support/planner-web.mjs';
import { loadPlannerCapture } from '../scripts/planner-capture.mjs';
import { migrations } from '../scripts/build-worker.mjs';

const launcher = fileURLToPath(new URL('../scripts/preview-worker.mjs', import.meta.url));
const restore = fileURLToPath(new URL('../scripts/restore-local.mjs', import.meta.url));
const checkPlanner = fileURLToPath(new URL('../scripts/planner-capture.mjs', import.meta.url));

async function unusedPort() {
  const probe = createServer();
  probe.listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  await new Promise((resolve, reject) => probe.close(err => err ? reject(err) : resolve()));
  return port;
}

function launchLocal(directory, port, captureFile, nodeFlags = []) {
  const env = { ...process.env, ONELAB_LOCAL_DATA_DIR: directory };
  delete env.ONELAB_PLANNER_CURL_FILE;
  if (captureFile) env.ONELAB_PLANNER_CURL_FILE = captureFile;
  const child = spawn(process.execPath, [...nodeFlags, launcher, '--persistent', '--port', String(port)],
    { env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  child.stderr.resume();
  const output = createInterface({ input: child.stdout });
  const waitForLine = matchLine => {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => failure(Error('Timed out waiting for a OneLab response.')), 20000);
      const stop = () => failure(Error('Local workspace stopped before returning a response.'));
      function cleanup() {
        clearTimeout(timer);
        output.off('line', line);
        child.off('error', failure);
        child.off('exit', stop);
      }
      function failure(error) { cleanup(); reject(error); }
      function line(text) {
        const match = matchLine(text);
        if (!match) return;
        cleanup();
        resolve(match);
      }
      output.on('line', line);
      child.once('error', failure);
      child.once('exit', stop);
    });
  };
  const nextLink = () => waitForLine(text => /^Open this session in your browser: (http:\/\/127\.0\.0\.1:\d+\/_local\/open#[a-f0-9]{64})$/.exec(text))
    .then(match => new URL(match[1]));
  const ready = nextLink();
  const renew = () => {
    const issued = nextLink();
    child.stdin.write('\n');
    return issued;
  };
  const reloadPlanner = () => {
    const updated = waitForLine(text => /^Keyword Planner (?:file read|could not read|needs|is waiting)\b/.exec(text));
    child.stdin.write('r\n');
    return updated;
  };
  const stop = async () => {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'exit');
    child.kill();
    await exited;
  };
  return { ready, renew, reloadPlanner, stop };
}

function redeem(link, origin = link.origin) {
  return fetch(link.origin + link.pathname, { method: 'POST', headers: { origin, authorization: 'Bearer ' + link.hash.slice(1) } });
}

function request(link, path, cookie, body, instance) {
  const headers = cookie ? { cookie } : {};
  if (body) Object.assign(headers, { origin: link.origin, 'Content-Type': 'application/json' });
  if (instance) headers['x-onelab-workspace-instance'] = instance;
  return fetch(link.origin + path, { redirect: 'manual', headers, ...(body ? { method: 'PUT', body: JSON.stringify(body) } : {}) });
}

test('local workspace restarts and restores an authenticated online snapshot into a separate folder', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'onelab-local-test-'));
  const recovered = join(directory, 'recovered');
  const port = await unusedPort();
  const running = [];
  try {
    const unusableCapture = join(directory, 'invalid-planner.txt');
    writeFileSync(unusableCapture, 'Invalid local setting for the smoke test');
    const start = (folder = directory, capture) => { const server = launchLocal(folder, port, capture); running.push(server); return server; };
    const first = start(directory, unusableCapture), originalLink = await first.ready;
    const link = await first.renew();
    assert.notEqual(link.href, originalLink.href);
    assert.equal((await redeem(originalLink)).status, 403);
    const anonymous = await fetch(link.origin + '/api/workspace', { headers: { 'oai-authenticated-user-id': 'spoof' } });
    assert.equal(anonymous.status, 401);
    assert.equal((await request(link, '/', null)).headers.get('location'), '/_local/open');
    assert.equal((await redeem(link, 'https://other.example')).status, 403);
    const hello = await redeem(link);
    assert.equal(hello.status, 204);
    const header = hello.headers.get('set-cookie');
    assert.ok(header?.includes('HttpOnly') && header.includes('SameSite=Strict'));
    const cookie = header.split(';', 1)[0];
    assert.equal((await redeem(link)).status, 403);
    assert.equal((await request(link, '/_local/open', cookie)).headers.get('location'), '/#');
    const unsignedCapabilities = await request(link, '/api/research/capabilities');
    assert.equal(unsignedCapabilities.status, 401);
    assert.equal(unsignedCapabilities.headers.get('x-onelab-planner-config'), null);
    const caps = await request(link, '/api/research/capabilities', cookie);
    assert.equal(caps.headers.get('x-onelab-planner-config'), 'capture_format');
    assert.equal((await caps.json()).google_planner_web, false);
    const { url, form, cookie: fakeGoogleCookie, xsrf, buildVersion } = JSON.parse(plannerWebFixture());
    const capture = [`curl --url ^"${url.replaceAll('&', '^&')}^"`, `  --cookie ^"${fakeGoogleCookie}^"`,
      `  --header ^"x-framework-xsrf-token: ${xsrf}^"`, `  --header ^"build-version: ${buildVersion}^"`,
      `  --data-raw ^"${form.replaceAll('&', '^&')}^"`].join(' ^\r\n');
    const bash = ["curl '"+url+"'", "  --data-raw '"+form+"'", "  -H 'build-version: "+buildVersion+"'",
      "  -H 'x-framework-xsrf-token: "+xsrf+"'", "  -H 'Cookie: "+fakeGoogleCookie+"'"].join(' \\\n');
    writeFileSync(unusableCapture, capture);
    const cmdDecoded=loadPlannerCapture(unusableCapture);
    assert.equal(cmdDecoded.status,'loaded');
    const reloadUrl=link.origin+'/_local/planner/reload';
    const reloadHeaders={origin:link.origin,cookie};
    assert.equal((await fetch(reloadUrl,{method:'POST',headers:{origin:link.origin}})).status,401);
    assert.equal((await request(link,'/_local/planner/reload',cookie)).status,405);
    assert.equal((await fetch(reloadUrl,{method:'POST',headers:{...reloadHeaders,origin:'https://other.example'}})).status,403);
    assert.equal((await fetch(reloadUrl+'?path=other',{method:'POST',headers:reloadHeaders})).status,400);
    assert.equal((await fetch(reloadUrl,{method:'POST',headers:reloadHeaders,body:'{}'})).status,400);
    const beforeReload=await request(link,'/api/research/capabilities',cookie);
    assert.equal(beforeReload.headers.get('x-onelab-planner-config'),'capture_format');
    const loaded=await fetch(reloadUrl,{method:'POST',headers:reloadHeaders});
    assert.equal(loaded.status,200);
    assert.match(loaded.headers.get('cache-control'),/\bno-store\b/);
    assert.equal(loaded.headers.get('x-onelab-planner-config'), 'loaded');
    const capabilities = await loaded.text();
    assert.equal(JSON.parse(capabilities).google_planner_web, true);
    assert.ok(!capabilities.includes(fakeGoogleCookie) && !capabilities.includes(xsrf));
    assert.equal((await request(link,'/api/research/capabilities',cookie)).headers.get('x-onelab-planner-config'),'loaded');
    writeFileSync(unusableCapture,bash);
    assert.deepEqual(loadPlannerCapture(unusableCapture),cmdDecoded);
    const diagnostic=spawnSync(process.execPath,[checkPlanner,unusableCapture],{encoding:'utf8',windowsHide:true});
    assert.equal(diagnostic.status,0);
    assert.match(diagnostic.stdout,/file read/);
    for(const value of [url,form,fakeGoogleCookie,xsrf,buildVersion]){
      assert.ok(!diagnostic.stdout.includes(value)&&!diagnostic.stderr.includes(value));
    }
    const bashReload=await fetch(reloadUrl,{method:'POST',headers:reloadHeaders});
    assert.equal(bashReload.headers.get('x-onelab-planner-config'),'loaded');
    for (const [replacement, reason] of [
      [capture.replace('BatchService/Batch','BatchService/Get'), 'wrong_endpoint'],
      [capture.replaceAll('2840','2704'), 'wrong_scope'],
      [")]}'\n{\"2\":[]}", 'response_body'],
      [capture+'\n'+bash, 'multiple_requests'],
      ['Replacement file is invalid', 'capture_format']
    ]) {
      writeFileSync(unusableCapture, replacement);
      await first.reloadPlanner();
      const rejected = await request(link, '/api/research/capabilities', cookie);
      assert.equal(rejected.headers.get('x-onelab-planner-config'), reason);
      assert.equal((await rejected.json()).google_planner_web, false);
    }
    const reopen = await first.renew();
    assert.equal((await redeem(reopen)).status, 204);
    const loadedWorkspace = await request(link, '/api/workspace', cookie);
    assert.equal(loadedWorkspace.status, 200);
    const instance = loadedWorkspace.headers.get('x-onelab-workspace-instance');
    assert.match(instance, /^[a-f0-9]{48}$/);
    assert.equal((await request(link, '/api/workspace', cookie)).headers.get('x-onelab-workspace-instance'), instance);
    assert.equal((await request(link, '/workspace-instance.js')).status, 303);
    const instanceScript = await request(link, '/workspace-instance.js', cookie);
    assert.equal(instanceScript.status, 200);
    assert.equal(instanceScript.headers.get('cache-control'), 'no-store');
    assert.equal(await instanceScript.text(), 'globalThis.OneLabLocalWorkspace = ' + JSON.stringify(instance) + ';');
    assert.equal((await fetch(link.origin+'/api/workspace',{method:'PUT',headers:{origin:link.origin,cookie}})).status,412);
    const installUrl=link.origin+'/_local/planner/install';
    const upload={...reloadHeaders,'content-type':'application/octet-stream','x-onelab-workspace-instance':instance};
    const uploadPlanner=(body,headers=upload,path=installUrl)=>fetch(path,{method:'POST',headers,body});
    assert.equal((await uploadPlanner(capture,{origin:link.origin})).status,401);
    assert.equal((await uploadPlanner(capture,{...upload,origin:'https://other.example'})).status,403);
    assert.equal((await uploadPlanner(capture,{...upload,'x-onelab-workspace-instance':'previous'})).status,412);
    assert.equal((await uploadPlanner(capture,upload,installUrl+'?path=other')).status,400);
    assert.equal((await uploadPlanner(capture,{...upload,'content-type':'text/plain'})).status,415);
    assert.equal((await uploadPlanner(Buffer.alloc(90003))).status,400);
    const uploaded=await uploadPlanner(Buffer.from('\uFEFF'+capture,'utf16le'));
    assert.equal(uploaded.status,200);
    assert.equal(uploaded.headers.get('x-onelab-planner-config'),'loaded');
    assert.match(uploaded.headers.get('cache-control'),/no-store/);
    assert.ok(!(await uploaded.text()).includes(fakeGoogleCookie));
    assert.deepEqual(loadPlannerCapture(unusableCapture),cmdDecoded);
    for(const [input,reason] of [[")]}'\n{}",'response_body'],[capture.replace('BatchService/Batch','BatchService/Get'),'wrong_endpoint']]){
      const invalid=await uploadPlanner(input);
      assert.equal(invalid.status,422);
      assert.deepEqual(await invalid.json(),{error:reason});
      assert.deepEqual(loadPlannerCapture(unusableCapture),cmdDecoded);
    }
    assert.equal((await request(link,'/api/research/capabilities',cookie)).headers.get('x-onelab-planner-config'),'loaded');

    const browserUpload = await uploadPlanner(plannerWebFixture('2704'));
    assert.equal(browserUpload.status, 200);
    const browserCapture = JSON.parse(loadPlannerCapture(unusableCapture).session);
    const browserBatch = JSON.parse(new URLSearchParams(browserCapture.form).get('__ar'));
    for (const part of browserBatch['2']) {
      const filters = JSON.parse(part)['2']['2'];
      const scope = Object.fromEntries(filters.filter(filter => filter['1'] !== 'keyword_seed')
        .map(filter => [filter['1'], filter['4'][0]['3']]));
      assert.deepEqual(scope, { language: '1000', locations: '2840', network: '1' });
    }

    const p = Lab.draftProduct('Local towel rack', 'LOCAL-01');
    const state = { schema: 'onelab/v1', demo: false, active: p.id, products: [p] };
    const saved = await request(link, '/api/workspace', cookie, { revision: 0, state }, instance);
    assert.equal(saved.status, 200);
    const id = '00000000-0000-4000-8000-000000000999';
    const casePath = '/api/opportunities/' + id;
    const savedCase = await request(link, casePath, cookie, { revision: 0, data: { ...Opportunity.defaults(), title: 'Persistent case' } }, instance);
    assert.equal(savedCase.status, 201);
    const readOn='2026-11-30',keyword='towel rack';
    const captured={capture:{readOn,report:{kind:'google_ads_web_ideas',market:'US',language:'en',network:'GOOGLE_SEARCH',keyword,
      period:['2026-10','2026-10'],rows:[{keyword,monthlyVolume:0,competitionCode:null}]}},receivedAt:readOn+'T10:00:00.000Z'};
    const savedReading=await fetch(link.origin+'/api/planner-reports',{method:'POST',headers:{origin:link.origin,cookie,
      'content-type':'application/json','x-onelab-workspace-instance':instance},
      body:JSON.stringify(captured)});
    assert.equal(savedReading.status,201);
    const reportPath='/api/planner-reports/'+(await savedReading.json()).id;
    const discovery={schema:'onelab-discovery/v1',mode:'live',market:'US',topic:keyword,selected:null,manual:[],
      reports:[{provider:'dataforseo_ideas',platform:'google',market:'US',runAt:readOn,rows:[{keyword,volume:0}]}]};
    const savedDiscovery=await fetch(link.origin+'/api/discovery-workspaces',{method:'POST',headers:{origin:link.origin,cookie,
      'content-type':'application/json','x-onelab-workspace-instance':instance},body:JSON.stringify(discovery)});
    assert.equal(savedDiscovery.status,201);
    const discoveryPath='/api/discovery-workspaces/'+(await savedDiscovery.json()).id;
    const backupUrl = link.origin + '/_local/backup';
    assert.equal((await fetch(backupUrl, { method: 'POST', headers: { origin: link.origin } })).status, 401);
    assert.equal((await request(link, '/_local/backup', cookie)).status, 405);
    assert.equal((await fetch(backupUrl, { method: 'POST', headers: { origin: 'https://other.example', cookie } })).status, 403);
    assert.equal((await fetch(backupUrl, { method: 'POST', headers: { origin: link.origin, cookie } })).status, 412);
    const backup = await fetch(backupUrl, { method: 'POST', headers: { origin: link.origin, cookie, 'x-onelab-workspace-instance': instance } });
    assert.equal(backup.status, 200);
    assert.equal(backup.headers.get('cache-control'), 'no-store');
    assert.match(backup.headers.get('content-disposition'), /attachment; filename="onelab-workspace-.*\.sqlite"/);
    const copy = join(directory, 'download.sqlite');
    writeFileSync(copy, Buffer.from(await backup.arrayBuffer()));
    p.buyer = 'New notes entered after the backup';
    assert.equal((await request(link, '/api/workspace', cookie, { revision: 1, state }, instance)).status, 200);
    await first.stop();

    const second = start(), freshLink = await second.ready;
    assert.equal((await request(freshLink, '/api/workspace', cookie)).status, 401);
    const session = await redeem(freshLink);
    assert.equal(session.status, 204);
    const freshCookie = session.headers.get('set-cookie').split(';', 1)[0];
    const unconfigured = await request(freshLink, '/api/research/capabilities', freshCookie);
    assert.equal(unconfigured.headers.get('x-onelab-planner-config'), 'missing');
    const installSource = join(directory,'Google Ads capture.txt');
    writeFileSync(installSource,Buffer.from('\ufeff'+capture,'utf16le'));
    const installEnv={...process.env,ONELAB_LOCAL_DATA_DIR:directory};
    delete installEnv.ONELAB_PLANNER_CURL_FILE;
    const install = (extra=[],env=installEnv) => spawnSync(process.execPath,[checkPlanner,'--install',installSource,...extra],
      {env,encoding:'utf8',windowsHide:true});
    const installed=install();
    assert.equal(installed.status,0);
    assert.match(installed.stdout,/file installed/);
    for(const value of [url,form,fakeGoogleCookie,xsrf,buildVersion]){
      assert.ok(!installed.stdout.includes(value)&&!installed.stderr.includes(value));
    }
    const captureDestination=join(directory,'planner-capture.txt');
    assert.deepEqual(loadPlannerCapture(captureDestination),cmdDecoded);
    assert.match(install().stdout,/already installed/);
    writeFileSync(installSource,capture.replaceAll('2840','2704'));
    const invalidInstall=install(['--replace']);
    assert.equal(invalidInstall.status,1);
    assert.match(invalidInstall.stderr,/United States/);
    assert.deepEqual(loadPlannerCapture(captureDestination),cmdDecoded);
    const replacement=capture.replace(fakeGoogleCookie,fakeGoogleCookie+'-refresh');
    writeFileSync(installSource,replacement);
    const refused=install();
    assert.equal(refused.status,1);
    assert.match(refused.stderr,/--replace/);
    assert.deepEqual(loadPlannerCapture(captureDestination),cmdDecoded);
    assert.equal(install(['--replace']).status,0);
    const replacementDecoded=loadPlannerCapture(installSource);
    assert.deepEqual(loadPlannerCapture(captureDestination),replacementDecoded);
    const customDestination=join(directory,'Custom Planner.txt');
    const customInstallEnv={...installEnv,ONELAB_PLANNER_CURL_FILE:customDestination};
    assert.equal(install([],customInstallEnv).status,0);
    assert.deepEqual(loadPlannerCapture(customDestination),replacementDecoded);
    assert.equal(readdirSync(directory).some(name=>name.startsWith('.onelab-planner-')),false);
    await second.reloadPlanner();
    const defaultFile = await request(freshLink, '/api/research/capabilities', freshCookie);
    assert.equal(defaultFile.headers.get('x-onelab-planner-config'), 'loaded');
    assert.equal((await defaultFile.json()).google_planner_web, true);
    const workspace = await request(freshLink, '/api/workspace', freshCookie);
    assert.equal(workspace.headers.get('x-onelab-storage'), 'local-sqlite');
    const restartedInstance = workspace.headers.get('x-onelab-workspace-instance');
    assert.match(restartedInstance, /^[a-f0-9]{48}$/);
    assert.notEqual(restartedInstance, instance);
    for (const [method, path] of [
      ['PUT', casePath], ['PUT', '/api/opportunities/sample-decision'],
      ['POST', '/api/planner-reports'], ['POST', '/api/planner-reports/transfer'], ['DELETE', reportPath],
      ['POST', '/api/discovery-workspaces'], ['DELETE', discoveryPath],
    ]) {
      const stale = await fetch(freshLink.origin+path, { method, headers: {
        origin:freshLink.origin, cookie:freshCookie, 'x-onelab-workspace-instance':instance,
      } });
      assert.equal(stale.status, 412);
      assert.deepEqual(await stale.json(), {error:'workspace_instance_changed'});
    }
    const dto = await workspace.json();
    assert.equal(dto.revision, 2);
    assert.equal(dto.state.products[0].sku, 'LOCAL-01');
    assert.equal(dto.state.products[0].buyer, p.buyer);
    const history = await (await request(freshLink, '/api/history', freshCookie)).json();
    assert.equal(history.events[0].revision, 2);
    const dossier = await (await request(freshLink, casePath, freshCookie)).json();
    assert.equal(dossier.data.title, 'Persistent case');
    assert.equal(dossier.history[0].revision, 1);
    assert.deepEqual(await (await request(freshLink,reportPath,freshCookie)).json(),captured);
    assert.deepEqual((await (await request(freshLink,discoveryPath,freshCookie)).json()).workspace,discovery);
    await second.stop();

    const restoreTo = (file, folder) => spawnSync(process.execPath, [restore, file, folder], { encoding: 'utf8', windowsHide: true });
    assert.equal(restoreTo(copy, directory).status, 1);
    const invalid = join(directory, 'invalid.sqlite');
    writeFileSync(invalid, 'not a database');
    assert.equal(restoreTo(invalid, recovered).status, 1);
    assert.equal(existsSync(recovered), false);
    const wrongSchema = join(directory, 'other-schema.sqlite');
    copyFileSync(copy, wrongSchema);
    const edited = new DatabaseSync(wrongSchema);
    try { edited.exec('CREATE TABLE sqliteXextra (name TEXT)'); } finally { edited.close(); }
    assert.equal(restoreTo(wrongSchema, recovered).status, 1);
    assert.equal(existsSync(recovered), false);
    const recoveredRun = restoreTo(copy, recovered);
    assert.equal(recoveredRun.status, 0, recoveredRun.stderr);
    const third = start(recovered), recoveredLink = await third.ready;
    const recoveredSession = await redeem(recoveredLink);
    const recoveredCookie = recoveredSession.headers.get('set-cookie').split(';', 1)[0];
    const oldDto = await (await request(recoveredLink, '/api/workspace', recoveredCookie)).json();
    assert.equal(oldDto.revision, 1);
    assert.equal(oldDto.state.products[0].sku, 'LOCAL-01');
    assert.equal(oldDto.state.products[0].buyer, '');
    const oldHistory = await (await request(recoveredLink, '/api/history', recoveredCookie)).json();
    assert.equal(oldHistory.events[0].revision, 1);
    const oldDossier = await (await request(recoveredLink, casePath, recoveredCookie)).json();
    assert.equal(oldDossier.data.title, 'Persistent case');
    assert.equal(oldDossier.history[0].revision, 1);
    assert.deepEqual(await (await request(recoveredLink,reportPath,recoveredCookie)).json(),captured);
    assert.deepEqual((await (await request(recoveredLink,discoveryPath,recoveredCookie)).json()).workspace,discovery);
  } finally {
    await Promise.all(running.map(server => server.stop()));
    for (const target of [recovered, directory]) {
      if (!existsSync(target)) continue;
      for (const name of readdirSync(target)) unlinkSync(join(target, name));
      rmdirSync(target);
    }
  }
});

test('restoring a previous OneLab backup applies the new schema before the first launch', t => {
  const folder = mkdtempSync(join(tmpdir(), 'onelab-restore-old-'));
  const source = join(folder, 'before-retry-after.sqlite');
  const destination = join(folder, 'recovered');
  t.after(() => {
    if (existsSync(destination)) {
      for (const name of readdirSync(destination)) unlinkSync(join(destination, name));
      rmdirSync(destination);
    }
    if (existsSync(source)) unlinkSync(source);
    rmdirSync(folder);
  });
  const db = new DatabaseSync(source);
  try {
    db.exec('CREATE TABLE onelab_local_migrations (name TEXT PRIMARY KEY NOT NULL, checksum TEXT NOT NULL)');
    const record = db.prepare('INSERT INTO onelab_local_migrations (name, checksum) VALUES (?, ?)');
    for (const [name, sql] of migrations()) {
      if (name==='0014_google_planner_retry_after.sql') break;
      db.exec(sql);
      record.run(name,createHash('sha256').update(sql.replace(/\r\n/g,'\n')).digest('hex'));
    }
    db.exec("INSERT INTO google_planner_web_limits VALUES ('google_planner_web','2026-12-16',2,1797379200000)");
  } finally { db.close(); }
  const result = spawnSync(process.execPath, [restore, source, destination], { encoding: 'utf8', windowsHide: true });
  assert.equal(result.status, 0, result.stderr);
  const original = new DatabaseSync(source, { readOnly: true });
  const recovered = new DatabaseSync(join(destination,'workspace.sqlite'), { readOnly: true });
  try {
    assert.throws(() => original.prepare('SELECT upstream_retry_ms FROM google_planner_web_limits'), /no such column/);
    const limit=recovered.prepare('SELECT * FROM google_planner_web_limits').get();
    assert.equal(limit.attempts,2);
    assert.equal(limit.last_run_ms,1797379200000);
    assert.equal(limit.upstream_retry_ms,0);
    assert.ok(recovered.prepare('SELECT name FROM onelab_local_migrations WHERE name=?').get('0014_google_planner_retry_after.sql'));
  } finally { original.close(); recovered.close(); }
});

test('An occupied port refuses startup before creating the requested workspace', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'onelab-port-test-'));
  const requested = join(directory, 'new-workspace');
  const probe = createServer();
  try {
    probe.listen(0, '127.0.0.1');
    await once(probe, 'listening');
    const port = String(probe.address().port);
    const env = { ...process.env, ONELAB_LOCAL_DATA_DIR: requested };
    delete env.ONELAB_PLANNER_CURL_FILE;
    const result = spawnSync(process.execPath, [launcher, '--persistent', '--port', port],
      { env, encoding: 'utf8', windowsHide: true, timeout: 20000 });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /already in use/);
    assert.equal(existsSync(requested), false);
  } finally {
    probe.close();
    rmdirSync(directory);
  }
});

test('loopback Planner reports when the current session was accepted or rejected', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'onelab-planner-health-'));
  const fixturePath = join(directory, 'planner-health.txt');
  const { url, form, cookie: fakeCookie, xsrf, buildVersion } = JSON.parse(plannerWebFixture());
  const capture = [`curl --url ^"${url.replaceAll('&', '^&')}^"`, `  --cookie ^"${fakeCookie}^"`,
    `  --header ^"x-framework-xsrf-token: ${xsrf}^"`, `  --header ^"build-version: ${buildVersion}^"`,
    `  --data-raw ^"${form.replaceAll('&', '^&')}^"`].join(' ^\r\n');
  writeFileSync(fixturePath, capture);
  const frame=JSON.stringify({'1':{'3':{'1':16,'2':'Synthetic rejection'}}});
  const batchError=")]}'\n"+JSON.stringify({'2':[frame,frame]});
  const table=JSON.stringify({'1':{'3':{'1':0}},'2':{'1':[{'1':'slim towel rack','1000':20}]}});
  const chart=JSON.stringify({'1':{'3':{'1':0}}});
  const batchOk=")]}'\n"+JSON.stringify({'2':[table,chart]});
  const mock = `const realNow = Date.now;
    let offset = 0, calls = 0;
    Date.now = () => realNow() + offset;
    globalThis.fetch = async () => {
      offset += 11000;
      calls++;
      if (calls === 1) return new Response(${JSON.stringify(batchError)});
      if (calls === 2) return new Response(${JSON.stringify(batchOk)});
      return new Response('', { status: 503 });
    };`;
  const local = launchLocal(directory, await unusedPort(), fixturePath, ['--import', 'data:text/javascript,' + encodeURIComponent(mock)]);
  try {
    const link = await local.ready;
    const cookie = (await redeem(link)).headers.get('set-cookie').split(';', 1)[0];
    const base = { origin: link.origin, cookie };
    const lookup = () => fetch(link.origin + '/api/research/query', { method:'POST',
      headers:{ ...base, 'Content-Type':'application/json' },
      body:JSON.stringify({ provider:'google_planner_web', keyword:'slim towel rack' }) });
    const reload = () => fetch(link.origin + '/_local/planner/reload', { method:'POST', headers:base });
    const capabilities = () => request(link, '/api/research/capabilities', cookie);
    const checkedAt = response => response.headers.get('x-onelab-planner-checked-at');
    const initial = await capabilities();
    assert.equal(initial.headers.get('x-onelab-planner-status'), 'unverified');
    assert.equal(checkedAt(initial), null);
    const rejection = await lookup();
    assert.equal((await rejection.json()).error, 'provider_auth_failed');
    const rejectedAt = checkedAt(rejection);
    assert.equal(new Date(rejectedAt).toISOString(), rejectedAt);
    const failed = await capabilities();
    assert.equal(failed.headers.get('x-onelab-planner-status'), 'rejected');
    assert.equal(checkedAt(failed), rejectedAt);
    const same = await reload();
    assert.equal(same.headers.get('x-onelab-planner-status'), 'rejected');
    const blocked = await lookup();
    assert.equal((await blocked.json()).error, 'provider_auth_failed');
    assert.equal(checkedAt(blocked), rejectedAt);
    const workspace=await request(link,'/api/workspace',cookie);
    const uploadHeaders={...base,'x-onelab-workspace-instance':workspace.headers.get('x-onelab-workspace-instance'),'content-type':'application/octet-stream'};
    const install=body=>fetch(link.origin+'/_local/planner/install',{method:'POST',headers:uploadHeaders,body});
    const sameUpload=await install(capture);
    assert.equal(sameUpload.headers.get('x-onelab-planner-status'),'rejected');
    const fresh = await install(capture.replace(fakeCookie, fakeCookie + '-replacement'));
    assert.equal(fresh.headers.get('x-onelab-planner-status'), 'unverified');
    assert.equal(fresh.headers.get('x-onelab-planner-config'), 'loaded');
    assert.equal(checkedAt(fresh), null);
    assert.ok(!(await fresh.text()).includes(fakeCookie));
    const accepted = await lookup();
    assert.equal(accepted.status, 200);
    assert.equal(accepted.headers.get('x-onelab-planner-status'), 'accepted');
    const acceptedAt = checkedAt(accepted);
    assert.ok(acceptedAt > rejectedAt);
    const unavailable = await lookup();
    assert.equal(unavailable.status, 502);
    assert.equal(checkedAt(unavailable), acceptedAt);
    assert.equal(checkedAt(await capabilities()), acceptedAt);
    writeFileSync(fixturePath, capture);
    const previous = await reload();
    assert.equal(previous.headers.get('x-onelab-planner-status'), 'rejected');
    assert.equal(checkedAt(previous), rejectedAt);
    const anonymous = await request(link, '/api/research/capabilities');
    assert.equal(anonymous.headers.get('x-onelab-planner-status'), null);
    assert.equal(checkedAt(anonymous), null);
  } finally {
    await local.stop();
    for (const name of readdirSync(directory)) unlinkSync(join(directory, name));
    rmdirSync(directory);
  }
});

test('local market gap endpoints enforce auth, stale revisions and the eligibility decision', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'onelab-gap-http-'));
  const server = launchLocal(folder, await unusedPort());
  try {
    const link = await server.ready;
    const cookie = (await redeem(link)).headers.get('set-cookie').split(';', 1)[0];
    const instance = (await request(link, '/api/workspace', cookie)).headers.get('x-onelab-workspace-instance');
    const post = (action, body, id = instance) => fetch(link.origin + '/_local/autopilot?action=' + action, {
      method: 'POST', body: JSON.stringify(body),
      headers: { cookie, origin: link.origin, 'content-type': 'application/json', 'x-onelab-workspace-instance': id }
    });
    const study = await (await post('discover-problems', { example: true })).json();
    assert.equal(study.run.sources.discovery.problems[0].competitors[0].source, 'walmart');
    assert.equal(study.muse[0].action, 'investigate');
    const draft = await (await post('propose-solution', {
      runId: study.run.runId, problemId: 'movement', keyword: 'snuffle mat'
    })).json();
    assert.equal(draft.candidates[0].marketGap.status, 'pending');
    assert.equal(draft.muse[0].action, 'research');
    const review = marketReview(new Date().toISOString().slice(0, 10));
    const records = review.complaints.map(r => ({ ...r, problem: review.problem, segment: review.segment, keyword: 'drawer lid clips' }));
    assert.equal((await post('discover-needs', { records }, 'outdated')).status, 412);
    const start = await (await post('discover-needs', { records })).json();
    assert.equal(start.run.summary.counts.pending, 1);
    const ref = { runId: start.run.runId, candidateKey: records[0].keyword };
    assert.equal((await post('brief', ref)).status, 422);
    const input = { ...ref, review, priceUsd: 20, revision: 0 };
    const result = await (await post('review-gap', input)).json();
    assert.equal(result.card.marketGap.status, 'reject');
    assert.equal((await post('review-gap', input)).status, 409);
    const latest = await (await request(link, '/_local/autopilot', cookie)).json();
    assert.equal(latest.run.summary.counts.reject, 1);
    assert.equal((await post('promote', ref)).status, 422);
    assert.equal((await post('brief', ref)).status, 422);
  } finally {
    await server.stop();
    rmSync(folder, { recursive: true, force: true });
  }
});

// Loopback launchers are excluded from the hosted Worker bundle.
import { mkdirSync, readFileSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { compileWorker } from './build-worker.mjs';
import { localAccess } from './local-access.mjs';
import { downloadLocalBackup } from './local-backup.mjs';
import { localD1 } from './local-d1.mjs';
import { createAutopilot } from './autopilot.mjs';
import { createProductRadar } from './product-radar.mjs';
import { RADAR_BODY_BYTE_LIMIT } from './product-signals.mjs';
import { installPlannerFile, loadPlannerCapture, localDataDirectory, plannerCaptureFile, plannerFileLimit, plannerMessages } from './planner-capture.mjs';

const persistent = process.argv.includes('--persistent');
const autoOpen = process.argv.includes('--open-browser');
if (autoOpen && !persistent) throw Error('Use --open-browser with --persistent.');
const args = process.argv.slice(2).filter(arg => !['--persistent', '--open-browser'].includes(arg));
const flag = args.indexOf('--port');
const port = Number((flag >= 0 ? args[flag + 1] : args[0]) || process.env.PORT || (persistent ? 4174 : 4173));
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid port');
const address = '127.0.0.1:' + port;
const origin = 'http://' + address;
const source = Buffer.from(compileWorker()).toString('base64');
const { default: worker } = await import('data:text/javascript;base64,' + source);
const ownerEmail = 'local-owner@example.invalid';
const directory = persistent ? localDataDirectory() : null;
const capture = plannerCaptureFile(directory);
const env = { RESEARCH_OWNER_EMAIL: ownerEmail };
for (const name of [
  'YOUTUBE_API_KEY', 'FASTMOSS_API_KEY', 'EBAY_CLIENT_ID', 'EBAY_CLIENT_SECRET',
  'ONELAB_RADAR_PROXY_URL', 'WEBSHARE_API_KEY',
  'GOOGLE_ADS_CUSTOMER_ID', 'GOOGLE_ADS_LOGIN_CUSTOMER_ID',
  'GOOGLE_ADS_CLIENT_ID', 'GOOGLE_ADS_CLIENT_SECRET', 'GOOGLE_ADS_REFRESH_TOKEN'
]) {
  if (process.env[name]) env[name] = process.env[name];
}
// Explorer or an existing terminal may predate the user's local env setup.
// Skip host User Registry fallback when running an isolated test workspace (custom ONELAB_LOCAL_DATA_DIR without --open-browser).
if (persistent && process.platform === 'win32' && (autoOpen || !process.env.ONELAB_LOCAL_DATA_DIR)) {
  for (const name of ['YOUTUBE_API_KEY', 'ONELAB_RADAR_PROXY_URL', 'WEBSHARE_API_KEY']) {
    if (env[name]) continue;
    try {
      const value = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
        `[Environment]::GetEnvironmentVariable('${name}','User')`],
        {encoding: 'utf8', windowsHide: true, timeout: 5000, stdio: ['ignore', 'pipe', 'ignore']}).trim();
      if (value) env[name] = value;
    } catch { /* Other sources remain available when the setting is missing. */ }
  }
}
let plannerConfig = 'missing';
const plannerHealth = new Map();
function plannerMessage() {
  const status = env.ONELAB_LOCAL_PLANNER_HEALTH?.status;
  if (status === 'rejected') return 'Keyword Planner needs a new session file. Google rejected the loaded session.';
  if (status === 'accepted') return 'Keyword Planner file read. Google accepted the loaded session on the last successful lookup.';
  return plannerMessages[plannerConfig];
}
function loadPlanner() {
  delete env.GOOGLE_PLANNER_WEB_SESSION;
  delete env.ONELAB_LOCAL_PLANNER_HEALTH;
  const { status, session } = loadPlannerCapture(capture.path, capture.optional);
  plannerConfig = status;
  if (status !== 'loaded') return;
  env.GOOGLE_PLANNER_WEB_SESSION = session;
  const fingerprint = createHash('sha256').update(session).digest('hex');
  const health = plannerHealth.get(fingerprint) ?? { status: 'unverified' };
  plannerHealth.delete(fingerprint);
  plannerHealth.set(fingerprint, health);
  if (plannerHealth.size > 8) plannerHealth.delete(plannerHealth.keys().next().value);
  env.ONELAB_LOCAL_PLANNER_HEALTH = health;
}
loadPlanner();
const databaseFile = directory ? join(directory, 'workspace.sqlite') : ':memory:';
let DB, terminal, productRadar, autopilot;
const access = persistent ? localAccess(origin) : null;
const workspaceInstance = persistent ? randomBytes(24).toString('hex') : null;
const instanceHeader = 'x-onelab-workspace-instance';
const workspaceResponse = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const localIdentity = {'oai-authenticated-user-id': 'onelab-local-owner', 'oai-authenticated-user-email': ownerEmail};

async function radarResearch(path, query, previous = []) {
  const request = new Request(origin + '/api/research/' + path, {method: 'POST',
    headers: {...localIdentity, origin, 'content-type':'application/json'}, body: JSON.stringify(query)});
  const response = await worker.fetch(request, {...env, ONELAB_RADAR_VIDEO_IDS: previous});
  return response.json();
}

async function serveAutopilot(req, res, url) {
  const reply = (status, body) => res.writeHead(status, { ...workspaceResponse, 'Content-Type': 'application/json' })
    .end(JSON.stringify(body));
  const action = url.searchParams.get('action') || '';
  if (req.method === 'GET') {
    if (action === 'health') return reply(200, await autopilot.health());
    const runId = url.searchParams.get('runId') || null;
    const day = url.searchParams.get('day') || null;
    return reply(200, autopilot.getLatest({ runId, day }));
  }
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });
  if (req.headers.origin !== origin || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) {
    return reply(403, { error: 'origin_rejected' });
  }
  if (req.headers[instanceHeader] !== workspaceInstance) return reply(412, { error: 'workspace_instance_changed' });
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) {
    return reply(415, { error: 'invalid_content_type' });
  }
  const limit = ['attach-trends', 'discover-problems', 'discover-needs', 'review-gap'].includes(action) ? 750 * 1024 : 65536;
  const bytes = await localRequestBody(req, limit);
  if (!bytes) return reply(400, { error: 'invalid_body' });
  let body;
  try { body = JSON.parse(bytes.toString('utf8')); }
  catch { return reply(400, { error: 'invalid_json' }); }

  try {
    if (action === 'run') {
      const current = autopilot.getLatest();
      if (current.active) return reply(409, { ok: false, error: 'already_running', progress: current.progress });
      const opts = {
        trigger: 'ui',
        scopes: Array.isArray(body?.scopes) ? body.scopes : undefined,
        maxPlannerLookups: Number.isInteger(body?.maxPlannerLookups) ? body.maxPlannerLookups : 5,
        refreshYoutube: body?.refreshYoutube !== false,
        limit: Number.isInteger(body?.limit) ? body.limit : 10
      };
      if (body?.sync === true) {
        const result = await autopilot.runDaily(opts);
        return reply(result.ok ? 200 : 500, result);
      }
      autopilot.runDaily(opts).catch(() => {});
      return reply(202, { ok: true, started: true, progress: autopilot.getLatest().progress });
    }
    if (action === 'discover-problems') {
      const input = body?.example === true ? {
        topic: 'Indoor activities for dogs',
        signals: JSON.parse(readFileSync(new URL('../examples/dog-enrichment.json', import.meta.url), 'utf8'))
      } : body;
      const result = await autopilot.discoverProblems(input);
      return reply(result.ok ? 200 : 409, result);
    }
    if (action === 'propose-solution') return reply(200, autopilot.proposeSolution(body));
    if (action === 'discover-needs') return reply(200, autopilot.discoverNeeds({ records: body?.records }));
    if (action === 'review-gap') {
      const result = autopilot.reviewGap(body);
      return reply(result.ok ? 200 : result.error === 'review_revision_conflict' ? 409 : 422, result);
    }
    if (action === 'attach-trends') {
      const result = autopilot.attachTrends({
        runId: body?.runId || null,
        candidateKey: body?.candidateKey,
        csvText: typeof body?.csvText === 'string' ? body.csvText : '',
        risingText: typeof body?.risingText === 'string' ? body.risingText : '',
        property: typeof body?.property === 'string' ? body.property : 'shopping',
        priceUsd: body?.priceUsd
      });
      return reply(result.ok ? 200 : 422, result);
    }
    if (action === 'lookup-planner') {
      const result = await autopilot.lookupPlanner({
        keyword: body?.keyword,
        runId: body?.runId || null,
        candidateKey: body?.candidateKey || null
      });
      return reply(result.ok ? 200 : (result.status || 422), result);
    }
    if (action === 'save-insight') {
      const result = autopilot.saveAgentInsight({
        runId: body?.runId || null,
        candidateKey: body?.candidateKey,
        insight: body?.insight
      });
      return reply(result.ok ? 200 : 422, result);
    }
    if (action === 'brief') {
      const result = autopilot.generateBrief({
        runId: body?.runId || null,
        candidateKey: body?.candidateKey || null,
        input: body?.input || null
      });
      return reply(result.ok ? 200 : 422, result);
    }
    if (action === 'promote') {
      const result = await autopilot.createOpportunity({
        runId: body?.runId || null,
        candidateKey: body?.candidateKey,
        title: typeof body?.title === 'string' ? body.title : null,
        priceUsd: body?.priceUsd ?? null
      });
      return reply(result.ok ? 200 : (result.status || 422), result);
    }
    return reply(400, { error: 'invalid_action' });
  } catch (err) {
    return reply(422, { ok: false, error: String(err?.message || 'autopilot_error') });
  }
}

async function serveProductRadar(req, res, url) {
  const reply = (status, body) => res.writeHead(status, {...workspaceResponse, 'Content-Type':'application/json'})
    .end(JSON.stringify(body));
  const period = url.searchParams.get('days') ?? '7';
  if (!['1','7','14','30'].includes(period)) return reply(400, {error:'invalid_period'});
  if (req.method === 'GET') return reply(200, productRadar.current(Number(period)));
  if (req.method !== 'POST') return reply(405, {error:'method_not_allowed'});
  if (req.headers.origin !== origin || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin'))
    return reply(403, {error:'origin_rejected'});
  if (req.headers[instanceHeader] !== workspaceInstance) return reply(412, {error:'workspace_instance_changed'});
  const action = url.searchParams.get('action');

  const readJson = async (limit = RADAR_BODY_BYTE_LIMIT) => {
    if (!String(req.headers['content-type'] || '').startsWith('application/json')) return {status: 415, error: 'invalid_content_type'};
    const bytes = await localRequestBody(req, limit);
    if (!bytes) return {status: 400, error: 'invalid_body'};
    try { return {ok: true, data: JSON.parse(bytes.toString('utf8'))}; }
    catch { return {status: 400, error: 'invalid_json'}; }
  };

  if (action === 'cards') {
    const body = await readJson(RADAR_BODY_BYTE_LIMIT);
    if (!body.ok) return reply(body.status, {error: body.error});
    const summary = productRadar.importCards(body.data);
    if (summary.conflict) return reply(409, {error: 'batch_conflict', batchKey: summary.batchKey});
    if (!summary.ok) return reply(422, {error: summary.error || 'invalid_cards', received: summary.received, rejected: summary.rejected, reasons: summary.reasons});
    return reply(200, summary);
  }
  if (action === 'manual-watch') {
    const body = await readJson(RADAR_BODY_BYTE_LIMIT);
    if (!body.ok) return reply(body.status, {error: body.error});
    const result = productRadar.importManualWatch(body.data?.samples);
    return result.ok ? reply(200, result) : reply(422, {error: result.error});
  }
  if (action === 'import-report') {
    const body = await readJson(7 * 1024 * 1024);
    if (!body.ok) return reply(body.status, {error: body.error});
    const {fileName, sourceKind, accountKey, contentBase64} = body.data || {};
    if (typeof fileName !== 'string' || typeof contentBase64 !== 'string') return reply(400, {error: 'invalid_report'});
    const buffer = Buffer.from(contentBase64, 'base64');
    const result = productRadar.importReportBuffer({buffer, fileName, sourceKind, accountKey: accountKey || 'owner', importMode: 'manual'});
    return result.ok ? reply(200, result) : reply(422, result);
  }
  if (action === 'freeze-cohort') {
    const body = await readJson(4096);
    if (!body.ok) return reply(body.status, {error: body.error});
    const {cohortId, source, sector} = body.data || {};
    if (typeof cohortId !== 'string' || !/^[\w.-]{1,64}$/.test(cohortId) || !['shop','tiktok'].includes(source)) {
      return reply(400, {error: 'invalid_cohort'});
    }
    const result = productRadar.freezeCohort({cohortId, source, sector: sector || null});
    return result.ok ? reply(200, result) : reply(409, result);
  }
  if (action === 'source-policy') {
    const body = await readJson(1024);
    if (!body.ok) return reply(body.status, {error: body.error});
    const result = productRadar.setSourcePolicy(body.data || {});
    if (!result.ok) return reply(400, {error: result.error});
    return reply(200, productRadar.current(Number(period)));
  }
  if (action === 'chrome-start') {
    const body = await readJson(4096);
    if (!body.ok) return reply(body.status, {error: body.error});
    const result = productRadar.startChromeSession({
      workspaceInstance, tabOrigin: origin,
      sources: Array.isArray(body.data?.sources) ? body.data.sources : ['shop', 'tiktok'],
      sectorList: Array.isArray(body.data?.sectors) ? body.data.sectors : undefined
    });
    if (!result.ok) return reply(result.error === 'already_running' ? 409 : 403, result);
    return reply(200, result);
  }
  if (action === 'chrome-next') {
    const body = await readJson(4096);
    if (!body.ok) return reply(body.status, {error: body.error});
    const result = productRadar.nextChromeJob({
      runId: body.data?.runId, sessionId: body.data?.sessionId,
      workspaceInstance, tabOrigin: origin
    });
    return result.ok ? reply(200, result) : reply(result.status || 400, {error: result.error});
  }
  if (action === 'chrome-report') {
    const body = await readJson(RADAR_BODY_BYTE_LIMIT);
    if (!body.ok) return reply(body.status, {error: body.error});
    const result = productRadar.reportChromeJob({
      ...body.data, workspaceInstance, tabOrigin: origin
    });
    return result.ok ? reply(200, result) : reply(result.status || 422, {error: result.error, reasons: result.reasons});
  }
  if (action === 'chrome-finish') {
    const body = await readJson(4096);
    if (!body.ok) return reply(body.status, {error: body.error});
    const result = productRadar.finishChromeSession({
      runId: body.data?.runId, sessionId: body.data?.sessionId,
      status: body.data?.status || 'cancelled', reason: body.data?.reason || null,
      workspaceInstance, tabOrigin: origin
    });
    return result.ok ? reply(200, result) : reply(result.status || 400, {error: result.error});
  }

  if (req.headers['transfer-encoding'] || Number(req.headers['content-length'] ?? 0) !== 0 ||
      !['scan','browser','enable','disable','cancel'].includes(action)) return reply(400, {error:'invalid_query'});
  if (action === 'enable' || action === 'disable') productRadar.enable(action === 'enable');
  else if (action === 'cancel') productRadar.cancel();
  else if (!productRadar.start(action)) return reply(409, {error:'already_running'});
  return reply(200, productRadar.current(Number(period)));
}

function writesWorkspaceData(path, method) {
  if (method === 'PUT' && path === '/api/workspace') return true;
  if (method === 'PUT' && (path === '/api/opportunities' || path.startsWith('/api/opportunities/'))) return true;
  return (method === 'POST' || method === 'DELETE') &&
    (path === '/api/planner-reports' || path.startsWith('/api/planner-reports/') ||
     path === '/api/discovery-workspaces' || path.startsWith('/api/discovery-workspaces/'));
}

function openBrowser(url) {
  const windows = process.platform === 'win32';
  const program = windows ? 'powershell.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const args = windows ? ['-NoProfile', '-NonInteractive', '-Command', 'Start-Process -FilePath $env:ONELAB_BROWSER_URL'] : [url];
  const child = spawn(program, args, { env: { ...process.env, ONELAB_BROWSER_URL: url }, stdio: 'ignore', windowsHide: true });
  const fallback = () => console.warn('Cannot open the browser automatically. Use the session link above.');
  child.once('error', fallback);
  child.once('exit', code => { if (code !== 0) fallback(); });
}
function launchSession() {
  const link = access.issueLaunch();
  console.log('Open this session in your browser: ' + link);
  if (autoOpen) openBrowser(link);
}
async function localRequestBody(req, limit = plannerFileLimit) {
  const length = Number(req.headers['content-length']);
  if (!Number.isSafeInteger(length) || length < 1 || length > limit || req.headers['transfer-encoding']) return null;
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > length) return null;
    chunks.push(chunk);
  }
  return size === length ? Buffer.concat(chunks, size) : null;
}
const server = createServer(async (req, res) => {
  try {
    if (req.headers.host !== address || !req.url.startsWith('/') || req.url.startsWith('//')) {
      res.writeHead(403).end();
      return;
    }
    const url = new URL(req.url, origin);
    if (url.origin !== origin) {
      res.writeHead(403).end();
      return;
    }
    if (access && !access.handle(req, res, url)) return;
    if (access && url.pathname === '/_local/product-radar') {
      await serveProductRadar(req, res, url);
      return;
    }
    if (access && url.pathname === '/_local/autopilot') {
      await serveAutopilot(req, res, url);
      return;
    }
    if (access && url.pathname === '/workspace-instance.js' && req.method === 'GET') {
      res.writeHead(200, { ...workspaceResponse, 'Content-Type': 'text/javascript; charset=utf-8' })
        .end('globalThis.OneLabLocalWorkspace = ' + JSON.stringify(workspaceInstance) + ';');
      return;
    }
    if (access && url.pathname === '/_local/backup') {
      await downloadLocalBackup(req, res, url, origin, DB, directory, req.headers[instanceHeader] === workspaceInstance);
      return;
    }
    if (access && writesWorkspaceData(url.pathname, req.method) && req.headers[instanceHeader] !== workspaceInstance) {
      res.writeHead(412, { ...workspaceResponse, 'Content-Type': 'application/json' })
        .end('{"error":"workspace_instance_changed"}');
      return;
    }
    const reloadPlanner = access && url.pathname === '/_local/planner/reload';
    const installPlanner = access && url.pathname === '/_local/planner/install';
    const updatePlanner = reloadPlanner || installPlanner;
    if (updatePlanner) {
      const responseHeaders = workspaceResponse;
      if (req.method !== 'POST') {
        res.writeHead(405, { ...responseHeaders, Allow: 'POST' }).end();
        return;
      }
      if (req.headers.origin !== origin || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) {
        res.writeHead(403, responseHeaders).end();
        return;
      }
      if (url.search || (reloadPlanner && (req.headers['transfer-encoding'] || Number(req.headers['content-length'] ?? 0) !== 0))) {
        res.writeHead(400, responseHeaders).end();
        return;
      }
      if (installPlanner) {
        const fail = (status, error) => res.writeHead(status, { ...responseHeaders, 'Content-Type': 'application/json' }).end(JSON.stringify({ error }));
        if (req.headers[instanceHeader] !== workspaceInstance) {
          fail(412, 'workspace_instance_changed');
          return;
        }
        if (req.headers['content-type'] !== 'application/octet-stream') {
          fail(415, 'capture_format');
          return;
        }
        const bytes = await localRequestBody(req);
        if (!bytes) {
          fail(400, 'unreadable');
          return;
        }
        const status = installPlannerFile(bytes, capture.path);
        if (!['installed', 'already_installed'].includes(status)) {
          fail(422, status);
          return;
        }
      }
      loadPlanner();
    }
    const headers = new Headers(req.headers);
    headers.set('oai-authenticated-user-id', persistent ? 'onelab-local-owner' : 'synthetic-local-preview');
    headers.set('oai-authenticated-user-email', ownerEmail);
    const init = { method: updatePlanner ? 'GET' : req.method, headers };
    if (['PUT', 'POST'].includes(init.method)) Object.assign(init, { body: req, duplex: 'half' });
    const request = new Request(updatePlanner ? new URL('/api/research/capabilities', origin) : url, init);
    const response = await worker.fetch(request, { ...env });
    const outputHeaders = Object.fromEntries(response.headers);
    if (persistent && req.method === 'GET' && url.pathname === '/api/workspace' && response.ok) {
      outputHeaders['x-onelab-storage'] = 'local-sqlite';
      outputHeaders[instanceHeader] = workspaceInstance;
    }
    if (updatePlanner || (persistent && (
      req.method === 'GET' && url.pathname === '/api/research/capabilities' ||
      req.method === 'POST' && url.pathname === '/api/research/query'
    ))) {
      outputHeaders['x-onelab-planner-config'] = plannerConfig;
      const health = env.ONELAB_LOCAL_PLANNER_HEALTH;
      if (health) outputHeaders['x-onelab-planner-status'] = health.status;
      if (health?.checkedAt) outputHeaders['x-onelab-planner-checked-at'] = health.checkedAt;
    }
    res.writeHead(response.status, outputHeaders);
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(400).end();
  }
});
server.on('close', () => { terminal?.close(); productRadar?.close(); DB?.close(); });
server.on('error', error => {
  if (error.code === 'EADDRINUSE') console.error('Port ' + port + ' is already in use. Return to the running OneLab window or choose another port.');
  else console.error('Cannot start the loopback server.');
  process.exitCode = 1;
});
if (persistent) {
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close());
}
server.listen(port, '127.0.0.1', () => {
  try {
    if (directory) mkdirSync(directory, { recursive: true, mode: 0o700 });
    DB = localD1(databaseFile);
    env.DB = DB;
    if (persistent) {
      const disabledSources = (process.env.ONELAB_RADAR_DISABLED_SOURCES || '')
        .split(',').map(s => s.trim()).filter(Boolean);
      const allowEnv = (process.env.ONELAB_RADAR_ALLOW_SOURCES || '')
        .split(',').map(s => s.trim()).filter(Boolean);
      let permissions = null;
      if (allowEnv.length) {
        const allowedSet = new Set(allowEnv);
        permissions = {
          shop: allowedSet.has('shop') ? 'allowed' : 'unknown',
          tiktok: allowedSet.has('tiktok') ? 'allowed' : 'unknown'
        };
      }
      const sourceModes = {};
      for (const pair of (process.env.ONELAB_RADAR_SOURCE_MODES || '').split(',').map(s => s.trim()).filter(Boolean)) {
        const [k, v] = pair.split('=');
        if (k && ['http_html', 'playwright'].includes(v)) sourceModes[k] = v;
      }
      productRadar = createProductRadar({
        db: DB, directory, research: radarResearch, permissions, disabledSources, sourceModes,
        proxyUrl: env.ONELAB_RADAR_PROXY_URL || '',
        webshareApiKey: env.WEBSHARE_API_KEY || ''
      });
      autopilot = createAutopilot({
        db: DB,
        worker,
        env,
        origin,
        databaseFile,
        reloadPlanner: loadPlanner,
        getPlannerInfo: () => ({
          status: env.ONELAB_LOCAL_PLANNER_HEALTH?.status || plannerConfig,
          configured: !!env.GOOGLE_PLANNER_WEB_SESSION,
          message: plannerMessage()
        })
      });
    }
  } catch (error) {
    console.error('Cannot open the OneLab database. ' + error.message);
    process.exitCode = 1;
    server.close();
    return;
  }
  if (access) {
    console.log('OneLab workspace: ' + databaseFile);
    console.log(plannerMessage());
    console.log('Press Enter for a fresh browser link, r then Enter to reload the Planner file, or q then Enter to stop.');
    launchSession();
    terminal = createInterface({ input: process.stdin });
    terminal.on('line', line => {
      const command = line.trim().toLowerCase();
      if (command === 'q') server.close();
      else if (command === 'r') {
        loadPlanner();
        console.log(plannerMessage());
      }
      else if (!command) launchSession();
    });
  }
  else console.log(origin + ' • local preview • volatile SQLite');
});

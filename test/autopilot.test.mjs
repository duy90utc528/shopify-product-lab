import { marketReview } from '../test-support/gap-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import AutopilotCore from '../autopilot-core.js';
import { compileWorker } from '../scripts/build-worker.mjs';
import { copyLocalSnapshot, localD1 } from '../scripts/local-d1.mjs';
import { createAutopilot } from '../scripts/autopilot.mjs';
import { createMcpDispatcher, MCP_TOOLS } from '../scripts/onelab-mcp.mjs';
import { runCli } from '../scripts/onelab-cli.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const compiled = compileWorker();
const realWorker = (await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'))).default;

function sampleTrendsCsv(term = 'reusable pet hair roller', mode = 'alive') {
  const start = Date.UTC(2026, 0, 4); // Sunday 2026-01-04
  const lines = ['Category: All categories', '', `Week,${term}: (United States)`];
  for (let i = 0; i < 48; i++) {
    const day = new Date(start + i * 7 * 86400000).toISOString().slice(0, 10);
    let val = 42;
    if (mode === 'alive' && i >= 44) val = 68;
    else if (mode === 'cooling' && i >= 44) val = 18;
    else if (mode === 'spike') val = i === 46 ? 95 : 10;
    lines.push(`${day},${val}`);
  }
  return lines.join('\n');
}

function makeMockWorker(db, { plannerMode = 'ok' } = {}) {
  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      if (url.pathname === '/api/research/capabilities') {
        return new Response(JSON.stringify({
          youtube: true,
          google_trending: true,
          google_planner: false,
          google_planner_web: plannerMode !== 'missing'
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url.pathname === '/api/research/community-issues') {
        return new Response(JSON.stringify({
          provider: 'lifehacks_community',
          scope: 'home_storage',
          rows: [{
            id: 'food-boxes',
            name: 'Hộp và nắp đựng đồ ăn khó sắp xếp',
            seed: 'food container lid organizer',
            idea: 'So sánh khay chia nắp theo cỡ.',
            count: 5,
            age: { recent90: 2, prior90: 2, older: 1 },
            sources: ['lifehacks', 'diy'],
            evidence: { experienceCue: 2, purchaseCue: 1 },
            examples: [{ site: 'lifehacks', questionId: '1001', createdAt: '2026-11-20', tags: ['experienceCue'] }]
          }],
          shortlist: [{
            id: 'lid-divider',
            theme: 'food-boxes',
            name: 'Khay chia nắp hộp',
            keyword: 'food container lid organizer',
            check: 'Cất nắp riêng theo cỡ.',
            mentions: 5,
            statedSignals: 3,
            recent: 2,
            sourceCount: 2,
            sources: [
              { site: 'lifehacks', questionId: '1001', createdAt: '2026-11-20', tags: ['experienceCue'] },
              { site: 'diy', questionId: '2002', createdAt: '2026-11-25', tags: ['purchaseCue'] }
            ]
          }]
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url.pathname === '/api/research/catalog') {
        const body = await request.json();
        const rows = body.scope === 'pet_accessories'
          ? [{ id: '6385', name: 'Lược chải lông', seed: 'reusable pet hair roller', path: 'Animals > Pet Supplies' }]
          : [{ id: '8058', name: 'Khay chia ngăn kéo', seed: 'adjustable drawer dividers', path: 'Home > Storage' }];
        return new Response(JSON.stringify({ provider: 'google_taxonomy', scope: body.scope, rows }), {
          status: 200, headers: { 'content-type': 'application/json' }
        });
      }
      if (url.pathname === '/api/research/query') {
        const body = await request.json();
        if (body.provider === 'youtube') {
          return new Response(JSON.stringify({
            rows: [
              { videoId: 'vid00000001', url: 'https://www.youtube.com/watch?v=vid00000001', channelId: 'UC1111111111111111111111', title: 'Best food container lid organizer Amazon finds', channel: 'HomeClipA', views: 75000, comments: 42, publishedAt: '2026-12-10T10:00:00Z' },
              { videoId: 'vid00000002', url: 'https://www.youtube.com/watch?v=vid00000002', channelId: 'UC2222222222222222222222', title: 'Food container lid organizer kitchen hack review', channel: 'HomeClipB', views: 42000, comments: 19, publishedAt: '2026-12-12T10:00:00Z' },
              { videoId: 'vid00000003', url: 'https://www.youtube.com/watch?v=vid00000003', channelId: 'UC3333333333333333333333', title: 'Reusable pet hair roller sofa test', channel: 'PetClipA', views: 88000, comments: 55, publishedAt: '2026-12-14T10:00:00Z' }
            ]
          }), { status: 200, headers: { 'content-type': 'application/json' } });
        }
        if (body.provider === 'google_trending') {
          return new Response(JSON.stringify({
            kind: 'google_trending_now_rss',
            market: 'US',
            keyword: body.keyword,
            fetchedAt: '2026-12-17T08:00:00Z',
            topicsChecked: 20,
            status: 'not_in_snapshot'
          }), { status: 200, headers: { 'content-type': 'application/json' } });
        }
        if (body.provider === 'google_planner_web') {
          if (plannerMode === 'rejected') {
            return new Response(JSON.stringify({ error: 'provider_auth_failed' }), {
              status: 502, headers: { 'content-type': 'application/json' }
            });
          }
          return new Response(JSON.stringify({
            kind: 'google_ads_web_ideas',
            market: 'US',
            keyword: body.keyword,
            period: ['2026-06', '2026-11'],
            rows: [
              {
                keyword: body.keyword,
                monthlyVolume: 880,
                competitionCode: 'MEDIUM',
                monthly: [
                  { month: '2026-06', volume: 820 }, { month: '2026-07', volume: 860 },
                  { month: '2026-08', volume: 900 }, { month: '2026-09', volume: 880 },
                  { month: '2026-10', volume: 910 }, { month: '2026-11', volume: 940 }
                ]
              },
              { keyword: body.keyword + ' for drawer', monthlyVolume: 320 },
              { keyword: 'best ' + body.keyword, monthlyVolume: 260 },
              { keyword: body.keyword + ' adjustable', monthlyVolume: 170 },
              { keyword: body.keyword + ' kitchen', monthlyVolume: 140 },
              { keyword: body.keyword + ' small space', monthlyVolume: 90 }
            ]
          }), { status: 200, headers: { 'content-type': 'application/json' } });
        }
      }
      // Delegate opportunities & everything else to the real compiled Worker + SQLite DB!
      return realWorker.fetch(request, { ...env, DB: db });
    }
  };
}

test('AutopilotCore merges variants, scores transparently, and lowers confidence when sources are missing', () => {
  const candidates = AutopilotCore.extractCandidates({
    communityReports: [{
      scope: 'pet_hair_cleanup',
      rows: [{ id: 'fur-upholstery', name: 'Lông thú bám ghế sofa', seed: 'pet hair remover for upholstery', idea: 'Test trên sofa vải', count: 4, age: { recent90: 2 }, sources: ['pets', 'lifehacks'], evidence: { experienceCue: 2, purchaseCue: 1 }, examples: [{ site: 'pets', questionId: '301', createdAt: '2026-12-01', tags: ['experienceCue'] }] }],
      shortlist: [{ id: 'fabric-fur-roller', theme: 'fur-upholstery', name: 'Con lăn lấy lông', keyword: 'reusable pet hair roller', check: 'Mở khoang đổ lông', mentions: 4, statedSignals: 2, recent: 2, sourceCount: 2, sources: [{ site: 'pets', questionId: '301', createdAt: '2026-12-01', tags: ['experienceCue'] }] }]
    }],
    youtubeVideos: [
      { videoId: 'a1', title: 'Pet hair roller for couch demo', url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', channel: 'Chan1', views: 60000, publishedAt: '2026-12-10T00:00:00Z', productSeed: 'pet hair roller for couch' },
      { videoId: 'a2', title: 'Reusable pet hair roller test', url: 'https://www.youtube.com/watch?v=bbbbbbbbbbb', channel: 'Chan2', views: 50000, publishedAt: '2026-12-12T00:00:00Z', productSeed: 'reusable pet hair roller' }
    ],
    radarGroups: [{
      name: 'reusable pet hair roller',
      items: [{ source: 'youtube', external_id: 'a3', title: 'Pet hair roller rug test', url: 'https://www.youtube.com/watch?v=ccccccccccc', creator: 'Chan3', counter: 120000, publishedAt: '2026-12-15T00:00:00Z' }]
    }],
    nowMs: Date.parse('2026-12-17T00:00:00Z')
  });

  // Alias merge: "pet hair remover for upholstery", "pet hair roller for couch", and "reusable pet hair roller" become 1 card.
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].candidateKey, 'reusable pet hair roller');
  assert.equal(candidates[0].videos.find(v => v.id === 'a3')?.views, 120000);

  // Without Planner or Trends CSV -> demand = 0/30, trends = 0/15, confidence = medium, verdict = need_demand
  const rankedNoPlanner = AutopilotCore.rankCandidates(candidates);
  const card = rankedNoPlanner[0];
  assert.equal(card.breakdown.demand.score, 0);
  assert.equal(card.breakdown.demand.available, false);
  assert.equal(card.breakdown.trends.score, 0);
  assert.equal(card.confidence, 'medium');
  assert.equal(card.verdict, 'need_demand');
  assert.ok(card.marketingInsights.visualHooks.length === 3);
  assert.ok(card.marketingInsights.channelPriority.length === 4);

  // Add Planner US niche volume (720/mo, 6 steady months, 5 ideas) + Trends alive + $29 retail price -> high signal confidence only.
  const planner = AutopilotCore.normalizePlannerEvidence('reusable pet hair roller', {
    rows: [
      { keyword: 'reusable pet hair roller', monthlyVolume: 720, monthly: [1, 2, 3, 4, 5, 6].map(m => ({ month: `2026-0${m}`, volume: 700 })) },
      { keyword: 'pet hair roller couch', monthlyVolume: 300 },
      { keyword: 'pet hair roller carpet', monthlyVolume: 210 },
      { keyword: 'cat hair roller sofa', monthlyVolume: 180 },
      { keyword: 'dog hair roller bed', monthlyVolume: 150 },
      { keyword: 'washable pet hair roller', monthlyVolume: 90 }
    ]
  }, '2026-12-17');
  const updated = AutopilotCore.recomputeCard(card, {
    planner,
    trends: { verdict: 'alive', label: 'Còn sống', us: true, vsPrior: 38, vsYear: 25, reasons: ['Tăng >10%'] },
    priceUsd: 29
  });
  assert.equal(updated.breakdown.demand.score, 30);
  assert.equal(updated.breakdown.trends.score, 15);
  assert.equal(updated.breakdown.organicFit.score, 15);
  assert.equal(updated.confidence, 'high');
  assert.equal(updated.verdict, 'check_more');
  assert.equal(updated.marketGap.status, 'pending');
  assert.equal(updated.marketGap.score, null);
  assert.ok(updated.score >= 85);
});

test('AutopilotCore rejects restricted categories and secrets in Muse agent insight writeback', () => {
  const risky = AutopilotCore.scoreCandidate({
    candidateKey: 'vitamin sleep gummy supplement',
    productName: 'Sleep Gummy',
    primaryKeyword: 'vitamin sleep gummy supplement',
    sector: 'general',
    pains: [], painThemes: [], painSites: [], videos: [], distinctChannels: 0, taxonomy: [], radarBonus: []
  });
  assert.equal(risky.breakdown.organicFit.restricted, true);
  assert.equal(risky.breakdown.organicFit.score, 0);
  assert.equal(risky.verdict, 'skip');

  assert.throws(() => AutopilotCore.normalizeAgentInsight({ executiveTake: 'Contact me at leak@example.com' }), /sensitive_data/);
  assert.throws(() => AutopilotCore.normalizeAgentInsight({ executiveTake: 'Bearer sk-proj-abcdefghijklmnop12345' }), /sensitive_data/);
  assert.throws(() => AutopilotCore.normalizeAgentInsight({}), /empty_agent_insight/);

  const ok = AutopilotCore.normalizeAgentInsight({
    agentName: 'Muse Spark',
    executiveTake: 'Đánh thẳng nhóm chủ nuôi mèo ở chung cư.',
    hooks: ['Watch this pull hidden cat hair out of a clean-looking couch.'],
    scripts: [{ channel: 'Facebook Reels', title: 'Sofa Reveal', hook: 'Look closely', body: 'Roll 3 times and open chamber', cta: 'Link in bio' }]
  });
  assert.equal(ok.agentName, 'Muse Spark');
  assert.equal(ok.scripts.length, 1);
});

test('Migration 0019 passes copyLocalSnapshot verification and full Autopilot orchestrator flow works end-to-end', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'onelab-ap-test-'));
  const dbPath = join(dir, 'workspace.sqlite');
  const db = localD1(dbPath);
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  const env = { RESEARCH_OWNER_EMAIL: 'local-owner@example.invalid', YOUTUBE_API_KEY: 'test-key', GOOGLE_PLANNER_WEB_SESSION: 'session' };
  const ap = createAutopilot({
    db,
    worker: makeMockWorker(db, { plannerMode: 'ok' }),
    env,
    databaseFile: dbPath,
    now: () => Date.parse('2026-12-17T10:00:00Z'),
    sleep: async () => {}
  });

  const health = await ap.health();
  assert.equal(health.ok, true);
  assert.equal(health.sources.youtube.configured, true);

  const runRes = await ap.runDaily({ trigger: 'cli', maxPlannerLookups: 2, limit: 8 });
  assert.equal(runRes.ok, true);
  assert.ok(runRes.candidates.length >= 2);
  const top = runRes.candidates[0];
  assert.equal(top.candidateKey, 'food container lid organizer');
  assert.equal(top.breakdown.demand.available, true);
  assert.ok(top.score >= 70);

  // Attach Google Trends CSV + Rising + price -> score updates and persists
  const trendsRes = ap.attachTrends({
    runId: runRes.run.runId,
    candidateKey: top.candidateKey,
    csvText: sampleTrendsCsv('food container lid organizer', 'alive'),
    risingText: 'RISING\ntupperware lid rack, Breakout\nplastic lid holder, +350%',
    property: 'shopping',
    priceUsd: 28
  });
  assert.equal(trendsRes.ok, true);
  assert.equal(trendsRes.card.breakdown.trends.score, 15);
  assert.equal(trendsRes.card.breakdown.trends.verdict, 'alive');
  assert.equal(trendsRes.card.priceUsd, 28);

  // Muse two-way writeback
  const insightRes = ap.saveAgentInsight({
    runId: runRes.run.runId,
    candidateKey: top.candidateKey,
    insight: {
      agentName: 'Muse Spark',
      executiveTake: 'Góc mở tủ bếp nắp đổ tung tóe có tỷ lệ dừng lướt rất mạnh.',
      painAngle: 'Người nội trợ ghét mất thời gian ghép đúng nắp cho từng hộp nhựa.',
      hooks: ['Your Tupperware cabinet does not need more space — it needs this.']
    }
  });
  assert.equal(insightRes.ok, true);
  assert.equal(insightRes.card.agentInsight.agentName, 'Muse Spark');

  const ref = { runId: runRes.run.runId, candidateKey: top.candidateKey };
  assert.equal(ap.generateBrief(ref).error, 'market_gap_pending');
  assert.equal((await ap.createOpportunity(ref)).error, 'market_gap_pending');
  const reviewed = ap.reviewGap({ ...ref, review: marketReview(), revision: insightRes.card.reviewRevision });
  assert.equal(reviewed.card.marketGap.status, 'eligible');
  assert.equal(reviewed.card.verdict, 'test_now');
  assert.equal((await ap.createOpportunity({ ...ref, priceUsd: 12 })).error, 'review_price_changed');
  // Generate full Organic Brief from the scored card (including Muse painAngle)
  const briefRes = ap.generateBrief({ runId: runRes.run.runId, candidateKey: top.candidateKey });
  assert.equal(briefRes.ok, true);
  assert.ok(briefRes.markdown.includes('food container lid organizer'));
  assert.ok(briefRes.utmCsv.includes('facebook'));
  assert.ok(briefRes.shopifyCsv.includes('Handle,Title'));

  // Promote candidate into real OneLab Opportunity dossier
  const promoRes = await ap.createOpportunity({ runId: runRes.run.runId, candidateKey: top.candidateKey, priceUsd: 28 });
  assert.equal(promoRes.ok, true);
  assert.match(promoRes.id, /^[0-9a-f-]{36}$/);
  const oppList = await ap.listOpportunities();
  assert.equal(oppList.ok, true);
  assert.ok(oppList.cases.some(c => c.id === promoRes.id));

  // Verify SQLite snapshot integrity with migration 0019
  const backupFile = join(dir, 'backup-0019.sqlite');
  copyLocalSnapshot(dbPath, backupFile);
});

test('MCP dispatcher & real stdio server speak JSON-RPC 2.0 cleanly for Meta Muse', async t => {
  const db = localD1(':memory:');
  t.after(() => db.close());
  const ap = createAutopilot({
    db,
    worker: makeMockWorker(db, { plannerMode: 'rejected' }),
    env: { RESEARCH_OWNER_EMAIL: 'local-owner@example.invalid' },
    now: () => Date.parse('2026-12-17T10:00:00Z'),
    sleep: async () => {}
  });
  const dispatch = createMcpDispatcher(ap);

  const init = await dispatch({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } });
  assert.equal(init.result.serverInfo.name, 'onelab-autopilot');

  const list = await dispatch({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.equal(list.result.tools.length, MCP_TOOLS.length);
  assert.ok(list.result.tools.every(tool => typeof tool.annotations?.readOnlyHint === 'boolean'));

  const runCall = await dispatch({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'run_daily_autopilot', arguments: { maxPlannerLookups: 2, limit: 5 } } });
  assert.equal(runCall.result.isError, false);
  const parsed = JSON.parse(runCall.result.content[0].text);
  assert.equal(parsed.ok, true);
  // Gracefully handled rejected Planner -> 0/30 demand, still returned ranked candidates!
  assert.equal(parsed.run.sources.planner.status, 'auth_required');
  assert.ok(parsed.candidates.length >= 2);

  // Real child-process stdio MCP smoke test
  const dataDir = mkdtempSync(join(tmpdir(), 'onelab-mcp-stdio-'));
  t.after(() => rmSync(dataDir, { recursive: true, force: true }));
  const replies = await new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, [join(root, 'scripts/onelab-mcp.mjs')], {
      env: { ...process.env, ONELAB_LOCAL_DATA_DIR: dataDir },
      stdio: ['pipe', 'pipe', 'pipe']
    });
    let out = '', err = '';
    child.stdout.on('data', d => { out += d.toString('utf8'); });
    child.stderr.on('data', d => { err += d.toString('utf8'); });
    child.on('error', reject);
    child.on('close', code => {
      if (code !== 0) reject(Error(`MCP exit ${code}: ${err}`));
      else resolvePromise(out.trim().split('\n').map(line => JSON.parse(line)));
    });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }) + '\n');
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'check_health', arguments: {} } }) + '\n');
    child.stdin.end();
  });
  assert.equal(replies.length, 2);
  assert.equal(replies[0].id, 1);
  const healthPayload = JSON.parse(replies[1].result.content[0].text);
  assert.equal(healthPayload.ok, true);
  assert.equal(healthPayload.storage, 'local-sqlite');
});

test('JSON CLI executes doctor, run, save-insight, and markdown brief cleanly', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'onelab-cli-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const db = localD1(':memory:');
  t.after(() => db.close());

  const ap = createAutopilot({
    db,
    worker: makeMockWorker(db, { plannerMode: 'ok' }),
    env: { RESEARCH_OWNER_EMAIL: 'local-owner@example.invalid', YOUTUBE_API_KEY: 'test-key' },
    now: () => Date.parse('2026-12-17T10:00:00Z'),
    sleep: async () => {}
  });
  const open = async () => ({ autopilot: ap, close() {} });

  const help = await runCli(['help'], { open });
  assert.equal(help.exitCode, 0);
  assert.match(help.text, /OneLab Autopilot CLI/);

  const doc = await runCli(['doctor'], { open });
  assert.equal(doc.exitCode, 0);
  assert.equal(doc.json.ok, true);

  const runOut = await runCli(['run', '--planner', '1', '--limit', '5'], { open });
  assert.equal(runOut.exitCode, 0);
  const key = runOut.json.candidates[0].candidateKey;

  const insightFile = join(dir, 'muse.json');
  writeFileSync(insightFile, JSON.stringify({ agentName: 'Muse Spark', executiveTake: 'Test CLI writeback.' }));
  const saved = await runCli(['save-insight', '--candidate', key, '--file', insightFile], { open });
  assert.equal(saved.exitCode, 0);
  assert.equal(saved.json.card.agentInsight.executiveTake, 'Test CLI writeback.');

  const blocked = await runCli(['brief', '--candidate', key], { open });
  assert.equal(blocked.exitCode, 1);
  const reviewFile = join(dir, 'review.json'), csv = join(dir, 'trends.csv');
  writeFileSync(reviewFile, JSON.stringify(marketReview()));
  writeFileSync(csv, sampleTrendsCsv(key));
  const review = await runCli(['review-gap', '--candidate', key, '--run-id', runOut.json.run.runId,
    '--revision', '0', '--file', reviewFile, '--price', '29'], { open });
  assert.equal(review.json.card.marketGap.status, 'pending');
  const tr = await runCli(['attach-trends', '--candidate', key, '--csv', csv], { open });
  assert.equal(tr.json.card.marketGap.status, 'eligible');
  const md = await runCli(['brief', '--candidate', key, '--format', 'markdown'], { open });
  assert.equal(md.exitCode, 0);
  assert.match(md.text, /Organic Brief|Shopify/i);
});

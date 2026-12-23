// Multi-source Daily Autopilot orchestrator shared by the loopback UI server, MCP server, and JSON CLI.
// Zero runtime npm dependencies: uses Node >=22.13 built-ins + OneLab's existing worker/research/D1 modules.
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import AutopilotCore from '../autopilot-core.js';
import { discoverMarket, museQueue } from './market-discovery.mjs';
import Gap from '../market-gap.js';
import OrganicBrief from '../organic-brief.js';
import Opportunity from '../opportunity-core.js';
import Trends from '../research-trends.js';
import { compileWorker } from './build-worker.mjs';
import { localD1 } from './local-d1.mjs';
import { loadPlannerCapture, localDataDirectory, plannerCaptureFile, plannerMessages } from './planner-capture.mjs';
import { productName, sectors, summarize } from './product-signals.mjs';
import { createRadarStore } from './radar-store.mjs';

const OWNER_ID = 'onelab-local-owner';
const OWNER_EMAIL = 'local-owner@example.invalid';
const DEFAULT_ORIGIN = 'http://127.0.0.1:4174';
const DAY_MS = 86400000;
const LOCAL_IDENTITY = Object.freeze({
  'oai-authenticated-user-id': OWNER_ID,
  'oai-authenticated-user-email': OWNER_EMAIL
});

function sha256Hex(text) {
  return createHash('sha256').update(text).digest('hex');
}

function isoDay(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

function loadLocalEnv() {
  const env = { RESEARCH_OWNER_EMAIL: OWNER_EMAIL };
  const names = [
    'YOUTUBE_API_KEY', 'FASTMOSS_API_KEY', 'EBAY_CLIENT_ID', 'EBAY_CLIENT_SECRET',
    'ONELAB_RADAR_PROXY_URL', 'WEBSHARE_API_KEY',
    'GOOGLE_ADS_CUSTOMER_ID', 'GOOGLE_ADS_LOGIN_CUSTOMER_ID',
    'GOOGLE_ADS_CLIENT_ID', 'GOOGLE_ADS_CLIENT_SECRET', 'GOOGLE_ADS_REFRESH_TOKEN'
  ];
  for (const name of names) {
    if (process.env[name]) env[name] = process.env[name];
  }
  if (process.platform === 'win32' && !process.env.ONELAB_LOCAL_DATA_DIR) {
    for (const name of ['YOUTUBE_API_KEY', 'ONELAB_RADAR_PROXY_URL', 'WEBSHARE_API_KEY']) {
      if (env[name]) continue;
      try {
        const value = execFileSync('powershell.exe', [
          '-NoProfile', '-NonInteractive', '-Command',
          `[Environment]::GetEnvironmentVariable('${name}','User')`
        ], { encoding: 'utf8', windowsHide: true, timeout: 4000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
        if (value) env[name] = value;
      } catch { /* Optional Windows user env fallback. */ }
    }
  }
  return env;
}

export function createAutopilot({
  db,
  worker,
  env,
  origin = DEFAULT_ORIGIN,
  databaseFile = ':memory:',
  reloadPlanner = null,
  getPlannerInfo = null,
  now = () => Date.now(),
  sleep = ms => delay(ms)
}) {
  const ownerHash = sha256Hex(OWNER_ID);
  const store = createRadarStore(db, { now });

  // Recover any stale running rows left over from a previous crash/restart.
  try {
    db.prepare(
      "UPDATE autopilot_runs SET status='failed', finished_at=?, error_message='interrupted_before_finish' WHERE status='running'"
    ).bind(now()).run();
  } catch { /* Table exists after migration 0019. */ }

  let marketBusy = false;
  let activeRun = null;
  let activeProgress = null;

  async function callWorker(path, { method = 'GET', body = null, extraEnv = null } = {}) {
    const headers = new Headers(LOCAL_IDENTITY);
    if (method !== 'GET') {
      headers.set('origin', origin);
      headers.set('content-type', 'application/json; charset=utf-8');
    }
    const init = { method, headers };
    if (body !== null) init.body = JSON.stringify(body);
    const req = new Request(origin + path, init);
    const res = await worker.fetch(req, { ...env, DB: db, ...(extraEnv || {}) });
    let data = null;
    try { data = await res.json(); } catch { data = null; }
    return { status: res.status, ok: res.ok, headers: res.headers, data };
  }

  function readSavedPlannerReports() {
    const rows = db.prepare(
      'SELECT report_id, snapshot, saved_at FROM planner_reports WHERE owner_key=? ORDER BY saved_at DESC LIMIT 60'
    ).bind(ownerHash).all().results;
    const out = [];
    for (const row of rows) {
      try { out.push(JSON.parse(row.snapshot)); } catch { /* ignore malformed row */ }
    }
    return out;
  }

  function readCachedCommunityReport(scope, maxAgeMs = 24 * 3600000) {
    const cutoff = now() - maxAgeMs;
    const rows = db.prepare(
      "SELECT sources_json FROM autopilot_runs WHERE status IN ('completed','partial') AND finished_at >= ? ORDER BY finished_at DESC LIMIT 8"
    ).bind(cutoff).all().results;
    for (const row of rows) {
      try {
        const sources = JSON.parse(row.sources_json);
        const cached = sources?.communityCache?.[scope];
        if (cached && Array.isArray(cached.rows)) return cached;
      } catch { /* continue */ }
    }
    return null;
  }

  function readRadarEvidence(days = 30) {
    const today = isoDay(now());
    const sinceDay = isoDay(now() - Math.max(days, 30) * DAY_MS);
    const { entities, links } = store.readEntitiesWithObservations({ sinceDay });
    const groups = summarize(entities, Math.min(days, 30), today, { links });

    // Also project individual YouTube entities directly with views/published/sector so
    // canonical cluster matching catches videos even when group names vary.
    const youtubeVideos = [];
    for (const e of entities) {
      if (e.source !== 'youtube') continue;
      const latest = e.observations?.[e.observations.length - 1];
      const seed = productName(e.title) || e.keyword || e.title;
      youtubeVideos.push({
        videoId: e.external_id,
        title: e.title,
        url: e.canonical_url,
        channel: e.creator_name || '',
        views: Number.isSafeInteger(latest?.exact_value) ? latest.exact_value : null,
        publishedAt: e.published_at || latest?.observed_at || '',
        sector: latest?.sector || 'general',
        productSeed: seed
      });
    }
    return { groups, youtubeVideos, entityCount: entities.length };
  }

  function plannerStatusSnapshot() {
    if (typeof getPlannerInfo === 'function') return getPlannerInfo();
    const health = env.ONELAB_LOCAL_PLANNER_HEALTH;
    const configured = !!env.GOOGLE_PLANNER_WEB_SESSION;
    const status = health?.status || (configured ? 'loaded' : 'missing');
    const message = status === 'rejected'
      ? 'Google từ chối phiên Keyword Planner hiện tại — cần kết nối lại bằng tiện ích Chrome hoặc cURL mới.'
      : status === 'accepted'
        ? 'Phiên Keyword Planner hợp lệ (Google đã chấp nhận ở lần tra gần nhất).'
        : configured
          ? 'Đã nạp tệp phiên Keyword Planner (chưa kiểm chứng với Google).'
          : 'Chưa có phiên Keyword Planner (planner-capture.txt).';
    return { status, configured, message };
  }

  async function health() {
    if (typeof reloadPlanner === 'function') reloadPlanner();
    const capsRes = await callWorker('/api/research/capabilities');
    const caps = capsRes.data || {};
    const plannerWeb = plannerStatusSnapshot();
    const cooldownSec = Number(capsRes.headers.get('x-onelab-planner-retry-after') || 0) || 0;
    const runCount = db.prepare('SELECT COUNT(*) AS n FROM autopilot_runs').bind().first()?.n ?? 0;
    const latestRun = db.prepare(
      'SELECT run_id, run_day, status, finished_at FROM autopilot_runs ORDER BY started_at DESC LIMIT 1'
    ).bind().first();
    const latestCandCount = latestRun
      ? (db.prepare('SELECT COUNT(*) AS n FROM autopilot_candidates WHERE run_id=?').bind(latestRun.run_id).first()?.n ?? 0)
      : 0;
    const ytEntities = db.prepare("SELECT COUNT(*) AS n FROM radar_entities WHERE source='youtube'").bind().first()?.n ?? 0;
    const plannerReports = db.prepare('SELECT COUNT(*) AS n FROM planner_reports WHERE owner_key=?').bind(ownerHash).first()?.n ?? 0;
    const opportunities = db.prepare('SELECT COUNT(*) AS n FROM opportunity_cases WHERE owner_key=? AND archived_at IS NULL').bind(ownerHash).first()?.n ?? 0;

    return {
      ok: true,
      nodeVersion: process.version,
      platform: process.platform,
      storage: databaseFile === ':memory:' ? 'memory-sqlite' : 'local-sqlite',
      databaseFile,
      activeRun: !!activeRun,
      sources: {
        braveSearch: { configured: !!process.env.BRAVE_SEARCH_API_KEY, optIn: true },
        youtube: { configured: !!caps.youtube, storedVideos: ytEntities },
        plannerApi: { configured: !!caps.google_planner },
        plannerWeb: {
          configured: !!caps.google_planner_web,
          status: plannerWeb.status,
          message: plannerWeb.message,
          cooldownSec
        },
        community: { available: true, network: 'Stack Exchange (lifehacks, diy, pets)' },
        taxonomy: { available: true, source: 'Google Product Taxonomy (en-US)' },
        trendingRss: { available: !!caps.google_trending, source: 'Google Trends Trending Now US RSS' }
      },
      counts: {
        autopilotRuns: runCount,
        latestRunId: latestRun?.run_id || null,
        latestRunDay: latestRun?.run_day || null,
        latestRunStatus: latestRun?.status || null,
        latestCandidateCount: latestCandCount,
        savedPlannerReports: plannerReports,
        activeOpportunities: opportunities
      }
    };
  }

  function hydrateCandidateRow(row) {
    const card = JSON.parse(row.card_json);
    if (row.trends_json) {
      const parsed = JSON.parse(row.trends_json);
      card.signals.trends = parsed.trends || null;
      card.signals.rising = parsed.rising || [];
    }
    if (row.agent_insight_json) {
      card.agentInsight = JSON.parse(row.agent_insight_json);
    }
    if (row.price_usd != null) card.priceUsd = row.price_usd;
    if (row.opportunity_id) card.opportunityId = row.opportunity_id;
    card.rank = row.rank;
    // Never trust a cached verdict (including v1 test_now). Recheck freshness on read.
    const current = AutopilotCore.recomputeCard(card, {}, isoDay(now()));
    current.reviewRevision = card.reviewRevision ?? 0;
    current.trendsUrls = AutopilotCore.googleTrendsUrls(current.primaryKeyword);
    return current;
  }

  function summarizeCards(cards) {
    const counts = { pending: 0, eligible: 0, reject: 0 };
    const confidenceCounts = { high: 0, medium: 0, low: 0 };
    for (const c of cards) {
      counts[c.marketGap.status]++;
      confidenceCounts[c.confidence]++;
    }
    return {
      returned: cards.length, confidenceCounts, counts,
      topScore: cards[0]?.marketGap.score ?? null,
      topProduct: counts.eligible ? cards[0].productName : null
    };
  }

  function persistRunCandidates(runId, cards, intake = null, previousRows = null) {
    const ts = now();
    db.transaction(() => {
      if (previousRows) {
        // Muse and the browser can write from different processes. Compare the
        // entire read set inside BEGIN IMMEDIATE before replacing the ranking.
        const current = db.prepare('SELECT card_json FROM autopilot_candidates WHERE run_id=? ORDER BY rank ASC').bind(runId).all().results;
        if (current.length !== previousRows.length || current.some((r, i) => r.card_json !== previousRows[i].card_json)) {
          throw Error('review_revision_conflict');
        }
      }
      if (intake) {
        db.prepare(`INSERT INTO autopilot_runs
          (run_id, run_day, trigger_kind, status, started_at, finished_at, sources_json, summary_json)
          VALUES (?, ?, ?, 'completed', ?, ?, ?, ?)`)
          .bind(runId, isoDay(ts), intake.discovery ? 'discovery' : 'needs', ts, ts, JSON.stringify(intake),
            JSON.stringify({ totalCandidatesEvaluated: cards.length, warnings: [] })).run();
      }
      const summary = JSON.parse(db.prepare('SELECT summary_json FROM autopilot_runs WHERE run_id=?').bind(runId).first().summary_json || '{}');
      db.prepare('UPDATE autopilot_runs SET summary_json=? WHERE run_id=?')
        .bind(JSON.stringify({ ...summary, totalCandidatesEvaluated: Math.max(summary.totalCandidatesEvaluated ?? 0, cards.length), ...summarizeCards(cards) }), runId).run();
      db.prepare('DELETE FROM autopilot_candidates WHERE run_id=?').bind(runId).run();
      const stmt = db.prepare(
        `INSERT INTO autopilot_candidates (
          run_id, candidate_key, rank, product_name, primary_keyword, sector,
          score, confidence, verdict, card_json, trends_json, agent_insight_json,
          price_usd, opportunity_id, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const card of cards) {
        const trendsBlob = card.signals?.trends || card.signals?.rising?.length
          ? JSON.stringify({ trends: card.signals.trends || null, rising: card.signals.rising || [] })
          : null;
        const agentBlob = card.agentInsight ? JSON.stringify(card.agentInsight) : null;
        stmt.bind(
          runId,
          card.candidateKey,
          card.rank,
          card.productName,
          card.primaryKeyword,
          card.sector,
          card.score,
          card.confidence,
          card.verdict,
          JSON.stringify(card),
          trendsBlob,
          agentBlob,
          card.priceUsd ?? null,
          card.opportunityId ?? null,
          ts
        ).run();
      }
    });
  }

  function readRun(runId) {
    const row = db.prepare('SELECT * FROM autopilot_runs WHERE run_id=?').bind(runId).first();
    if (!row) return null;
    const candRows = db.prepare(
      'SELECT * FROM autopilot_candidates WHERE run_id=? ORDER BY rank ASC'
    ).bind(runId).all().results;
    const candidates = candRows.map(hydrateCandidateRow).sort(AutopilotCore.compareCards);
    candidates.forEach((c, i) => { c.rank = i + 1; });
    const sources = JSON.parse(row.sources_json);
    // Strip internal communityCache from API/UI view to keep response compact.
    const { communityCache: _ignored, dailyIndex: _rawIndex, ...publicSources } = sources || {};
    let workspace;
    if (candidates.some(c => c.opportunityId)) {
      const saved = db.prepare('SELECT snapshot FROM workspaces WHERE owner_key=?').bind(ownerHash).first();
      if (saved) workspace = JSON.parse(saved.snapshot);
    }
    return {
      run: {
        runId: row.run_id,
        runDay: row.run_day,
        trigger: row.trigger_kind,
        status: row.status,
        startedAt: new Date(row.started_at).toISOString(),
        finishedAt: row.finished_at ? new Date(row.finished_at).toISOString() : null,
        sources: publicSources,
        summary: row.summary_json ? { ...JSON.parse(row.summary_json), ...summarizeCards(candidates) } : null,
        error: row.error_message || null
      },
      candidates, muse: museQueue(candidates, publicSources.discovery, workspace, isoDay(now()))
    };
  }

  function getLatest({ runId = null, day = null } = {}) {
    let targetId = runId;
    if (!targetId) {
      const row = day
        ? db.prepare('SELECT run_id FROM autopilot_runs WHERE run_day=? ORDER BY started_at DESC LIMIT 1').bind(day).first()
        : db.prepare("SELECT run_id FROM autopilot_runs WHERE status IN ('completed','partial') ORDER BY started_at DESC LIMIT 1").bind().first()
          || db.prepare('SELECT run_id FROM autopilot_runs ORDER BY started_at DESC LIMIT 1').bind().first();
      targetId = row?.run_id || null;
    }
    const recentRows = db.prepare(
      'SELECT run_id, run_day, trigger_kind, status, started_at, finished_at, summary_json FROM autopilot_runs ORDER BY started_at DESC LIMIT 10'
    ).bind().all().results;
    const recentRuns = recentRows.map(r => ({
      runId: r.run_id,
      runDay: r.run_day,
      trigger: r.trigger_kind,
      status: r.status,
      startedAt: new Date(r.started_at).toISOString(),
      finishedAt: r.finished_at ? new Date(r.finished_at).toISOString() : null,
      summary: r.summary_json ? JSON.parse(r.summary_json) : null
    }));
    const loaded = targetId ? readRun(targetId) : null;
    for (const item of recentRuns) {
      if (item.runId === targetId) item.summary = loaded?.run.summary ?? null;
      else if (item.summary && (!item.summary.counts || item.runDay !== isoDay(now()))) {
        delete item.summary.counts;
        item.summary.topProduct = item.summary.topScore = null;
      }
    }
    return {
      active: !!activeRun,
      progress: activeProgress,
      planner: plannerStatusSnapshot(),
      run: loaded?.run || null,
      candidates: loaded?.candidates || [],
      muse: loaded?.muse || [],
      searchConfigured: !!process.env.BRAVE_SEARCH_API_KEY,
      recentRuns
    };
  }

  async function runDaily({
    trigger = 'api',
    scopes = ['home_storage', 'pet_accessories', 'craft_kits'],
    maxPlannerLookups = 5,
    refreshYoutube = true,
    limit = 10,
    onProgress = null
  } = {}) {
    if (activeRun) return { ok: false, error: 'already_running', progress: activeProgress };

    const validScopes = (Array.isArray(scopes) ? scopes : ['home_storage', 'pet_accessories', 'craft_kits'])
      .filter(s => ['home_storage', 'pet_accessories', 'craft_kits'].includes(s));
    const chosenScopes = validScopes.length ? validScopes : ['home_storage', 'pet_accessories', 'craft_kits'];
    const plannerBudget = Math.max(0, Math.min(8, Number.isInteger(maxPlannerLookups) ? maxPlannerLookups : 5));
    const cardLimit = Math.max(1, Math.min(15, Number.isInteger(limit) ? limit : 10));

    const runId = 'ap_' + randomUUID().slice(0, 12);
    const startedAt = now();
    const runDay = isoDay(startedAt);
    const sources = {
      community: { status: 'pending', scopes: [], count: 0 },
      youtube: { status: 'pending', storedVideos: 0, fetchedVideos: 0 },
      taxonomy: { status: 'pending', scopes: [], count: 0 },
      trendingRss: { status: 'pending', matched: false, topicsChecked: 0 },
      planner: { status: 'pending', checked: 0, enriched: 0, reusedSaved: 0, message: '' },
      communityCache: {}
    };

    const reportStep = (stage, message) => {
      activeProgress = { runId, stage, message, updatedAt: new Date(now()).toISOString() };
      if (typeof onProgress === 'function') onProgress(activeProgress);
    };

    db.prepare(
      'INSERT INTO autopilot_runs (run_id, run_day, trigger_kind, status, started_at, sources_json) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(runId, runDay, trigger, 'running', startedAt, JSON.stringify(sources)).run();

    activeRun = runId;
    reportStep('init', 'Khởi động phiên tìm sản phẩm hôm nay…');

    try {
      if (typeof reloadPlanner === 'function') reloadPlanner();
      const caps = (await callWorker('/api/research/capabilities')).data || {};

      // 1. Existing Radar SQLite evidence (YouTube US + optional TikTok/Shop/Local Report)
      reportStep('radar', 'Đọc dữ liệu video YouTube US và Radar đang lưu trong SQLite…');
      const radarData = readRadarEvidence(30);
      const freshYoutubeVideos = [];
      sources.youtube.storedVideos = radarData.youtubeVideos.length;

      // Refresh YouTube Shorts US only for selected sectors missing fresh (<6h) data
      if (caps.youtube && refreshYoutube) {
        const sixHoursAgo = new Date(now() - 6 * 3600000).toISOString();
        const freshSectors = new Set(
          db.prepare("SELECT DISTINCT sector FROM radar_observations WHERE source='youtube' AND observed_at >= ?")
            .bind(sixHoursAgo).all().results.map(r => r.sector)
        );
        let ytCalls = 0;
        for (const sectorKey of chosenScopes) {
          if (freshSectors.has(sectorKey) || !sectors[sectorKey]) continue;
          if (ytCalls > 0) await sleep(3100);
          reportStep('youtube', `Quét YouTube Shorts US 30 ngày cho nhóm ${sectors[sectorKey].label}…`);
          const res = await callWorker('/api/research/query', {
            method: 'POST',
            body: { provider: 'youtube', keyword: sectors[sectorKey].query, videoResearch: true, discoverRecent: true }
          });
          ytCalls++;
          if (res.ok && Array.isArray(res.data?.rows)) {
            for (const row of res.data.rows) {
              freshYoutubeVideos.push({ ...row, sector: sectorKey, productSeed: productName(row.title) || row.title });
            }
          } else if (res.status === 429) {
            break;
          }
        }
        sources.youtube.fetchedVideos = freshYoutubeVideos.length;
      }
      sources.youtube.status = (radarData.youtubeVideos.length + freshYoutubeVideos.length) > 0
        ? 'ok'
        : (caps.youtube ? 'empty' : 'not_configured');

      // 2. Stack Exchange Community Issues (respect 60s policy + reuse 24h cached secondary scope)
      reportStep('community', 'Quét nỗi đau thật trên diễn đàn Stack Exchange…');
      const communityReports = [];
      const primaryCommScope = chosenScopes.includes('home_storage')
        ? 'home_storage'
        : chosenScopes.includes('pet_accessories')
          ? 'pet_hair_cleanup'
          : 'home_storage';
      const secondaryCommScope = primaryCommScope === 'home_storage' && chosenScopes.includes('pet_accessories')
        ? 'pet_hair_cleanup'
        : null;

      const commRes = await callWorker('/api/research/community-issues', {
        method: 'POST',
        body: { scope: primaryCommScope }
      });
      if (commRes.ok && commRes.data?.rows) {
        communityReports.push(commRes.data);
        sources.community.scopes.push(primaryCommScope);
        sources.communityCache[primaryCommScope] = commRes.data;
      } else {
        const cached = readCachedCommunityReport(primaryCommScope);
        if (cached) {
          communityReports.push(cached);
          sources.community.scopes.push(primaryCommScope + ' (cache 24h)');
          sources.communityCache[primaryCommScope] = cached;
        } else {
          sources.community.error = commRes.data?.error || 'unavailable';
        }
      }

      if (secondaryCommScope) {
        const cachedSec = readCachedCommunityReport(secondaryCommScope);
        if (cachedSec) {
          communityReports.push(cachedSec);
          sources.community.scopes.push(secondaryCommScope + ' (cache 24h)');
          sources.communityCache[secondaryCommScope] = cachedSec;
        }
      }
      sources.community.count = communityReports.reduce((sum, r) => sum + (r.shortlist?.length || 0) + (r.rows?.length || 0), 0);
      sources.community.status = communityReports.length ? 'ok' : 'unavailable';

      // 3. Google Product Taxonomy (en-US)
      reportStep('taxonomy', 'Đọc danh mục sản phẩm chuẩn Google Mỹ (Taxonomy en-US)…');
      const taxonomyReports = [];
      let taxCalls = 0;
      for (const scope of chosenScopes) {
        if (taxCalls > 0) await sleep(3100);
        const taxRes = await callWorker('/api/research/catalog', {
          method: 'POST',
          body: { scope }
        });
        taxCalls++;
        if (taxRes.ok && Array.isArray(taxRes.data?.rows)) {
          taxonomyReports.push(taxRes.data);
          sources.taxonomy.scopes.push(scope);
        } else if (taxRes.status === 429) {
          break;
        }
      }
      sources.taxonomy.count = taxonomyReports.reduce((sum, r) => sum + (r.rows?.length || 0), 0);
      sources.taxonomy.status = taxonomyReports.length ? 'ok' : 'unavailable';

      // 4. Saved Keyword Planner reports in SQLite
      const savedPlannerReports = readSavedPlannerReports();

      // 5. Extract & deduplicate physical product candidates
      reportStep('extract', 'Tách dạng sản phẩm vật lý, gộp trùng và đối chiếu tín hiệu…');
      const candidates = AutopilotCore.extractCandidates({
        communityReports,
        taxonomyReports,
        radarGroups: radarData.groups,
        youtubeVideos: [...radarData.youtubeVideos, ...freshYoutubeVideos],
        savedPlannerReports,
        nowMs: now()
      });

      sources.planner.reusedSaved = candidates.filter(c => c.planner?.status === 'ok').length;

      // 6. Live Google Trending Now US RSS check for top candidate
      if (caps.google_trending && candidates.length) {
        reportStep('trending_rss', 'Kiểm tra bảng Google Trending Now US RSS…');
        const trRes = await callWorker('/api/research/query', {
          method: 'POST',
          body: { provider: 'google_trending', keyword: candidates[0].primaryKeyword }
        });
        if (trRes.ok && trRes.data?.kind === 'google_trending_now_rss') {
          sources.trendingRss = {
            status: 'ok',
            matched: trRes.data.status === 'exact_title_match',
            topicsChecked: trRes.data.topicsChecked,
            fetchedAt: trRes.data.fetchedAt
          };
          candidates[0].trendingMatch = {
            matched: trRes.data.status === 'exact_title_match',
            status: trRes.data.status,
            topicsChecked: trRes.data.topicsChecked,
            fetchedAt: trRes.data.fetchedAt
          };
        } else {
          sources.trendingRss.status = trRes.data?.error || 'unavailable';
        }
      } else {
        sources.trendingRss.status = 'skipped';
      }

      // 7. Keyword Planner US enrichment for top candidates (only when configured & not rejected)
      const plannerProvider = caps.google_planner
        ? 'google_planner'
        : (caps.google_planner_web && env.ONELAB_LOCAL_PLANNER_HEALTH?.status !== 'rejected' ? 'google_planner_web' : null);

      if (!plannerProvider || plannerBudget === 0) {
        const snap = plannerStatusSnapshot();
        sources.planner.status = plannerBudget === 0 ? 'skipped' : (snap.status === 'rejected' ? 'auth_required' : 'not_configured');
        sources.planner.message = plannerBudget === 0
          ? 'Đã bỏ qua bước gọi Keyword Planner theo cấu hình lượt chạy.'
          : snap.message;
      } else {
        const toLookup = candidates.filter(c => !c.planner || c.planner.status !== 'ok').slice(0, plannerBudget);
        let checked = 0;
        let enriched = 0;
        let stopReason = '';
        for (const cand of toLookup) {
          if (checked > 0) await sleep(10500);
          reportStep('planner', `Tra Keyword Planner US (${checked + 1}/${toLookup.length}): "${cand.primaryKeyword}"…`);
          const res = await callWorker('/api/research/query', {
            method: 'POST',
            body: { provider: plannerProvider, keyword: cand.primaryKeyword }
          });
          checked++;
          if (res.ok && res.data) {
            cand.planner = AutopilotCore.normalizePlannerEvidence(cand.primaryKeyword, res.data, runDay, plannerProvider);
            if (cand.planner?.status === 'ok') enriched++;
          } else {
            const errCode = res.data?.error || 'unavailable';
            if (errCode === 'provider_auth_failed' || res.status === 429 || errCode === 'rate_limited' || errCode === 'provider_quota') {
              stopReason = errCode;
              break;
            }
          }
        }
        sources.planner.checked = checked;
        sources.planner.enriched = enriched;
        sources.planner.status = stopReason === 'provider_auth_failed'
          ? 'auth_required'
          : (enriched > 0 || sources.planner.reusedSaved > 0 ? 'ok' : (stopReason || 'empty'));
        sources.planner.message = stopReason === 'provider_auth_failed'
          ? 'Google từ chối phiên Keyword Planner khi tra cứu — cần kết nối lại bằng tiện ích Chrome hoặc cURL mới.'
          : stopReason
            ? `Dừng sớm Keyword Planner (${stopReason}) sau ${checked} lượt tra.`
            : `Đã đối chiếu Keyword Planner US cho ${checked} cụm (có số liệu: ${enriched}, tái dùng báo cáo đã lưu: ${sources.planner.reusedSaved}).`;
      }

      // 8. Final transparent 0-100 scoring, evaluation & marketing insights
      reportStep('score', 'Chấm điểm minh bạch 0–100, sinh đánh giá và marketing insight…');
      const ranked = AutopilotCore.rankCandidates(candidates, { limit: cardLimit, today: runDay }).map(card => ({
        ...card,
        trendsUrls: AutopilotCore.googleTrendsUrls(card.primaryKeyword)
      }));

      const warnings = [];
      if (sources.planner.status === 'auth_required' || sources.planner.status === 'not_configured') {
        warnings.push('Thiếu Keyword Planner Mỹ (0/30 điểm nhu cầu) — kết nối lại để mở khóa điểm đầy đủ và nâng độ tin cậy.');
      }
      if (sources.youtube.status === 'not_configured') {
        warnings.push('Chưa cấu hình YOUTUBE_API_KEY (0/20 điểm video).');
      }
      const summary = {
        totalCandidatesEvaluated: candidates.length,
        ...summarizeCards(ranked),
        warnings
      };
      const finalStatus = ranked.length > 0 && warnings.length === 0 ? 'completed' : 'partial';
      const finishedAt = now();

      persistRunCandidates(runId, ranked);
      db.prepare(
        'UPDATE autopilot_runs SET status=?, finished_at=?, sources_json=?, summary_json=? WHERE run_id=?'
      ).bind(finalStatus, finishedAt, JSON.stringify(sources), JSON.stringify(summary), runId).run();

      reportStep('done', `Hoàn tất: đã chấm điểm ${ranked.length} sản phẩm.`);
      const loaded = readRun(runId);
      return { ok: true, ...loaded };
    } catch (err) {
      db.prepare(
        'UPDATE autopilot_runs SET status=?, finished_at=?, sources_json=?, error_message=? WHERE run_id=?'
      ).bind('failed', now(), JSON.stringify(sources), String(err?.message || 'autopilot_failed').slice(0, 240), runId).run();
      return { ok: false, error: String(err?.message || 'autopilot_failed'), runId };
    } finally {
      activeRun = null;
      activeProgress = null;
    }
  }

  function resolveTarget(runId, candidateKey) {
    let rid = runId;
    if (!rid) {
      rid = db.prepare("SELECT run_id FROM autopilot_runs WHERE status IN ('completed','partial') ORDER BY started_at DESC LIMIT 1")
        .bind().first()?.run_id;
    }
    if (!rid) return null;
    const key = AutopilotCore.cleanSeedKeyword(candidateKey) || String(candidateKey || '').trim().toLowerCase();
    const row = db.prepare('SELECT * FROM autopilot_candidates WHERE run_id=? AND candidate_key=?')
      .bind(rid, key).first();
    if (!row) return null;
    return { runId: rid, row, card: hydrateCandidateRow(row) };
  }

  function rerankAndSave(runId, updatedCard, original) {
    const rows = db.prepare('SELECT * FROM autopilot_candidates WHERE run_id=? ORDER BY rank ASC').bind(runId).all().results;
    if (rows.find(r => r.candidate_key === updatedCard.candidateKey)?.card_json !== original.card_json) {
      throw Error('review_revision_conflict');
    }
    const cards = rows.map(r => r.candidate_key === updatedCard.candidateKey ? updatedCard : hydrateCandidateRow(r));
    cards.sort(AutopilotCore.compareCards);
    const ranked = cards.map((c, i) => ({ ...c, rank: i + 1, trendsUrls: AutopilotCore.googleTrendsUrls(c.primaryKeyword) }));
    persistRunCandidates(runId, ranked, null, rows);
    const finalCard = ranked.find(c => c.candidateKey === updatedCard.candidateKey);
    return { card: finalCard, candidates: ranked };
  }

  // Preserve the problem study even when it produces zero product hypotheses.
  async function discoverProblems(input) {
    if (marketBusy) return { ok: false, error: 'already_running' };
    marketBusy = true;
    try {
      const discovery = await discoverMarket(input, { today: isoDay(now()), token: process.env.BRAVE_SEARCH_API_KEY, sleep });
      const runId = 'study_' + randomUUID();
      persistRunCandidates(runId, [], { discovery });
      return { ok: true, ...readRun(runId) };
    } finally { marketBusy = false; }
  }

  function proposeSolution({ runId, problemId, keyword }) {
    if (typeof runId !== 'string' || !runId) throw Error('missing_run_id');
    const run = readRun(runId);
    const study = run?.run.sources?.discovery;
    const problem = study?.problems.find(x => x.id === problemId);
    if (!problem) throw Error('unknown_problem');
    if (typeof keyword !== 'string') throw Error('invalid_need_keyword');
    const key = AutopilotCore.cleanSeedKeyword(keyword);
    if (!key || key !== keyword.toLowerCase().trim() || AutopilotCore.hasSecret(keyword)) throw Error('invalid_need_keyword');
    if (run.candidates.some(c => c.candidateKey === key)) throw Error('duplicate_solution');
    if (run.candidates.length >= 20) throw Error('too_many_needs');
    const complaints = problem.evidence.filter(x => x.usVerified && now() - Date.parse(x.date) < (Gap.policy.problemDays + 1) * DAY_MS).map(x => ({
      note: (x.text || x.title).slice(0, 240), date: x.date, url: x.url
    }));
    const card = AutopilotCore.scoreCandidate({
      candidateKey: key, primaryKeyword: key, productName: key, sector: 'general',
      review: { segment: study.topic, problem: problem.label, complaints },
      pains: [], painSites: [], painThemes: [], videos: []
    }, 1, isoDay(now()));
    card.problemId = problem.id;
    const rows = db.prepare('SELECT * FROM autopilot_candidates WHERE run_id=? ORDER BY rank ASC').bind(runId).all().results;
    if (rows.length >= 20 || rows.some(row => row.candidate_key === key)) throw Error('review_revision_conflict');
    const cards = [...rows.map(hydrateCandidateRow), card].sort(AutopilotCore.compareCards);
    cards.forEach((c, i) => { c.rank = i + 1; });
    persistRunCandidates(runId, cards, null, rows);
    return { ok: true, ...readRun(runId) };
  }

  // One intake = one immutable set of candidate identities. No paid lookup, no
  // taxonomy whitelist and no fuzzy merging of different product variants.
  function discoverNeeds({ records }) {
    if (!Array.isArray(records) || !records.length || records.length > 200) throw Error('invalid_needs_batch');
    const groups = new Map();
    for (const row of records) {
      if (!row || typeof row.keyword !== 'string' || Object.keys(row).some(k =>
        !['keyword', 'problem', 'segment', 'note', 'date', 'url'].includes(k))) throw Error('invalid_need');
      const key = AutopilotCore.cleanSeedKeyword(row.keyword);
      if (!key || AutopilotCore.hasSecret(row.keyword) ||
          key !== row.keyword.trim().toLowerCase().replace(/\s+/g, ' ')) throw Error('invalid_need_keyword');
      const group = groups.get(key) || { problem: row.problem, segment: row.segment, complaints: [] };
      if (group.problem !== row.problem || group.segment !== row.segment) throw Error('ambiguous_need_keyword');
      group.complaints.push({ date: row.date, url: row.url, note: row.note });
      groups.set(key, group);
    }
    if (groups.size > 20) throw Error('too_many_needs');
    const inputs = Array.from(groups, ([key, review]) => ({
      candidateKey: key, primaryKeyword: key, productName: key, sector: 'general',
      review, pains: [], painSites: [], painThemes: [], videos: []
    }));
    const cards = AutopilotCore.rankCandidates(inputs, { limit: 20, today: isoDay(now()) });
    if (cards.some(c => !c.signals.review.problem || !c.signals.review.segment)) throw Error('missing_need_context');
    const runId = 'gap_' + randomUUID();
    persistRunCandidates(runId, cards, { needs: { count: records.length } });
    return { ok: true, ...readRun(runId) };
  }

  function reviewGap({ runId, candidateKey, review, priceUsd, revision }) {
    if (typeof runId !== 'string' || !runId) return { ok: false, error: 'missing_run_id' };
    const target = resolveTarget(runId, candidateKey);
    if (!target) return { ok: false, error: 'candidate_not_found' };
    if (revision !== target.card.reviewRevision) return { ok: false, error: 'review_revision_conflict' };
    if (!review) throw Error('invalid_market_review');
    if (priceUsd != null) Gap.usd(priceUsd);
    const updated = AutopilotCore.recomputeCard(target.card, { review, priceUsd }, isoDay(now()));
    updated.reviewRevision = revision + 1;
    return { ok: true, runId: target.runId, ...rerankAndSave(target.runId, updated, target.row) };
  }

  function attachTrends({ runId = null, candidateKey, csvText = '', risingText = '', property = 'shopping', priceUsd = undefined }) {
    const target = resolveTarget(runId, candidateKey);
    if (!target) return { ok: false, error: 'candidate_not_found' };

    const updates = {};
    if (csvText && String(csvText).trim()) {
      const analyzed = Trends.analyze(String(csvText), isoDay(now()));
      const want = target.card.primaryKeyword;
      const stripGeo = s => s.replace(/\s*:\s*\((?:United States|US)\)\s*$|\s+\((?:United States|US)\)\s*$/i, '').trim().toLowerCase();
      const term = analyzed.terms.find(t => stripGeo(t.label) === want);
      if (!term) return { ok: false, error: 'trend_keyword_mismatch', message: 'CSV không khớp từ khóa trên thẻ.' };
      if (!['web', 'shopping', 'youtube'].includes(property)) return { ok: false, error: 'invalid_trends_property' };
      const m = Trends.momentum(analyzed, term);
      updates.trends = {
        ...m,
        minChangePct: term.change?.[0] ?? null,
        term: stripGeo(term.label),
        property
      };
    }
    if (risingText && String(risingText).trim()) {
      const parsed = Trends.relatedQueries(String(risingText));
      updates.rising = parsed.rising;
    }
    if (priceUsd !== undefined) {
      updates.priceUsd = priceUsd === '' || priceUsd === null ? null : Gap.usd(priceUsd);
    }

    const changedPrice = updates.priceUsd !== undefined && updates.priceUsd !== target.card.priceUsd;
    if (changedPrice && target.card.signals.review.reviewedOn) {
      updates.review = { ...target.card.signals.review, reviewedOn: null };
    }
    const updated = AutopilotCore.recomputeCard(target.card, updates, isoDay(now()));
    if (changedPrice) updated.reviewRevision++;
    const saved = rerankAndSave(target.runId, updated, target.row);
    return { ok: true, runId: target.runId, ...saved };
  }

  async function lookupPlanner({ keyword, runId = null, candidateKey = null }) {
    if (candidateKey) {
      const expected = resolveTarget(runId, candidateKey);
      if (!expected || expected.card.primaryKeyword !== String(keyword || '').trim().toLowerCase()) {
        return { ok: false, error: 'planner_keyword_mismatch' };
      }
      runId = expected.runId;
    }
    if (typeof reloadPlanner === 'function') reloadPlanner();
    const caps = (await callWorker('/api/research/capabilities')).data || {};
    const provider = caps.google_planner ? 'google_planner' : (caps.google_planner_web ? 'google_planner_web' : null);
    if (!provider) return { ok: false, error: 'planner_not_configured', message: plannerStatusSnapshot().message };
    const cleanKw = String(keyword || '').trim().toLowerCase();
    if (!cleanKw) return { ok: false, error: 'invalid_keyword' };
    const res = await callWorker('/api/research/query', {
      method: 'POST',
      body: { provider, keyword: cleanKw }
    });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: res.data?.error || 'planner_failed',
        retryAfterSec: Number(res.headers.get('retry-after') || res.headers.get('x-onelab-planner-retry-after') || 0) || null
      };
    }
    const planner = AutopilotCore.normalizePlannerEvidence(cleanKw, res.data, isoDay(now()), provider);
    if (candidateKey) {
      const target = resolveTarget(runId, candidateKey);
      if (target) {
        const updated = AutopilotCore.recomputeCard(target.card, { planner }, isoDay(now()));
        const saved = rerankAndSave(target.runId, updated, target.row);
        return { ok: true, provider, planner, runId: target.runId, ...saved };
      }
    }
    return { ok: true, provider, planner };
  }

  function saveAgentInsight({ runId = null, candidateKey, insight }) {
    const target = resolveTarget(runId, candidateKey);
    if (!target) return { ok: false, error: 'candidate_not_found' };
    const normalized = AutopilotCore.normalizeAgentInsight(insight);
    const updated = AutopilotCore.recomputeCard(target.card, { agentInsight: normalized }, isoDay(now()));
    const saved = rerankAndSave(target.runId, updated, target.row);
    return { ok: true, runId: target.runId, ...saved };
  }

  function blocked(card) {
    return { ok: false, error: 'market_gap_' + card.marketGap.status, message: card.marketGap.next, marketGap: card.marketGap };
  }

  function generateBrief({ runId = null, candidateKey = null, input = null } = {}) {
    let briefInput = input;
    let card = null;
    if (candidateKey) {
      const target = resolveTarget(runId, candidateKey);
      if (!target) return { ok: false, error: 'candidate_not_found' };
      card = target.card;
      if (card.marketGap.status !== 'eligible') return blocked(card);
      briefInput = { ...card.organicBriefSeed };
      if (card.agentInsight?.painAngle) {
        briefInput.pains = [card.agentInsight.painAngle, ...(briefInput.pains || [])].slice(0, 8);
      }
    }
    if (!briefInput) return { ok: false, error: 'missing_brief_input' };
    const brief = OrganicBrief.build(briefInput);
    return {
      ok: true,
      candidateKey: card?.candidateKey || null,
      brief,
      markdown: OrganicBrief.toMarkdown(brief),
      shopifyCsv: OrganicBrief.shopifyCsv(brief),
      utmCsv: OrganicBrief.utmCsv(brief)
    };
  }

  async function listOpportunities() {
    const res = await callWorker('/api/opportunities');
    if (!res.ok) return { ok: false, error: res.data?.error || 'failed' };
    return { ok: true, cases: res.data?.cases || [], limit: res.data?.limit || 30 };
  }

  async function createOpportunity({ runId = null, candidateKey, title = null, priceUsd = null }) {
    const target = resolveTarget(runId, candidateKey);
    if (!target) return { ok: false, error: 'candidate_not_found' };
    const card = target.card;
    if (card.marketGap.status !== 'eligible') return blocked(card);
    if (priceUsd != null && priceUsd !== card.priceUsd) return { ok: false, error: 'review_price_changed' };
    if (card.opportunityId) return { ok: true, id: card.opportunityId, url: './opportunity.html?case=' + card.opportunityId, card };
    const review = card.signals.review;
    const today = isoDay(now());
    const id = randomUUID();
    const base = Opportunity.defaults();

    // Only keep URLs accepted by Opportunity.observationReference (HTTPS without query string).
    const obs = [];
    const seenUrls = new Set();
    for (const p of review.complaints.filter(x => Date.parse(today) - Date.parse(x.date) <= Gap.policy.problemDays * DAY_MS).slice(0, 4)) {
      obs.push({ ...p, kind: 'pain' });
      seenUrls.add(p.url);
    }
    for (const p of card.signals?.pains || []) {
      if (obs.length >= 4) break;
      const ref = Opportunity.observationReference(p.url);
      if (!ref || seenUrls.has(ref)) continue;
      seenUrls.add(ref);
      const d = /^\d{4}-\d{2}-\d{2}$/.test(p.createdAt || '') && p.createdAt <= today ? p.createdAt : today;
      obs.push({
        kind: 'pain',
        date: d,
        url: ref,
        note: String(p.title || card.productName).slice(0, 300)
      });
      if (obs.length >= 4) break;
    }

    const alt = review.comparisons.find(c => c.match !== 'absent' &&
      Date.parse(today) - Date.parse(c.date) <= Gap.policy.offerDays * DAY_MS);
    const data = {
      ...base,
      title: String(title || card.productName).trim().slice(0, 100),
      segment: review.segment,
      problem: review.problem,
      keyword: card.primaryKeyword,
      hypothesis: review.reason,
      gap: review.reason,
      alternative: alt?.note.slice(0, 220) || '',
      alternativeUrl: alt?.url || '',
      alternativeDate: alt?.date || '',
      supplierSku: review.sku,
      price: card.priceUsd,
      observations: obs
    };

    const res = await callWorker('/api/opportunities/' + id, {
      method: 'PUT',
      body: { revision: 0, data }
    });
    if (!res.ok) return { ok: false, status: res.status, error: res.data?.error || 'create_opportunity_failed' };

    const updatedCard = { ...card, opportunityId: id };
    const saved = rerankAndSave(target.runId, updatedCard, target.row);
    return {
      ok: true,
      id,
      url: './opportunity.html?case=' + id,
      caseData: res.data,
      card: saved.card
    };
  }

  return {
    health,
    runDaily,
    discoverProblems,
    proposeSolution,
    discoverNeeds,
    reviewGap,
    getLatest,
    attachTrends,
    lookupPlanner,
    saveAgentInsight,
    generateBrief,
    listOpportunities,
    createOpportunity
  };
}

/**
 * Opens OneLab's persistent local SQLite + compiled Worker directly (no HTTP server required).
 * Used by scripts/onelab-cli.mjs and scripts/onelab-mcp.mjs inside Muse's Linux VM or on Windows.
 */
export async function openLocalAutopilot({ dataDir = null, memory = false } = {}) {
  const directory = memory ? null : (dataDir || localDataDirectory());
  if (directory) mkdirSync(directory, { recursive: true, mode: 0o700 });
  const databaseFile = directory ? join(directory, 'workspace.sqlite') : ':memory:';
  const db = localD1(databaseFile);
  const env = loadLocalEnv();
  env.DB = db;

  const capture = plannerCaptureFile(directory);
  let plannerConfig = 'missing';
  const plannerHealthMap = new Map();

  function reloadPlanner() {
    delete env.GOOGLE_PLANNER_WEB_SESSION;
    delete env.ONELAB_LOCAL_PLANNER_HEALTH;
    const loaded = loadPlannerCapture(capture.path, capture.optional);
    plannerConfig = loaded.status;
    if (loaded.status !== 'loaded') return;
    env.GOOGLE_PLANNER_WEB_SESSION = loaded.session;
    const fp = sha256Hex(loaded.session);
    const health = plannerHealthMap.get(fp) ?? { status: 'unverified' };
    plannerHealthMap.set(fp, health);
    env.ONELAB_LOCAL_PLANNER_HEALTH = health;
  }
  reloadPlanner();

  function getPlannerInfo() {
    const st = env.ONELAB_LOCAL_PLANNER_HEALTH?.status;
    if (st === 'rejected') {
      return { status: 'rejected', configured: true, message: 'Google rejected the loaded Keyword Planner session. Capture a fresh session.' };
    }
    if (st === 'accepted') {
      return { status: 'accepted', configured: true, message: 'Google accepted the loaded Keyword Planner session.' };
    }
    return {
      status: plannerConfig,
      configured: plannerConfig === 'loaded',
      message: plannerMessages[plannerConfig] || 'Keyword Planner session not loaded.'
    };
  }

  const source = Buffer.from(compileWorker()).toString('base64');
  const { default: worker } = await import('data:text/javascript;base64,' + source);
  const autopilot = createAutopilot({
    db,
    worker,
    env,
    databaseFile,
    reloadPlanner,
    getPlannerInfo
  });

  return {
    autopilot,
    db,
    directory,
    databaseFile,
    close() { db.close(); }
  };
}

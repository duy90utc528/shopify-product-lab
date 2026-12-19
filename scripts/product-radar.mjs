import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';
import Watch from '../tiktok-shop-watch.js';
import {
  PARSER_VERSION,
  RADAR_BODY_BYTE_LIMIT,
  RADAR_CARD_BATCH_LIMIT,
  sectors,
  summarize,
  validateCardBatch,
  youtubeRows
} from './product-signals.mjs';
import { fetchPublicHtmlJob } from './radar-http.mjs';
import { commitStagedReport, importReportFile, scanWatchedFolder, stageReportBuffer } from './radar-import.mjs';
import { createProxyResolver } from './radar-proxy.mjs';
import { createRadarStore } from './radar-store.mjs';

const dayMs = 86400000;
const LEASE_DURATION_MS = 8 * 60000;
const dayOf = time => new Date(time).toISOString().slice(0, 10);
const feedKeys = Object.keys(sectors);
const collector = fileURLToPath(new URL('./scan-tiktok.py', import.meta.url));

export const DEFAULT_DAILY_DISCOVERY_BUDGET = 6;
export const DEFAULT_DAILY_RECHECK_BUDGET = 15;
export const DEFAULT_SCHEDULE_HOUR_UTC = 6;

export function buildDiscoveryUrl(source, sectorKey) {
  const sector = sectors[sectorKey];
  if (!sector) return null;
  if (source === 'shop') return 'https://shop.tiktok.com/us/k/' + sector.shop;
  if (source === 'tiktok') {
    return 'https://www.tiktok.com/search/video?' + new URLSearchParams({q: sector.query});
  }
  return null;
}

export function buildRecheckUrl(entity) {
  if (!entity || !/^\d{10,25}$/.test(String(entity.external_id || ''))) return null;
  if (entity.source === 'shop') {
    return 'https://shop.tiktok.com/us/pdp/' + entity.external_id;
  }
  if (entity.source === 'tiktok' && /^[\w.-]{1,32}$/.test(String(entity.creator_name || ''))) {
    return 'https://www.tiktok.com/@' + entity.creator_name + '/video/' + entity.external_id;
  }
  return null;
}

function validateFinalUrlForJob(job, finalUrl) {
  if (!finalUrl) return {ok: true};
  try {
    const parsed = new URL(finalUrl);
    if (parsed.protocol !== 'https:') return {ok: false, reason: 'invalid_host'};
    if (job.source === 'shop') {
      if (parsed.hostname !== 'shop.tiktok.com') {
        return {ok: false, reason: /^shop-[a-z]{2}\.tiktok\.com$/i.test(parsed.hostname) ? 'region_mismatch' : 'invalid_host'};
      }
      const seg = /^\/([a-z]{2})\//i.exec(parsed.pathname);
      if (seg && seg[1].toLowerCase() !== 'us') return {ok: false, reason: 'region_mismatch'};
      if (job.job_kind === 'recheck' && job.target_id) {
        const pdp = Watch.parseListingURL(finalUrl);
        if (!pdp.ok || pdp.id !== String(job.target_id)) {
          return {ok: false, reason: pdp.reason === 'region_mismatch' ? 'region_mismatch' : 'identity_changed'};
        }
      }
      return {ok: true};
    }
    if (job.source === 'tiktok') {
      if (parsed.hostname !== 'www.tiktok.com') return {ok: false, reason: 'invalid_host'};
      if (job.job_kind === 'recheck' && job.target_id) {
        const vid = Watch.parseVideoURL(finalUrl);
        if (!vid.ok || vid.id !== String(job.target_id)) return {ok: false, reason: 'identity_changed'};
      }
      return {ok: true};
    }
    return {ok: true};
  } catch {
    return {ok: false, reason: 'invalid_final_url'};
  }
}

function readTikTokPlaywright(directory, interactive, signal, receive, jobs, proxy = null) {
  return new Promise(resolve => {
    const child = spawn(process.platform === 'win32' ? 'python' : 'python3', [collector], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore'],
      signal,
      timeout: interactive ? 390000 : 180000
    });
    child.stdin.on('error', () => {});
    child.on('error', () => resolve(false));
    child.on('close', code => resolve(code === 0));
    const output = createInterface({input: child.stdout});
    output.on('line', line => {
      if (signal.aborted || line.length > 200000) return;
      try {
        const data = JSON.parse(line);
        receive(data);
      } catch {
        child.kill();
      }
    });
    child.stdin.end(JSON.stringify({directory, interactive, jobs, ...(proxy ? {proxy} : {})}));
  });
}

function normalizeCollectorEvent(raw) {
  // Support both new D01 event shape ({status, reason, ...}) and legacy mock collector shape ({state, rows})
  if (raw.status) return raw;
  const legacyMap = {ok: 'saved', empty: 'empty', verify: 'blocked', unavailable: 'failed'};
  const reasonMap = {verify: 'verify_required', unavailable: 'unavailable', empty: 'explicit_empty'};
  return {
    ...raw,
    status: legacyMap[raw.state] || 'failed',
    reason: raw.reason ?? reasonMap[raw.state] ?? null,
    attempted: raw.attempted ?? true
  };
}

export function createProductRadar({
  db,
  directory = null,
  research,
  collect = null,
  httpCollect = fetchPublicHtmlJob,
  permissions = null,
  disabledSources = [],
  sourceModes = {},
  proxyUrl = '',
  webshareApiKey = '',
  dailyScheduleHourUtc = DEFAULT_SCHEDULE_HOUR_UTC,
  maxDiscoveryPerDay = DEFAULT_DAILY_DISCOVERY_BUDGET,
  maxRecheckPerDay = DEFAULT_DAILY_RECHECK_BUDGET,
  now = () => Date.now(),
  disableAutoTick = false
}) {
  const store = createRadarStore(db, {now});
  const proxyResolver = createProxyResolver({proxyUrl, webshareApiKey, now});
  const readSchedule = () => db.prepare('SELECT * FROM product_radar_schedule WHERE id=1').bind().first();
  const isCustomCollect = typeof collect === 'function';
  const actualCollect = collect || readTikTokPlaywright;

  // Fail closed on unverified TikTok permissions by default (0018 seeds shop/tiktok as 'unknown').
  // Preserve user-saved SQLite source policies across restarts unless explicit overrides are passed.
  const effectivePermissions = permissions
    ? {...(isCustomCollect ? {shop: 'allowed', tiktok: 'allowed', youtube: 'restricted', local_report: 'allowed', community: 'allowed'} : {}), ...permissions}
    : (isCustomCollect ? {shop: 'allowed', tiktok: 'allowed', youtube: 'restricted', local_report: 'allowed', community: 'allowed'} : null);

  store.migrateLegacyScans();
  store.recoverInterruptedRuns();
  store.configureSources({
    permissions: effectivePermissions,
    disabledSources: Array.isArray(disabledSources) && disabledSources.length ? disabledSources : null
  });

  const lifecycleController = new AbortController();
  let runController = null;
  let running = null;
  let activeLease = null;
  let activeRunId = null;

  function computeScheduleGaps(schedule) {
    if (!schedule?.enabled || !schedule?.last_day) return [];
    const gaps = [];
    const startMs = Date.parse(schedule.last_day + 'T00:00:00Z');
    const todayMs = Date.parse(dayOf(now()) + 'T00:00:00Z');
    if (Number.isNaN(startMs) || Number.isNaN(todayMs)) return [];
    for (let t = startMs + dayMs; t < todayMs; t += dayMs) {
      gaps.push(dayOf(t));
      if (gaps.length >= 30) break;
    }
    return gaps;
  }

  function renewLease(lease) {
    if (!lease || activeLease !== lease) return false;
    const res = db.prepare(
      'UPDATE product_radar_schedule SET lease_until=? WHERE id=1 AND lease=?'
    ).bind(now() + LEASE_DURATION_MS, lease).run();
    return (res.meta?.changes ?? 0) > 0;
  }

  function current(days = 7) {
    const schedule = readSchedule();
    const today = dayOf(now());
    const active = schedule.lease_until > now();
    const {entities, links} = store.readEntitiesWithObservations({sinceDay: dayOf(now() - 90 * dayMs)});
    const groups = summarize(entities, days, today, {links});
    const sources = store.readSourceSummaries(today);
    const budget = store.getTotalDailyBudget();
    const recentImports = db.prepare(
      'SELECT import_id, source_kind, account_key, file_name, report_period_start, report_period_end, ' +
      'report_timezone, import_mode, status, revision, rows_total, rows_accepted, rows_rejected, error_code, error_line, imported_at ' +
      'FROM radar_file_imports ORDER BY imported_at DESC LIMIT 10'
    ).bind().all().results;
    return {
      active,
      activeRunId: active ? activeRunId : null,
      enabled: Boolean(schedule.enabled),
      lastAttempt: schedule.last_attempt,
      lastDay: schedule.last_day,
      interrupted: Boolean(schedule.lease && !active),
      dailyScheduleHourUtc,
      scheduleGaps: computeScheduleGaps(schedule),
      proxy: proxyResolver.summary(),
      budget: {
        day: budget.day,
        discoveryUsed: budget.discoveryUsed,
        discoveryLimit: maxDiscoveryPerDay,
        recheckUsed: budget.recheckUsed,
        recheckLimit: maxRecheckPerDay
      },
      status: JSON.parse(schedule.last_status || '{}'),
      sources,
      groups,
      watchlist: store.listWatchlist(days, today),
      recentRuns: store.listRecentRuns(10),
      recentImports
    };
  }

  function importCards(payload = {}, context = {}) {
    const res = validateCardBatch(payload, {
      ...context,
      now: new Date(now()).toISOString()
    });
    if (!res.ok) {
      return {
        ok: false,
        error: res.error,
        compatibilityMode: res.compatibilityMode,
        received: res.received,
        accepted: 0,
        duplicate: res.duplicate,
        rejected: res.rejected,
        reasons: res.reasons,
        count: 0
      };
    }
    const source = payload.source ?? context.source;
    const adapter = res.compatibilityMode ? 'chrome_legacy' : (context.adapter || payload.adapter || 'chrome_manual');
    const runId = context.runId || store.createRun({
      mode: adapter,
      parserVersion: res.rows[0]?.parser_version || (res.compatibilityMode ? 'legacy/1.3.0' : PARSER_VERSION)
    });
    const jobId = context.jobId || payload.jobId || store.createJob({
      runId,
      source,
      jobKind: 'import_cards',
      sector: context.sector || 'chrome',
      market: 'US',
      dataScope: context.dataScope || 'market',
      adapter,
      mode: 'manual',
      parserVersion: res.rows[0]?.parser_version || PARSER_VERSION
    });
    const batchSeq = Number.isSafeInteger(payload.batchSeq) && payload.batchSeq >= 0 ? payload.batchSeq : 0;
    const jobRow = db.prepare('SELECT job_id, attempted_at FROM radar_jobs WHERE job_id=?').bind(jobId).first();
    if (jobRow && !jobRow.attempted_at) {
      store.markJobRunning(jobId, {adapter, parserVersion: res.rows[0]?.parser_version || PARSER_VERSION});
    }

    const committed = store.commitJobBatch({
      runId,
      jobId,
      batchSeq,
      source,
      rows: res.rows,
      stats: {
        received: res.received,
        accepted: res.accepted,
        duplicate: res.duplicate,
        rejected: res.rejected,
        exactCounterCount: res.exactCounterCount,
        missingFieldCount: res.missingFieldCount,
        reasons: res.reasons,
        detail: {compatibilityMode: res.compatibilityMode}
      },
      jobStatus: res.accepted > 0 ? 'saved' : 'empty',
      reasonCode: res.accepted > 0 ? null : 'all_rows_rejected_or_empty',
      expectedLease: context.expectedLease || null,
      updateSource: true
    });

    if (!context.runId) {
      store.finishRun(runId, {
        status: committed.conflict ? 'failed' : (res.accepted > 0 ? 'saved' : 'empty'),
        errorCode: committed.conflict ? 'batch_conflict' : null,
        summary: {
          source,
          adapter,
          compatibilityMode: res.compatibilityMode,
          received: res.received,
          accepted: res.accepted,
          duplicate: res.duplicate,
          rejected: res.rejected
        }
      });
    }

    return {
      ok: Boolean(committed.ok),
      conflict: Boolean(committed.conflict),
      idempotentReplay: Boolean(committed.idempotentReplay),
      error: committed.error || null,
      compatibilityMode: res.compatibilityMode,
      runId,
      jobId,
      batchKey: committed.batchKey || `${jobId}:${batchSeq}`,
      received: res.received,
      accepted: committed.idempotentReplay ? 0 : res.accepted,
      duplicate: res.duplicate + (committed.idempotentReplay ? res.accepted : 0),
      rejected: res.rejected,
      reasons: res.reasons,
      count: res.accepted
    };
  }

  function recentlySeenYoutube(scope) {
    const week = dayOf(now() - 7 * dayMs);
    const rows = db.prepare(
      'SELECT DISTINCT e.external_id, e.canonical_url, e.title, e.keyword, e.creator_key, e.creator_name, e.published_at, e.first_seen_at ' +
      'FROM radar_entities e JOIN radar_observations o ON o.entity_uid = e.entity_uid ' +
      "WHERE e.source='youtube' AND o.sector=? AND o.day_utc >= ? AND o.quarantined = 0"
    ).bind(scope, week).all().results;
    const map = new Map();
    for (const r of rows) map.set(r.external_id, r);
    return map;
  }

  async function scan(lease, mode, options = {}) {
    const onlyTikTok = mode === 'browser';
    const signal = runController.signal;
    const runId = store.createRun({
      mode,
      lease,
      parserVersion: PARSER_VERSION,
      scheduledAt: options.scheduledAt || null
    });
    activeRunId = runId;

    const status = onlyTikTok ? JSON.parse(readSchedule().last_status || '{}') : {};
    delete status.scan;
    const updateStatus = (key, state, count = 0, extra = {}) => {
      if (signal.aborted || !store.verifyLease(lease)) return;
      status[key] = {state, count, ...extra};
      db.prepare('UPDATE product_radar_schedule SET last_status=? WHERE id=1 AND lease=?')
        .bind(JSON.stringify(status), lease).run();
    };

    const selectedSectors = Array.isArray(options.sectors) && options.sectors.length
      ? options.sectors.filter(s => feedKeys.includes(s))
      : feedKeys;
    const today = dayOf(now());
    let runDiscoveryUsed = 0;
    let runRecheckUsed = 0;

    function checkCanRunSource(source) {
      const state = store.ensureSourceState(source);
      if (!state.enabled) return {ok: false, reason: 'source_disabled'};
      if (['unknown', 'revoked'].includes(state.permission_status)) {
        return {ok: false, reason: state.permission_status === 'revoked' ? 'permission_revoked' : 'permission_unknown'};
      }
      if (state.retry_after_ms && state.retry_after_ms > now()) {
        return {ok: false, reason: 'rate_limited', retryAfterMs: state.retry_after_ms};
      }
      return {ok: true, state};
    }

    async function runHttpJobWithRetry(jobDesc, jobId, budgetKind) {
      const maxAttempts = 2;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        if (signal.aborted || !store.verifyLease(lease)) {
          return {status: 'cancelled', reason: 'cancelled', rows: []};
        }
        const totalBudget = store.getTotalDailyBudget();
        const limit = budgetKind === 'recheck' ? maxRecheckPerDay : maxDiscoveryPerDay;
        const used = budgetKind === 'recheck' ? totalBudget.recheckUsed : totalBudget.discoveryUsed;
        if (used >= limit) {
          return {status: 'skipped', reason: 'budget_exhausted', rows: [], attempted: false};
        }
        store.markJobRunning(jobId, {adapter: 'http_html', parserVersion: 'radar-http/1.0.0'});
        store.updateSourceAttempt(jobDesc.source, {
          status: 'running',
          discoveryDelta: budgetKind === 'discover' ? 1 : 0,
          recheckDelta: budgetKind === 'recheck' ? 1 : 0
        });
        if (budgetKind === 'discover') runDiscoveryUsed++;
        else runRecheckUsed++;
        renewLease(lease);

        const res = await httpCollect(jobDesc, {signal});
        if (res.reason === 'rate_limited') {
          const waitSec = res.retryAfterSec ?? 300;
          store.updateSourceAttempt(jobDesc.source, {
            status: 'blocked',
            reason: 'rate_limited',
            retryAfterMs: now() + waitSec * 1000
          });
          return {...res, attempted: true};
        }
        const transient = res.reason === 'network_timeout' || res.reason === 'upstream_5xx';
        if (transient && attempt < maxAttempts) continue;
        return {...res, attempted: true};
      }
      return {status: 'failed', reason: 'network_error', rows: [], attempted: true};
    }

    async function runTikTokSources() {
      const playwrightQueue = [];
      const jobMap = new Map();

      for (const source of ['shop', 'tiktok']) {
        const check = checkCanRunSource(source);
        if (!check.ok) {
          for (const sector of selectedSectors) {
            const jobId = store.createJob({
              runId, source, jobKind: 'discover', sector,
              targetUrl: buildDiscoveryUrl(source, sector),
              adapter: sourceModes[source] || 'playwright',
              mode, parserVersion: PARSER_VERSION
            });
            store.finishJob(jobId, {status: 'blocked', reasonCode: check.reason});
            updateStatus(source + ':' + sector, check.reason, 0);
          }
          store.updateSourceAttempt(source, {status: 'blocked', reason: check.reason});
          continue;
        }

        const adapterMode = sourceModes[source] || 'playwright';
        if (adapterMode === 'http_html') {
          let blockedJobId = null;
          let blockedReason = null;
          for (const sector of selectedSectors) {
            const url = buildDiscoveryUrl(source, sector);
            const jobId = store.createJob({
              runId, source, jobKind: 'discover', sector, targetUrl: url,
              adapter: 'http_html', mode, parserVersion: 'radar-http/1.0.0'
            });
            if (blockedJobId) {
              store.finishJob(jobId, {status: 'skipped', reasonCode: 'stopped_by_job', blockedByJobId: blockedJobId});
              updateStatus(source + ':' + sector, blockedReason || 'skipped', 0);
              continue;
            }
            updateStatus(source + ':' + sector, 'pending', 0);
            const res = await runHttpJobWithRetry({jobId, source, sector, jobKind: 'discover', url}, jobId, 'discover');
            if (res.status === 'skipped') {
              store.finishJob(jobId, {status: 'skipped', reasonCode: res.reason});
              updateStatus(source + ':' + sector, res.reason, 0);
              continue;
            }
            const batch = res.rows?.length
              ? validateCardBatch({source, rows: res.rows, adapter: 'http_html', parserVersion: res.parserVersion}, {
                  source, adapter: 'http_html', sector, runId, jobId, now: new Date(now()).toISOString()
                })
              : null;
            if (batch?.ok && batch.accepted > 0) {
              store.commitJobBatch({
                runId, jobId, batchSeq: 0, source, rows: batch.rows,
                stats: batch, jobStatus: 'saved', httpStatus: res.httpStatus, finalUrl: res.finalUrl,
                expectedLease: lease
              });
              updateStatus(source + ':' + sector, 'ok', batch.accepted);
            } else {
              store.finishJob(jobId, {
                status: res.status === 'saved' ? 'failed' : res.status,
                reasonCode: res.reason || 'dom_changed',
                httpStatus: res.httpStatus, finalUrl: res.finalUrl,
                received: batch?.received ?? 0, rejected: batch?.rejected ?? 0
              });
              store.updateSourceAttempt(source, {
                status: res.status, reason: res.reason, success: res.status === 'empty'
              });
              updateStatus(source + ':' + sector, res.reason || res.status, 0);
              if (res.status === 'blocked' || ['verify_required', 'login_required', 'permission_denied', 'region_mismatch', 'rate_limited'].includes(res.reason)) {
                blockedJobId = jobId;
                blockedReason = res.reason;
              }
            }
          }
          // Recheck missing watchlisted IDs via HTTP if source wasn't blocked
          if (!blockedJobId) {
            await runHttpRechecks(source);
          }
          continue;
        }

        // Queue discovery jobs for Playwright collector within daily budget
        for (const sector of selectedSectors) {
          const url = buildDiscoveryUrl(source, sector);
          const totalBudget = store.getTotalDailyBudget();
          const jobId = store.createJob({
            runId, source, jobKind: 'discover', sector, targetUrl: url,
            adapter: 'playwright', mode, parserVersion: PARSER_VERSION
          });
          if (totalBudget.discoveryUsed + playwrightQueue.filter(j => j.jobKind === 'discover').length >= maxDiscoveryPerDay) {
            store.finishJob(jobId, {status: 'skipped', reasonCode: 'budget_exhausted'});
            updateStatus(source + ':' + sector, 'budget_exhausted', 0);
            continue;
          }
          updateStatus(source + ':' + sector, 'pending', 0);
          const jobDesc = {jobId, source, sector, scope: sector, jobKind: 'discover', url};
          playwrightQueue.push(jobDesc);
          jobMap.set(jobId, jobDesc);
          jobMap.set(source + ':' + sector, jobDesc);
        }
      }

      if (playwrightQueue.length) {
        await executePlaywrightBatch(playwrightQueue, jobMap, onlyTikTok);
      }

      // E01: Recheck watchlisted IDs that did NOT appear in today's discovery (T16!)
      const recheckQueue = [];
      const recheckMap = new Map();
      for (const source of ['shop', 'tiktok']) {
        const check = checkCanRunSource(source);
        if (!check.ok || (sourceModes[source] || 'playwright') !== 'playwright') continue;
        // Do not attempt rechecks if source was blocked during discovery in this run
        const blockedToday = db.prepare(
          "SELECT job_id FROM radar_jobs WHERE run_id=? AND source=? AND status='blocked' LIMIT 1"
        ).bind(runId, source).first();
        if (blockedToday) continue;

        const due = store.dueRecheckEntities({source, dayUtc: today, limit: maxRecheckPerDay});
        for (const ent of due) {
          const totalBudget = store.getTotalDailyBudget();
          const url = buildRecheckUrl(ent);
          if (!url) {
            store.recordRecheckOutcome({entityUid: ent.entity_uid, status: 'out_of_results'});
            continue;
          }
          const jobId = store.createJob({
            runId, source, jobKind: 'recheck', sector: source === 'shop' ? 'pdp_recheck' : 'video_recheck',
            targetId: ent.external_id, targetUrl: url, adapter: 'playwright', mode, parserVersion: PARSER_VERSION
          });
          if (totalBudget.recheckUsed + recheckQueue.length >= maxRecheckPerDay) {
            store.finishJob(jobId, {status: 'skipped', reasonCode: 'budget_exhausted'});
            store.recordRecheckOutcome({entityUid: ent.entity_uid, status: 'deferred_budget'});
            continue;
          }
          const desc = {
            jobId, source, sector: source === 'shop' ? 'pdp_recheck' : 'video_recheck',
            scope: 'recheck:' + ent.external_id, jobKind: 'recheck',
            targetId: ent.external_id, entityUid: ent.entity_uid, url
          };
          recheckQueue.push(desc);
          recheckMap.set(jobId, desc);
          recheckMap.set(source + ':' + desc.scope, desc);
        }
      }

      if (recheckQueue.length) {
        await executePlaywrightBatch(recheckQueue, recheckMap, onlyTikTok);
      }
    }

    async function runHttpRechecks(source) {
      const due = store.dueRecheckEntities({source, dayUtc: today, limit: maxRecheckPerDay});
      let blockedJobId = null;
      for (const ent of due) {
        const url = buildRecheckUrl(ent);
        if (!url) {
          store.recordRecheckOutcome({entityUid: ent.entity_uid, status: 'out_of_results'});
          continue;
        }
        const jobId = store.createJob({
          runId, source, jobKind: 'recheck', sector: source === 'shop' ? 'pdp_recheck' : 'video_recheck',
          targetId: ent.external_id, targetUrl: url, adapter: 'http_html', mode, parserVersion: 'radar-http/1.0.0'
        });
        if (blockedJobId) {
          store.finishJob(jobId, {status: 'skipped', reasonCode: 'stopped_by_job', blockedByJobId: blockedJobId});
          store.recordRecheckOutcome({entityUid: ent.entity_uid, status: 'blocked'});
          continue;
        }
        const res = await runHttpJobWithRetry({
          jobId, source, jobKind: 'recheck', targetId: ent.external_id, url
        }, jobId, 'recheck');
        if (res.status === 'skipped') {
          store.finishJob(jobId, {status: 'skipped', reasonCode: res.reason});
          store.recordRecheckOutcome({entityUid: ent.entity_uid, status: 'deferred_budget'});
          continue;
        }
        const matchedRows = (res.rows || []).filter(r => {
          const p = source === 'shop' ? Watch.parseListingURL(r.url) : Watch.parseVideoURL(r.url);
          return p.ok && p.id === ent.external_id;
        });
        if (res.status === 'saved' && matchedRows.length) {
          const batch = validateCardBatch({source, rows: matchedRows, adapter: 'http_html', parserVersion: res.parserVersion}, {
            source, adapter: 'http_html', sector: source === 'shop' ? 'pdp_recheck' : 'video_recheck',
            runId, jobId, basis: source === 'shop' ? 'cumulative' : 'cumulative', now: new Date(now()).toISOString()
          });
          if (batch.ok && batch.accepted > 0) {
            store.commitJobBatch({
              runId, jobId, batchSeq: 0, source, rows: batch.rows,
              stats: batch, jobStatus: 'saved', httpStatus: res.httpStatus, finalUrl: res.finalUrl,
              expectedLease: lease
            });
            continue;
          }
        }
        const outcome = ['region_mismatch', 'identity_changed', 'unavailable'].includes(res.reason)
          ? res.reason : (res.status === 'blocked' ? 'blocked' : 'out_of_results');
        store.finishJob(jobId, {
          status: res.status === 'saved' ? 'failed' : res.status,
          reasonCode: res.reason || outcome,
          httpStatus: res.httpStatus, finalUrl: res.finalUrl
        });
        store.recordRecheckOutcome({entityUid: ent.entity_uid, status: outcome});
        if (res.status === 'blocked') blockedJobId = jobId;
      }
    }

    async function executePlaywrightBatch(queue, jobMap, interactive) {
      const handledIds = new Set();
      const blockedBySource = new Map();

      const receive = raw => {
        if (signal.aborted || !store.verifyLease(lease)) return;
        const event = normalizeCollectorEvent(raw);
        const desc = (event.jobId && jobMap.get(event.jobId)) ||
          jobMap.get(event.source + ':' + (event.scope || event.sector));
        if (!desc) return;
        if (handledIds.has(desc.jobId)) return;
        handledIds.add(desc.jobId);
        renewLease(lease);

        if (event.status === 'skipped') {
          store.finishJob(desc.jobId, {
            status: 'skipped',
            reasonCode: event.reason || 'stopped_by_job',
            blockedByJobId: event.blockedByJobId || blockedBySource.get(desc.source)?.jobId || null
          });
          if (desc.jobKind === 'discover') {
            updateStatus(desc.source + ':' + desc.sector, 'skipped', 0, {
              blockedByJobId: event.blockedByJobId || blockedBySource.get(desc.source)?.jobId || null
            });
          } else if (desc.entityUid) {
            store.recordRecheckOutcome({entityUid: desc.entityUid, status: 'blocked'});
          }
          return;
        }

        if (event.attempted !== false) {
          store.markJobRunning(desc.jobId, {
            adapter: 'playwright',
            parserVersion: event.parserVersion || PARSER_VERSION
          });
          store.updateSourceAttempt(desc.source, {
            status: 'running',
            discoveryDelta: desc.jobKind === 'discover' ? 1 : 0,
            recheckDelta: desc.jobKind === 'recheck' ? 1 : 0
          });
          if (desc.jobKind === 'discover') runDiscoveryUsed++;
          else runRecheckUsed++;
        }

        // Verify finalUrl on server side too (T10)
        const destCheck = validateFinalUrlForJob({
          source: desc.source, job_kind: desc.jobKind, target_id: desc.targetId
        }, event.finalUrl);
        if (!destCheck.ok) {
          event.status = destCheck.reason === 'region_mismatch' ? 'blocked' : 'failed';
          event.reason = destCheck.reason;
          event.rows = [];
        }

        if (event.reason === 'rate_limited') {
          const waitSec = event.retryAfterSec ?? 300;
          store.updateSourceAttempt(desc.source, {
            status: 'blocked',
            reason: 'rate_limited',
            retryAfterMs: now() + waitSec * 1000
          });
        }

        const rawRows = Array.isArray(event.rows) ? event.rows : [];
        const filteredRows = desc.jobKind === 'recheck' && desc.targetId
          ? rawRows.filter(r => {
              const p = desc.source === 'shop' ? Watch.parseListingURL(r.url) : Watch.parseVideoURL(r.url);
              return p.ok && p.id === String(desc.targetId);
            })
          : rawRows;

        if (event.status === 'saved' && filteredRows.length > 0) {
          const batch = validateCardBatch({
            source: desc.source,
            rows: filteredRows,
            adapter: 'playwright',
            parserVersion: event.parserVersion || PARSER_VERSION
          }, {
            source: desc.source,
            adapter: 'playwright',
            sector: desc.sector,
            runId,
            jobId: desc.jobId,
            basis: event.basis || (desc.jobKind === 'recheck' ? 'cumulative' : (desc.source === 'tiktok' ? 'cumulative' : 'unknown')),
            now: new Date(now()).toISOString()
          });
          if (batch.ok && batch.accepted > 0) {
            store.commitJobBatch({
              runId,
              jobId: desc.jobId,
              batchSeq: 0,
              source: desc.source,
              rows: batch.rows,
              stats: {...batch, detail: event.stats || {}},
              jobStatus: 'saved',
              httpStatus: event.httpStatus ?? null,
              finalUrl: event.finalUrl ?? null,
              expectedLease: lease
            });
            if (desc.jobKind === 'discover') updateStatus(desc.source + ':' + desc.sector, 'ok', batch.accepted);
            return;
          }
        }

        // Handle non-saved outcomes cleanly without writing fake 0 observations!
        const finalStatus = event.status === 'saved' ? 'failed' : (event.status || 'failed');
        const finalReason = event.reason || (event.status === 'saved' ? 'dom_changed' : (finalStatus === 'empty' ? 'explicit_empty' : 'unavailable'));
        store.finishJob(desc.jobId, {
          status: finalStatus,
          reasonCode: finalReason,
          httpStatus: event.httpStatus ?? null,
          finalUrl: event.finalUrl ?? null,
          detail: event.stats || {}
        });
        store.updateSourceAttempt(desc.source, {
          status: finalStatus,
          reason: finalReason,
          success: finalStatus === 'empty'
        });

        if (desc.jobKind === 'discover') {
          const legacyState = finalReason === 'verify_required' ? 'verify' :
            finalStatus === 'empty' ? 'empty' : (finalReason || 'unavailable');
          updateStatus(desc.source + ':' + desc.sector, legacyState, 0);
        } else if (desc.entityUid) {
          const outcome = ['region_mismatch', 'identity_changed', 'unavailable'].includes(finalReason)
            ? finalReason : (finalStatus === 'blocked' ? 'blocked' : 'out_of_results');
          store.recordRecheckOutcome({entityUid: desc.entityUid, status: outcome});
        }

        if (finalStatus === 'blocked' || ['verify_required', 'login_required', 'permission_denied', 'region_mismatch', 'rate_limited'].includes(finalReason)) {
          if (!blockedBySource.has(desc.source)) {
            blockedBySource.set(desc.source, {jobId: desc.jobId, reason: finalReason});
          }
        }
      };

      const resolvedProxy = !isCustomCollect ? await proxyResolver.resolveProxy() : {ok: true, proxy: null};
      const completed = await actualCollect(directory, interactive, signal, receive, queue, resolvedProxy.ok ? resolvedProxy.proxy : null);

      // Finalize any jobs that the collector did not emit (e.g. skipped after first blocker, or process crash)
      for (const desc of queue) {
        if (handledIds.has(desc.jobId)) continue;
        if (signal.aborted) {
          store.finishJob(desc.jobId, {status: 'cancelled', reasonCode: 'cancelled'});
          continue;
        }
        const blocker = blockedBySource.get(desc.source);
        if (blocker) {
          store.finishJob(desc.jobId, {
            status: 'skipped',
            reasonCode: 'stopped_by_job',
            blockedByJobId: blocker.jobId
          });
          if (desc.jobKind === 'discover') {
            updateStatus(desc.source + ':' + desc.sector, 'skipped', 0, {blockedByJobId: blocker.jobId});
          } else if (desc.entityUid) {
            store.recordRecheckOutcome({entityUid: desc.entityUid, status: 'blocked'});
          }
        } else {
          const reason = completed ? 'unavailable' : 'process_lost';
          store.finishJob(desc.jobId, {status: 'failed', reasonCode: reason});
          if (desc.jobKind === 'discover') {
            updateStatus(desc.source + ':' + desc.sector, completed ? 'unavailable' : 'browser', 0);
          } else if (desc.entityUid) {
            store.recordRecheckOutcome({entityUid: desc.entityUid, status: 'unavailable'});
          }
        }
      }
    }

    async function videoSearch() {
      const ytCheck = checkCanRunSource('youtube');
      const commCheck = checkCanRunSource('community');
      if (!ytCheck.ok) {
        for (const sector of selectedSectors) {
          const jobId = store.createJob({
            runId, source: 'youtube', jobKind: 'discover', sector,
            adapter: 'youtube_api', mode, parserVersion: 'youtube-api/v3'
          });
          store.finishJob(jobId, {status: 'blocked', reasonCode: ytCheck.reason});
          updateStatus('youtube:' + sector, ytCheck.reason, 0);
        }
        return;
      }

      let lastSearch = 0;
      let disabled = '';
      async function videos(scope, term, broad) {
        const keyPrefix = broad ? 'youtube' : 'related';
        const key = keyPrefix + ':' + scope;
        const jobId = store.createJob({
          runId, source: 'youtube', jobKind: broad ? 'discover' : 'recheck', sector: scope,
          adapter: 'youtube_api', mode, parserVersion: 'youtube-api/v3'
        });
        if (disabled) {
          store.finishJob(jobId, {status: 'skipped', reasonCode: disabled});
          updateStatus(key, disabled, 0);
          return [];
        }
        updateStatus(key, 'pending', 0);
        const remaining = lastSearch + 3200 - now();
        if (remaining > 0 && !isCustomCollect) await pause(remaining, undefined, {signal});
        signal.throwIfAborted();
        lastSearch = now();
        store.markJobRunning(jobId, {adapter: 'youtube_api', parserVersion: 'youtube-api/v3'});
        const previous = recentlySeenYoutube(scope);
        const result = await research('query', {
          provider: 'youtube',
          keyword: term,
          videoResearch: true,
          ...(broad ? {discoverRecent: true} : {})
        }, [...previous.keys()]);
        if (result.error) {
          if (['rate_limited', 'provider_not_configured', 'provider_auth_failed', 'provider_quota'].includes(result.error)) {
            disabled = result.error;
          }
          store.finishJob(jobId, {status: 'failed', reasonCode: result.error});
          store.updateSourceAttempt('youtube', {status: 'failed', reason: result.error});
          updateStatus(key, result.error, 0);
          return [];
        }
        const at = new Date(now()).toISOString();
        const records = youtubeRows(result.rows || [], broad ? '' : term, {sector: scope, runId, jobId, now: at});
        const rechecked = [];
        for (const row of result.rechecked ?? []) {
          const prior = previous.get(row.id);
          if (prior && Number.isSafeInteger(row.views) && row.views >= 0) {
            rechecked.push({
              entity_uid: 'youtube:US:market:video:' + prior.external_id,
              source: 'youtube',
              market: 'US',
              audience: 'us_viewable',
              adapter: 'youtube_api',
              data_scope: 'market',
              sector: scope,
              run_id: runId,
              job_id: jobId,
              parser_version: 'youtube-api/v3',
              entity_kind: 'video',
              external_id: prior.external_id,
              canonical_url: prior.canonical_url,
              title: prior.title,
              keyword: prior.keyword,
              creator_key: prior.creator_key,
              creator_name: prior.creator_name,
              published_at: prior.published_at,
              first_seen_at: prior.first_seen_at,
              observed_at: at,
              ingested_at: at,
              time_precision: 'timestamp',
              day_utc: at.slice(0, 10),
              metric: 'views',
              subject: 'video',
              basis: 'cumulative',
              raw_label: String(row.views),
              exact_value: row.views,
              precision: 'exact',
              missing_reason: null,
              comments: Number.isSafeInteger(row.comments) ? row.comments : null
            });
          }
        }
        const allRows = [...records, ...rechecked];
        if (allRows.length) {
          store.commitJobBatch({
            runId, jobId, batchSeq: 0, source: 'youtube', rows: allRows,
            jobStatus: 'saved', expectedLease: lease
          });
          updateStatus(key, 'ok', allRows.length);
        } else {
          store.finishJob(jobId, {status: 'empty', reasonCode: 'explicit_empty'});
          store.updateSourceAttempt('youtube', {status: 'empty', success: true});
          updateStatus(key, 'empty', 0);
        }
        return records;
      }

      const dayNumber = Math.floor(now() / dayMs);
      const petDay = dayNumber % 2 === 1;
      let community = {shortlist: []};
      if (commCheck.ok) {
        const commJobId = store.createJob({
          runId, source: 'community', jobKind: 'community',
          sector: petDay ? 'pet_hair_cleanup' : 'home_storage', adapter: 'community_api', mode
        });
        store.markJobRunning(commJobId, {adapter: 'community_api'});
        community = await research('community-issues', {scope: petDay ? 'pet_hair_cleanup' : 'home_storage'});
        store.finishJob(commJobId, {
          status: community.error ? 'failed' : 'saved',
          reasonCode: community.error || null,
          accepted: community.shortlist?.length ?? 0
        });
        store.updateSourceAttempt('community', {
          status: community.error ? 'failed' : 'saved',
          reason: community.error || null,
          success: !community.error
        });
        updateStatus('community', community.error || 'ok', community.shortlist?.length ?? 0);
      }
      for (const scope of selectedSectors) {
        const sector = sectors[scope];
        signal.throwIfAborted();
        const broad = await videos(scope, sector.query, true);
        if (disabled) break;
        const topics = new Map();
        for (const video of broad) topics.set(video.keyword, (topics.get(video.keyword) || 0) + 1);
        const candidate = [...topics].sort((a, b) => b[1] - a[1])[0]?.[0];
        const discussed = scope === (petDay ? 'pet_accessories' : 'home_storage')
          ? community.shortlist?.[0]?.keyword : null;
        let term = discussed || candidate;
        if (!term) {
          const catalog = await research('catalog', {scope});
          term = catalog.rows?.[0]?.seed;
        }
        if (term) await videos(scope, term, false);
      }
    }

    const tasks = [runTikTokSources()];
    if (!onlyTikTok) tasks.push(videoSearch());
    const outcomes = await Promise.allSettled(tasks);
    const failed = outcomes.some(o => o.status === 'rejected');
    if (failed) updateStatus('scan', 'unavailable', 0);

    const jobCounts = db.prepare(
      'SELECT status, COUNT(*) AS n FROM radar_jobs WHERE run_id=? GROUP BY status'
    ).bind(runId).all().results;
    const byStatus = Object.fromEntries(jobCounts.map(r => [r.status, r.n]));
    let runStatus = 'saved';
    if (signal.aborted) runStatus = 'cancelled';
    else if (failed) runStatus = 'failed';
    else if (byStatus.saved && (byStatus.blocked || byStatus.failed || byStatus.skipped)) runStatus = 'partial';
    else if (!byStatus.saved && byStatus.blocked) runStatus = 'blocked';
    else if (!byStatus.saved && byStatus.failed) runStatus = 'failed';
    else if (!byStatus.saved && byStatus.empty) runStatus = 'empty';

    store.finishRun(runId, {
      status: runStatus,
      summary: byStatus,
      errorCode: failed ? 'run_error' : (signal.aborted ? 'cancelled' : null),
      discoveryUsed: runDiscoveryUsed,
      recheckUsed: runRecheckUsed
    });
  }

  function start(mode = 'scan', options = {}) {
    if (running || lifecycleController.signal.aborted) return false;
    const currentMs = now();
    const day = dayOf(currentMs);
    const lease = randomUUID();
    const automatic = mode === 'daily';
    const onlyTikTok = mode === 'browser';
    const lock = db.prepare(
      'UPDATE product_radar_schedule SET lease=?, lease_until=?, last_attempt=?, ' +
      'last_day=CASE WHEN ? THEN last_day ELSE ? END WHERE id=1 AND lease_until<=? ' +
      'AND (?=0 OR (enabled=1 AND (last_day IS NULL OR last_day<?))) RETURNING id'
    ).bind(lease, currentMs + LEASE_DURATION_MS, new Date(currentMs).toISOString(), Number(onlyTikTok), day, currentMs, Number(automatic), day).first();
    if (!lock) return false;

    activeLease = lease;
    runController = new AbortController();
    const onShutdown = () => runController.abort();
    lifecycleController.signal.addEventListener('abort', onShutdown, {once: true});

    running = scan(lease, mode, options).finally(() => {
      lifecycleController.signal.removeEventListener('abort', onShutdown);
      if (!lifecycleController.signal.aborted) {
        db.prepare('UPDATE product_radar_schedule SET lease=NULL, lease_until=0 WHERE id=1 AND lease=?').bind(lease).run();
      }
      running = null;
      activeLease = null;
      activeRunId = null;
      runController = null;
    }).catch(() => console.error('Radar scan interrupted. Check local workspace storage.'));
    return true;
  }

  function cancel() {
    if (runController) runController.abort();
    const at = new Date(now()).toISOString();
    const cancelledRun = activeRunId;
    if (cancelledRun) {
      db.prepare(
        "UPDATE radar_jobs SET status='cancelled', reason_code='cancelled', finished_at=? WHERE run_id=? AND status IN ('queued','running')"
      ).bind(at, cancelledRun).run();
      db.prepare(
        "UPDATE radar_runs SET status='cancelled', error_code='cancelled', finished_at=? WHERE run_id=? AND status='running'"
      ).bind(at, cancelledRun).run();
    }
    db.prepare("UPDATE radar_chrome_sessions SET status='cancelled', updated_at=? WHERE status IN ('active','waiting_verify')")
      .bind(at).run();
    if (activeLease) {
      db.prepare('UPDATE product_radar_schedule SET lease=NULL, lease_until=0 WHERE id=1 AND lease=?').bind(activeLease).run();
      activeLease = null;
    }
    activeRunId = null;
    return {ok: true, cancelledRunId: cancelledRun};
  }

  // D02: Server-coordinated Chrome 1-click session state machine
  function startChromeSession({workspaceInstance, tabOrigin, sources = ['shop', 'tiktok'], sectorList = feedKeys} = {}) {
    if (!workspaceInstance || !tabOrigin) return {ok: false, error: 'invalid_session_context'};
    if (running || lifecycleController.signal.aborted) return {ok: false, error: 'already_running'};
    const currentMs = now();
    const lease = randomUUID();
    const lock = db.prepare(
      'UPDATE product_radar_schedule SET lease=?, lease_until=?, last_attempt=? WHERE id=1 AND lease_until<=? RETURNING id'
    ).bind(lease, currentMs + LEASE_DURATION_MS, new Date(currentMs).toISOString(), currentMs).first();
    if (!lock) return {ok: false, error: 'already_running'};

    const allowedSources = sources.filter(s => ['shop', 'tiktok'].includes(s));
    const allowedSectors = sectorList.filter(s => feedKeys.includes(s));
    const at = new Date(currentMs).toISOString();
    const runId = store.createRun({mode: 'chrome_auto', lease, parserVersion: PARSER_VERSION, startedAt: at});
    const sessionId = randomUUID();
    const expiresAt = currentMs + LEASE_DURATION_MS;
    const jobs = [];

    for (const source of allowedSources) {
      const state = store.ensureSourceState(source);
      if (!state.enabled) continue;
      if (['unknown', 'revoked'].includes(state.permission_status)) continue;
      for (const sector of allowedSectors) {
        const url = buildDiscoveryUrl(source, sector);
        if (!url) continue;
        const jobId = store.createJob({
          runId, source, jobKind: 'discover', sector, targetUrl: url,
          adapter: 'chrome_auto', mode: 'chrome_auto', parserVersion: PARSER_VERSION
        });
        jobs.push({jobId, source, sector, jobKind: 'discover', targetId: null, url});
      }
      const due = store.dueRecheckEntities({source, dayUtc: dayOf(currentMs), limit: maxRecheckPerDay});
      for (const ent of due) {
        const url = buildRecheckUrl(ent);
        if (!url) continue;
        const jobId = store.createJob({
          runId, source, jobKind: 'recheck', sector: source === 'shop' ? 'pdp_recheck' : 'video_recheck',
          targetId: ent.external_id, targetUrl: url, adapter: 'chrome_auto', mode: 'chrome_auto', parserVersion: PARSER_VERSION
        });
        jobs.push({jobId, source, sector: source === 'shop' ? 'pdp_recheck' : 'video_recheck', jobKind: 'recheck', targetId: ent.external_id, url});
      }
    }

    if (!jobs.length) {
      store.finishRun(runId, {status: 'blocked', errorCode: 'no_permitted_sources'});
      db.prepare('UPDATE product_radar_schedule SET lease=NULL, lease_until=0 WHERE id=1 AND lease=?').bind(lease).run();
      return {ok: false, error: 'no_permitted_sources'};
    }

    db.prepare(
      'INSERT INTO radar_chrome_sessions(session_id, run_id, workspace_instance, tab_origin, status, expires_at, created_at, updated_at) ' +
      'VALUES (?,?,?,?,?,?,?,?)'
    ).bind(sessionId, runId, workspaceInstance, tabOrigin, 'active', expiresAt, at, at).run();
    activeLease = lease;
    activeRunId = runId;
    return {ok: true, runId, sessionId, expiresAt, totalJobs: jobs.length, jobs};
  }

  function validateChromeSession({runId, sessionId, workspaceInstance, tabOrigin}) {
    const sess = db.prepare('SELECT * FROM radar_chrome_sessions WHERE session_id=? AND run_id=?')
      .bind(sessionId || '', runId || '').first();
    if (!sess) return {ok: false, status: 404, error: 'session_not_found'};
    if (sess.workspace_instance !== workspaceInstance) return {ok: false, status: 412, error: 'workspace_instance_changed'};
    if (sess.tab_origin !== tabOrigin) return {ok: false, status: 403, error: 'origin_rejected'};
    if (!['active', 'waiting_verify'].includes(sess.status)) return {ok: false, status: 409, error: 'session_closed'};
    if (sess.expires_at <= now()) {
      const at = new Date(now()).toISOString();
      db.prepare("UPDATE radar_chrome_sessions SET status='expired', updated_at=? WHERE session_id=?").bind(at, sess.session_id).run();
      db.prepare("UPDATE radar_jobs SET status='failed', reason_code='session_expired', finished_at=? WHERE run_id=? AND status IN ('queued','running')")
        .bind(at, sess.run_id).run();
      store.finishRun(sess.run_id, {status: 'failed', errorCode: 'session_expired'});
      const run = db.prepare('SELECT lease FROM radar_runs WHERE run_id=?').bind(sess.run_id).first();
      if (run?.lease) db.prepare('UPDATE product_radar_schedule SET lease=NULL, lease_until=0 WHERE id=1 AND lease=?').bind(run.lease).run();
      return {ok: false, status: 410, error: 'session_expired'};
    }
    const run = db.prepare('SELECT * FROM radar_runs WHERE run_id=?').bind(sess.run_id).first();
    if (!run || run.status !== 'running' || !store.verifyLease(run.lease)) {
      return {ok: false, status: 409, error: 'lease_lost'};
    }
    return {ok: true, session: sess, run};
  }

  function nextChromeJob(params) {
    const check = validateChromeSession(params);
    if (!check.ok) return check;
    const {session, run} = check;
    // Renew lease & session window on active polling
    const nextExp = now() + LEASE_DURATION_MS;
    db.prepare('UPDATE radar_chrome_sessions SET expires_at=?, updated_at=? WHERE session_id=?')
      .bind(nextExp, new Date(now()).toISOString(), session.session_id).run();
    renewLease(run.lease);

    // Return an in-flight running job first (survives MV3 service worker restart!), else next queued job.
    let job = db.prepare(
      "SELECT * FROM radar_jobs WHERE run_id=? AND status='running' ORDER BY rowid ASC LIMIT 1"
    ).bind(run.run_id).first();
    if (!job) {
      job = db.prepare(
        "SELECT * FROM radar_jobs WHERE run_id=? AND status='queued' ORDER BY rowid ASC LIMIT 1"
      ).bind(run.run_id).first();
      if (job) {
        store.markJobRunning(job.job_id, {adapter: 'chrome_auto', parserVersion: PARSER_VERSION});
        store.updateSourceAttempt(job.source, {
          status: 'running',
          discoveryDelta: job.job_kind === 'discover' ? 1 : 0,
          recheckDelta: job.job_kind === 'recheck' ? 1 : 0
        });
      }
    }
    if (!job) {
      finishChromeSession({...params, status: 'completed'});
      return {ok: true, done: true, job: null};
    }
    return {
      ok: true,
      done: false,
      expiresAt: nextExp,
      job: {
        jobId: job.job_id,
        source: job.source,
        sector: job.sector,
        jobKind: job.job_kind,
        targetId: job.target_id,
        url: job.target_url
      }
    };
  }

  function reportChromeJob(params) {
    const check = validateChromeSession(params);
    if (!check.ok) return check;
    const {session, run} = check;
    const job = db.prepare('SELECT * FROM radar_jobs WHERE job_id=? AND run_id=?')
      .bind(params.jobId || '', run.run_id).first();
    if (!job) return {ok: false, status: 404, error: 'job_not_found'};

    if (params.status === 'waiting_verify') {
      db.prepare("UPDATE radar_chrome_sessions SET status='waiting_verify', updated_at=? WHERE session_id=?")
        .bind(new Date(now()).toISOString(), session.session_id).run();
      return {ok: true, waiting: true};
    }
    db.prepare("UPDATE radar_chrome_sessions SET status='active', updated_at=? WHERE session_id=?")
      .bind(new Date(now()).toISOString(), session.session_id).run();

    const dest = validateFinalUrlForJob(job, params.finalUrl);
    const effectiveStatus = dest.ok ? params.status : (dest.reason === 'region_mismatch' ? 'blocked' : 'failed');
    const effectiveReason = dest.ok ? (params.reason || null) : dest.reason;
    const rows = dest.ok && Array.isArray(params.rows) ? params.rows : [];

    let result;
    if (effectiveStatus === 'saved' && rows.length > 0) {
      const batch = validateCardBatch({
        source: job.source,
        rows,
        adapter: 'chrome_auto',
        parserVersion: params.parserVersion || PARSER_VERSION
      }, {
        source: job.source,
        adapter: 'chrome_auto',
        sector: job.sector,
        runId: run.run_id,
        jobId: job.job_id,
        now: new Date(now()).toISOString()
      });
      if (!batch.ok) return {ok: false, status: 422, error: batch.error, reasons: batch.reasons};
      result = store.commitJobBatch({
        runId: run.run_id,
        jobId: job.job_id,
        batchSeq: Number.isSafeInteger(params.batchSeq) ? params.batchSeq : 0,
        source: job.source,
        rows: batch.rows,
        stats: {...batch, detail: params.stats || {}},
        jobStatus: batch.accepted > 0 ? 'saved' : 'failed',
        reasonCode: batch.accepted > 0 ? null : 'all_rows_rejected',
        finalUrl: params.finalUrl || null,
        expectedLease: run.lease
      });
      if (result.conflict) return {ok: false, status: 409, error: 'batch_conflict'};
    } else {
      store.finishJob(job.job_id, {
        status: effectiveStatus === 'saved' ? 'failed' : (effectiveStatus || 'failed'),
        reasonCode: effectiveReason || 'dom_changed',
        finalUrl: params.finalUrl || null,
        detail: params.stats || {}
      });
      store.updateSourceAttempt(job.source, {
        status: effectiveStatus || 'failed',
        reason: effectiveReason,
        success: effectiveStatus === 'empty'
      });
      if (effectiveStatus === 'blocked') {
        store.skipJobsForSource(run.run_id, job.source, job.job_id, 'stopped_by_job');
      }
      result = {ok: true, accepted: 0, rejected: 0, duplicate: 0, received: rows.length};
    }

    const remaining = db.prepare(
      "SELECT COUNT(*) AS n FROM radar_jobs WHERE run_id=? AND status IN ('queued','running')"
    ).bind(run.run_id).first().n;
    if (remaining === 0) {
      finishChromeSession({...params, status: 'completed'});
    }
    return {...result, remaining};
  }

  function finishChromeSession({runId, sessionId, workspaceInstance, tabOrigin, status = 'cancelled', reason = null}) {
    const sess = db.prepare('SELECT * FROM radar_chrome_sessions WHERE session_id=? AND run_id=?')
      .bind(sessionId || '', runId || '').first();
    if (!sess) return {ok: false, status: 404, error: 'session_not_found'};
    if (sess.workspace_instance !== workspaceInstance) return {ok: false, status: 412, error: 'workspace_instance_changed'};
    if (sess.tab_origin !== tabOrigin) return {ok: false, status: 403, error: 'origin_rejected'};

    const at = new Date(now()).toISOString();
    const closedStatus = status === 'completed' ? 'completed' : 'cancelled';
    db.prepare('UPDATE radar_chrome_sessions SET status=?, updated_at=? WHERE session_id=?')
      .bind(closedStatus, at, sess.session_id).run();
    if (closedStatus !== 'completed') {
      db.prepare(
        "UPDATE radar_jobs SET status='cancelled', reason_code=?, finished_at=? WHERE run_id=? AND status IN ('queued','running')"
      ).bind(reason || 'cancelled', at, sess.run_id).run();
    }
    const counts = db.prepare('SELECT status, COUNT(*) AS n FROM radar_jobs WHERE run_id=? GROUP BY status')
      .bind(sess.run_id).all().results;
    const byStatus = Object.fromEntries(counts.map(r => [r.status, r.n]));
    const runStatus = closedStatus !== 'completed' ? 'cancelled' :
      (byStatus.saved && (byStatus.blocked || byStatus.failed || byStatus.skipped) ? 'partial' :
       byStatus.saved ? 'saved' : byStatus.blocked ? 'blocked' : 'failed');
    store.finishRun(sess.run_id, {status: runStatus, summary: byStatus, errorCode: reason});
    const run = db.prepare('SELECT lease FROM radar_runs WHERE run_id=?').bind(sess.run_id).first();
    if (run?.lease) {
      db.prepare('UPDATE product_radar_schedule SET lease=NULL, lease_until=0 WHERE id=1 AND lease=?').bind(run.lease).run();
    }
    if (activeRunId === sess.run_id) {
      activeRunId = null;
      activeLease = null;
    }
    return {ok: true, status: runStatus, summary: byStatus};
  }

  function tick() {
    store.pruneRetention({directory});
    const schedule = readSchedule();
    const currentMs = now();
    const today = dayOf(currentMs);
    const utcHour = new Date(currentMs).getUTCHours();
    if (schedule.enabled && schedule.last_day !== today && utcHour >= dailyScheduleHourUtc) {
      start('daily', {scheduledAt: `${today}T${String(dailyScheduleHourUtc).padStart(2, '0')}:00:00.000Z`});
    }
  }

  let interval = null;
  if (!disableAutoTick) {
    tick();
    interval = setInterval(() => {
      try { tick(); } catch { console.error('Unable to check the local radar schedule.'); }
    }, 60000);
    interval.unref();
  }

  return {
    store,
    current,
    start,
    cancel,
    tick,
    importCards,
    importManualWatch: samples => store.importManualWatchSamples(samples),
    importReportBuffer: ({buffer, fileName, sourceKind, accountKey, importMode}) => {
      const staged = stageReportBuffer({buffer, fileName, sourceKind, accountKey, now: new Date(now()).toISOString()});
      if (!staged.ok) {
        staged.sourceKind = sourceKind;
        staged.accountKey = accountKey;
        staged.fileName = fileName;
      }
      return commitStagedReport(db, store, staged, {importMode, now});
    },
    importReportFile: opts => importReportFile(db, store, {...opts, now}),
    scanWatchedFolder: opts => scanWatchedFolder(db, store, {...opts, now}),
    freezeCohort: opts => store.freezeCohort(opts),
    recordLink: opts => store.recordLink(opts),
    setSourcePolicy: opts => store.setSourcePolicy(opts),
    quarantineParserVersion: (ver, reason) => store.quarantineParserVersion(ver, reason),
    startChromeSession,
    nextChromeJob,
    reportChromeJob,
    finishChromeSession,
    waitForIdle: () => running ?? Promise.resolve(),
    enable(enabled) {
      db.prepare('UPDATE product_radar_schedule SET enabled=? WHERE id=1').bind(Number(enabled)).run();
      if (enabled) {
        const schedule = readSchedule();
        const today = dayOf(now());
        if (schedule.last_day !== today) start('daily');
      }
    },
    close() {
      if (interval) clearInterval(interval);
      lifecycleController.abort();
      if (runController) runController.abort();
      if (activeLease) {
        db.prepare('UPDATE product_radar_schedule SET lease_until=0, last_day=NULL WHERE id=1 AND lease=?')
          .bind(activeLease).run();
      }
    }
  };
}

import { createHash, randomUUID } from 'node:crypto';
import { readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import Watch from '../tiktok-shop-watch.js';
import { compareObservations, entityUid, isUnsafeText, productName } from './product-signals.mjs';

const dayMs = 86400000;
const dayOf = ms => new Date(ms).toISOString().slice(0, 10);

function payloadHash(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

export function createRadarStore(db, {now = () => Date.now()} = {}) {
  const tx = fn => (typeof db.transaction === 'function' ? db.transaction(fn) : fn());

  function ensureSourceState(source, defaults = {}) {
    const existing = db.prepare('SELECT * FROM radar_source_state WHERE source=?').bind(source).first();
    if (existing) return existing;
    db.prepare('INSERT INTO radar_source_state(source, permission_status, enabled) VALUES (?,?,?)')
      .bind(source, defaults.permission_status || 'unknown', defaults.enabled === false ? 0 : 1).run();
    return db.prepare('SELECT * FROM radar_source_state WHERE source=?').bind(source).first();
  }

  function configureSources({permissions = null, disabledSources = null} = {}) {
    const disabled = Array.isArray(disabledSources) ? new Set(disabledSources) : null;
    for (const source of ['shop', 'tiktok', 'youtube', 'local_report', 'community']) {
      ensureSourceState(source);
      if (permissions && permissions[source] && ['unknown', 'allowed', 'restricted', 'revoked'].includes(permissions[source])) {
        db.prepare('UPDATE radar_source_state SET permission_status=? WHERE source=?')
          .bind(permissions[source], source).run();
      }
      if (disabled !== null) {
        db.prepare('UPDATE radar_source_state SET enabled=? WHERE source=?')
          .bind(disabled.has(source) ? 0 : 1, source).run();
      }
    }
  }

  function setSourcePolicy({source, permissionStatus, enabled} = {}) {
    if (!['shop', 'tiktok', 'youtube', 'local_report', 'community'].includes(source)) {
      return {ok: false, error: 'invalid_source'};
    }
    ensureSourceState(source);
    if (permissionStatus !== undefined) {
      if (!['unknown', 'allowed', 'restricted', 'revoked'].includes(permissionStatus)) {
        return {ok: false, error: 'invalid_permission'};
      }
      db.prepare('UPDATE radar_source_state SET permission_status=? WHERE source=?')
        .bind(permissionStatus, source).run();
    }
    if (enabled !== undefined) {
      db.prepare('UPDATE radar_source_state SET enabled=? WHERE source=?')
        .bind(enabled ? 1 : 0, source).run();
    }
    return {ok: true, state: ensureSourceState(source)};
  }

  function createRun({mode, lease = null, parserVersion = '', scheduledAt = null, startedAt}) {
    const runId = randomUUID();
    const at = startedAt || new Date(now()).toISOString();
    db.prepare(
      'INSERT INTO radar_runs(run_id, mode, status, lease, parser_version, scheduled_at, started_at) VALUES (?,?,?,?,?,?,?)'
    ).bind(runId, mode, 'running', lease, parserVersion, scheduledAt, at).run();
    return runId;
  }

  function createJob({
    runId, source, jobKind, sector = '', targetId = null, targetUrl = null,
    market = 'US', dataScope = 'market', adapter = '', mode = 'manual',
    parserVersion = '', scheduledAt = null
  }) {
    const jobId = randomUUID();
    db.prepare(
      'INSERT INTO radar_jobs(job_id, run_id, source, job_kind, sector, target_id, target_url, market, data_scope, adapter, mode, parser_version, status, scheduled_at) ' +
      'VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
    ).bind(
      jobId, runId, source, jobKind, sector, targetId, targetUrl,
      market, dataScope, adapter, mode, parserVersion, 'queued', scheduledAt
    ).run();
    return jobId;
  }

  function markJobRunning(jobId, {adapter, parserVersion} = {}) {
    const at = new Date(now()).toISOString();
    db.prepare(
      'UPDATE radar_jobs SET status=?, attempts=attempts+1, attempted_at=COALESCE(attempted_at, ?), started_at=?, ' +
      'adapter=COALESCE(NULLIF(?, \'\'), adapter), parser_version=COALESCE(NULLIF(?, \'\'), parser_version) WHERE job_id=?'
    ).bind('running', at, at, adapter || '', parserVersion || '', jobId).run();
    return at;
  }

  function finishJob(jobId, {
    status, reasonCode = null, blockedByJobId = null, httpStatus = null, finalUrl = null,
    received = 0, accepted = 0, duplicate = 0, rejected = 0, exactCounter = 0, missingField = 0,
    detail = {}
  }) {
    const at = new Date(now()).toISOString();
    db.prepare(
      'UPDATE radar_jobs SET status=?, reason_code=?, blocked_by_job_id=?, finished_at=?, ' +
      'received_count=?, accepted_count=?, duplicate_count=?, rejected_count=?, ' +
      'exact_counter_count=?, missing_field_count=?, http_status=?, final_url=?, detail_json=? WHERE job_id=?'
    ).bind(
      status, reasonCode, blockedByJobId, at,
      received, accepted, duplicate, rejected, exactCounter, missingField,
      httpStatus, finalUrl, JSON.stringify(detail || {}), jobId
    ).run();
  }

  function skipJobsForSource(runId, source, blockedByJobId, reasonCode = 'stopped_by_job') {
    const at = new Date(now()).toISOString();
    const pending = db.prepare(
      "SELECT job_id FROM radar_jobs WHERE run_id=? AND source=? AND status='queued'"
    ).bind(runId, source).all().results;
    for (const row of pending) {
      db.prepare(
        "UPDATE radar_jobs SET status='skipped', reason_code=?, blocked_by_job_id=?, finished_at=? WHERE job_id=?"
      ).bind(reasonCode, blockedByJobId, at, row.job_id).run();
    }
    return pending.length;
  }

  function finishRun(runId, {status, summary = {}, errorCode = null, discoveryUsed = 0, recheckUsed = 0}) {
    const at = new Date(now()).toISOString();
    db.prepare(
      'UPDATE radar_runs SET status=?, finished_at=?, summary_json=?, error_code=?, ' +
      'budget_discovery_used=?, budget_recheck_used=? WHERE run_id=?'
    ).bind(status, at, JSON.stringify(summary), errorCode, discoveryUsed, recheckUsed, runId).run();
  }

  function recoverInterruptedRuns() {
    const at = new Date(now()).toISOString();
    const staleRuns = db.prepare("SELECT run_id FROM radar_runs WHERE status='running'").bind().all().results;
    for (const {run_id} of staleRuns) {
      db.prepare(
        "UPDATE radar_jobs SET status='failed', reason_code='process_lost', finished_at=? " +
        "WHERE run_id=? AND status IN ('queued','running')"
      ).bind(at, run_id).run();
      db.prepare(
        "UPDATE radar_runs SET status='failed', error_code='process_lost', finished_at=? WHERE run_id=?"
      ).bind(at, run_id).run();
    }
    db.prepare(
      "UPDATE radar_chrome_sessions SET status='expired', updated_at=? WHERE status IN ('active','waiting_verify')"
    ).bind(at).run();
    return staleRuns.length;
  }

  function verifyLease(expectedLease) {
    if (!expectedLease) return true;
    const sched = db.prepare('SELECT lease, lease_until FROM product_radar_schedule WHERE id=1').bind().first();
    return Boolean(sched && sched.lease === expectedLease && sched.lease_until > now());
  }

  function updateSourceAttempt(source, {status, reason = null, success = false, retryAfterMs = null, discoveryDelta = 0, recheckDelta = 0}) {
    const currentMs = now();
    const at = new Date(currentMs).toISOString();
    const day = at.slice(0, 10);
    const state = ensureSourceState(source);
    const resetBudget = state.budget_day !== day;
    const nextDiscovery = (resetBudget ? 0 : state.discovery_used) + discoveryDelta;
    const nextRecheck = (resetBudget ? 0 : state.recheck_used) + recheckDelta;
    const nextRetry = retryAfterMs !== null ? retryAfterMs : state.retry_after_ms;
    db.prepare(
      'UPDATE radar_source_state SET last_attempt_at=?, last_attempt_day=?, ' +
      'last_success_at=CASE WHEN ? THEN ? ELSE last_success_at END, ' +
      'last_success_day=CASE WHEN ? THEN ? ELSE last_success_day END, ' +
      'last_status=?, last_reason=?, retry_after_ms=?, budget_day=?, discovery_used=?, recheck_used=? WHERE source=?'
    ).bind(
      at, day,
      success ? 1 : 0, at,
      success ? 1 : 0, day,
      status, reason, nextRetry, day, nextDiscovery, nextRecheck, source
    ).run();
  }

  function getSourceBudget(source) {
    const day = dayOf(now());
    const state = ensureSourceState(source);
    if (state.budget_day !== day) {
      return {day, discoveryUsed: 0, recheckUsed: 0, retryAfterMs: state.retry_after_ms};
    }
    return {
      day,
      discoveryUsed: state.discovery_used,
      recheckUsed: state.recheck_used,
      retryAfterMs: state.retry_after_ms
    };
  }

  function getTotalDailyBudget() {
    const day = dayOf(now());
    const row = db.prepare(
      "SELECT COALESCE(SUM(CASE WHEN budget_day=? THEN discovery_used ELSE 0 END), 0) AS discovery, " +
      "COALESCE(SUM(CASE WHEN budget_day=? THEN recheck_used ELSE 0 END), 0) AS recheck " +
      "FROM radar_source_state WHERE source IN ('shop','tiktok')"
    ).bind(day, day).first();
    return {day, discoveryUsed: row?.discovery ?? 0, recheckUsed: row?.recheck ?? 0};
  }

  function upsertEntityAndObservation(row, {runId = null, jobId = null, fileHash = null, revision = 1} = {}) {
    const uid = row.entity_uid || entityUid({
      source: row.source,
      market: row.market || 'US',
      dataScope: row.data_scope || 'market',
      entityKind: row.entity_kind || (row.source === 'shop' ? 'listing' : 'video'),
      externalId: String(row.external_id ?? row.id)
    });
    const observedAt = row.observed_at;
    const ingestedAt = row.ingested_at || new Date(now()).toISOString();
    const dayUtc = row.day_utc || observedAt.slice(0, 10);
    const existing = db.prepare('SELECT entity_uid, first_seen_at, last_observed_at FROM radar_entities WHERE entity_uid=?')
      .bind(uid).first();
    if (!existing) {
      db.prepare(
        'INSERT INTO radar_entities(entity_uid, source, market, data_scope, entity_kind, external_id, canonical_url, title, keyword, ' +
        'creator_key, creator_name, seller_id, variant_id, published_at, first_seen_at, last_observed_at, last_attempt_at, last_success_at, ' +
        'last_comparable_day, last_recheck_status, last_recheck_at, latest_parser_version) ' +
        'VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
      ).bind(
        uid, row.source, row.market || 'US', row.data_scope || 'market',
        row.entity_kind || (row.source === 'shop' ? 'listing' : 'video'),
        String(row.external_id ?? row.id), row.canonical_url ?? row.url, row.title,
        row.keyword || '', row.creator_key ?? null, row.creator_name ?? row.creator ?? null,
        row.seller_id ?? null, row.variant_id ?? null, row.published_at ?? row.publishedAt ?? null,
        row.first_seen_at || observedAt, observedAt, ingestedAt, observedAt,
        row.precision === 'exact' ? dayUtc : null,
        row.recheck_status ?? 'seen_again', observedAt, row.parser_version || ''
      ).run();
    } else {
      const nextLastObs = existing.last_observed_at > observedAt ? existing.last_observed_at : observedAt;
      const nextFirst = existing.first_seen_at < (row.first_seen_at || observedAt) ? existing.first_seen_at : (row.first_seen_at || observedAt);
      db.prepare(
        'UPDATE radar_entities SET canonical_url=?, title=?, keyword=CASE WHEN ?!=\'\' THEN ? ELSE keyword END, ' +
        'creator_key=COALESCE(?, creator_key), creator_name=COALESCE(?, creator_name), ' +
        'seller_id=COALESCE(?, seller_id), variant_id=COALESCE(?, variant_id), published_at=COALESCE(?, published_at), ' +
        'first_seen_at=?, last_observed_at=?, last_attempt_at=?, last_success_at=?, ' +
        'last_comparable_day=CASE WHEN ?=\'exact\' AND (last_comparable_day IS NULL OR last_comparable_day < ?) THEN ? ELSE last_comparable_day END, ' +
        'last_recheck_status=\'seen_again\', last_recheck_at=?, latest_parser_version=? WHERE entity_uid=?'
      ).bind(
        row.canonical_url ?? row.url, row.title, row.keyword || '', row.keyword || '',
        row.creator_key ?? null, row.creator_name ?? row.creator ?? null,
        row.seller_id ?? null, row.variant_id ?? null, row.published_at ?? row.publishedAt ?? null,
        nextFirst, nextLastObs, ingestedAt, nextLastObs,
        row.precision, dayUtc, dayUtc, observedAt, row.parser_version || '', uid
      ).run();
    }

    const sector = row.sector || '';
    const adapter = row.adapter || 'unknown';
    db.prepare(
      'INSERT INTO radar_entity_discoveries(entity_uid, sector, adapter, first_seen_at, last_seen_at) VALUES (?,?,?,?,?) ' +
      'ON CONFLICT(entity_uid, sector, adapter) DO UPDATE SET last_seen_at=CASE WHEN excluded.last_seen_at > last_seen_at THEN excluded.last_seen_at ELSE last_seen_at END'
    ).bind(uid, sector, adapter, observedAt, observedAt).run();

    const obsId = randomUUID();
    db.prepare(
      'INSERT INTO radar_observations(obs_id, entity_uid, run_id, job_id, source, market, data_scope, adapter, sector, parser_version, ' +
      'observed_at, ingested_at, time_precision, day_utc, report_period_start, report_period_end, report_timezone, metric, subject, basis, ' +
      'raw_label, exact_value, precision, missing_reason, currency, price_minor, price_role, comments, file_hash, revision, quarantined) ' +
      'VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)'
    ).bind(
      obsId, uid, runId ?? row.run_id ?? null, jobId ?? row.job_id ?? null,
      row.source, row.market || 'US', row.data_scope || 'market', adapter, sector, row.parser_version || '',
      observedAt, ingestedAt, row.time_precision || 'timestamp', dayUtc,
      row.report_period_start ?? null, row.report_period_end ?? null, row.report_timezone ?? null,
      row.metric, row.subject, row.basis || 'unknown',
      row.raw_label ?? null, row.exact_value ?? null, row.precision, row.missing_reason ?? null,
      row.currency ?? null, row.price_minor ?? null, row.price_role ?? null, row.comments ?? null,
      fileHash, revision
    ).run();
    return {uid, obsId};
  }

  function commitJobBatch({
    runId = null, jobId, batchSeq = 0, source, rows, stats = {},
    jobStatus = 'saved', reasonCode = null, httpStatus = null, finalUrl = null,
    expectedLease = null, failAfterFirst = false, updateSource = true
  }) {
    const batchKey = `${jobId}:${batchSeq}`;
    const fingerprint = payloadHash({
      source,
      jobStatus,
      reasonCode,
      rows: rows.map(r => ({
        id: r.external_id ?? r.id,
        url: r.canonical_url ?? r.url,
        title: r.title,
        raw_label: r.raw_label ?? null,
        exact_value: r.exact_value ?? null,
        price_minor: r.price_minor ?? null
      }))
    });

    return tx(() => {
      if (expectedLease && !verifyLease(expectedLease)) {
        return {ok: false, error: 'lease_lost'};
      }
      const receipt = db.prepare('SELECT payload_hash, result_json FROM radar_batch_receipts WHERE batch_key=?')
        .bind(batchKey).first();
      if (receipt) {
        if (receipt.payload_hash === fingerprint) {
          return {...JSON.parse(receipt.result_json), idempotentReplay: true};
        }
        return {ok: false, conflict: true, error: 'batch_conflict'};
      }

      let inserted = 0;
      for (const row of rows) {
        upsertEntityAndObservation(row, {runId, jobId});
        inserted++;
        if (failAfterFirst) {
          throw Error('simulated_mid_transaction_failure');
        }
      }

      if (jobId) {
        const existsJob = db.prepare('SELECT job_id FROM radar_jobs WHERE job_id=?').bind(jobId).first();
        if (existsJob) {
          finishJob(jobId, {
            status: jobStatus,
            reasonCode,
            httpStatus,
            finalUrl,
            received: stats.received ?? rows.length,
            accepted: stats.accepted ?? inserted,
            duplicate: stats.duplicate ?? 0,
            rejected: stats.rejected ?? 0,
            exactCounter: stats.exactCounterCount ?? rows.filter(r => r.precision === 'exact').length,
            missingField: stats.missingFieldCount ?? rows.filter(r => r.precision === 'missing' || r.precision === 'ambiguous').length,
            detail: stats.detail || {}
          });
        }
      }

      if (updateSource && source) {
        updateSourceAttempt(source, {
          status: jobStatus,
          reason: reasonCode,
          success: inserted > 0 || jobStatus === 'empty'
        });
      }

      const result = {
        ok: true,
        idempotentReplay: false,
        conflict: false,
        batchKey,
        inserted,
        received: stats.received ?? rows.length,
        accepted: stats.accepted ?? inserted,
        duplicate: stats.duplicate ?? 0,
        rejected: stats.rejected ?? 0,
        reasons: stats.reasons || {}
      };
      db.prepare(
        'INSERT INTO radar_batch_receipts(batch_key, job_id, batch_seq, payload_hash, result_json, created_at) VALUES (?,?,?,?,?,?)'
      ).bind(batchKey, jobId, batchSeq, fingerprint, JSON.stringify(result), new Date(now()).toISOString()).run();
      return result;
    });
  }

  function recordLink({listingUid, videoUid, relation, evidenceUrl = null, confirmedAt = null, promotionStatus = 'unknown', source = 'manual'}) {
    if (!['direct_product_link', 'report_id_pair', 'seller_confirmed', 'same_topic', 'rejected'].includes(relation)) {
      throw Error('Invalid link relation');
    }
    const at = new Date(now()).toISOString();
    const linkId = randomUUID();
    db.prepare(
      'INSERT INTO radar_links(link_id, listing_uid, video_uid, relation, evidence_url, confirmed_at, promotion_status, source, created_at) ' +
      'VALUES (?,?,?,?,?,?,?,?,?) ' +
      'ON CONFLICT(listing_uid, video_uid, relation) DO UPDATE SET evidence_url=COALESCE(excluded.evidence_url, evidence_url), ' +
      'confirmed_at=COALESCE(excluded.confirmed_at, confirmed_at), promotion_status=excluded.promotion_status'
    ).bind(linkId, listingUid, videoUid, relation, evidenceUrl, confirmedAt || at, promotionStatus, source, at).run();
    return linkId;
  }

  function migrateLegacyScans() {
    const scans = db.prepare('SELECT day, source, scope, observed_at, records FROM product_radar_scans ORDER BY day, observed_at')
      .bind().all().results;
    let migratedScans = 0;
    let migratedRows = 0;
    for (const scan of scans) {
      const scanKey = `${scan.day}|${scan.source}|${scan.scope}|${scan.observed_at}`;
      const done = db.prepare('SELECT scan_key FROM radar_legacy_migrated WHERE scan_key=?').bind(scanKey).first();
      if (done) continue;
      const records = JSON.parse(scan.records || '[]');
      tx(() => {
        const source = scan.source === 'related' ? 'youtube' : scan.source;
        const entityKind = source === 'shop' ? 'listing' : 'video';
        const adapter = scan.scope === 'chrome' ? 'chrome_legacy' : (source === 'youtube' ? 'youtube_api' : 'legacy_0017');
        for (const item of records) {
          if (!item?.id || !item?.url || !item?.title) continue;
          const exact = Number.isSafeInteger(item.counter) && item.counter >= 0 ? item.counter : null;
          const display = item.display ?? (exact === null ? null : String(exact));
          let precision = 'missing';
          if (exact !== null) precision = 'exact';
          else if (display && /\+$/.test(display)) precision = 'lower_bound';
          else if (display && /[KM]$/i.test(display)) precision = 'rounded';
          const observedAt = item.capturedAt || scan.observed_at;
          const priceMinor = typeof item.price === 'number' && Number.isFinite(item.price) && item.price > 0
            ? Math.round(item.price * 100) : null;
          upsertEntityAndObservation({
            source,
            market: 'US',
            data_scope: 'market',
            entity_kind: entityKind,
            external_id: String(item.id),
            canonical_url: item.url,
            title: item.title,
            keyword: item.keyword || productName(item.title),
            creator_key: item.creatorId || (item.creator ? item.creator.toLowerCase() : null),
            creator_name: item.creator || null,
            published_at: item.publishedAt || null,
            first_seen_at: item.foundOn ? item.foundOn + 'T00:00:00.000Z' : observedAt,
            observed_at: observedAt,
            ingested_at: observedAt,
            time_precision: 'timestamp',
            day_utc: scan.day,
            sector: scan.scope,
            adapter,
            parser_version: 'legacy/0017',
            metric: source === 'shop' ? 'sold_counter' : 'views',
            subject: entityKind,
            basis: source === 'youtube' ? 'cumulative' : 'unknown',
            raw_label: display,
            exact_value: exact,
            precision,
            missing_reason: precision === 'missing' ? (source === 'shop' ? 'missing_counter' : 'missing_views') : null,
            currency: priceMinor === null ? null : 'USD',
            price_minor: priceMinor,
            price_role: priceMinor === null ? null : 'offer',
            comments: Number.isSafeInteger(item.comments) ? item.comments : null
          });
          migratedRows++;
        }
        db.prepare('INSERT INTO radar_legacy_migrated(scan_key, observed_at, migrated_at) VALUES (?,?,?)')
          .bind(scanKey, scan.observed_at, new Date(now()).toISOString()).run();
        migratedScans++;
      });
    }
    // Backfill source timestamps from migrated observations so UI never shows "Chưa có" when data exists.
    const obsBySource = db.prepare(
      'SELECT source, MAX(observed_at) AS max_obs, MAX(day_utc) AS max_day FROM radar_observations WHERE quarantined=0 GROUP BY source'
    ).bind().all().results;
    for (const row of obsBySource) {
      const state = ensureSourceState(row.source);
      if (!state.last_success_at && row.max_obs) {
        db.prepare(
          'UPDATE radar_source_state SET last_attempt_at=COALESCE(last_attempt_at, ?), ' +
          'last_attempt_day=COALESCE(last_attempt_day, ?), last_success_at=?, last_success_day=?, ' +
          "last_status=COALESCE(last_status, 'saved') WHERE source=?"
        ).bind(row.max_obs, row.max_day, row.max_obs, row.max_day, row.source).run();
      }
    }
    return {migratedScans, migratedRows};
  }

  function importManualWatchSamples(samples) {
    if (!Array.isArray(samples) || samples.length > 200) {
      return {ok: false, error: 'invalid_samples', received: 0, accepted: 0, duplicate: 0, rejected: 0};
    }
    const ingestedAt = new Date(now()).toISOString();
    const runId = createRun({mode: 'manual_watch_import', parserVersion: 'manual-watch/1.0', startedAt: ingestedAt});
    const jobId = createJob({
      runId, source: 'shop', jobKind: 'import_cards', sector: 'manual_watch',
      market: 'US', dataScope: 'manual_local', adapter: 'manual_watch', mode: 'manual', parserVersion: 'manual-watch/1.0'
    });
    markJobRunning(jobId, {adapter: 'manual_watch', parserVersion: 'manual-watch/1.0'});
    let accepted = 0, duplicate = 0, rejected = 0;
    const reasons = {};
    const addReason = code => { reasons[code] = (reasons[code] || 0) + 1; };

    tx(() => {
      for (const sample of samples) {
        const parsed = Watch.parseListingURL(sample?.url);
        if (!parsed.ok) { rejected++; addReason(parsed.reason); continue; }
        const title = typeof sample?.title === 'string' ? sample.title.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
        if (!title || isUnsafeText(title)) { rejected++; addReason('invalid_title'); continue; }
        const day = typeof sample?.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(sample.day) ? sample.day : null;
        if (!day) { rejected++; addReason('invalid_day'); continue; }
        const rawSold = typeof sample?.sold === 'string' ? sample.sold : sample?.sold?.label;
        const counter = Watch.classifyCounter(rawSold);
        if (!counter.ok) { rejected++; addReason(counter.reason); continue; }
        const priceRes = Watch.priceToMinor(sample?.price);
        if (!priceRes.ok) { rejected++; addReason(priceRes.reason); continue; }

        const uid = entityUid({source: 'shop', market: 'US', dataScope: 'manual_local', entityKind: 'listing', externalId: parsed.id});
        const already = db.prepare(
          "SELECT obs_id FROM radar_observations WHERE entity_uid=? AND day_utc=? AND adapter='manual_watch' AND COALESCE(raw_label,'')=?"
        ).bind(uid, day, counter.label || '').first();
        if (already) { duplicate++; continue; }

        // Keep day precision explicitly; never fabricate a time of day.
        upsertEntityAndObservation({
          entity_uid: uid,
          source: 'shop',
          market: 'US',
          data_scope: 'manual_local',
          entity_kind: 'listing',
          external_id: parsed.id,
          canonical_url: parsed.url,
          title,
          keyword: productName(title),
          observed_at: day + 'T00:00:00.000Z',
          ingested_at: ingestedAt,
          time_precision: 'day',
          day_utc: day,
          sector: 'manual_watch',
          adapter: 'manual_watch',
          parser_version: 'manual-watch/1.0',
          metric: 'sold_counter',
          subject: 'listing',
          basis: 'unknown',
          raw_label: counter.label,
          exact_value: counter.exact,
          precision: counter.precision,
          missing_reason: counter.missingReason,
          currency: priceRes.minor === null ? null : 'USD',
          price_minor: priceRes.minor,
          price_role: priceRes.minor === null ? null : 'offer'
        }, {runId, jobId});
        accepted++;
      }
      finishJob(jobId, {
        status: accepted > 0 ? 'saved' : 'empty',
        received: samples.length, accepted, duplicate, rejected, detail: {reasons}
      });
      finishRun(runId, {status: accepted > 0 ? 'saved' : 'empty', summary: {accepted, duplicate, rejected}});
    });
    return {ok: true, runId, jobId, received: samples.length, accepted, duplicate, rejected, reasons};
  }

  function freezeCohort({cohortId, source, sector = null, limitListing = 10, limitVideo = 5, d0Day = null}) {
    const day = d0Day || dayOf(now());
    const existing = db.prepare('SELECT COUNT(*) AS n FROM radar_watchlist WHERE cohort_id=?').bind(cohortId).first();
    if (existing?.n > 0) {
      return {ok: false, error: 'cohort_already_frozen', cohortId, count: existing.n};
    }
    const at = new Date(now()).toISOString();
    const kind = source === 'shop' ? 'listing' : 'video';
    const limit = kind === 'listing' ? limitListing : limitVideo;
    const rows = db.prepare(
      'SELECT e.entity_uid, e.external_id, o.precision, MIN(o.observed_at) AS first_obs ' +
      'FROM radar_entities e JOIN radar_observations o ON o.entity_uid = e.entity_uid ' +
      'WHERE e.source=? AND e.data_scope=\'market\' AND o.day_utc=? AND o.quarantined=0 ' +
      (sector ? 'AND o.sector=? ' : '') +
      'GROUP BY e.entity_uid ORDER BY first_obs ASC, e.external_id ASC'
    ).bind(...(sector ? [source, day, sector] : [source, day])).all().results;

    const picked = [];
    const seen = new Set();
    if (kind === 'listing') {
      // First up to 5 listings with exact integer counters
      for (const row of rows) {
        if (picked.length >= Math.min(5, limit)) break;
        if (row.precision === 'exact') {
          picked.push({...row, reason: 'exact_counter_top5'});
          seen.add(row.entity_uid);
        }
      }
      // Prefer including abbreviated/rounded samples in remaining slots, then appearance order
      for (const row of rows) {
        if (picked.length >= limit) break;
        if (seen.has(row.entity_uid)) continue;
        if (row.precision === 'rounded' || row.precision === 'lower_bound') {
          picked.push({...row, reason: 'abbreviated_sample'});
          seen.add(row.entity_uid);
        }
      }
      for (const row of rows) {
        if (picked.length >= limit) break;
        if (seen.has(row.entity_uid)) continue;
        picked.push({...row, reason: 'appearance_order'});
        seen.add(row.entity_uid);
      }
    } else {
      for (const row of rows.slice(0, limit)) {
        picked.push({...row, reason: 'video_top5'});
      }
    }

    tx(() => {
      picked.forEach((item, index) => {
        db.prepare(
          'INSERT INTO radar_watchlist(cohort_id, entity_uid, position, selection_reason, frozen, d0_day, d0_precision, active, created_at) ' +
          'VALUES (?,?,?,?,1,?,?,1,?)'
        ).bind(cohortId, item.entity_uid, index + 1, item.reason, day, item.precision, at).run();
      });
    });
    return {
      ok: true,
      cohortId,
      d0Day: day,
      count: picked.length,
      exactCount: picked.filter(p => p.precision === 'exact').length,
      items: picked
    };
  }

  function dueRecheckEntities({source, dayUtc = null, limit = 15}) {
    const day = dayUtc || dayOf(now());
    return db.prepare(
      'SELECT w.cohort_id, w.position, w.selection_reason, w.d0_day, e.* ' +
      'FROM radar_watchlist w JOIN radar_entities e ON e.entity_uid = w.entity_uid ' +
      'WHERE w.active=1 AND e.source=? AND NOT EXISTS (' +
      '  SELECT 1 FROM radar_observations o WHERE o.entity_uid = e.entity_uid AND o.day_utc = ? AND o.quarantined = 0' +
      ') ORDER BY w.position ASC LIMIT ?'
    ).bind(source, day, limit).all().results;
  }

  function recordRecheckOutcome({entityUid: uid, status, attemptedAt = null}) {
    const at = attemptedAt || new Date(now()).toISOString();
    db.prepare(
      'UPDATE radar_entities SET last_attempt_at=?, last_recheck_status=?, last_recheck_at=? WHERE entity_uid=?'
    ).bind(at, status, at, uid).run();
  }

  function quarantineParserVersion(parserVersion, reason) {
    const res = db.prepare(
      'UPDATE radar_observations SET quarantined=1, quarantine_reason=? WHERE parser_version=? AND quarantined=0'
    ).bind(reason || 'parser_quarantined', parserVersion).run();
    return res.meta?.changes ?? 0;
  }

  function pruneRetention({directory = null} = {}) {
    const currentMs = now();
    const cutoff90 = dayOf(currentMs - 89 * dayMs);
    const cutoff30 = dayOf(currentMs - 29 * dayMs);
    const cutoffRuns = new Date(currentMs - 89 * dayMs).toISOString();
    const deleted = tx(() => {
      const legacy = db.prepare(
        "DELETE FROM product_radar_scans WHERE day < ? OR (source IN ('youtube','related') AND day < ?)"
      ).bind(cutoff90, cutoff30).run().meta?.changes ?? 0;
      const obs = db.prepare(
        "DELETE FROM radar_observations WHERE day_utc < ? OR (source='youtube' AND day_utc < ?)"
      ).bind(cutoff90, cutoff30).run().meta?.changes ?? 0;
      const runs = db.prepare('DELETE FROM radar_runs WHERE started_at < ?').bind(cutoffRuns).run().meta?.changes ?? 0;
      db.prepare('DELETE FROM radar_batch_receipts WHERE created_at < ?').bind(cutoffRuns).run();
      db.prepare('DELETE FROM radar_chrome_sessions WHERE updated_at < ?').bind(cutoffRuns).run();
      const entities = db.prepare(
        'DELETE FROM radar_entities WHERE NOT EXISTS (SELECT 1 FROM radar_observations o WHERE o.entity_uid = radar_entities.entity_uid) ' +
        'AND NOT EXISTS (SELECT 1 FROM radar_watchlist w WHERE w.entity_uid = radar_entities.entity_uid AND w.active = 1)'
      ).bind().run().meta?.changes ?? 0;
      return {legacy, obs, runs, entities};
    });

    if (directory) {
      try {
        for (const entry of readdirSync(directory)) {
          if (!entry.startsWith('.backup-')) continue;
          const full = join(directory, entry);
          const st = statSync(full);
          if (currentMs - st.mtimeMs > dayMs) {
            rmSync(full, {recursive: true, force: true});
          }
        }
      } catch { /* Ignore cleanup failure on locked files. */ }
    }
    return deleted;
  }

  function readEntitiesWithObservations({sinceDay = null} = {}) {
    const cutoff = sinceDay || dayOf(now() - 90 * dayMs);
    const entities = db.prepare('SELECT * FROM radar_entities ORDER BY last_observed_at DESC').bind().all().results;
    const obsRows = db.prepare(
      'SELECT * FROM radar_observations WHERE day_utc >= ? AND quarantined = 0 ORDER BY observed_at ASC, revision ASC'
    ).bind(cutoff).all().results;
    const byEntity = new Map();
    for (const obs of obsRows) {
      if (!byEntity.has(obs.entity_uid)) byEntity.set(obs.entity_uid, []);
      byEntity.get(obs.entity_uid).push(obs);
    }
    const links = db.prepare('SELECT * FROM radar_links').bind().all().results;
    return {
      entities: entities
        .filter(e => byEntity.has(e.entity_uid))
        .map(e => ({...e, observations: byEntity.get(e.entity_uid)})),
      links
    };
  }

  function listWatchlist(days = 7, today = null) {
    const day = today || dayOf(now());
    const rows = db.prepare(
      'SELECT w.*, e.source, e.market, e.data_scope, e.entity_kind, e.external_id, e.canonical_url, ' +
      'e.title, e.keyword, e.creator_name, e.first_seen_at, e.last_observed_at, e.last_recheck_status, e.last_recheck_at ' +
      'FROM radar_watchlist w JOIN radar_entities e ON e.entity_uid = w.entity_uid ' +
      'WHERE w.active=1 ORDER BY w.cohort_id DESC, w.position ASC'
    ).bind().all().results;
    return rows.map(row => {
      const obs = db.prepare(
        'SELECT * FROM radar_observations WHERE entity_uid=? AND quarantined=0 ORDER BY observed_at ASC, revision ASC'
      ).bind(row.entity_uid).all().results;
      const cmp = compareObservations(obs, {days, today: day});
      const latest = cmp.dailySeries.at(-1) || null;
      return {
        cohortId: row.cohort_id,
        position: row.position,
        selectionReason: row.selection_reason,
        frozen: Boolean(row.frozen),
        d0Day: row.d0_day,
        d0Precision: row.d0_precision,
        entityUid: row.entity_uid,
        source: row.source,
        entityKind: row.entity_kind,
        id: row.external_id,
        url: row.canonical_url,
        title: row.title,
        creator: row.creator_name,
        lastObservedAt: row.last_observed_at,
        lastObservedDay: latest?.day_utc || null,
        latestCounter: latest?.exact_value ?? null,
        latestDisplay: latest?.raw_label ?? null,
        latestPrecision: latest?.precision ?? 'missing',
        latestAdapter: latest?.adapter ?? null,
        recheckStatus: row.last_recheck_status,
        recheckAt: row.last_recheck_at,
        fresh: cmp.fresh,
        comparisonStatus: cmp.status,
        comparisonLabel: cmp.label,
        delta: cmp.delta,
        observationDays: cmp.dailySeries.length
      };
    });
  }

  function listRecentRuns(limit = 10) {
    const runs = db.prepare('SELECT * FROM radar_runs ORDER BY started_at DESC LIMIT ?').bind(limit).all().results;
    return runs.map(run => {
      const jobs = db.prepare(
        'SELECT job_id, source, job_kind, sector, target_id, adapter, status, reason_code, blocked_by_job_id, ' +
        'attempts, attempted_at, finished_at, received_count, accepted_count, duplicate_count, rejected_count, ' +
        'exact_counter_count, missing_field_count, http_status, final_url ' +
        'FROM radar_jobs WHERE run_id=? ORDER BY rowid ASC'
      ).bind(run.run_id).all().results;
      return {...run, summary: JSON.parse(run.summary_json || '{}'), jobs};
    });
  }

  function readSourceSummaries(today = null) {
    const day = today || dayOf(now());
    const states = db.prepare('SELECT * FROM radar_source_state ORDER BY source').bind().all().results;
    const out = {};
    for (const s of states) {
      const entityStats = db.prepare(
        'SELECT COUNT(DISTINCT e.entity_uid) AS total_ids, ' +
        'COUNT(DISTINCT CASE WHEN o.day_utc=? THEN e.entity_uid END) AS today_ids, ' +
        'COUNT(DISTINCT CASE WHEN o.day_utc=? AND o.precision=\'exact\' THEN e.entity_uid END) AS today_exact_ids, ' +
        'COUNT(DISTINCT CASE WHEN o.day_utc=? AND o.data_scope=\'market\' THEN e.entity_uid END) AS today_market_ids, ' +
        'COUNT(DISTINCT CASE WHEN o.day_utc=? AND o.data_scope=\'owned_account\' THEN e.entity_uid END) AS today_owned_ids, ' +
        'COUNT(DISTINCT CASE WHEN o.day_utc=? AND o.data_scope=\'manual_local\' THEN e.entity_uid END) AS today_manual_ids, ' +
        'MAX(o.observed_at) AS latest_obs_at, MAX(o.day_utc) AS latest_obs_day ' +
        'FROM radar_entities e JOIN radar_observations o ON o.entity_uid = e.entity_uid ' +
        'WHERE e.source=? AND o.quarantined=0'
      ).bind(day, day, day, day, day, s.source).first();

      const dueWatch = db.prepare(
        'SELECT COUNT(*) AS total, ' +
        'SUM(CASE WHEN EXISTS (SELECT 1 FROM radar_observations o WHERE o.entity_uid=w.entity_uid AND o.day_utc=? AND o.quarantined=0) THEN 1 ELSE 0 END) AS seen_today ' +
        'FROM radar_watchlist w JOIN radar_entities e ON e.entity_uid = w.entity_uid WHERE w.active=1 AND e.source=?'
      ).bind(day, s.source).first();

      // Separate latest job status per adapter (T24: Python error never erased by Chrome save!)
      const adapters = db.prepare(
        'SELECT adapter, status, reason_code, accepted_count, exact_counter_count, missing_field_count, attempted_at, finished_at ' +
        'FROM radar_jobs WHERE source=? AND adapter != \'\' ORDER BY COALESCE(finished_at, attempted_at, scheduled_at) DESC LIMIT 20'
      ).bind(s.source).all().results;
      const byAdapter = {};
      for (const row of adapters) {
        if (!byAdapter[row.adapter]) byAdapter[row.adapter] = row;
      }

      const stale = Boolean(entityStats?.latest_obs_day && entityStats.latest_obs_day < day);
      out[s.source] = {
        source: s.source,
        permissionStatus: s.permission_status,
        enabled: Boolean(s.enabled),
        lastAttemptAt: s.last_attempt_at,
        lastAttemptDay: s.last_attempt_day,
        lastSuccessAt: s.last_success_at,
        lastSuccessDay: s.last_success_day,
        lastStatus: s.last_status,
        lastReason: s.last_reason,
        retryAfterMs: s.retry_after_ms,
        budgetDay: s.budget_day,
        discoveryUsed: s.budget_day === day ? s.discovery_used : 0,
        recheckUsed: s.budget_day === day ? s.recheck_used : 0,
        totalIds: entityStats?.total_ids ?? 0,
        todayIds: entityStats?.today_ids ?? 0,
        todayExactIds: entityStats?.today_exact_ids ?? 0,
        todayMarketIds: entityStats?.today_market_ids ?? 0,
        todayOwnedIds: entityStats?.today_owned_ids ?? 0,
        todayManualIds: entityStats?.today_manual_ids ?? 0,
        latestObservedAt: entityStats?.latest_obs_at ?? null,
        latestObservedDay: entityStats?.latest_obs_day ?? null,
        stale,
        watchlistDue: dueWatch?.total ?? 0,
        watchlistSeenToday: dueWatch?.seen_today ?? 0,
        adapters: byAdapter
      };
    }
    return out;
  }

  return {
    ensureSourceState,
    configureSources,
    setSourcePolicy,
    createRun,
    createJob,
    markJobRunning,
    finishJob,
    skipJobsForSource,
    finishRun,
    recoverInterruptedRuns,
    verifyLease,
    updateSourceAttempt,
    getSourceBudget,
    getTotalDailyBudget,
    upsertEntityAndObservation,
    commitJobBatch,
    recordLink,
    migrateLegacyScans,
    importManualWatchSamples,
    freezeCohort,
    dueRecheckEntities,
    recordRecheckOutcome,
    quarantineParserVersion,
    pruneRetention,
    readEntitiesWithObservations,
    listWatchlist,
    listRecentRuns,
    readSourceSummaries
  };
}

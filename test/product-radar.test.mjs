import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { migrations } from '../scripts/build-worker.mjs';
import { localD1 } from '../scripts/local-d1.mjs';
import { createProductRadar } from '../scripts/product-radar.mjs';
import { fetchPublicHtmlJob } from '../scripts/radar-http.mjs';
import { createProxyResolver, fetchWebshareUsProxies, parseProxyUrl } from '../scripts/radar-proxy.mjs';
import {
  compareObservations,
  productName,
  summarize,
  tiktokRows,
  validateCardBatch,
  youtubeRows
} from '../scripts/product-signals.mjs';

const restoreScript = fileURLToPath(new URL('../scripts/restore-local.mjs', import.meta.url));
const listing = {
  url: 'https://shop.tiktok.com/us/pdp/pet-hair-remover/1732799508282446262?ref=track&utm=abc',
  title: 'Pet Hair Remover Roller',
  price: 12.99,
  counter: '435 sold'
};

test('T05/B03: preserves 19-digit string IDs, strips tracking, dedups changed slugs, rejects bad hosts/regions/secrets, keeps legacy compat', () => {
  const batch = validateCardBatch({
    source: 'shop',
    rows: [
      listing,
      // Same 19-digit ID with different slug and tracking -> duplicate
      {url: 'https://shop.tiktok.com/us/pdp/different-slug-name/1732799508282446262?x=1', title: 'Pet Hair Remover Roller', counter: '435'},
      // Fake host
      {url: 'https://fake.example/us/pdp/roller/1732799508282446262', title: 'Fake host item', counter: '10'},
      // Wrong region (BR)
      {url: 'https://shop.tiktok.com/br/pdp/roller/1732799508282446263', title: 'Brazil item', counter: '10'},
      // Missing ID
      {url: 'https://shop.tiktok.com/us/pdp/slug-only', title: 'Missing ID item', counter: '10'},
      // Secret leak in title
      {url: 'https://shop.tiktok.com/us/pdp/roller/1732799508282446264', title: 'Bearer secret_token_xyz roller', counter: '10'},
      // Client spoofing observedAt/market -> server must ignore
      {url: 'https://shop.tiktok.com/us/pdp/1732799508282446265', title: 'Lint Brush', observed_at: '2020-01-01T00:00:00Z', market: 'UK', counter: null}
    ]
  }, {now: '2026-12-17T10:00:00.000Z'});

  assert.equal(batch.ok, true);
  assert.equal(batch.compatibilityMode, true);
  assert.equal(batch.received, 7);
  assert.equal(batch.accepted, 2);
  assert.equal(batch.duplicate, 1);
  assert.equal(batch.rejected, 4);
  assert.equal(batch.reasons.invalid_host, 1);
  assert.equal(batch.reasons.region_mismatch, 1);
  assert.equal(batch.reasons.missing_id, 1);
  assert.equal(batch.reasons.unsafe_content, 1);
  // Never echoes rejected raw data
  assert.ok(!JSON.stringify(batch).includes('secret_token_xyz'));
  assert.equal(batch.rows[0].external_id, '1732799508282446262');
  assert.ok(!batch.rows[0].canonical_url.includes('?'));
  assert.equal(batch.rows[0].price_minor, 1299);
  assert.equal(batch.rows[1].market, 'US');
  assert.equal(batch.rows[1].observed_at, '2026-12-17T10:00:00.000Z');
  assert.equal(batch.rows[1].exact_value, null);
  assert.equal(batch.rows[1].precision, 'missing');

  // Batch > 24 cards rejected
  const tooMany = validateCardBatch({source: 'shop', rows: Array.from({length: 25}, () => listing)});
  assert.equal(tooMany.ok, false);
  assert.equal(tooMany.error, 'batch_too_large');

  assert.equal(productName('DIY diamond painting kit #crafts'), 'diamond painting kit');
  assert.equal(productName('Necessary tool in my car'), '');
  assert.deepEqual(youtubeRows([{title: 'Cable clutter'}], 'cable storage pouch organizer'), []);
});

test('T06/B03: classifies 0, 1,234, 2.1K, 500+, empty, negative, overflow and bad separators strictly', () => {
  const cases = [
    {id: '1730000000000000001', counter: '0', ok: true, exact: 0, precision: 'exact'},
    {id: '1730000000000000002', counter: '1,234 sold', ok: true, exact: 1234, precision: 'exact'},
    {id: '1730000000000000003', counter: '2.1K', ok: true, exact: null, precision: 'rounded', label: '2.1K'},
    {id: '1730000000000000004', counter: '500+', ok: true, exact: null, precision: 'lower_bound', label: '500+'},
    {id: '1730000000000000005', counter: '', ok: true, exact: null, precision: 'missing', label: null},
    {id: '1730000000000000006', counter: '-5', ok: false, reason: 'negative_counter'},
    {id: '1730000000000000007', counter: '1,23', ok: false, reason: 'invalid_counter_format'},
    {id: '1730000000000000008', counter: '999999999999999', ok: false, reason: 'counter_overflow'}
  ];
  for (const c of cases) {
    const res = validateCardBatch({
      source: 'shop',
      adapter: 'playwright',
      parserVersion: 'radar-cards/2.0.0',
      rows: [{url: `https://shop.tiktok.com/us/pdp/item/${c.id}`, title: 'Pet Roller', counter: c.counter}]
    });
    if (c.ok) {
      assert.equal(res.accepted, 1, `Expected accepted for ${c.counter}`);
      assert.equal(res.rows[0].exact_value, c.exact);
      assert.equal(res.rows[0].precision, c.precision);
      if (c.label !== undefined) assert.equal(res.rows[0].raw_label, c.label);
    } else {
      assert.equal(res.rejected, 1, `Expected rejected for ${c.counter}`);
      assert.equal(res.reasons[c.reason], 1, `Expected ${c.reason} for ${c.counter}`);
    }
  }
});

test('T08/C01: first blocked page marks 1 blocked + 2 skipped (never attempted) with blocker ID while other source continues', async t => {
  const db = localD1();
  let clock = Date.parse('2026-12-17T08:00:00Z');
  const research = async () => ({error: 'provider_not_configured'});
  const collect = async (_dir, _interactive, _signal, receive, jobs) => {
    const shopJobs = jobs.filter(j => j.source === 'shop');
    const tiktokJobs = jobs.filter(j => j.source === 'tiktok');
    // Only attempt first shop job -> blocked with verify_required; remaining 2 shop jobs are not opened
    receive({jobId: shopJobs[0].jobId, source: 'shop', scope: shopJobs[0].sector, status: 'blocked', reason: 'verify_required', attempted: true, rows: []});
    // TikTok source continues independently and succeeds
    for (const tj of tiktokJobs) {
      receive({
        jobId: tj.jobId, source: 'tiktok', scope: tj.sector, status: 'saved', attempted: true,
        rows: [{url: `https://www.tiktok.com/@creator1/video/751746961407961000${tiktokJobs.indexOf(tj) + 1}`, title: 'Pet hair roller test', counter: '1,200'}]
      });
    }
    return true;
  };
  const radar = createProductRadar({db, research, collect, now: () => clock, disableAutoTick: true});
  t.after(() => { radar.close(); db.close(); });

  assert.equal(radar.start('scan'), true);
  await radar.waitForIdle();

  const state = radar.current();
  const [run] = state.recentRuns;
  assert.equal(run.status, 'partial');
  const shopJobs = run.jobs.filter(j => j.source === 'shop');
  assert.equal(shopJobs.length, 3);
  assert.equal(shopJobs[0].status, 'blocked');
  assert.equal(shopJobs[0].reason_code, 'verify_required');
  assert.ok(shopJobs[0].attempted_at);
  for (const skipped of shopJobs.slice(1)) {
    assert.equal(skipped.status, 'skipped');
    assert.equal(skipped.blocked_by_job_id, shopJobs[0].job_id);
    assert.equal(skipped.attempted_at, null);
  }
  const tiktokJobs = run.jobs.filter(j => j.source === 'tiktok');
  assert.equal(tiktokJobs.filter(j => j.status === 'saved').length, 3);
  assert.equal(state.sources.tiktok.todayIds, 3);
});

test('T09 & T10/D01: HTTP reader separates verify, dom_changed, html_shell, explicit empty, region_mismatch and identity_changed', async () => {
  const job = {source: 'shop', jobKind: 'discover', url: 'https://shop.tiktok.com/us/k/pet-hair-remover'};
  const mockFetch = (body, {status = 200, url = job.url, headers = {}} = {}) => async () => ({
    status, url, headers: new Headers(headers), text: async () => body
  });

  const verifyRes = await fetchPublicHtmlJob(job, {
    fetchImpl: mockFetch('<html><title>Security Check</title><body>Verify to continue</body></html>')
  });
  assert.equal(verifyRes.status, 'blocked');
  assert.equal(verifyRes.reason, 'verify_required');

  const domChanged = await fetchPublicHtmlJob(job, {
    fetchImpl: mockFetch('<html><body><a href="/us/pdp/broken-no-id">X</a></body></html>')
  });
  assert.equal(domChanged.status, 'failed');
  assert.equal(domChanged.reason, 'dom_changed');

  const shellOnly = await fetchPublicHtmlJob(job, {
    fetchImpl: mockFetch('<html><body><div id="root"></div><script id="__NEXT_DATA__">{}</script></body></html>')
  });
  assert.equal(shellOnly.status, 'failed');
  assert.equal(shellOnly.reason, 'html_shell_only');

  const emptyRes = await fetchPublicHtmlJob(job, {
    fetchImpl: mockFetch('<html><body><div>No products found</div></body></html>')
  });
  assert.equal(emptyRes.status, 'empty');

  // T10: region mismatch (US -> BR)
  const brRedirect = await fetchPublicHtmlJob(job, {
    fetchImpl: mockFetch('<html><body>BR</body></html>', {url: 'https://shop.tiktok.com/br/k/pet-hair-remover'})
  });
  assert.equal(brRedirect.status, 'blocked');
  assert.equal(brRedirect.reason, 'region_mismatch');

  // T10: PDP recheck ID A redirected to ID B
  const recheckJob = {
    source: 'shop', jobKind: 'recheck', targetId: '1732000000000000001',
    url: 'https://shop.tiktok.com/us/pdp/1732000000000000001'
  };
  const idChanged = await fetchPublicHtmlJob(recheckJob, {
    fetchImpl: mockFetch('<html><body><a href="/us/pdp/other/1732000000000000999">Other</a></body></html>', {
      url: 'https://shop.tiktok.com/us/pdp/other/1732000000000000999'
    })
  });
  assert.equal(idChanged.status, 'failed');
  assert.equal(idChanged.reason, 'identity_changed');
});

test('T11 & T12/C02: preserves A+B+C across batches, deduplicates replay, detects conflict, and rolls back mid-tx failure', t => {
  const db = localD1();
  let clock = Date.parse('2026-12-17T09:00:00Z');
  const radar = createProductRadar({db, research: async () => ({}), now: () => clock, disableAutoTick: true});
  t.after(() => { radar.close(); db.close(); });

  const itemA = {url: 'https://shop.tiktok.com/us/pdp/a/1732000000000000001', title: 'Pet Roller A', counter: '100'};
  const itemB = {url: 'https://shop.tiktok.com/us/pdp/b/1732000000000000002', title: 'Pet Roller B', counter: '200'};
  const itemC = {url: 'https://shop.tiktok.com/us/pdp/c/1732000000000000003', title: 'Pet Roller C', counter: '300'};

  const b1 = radar.importCards({source: 'shop', jobId: 'job-1', batchSeq: 0, rows: [itemA, itemB]});
  assert.equal(b1.accepted, 2);

  clock += 60000;
  const b2 = radar.importCards({source: 'shop', jobId: 'job-2', batchSeq: 0, rows: [{...itemA, counter: '105'}, itemC]});
  assert.equal(b2.accepted, 2);

  // Replay exact batch 2 -> idempotent, zero extra observations
  const obsBeforeReplay = db.prepare('SELECT COUNT(*) AS n FROM radar_observations').bind().first().n;
  const replay = radar.importCards({source: 'shop', jobId: 'job-2', batchSeq: 0, rows: [{...itemA, counter: '105'}, itemC]});
  assert.equal(replay.idempotentReplay, true);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM radar_observations').bind().first().n, obsBeforeReplay);

  // Different content with same (jobId, batchSeq) -> conflict!
  const conflict = radar.importCards({source: 'shop', jobId: 'job-2', batchSeq: 0, rows: [{...itemA, counter: '999'}]});
  assert.equal(conflict.conflict, true);

  // All 3 IDs survive; A has 1 representative day in series (latest 105)
  const items = radar.current().groups.flatMap(g => g.items);
  assert.equal(items.length, 3);
  const foundA = items.find(i => i.id === '1732000000000000001');
  assert.equal(foundA.counter, 105);
  assert.equal(foundA.series.length, 1);

  // T12: Mid-transaction failure rolls back completely without corrupting prior observations
  const beforeFail = db.prepare('SELECT COUNT(*) AS n FROM radar_observations').bind().first().n;
  const validated = validateCardBatch({source: 'shop', rows: [itemA, itemB]}, {now: new Date(clock).toISOString()});
  assert.throws(() => radar.store.commitJobBatch({
    jobId: 'job-fail', batchSeq: 0, source: 'shop', rows: validated.rows, failAfterFirst: true
  }), /simulated_mid_transaction_failure/);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM radar_observations').bind().first().n, beforeFail);

  // T12: Stale lease write rejected
  const staleRes = radar.store.commitJobBatch({
    jobId: 'job-stale', batchSeq: 0, source: 'shop', rows: validated.rows, expectedLease: 'stale-lease-token'
  });
  assert.equal(staleRes.ok, false);
  assert.equal(staleRes.error, 'lease_lost');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM radar_observations').bind().first().n, beforeFail);
});

test('T13/C03: upgrades 0017 DB idempotently, preserves Planner/Discovery, supports opt-in manual watch import & restores cleanly', t => {
  const folder = mkdtempSync(join(tmpdir(), 'onelab-p0-c03-'));
  const legacyFile = join(folder, 'before-0018.sqlite');
  const restoredDir = join(folder, 'restored');
  t.after(() => rmSync(folder, {recursive: true, force: true}));

  // Build an authentic 0017 DB with Planner, Discovery, and product_radar_scans data
  const rawDb = new DatabaseSync(legacyFile);
  try {
    rawDb.exec('CREATE TABLE onelab_local_migrations (name TEXT PRIMARY KEY NOT NULL, checksum TEXT NOT NULL)');
    const rec = rawDb.prepare('INSERT INTO onelab_local_migrations (name, checksum) VALUES (?, ?)');
    for (const [name, sql] of migrations()) {
      if (name === '0018_radar_collection.sql') break;
      rawDb.exec(sql);
      rec.run(name, createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex'));
    }
    rawDb.prepare("INSERT INTO planner_reports(owner_key, report_id, snapshot, saved_at) VALUES ('local','rep-1','{}','2026-12-16T00:00:00Z')").run();
    rawDb.prepare("INSERT INTO discovery_workspaces(owner_key, workspace_id, snapshot, saved_at) VALUES ('local','disc-1','{}','2026-12-16T00:00:00Z')").run();
    rawDb.prepare("INSERT INTO product_radar_scans(day, source, scope, observed_at, records) VALUES ('2026-12-15','youtube','pet_accessories','2026-12-15T06:00:00Z',?)")
      .run(JSON.stringify([{id: 'vidOld12345', url: 'https://www.youtube.com/watch?v=vidOld12345', title: 'Pet hair roller demo', creator: 'Chan', creatorId: 'UC1', counter: 500}]));
  } finally { rawDb.close(); }

  // Restore into separate folder (automatically applies 0018!)
  const restore = spawnSync(process.execPath, [restoreScript, legacyFile, restoredDir], {encoding: 'utf8', windowsHide: true});
  assert.equal(restore.status, 0, restore.stderr);

  const upgradedDb = localD1(join(restoredDir, 'workspace.sqlite'));
  let clock = Date.parse('2026-12-17T10:00:00Z');
  const radar = createProductRadar({db: upgradedDb, research: async () => ({}), now: () => clock, disableAutoTick: true});
  try {
    // Running migration a second time produces zero duplicates
    const secondRun = radar.store.migrateLegacyScans();
    assert.equal(secondRun.migratedScans, 0);
    assert.equal(secondRun.migratedRows, 0);
    const obsCount = upgradedDb.prepare('SELECT COUNT(*) AS n FROM radar_observations').bind().first().n;
    assert.equal(obsCount, 1);
    const obs = upgradedDb.prepare('SELECT day_utc, observed_at FROM radar_observations').bind().first();
    assert.equal(obs.day_utc, '2026-12-15');
    assert.equal(obs.observed_at, '2026-12-15T06:00:00Z');
    // Planner and Discovery rows untouched
    assert.equal(upgradedDb.prepare('SELECT COUNT(*) AS n FROM planner_reports').bind().first().n, 1);
    assert.equal(upgradedDb.prepare('SELECT COUNT(*) AS n FROM discovery_workspaces').bind().first().n, 1);

    // Opt-in manual watch import preserves day precision (never fabricates hour)
    const manual = radar.importManualWatch([{
      url: 'https://shop.tiktok.com/us/pdp/roller/1732066715342246712',
      title: 'ChomChom Roller',
      sold: {label: '314', exact: 314},
      price: 27.24,
      day: '2026-12-16'
    }]);
    assert.equal(manual.accepted, 1);
    const manualObs = upgradedDb.prepare("SELECT time_precision, data_scope, day_utc FROM radar_observations WHERE adapter='manual_watch'").bind().first();
    assert.equal(manualObs.time_precision, 'day');
    assert.equal(manualObs.data_scope, 'manual_local');
    assert.equal(manualObs.day_utc, '2026-12-16');

    // Retention check: advancing 35 days prunes YouTube (30d limit) while preserving 90d Shop/manual watch
    clock = Date.parse('2027-01-20T10:00:00Z');
    radar.store.pruneRetention();
    assert.equal(upgradedDb.prepare("SELECT COUNT(*) AS n FROM radar_observations WHERE source='youtube'").bind().first().n, 0);
    assert.equal(upgradedDb.prepare("SELECT COUNT(*) AS n FROM radar_observations WHERE adapter='manual_watch'").bind().first().n, 1);
  } finally {
    radar.close();
    upgradedDb.close();
  }
});

test('T16/E01: frozen D0 cohort rechecks listing A via PDP when A vanishes from category on D1 and keeps D0+D1 if unavailable on D2', async t => {
  const db = localD1();
  let clock = Date.parse('2026-12-15T06:00:00Z');
  let phase = 'D0';
  const itemA = {url: 'https://shop.tiktok.com/us/pdp/a/1732000000000000010', title: 'Pet Hair Roller A', counter: '100'};
  const itemB = {url: 'https://shop.tiktok.com/us/pdp/b/1732000000000000020', title: 'Pet Hair Brush B', counter: '2.1K'};

  const collect = async (_dir, _interactive, _signal, receive, jobs) => {
    for (const job of jobs) {
      if (job.source !== 'shop') {
        receive({jobId: job.jobId, source: job.source, scope: job.sector, status: 'empty', rows: []});
        continue;
      }
      if (job.jobKind === 'discover' && job.sector === 'pet_accessories') {
        if (phase === 'D0') {
          receive({jobId: job.jobId, source: 'shop', scope: 'pet_accessories', status: 'saved', basis: 'cumulative', rows: [itemA, itemB]});
        } else {
          // On D1 & D2, item A vanished from category page; only B appears
          receive({jobId: job.jobId, source: 'shop', scope: 'pet_accessories', status: 'saved', basis: 'cumulative', rows: [itemB]});
        }
      } else if (job.jobKind === 'recheck' && job.targetId === '1732000000000000010') {
        if (phase === 'D1') {
          receive({
            jobId: job.jobId, source: 'shop', scope: job.scope, status: 'saved', basis: 'cumulative',
            finalUrl: 'https://shop.tiktok.com/us/pdp/1732000000000000010',
            rows: [{...itemA, counter: '108'}]
          });
        } else {
          receive({jobId: job.jobId, source: 'shop', scope: job.scope, status: 'failed', reason: 'unavailable', rows: []});
        }
      } else {
        receive({jobId: job.jobId, source: 'shop', scope: job.sector, status: 'empty', rows: []});
      }
    }
    return true;
  };

  const radar = createProductRadar({db, research: async () => ({error: 'provider_not_configured'}), collect, now: () => clock, disableAutoTick: true});
  t.after(() => { radar.close(); db.close(); });

  // D0 discovery + freeze cohort
  radar.start('scan', {sectors: ['pet_accessories']});
  await radar.waitForIdle();
  const frozen = radar.freezeCohort({cohortId: 'd0_pet', source: 'shop', sector: 'pet_accessories'});
  assert.equal(frozen.ok, true);
  assert.equal(frozen.count, 2);
  assert.equal(frozen.exactCount, 1);

  // D1: A absent from category, rechecked via PDP -> +8
  clock += 24 * 3600000;
  phase = 'D1';
  radar.start('scan', {sectors: ['pet_accessories']});
  await radar.waitForIdle();
  let watchA = radar.current().watchlist.find(w => w.id === '1732000000000000010');
  assert.equal(watchA.lastObservedDay, '2026-12-16');
  assert.equal(watchA.latestCounter, 108);
  assert.equal(watchA.delta, 8);
  assert.equal(watchA.recheckStatus, 'seen_again');

  // D2: PDP A unavailable -> keeps D0+D1 history, marks unavailable & stale (not fresh!)
  clock += 24 * 3600000;
  phase = 'D2';
  radar.start('scan', {sectors: ['pet_accessories']});
  await radar.waitForIdle();
  watchA = radar.current().watchlist.find(w => w.id === '1732000000000000010');
  assert.equal(watchA.lastObservedDay, '2026-12-16');
  assert.equal(watchA.observationDays, 2);
  assert.equal(watchA.recheckStatus, 'unavailable');
  assert.equal(watchA.fresh, false);
  assert.equal(watchA.comparisonStatus, 'stale');
});

test('T17/E02: single SQLite lease, 429 Retry-After backoff, 5xx bounded single retry, daily budget and offline gap tracking', async t => {
  const db = localD1();
  let clock = Date.parse('2026-12-15T06:00:00Z');
  let httpCalls = 0;
  const httpCollect = async job => {
    httpCalls++;
    if (job.source === 'shop') {
      return {status: 'blocked', reason: 'rate_limited', httpStatus: 429, retryAfterSec: 600, rows: []};
    }
    if (httpCalls <= 3) {
      return {status: 'failed', reason: 'upstream_5xx', httpStatus: 503, rows: []};
    }
    return {status: 'empty', reason: 'explicit_empty', httpStatus: 200, rows: []};
  };

  const first = createProductRadar({
    db, research: async () => ({error: 'provider_not_configured'}),
    httpCollect, permissions: {shop: 'allowed', tiktok: 'allowed', youtube: 'restricted', community: 'allowed'},
    sourceModes: {shop: 'http_html', tiktok: 'http_html'},
    maxDiscoveryPerDay: 4, now: () => clock, disableAutoTick: true
  });
  const second = createProductRadar({
    db, research: async () => ({error: 'provider_not_configured'}),
    httpCollect, permissions: {shop: 'allowed', tiktok: 'allowed', youtube: 'restricted', community: 'allowed'},
    sourceModes: {shop: 'http_html', tiktok: 'http_html'},
    maxDiscoveryPerDay: 4, now: () => clock, disableAutoTick: true
  });
  t.after(() => { first.close(); second.close(); db.close(); });

  first.enable(true);
  // Concurrent start on second instance fails to steal lease
  assert.equal(second.start('scan'), false);
  await first.waitForIdle();

  // Shop hit 429 -> stopped immediately (1 call) and persisted retry_after_ms
  assert.ok(first.current().sources.shop.retryAfterMs > clock);
  // Total discovery budget capped at 4 (including 1 retry on 5xx!)
  assert.ok(first.current().budget.discoveryUsed <= 4);

  // Immediately re-scanning does NOT call shop again while Retry-After is active
  const callsBefore = httpCalls;
  first.start('scan', {sectors: ['pet_accessories']});
  await first.waitForIdle();
  assert.equal(httpCalls, callsBefore);

  // PC off for 2 days (Dec 16, Dec 17) -> Dec 18 shows exact 2 missed days without backfilling fake data
  clock = Date.parse('2026-12-18T05:00:00Z'); // Before 06:00 UTC schedule
  assert.deepEqual(first.current().scheduleGaps, ['2026-12-16', '2026-12-17']);
});

test('T18, T19, T20, T21/E03: strict compatibility rules, unit wording, edge statuses, gap reporting and topic-only relations', () => {
  const basePt = (day, time, extra = {}) => ({
    source: 'shop', market: 'US', data_scope: 'market', entity_kind: 'listing',
    external_id: '1732000000000000099', metric: 'sold_counter', subject: 'listing',
    basis: 'cumulative', time_precision: 'timestamp', day_utc: day, observed_at: `${day}T${time}Z`,
    precision: 'exact', exact_value: 100, raw_label: '100', ...extra
  });

  // T18: confirmed cumulative 100 -> 108 after 24h
  const t18 = compareObservations([basePt('2026-12-16', '06:00:00', {exact_value: 100}), basePt('2026-12-17', '06:00:00', {exact_value: 108})], {today: '2026-12-17'});
  assert.equal(t18.status, 'measured');
  assert.equal(t18.delta, 8);
  assert.equal(t18.windowClass, 'daily_18_30h');
  assert.equal(t18.unitLabel, 'đã bán (bộ đếm hiển thị)'); // NOT "8 đơn đã giao"

  // T19: unchanged (0 delta is valid!), decreased, rounded, missing, different basis, 10 minutes apart
  const unchanged = compareObservations([basePt('2026-12-16', '06:00:00', {exact_value: 100}), basePt('2026-12-17', '06:00:00', {exact_value: 100})], {today: '2026-12-17'});
  assert.equal(unchanged.status, 'unchanged');
  assert.equal(unchanged.delta, 0);

  const decreased = compareObservations([basePt('2026-12-16', '06:00:00', {exact_value: 100}), basePt('2026-12-17', '06:00:00', {exact_value: 97})], {today: '2026-12-17'});
  assert.equal(decreased.status, 'decreased');
  assert.equal(decreased.delta, null);

  const rounded = compareObservations([basePt('2026-12-16', '06:00:00', {exact_value: 100}), basePt('2026-12-17', '06:00:00', {exact_value: null, precision: 'rounded', raw_label: '1.2K'})], {today: '2026-12-17'});
  assert.equal(rounded.status, 'rounded');
  assert.equal(rounded.delta, null);

  const missing = compareObservations([basePt('2026-12-16', '06:00:00', {exact_value: 100}), basePt('2026-12-17', '06:00:00', {exact_value: null, precision: 'missing', raw_label: null})], {today: '2026-12-17'});
  assert.equal(missing.status, 'missing');
  assert.equal(missing.delta, null);
  assert.equal(missing.priorExact.exact, 100);

  const diffPeriod = compareObservations([basePt('2026-12-16', '06:00:00', {basis: 'cumulative'}), basePt('2026-12-17', '06:00:00', {basis: 'fixed_period'})], {today: '2026-12-17'});
  assert.equal(diffPeriod.status, 'different_period');
  assert.equal(diffPeriod.delta, null);

  const tooClose = compareObservations([basePt('2026-12-16', '23:55:00', {exact_value: 100}), basePt('2026-12-17', '00:05:00', {exact_value: 108})], {today: '2026-12-17'});
  assert.equal(tooClose.status, 'too_close');
  assert.equal(tooClose.delta, null);

  // T20: 100, missing, 120 across 3 days -> endpoint +20 with explicit gap, NOT consecutive growth
  const t20 = compareObservations([
    basePt('2026-12-15', '06:00:00', {exact_value: 100}),
    basePt('2026-12-16', '06:00:00', {exact_value: null, precision: 'missing', raw_label: null}),
    basePt('2026-12-17', '06:00:00', {exact_value: 120})
  ], {today: '2026-12-17'});
  assert.equal(t20.status, 'gap_measured');
  assert.equal(t20.delta, 20);
  assert.equal(t20.gapDays, 1);
  assert.deepEqual(t20.missingDays, ['2026-12-16']);
  assert.equal(t20.consecutive, false);
  assert.equal(t20.perDay, null);

  // T21: same keyword with glove video and roller listing stays same_topic & promotionStatus unknown
  const groups = summarize([
    {day: '2026-12-17', source: 'shop', scope: 'pet_accessories', observed_at: '2026-12-17T06:00:00Z', records: [{id: '1732000000000000050', url: 'https://shop.tiktok.com/us/pdp/roller/1732000000000000050', title: 'Pet hair remover roller', keyword: 'pet hair remover', counter: 100}]},
    {day: '2026-12-17', source: 'tiktok', scope: 'pet_accessories', observed_at: '2026-12-17T06:00:00Z', records: [{id: '7517469614079610555', url: 'https://www.tiktok.com/@petfan/video/7517469614079610555', title: 'Pet hair remover glove demo', creator: 'petfan', keyword: 'pet hair remover', counter: 5000}]}
  ], 7, '2026-12-17');
  assert.equal(groups[0].confirmedRelation, 'same_topic');
  assert.equal(groups[0].accelerating, false);
  assert.equal(groups[0].salesRate, null);
  assert.equal(groups[0].items.every(i => i.relation === 'same_topic' && i.promotionStatus === 'unknown'), true);
});

test('T22 & T23/F02: handles overlapping weekly reports, idempotent duplicate, revision without summing, and rejects bad/corrupt/formula/PII files', async t => {
  const db = localD1();
  const folder = mkdtempSync(join(tmpdir(), 'onelab-f02-'));
  let clock = Date.parse('2026-12-17T10:00:00Z');
  const radar = createProductRadar({db, research: async () => ({}), now: () => clock, disableAutoTick: true});
  t.after(() => { radar.close(); db.close(); rmSync(folder, {recursive: true, force: true}); });

  const header = 'product_id,product_name,period_start,period_end,timezone,units_sold,price,currency';
  const wk1 = `${header}\n1732066715342246712,ChomChom Pet Hair Roller,2026-12-01,2026-12-07,America/Los_Angeles,45,27.24,USD\n`;
  const wk2Overlap = `${header}\n1732066715342246712,ChomChom Pet Hair Roller,2026-12-02,2026-12-08,America/Los_Angeles,52,27.24,USD\n`;
  const wk1Revised = `${header}\n1732066715342246712,ChomChom Pet Hair Roller,2026-12-01,2026-12-07,America/Los_Angeles,43,27.24,USD\n`;

  const f1 = join(folder, 'week1.csv');
  const f2 = join(folder, 'week2-overlap.csv');
  const f1Rev = join(folder, 'week1-revised.csv');
  writeFileSync(f1, wk1);
  writeFileSync(f2, wk2Overlap);
  writeFileSync(f1Rev, wk1Revised);

  const r1 = await radar.importReportFile({filePath: f1, sourceKind: 'affiliate_analytics', settleMs: 10});
  assert.equal(r1.ok, true);
  assert.equal(r1.status, 'imported');
  assert.equal(r1.revision, 1);

  // Exact re-import is duplicate -> 0 rows added, original file untouched
  const dup = await radar.importReportFile({filePath: f1, sourceKind: 'affiliate_analytics', settleMs: 10});
  assert.equal(dup.status, 'duplicate');
  assert.equal(dup.rowsAccepted, 0);
  assert.equal(existsSync(f1), true);

  // Revised same period -> revision 2, not summed!
  const rev = await radar.importReportFile({filePath: f1Rev, sourceKind: 'affiliate_analytics', settleMs: 10});
  assert.equal(rev.status, 'revised');
  assert.equal(rev.revision, 2);

  // Overlapping 7-day window -> must NOT subtract into 1-day delta!
  const ov = await radar.importReportFile({filePath: f2, sourceKind: 'affiliate_analytics', settleMs: 10});
  assert.equal(ov.ok, true);

  const item = radar.current(30).groups.flatMap(g => g.items).find(i => i.id === '1732066715342246712');
  assert.equal(item.data_scope, 'owned_account');
  assert.equal(item.comparisonStatus, 'different_period');
  assert.equal(item.trend, null);
  // Owned account report does NOT inflate market coverage
  assert.equal(radar.current().sources.shop.todayMarketIds, 0);

  // T23: Reject temp file, scientific ID, changed header, formula injection, customer PII with ZERO partial writes
  const obsCountBefore = db.prepare('SELECT COUNT(*) AS n FROM radar_observations').bind().first().n;
  const tmpFile = join(folder, 'writing.csv.tmp');
  writeFileSync(tmpFile, wk1);
  assert.equal((await radar.importReportFile({filePath: tmpFile, sourceKind: 'affiliate_analytics', settleMs: 10})).errorCode, 'file_still_writing');

  const badCases = [
    ['sci.csv', `${header}\n1.73207E+18,Corrupted Excel ID,2026-12-01,2026-12-07,UTC,10,12.00,USD\n`, 'corrupted_scientific_id', 2],
    ['bad-header.csv', `sku,name,qty\n123,Roller,5\n`, 'header_mismatch', 1],
    ['formula.csv', `${header}\n1732066715342246712,=CMD|' /C calc'!A0,2026-12-01,2026-12-07,UTC,10,12.00,USD\n`, 'formula_injection_detected', 2],
    ['pii.csv', `${header},buyer_email\n1732066715342246712,Roller,2026-12-01,2026-12-07,UTC,10,12.00,USD,user@example.com\n`, 'contains_customer_pii', 1]
  ];
  for (const [name, content, expectedCode, expectedLine] of badCases) {
    const res = radar.importReportBuffer({buffer: Buffer.from(content), fileName: name, sourceKind: 'affiliate_analytics'});
    assert.equal(res.ok, false);
    assert.equal(res.errorCode, expectedCode);
    assert.equal(res.errorLine, expectedLine);
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM radar_observations').bind().first().n, obsCountBefore);
});

test('T24 & G01: keeps Python error separate from Chrome 10 IDs + stale next day, source disable toggle, and parser quarantine', async t => {
  const db = localD1();
  let clock = Date.parse('2026-12-16T08:00:00Z');
  const collect = async (_dir, _interactive, _signal, receive, jobs) => {
    const firstShop = jobs.find(j => j.source === 'shop');
    if (firstShop) receive({jobId: firstShop.jobId, source: 'shop', scope: firstShop.sector, status: 'blocked', reason: 'verify_required', attempted: true, rows: []});
    return true;
  };
  const radar = createProductRadar({
    db, research: async () => ({error: 'provider_not_configured'}),
    collect, disabledSources: ['tiktok'], now: () => clock, disableAutoTick: true
  });
  t.after(() => { radar.close(); db.close(); });

  // Disabled tiktok source does not run
  radar.start('scan');
  await radar.waitForIdle();
  assert.equal(radar.current().sources.tiktok.enabled, false);
  assert.equal(radar.current().sources.shop.adapters.playwright.reason_code, 'verify_required');

  // Chrome saves 10 IDs on D0 -> MUST NOT erase Python's verify_required record
  const tenRows = Array.from({length: 10}, (_, i) => ({
    url: `https://shop.tiktok.com/us/pdp/roller-${i}/17321000000000000${String(i).padStart(2, '0')}`,
    title: `Pet Hair Roller ${i}`,
    counter: `${100 + i}`
  }));
  const saved = radar.importCards({source: 'shop', adapter: 'chrome_manual', parserVersion: 'radar-cards/2.0.0', rows: tenRows});
  assert.equal(saved.accepted, 10);

  // Next day D1 with no new reading -> Python error, Chrome 10 IDs, and stale status all visible separately
  clock += 24 * 3600000;
  const d1 = radar.current();
  assert.equal(d1.sources.shop.adapters.playwright.reason_code, 'verify_required');
  assert.equal(d1.sources.shop.adapters.chrome_manual.accepted_count, 10);
  assert.equal(d1.sources.shop.stale, true);
  assert.equal(d1.sources.shop.todayIds, 0);
  assert.equal(d1.groups.every(g => g.fresh === false), true);

  // G01: Quarantine buggy parser version without deleting DB
  radar.importCards({
    source: 'shop', adapter: 'chrome_manual', parserVersion: 'radar-cards/buggy-1.0',
    rows: [{url: 'https://shop.tiktok.com/us/pdp/roller-0/1732100000000000000', title: 'Pet Hair Roller 0', counter: '550'}]
  });
  let roller0 = radar.current().groups.flatMap(g => g.items).find(i => i.id === '1732100000000000000');
  assert.equal(roller0.counter, 550);
  const quarantined = radar.quarantineParserVersion('radar-cards/buggy-1.0', 'shop_sold_leak');
  assert.equal(quarantined, 1);
  roller0 = radar.current().groups.flatMap(g => g.items).find(i => i.id === '1732100000000000000');
  assert.equal(roller0.counter, 100);
});

test('T14 & T15/D02: Chrome 1-click session rejects wrong origin/instance/expired/cancelled and resumes cleanly across worker sleep', async t => {
  const db = localD1();
  let clock = Date.parse('2026-12-17T10:00:00Z');
  const radar = createProductRadar({
    db, research: async () => ({}),
    permissions: {shop: 'allowed', tiktok: 'allowed', youtube: 'restricted', community: 'allowed'},
    now: () => clock, disableAutoTick: true
  });
  t.after(() => { radar.close(); db.close(); });

  const origin = 'http://127.0.0.1:4199';
  const instance = 'a'.repeat(48);
  const started = radar.startChromeSession({workspaceInstance: instance, tabOrigin: origin, sources: ['shop'], sectorList: ['pet_accessories', 'home_storage']});
  assert.equal(started.ok, true);
  assert.equal(started.totalJobs, 2);

  // Wrong origin rejected (T14)
  assert.equal(radar.nextChromeJob({runId: started.runId, sessionId: started.sessionId, workspaceInstance: instance, tabOrigin: 'https://evil.example'}).status, 403);
  // Stale workspace instance rejected (T14)
  assert.equal(radar.nextChromeJob({runId: started.runId, sessionId: started.sessionId, workspaceInstance: 'b'.repeat(48), tabOrigin: origin}).status, 412);

  // Pull first job
  const j1 = radar.nextChromeJob({runId: started.runId, sessionId: started.sessionId, workspaceInstance: instance, tabOrigin: origin});
  assert.equal(j1.ok, true);
  assert.equal(j1.job.sector, 'pet_accessories');

  // Simulated MV3 service worker sleep/wakeup: calling nextChromeJob again returns the SAME in-flight running job (T15)
  const resumed = radar.nextChromeJob({runId: started.runId, sessionId: started.sessionId, workspaceInstance: instance, tabOrigin: origin});
  assert.equal(resumed.job.jobId, j1.job.jobId);

  // Report waiting_verify, then report saved rows
  const waitRes = radar.reportChromeJob({
    runId: started.runId, sessionId: started.sessionId, workspaceInstance: instance, tabOrigin: origin,
    jobId: j1.job.jobId, status: 'waiting_verify'
  });
  assert.equal(waitRes.ok, true);
  assert.equal(waitRes.waiting, true);

  const rep1 = radar.reportChromeJob({
    runId: started.runId, sessionId: started.sessionId, workspaceInstance: instance, tabOrigin: origin,
    jobId: j1.job.jobId, batchSeq: 0, status: 'saved',
    finalUrl: 'https://shop.tiktok.com/us/k/pet-hair-remover',
    rows: [listing]
  });
  assert.equal(rep1.ok, true);
  assert.equal(rep1.accepted, 1);
  assert.equal(rep1.remaining, 1);

  // Cancel mid-run (e.g. user navigated away or closed tab -> T15): late report MUST be rejected!
  const finished = radar.finishChromeSession({
    runId: started.runId, sessionId: started.sessionId, workspaceInstance: instance, tabOrigin: origin,
    status: 'cancelled', reason: 'user_navigated'
  });
  assert.equal(finished.ok, true);
  assert.equal(finished.status, 'cancelled');
  const late = radar.reportChromeJob({
    runId: started.runId, sessionId: started.sessionId, workspaceInstance: instance, tabOrigin: origin,
    jobId: started.jobs[1].jobId, batchSeq: 0, status: 'saved', rows: [listing]
  });
  assert.equal(late.ok, false);
  assert.equal(late.status, 409);

  // Expired session rejected (T14)
  const s2 = radar.startChromeSession({workspaceInstance: instance, tabOrigin: origin, sources: ['shop'], sectorList: ['craft_kits']});
  assert.equal(s2.ok, true);
  clock += 10 * 60000; // Past 8-minute expiry
  const expired = radar.nextChromeJob({runId: s2.runId, sessionId: s2.sessionId, workspaceInstance: instance, tabOrigin: origin});
  assert.equal(expired.ok, false);
  assert.equal(expired.status, 410);
});

test('US proxy resolver supports Webshare REST API US filtering, custom proxy URL, and redacts credentials from summary', async () => {
  const custom = parseProxyUrl('socks5://user1:topsecret@127.0.0.1:10808');
  assert.equal(custom.proxy.server, 'socks5://127.0.0.1:10808');
  assert.equal(custom.proxy.username, 'user1');
  assert.equal(custom.proxy.password, 'topsecret');
  assert.ok(!custom.label.includes('topsecret'));
  assert.equal(parseProxyUrl('ftp://bad:123'), null);

  let authHeader = '';
  const mockFetch = async (_url, opts) => {
    authHeader = opts.headers.Authorization;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        results: [
          {proxy_address: '198.51.100.1', port: 8000, username: 'wsuser', password: 'wspassword123', country_code: 'DE', valid: true},
          {proxy_address: '203.0.113.10', port: 8001, username: 'wsuser', password: 'wspassword123', country_code: 'US', city_name: 'Dallas', valid: true},
          {proxy_address: '203.0.113.11', port: 8002, username: 'wsuser', password: 'wspassword123', country_code: 'US', valid: false}
        ]
      })
    };
  };

  const fetched = await fetchWebshareUsProxies('fake-ws-key', {fetchImpl: mockFetch});
  assert.equal(authHeader, 'Token fake-ws-key');
  assert.equal(fetched.ok, true);
  assert.equal(fetched.proxies.length, 1);
  assert.equal(fetched.proxies[0].proxy.server, 'http://203.0.113.10:8001');

  const resolver = createProxyResolver({webshareApiKey: 'fake-ws-key', fetchImpl: mockFetch});
  const resolved = await resolver.resolveProxy();
  assert.equal(resolved.ok, true);
  assert.equal(resolved.country, 'US');
  const summary = resolver.summary();
  assert.equal(summary.configured, true);
  assert.equal(summary.provider, 'webshare');
  assert.ok(!JSON.stringify(summary).includes('wspassword123') && !JSON.stringify(summary).includes('fake-ws-key'));
});

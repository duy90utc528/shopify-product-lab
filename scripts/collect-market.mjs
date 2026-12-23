// CLI and unattended collector. Daily windows use UTC. 01:00 UTC = 08:00 in Vietnam.
import { existsSync, mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { localD1 } from './local-d1.mjs';
import { localDataDirectory } from './planner-capture.mjs';
import { dailyDiscovery, queryPlan } from './daily-market.mjs';

const dayOf = t => new Date(t).toISOString().slice(0, 10);
const dailyRows = (db, day) => db.prepare(
  "SELECT run_id,sources_json FROM autopilot_runs WHERE trigger_kind='daily' AND run_day=? ORDER BY started_at DESC"
).bind(day).all().results;

export function summary(study, runId) {
  const daily = study.daily;
  const links = study.problems.filter(p => p.id.startsWith('daily-')).map(p => ({
    term: p.intent, reports: p.evidence.map(r => r.url), retail: p.competitors.map(r => r.url),
    launches: p.launches.map(r => r.url), supply: p.suppliers.map(r => r.url)
  }));
  return { runId, activity: study.topic, ...daily,
    acceptedBySource: Object.fromEntries(Object.entries(study.sources).map(([k,s]) => [k,s.count])),
    collected: study.collected, distinct: study.unique, duplicates: study.duplicates, discarded: study.discarded,
    links, action: daily.alternative ? 'investigate_alternative' : daily.terms.length ? 'read_sources' : 'insufficient_evidence' };
}

export async function collectOnce({ directory = localDataDirectory(), feed, preview = false,
  now = Date.now(), ...options } = {}) {
  const day = dayOf(now);
  if (feed === null) throw Error('invalid_daily_feed');
  if (preview) {
    if (!feed) throw Error('preview_needs_feed');
    if (options.keys) throw Error('preview_offline_only');
    const result = await dailyDiscovery({ feed, today: feed.day, now, ...options });
    return { day: result.day, preview: true, reports: result.reports.map(r => summary(r.study)) };
  }
  if (feed && feed.day !== day) throw Error('feed_date_mismatch');
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const lock = join(directory, 'market-' + day + '.lock');
  // Separate processes (watch, CLI, cron) cannot spend the same day's quota twice.
  try {
    if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs > 3600000) unlinkSync(lock);
  } catch (err) { if (err.code !== 'ENOENT') throw err; }
  try { writeFileSync(lock, '', { flag: 'wx', mode: 0o600 }); }
  catch (err) { if (err.code === 'EEXIST') throw Error('daily_already_running'); throw err; }
  let db;
  try {
    db = localD1(join(directory, 'workspace.sqlite'));
    const cached = dailyRows(db, day);
    if (cached.length) return { day, cached: true, requests: 0,
      reports: cached.map(r => summary(JSON.parse(r.sources_json).discovery, r.run_id)) };
    const old = db.prepare(`SELECT run_day,
      json_extract(sources_json,'$.dailyIndex') AS observations,
      json_extract(sources_json,'$.discovery.daily.sources') AS channels,
      json_extract(sources_json,'$.discovery.topic') AS topic
      FROM autopilot_runs WHERE trigger_kind='daily' AND run_day>=? AND run_day<? ORDER BY run_day DESC`)
      .bind(dayOf(now - 89 * 86400000), day).all().results;
    const history = old.map(r => ({ topic: r.topic, day: r.run_day, sources: JSON.parse(r.channels) || {}, rows: JSON.parse(r.observations) || [] }));
    const result = await dailyDiscovery({ today: day, feed, history, now, ...options });
    const reports = result.reports.map(({study}, i) => summary(study, 'market_' + day + '_' + (i + 1)));
    db.transaction(() => {
      const insert = db.prepare(`INSERT INTO autopilot_runs
        (run_id,run_day,trigger_kind,status,started_at,finished_at,sources_json,summary_json)
        VALUES (?,?,'daily',?,?,?,?,?)`);
      for (const [i, {study,rows,daily}] of result.reports.entries()) {
        const incomplete = Object.values(daily.sources).some(s => !['ok','empty'].includes(s.status) ||
          (s.followup && !['ok','empty'].includes(s.followup))) || daily.trend.status !== 'ok' ||
          Object.values(daily.evidence.providers).some(status => !['ok','empty'].includes(status));
        const info = { totalCandidatesEvaluated: 0, topic: study.topic, warnings: incomplete ? ['Có nguồn chưa đọc được.'] : [] };
        const dailyIndex = rows.filter(r => r.kind === 'discussion');
        insert.bind(reports[i].runId, day, incomplete ? 'partial' : 'completed', now - i, now,
          JSON.stringify({ discovery: study, dailyIndex }), JSON.stringify(info)).run();
      }
    });
    return { day, cached: false, requests: result.requests, reports };
  } finally {
    db?.close();
    unlinkSync(lock);
  }
}

export function nextCheck(now) {
  const time = Date.parse(dayOf(now) + 'T01:00:00.000Z');
  return time > now ? time : time + 86400000;
}

async function main(args) {
  const get = flag => {
    const value = args[args.indexOf(flag) + 1];
    if (!value || value.startsWith('--')) throw Error('missing_value');
    return value;
  };
  const topics = args.includes('--topics') ? get('--topics').split('|').map(x => x.trim()) : undefined;
  if (args.includes('--plan')) return console.log(JSON.stringify(queryPlan(topics), null, 2));
  const watch = args.includes('--watch'), preview = args.includes('--preview');
  const live = args.includes('--search'), input = args.includes('--feed');
  if (live === input || (watch && !live) || (preview && live)) throw Error('choose_--search_or_--feed');
  const connect = args.includes('--connect');
  if (connect && !live) throw Error('connect_requires_search');
  const keys = connect ? { SERPAPI_KEY: process.env.SERPAPI_KEY, ONEBOUND_KEY: process.env.ONEBOUND_KEY,
    ONEBOUND_SECRET: process.env.ONEBOUND_SECRET } : undefined;
  let profiles;
  if (args.includes('--profiles')) {
    const path = get('--profiles');
    if (statSync(path).size > 50000) throw Error('profiles_too_large');
    try { profiles = JSON.parse(readFileSync(path, 'utf8')); } catch { throw Error('invalid_profiles'); }
    if (!profiles || typeof profiles !== 'object' || Array.isArray(profiles)) throw Error('invalid_profiles');
  }
  const token = live ? process.env.BRAVE_SEARCH_API_KEY : undefined;
  if (live && !token) throw Error('search_key_missing');
  const directory = args.includes('--data-dir') ? get('--data-dir') : localDataDirectory();
  let feed;
  if (input) {
    const file = get('--feed');
    if (statSync(file).size > 2000000) throw Error('feed_too_large');
    try { feed = JSON.parse(readFileSync(file, 'utf8')); } catch { throw Error('invalid_daily_feed'); }
  }
  for (;;) {
    try {
      const output = await collectOnce({directory, feed, preview, token, topics, profiles, keys});
      console.log(JSON.stringify(output, null, 2));
      const scanned = r => r.evidence?.series.length || r.evidence?.weekly || r.evidence?.suppliers.length ||
        r.evidence?.competition.offers.length || Object.values(r.sources).some(s => ['ok','empty','no_usable_rows'].includes(s.status));
      if (!watch && !output.reports.some(scanned)) process.exitCode = 2;
    } catch (err) {
      if (!watch) throw err;
      console.error('Daily collection failed', dayOf(Date.now()), err.message);
    }
    if (!watch) return;
    const now = Date.now();
    await delay(nextCheck(now) - now);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(err => { console.error(err.message); process.exitCode = 1; });
}

// Two-pass, product-blind discovery. Both the live provider and the offline
// search bridge feed the same ranking. The snapshots never assert US origin.
import { parseSearchPages } from './public-search-feed.mjs';
import { setTimeout as delay } from 'node:timers/promises';
import { canonical, collect, dedup, discoverMarket, searchSite, sites } from './market-discovery.mjs';
import { mineContexts, alternativeTest } from './problem-mining.mjs';
import { profile, marketEvidence } from './market-evidence.mjs';
import Core from '../autopilot-core.js';
import { isUnsafeText } from './product-signals.mjs';

export const activities = ['laundry in small apartments', 'walking dogs in winter', 'traveling with kids on flights'];
const people = ['reddit', 'facebook', 'tiktok'];
const comparison = ['kickstarter', 'ali1688', 'taobao', 'amazon', 'walmart', 'temu', 'tiktokShop'];
const dayMs = 86400000;
const dayKey = t => new Date(t).toISOString().slice(0, 10);
const compact = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const problemSearch = topic => topic + ' "how" OR "struggle" OR "hate" OR "any tips"';
export const rss = 'https://trends.google.com/trending/rss?geo=US';
const trustedDay = date => typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date) &&
  Number.isFinite(Date.parse(date)) && dayKey(date) === date;

export function queryPlan(topics = activities) {
  if (!Array.isArray(topics) || !topics.length || topics.length > 3 ||
      topics.some(t => typeof t !== 'string' || !/^[a-z][a-z '&-]{2,79}$/i.test(t) ||
        !compact(t) || Core.hasSecret(t) || isUnsafeText(t)) ||
      new Set(topics.map(compact)).size !== topics.length) throw Error('invalid_daily_activities');
  return topics.map(topic => ({ topic, queries: people.map(site => 'site:' + sites[site] + ' ' + problemSearch(topic)) }));
}

// Trending Now is a short-lived snapshot, never a multi-week demand curve.
export async function trendingNow(fetchImpl, now) {
  try {
    const res = await fetchImpl(rss, { redirect: 'error', signal: AbortSignal.timeout(12000) });
    if (!res.ok) return { status: 'http_' + res.status, titles: [] };
    const decoder = new TextDecoder();
    let xml = '', size = 0;
    for await (const part of res.body) {
      size += part.length;
      if (size > 2 * 1024 * 1024) throw Error('rss_limit');
      xml += decoder.decode(part, { stream: true });
    }
    xml += decoder.decode();
    if (!/<rss[ >]/i.test(xml) || /<!(?:DOCTYPE|ENTITY)/i.test(xml) || !/<\/rss>\s*$/i.test(xml)) throw Error('rss_invalid');
    const titles = [];
    for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
      const date = Date.parse(item.match(/<pubDate>([^<]{1,80})<\/pubDate>/i)?.[1]);
      const title = item.match(/<title>([^<]{1,200})<\/title>/i)?.[1];
      if (title && date <= now && now - date <= dayMs) titles.push(title);
    }
    return { status: titles.length ? 'ok' : 'stale_or_empty', titles: titles.slice(0, 600) };
  } catch { return { status: 'unavailable', titles: [] }; }
}

// Require article URLs. An indexed platform home page or ad-policy page is
// neither a customer report nor a product listing.
function article(row) {
  const path = new URL(row.url).pathname;
  switch (row.source) {
    case 'reddit': return /^\/comments\/[a-z0-9]+$/i.test(path);
    case 'facebook': return /\/(posts|videos|reel|permalink)\//i.test(path);
    case 'tiktok': return /\/video\/\d+/.test(path);
    case 'kickstarter': return /^\/projects\/[^/]+\/[^/]+$/.test(path);
    case 'ali1688': return /\/offer\/\d+/.test(path);
    case 'taobao': return row.url.includes('?id=');
    case 'amazon': return /\/(?:dp|gp\/product)\/[a-z0-9]{10}/i.test(path);
    case 'walmart': return /^\/ip\//.test(path);
    case 'temu': return /-g-\d+|\/goods\//.test(path);
    case 'tiktokShop': return /\/pdp\/|\/product\//.test(path);
    default: return false;
  }
}

export function distinctReports(rows) {
  const titles = new Set(), starts = new Set();
  return dedup(rows).filter(r => {
    if (r.kind !== 'discussion') return true;
    const title = compact(r.title), start = compact(r.text).slice(0, 85);
    if ((title.length >= 38 && titles.has(title)) || (start.length >= 70 && starts.has(start))) return false;
    titles.add(title);
    starts.add(start);
    return true;
  });
}

const inputStatuses = new Set(['ok', 'restricted', 'unavailable', 'empty', 'not_scanned', 'skipped', 'quota']);
function inputBatch(batch) {
  if (batch == null) return { rows: [], status: 'not_scanned' };
  if (batch.pages != null) return parseSearchPages(batch.pages);
  if (!Array.isArray(batch.rows) || batch.rows.length > 80 || batch.rows.some(r => !r || typeof r.url !== 'string') ||
      (batch.status && !inputStatuses.has(batch.status))) throw Error('invalid_daily_batch');
  if (batch.rows.length && batch.status && batch.status !== 'ok') throw Error('inconsistent_daily_batch');
  return { rows: batch.rows, status: batch.status || (batch.rows.length ? 'ok' : 'empty') };
}

function matchWords(row, terms) {
  const text = ' ' + compact(row.title + ' ' + row.text) + ' ';
  return terms.some(w => text.includes(' ' + w + ' '));
}

function makeProblem(entry, level, leads) {
  const g = entry.groups[level];
  const evidence = entry.discussions.filter(r => g.urls.includes(r.url));
  const key = entry.anchors.map(a => a.word).filter(w => w !== g.word);
  const matches = leads.filter(r => matchWords(r, [g.word, ...key]));
  const pick = kind => matches.filter(r => r.kind === kind).slice(0, 8);
  const launch = pick('launch').map(x => ({ ...x, recentLaunch: null }));
  const next = g.pain >= 2 ? 'Đọc các phàn nàn về “' + g.word + '”. Kiểm tra sản phẩm thay thế đang thiếu tính năng nào.'
    : 'Đọc nguồn để xác nhận đây là trở ngại thật. Cụm từ lặp có thể chỉ là chủ đề hội thoại.';
  return { id: 'daily-' + g.key, label: entry.topic + ' · ' + g.word,
    intent: g.word, evidence: evidence.slice(0, 20), evidenceCount: evidence.length, complaints: g.pain, requests: g.asking,
    query: entry.topic + ' ' + g.word + ' alternatives', solution: null, periods: [0, 0, 0],
    launches: launch, suppliers: pick('supplier'), competitors: pick('competitor'),
    sourceCount: new Set(evidence.map(x => x.source)).size, next, recentVerified: 0,
    recentLaunches: 0, risingSample: false, emergingLead: false };
}

export async function dailyDiscovery({ feed, topics = activities, today, token, fetchImpl = fetch,
  history = [], profiles = {}, keys, sleep = delay, now = Date.now() } = {}) {
  if (!trustedDay(today)) throw Error('invalid_daily_date');
  if (feed !== undefined) {
    if (!feed || feed.day !== today || !Array.isArray(feed.topics) || feed.topics.some(t => !t || typeof t !== 'object') || (feed.trending && !Array.isArray(feed.trending))) throw Error('invalid_daily_feed');
    topics = feed.topics.map(t => t.topic);
  } else if (!token) throw Error('missing_search_key_or_feed');
  queryPlan(topics);
  const cutoff = dayKey(Date.parse(today) - 89 * dayMs);
  const trend = feed ? { titles: feed.trending || [], status: feed.trending?.length ? 'ok' : 'unavailable' } :
    await trendingNow(fetchImpl, now);
  const trendTitles = trend.titles.filter(x => typeof x === 'string' && x.length < 200).slice(0, 600).map(compact).filter(Boolean);
  let requests = 0, blocked = false;
  const entries = [];
  async function lookup(entry, site, query, followup = false) {
    const meta = entry.sources[site] ||= { status: 'not_scanned', received: 0, accepted: 0 };
    let batch;
    if (feed) {
      const input = feed.topics[entry.index];
      const extra = Array.isArray(input.followup) ? { rows: input.followup } : input.followup;
      batch = inputBatch(followup ? extra : input.sources?.[site]);
    } else if (blocked || requests >= 26) {
      batch = { status: 'skipped', rows: [] };
    } else {
      if (requests++) await sleep(1100);
      try {
        batch = await searchSite(site, query, token, fetchImpl, people.includes(site) ? 'pm' : null);
        if (['http_401', 'http_402', 'http_403', 'http_429'].includes(batch.status)) blocked = true;
      } catch { batch = { status: 'unavailable', rows: [] }; }
    }
    const tagged = batch.rows.filter(r => canonical(r.url)?.source === site)
      .map(r => ({ title: r.title, text: r.text, url: r.url, date: r.date, indexOnly: true }));
    const safe = collect(tagged, today).filter(r => article(r) && (r.kind !== 'discussion' || !r.date || r.date >= cutoff));
    const status = batch.status === 'ok' && !safe.length ? 'no_usable_rows' : batch.status;
    if (followup) meta.followup = status;
    else meta.status = status;
    meta.received += batch.rows.length;
    meta.accepted += safe.length;
    return safe;
  }

  for (const [index, topic] of topics.entries()) {
    const entry = { index, topic, sources: {}, current: [] };
    entries.push(entry);
    for (const site of people) entry.current.push(...await lookup(entry, site, problemSearch(topic)));
    const prior = history.filter(h => h.topic === topic && h.day >= cutoff && h.day < today)
      .flatMap(h => h.rows).filter(r => r.kind === 'discussion' && (!r.date || r.date >= cutoff));
    const discussions = rows => distinctReports(rows.filter(r => r.kind === 'discussion')).slice(0, 200);
    const initial = discussions([...entry.current, ...prior]);
    // Prefer dated snippets when enough exist. Page indexing time is not publication time.
    const dated = initial.filter(r => r.date);
    entry.anchors = mineContexts(topic, dated.length >= 2 ? dated : initial).slice(0, 2);
    entry.focus = entry.anchors.length ? [topic, ...entry.anchors.map(g => g.word)].join(' ') : null;
    if (entry.focus || (feed && feed.topics[index].followup)) entry.current.push(...await lookup(entry, 'reddit', entry.focus, true));
    entry.discussions = discussions([...entry.current, ...prior]);
    const before = distinctReports(prior);
    entry.fresh = distinctReports([...before, ...entry.current.filter(x => x.kind === 'discussion')]).length - before.length;
    entry.groups = mineContexts(topic, entry.discussions);
    entry.alternative = alternativeTest(entry.groups.slice(0, 3), entry.discussions);
    // A one-off complaint with several ambient mentions should not outrank
    // a term appearing near two or more different complaints.
    const recurring = entry.groups.find(g => g.pain >= 2);
    entry.priority = (recurring?.priority ?? Math.min(8, entry.groups[0]?.priority || 0)) + (entry.alternative ? 5 : 0);
    entry.marketQuery = entry.focus && entry.groups.length ? entry.focus + ' alternatives' : null;
  }
  // Apply follow-up profiles only after activity discovery and ranking inputs.
  for (const e of entries) {
    const input = feed?.topics[e.index].research;
    e.plan = profile(input?.profile ?? profiles[e.topic] ?? (e.focus ? { query:e.focus.slice(0,100).trim() } : null));
    if (input && !e.plan) throw Error('missing_market_profile');
  }
  const ranked = entries.slice().sort((a,b) => b.priority - a.priority || a.index - b.index);
  const due = ranked.filter(x => x.marketQuery).slice(0, 2);
  for (const e of ranked) {
    e.marketDue = due.includes(e);
    // The bridge may already have captured additional sites in an earlier pass.
    if (!e.marketDue && !(feed && comparison.some(k => feed.topics[e.index].sources?.[k]))) continue;
    for (const site of comparison) {
      const custom = feed?.topics[e.index].research?.profile || profiles[e.topic];
      const q = custom ? (['ali1688','taobao'].includes(site) && e.plan.chinaQuery || e.plan.query) : e.marketQuery;
      e.current.push(...await lookup(e, site, q));
    }
  }

  const reports = [];
  for (const e of ranked) {
    const rows = distinctReports(e.current);
    const leads = rows.filter(x => x.kind !== 'discussion');
    const signals = [...e.discussions, ...leads].slice(0, 250);
    const study = signals.length ? await discoverMarket({ topic: e.topic, signals }, { today }) :
      { version: 'market-discovery/1', asOf: today, topic: e.topic, trends: [], problems: [], unmatched: [] };
    const terms = e.groups.slice(0, 3);
    const daily = { day: today, alternative: e.alternative, priority: e.priority, focus: e.focus, marketQuery: e.marketQuery,
      marketDue: e.marketDue, newDiscussions: e.fresh, discussions: e.discussions.length, dated: e.discussions.filter(x => x.date).length,
      terms: terms.map(g => ({ word: g.word, mentions: g.urls.length, pain: g.pain, asking: g.asking })),
      trend: { status: trend.status, checked: trendTitles.length,
        matched: trendTitles.filter(t => t === compact(e.topic) || (t.split(' ').length >= 2 &&
          matchWords({ title: t, text: '' }, terms.map(g => g.word)) && matchWords({ title: t, text: '' }, compact(e.topic).split(' ').filter(w => w.length >= 4)))) },
      sources: e.sources, channel: feed ? 'bridge' : 'brave' };
    daily.evidence = await marketEvidence({topic:e.topic, day:today, history, leads,
      input:feed?.topics[e.index].research, plan:e.plan, keys:e.marketDue ? keys : undefined, fetchImpl});
    if (daily.evidence.weekly) {
      const {values, ...measurement} = daily.evidence.weekly;
      study.trends.push(measurement);
    }
    study.problems.unshift(...terms.map((_, i) => makeProblem(e, i, leads)));
    const used = new Set(study.problems.flatMap(p => [...p.evidence,...p.launches,...p.suppliers,...p.competitors].map(r => r.url)));
    study.unmatched = signals.filter(r => !used.has(r.url)).slice(0,20);
    study.sources = Object.fromEntries(Object.keys(sites).map(site => [site, {
      status: e.sources[site]?.status || 'not_scanned', count: rows.filter(r => r.source === site).length
    }]));
    study.daily = daily;
    study.requests = feed ? 0 : Object.values(e.sources).reduce((n,m) => n + Number(m.status !== 'skipped') +
      Number(!!m.followup && m.followup !== 'skipped'), 0);
    study.requests += daily.evidence.requests;
    requests += daily.evidence.requests;
    study.collected = Object.values(e.sources).reduce((n,m) => n + m.received, 0);
    study.unique = rows.length;
    study.duplicates = e.current.length - rows.length;
    study.discarded = study.collected - e.current.length;
    reports.push({ study, rows, daily });
  }
  return { day: today, requests, reports };
}

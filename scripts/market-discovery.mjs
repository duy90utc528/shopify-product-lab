// Demand discovery starts with a segment or activity, never a required product.
// Search results are leads. Only dated, explicitly verified US reports can be
// carried into the commercial review and no search result authorizes outreach.
import { setTimeout as delay } from 'node:timers/promises';
import Lab from '../core.js';
import Core from '../autopilot-core.js';
import Opportunity from '../opportunity-core.js';
import Trends from '../research-trends.js';
import { isUnsafeText, productName } from './product-signals.mjs';

const DAY = 86400000;
export const sites = {
  reddit: 'reddit.com', facebook: 'facebook.com', tiktok: 'tiktok.com',
  kickstarter: 'kickstarter.com', ali1688: '1688.com', taobao: 'taobao.com',
  amazon: 'amazon.com', walmart: 'walmart.com', temu: 'temu.com',
  tiktokShop: 'shop.tiktok.com', cj: 'cjdropshipping.com'
};
const people = ['reddit', 'facebook', 'tiktok'];
const shops = ['amazon', 'walmart', 'temu', 'tiktokShop'];
const supply = ['ali1688', 'taobao', 'cj'];
const issues = [
  ['movement', 'Bị lật, trượt hoặc xê dịch', /\b(?:flip\w*|slide[sd]?|sliding|slips?|slipping|moves? around|shak\w*|won.t stay|tip[s]? over)\b/i, /\b(?:suction|anti[- ]?slip|non[- ]?slip|weighted|anchor\w*|anti[- ]?skid|grip\w*)\b|防滑|吸盘/i, 'non slip suction grip'],
  ['cleaning', 'Khó làm sạch hoặc giữ khô', /\b(?:clean\w*|wash\w*|mold\w*|smell\w*|dirty|stain\w*|drying)\b/i, /\b(?:washable|dishwasher|quick dry|removable|easy to clean)\b|易清洗|可拆洗/i, 'easy to clean washable'],
  ['durability', 'Nhanh hỏng khi sử dụng', /\b(?:broke\w*|break\w*|tear\w*|ripped|fall\w* apart|flimsy|chewed|crack\w*)\b/i, /\b(?:reinforced|durable|tear[- ]?resistant|replacement|repairable)\b|耐用|加固/i, 'reinforced durable'],
  ['fit', 'Không vừa hoặc tốn chỗ', /\b(?:too (?:big|small|wide|large)|no (?:room|space)|tiny|cramped|small space|doesn.t fit|won.t fit|storing|clutter\w*|narrow)\b/i, /\b(?:compact|fold\w*|adjustable|slim|collapsible|space saving)\b|折叠|伸缩/i, 'compact adjustable'],
  ['noise', 'Gây tiếng ồn cho người xung quanh', /\b(?:noi[sz]\w*|loud|rattle\w*|downstairs neighbors)\b/i, /\b(?:quiet|silent|soundproof|low noise|noise reduc\w*)\b|静音/i, 'quiet low noise'],
  ['leak', 'Bị rò hoặc đổ ra ngoài', /\b(?:leak\w*|spill\w*|drip\w*|splas\w*)\b/i, /\b(?:leak[- ]?proof|spill[- ]?proof|airtight|waterproof)\b|防漏/i, 'spill proof'],
  ['access', 'Khó thao tác hoặc cần hai tay', /\b(?:one hand|both hands|grip strength|hard to open|hard to reach|limited mobility|struggle to open)\b/i, /\b(?:one[- ]hand\w*|hands[- ]free|easy open|ergonomic)\b|单手/i, 'one handed easy open'],
  ['time', 'Tốn thời gian và công sức', /\b(?:takes? forever|too long|time consuming|every single time|tedious|too much work)\b/i, /\b(?:quick|automatic|fast|instant|one step)\b|自动/i, 'quick one step']
];
const complaint = /\b(?:hate|annoy\w*|wish|frustrat\w*|problem|struggl\w*|tired of|hard to|difficult|impossible|keeps?|broke\w*|won.t|can.t|doesn.t|failed|too (?:loud|big|small)|complaint|flips?|shakes?|leaks?|mess|ripped|slides? around|sliding|falls? apart)\b/i;
const request = /\b(?:how (?:do|can|to)|need|anyone|suggest\w*|recommend\w*|alternative|looking for|help|solution|workaround|is there|wish)\b/i;
const stopwords = new Set('this that have with what from need just like does keeps keep anyone about your would when very really they into again looking wish could some want their there other without these been every them using best help still more will make thing product dont cant where getting only such'.split(' '));
const words = s => [...new Set((s.toLowerCase().match(/[a-z]{4,}/g) || []).filter(w => !stopwords.has(w)))];
const safe = v => typeof v === 'string' && !isUnsafeText(v) && !Core.hasSecret(v) && !/(?:\d[ .()-]*){9,}/.test(v);
const clean = (v, n) => (typeof v === 'string' ? v.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
const validDay = (d, today) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d && d <= today;

export function canonical(raw) {
  if (typeof raw !== 'string' || raw.length > 1800 || Core.hasSecret(raw)) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
    const host = u.hostname.replace(/^(?:www|m)\./, '');
    const source = ['tiktokShop', ...Object.keys(sites)].find(k => host === sites[k] || host.endsWith('.' + sites[k]));
    if (!source) return null;
    let path = u.pathname.replace(/\/+$/, '');
    if (source === 'reddit') {
      const id = path.match(/\/comments\/([a-z\d]+)/i)?.[1];
      if (id) path = '/comments/' + id.toLowerCase();
    }
    if (source === 'kickstarter') path = path.replace(/\/(?:faqs|description|comments|posts|rewards)$/i, '');
    if (source === 'tiktok' && /^\/shop\/pdp\//.test(path)) {
      const url = Opportunity.reference('https://' + host + path);
      return url && { source: 'tiktokShop', url };
    }
    if (source === 'taobao' && /^\d+$/.test(u.searchParams.get('id') || '')) {
      return { source, url: 'https://' + host + path + '?id=' + u.searchParams.get('id') };
    }
    if (source === 'facebook' && /\/(?:profile|permalink|story)\.php$/i.test(path)) return null;
    const url = path && Opportunity.reference('https://' + host + path);
    return url && { source, url };
  } catch { return null; }
}

export function collect(rows, today, indexed = false) {
  const items = [];
  for (const row of rows) {
    const ref = canonical(row?.url);
    const title = clean(row?.title, 130), text = clean(row?.text, 480);
    const date = indexed ? null : row?.date || null;
    const indexOnly = indexed || row?.indexOnly === true;
    if (!ref || !(title || text) || !safe(row.text ?? '') || !safe(row.title ?? '') || !safe(text) || !safe(title) || (date && !validDay(date, today))) continue;
    const kind = !indexed && row.kind === 'review' && shops.includes(ref.source) ? 'review'
      : shops.includes(ref.source) ? 'competitor' : supply.includes(ref.source) ? 'supplier'
      : ref.source === 'kickstarter' || (ref.source === 'tiktok' && (row.kind === 'launch' || /\b(?:unboxing|new product|prototype)\b/i.test(title))) ? 'launch'
      : 'discussion';
    items.push({ ...ref, date, title, text, kind,
      usVerified: !indexOnly && row.usVerified === true && !!date,
      indexOnly });
  }
  return items;
}

export function dedup(rows) {
  const urls = new Set(), texts = new Set();
  return rows.filter(x => {
    const fingerprint = (x.text || x.title).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    if (urls.has(x.url) || (fingerprint.length >= 24 && texts.has(fingerprint))) return false;
    urls.add(x.url);
    if (fingerprint.length >= 24) texts.add(fingerprint);
    return true;
  });
}

// Compare three complete, adjacent four-week periods. The counts from sampled
// discussions remain descriptive, separate from normalized Google Trends data.
function discussionWindows(items, today) {
  const counts = [0, 0, 0];
  for (const x of items) {
    if (!x.date || !x.usVerified) continue;
    const days = (Date.parse(today) - Date.parse(x.date)) / DAY;
    if (days >= 1 && days <= 84) counts[2 - Math.floor((days - 1) / 28)]++;
  }
  return counts;
}
export function acceleration(csv, today) {
  if (!csv) return [];
  const current = Trends.analyze(csv, today);
  const cutoff = current.period.recent[0];
  const data = Lab.parseCSV(csv);
  const header = data.findIndex(row => /^week$/i.test(row[0]?.trim()));
  const previousRows = data.slice(header + 1).filter(row => row[0].trim() < cutoff);
  const prior = previousRows.length >= 8 ? Trends.analyze(Lab.csv([data[header], ...previousRows]), cutoff) : null;
  return current.terms.map((t, i) => {
    const previous = prior?.terms[i];
    const m = Trends.momentum(current, t);
    const trustworthy = current.us && !current.stale && !t.spike && !t.lowBaseline && !m.pastPeak &&
      previous && !previous.spike && !previous.lowBaseline && t.change && previous.change;
    const lower = trustworthy ? t.change[0] - previous.change[1] : null;
    return { term: t.label, recent: current.period.recent, percent: m.vsPrior,
      lowerAccelerationPp: lower == null ? null : Math.floor(lower * 10 + 1e-7) / 10,
      accelerating: trustworthy ? lower > 1e-9 && t.change[0] > 1e-9 : null };
  });
}

function mine(rows, topic, today) {
  const groups = new Map();
  const topicWords = new Set(words(topic));
  const add = (entry, item, isComplaint, asking) => {
    const [id, label, , , intent] = entry;
    if (!groups.has(id)) groups.set(id, { id, label, intent, evidence: [], complaints: 0, requests: 0 });
    const group = groups.get(id);
    group.evidence.push(item);
    group.complaints += Number(isComplaint);
    group.requests += Number(asking);
  };
  for (const item of rows.filter(r => ['discussion', 'review'].includes(r.kind))) {
    const text = item.title + ' ' + item.text;
    const isComplaint = complaint.test(text);
    const asking = request.test(text);
    if (!isComplaint && !asking) continue;
    const known = issues.filter(([, , pain]) => pain.test(text));
    if (known.length) known.forEach(rule => add(rule, item, isComplaint, asking));
    else for (const word of words(text).filter(w => !topicWords.has(w)).slice(0, 6)) {
      add(['term-' + word, 'Cần đọc thêm về “' + word + '”', null, null, word], item, isComplaint, asking);
    }
  }
  return [...groups.values()].filter(g => g.evidence.length >= 2).map(g => ({
    ...g, periods: discussionWindows(g.evidence, today), sourceCount: new Set(g.evidence.map(x => x.source)).size
  })).sort((a, b) => b.periods[2] - a.periods[2] || b.sourceCount - a.sourceCount ||
    b.evidence.length - a.evidence.length || b.requests - a.requests || a.id.localeCompare(b.id)).slice(0, 8);
}

export async function searchSite(source, query, token, fetchImpl, freshness = null) {
  const url = new URL('https://api.search.brave.com/res/v1/web/search');
  url.search = new URLSearchParams({ q: 'site:' + sites[source] + ' ' + query, count: '12',
    country: ['ali1688', 'taobao'].includes(source) ? 'all' : 'us', result_filter: 'web' });
  if (freshness) url.searchParams.set('freshness', freshness);
  const res = await fetchImpl(url, { headers: { 'X-Subscription-Token': token, Accept: 'application/json' },
    redirect: 'error', signal: AbortSignal.timeout(10000) });
  if (!res.ok) return { status: 'http_' + res.status, rows: [] };
  const payload = await res.json();
  if (!Array.isArray(payload?.web?.results)) return { status: 'unavailable', rows: [] };
  const rows = payload.web.results.slice(0, 12).filter(r => canonical(r?.url)?.source === source)
    .map(r => ({ title: r.title, text: r.description, url: r.url }));
  return { status: rows.length ? 'ok' : 'empty', rows };
}

export async function discoverMarket(input, { today, token, fetchImpl = fetch, sleep = delay } = {}) {
  const { topic, signals = [], trendCsv = '', search = false } = input ?? {};
  if (!validDay(today, today) || !safe(topic) || topic.length > 96 || topic.trim().length < 3 ||
      !/^[\p{L}\p{N} ,&'-]+$/u.test(topic) || !Array.isArray(signals) || signals.length > 250 ||
      typeof search !== 'boolean' || typeof trendCsv !== 'string' || Core.hasSecret(trendCsv)) throw Error('invalid_market_input');
  if (!search && !signals.length) throw Error('missing_signals');
  if (search && !token) throw Error('search_key_missing');
  const trends = acceleration(trendCsv, today);
  let rows = collect(signals, today);
  const dropped = signals.length - rows.length;
  const sources = Object.fromEntries(Object.keys(sites).map(k => [k, { status: 'not_scanned', count: 0 }]));
  let requests = 0, stopped = false;
  async function searchAll(keys, query) {
    if (!search) return;
    for (const k of keys) {
      if (stopped) { sources[k].status = 'skipped'; continue; }
      if (requests++) await sleep(1100);
      try {
        const found = await searchSite(k, query, token, fetchImpl);
        sources[k].status = found.status;
        rows.push(...collect(found.rows, today, true));
        if (['http_401', 'http_402', 'http_403', 'http_429'].includes(found.status)) stopped = true;
      } catch { sources[k].status = 'unavailable'; }
    }
  }
  await searchAll(people, topic + ' "how" OR "wish" OR "problem" OR "struggle"');
  const groups = mine(dedup(rows), topic, today);
  if (groups.length) {
    const focus = topic + ' ' + groups[0].intent;
    await searchAll(['kickstarter', ...supply, ...shops], focus);
  }
  const unique = dedup(rows);
  for (const x of unique) {
    const s = sources[x.source];
    if (s.status === 'not_scanned') s.status = 'imported';
    s.count++;
  }
  const problems = groups.map(g => {
    const feature = issues.find(x => x[0] === g.id)?.[3];
    const matches = unique.filter(x => !['review','discussion'].includes(x.kind) &&
      (feature ? feature.test(x.title + ' ' + x.text) : words(x.title + ' ' + x.text).includes(g.intent)));
    const pick = kind => matches.filter(x => x.kind === kind).slice(0, 10);
    const competitors = pick('competitor');
    const suppliers = pick('supplier');
    const launches = pick('launch').map(x => ({ ...x, recentLaunch: x.date && !x.indexOnly ? Date.parse(today) - Date.parse(x.date) <= 90 * DAY : null }));
    const freshLaunches = launches.filter(x => x.recentLaunch);
    const solution = [...freshLaunches, ...suppliers, ...launches.filter(x => x.recentLaunch == null)]
      .map(x => Core.cleanSeedKeyword(productName(x.title))).find(Boolean) || null;
    const verified = g.evidence.filter(x => x.usVerified && Date.parse(today) - Date.parse(x.date) <= 90 * DAY);
    // A growing count in the submitted sample is a research cue only. It
    // cannot substitute for the independent keyword series at review time.
    const [first, middle, last] = g.periods;
    const risingSample = first > 0 && first < middle && middle < last;
    const evidence = [...g.evidence].sort((a, b) => Number(b.usVerified) - Number(a.usVerified) ||
      (b.date || '').localeCompare(a.date || '')).slice(0, 20);
    return { ...g, query: topic + ' ' + g.intent, solution, launches, suppliers, competitors,
      risingSample, recentLaunches: freshLaunches.length, emergingLead: risingSample && freshLaunches.length > 0,
      recentVerified: verified.length, evidenceCount: g.evidence.length, evidence,
      next: competitors.length ? 'Đã có sàn quảng bá tính năng liên quan. Tìm điểm khác biệt còn thiếu trước khi chọn mẫu.'
        : 'Kiểm thêm các giải pháp hiện có. Chưa tìm thấy qua tìm kiếm chưa đủ để kết luận ít cạnh tranh.' };
  });
  return { version: 'market-discovery/1', topic, asOf: today, sources, trends, requests, problems,
    collected: rows.length + dropped, unique: unique.length, discarded: dropped, duplicates: rows.length - unique.length,
    unmatched: unique.filter(x => !problems.some(p => [...p.evidence, ...p.competitors, ...p.launches, ...p.suppliers].some(y => y.url === x.url))).slice(0, 20) };
}

// Only aggregate the linked SKU in a real workspace. Missing observations
// stay null. The metric CSV and delivery ledger are deliberately independent.
function validation(product, today) {
  if (!product) return null;
  const from = new Date(Date.parse(today) - 29 * DAY).toISOString().slice(0, 10);
  const period = Lab.organicPilotPeriod(product, from, today, today, false);
  const { primary } = Lab.reconcileMetrics(product.metrics.filter(r => r.medium === 'organic' && r.date >= from && r.date <= today));
  const m = !period.conflict && primary.length ? Lab.aggregate(primary) : null;
  const mismatch = !!((m?.orders && !period.hasLedger) || period.conflict || period.differences.length || period.refundDifferences.length ||
    period.mixedOffers || period.missingOfferClips || period.deliveryClipIssues);
  return { from, to: today, samplePassed: period.samplePassed,
    sessions: m?.sessions ?? null, reportedOrders: m?.orders ?? null, reportedRefunds: m?.refundOrders ?? null,
    reportedProfitUsd: m?.profit ?? null, deliveredOrganic: period.hasLedger ? period.delivered : null,
    needsReconciliation: mismatch, stopped: period.decision === 'stop' };
}

export function museQueue(cards, study, workspace, today) {
  const tasks = cards.map(c => {
    const g = c.marketGap;
    const product = c.opportunityId && workspace?.demo === false &&
      workspace.products.find(p => p.opportunity?.id === c.opportunityId);
    const results = validation(product, today);
    const action = g.status === 'reject' || results?.stopped ? 'stop' : g.status === 'pending' ? 'research' :
      results?.samplePassed ? 'review_organic' : 'validate_sample';
    return { action, results, candidateKey: c.candidateKey, status: g.status, score: g.score,
      evidence: g.checks.filter(k => k.state !== 'pass').map(k => ({ id: k.id, reason: k.message })),
      organic: g.status === 'eligible' && action !== 'stop' ? { segment: c.signals.review.segment, channel: c.signals.review.organicUrl,
        plan: c.signals.review.organicPlan, test: c.signals.review.reason,
        afterSampleApproval: ['sessions', 'orders', 'refunds', 'contributionUsd'] } : null };
  });
  for (const problem of study?.problems || []) {
    if (cards.some(c => c.problemId === problem.id)) continue;
    tasks.push({ action: 'investigate', problemId: problem.id, topic: study.topic, query: problem.query,
      next: problem.next, emergingLead: problem.emergingLead, recentVerified: problem.recentVerified,
      competingLinks: problem.competitors.map(x => x.url), organic: null });
  }
  return tasks;
}

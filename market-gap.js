/* OneLab US market review. Pure policy, shared by local Autopilot and its clients.
 * An operator records observations. A URL is provenance, never verification by itself.
 */
((root) => {
'use strict';
const Opportunity = typeof module !== 'undefined' ? require('./opportunity-core.js') : root.OpportunityCore;
const policy = Object.freeze({
  version: 'us-gap/1', maxLandedPct: 35, minZips: 3, minProblems: 2,
  problemDays: 90, offerDays: 30, trendDays: 21, minGrowthPct: 10
});
const markets = Object.freeze({ amazon: 'amazon.com', walmart: 'walmart.com', temu: 'temu.com', tiktok: 'tiktok.com' });
const cents = x => Math.round(x * 100);
const money = n => Number.isFinite(n) && n >= 0 && n < 10000 && Math.abs(n * 100 - cents(n)) < 1e-7;
const invalid = key => { throw Error('invalid_market_' + key); };
function fields(obj, keys, key) {
  if (!obj || Array.isArray(obj) || typeof obj !== 'object' ||
      Object.keys(obj).some(k => !keys.includes(k))) invalid(key);
}
function validDay(day) {
  return typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) &&
    Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;
}
const fresh = (date, today, days) => validDay(date) && date <= today &&
  Date.parse(today) - Date.parse(date) <= 86400000 * days;
const dateField = (v, today) => validDay(v) && v <= today ? v : invalid('date');
function text(v, max) {
  if (typeof v !== 'string' || v.length > max || /[\x00-\x1f\x7f]|(?:\d[ .()-]*){9,}/.test(v)) invalid('text');
  return v.trim();
}
function link(v, site) {
  const url = Opportunity.reference(v);
  if (!url) invalid('url');
  const u = new URL(url);
  if (u.pathname === '/' || (site && u.hostname !== markets[site] && !u.hostname.endsWith('.' + markets[site]))) invalid('url');
  return url;
}
const zip = v => typeof v === 'string' && /^\d{5}$/.test(v) && v !== '00000' ? v : invalid('zip');
const days = v => Number.isInteger(v) && v > 0 && v <= 365 ? v : invalid('days');
const usd = v => money(v) && v > 0 ? v : invalid('price');
const wordLengths = { segment: 180, problem: 320, reason: 320, sku: 90, organicPlan: 240, riskNote: 240 };
const flags = { edge: ['verified', 'none'], supply: ['ready', 'blocked'], risk: ['clear', 'blocked'] };
function normalizeReview(raw, today, hasSecret) {
  fields(raw, [...Object.keys(wordLengths), ...Object.keys(flags), 'reviewedOn', 'proofUrl', 'organicUrl',
    'variableUsd', 'complaints', 'comparisons', 'quotes'], 'review');
  if (hasSecret(JSON.stringify(raw))) invalid('sensitive_data');
  const out = {};
  for (const [k, max] of Object.entries(wordLengths)) if (raw[k] != null) out[k] = text(raw[k], max);
  for (const [k, choices] of Object.entries(flags)) {
    if (raw[k] == null) continue;
    if (!choices.includes(raw[k])) invalid(k);
    out[k] = raw[k];
  }
  for (const k of ['proofUrl', 'organicUrl']) if (raw[k]) out[k] = link(raw[k]);
  if (raw.reviewedOn) out.reviewedOn = dateField(raw.reviewedOn, today);
  if (raw.variableUsd != null) out.variableUsd = money(raw.variableUsd) ? raw.variableUsd : invalid('variable');
  // Reject duplicate evidence instead of silently inflating support or picking the cheapest quote.
  for (const k of ['complaints', 'comparisons', 'quotes']) {
    const rows = raw[k] ?? [];
    if (!Array.isArray(rows) || rows.length > 20) invalid(k);
    const seen = new Set();
    out[k] = rows.map(r => {
      const keys = k === 'quotes' ? ['zip', 'landedUsd', 'days'] :
        k === 'complaints' ? ['note'] : ['site', 'match', 'note', 'priceUsd', 'days', 'zip'];
      fields(r, ['url', 'date', ...keys], k);
      if (k === 'comparisons' && !Object.hasOwn(markets, r.site)) invalid('site');
      const row = { date: dateField(r.date, today), url: link(r.url, r.site) };
      if (k === 'quotes') {
        Object.assign(row, { zip: zip(r.zip), landedUsd: usd(r.landedUsd), days: days(r.days) });
      } else {
        row.note = text(r.note, 240);
        if (!row.note) invalid('note');
        if (k === 'comparisons') {
          if (!['same', 'different', 'absent'].includes(r.match)) invalid('match');
          Object.assign(row, { site: r.site, match: r.match });
          if (r.match !== 'absent') {
            Object.assign(row, { priceUsd: usd(r.priceUsd), days: days(r.days), zip: zip(r.zip) });
          } else if (r.priceUsd != null || r.days != null || r.zip != null) invalid('absent');
        }
      }
      const key = k === 'quotes' ? row.zip : row.url.replace('://www.', '://');
      if (seen.has(key)) invalid('duplicate_' + k);
      seen.add(key);
      return row;
    });
  }
  return out;
}

// "alive" can also mean flat in the legacy Trends reader. Use the lower bound
// of the measured change and recheck the actual period each time a card is read.
function assess({ primaryKeyword, priceUsd, trends, review = {} }, restricted, today) {
  if (!validDay(today)) invalid('today');
  const checks = [];
  const add = (id, state, message) => checks.push({ id, state, message });
  const check = (id, ok, message) => add(id, ok ? 'pass' : 'pending', ok ? 'Đã đủ dữ liệu.' : message);
  const r = review;
  const reviewed = fresh(r.reviewedOn, today, policy.offerDays);
  const complaints = (r.complaints || []).filter(x => fresh(x.date, today, policy.problemDays));
  const quotes = (r.quotes || []).filter(x => fresh(x.date, today, policy.offerDays));
  const offers = (r.comparisons || []).filter(x => fresh(x.date, today, policy.offerDays));
  const price = money(priceUsd) && priceUsd > 0 ? cents(priceUsd) : null;
  const worst = quotes.length ? Math.max(...quotes.map(q => cents(q.landedUsd))) : null;
  const cap = price ? Math.floor(price * policy.maxLandedPct / 100) : null;
  const net = worst !== null && price && money(r.variableUsd) ? price - worst - cents(r.variableUsd) : null;
  const economics = {
    zipCount: quotes.length, maxCostUsd: cap === null ? null : cap / 100,
    worstLandedUsd: worst === null ? null : worst / 100,
    landedPct: price && worst !== null ? Number((100 * worst / price).toFixed(2)) : null,
    contributionUsd: net === null ? null : net / 100
  };
  if (restricted || r.risk === 'blocked') add('risk', 'reject', 'Sản phẩm có cảnh báo hạn chế, an toàn hoặc sở hữu trí tuệ.');
  else check('risk', reviewed && r.risk === 'clear' && r.riskNote, 'Ghi kết quả rà soát an toàn và quyền sở hữu, kèm ngày xác minh.');
  if (r.edge === 'none') add('advantage', 'reject', 'Đã xác nhận khách không có lý do chọn cửa hàng.');
  else check('advantage', reviewed && r.edge === 'verified' && r.reason && r.proofUrl, 'Xác minh lý do khách chọn mình bằng phép thử hoặc nguồn so sánh.');
  if (r.supply === 'blocked') add('supply', 'reject', 'Nguồn cung không đáp ứng yêu cầu.');
  else check('supply', reviewed && r.supply === 'ready' && r.sku && quotes.length >= policy.minZips,
    'Xác nhận nguồn cung và báo giá cùng SKU tới 3 ZIP Mỹ trong 30 ngày.');
  if (cap !== null && worst !== null && worst > cap) add('landed', 'reject', 'Vốn giao cao nhất vượt 35% giá bán ở ít nhất một ZIP.');
  else check('landed', cap !== null && worst !== null && quotes.length >= policy.minZips, 'Nhập giá bán và vốn gồm hàng, vận chuyển, thuế nhập khẩu cho 3 ZIP.');
  if (net !== null && net <= 0) add('margin', 'reject', 'Lãi đóng góp trên mỗi đơn không dương.');
  else check('margin', net !== null, 'Tính phí thanh toán, hoàn hàng dự kiến và các biến phí khác trên mỗi đơn.');
  const same = offers.filter(x => x.match === 'same');
  const byZip = new Map(quotes.map(q => [q.zip, q]));
  const dominant = same.find(x => price && cents(x.priceUsd) <= price && x.days <= byZip.get(x.zip)?.days);
  const missing = Object.keys(markets).filter(k => !offers.some(x => x.site === k));
  if (dominant) add('competition', 'reject', markets[dominant.site] + ' có lựa chọn tương đương, giá và thời gian giao đều bằng hoặc tốt hơn tại ZIP ' + dominant.zip + '.');
  else check('competition', !missing.length && price && same.every(x => byZip.has(x.zip)),
    missing.length ? 'Đối chiếu thêm tại ' + missing.map(k => markets[k]).join(', ') + '.' : 'So giá tới tay và ngày giao cùng ZIP cho từng mẫu tương đương.');
  check('gap', r.segment && r.problem && complaints.length >= policy.minProblems, 'Ghi nhóm khách và 2 phản ánh khác nhau tại Mỹ trong 90 ngày.');
  check('organic', reviewed && r.organicPlan && r.organicUrl, 'Xác minh một kênh organic cho phép tiếp cận nhóm khách này.');
  const tr = trends;
  const measured = tr?.us === true && tr.term === primaryKeyword && ['shopping', 'web'].includes(tr.property) &&
    fresh(tr.period?.recent?.[1], today, policy.trendDays) && Number.isFinite(tr.minChangePct);
  if (measured && (tr.verdict === 'cooling' || (['steady', 'alive'].includes(tr.verdict) && tr.minChangePct <= policy.minGrowthPct + 1e-9))) {
    add('growth', 'reject', 'Xu hướng Mỹ không đạt mức tăng trên 10% hoặc đã qua đỉnh mùa.');
  } else check('growth', measured && tr.verdict === 'alive' && tr.minChangePct > policy.minGrowthPct + 1e-9,
    'Gắn Trends Mỹ đúng từ khóa, 4 tuần so với 4 tuần trước, tăng trên 10%, không đột biến một tuần.');
  const failed = checks.filter(c => c.state === 'reject');
  const pending = checks.filter(c => c.state === 'pending');
  const status = failed.length ? 'reject' : pending.length ? 'pending' : 'eligible';
  const result = { version: policy.version, status, checks, economics, score: null, points: null,
    next: failed[0]?.message || pending[0]?.message || 'Đủ điều kiện kiểm mẫu. Xác nhận sản phẩm thật và chính sách trước khi mở bán.' };
  if (status !== 'eligible') return result;
  const count = items => new Set(items).size;
  const painHosts = count(complaints.map(x => new URL(x.url).hostname.replace(/^www\./, '')));
  const contrast = count(offers.filter(x => x.match === 'different').map(x => x.site));
  // A prioritization heuristic, not a calibrated success probability.
  const points = {
    gap: Math.min(25, 5 * complaints.length + 3 * painHosts),
    advantage: Math.min(25, 10 + contrast * 4 + (same.length && same.every(x => cents(x.priceUsd) > price) ? 4 : 0)),
    growth: Math.min(15, Math.floor(tr.minChangePct / 2)),
    profit: Math.min(15, Math.floor(30 * net / price)),
    organic: 5 + Math.min(5, painHosts * 2),
    scale: Math.min(10, quotes.length * 2 + (quotes.every(q => q.days <= 7) ? 3 : 0))
  };
  return { ...result, points, score: Object.values(points).reduce((a, b) => a + b, 0) };
}
const api = Object.freeze({ policy, markets, assess, normalizeReview, usd });
if (typeof module !== 'undefined') module.exports = api;
else root.OneLabMarketGap = api;
})(globalThis);

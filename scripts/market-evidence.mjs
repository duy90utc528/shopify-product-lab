// A screening pass. No mutation of reviewed comparisons, quotes or eligibility.
import Core from '../autopilot-core.js';
import Gap from '../market-gap.js';
import Opportunity from '../opportunity-core.js';
import { isUnsafeText } from './product-signals.mjs';
import { canonical } from './market-discovery.mjs';
import { monthly, weekly, sampleHistory } from './market-history.mjs';
import { publicPages } from './market-pages.mjs';
import { connectMarket, itemLink } from './market-connectors.mjs';

const shops = ['amazon','walmart','temu','tiktokShop'];
const marketId = {
  amazon: /\/(?:dp|gp\/product)\/([a-z\d]{10})(?:\/|$)/i,
  walmart: /\/ip\/(?:[^/]+\/)?(\d+)$/,
  temu: /(?:-g-|\/goods\/)(\d+)(?:\.html)?$/,
  tiktokShop: /\/(?:pdp|product)\/(?:[^/]+\/)?(\d+)$/
};
const safe = (v, max=140) => typeof v === 'string' && v.trim() && v.length <= max &&
  !/[<>\x00-\x1f]|(?:\d[ .()-]*){9,}/.test(v) && !Core.hasSecret(v) && !isUnsafeText(v) ? v.trim() : null;
const ref = value => !Core.hasSecret(value) ? Opportunity.reference(value) : null;
const words = s => ' ' + s.toLowerCase().replace(/[^\p{L}\d]+/gu,' ').trim() + ' ';
const number = (n, min=1, max=365) => Number.isInteger(n) && n >= min && n <= max ? n : null;
const zip = v => typeof v === 'string' && /^\d{5}$/.test(v) && v !== '00000' ? v : null;
const amount = (n, min=0.01) => Number.isFinite(n) && n >= min && n < 10000 &&
  Math.abs(n * 100 - Math.round(n * 100)) < 1e-7 ? Math.round(n * 100) : null;
const dateOk = (v, day) => /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0,10) === v && v <= day;
const fresh = (v, day) => dateOk(v,day) && Date.parse(day) - Date.parse(v) <= Gap.policy.offerDays * 86400000;
const cap = price => price == null ? null : Math.floor(price * Gap.policy.maxLandedPct / 100);
const list = (v,n) => Array.isArray(v) && v.length <= n;
const terms = a => list(a,12) && a.every(t => safe(t,48) && /[\p{L}\d]/u.test(t));

export function profile(raw) {
  if (!raw) return null;
  const {query, chinaQuery, requireAll = [], exclude = [], destinations = [], sku} = raw;
  if (![query, ...(chinaQuery == null ? [] : [chinaQuery])].every(q => safe(q,100) &&
      /^[\p{L}][\p{L}\d '&-]+$/u.test(q) && q.trim() === q) || !list(requireAll,8) ||
      !requireAll.every(a => terms(a) && a.length) || !terms(exclude) || (sku != null && !safe(sku,80)) ||
      !list(destinations,10) || destinations.some(d => !zip(d?.zip) || !number(d.days) || !amount(d.priceUsd)) ||
      new Set(destinations.map(d => d.zip)).size !== destinations.length) throw Error('invalid_market_profile');
  return { query, chinaQuery, requireAll, exclude, destinations, sku };
}

function supplier(r, day) {
  const title = safe(r?.title), site = r?.site;
  if (!title || !dateOk(r.day, day) || !['ali1688','taobao'].includes(site)) return null;
  const url = itemLink(site,r.url), sourceUrl = ref(r.sourceUrl);
  if (!url && !(site === 'taobao' && sourceUrl && new URL(sourceUrl).hostname === 'www.taouq.com' &&
      /^\/id-[\w-]+$/.test(new URL(sourceUrl).pathname))) return null;
  if ((r.sourceUrl && !sourceUrl) || (r.currency && r.currency !== 'CNY')) return null;
  const priceFen = amount(r.priceCny), promo = amount(r.promoCny), domesticFen = amount(r.domesticCny,0);
  const moq = number(r.moq,1,100000);
  return { site, day:r.day, fresh:fresh(r.day,day), title, url, sourceUrl, variant:safe(r.variant,48),
    origin: sourceUrl ? 'reported' : r.origin === 'onebound' ? 'onebound' : 'indexed',
    priceFen, moq, domesticFen, promoFen: promo < priceFen ? promo : null,
    onePcDomesticFen: moq === 1 && priceFen && domesticFen != null ? priceFen + domesticFen : null,
    landedUsCents: null };
}

// A distinct shipping label is required. Ambiguous prices, ranges and promotions
// from a search snippet remain unpriced. Only structured data can verify a SKU.
export function snippet(row, day) {
  const text = [row.title,row.text].join(' ');
  const supply = row.kind === 'supplier';
  const base = { url:row.url, site:row.source, title:row.title || row.text.slice(0,120), day };
  if (supply) {
    const prices = [...text.matchAll(/(?:￥|¥|\bCNY)\s*(\d+(?:\.\d{1,2})?)(?![\d.])/gi)];
    return { ...base, priceCny: prices.length === 1 && !/起|[-~–]/.test(text) ? Number(prices[0][1]) : null };
  }
  const shipping = /\$\s*(\d+(?:\.\d{1,2})?)\s+shipping\b/i;
  const ship = text.match(shipping);
  const prices = [...text.replace(shipping,'').matchAll(/\$\s*(\d+(?:\.\d{1,2})?)(?![\d.])/g)];
  const ambiguous = /\b(from|coupon|save|off|starting|was|CAD|AUD)\b|\d\s*[-–~]\s*\d/i.test(text);
  return { ...base, priceUsd: prices.length === 1 && !ambiguous ? Number(prices[0][1]) : null,
    shippingUsd: ship ? Number(ship[1]) : null };
}

function compare(r, p, day, indexed) {
  const link = canonical(r?.url), title = safe(r?.title);
  if (!title || !dateOk(r.day,day) || !shops.includes(link?.source)) return null;
  const site = link.source, id = link.url.match(marketId[site])?.[1];
  if (!id) return null;
  const label = words(title);
  const matches = t => label.includes(words(t));
  const match = p?.exclude.some(matches) ? 'other' : p?.requireAll.length &&
    p.requireAll.every(group => group.some(matches)) ? 'similar' : 'unknown';
  const price = amount(r.priceUsd), ship = amount(r.shippingUsd,0), units = number(r.units,1,1000);
  const total = price && ship != null ? price + ship : null;
  const sourceUrl = ref(r.sourceUrl), destination = zip(r.zip);
  const to = p?.destinations.find(d => d.zip === destination);
  if ((r.sourceUrl && !sourceUrl) || (r.currency && r.currency !== 'USD') || (r.geo && r.geo !== 'US')) return null;
  const current = fresh(r.day, day);
  const benchmark = match === 'similar' && units === 1 && current && (r.inStock == null || r.inStock === true) && !indexed && !sourceUrl && total != null;
  const exact = benchmark && p.sku && r.sku === p.sku && r.verified === true && r.inStock === true && to && number(r.days);
  return { site, id, url:link.url, sourceUrl, title, variant:safe(r.variant,48), day:r.day, current,
    origin:indexed ? 'indexed' : sourceUrl ? 'reported' : 'listing',
    match:exact ? 'same' : match, priceCents:price, shippingCents:ship, totalCents:total, units,
    unitCents:total && units ? Math.round(total / units) : null, zip:destination, days:number(r.days),
    benchmark, targetCents:exact ? amount(to.priceUsd) : null,
    verdict: exact ? (total <= amount(to.priceUsd) && r.days <= to.days ? 'undercut' : 'not_dominant') : 'unconfirmed' };
}

function unique(rows, key) {
  const map = new Map();
  for (const r of rows.filter(Boolean)) {
    const k = key(r);
    if (!map.has(k) || map.get(k).day < r.day) map.set(k,r);
  }
  return [...map.values()];
}

export async function marketEvidence({ topic, day, history, leads, input = {}, plan, keys, fetchImpl }) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('invalid_market_evidence');
  const { series = [], suppliers = [], offers = [], weeklyCsv } = input;
  if (!list(series,6) || !list(suppliers,60) || !list(offers,100)) throw Error('invalid_market_evidence');
  const sample = sampleHistory(history,topic,day);
  const parsed = publicPages(input.pages ?? [],plan?.query);
  const curves = [...series,...parsed.series].map(s => monthly(s,plan?.query,day));
  let trend = weekly(weeklyCsv,plan?.query,day);
  const live = keys && plan ? await connectMarket(plan,day,keys,fetchImpl) : { status:{}, requests:0, suppliers:[] };
  if (live.weeklyCsv) {
    try { trend = weekly(live.weeklyCsv,plan.query,day); }
    catch { live.status.trends = 'invalid_series'; }
  }
  const inferred = kind => leads.filter(r => r.kind === kind).map(r => snippet(r,day));
  const catalog = unique([...suppliers, ...parsed.suppliers, ...live.suppliers, ...inferred('supplier')].map(r => supplier(r,day)),
    r => [r.url || r.sourceUrl,r.variant].join('/'));
  const supplied = [...offers,...parsed.offers].map(r => compare(r,plan,day,false));
  const prices = unique([...supplied,
    ...inferred('competitor').map(r => compare(r,plan,day,true))],
    r => [r.site,r.id,r.zip,r.variant].join('/'));
  const comparable = prices.filter(r => r.benchmark).sort((a,b) => a.totalCents - b.totalCents);
  const lowest = comparable[0]?.totalCents ?? null;
  // Show indexed asking prices separately, even when shipping is missing.
  // No inferred quantity, stock or equivalence can drive a rejection.
  const coverage = Object.fromEntries(shops.map(site => {
    const rows = prices.filter(r => r.site === site);
    const amounts = rows.filter(r => r.current && r.priceCents && r.match !== 'other' && (r.units == null || r.units === 1))
      .map(r => r.priceCents).sort((a,b) => a-b);
    return [site,{ listings:rows.length, askingRangeCents:amounts.length ? [amounts[0],amounts.at(-1)] : null,
      benchmarks:rows.filter(r => r.benchmark).length,
      confirmed:rows.filter(r => r.match === 'same').length }];
  }));
  return { query:plan?.query || null, chinaQuery:plan?.chinaQuery || null,
    sample, skippedPages:parsed.skipped, series:curves, weekly:trend, providers:live.status, requests:live.requests,
    suppliers:catalog, competition:{ offers:prices, coverage, lowestCents:lowest,
      landedLimitCents:cap(lowest), maxLandedPct:Gap.policy.maxLandedPct,
      decision:prices.some(r => r.verdict === 'undercut') ? 'undercut' :
        prices.some(r => r.match === 'same') ? 'review' : 'unconfirmed' } };
}

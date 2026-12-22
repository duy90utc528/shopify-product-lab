// Opt-in only. Fixed providers, no links from results are fetched. Never log a
// request URL, raw response or upstream error (provider URLs contain credentials).
import Lab from '../core.js';
import { canonical } from './market-discovery.mjs';

async function json(endpoint, params, fetchImpl) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams(params);
  const res = await fetchImpl(url, { redirect: 'error', signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw Error('provider_error');
  let bytes = 0, body = '';
  const decoder = new TextDecoder();
  for await (const chunk of res.body) {
    bytes += chunk.length;
    if (bytes > 2 * 1024 * 1024) throw Error('provider_limit');
    body += decoder.decode(chunk, { stream: true });
  }
  const payload = JSON.parse(body + decoder.decode());
  const returned = JSON.stringify([payload?.items, payload?.interest_over_time]);
  if (payload?.error || [params.api_key, params.key, params.secret].some(v => v && returned.includes(v))) {
    throw Error('provider_error');
  }
  return payload;
}

export function trendsCsv(data, query) {
  const request = data?.search_parameters;
  const rows = data?.interest_over_time?.timeline_data;
  if (request?.geo !== 'US' || request.q !== query || request.data_type !== 'TIMESERIES' ||
      !Array.isArray(rows) || rows.length > 54 || !rows.length) throw Error('unexpected_trends');
  return Lab.csv([['Week', query + ': (US)'], ...rows.map(r => {
    const v = r.values?.[0];
    if (r.values?.length !== 1 || v.query !== query || !/^\d{10}$/.test(r.timestamp) ||
        !/^(?:<1|100|[1-9]?\d)$/.test(String(v.value))) throw Error('unexpected_series');
    return [new Date(Number(r.timestamp) * 1000).toISOString().slice(0,10), String(v.value)];
  })]);
}

export function itemLink(site, raw) {
  const ref = canonical(raw);
  if (ref?.source !== site) return null;
  return ((site === 'ali1688' && /^https:\/\/detail\.1688\.com\/offer\/\d+\.html$/.test(ref.url)) ||
    (site === 'taobao' && /^https:\/\/item\.taobao\.com\/item\.htm\?id=\d+$/.test(ref.url))) ? ref.url : null;
}

export function itemSearch(data, site, day) {
  const rows = data?.items?.item;
  if (!Array.isArray(rows)) throw Error('unexpected_catalog');
  const num = value => /^\d{1,6}(?:\.\d{1,2})?$/.test(String(value)) && Number(value) > 0 ? Number(value) : null;
  return rows.slice(0, 10).flatMap(r => {
    if (!r || (r.currency && !['CNY','RMB','¥'].includes(r.currency))) return [];
    const id = r.item_id ?? r.num_iid;
    const fallback = site === 'ali1688' ? 'https://detail.1688.com/offer/' + id + '.html' :
      'https://item.taobao.com/item.htm?id=' + id;
    const url = itemLink(site, r.detail_url || (/^\d{5,18}$/.test(id) ? fallback : ''));
    if (!url) return [];
    const priceCny = num(r.price), promo = num(r.promotion_price);
    return [{ site, day, url, title: r.title, priceCny, promoCny: promo < priceCny ? promo : null,
      moq: num(r.min_num), origin: 'onebound' }];
  });
}

// One Trends request plus at most two catalog searches per selected topic.
// The two markets fail independently. Paid adapters have no automatic retries.
export async function connectMarket({query, chinaQuery}, day, keys, fetchImpl) {
  const status = {}, suppliers = [];
  let weeklyCsv = '', requests = 0;
  if (!keys.SERPAPI_KEY) status.trends = 'missing_key';
  else {
    try {
      requests++;
      const data = await json('https://serpapi.com/search.json', {
        engine: 'google_trends', geo: 'US', data_type: 'TIMESERIES', q: query,
        date: 'today 12-m', tz: '0', api_key: keys.SERPAPI_KEY
      }, fetchImpl);
      weeklyCsv = trendsCsv(data, query);
      status.trends = 'ok';
    } catch { status.trends = 'unavailable'; }
  }
  for (const [site, service] of [['ali1688','1688'],['taobao','tglobal']]) {
    if (!keys.ONEBOUND_KEY || !keys.ONEBOUND_SECRET) { status[site] = 'missing_key'; continue; }
    try {
      requests++;
      const data = await json('https://api-gw.onebound.cn/' + service + '/item_search/', {
        key: keys.ONEBOUND_KEY, secret: keys.ONEBOUND_SECRET, q: chinaQuery || query,
        page: '1', page_size: '10', lang: 'cn', result_type: 'json'
      }, fetchImpl);
      const rows = itemSearch(data, site, day);
      status[site] = rows.length ? 'ok' : 'empty';
      suppliers.push(...rows);
    } catch { status[site] = 'unavailable'; }
  }
  return { status, weeklyCsv, suppliers, requests };
}

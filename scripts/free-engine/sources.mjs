// Network boundary for OneLab Free. Fixed public feeds, no paid providers or credentials.
import {setTimeout as pause} from 'node:timers/promises';

export const forums = ['diy','pets','parenting','bicycles','cooking','gardening','outdoors','travel','crafts','lifehacks'];
const feeds = {
  trends:'https://trends.google.com/trending/rss?geo=US',
  recalls:'https://www.cpsc.gov/Newsroom/CPSC-RSS-Feed/Recalls-RSS',
  design:'https://www.yankodesign.com/tag/kickstarter/feed/'
};
export const maxRequests = forums.length + Object.keys(feeds).length;
const dayMs = 86400000;
export const dayOf = n => new Date(n).toISOString().slice(0,10);
const clean = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]*>/g,' ')
  .replace(/&(?:amp|lt|gt|quot|apos|#\d+);/g,' ').replace(/\s+/g,' ').trim().slice(0,240);
function questionUrl(site, now) {
  const url = new URL('https://api.stackexchange.com/2.3/questions');
  url.search = new URLSearchParams({site, sort:'creation',order:'desc',pagesize:'100',
    fromdate:Math.floor((now-90*dayMs)/1000), todate:Math.floor(now/1000)});
  return url.href;
}

async function request(url, get) {
  const response = await get(url, {redirect:'error', credentials:'omit', signal:AbortSignal.timeout(12000),
    headers:{'User-Agent':'OneLab-Free/1.0 (+https://github.com/duy90utc528/shopify-product-lab)'}});
  if (!response.ok) return {status:'http_' + response.status};
  const decoder = new TextDecoder();
  let body = '', bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.byteLength;
    if (bytes > 3 * 1024 * 1024) return {status:'size_limit'};
    body += decoder.decode(chunk,{stream:true});
  }
  return {body:body + decoder.decode()};
}

export function questions(payload, site, now) {
  if (!forums.includes(site) || !Array.isArray(payload?.items)) throw Error('invalid_questions');
  const rows = new Map();
  for (const q of payload.items.slice(0,100)) {
    const t = q?.creation_date * 1000;
    if (!Number.isSafeInteger(q?.question_id) || q.question_id < 1 || !Number.isFinite(t) ||
        t > now || t < now - 90*dayMs || q.closed_date || typeof q.title !== 'string') continue;
    const tags = Array.isArray(q.tags) ? q.tags.filter(v=>typeof v==='string' && /^[a-z][a-z0-9-]{1,34}$/.test(v)).slice(0,5) : [];
    const title = clean(q.title);
    if (title) rows.set(q.question_id,{site, id:q.question_id, date:dayOf(t), title, tags});
  }
  return [...rows.values()];
}

export function rssItems(xml, source, now) {
  if (!/<rss\b/i.test(xml) || !/<\/rss>\s*$/i.test(xml) || /<!(?:DOCTYPE|ENTITY)/i.test(xml)) throw Error('invalid_feed');
  const rows = new Map();
  for (const [,item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const title = clean(item.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '');
    const t = Date.parse(clean(item.match(/<pubDate>(.*?)<\/pubDate>/i)?.[1] || ''));
    if (!title || !Number.isFinite(t) || t > now || now - t > (source==='trends' ? 1 : 90)*dayMs) continue;
    rows.set(title.toLowerCase(),{site:source,title,date:dayOf(t)});
    if (rows.size===600) break;
  }
  return [...rows.values()];
}

export async function collectFree({now=Date.now(), get=fetch, sleep=pause}={}) {
  const sources = {}, rows = [];
  let requests = 0, stopped = false;
  for (const site of [...forums, ...Object.keys(feeds)]) {
    const forum = forums.includes(site);
    const info = sources[site] = {status:'unavailable',count:0};
    if (forum && stopped) { info.status='backoff'; continue; }
    try {
      if (forum && requests) await sleep(500);
      requests++;
      const {body,status} = await request(forum ? questionUrl(site,now) : feeds[site],get);
      if (status) {
        info.status = status;
        if (forum && ['http_401','http_402','http_403','http_429'].includes(status)) stopped = true;
        continue;
      }
      const data = forum ? JSON.parse(body) : null;
      if (forum && (data?.backoff || data?.quota_remaining === 0 || data?.error_id)) stopped = true;
      const result = forum ? questions(data,site,now) : rssItems(body,site,now);
      info.status = result.length ? 'ok' : 'empty';
      info.count = result.length;
      rows.push(...result);
    } catch { info.status='unavailable'; }
  }
  return {day:dayOf(now),requests,sources,rows};
}

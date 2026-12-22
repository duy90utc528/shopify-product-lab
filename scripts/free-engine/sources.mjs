// The free build never imports commercial providers. No URL from a feed is fetched.
import {setTimeout as pause} from 'node:timers/promises';

export const forums = ['diy','pets','parenting','bicycles','cooking','gardening','outdoors','travel','crafts','lifehacks','woodworking','photo','coffee'];
const feeds = {
  trends:'https://trends.google.com/trending/rss?geo=US',
  recalls:'https://www.cpsc.gov/Newsroom/CPSC-RSS-Feed/Recalls-RSS',
  products:'https://www.yankodesign.com/feed/',
  campaigns:'https://www.yankodesign.com/tag/crowdfunding/feed/',
  offers:'https://www.dealnews.com/?rss=1&sort=time'
};
const pages = 6, questionBudget = 36;
export const maxRequests = questionBudget + Object.keys(feeds).length;
const DAY = 86400000;
const offset = 7 * 3600000;
export const dayOf = n => new Date(n + offset).toISOString().slice(0,10);
export const shift = (day,n) => dayOf(Date.parse(day) + n * DAY);
const clean = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]*>/g,' ')
  .replace(/&(?:amp|lt|gt|quot|apos|#\d+);/g,' ').replace(/\s+/g,' ').trim().slice(0,240);

function questionUrl(site, from, day, page) {
  // Safe API filter. Only public ID, dates, tags, title, quota and paging metadata.
  const url = new URL('https://api.stackexchange.com/2.3/questions');
  url.search = new URLSearchParams({site, sort:'creation',order:'desc',pagesize:'100',
    filter:'!-.Ggy2yOrwQinji79zgsjY3L', page,
    fromdate:(Date.parse(from)-offset)/1000, todate:(Date.parse(day)-offset)/1000-1});
  return url.href;
}

async function request(url, get) {
  const response = await get(url, {redirect:'error', credentials:'omit', signal:AbortSignal.timeout(10000),
    headers:{'User-Agent':'OneLab-Free/1.0 (+https://github.com/duy90utc528/shopify-product-lab)'}});
  if (!response.ok) return {status:'http_' + response.status, retry:Number(response.headers.get('retry-after'))};
  const decoder = new TextDecoder();
  let body = '', bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.byteLength;
    if (bytes > 3 * 1024 * 1024) return {status:'size_limit'};
    body += decoder.decode(chunk,{stream:true});
  }
  return {body:body + decoder.decode()};
}

export function questions(items, site, from, day) {
  const seen = new Set(), result = [];
  for (const q of items) {
    if (!Number.isSafeInteger(q?.question_id) || q.question_id < 1 ||
        !Number.isSafeInteger(q.creation_date) || typeof q.title !== 'string' || !Array.isArray(q.tags)) throw Error('invalid_question');
    const date = dayOf(q.creation_date * 1000);
    if (date < from || date >= day) throw Error('out_of_range');
    if (q.closed_date || seen.has(q.question_id)) continue;
    seen.add(q.question_id);
    const tags = q.tags.filter(v => typeof v==='string' && /^[a-z][a-z-]{1,34}$/.test(v)).slice(0,5);
    const title = clean(q.title);
    if (title) result.push({site,id:q.question_id,date,title,tags});
  }
  return result;
}

export function rssItems(xml, source, now) {
  if (!/<rss\b/i.test(xml) || !/<\/rss>\s*$/i.test(xml) || /<!(?:DOCTYPE|ENTITY)/i.test(xml)) throw Error('invalid_feed');
  const rows = new Map();
  for (const [,item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const title = clean(item.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '');
    const t = Date.parse(clean(item.match(/<pubDate>(.*?)<\/pubDate>/i)?.[1] || ''));
    const days = {trends:1,offers:7,recalls:90,campaigns:90,products:30}[source];
    if (!title || !days || !Number.isFinite(t) || t > now || now - t > days * DAY) continue;
    const row = {site:source,title,date:dayOf(t)};
    if (source === 'campaigns' || source === 'products') {
      const m = item.match(/https?:\/\/(?:www\.)?kickstarter\.com\/projects\/([a-z0-9_-]{1,80})\/([a-z0-9_-]{1,140})(?=[\s/"'?#<&])/i);
      if (m) row.project = m[1] + '/' + m[2];
    }
    if (source === 'offers') {
      const merchantWords = ' '+clean(item).toLowerCase().replace(/[^a-z]+/g,' ')+' ';
      const merchants = ['amazon','walmart','temu','tiktok shop'].filter(k=>merchantWords.includes(' '+k+' '));
      row.merchant = merchants.length === 1 ? merchants[0] : null;
      const prices = [...title.matchAll(/\$(\d{1,4}(?:\.\d{1,2})?)(?![\d.,])/g)];
      if (prices.length===1 && !/\b(?:off|save|coupon|from|to|credit|minimum|up to|rebate)\b|%|[-–]\s*\$/i.test(title)) {
        row.cents = Math.round(Number(prices[0][1])*100) || null;
      }
    }
    rows.set(title.toLowerCase(),row);
    if (rows.size===600) break;
  }
  return [...rows.values()];
}

export async function collectFree({previous={}, now=Date.now(), get=fetch, sleep=pause}={}) {
  const sources = {}, rows = [], day = dayOf(now);
  let requests = 0, resume = Number(previous.resume) || 0, stopped = resume > now;
  for (const site of [...forums, ...Object.keys(feeds)]) {
    const forum = forums.includes(site);
    const info = sources[site] = {status:'unavailable',count:0};
    if (forum && requests >= questionBudget) { info.status='budget'; continue; }
    if (forum && stopped) { info.status='backoff'; continue; }
    try {
      if (!forum) {
        requests++;
        const {body,status} = await request(feeds[site],get);
        if (status) { info.status=status; continue; }
        const result = rssItems(body,site,now);
        info.status = result.length ? 'ok' : 'empty';
        info.count = result.length;
        rows.push(...result);
        continue;
      }
      // Refresh the last two closed days, and catch up after any missed builds.
      // First build fetches at most four pages per forum for the comparison baseline.
      const last = Object.keys(previous.days?.[site] || {}).sort().at(-1);
      const start = shift(day,-180);
      const from = last && shift(last,-1)>start ? shift(last,-1) : start;
      const items = [];
      for (let page=1;page<=pages;page++) {
        if (requests) await sleep(550);
        requests++;
        const {body,status,retry} = await request(questionUrl(site,from,day,page),get);
        if (status) {
          info.status=status;
          if (['http_401','http_402','http_403','http_429'].includes(status) || retry>0) stopped=true;
          if (retry>0) resume=now+retry*1000;
          break;
        }
        const data = JSON.parse(body);
        if (data?.backoff || data?.quota_remaining===0 || data?.error_id) stopped=true;
        if (Number.isSafeInteger(data?.backoff) && data.backoff>0) resume=now+data.backoff*1000;
        if (!Array.isArray(data?.items) || data.items.length>100 || typeof data.has_more!=='boolean' ||
            (data.has_more && !data.items.length)) throw Error('invalid_page');
        items.push(...data.items);
        if (data.has_more && page<pages && requests<questionBudget && !stopped) continue;
        const result = questions(items,site,from,day);
        // A partial day at a page boundary is not a day with complete coverage.
        const since = data.has_more ? shift(dayOf(items.at(-1).creation_date*1000),1) : from;
        const complete = result.filter(r=>r.date>=since);
        Object.assign(info,{status:data.has_more ? 'limited' : complete.length ? 'ok' : 'empty',
          since, count:complete.length});
        rows.push(...complete);
        break;
      }
    } catch { info.status='unavailable'; }
  }
  return {day,requests,sources,rows,resume:resume>now ? resume : 0};
}

// Credentials and network access stay on the Node side.
import Market from '../kindle-market.js';
import Paths from '../kindle-paths.js';
import sample from '../kindle-market-sample.js';
import Lab from '../core.js';
import Kindle from '../kindle-core.js';
import pilot from '../kindle-pilot.js';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export async function lookup({ asin, node, list='best', limit=30, date, niche, days=3 },
  { key=process.env.KDPTOP_API_KEY, request=fetch }={}) {
  if (Boolean(asin) === Boolean(node)) throw Error('choose_asin_or_node');
  let path;
  if (asin) {
    asin = Market.asinOf(asin);
    if (date || !Number.isInteger(days) || days < 1 || days > 365) throw Error('invalid_book_options');
    path = 'books/' + asin + '?days=' + days;
  } else {
    if (!/^[1-9]\d{0,14}$/.test(String(node)) || !['best','new','free'].includes(list) ||
      !Number.isInteger(limit) || limit < 1 || limit > 100) throw Error('invalid_list_options');
    path = 'lists/' + node + '/' + list + '?limit=' + limit;
    if (date) path += '&date=' + Market.day(date,new Date().toISOString().slice(0,10));
  }
  if (!key?.trim()) throw Error('missing_KDPTOP_API_KEY');
  let payload;
  try {
    const res = await request('https://kdptop.com/api/v1/' + path, { redirect:'error',
      headers:{ Authorization:'Bearer ' + key.trim() }, signal:AbortSignal.timeout(20000) });
    if (!res.ok) throw Error('kdptop_http_' + res.status);
    payload = await res.json();
  } catch (err) {
    throw Error(/^kdptop_http_\d{3}$/.test(err.message) ? err.message : 'kdptop_unavailable');
  }
  if (asin ? payload?.asin !== asin : String(payload?.category?.node_id) !== String(node) || payload.list_type !== list)
    throw Error('kdptop_response_mismatch');
  return Market.merge([payload],undefined,niche);
}

export function marketReport({ examples, data, add, niche, focus, format='summary' }) {
  const inputs = [examples && sample,data,add].filter(Boolean);
  if (!inputs.length) throw Error('missing_market_input');
  const report = Market.analyze(Market.merge(inputs,undefined,niche));
  if (format === 'data') return report.data;
  if (format === 'trial') {
    const selected = niche || (report.segments.length === 1 ? report.segments[0].niche : null);
    const idea = Market.trialBook(report,selected,pilot);
    Kindle.plan(idea);
    return idea;
  }
  if (format === 'json') return report;
  const asin = focus ? Market.asinOf(focus) : undefined;
  if (format === 'paths') {
    const books = report.books.filter(b => !asin || b.asin === asin);
    if (!books.length) throw Error('unknown_asin');
    return { ok:true, warning:'Chỉ là các đường dẫn quan sát được, chưa chứng minh lượt truy cập, đơn hay quyền hợp tác.',
      books:books.map(b => ({ asin:b.asin,title:b.title,...b.discovery })) };
  }
  if (format === 'markdown') return { ok:true, instruction:Market.brief(report,{ asin }) };
  if (format !== 'summary') throw Error('invalid_market_format');
  const { today,warning,segments,books } = report;
  return { ok:true, today, warning, segments, asins:books.map(b => b.asin),
    ...(asin ? { instruction:Market.brief(report,{ asin }) } : {}) };
}

function read(file) {
  if (!file) return;
  if (typeof file !== 'string' || statSync(file).size > 10000000) throw Error('invalid_file_or_too_large');
  return Market.parseFile(readFileSync(file,'utf8'),/\.csv$/i.test(file),Lab.parseCSV);
}
// Only exposed on the local CLI with an explicit source. MCP and the public
// worker never fetch arbitrary URLs or open local HTML paths.
export function inspectArticle({ inspect,html,focus,method='other',checked }) {
  const asin = Market.asinOf(focus);
  if (typeof inspect !== 'string' || inspect.length > 2048 || !Object.hasOwn(Paths.mechanisms,method))
    throw Error('invalid_source_or_method');
  const source = Paths.canonical(inspect);
  const today = new Date().toISOString().slice(0,10);
  if (html && (typeof html !== 'string' || statSync(html).size > 4000000)) throw Error('invalid_html');
  const date = html ? Market.day(checked,today) : today;
  const reader = fileURLToPath(new URL('./kindle-links.py',import.meta.url));
  const proc = spawnSync(process.platform === 'win32' ? 'python' : 'python3',
    ['-I',reader,source,...(html ? ['--local'] : [])],
    { input:html ? readFileSync(html) : undefined,encoding:'utf8',windowsHide:true,timeout:26000,maxBuffer:8000000 });
  if (proc.error?.code === 'ENOENT') throw Error('python3_required_for_html');
  if (proc.error || proc.status !== 0) throw Error('article_read_failed');
  const result = JSON.parse(proc.stdout);
  if (result.error) throw Error(result.error);
  const targets = new Set();
  for (const href of result.urls) {
    try {
      const target = Paths.canonical(href);
      if (target !== source && target.length <= 2048 && Paths.targetType(target,asin) !== 'unknown') targets.add(target);
    } catch { /* Skip invalid or private address parameters. */ }
  }
  return { paths:[...targets].map(target => ({asin,source,target,proof:'html',method,checked:date,
    note:'Link trong HTML. Kiểm tra vị trí và nội dung xung quanh, có thể thuộc mục khác trên trang.'})) };
}
export async function marketCommand(flags) {
  const { examples, asin, node, list, date, focus, niche, format='json', out } = flags;
  if (examples && flags.file) throw Error('choose_examples_or_file');
  if (flags.html && !flags.inspect) throw Error('missing_source');
  if (flags.inspect && (asin || node)) throw Error('inspect_separately_from_kdptop');
  if (out && (typeof out !== 'string' || !/\.json$/i.test(out))) throw Error('expected_output_json');
  const data = read(flags.file);
  const extra = read(flags.merge);
  const add = asin || node ? await lookup({ asin,node,list,date,niche,
    limit:Number(flags.limit ?? 30),days:Number(flags.days ?? 3) }) : null;
  const inputs = [examples && sample,data,extra,add].filter(Boolean);
  let merged = Market.merge(inputs,undefined,niche);
  let inspected;
  if (flags.inspect) {
    if (!merged.listings.some(r => r.asin === Market.asinOf(focus))) throw Error('unknown_asin');
    inspected = inspectArticle(flags);
    merged = Market.merge([merged,inspected]);
  }
  const result = marketReport({ data:merged,focus,format,niche });
  if (inspected && ['json','summary','paths'].includes(format)) result.foundOnPage = inspected.paths.length;
  if (out) writeFileSync(out,JSON.stringify(merged,null,2) + '\n',{flag:'wx',mode:0o600});
  return format === 'markdown' ? { exitCode:0, text:result.instruction } : { exitCode:0, json:result };
}

// Inspect public descriptions only. Never visit or resolve links supplied by creators.
export function descriptionClues(description,asin) {
  const clues = new Set();
  for (const text of description.match(/https?:\/\/[^\s<>"']+/gi) ?? []) {
    let url;
    try { url = new URL(text); } catch { continue; }
    if (['amzn.to','a.co','amzn.com'].includes(url.hostname)) clues.add('Link Amazon rút gọn, chưa kiểm tra đích');
    if (!['amazon.com','www.amazon.com','smile.amazon.com'].includes(url.hostname)) continue;
    const id = url.pathname.match(/\/(?:dp|gp\/product)\/([a-z0-9]{10})(?:\/|$)/i)?.[1]?.toUpperCase();
    if (id) clues.add(id === asin ? 'Link đúng ASIN ' + id : 'Link ASIN khác ' + id);
    else clues.add(url.pathname.startsWith('/shop/') ? 'Gian hàng Amazon' : 'Trang Amazon chưa xác định ấn bản');
  }
  if (/\b(affiliate|commission|amazon associate)\b/i.test(description)) clues.add('Có nhắc tiếp thị liên kết hoặc hoa hồng');
  if (/\bkindle\b/i.test(description)) clues.add('Có nhắc Kindle');
  if (/\b(newsletter|mailing list)\b/i.test(description)) clues.add('Có nhắc bản tin');
  return [...clues].slice(0,10);
}
export async function findCreators(autopilot,keyword,asin,{key=process.env.YOUTUBE_API_KEY,request=fetch}={}) {
  if (asin != null) asin = Market.asinOf(asin);
  const result = await autopilot.findKindleCreators(keyword);
  if (!asin || !result.ok) return result;
  const ids = new Set(result.leads.map(row => row.videoId).filter(id => /^[\w-]{11}$/.test(id)).slice(0,8));
  const clues = new Map(), targets = new Map();
  if (ids.size && key) {
    try {
      const params = new URLSearchParams({part:'snippet', id:[...ids].join(','),fields:'items(id,snippet(description))'});
      const response = await request('https://youtube.googleapis.com/youtube/v3/videos?' + params,{
        headers:{'x-goog-api-key':key}, redirect:'error',signal:AbortSignal.timeout(12000) });
      if (response.ok) for (const r of (await response.json()).items) {
        if (ids.has(r.id) && typeof r.snippet?.description === 'string') {
          clues.set(r.id,descriptionClues(r.snippet.description,asin));
          targets.set(r.id,Paths.destinations(r.snippet.description));
        }
      }
    } catch { /* The search results are still usable without the optional descriptions. */ }
  }
  const checked = new Date().toISOString().slice(0,10);
  const paths = result.leads.flatMap(r => (targets.get(r.videoId) || []).map(target => ({
    asin,source:r.url,target,checked,channel:'YouTube · ' + r.channel,proof:'description',method:'social',
    published:r.publishedAt?.slice(0,10),note:'URL trong mô tả. Kiểm tra ngữ cảnh, chủ kênh và quyền hợp tác.'
  })));
  return { ...result, descriptionsChecked:clues.size,paths, traces:result.leads.map(r => ({
    asin, type:'lead', channel:'YouTube · ' + r.channel, url:r.url,
    checked, published:r.publishedAt?.slice(0,10), note:['Cần xác minh đúng sách',r.title,
      ...(clues.get(r.videoId) ?? ['Chưa đọc được mô tả'])].join(' · ').slice(0,1500)
  })) };
}

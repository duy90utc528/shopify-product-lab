// Credentials and network access stay on the Node side.
import Market from '../kindle-market.js';
import sample from '../kindle-market-sample.js';
import Lab from '../core.js';
import Kindle from '../kindle-core.js';
import pilot from '../kindle-pilot.js';
import { readFileSync, statSync, writeFileSync } from 'node:fs';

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
export async function marketCommand(flags) {
  const { examples, asin, node, list, date, focus, niche, format='json', out } = flags;
  if (examples && flags.file) throw Error('choose_examples_or_file');
  if (out && (typeof out !== 'string' || !/\.json$/i.test(out))) throw Error('expected_output_json');
  const data = read(flags.file);
  const extra = read(flags.merge);
  const add = asin || node ? await lookup({ asin,node,list,date,niche,
    limit:Number(flags.limit ?? 30),days:Number(flags.days ?? 3) }) : null;
  const inputs = [examples && sample,data,extra,add].filter(Boolean);
  const merged = Market.merge(inputs,undefined,niche);
  const result = marketReport({ data:merged,focus,format,niche });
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
  const clues = new Map();
  if (ids.size && key) {
    try {
      const params = new URLSearchParams({part:'snippet', id:[...ids].join(','),fields:'items(id,snippet(description))'});
      const response = await request('https://youtube.googleapis.com/youtube/v3/videos?' + params,{
        headers:{'x-goog-api-key':key}, redirect:'error',signal:AbortSignal.timeout(12000) });
      if (response.ok) for (const r of (await response.json()).items) {
        if (ids.has(r.id) && typeof r.snippet?.description === 'string') clues.set(r.id,descriptionClues(r.snippet.description,asin));
      }
    } catch { /* The search results are still usable without the optional descriptions. */ }
  }
  const checked = new Date().toISOString().slice(0,10);
  return { ...result, descriptionsChecked:clues.size, traces:result.leads.map(r => ({
    asin, type:'lead', channel:'YouTube · ' + r.channel, url:r.url,
    checked, published:r.publishedAt?.slice(0,10), note:['Cần xác minh đúng sách',r.title,
      ...(clues.get(r.videoId) ?? ['Chưa đọc được mô tả'])].join(' · ').slice(0,1500)
  })) };
}

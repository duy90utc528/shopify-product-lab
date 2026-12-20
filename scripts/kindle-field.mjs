// Turn public-source checkpoints into an auditable funnel. No network calls.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { spawnSync } from 'node:child_process';
import { join,resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import Market from '../kindle-market.js';
import Paths from '../kindle-paths.js';
import Kindle from '../kindle-core.js';

const read = file => JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const providers = ['apple','hn','hn-title','sites','youtube'];
const clean = value => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const distinct = a => [...new Set(a)];
const by = (rows, key) => {
  const groups = new Map();
  for (const item of rows) {
    const k = key(item);
    if (!groups.has(k)) groups.set(k,[]);
    groups.get(k).push(item);
  }
  return groups;
};
const requireCheck = (condition, code) => { if (!condition) throw Error(code); };
export function checkpoints(folder) {
  const runs = [], verifications = {};
  for (const source of [...providers,'verification']) {
    const path = join(folder,source);
    if (!existsSync(path)) continue;
    for (const name of readdirSync(path).filter(f=>f.endsWith('.json')).sort()) {
      const row=read(join(path,name));
      if (source==='verification') verifications[name.slice(0,-5)]=row;
      else {
        requireCheck(row.provider===source,'provider_mismatch');
        runs.push(row);
      }
    }
  }
  requireCheck(runs.length,'no_checkpoints');
  return { runs,verifications };
}
function canonicalOwner(h, source) {
  // One podcast may be syndicated under several catalogue identifiers.
  if(source==='apple') {
    const key=clean(h.channel);
    return key ? 'podcast:'+key : h.owner;
  }
  return h.owner;
}
const excludedFormat = /audio\s*(?:books?|libros?)|download|unabridged|summar(?:y|ies)|resumen|book bites?|listen to|free books?|full book|free trial|ebooks?|9natree|resumos|boksammanfattningar|résumés de livres|buchzusammenfassungen|livros|libros en|audiolibro/i;

function qualify(h, book, provider, verifications) {
  const target = h.targets.includes(book.asin);
  if (provider==='hn' || provider==='hn-title') {
    const id=h.source.match(/^https:\/\/news\.ycombinator\.com\/item\?id=(\d+)$/)?.[1];
    const v=verifications[id];
    if(!target) return 'noExactAsin';
    return id && v?.status==='ok' && v.targets.includes(book.asin) ? 'direct' : 'unconfirmed';
  }
  if(target) return 'direct';
  if(!h.headingHit || !h.titleHit || !h.authorHit) return 'weakMatch';
  if(excludedFormat.test(h.channel+' '+h.heading)) return 'excludedFormat';
  const title=clean(book.title.split(/[:(]/)[0]);
  if(title.length < 6 || ['puppy training','spanish novels','between'].includes(title)) return 'ambiguous';
  const vol=clean(h.heading+' '+h.source).match(/\bvol(?:ume)? (\d+)\b/);
  if(vol && !clean(book.title).includes('volume '+vol[1])) return 'ambiguous';
  return 'mention';
}
function safeText(raw,size) {
  return raw.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\S+@\S+|(?:secret|password|token|api[_-]?key|authorization)\s*[:=]\s*\S+|bearer\s+\S+/gi,'…').trim().slice(0,size);
}
const since = (now,day) => (Date.parse(now)-Date.parse(day))/86400000;
export function evaluate({listings,runs,verifications={},review=[],asOf,previous=null}) {
  requireCheck(listings.length && new Set(listings.map(b=>b.asin)).size===listings.length,'duplicate_or_missing_asin');
  const books = new Map(listings.map(b=>[b.asin,b]));
  const day=Market.day(asOf || runs.map(r=>r.checked.slice(0,10)).sort().at(-1),new Date().toISOString().slice(0,10));
  const seen = new Map(), rejected={}, sources=[];
  for (const provider of providers) {
    const queries=runs.filter(r=>r.provider===provider);
    const successful=queries.filter(r=>r.status==='ok');
    const checked=distinct(successful.map(r=>r.asin).filter(Boolean));
    const issues=queries.filter(r=>r.status!=='ok' || r.issues?.length).map(r=>({
      query:r.query,error:r.error || 'partial',issues:r.issues || []
    }));
    sources.push({provider,attempts:queries.length,ok:successful.length,asins:checked.length,
      returned:successful.reduce((n,r)=>n+r.returned,0),issues});
    for(const row of successful) {
      const checked=Market.day(row.checked.slice(0,10),day);
      if(row.asin) requireCheck(books.has(row.asin),'wrong_cohort');
      for(const h of row.hits) {
        requireCheck(!row.asin || !h.asin || row.asin===h.asin,'asin_mismatch');
        const book=books.get(h.asin || row.asin);
        requireCheck(book && h.owner && h.channel,'invalid_hit');
        const kind=qualify(h,book,provider,verifications);
        if(!['direct','mention'].includes(kind)) { rejected[kind]=(rejected[kind]||0)+1;continue; }
        const source=Paths.canonical(h.source);
        const u=new URL(source);
        if (provider==='sites') requireCheck(u.hostname===row.query && h.owner==='web:'+u.hostname,'invalid_site');
        if (provider==='apple') requireCheck(u.hostname==='podcasts.apple.com' &&
          u.pathname==='/us/podcast/id'+h.owner.replace(/^apple:/,''),'invalid_show');
        if (provider==='youtube') requireCheck(u.hostname==='www.youtube.com','invalid_video');
        const key=book.asin+' '+source;
        const before=seen.get(key);
        if(before && (before.kind==='direct' || kind==='mention')) continue;
        const published=h.published ? Market.day(h.published,checked):null;
        seen.set(key,{asin:book.asin,niche:book.niche,owner:canonicalOwner(h,provider),provider,
          original:h.owner,channel:safeText(h.channel,160),source,kind,checked,published,
          heading:safeText(h.heading,210)});
      }
    }
  }
  const ids=distinct(runs.filter(r=>['hn','hn-title'].includes(r.provider) && r.status==='ok')
    .flatMap(r=>r.hits.filter(h=>h.targets.includes(r.asin)).map(h=>new URL(h.source).searchParams.get('id'))));
  const pending=ids.filter(id=>verifications[id]?.status!=='ok');
  sources.push({provider:'verification',attempts:ids.length,ok:ids.length-pending.length,asins:0,
    returned:ids.filter(id=>verifications[id]?.targets?.length).length,
    issues:pending.map(id=>({query:'HN '+id,error:verifications[id]?.error || 'unverified',issues:[]}))});
  const evidence=[...seen.values()].sort((a,b)=>a.source.localeCompare(b.source)||a.asin.localeCompare(b.asin));
  const audits=new Map(review.map(a=>[a.id,a]));
  requireCheck(audits.size===review.length,'duplicate_review');
  const channels=[];
  for(const [id,items] of by(evidence,e=>e.owner)) {
    const asins=distinct(items.map(e=>e.asin));
    const direct=items.filter(e=>e.kind==='direct');
    const pages=distinct(items.map(e=>e.source)).length;
    const dated=items.map(e=>e.published).filter(Boolean).sort();
    const recent=distinct(items.filter(e=>e.published && since(day,e.published)<=365).map(e=>e.asin));
    const repeat=asins.length>=2 && pages>=2;
    const reviewRow=audits.get(id) || null;
    if(reviewRow) {
      requireCheck(['research','owned','community','hold','pitch'].includes(reviewRow.access),'invalid_access');
      requireCheck(reviewRow.url && reviewRow.note && reviewRow.checked,'incomplete_audit');
      Paths.canonical(reviewRow.url);
      Market.day(reviewRow.checked,day);
      if(reviewRow.access==='pitch') requireCheck(reviewRow.noFee===true && reviewRow.accepting===true,'unconfirmed_free_pitch');
    }
    const fresh=reviewRow && since(day,reviewRow.checked)<=30 &&
      (!reviewRow.owner || items.every(e=>e.original===reviewRow.owner)) &&
      (!reviewRow.niche || items.some(e=>e.niche===reviewRow.niche));
    const access=fresh ? reviewRow.access : 'unknown';
    channels.push({id,channel:items[0].channel,asins,pages,repeat,
      lastPublication:dated.at(-1)||null,recentBooks:recent.length,originals:distinct(items.map(e=>e.original)),
      directBooks:distinct(direct.map(e=>e.asin)).length,niches:distinct(items.map(e=>e.niche)),
      access,review:reviewRow,qualified:!!(repeat && recent.length && fresh && ['research','pitch'].includes(access))});
  }
  channels.sort((a,b)=>Number(b.qualified)-Number(a.qualified)||b.recentBooks-a.recentBooks||
    b.asins.length-a.asins.length||a.id.localeCompare(b.id));
  const lookup=new Map(channels.map(c=>[c.id,c]));
  const coverage=listings.map(b=>{
    const hits=evidence.filter(e=>e.asin===b.asin);
    return {asin:b.asin,title:b.title,niche:b.niche,
      checks:distinct(runs.filter(r=>r.asin===b.asin && r.status==='ok').map(r=>r.provider)),
      direct:hits.filter(e=>e.kind==='direct').length,mentions:hits.filter(e=>e.kind==='mention').length,
      channels:distinct(hits.map(e=>e.owner))};
  });
  const segments=[...by(coverage,b=>b.niche)].map(([niche,group])=>{
    const hits=evidence.filter(e=>e.niche===niche);
    const direct=hits.filter(e=>e.kind==='direct');
    const owners=by(hits,e=>e.owner);
    const intersections=[...owners].filter(([,items])=>
      new Set(items.map(i=>i.asin)).size>=2 && new Set(items.map(i=>i.source)).size>=2);
    return {niche,total:group.length,found:group.filter(b=>b.channels.length).length,
      withDirect:group.filter(b=>b.direct).length,directPages:distinct(direct.map(e=>e.source)).length,
      channels:owners.size,repeat:intersections.length,
      shortlist:intersections.filter(([id,items])=>lookup.get(id).qualified &&
        (!lookup.get(id).review.niche || lookup.get(id).review.niche===niche) &&
        items.some(e=>e.published && since(day,e.published)<=365)).map(([id])=>id)};
  });
  const approved=new Set(segments.flatMap(s=>s.shortlist));
  for(const channel of channels) channel.qualified=approved.has(channel.id);
  const direct=evidence.filter(e=>e.kind==='direct');
  const totals={books:listings.length,complete:coverage.filter(b=>b.checks.length===3).length,
    withEvidence:coverage.filter(b=>b.channels.length).length,withDirect:coverage.filter(b=>b.direct).length,
    links:direct.length,linkPages:new Set(direct.map(e=>e.source)).size,
    linkHosts:new Set(direct.map(e=>new URL(e.source).hostname)).size,
    channels:channels.length,repeat:channels.filter(c=>c.repeat).length,
    recentRepeat:channels.filter(c=>c.repeat && c.recentBooks).length,
    qualified:approved.size,free:channels.filter(c=>c.qualified && c.access==='pitch').length};
  const diff=previous ? compare(previous,evidence) : null;
  return {day,totals,sources,segments,channels,coverage,evidence,rejected,diff};
}
export function compare(before,after) {
  const keys = list => new Set(list.filter(e=>e.kind==='direct').map(e=>e.asin+' '+e.source));
  const old=keys(before),now=keys(after);
  return {firstObserved:[...now].filter(k=>!old.has(k)),notObservedAgain:[...old].filter(k=>!now.has(k))};
}

// Shortlist is scoped to a specific niche. A mention never implies that the edition was identified.
export function handoff(report,listings) {
  const {day,segments,channels,evidence}=report;
  const owners=new Map(channels.map(c=>[c.id,c]));
  const isLead = e=>segments.some(s=>s.niche===e.niche && s.shortlist.includes(e.owner));
  const paths=evidence.map(e=>{
    const direct=e.kind==='direct';
    return {
      asin:e.asin,source:e.source,channel:e.channel,checked:e.checked,published:e.published,
      target:direct ? 'https://www.amazon.com/dp/'+e.asin : null,
      proof:!direct ? 'mention' : ['youtube','apple'].includes(e.provider) ? 'description' : 'html',
      method:owners.get(e.owner)?.access==='owned' ? 'series' : 'other',
      note:direct ? 'Đã thấy URL trỏ đúng ASIN Mỹ. Chưa biết lượt nhấp hay đơn hàng.'
        : 'Máy ghép tựa với tên tác giả. Cần đọc lại ngữ cảnh và xác minh ấn bản.'
    };
  });
  const traces=[];
  for (const c of channels.filter(c=>c.qualified)) {
    for (const asin of c.asins.filter(asin=>evidence.some(e=>e.asin===asin && e.owner===c.id && isLead(e)))) {
      traces.push({asin,channel:c.channel,url:c.review.url,note:c.review.note,checked:c.review.checked,
        type:c.access==='pitch'?'invitation':'lead'});
    }
  }
  const market=Market.merge([{listings,paths,traces}],day);
  // Narrow export for review before sharing. Exclude unreviewed text and video metadata.
  const selected={paths:paths.filter((_,i)=>evidence[i].provider!=='youtube' &&
    (evidence[i].kind==='direct' || isLead(evidence[i]))),traces};
  const analyzed=Market.analyze(market,day);
  const ideas={books:segments.map(s=>Market.trialBook(analyzed,s.niche))};
  if (ideas.books.length<=30) Kindle.compare(ideas);
  return {market,selected,ideas:ideas.books.length<=30 ? ideas : null};
}

const cell=s=>String(s).replace(/[\r\n]/g,' ').replace(/[\\|*_~`<>\[\]]/g,'\\$&');
const cite=(label,url)=>'['+cell(label)+']('+Paths.canonical(url).replace(/\(/g,'%28').replace(/\)/g,'%29')+')';
export function markdown(a) {
  const t=a.totals;
  const lines=['# Kiểm tra đường đến sách Kindle Mỹ · '+a.day, '',
    'Đã hoàn tất ba truy vấn cho **'+t.complete+'/'+t.books+' ASIN**. Có '+t.withEvidence+
    ' ASIN có dấu vết, trong đó '+t.withDirect+' có URL trực tiếp. Còn '+(t.books-t.withEvidence)+
    ' ASIN chưa tìm thấy trong phạm vi quét. Xem các lỗi nguồn trước khi đánh giá.', '',
    '**'+t.links+' cặp trang và ASIN** trên '+t.linkPages+' trang thuộc '+t.linkHosts+' tên miền. '+
    'Một trang có thể dẫn đến nhiều sách. Số lần nhắc chỉ là kết quả ghép tựa và tác giả. Chưa xác minh ấn bản, lượt nhấp hay đơn hàng từ những lần nhắc này.', '',
    'Trong '+t.channels+' định danh kênh, '+t.repeat+' có ít nhất hai ASIN trên ít nhất hai trang, '+t.recentRepeat+
    ' có thêm bài khớp trong 365 ngày qua. Sau khi duyệt theo ngách còn **'+t.qualified+' đầu mối nghiên cứu**, trong đó **'+t.free+
    ' nơi có bằng chứng nhận đề xuất miễn phí**. Chưa đo nhu cầu mua. Tạm dừng viết sách.', '',
    '## Phạm vi', '', '| Nguồn | Thành công / lần chạy | Dòng trả về hoặc trang đọc | Lỗi hoặc thiếu một phần |',
    '|---|---:|---:|---:|',...a.sources.map(s=>'| '+s.provider+' | '+s.ok+' / '+s.attempts+' | '+s.returned+' | '+s.issues.length+' |'),
    '', ...a.sources.flatMap(s=>s.issues.map(i=>'- '+cell(s.provider+' · '+i.query+' · '+[i.error,...distinct(i.issues)].join(', ')))),
    '', '## Theo ngách', '', '| Ngách | Mẫu | Có dấu vết | Có link đúng | Kênh lặp | Đầu mối |',
    '|---|---:|---:|---:|---:|---:|',
    ...a.segments.map(s=>'| '+[cell(s.niche),s.total,s.found,s.withDirect,s.repeat,s.shortlist.length].join(' | ')+' |'),
    '', '## Kênh lặp có bài gần đây', '',
    'Ngày ghi ở đây là ngày đăng mới nhất trong các bài khớp. Xem một số bài đại diện theo ASIN trong cột cuối.', '',
    '| Kênh | ASIN | Mới nhất | Quyết định và lý do | Ví dụ |','|---|---:|---|---|---|'];
  for(const c of a.channels.filter(c=>c.repeat && c.recentBooks)) {
    const samples=by(a.evidence.filter(e=>e.owner===c.id).sort((x,y)=>(y.published||'').localeCompare(x.published||'')),e=>e.asin);
    const links=[...samples.values()].slice(0,2).map(([e])=>cite(e.asin,e.source)).join(' · ');
    const label=c.qualified ? (c.access==='pitch'?'Nhận đề xuất miễn phí':'Nghiên cứu') :
      c.access==='unknown'?'Cần duyệt':'Tạm gác';
    lines.push('| '+[c.review?cite(c.channel,c.review.url):cell(c.channel),c.asins.length,c.lastPublication,
      '**'+label+'** '+cell(c.review?.note || ''),links].join(' | ')+' |');
  }
  lines.push('', '## Đối chiếu từng ASIN', '',
    'Ba truy vấn gồm Apple Podcasts, Hacker News theo ASIN và Hacker News theo tựa. Số link và lần nhắc tính theo URL nguồn đã gộp trùng. Cột cuối chỉ liệt kê trang trỏ đúng ASIN.', '',
    '| ASIN | Sách | Ngách | Truy vấn | Lần nhắc | Link đúng | Trang nguồn |','|---|---|---|---:|---:|---:|---|');
  for (const book of a.coverage) {
    const links=a.evidence.filter(e=>e.asin===book.asin && e.kind==='direct');
    const source=links.map((e,i)=>cite((i+1)+' · '+e.channel,e.source)).join(' · ');
    lines.push('| '+[cite(book.asin,'https://www.amazon.com/dp/'+book.asin),cell(book.title),cell(book.niche),
      book.checks.length+'/3',book.mentions,book.direct,source].join(' | ')+' |');
  }
  if(a.diff) lines.push('', '## So với lần trước', '',
    'Quan sát lần đầu '+a.diff.firstObserved.length+' cặp trang và ASIN. Chưa thấy lại '+a.diff.notObservedAgain.length+
      ' cặp. Cần kiểm tra lại nguồn để biết liên kết có bị gỡ hay không.');
  return lines.join('\n')+'\n';
}

function collect(args,file) {
  const py=process.platform==='win32'?'python':'python3';
  const common=['--run',args.run,'--input',file];
  const jobs=['apple','hn','hn-title'].map(provider=>[py,'scripts/kindle_collect.py',...common,'--source',provider]);
  jobs.push([py,'scripts/kindle_verify.py','--run',args.run],[py,'scripts/kindle_sites.py',...common]);
  if(args.youtube) jobs.push([process.execPath,'scripts/kindle-youtube.mjs',args.run,file]);
  for(const [program,...argv] of jobs) {
    const child=spawnSync(program,argv,{stdio:['ignore',2,2],windowsHide:true});
    if(child.error) throw child.error;
    if(child.status!==0) process.exitCode=1;
  }
}
function main() {
  const pathArg={type:'string'};
  const flag={type:'boolean'};
  const {values:args}=parseArgs({options:{run:pathArg,input:pathArg,review:pathArg,previous:pathArg,
    save:flag,collect:flag,youtube:flag}});
  requireCheck(args.run,'provide_--run');
  const file=args.input || 'docs/kindle/pilot100.json';
  requireCheck(!args.youtube || args.collect,'youtube_requires_--collect');
  const {listings}=read(file);
  Market.merge([{listings}]);
  requireCheck(listings.length<=500 && listings.every(b=>b.niche && b.title) &&
    new Set(listings.map(b=>b.asin)).size===listings.length,'invalid_input');
  if(args.collect) collect(args,file);
  const cohort=readFileSync(join(args.run,'cohort.sha256'),'ascii').trim();
  requireCheck(createHash('sha256').update(readFileSync(file)).digest('hex')===cohort,'wrong_cohort');
  const previous=args.previous ? read(join(args.previous,'onelab-field.json')) : null;
  if(previous) requireCheck(previous.cohort===cohort && Array.isArray(previous.evidence),'incomparable_runs');
  const audit=args.review || (resolve(file)===resolve('docs/kindle/pilot100.json') ? 'docs/kindle/field-review.json' : null);
  const report=evaluate({listings,...checkpoints(args.run),review:audit ? read(audit) : [],previous:previous?.evidence});
  if(previous) requireCheck(previous.day<=report.day,'previous_run_is_newer');
  if(args.save || args.collect) {
    const {market,selected,ideas}=handoff(report,listings);
    const put=(name,data)=>writeFileSync(join(args.run,name),typeof data==='string'?data:JSON.stringify(data,null,2)+'\n',{mode:0o600});
    put('onelab-field.json',{cohort,...report});
    put('onelab-market.json',market);
    put('onelab-evidence.json',selected);
    if(ideas) put('onelab-ideas.json',ideas);
    put('onelab-report.md',markdown(report));
  }
  const {day,totals,sources,segments,diff}=report;
  console.log(JSON.stringify({day,totals,sources,segments,diff},null,2));
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) main();

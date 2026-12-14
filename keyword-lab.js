(function(root){
'use strict';
const providers={
 keywordtool:'Keyword Tool · gợi ý',
 keywordtool_csv:'KeywordTool.io · tệp nhập',
 keywordio_csv:'Keyword.io · danh sách đã xuất',
 dataforseo_ideas:'DataForSEO · gợi ý',
 dataforseo:'DataForSEO · search volume',
 gsc:'Google Search Console · API',
 youtube:'YouTube Data API',
 planner_csv:'Keyword Planner · tệp nhập',
 gsc_csv:'Search Console · tệp nhập'
};
const platforms={google:'Google',youtube:'YouTube',amazon:'Amazon',ebay:'eBay',tiktok:'TikTok',bing:'Bing',wikipedia:'Wikipedia'};
const variants={suggestions:'Gợi ý',questions:'Câu hỏi',prepositions:'Cụm có ngữ cảnh',related:'Liên quan',shop:'TikTok Shop'};
const keywordtoolKinds={
 google:['suggestions','related','questions','prepositions'],
 youtube:['suggestions','questions','prepositions'],
 amazon:['suggestions','prepositions'],ebay:['suggestions','prepositions'],tiktok:['suggestions','shop']
};
const isDemand=p=>p.startsWith('dataforseo')||p==='planner_csv'||p.startsWith('keywordtool')||p==='keywordio_csv';
const lex={buy:'Có dấu hiệu mua',compare:'So sánh',solve:'Học / giải quyết vấn đề',unknown:'Chưa rõ'};
const short=(s,n=250)=>typeof s==='string'?s.replace(/\s+/g,' ').trim().slice(0,n):'';
const fail=s=>{throw Error(s)};
const metric=(v,min=0,max=1e12)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
const secret=/(?:\b[\w.+-]+@[\w.-]+\.[a-z]{2,}|github_pat_|ghp_|shpat_|sk-(?:proj-)?[a-z0-9_-]{16}|Bearer\s+\S+)/i;
function intent(q){
 const s=q.toLowerCase();
 if(/\b(?:vs\.?|versus|compare|comparison|alternatives?|reviews?|best|top[- ]rated|worth it|better than)\b/.test(s))return 'compare';
 if(/\b(?:buy|shop|price|cheap|discount|coupon|where to buy|for sale|free shipping|near me)\b/.test(s))return 'buy';
 if(/\b(?:how to|what is|can you|why|beginner|tutorial|repair|remove|fix|clean|guide|easy way)\b/.test(s))return 'solve';
 return 'unknown';
}
const buckets={question:'Câu hỏi',compare:'So sánh',context:'Đối tượng / bối cảnh',details:'Tính năng / điều kiện',long:'Từ khóa dài',seed:'Từ khóa gốc'};
function cluster(q){
 const s=q.toLowerCase();
 if(/^(?:how|what|who|why|which|when|where|can|do|does|is|are)\b/.test(s))return 'question';
 if(intent(s)==='compare')return 'compare';
 if(/\b(?:for|with|without|near|under|at home|travel|beginners?|gift for)\b/.test(s))return 'context';
 if(/\b(?:refill|set of|size|portable|cost|price|shipping|instructions|starter|small|large|reusable)\b/.test(s))return 'details';
 return s.split(/\s+/).length>=4?'long':'seed';
}
function monthlyShift(points){
 if(!Array.isArray(points)||points.length<6)return null;
 const p=points.slice(-6);
 for(let i=0;i<p.length;i++){
  if(p[i].volume===null||!/^\d{4}-(0[1-9]|1[0-2])$/.test(p[i].month))return null;
  if(i){
   const ordinal=((s)=>Number(s.slice(0,4))*12+Number(s.slice(5,7)));
   if(ordinal(p[i].month)!==ordinal(p[i-1].month)+1)return null;
  }
 }
 const before=p.slice(0,3).reduce((a,x)=>a+x.volume,0)/3;
 const after=p.slice(3).reduce((a,x)=>a+x.volume,0)/3;
 return before>=10?{ratio:after/before-1,span:p[0].month+' → '+p[5].month}:null;
}
const time=()=>new Date().toISOString();
let reportSequence=0;
const newReportId=()=>root.crypto?.randomUUID?.()??('report-'+Date.now()+'-'+(++reportSequence));
const reportDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s?s:null;
function volumeRange(input){
 const match=typeof input==='string'&&/^\s*([\d,.]+)\s*([KM]?)\s*[-–—]\s*([\d,.]+)\s*([KM]?)\s*$/i.exec(input);
 if(!match)return null;
 const bound=(x,u)=>{const n=enNumber(x);return n===null?NaN:n*({K:1000,M:1000000}[u.toUpperCase()]??1)};
 const [lower,upper]=[bound(match[1],match[2]),bound(match[3],match[4])];
 return Number.isSafeInteger(lower)&&Number.isSafeInteger(upper)&&lower>=0&&upper>lower&&upper<=1e12?{lower,upper}:null;
}
const normalizeTerm=s=>{
 const word=short(s,150);
 return word&&!secret.test(word)?word:'';
};
function normalize(raw,requested){
 if(!raw||raw.provider!==requested||!Object.hasOwn(providers,requested)||!Array.isArray(raw.rows)||raw.rows.length>1000)fail('Phản hồi nguồn không hợp lệ.');
 const rows=[];
 for(const item of raw.rows){
  if(!item||typeof item!=='object')continue;
  if(requested==='youtube'){
   const id=short(item.videoId,16);
   if(!/^[A-Za-z0-9_-]{11}$/.test(id))continue;
   rows.push({videoId:id,title:short(item.title,180)||'Video YouTube',channel:short(item.channel,100),publishedAt:short(item.publishedAt,28)});continue;
  }
  const k=normalizeTerm(item.keyword??item.query);
  if(!k)continue;
  const result={keyword:k,provider:requested,intent:intent(k),cluster:cluster(k)};
  if(isDemand(requested)){
   result.volume=metric(item.volume);result.volumeRange=result.volume===null?volumeRange(item.volumeRange):null;result.cpc=metric(item.cpc);result.competitionIndex=metric(item.competitionIndex,0,100);
   result.competition=short(item.competition,25);
   result.currency=requested.startsWith('dataforseo')?'USD':short(item.currency??raw.currency,3).toUpperCase();
   result.monthly=Array.isArray(item.monthly)?item.monthly.filter(x=>x&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x.month)).slice(-24).map(x=>({month:x.month,volume:metric(x.volume)})):[];
  }else{
   result.clicks=metric(item.clicks);result.impressions=metric(item.impressions);
   result.ctr=metric(item.ctr,0,1);result.position=metric(item.position,0,100000);
  }
  rows.push(result);
 }
 const runAt=typeof raw.runAt==='string'&&Number.isFinite(Date.parse(raw.runAt))?new Date(raw.runAt).toISOString():null;
 const assumedMarket=requested.endsWith('_csv')?(raw.market==='US'?'US':'unknown'):(requested==='youtube'?'US-viewable':'US');
 return {reportId:newReportId(),provider:requested,keyword:normalizeTerm(raw.keyword)||'',runAt,rows,market:assumedMarket,platform:Object.hasOwn(platforms,raw.platform)?raw.platform:(requested.startsWith('dataforseo')||['planner_csv','gsc','gsc_csv'].includes(requested))?'google':null,suggestionKind:Object.hasOwn(variants,raw.suggestionKind)?raw.suggestionKind:null,startDate:reportDate(raw.startDate),endDate:reportDate(raw.endDate),costUsd:metric(raw.costUsd),limits:Array.isArray(raw.limits)?raw.limits.slice(0,15).map(x=>short(x,350)).filter(Boolean):[]};
}
function csvText(bytes){
 if(bytes.byteLength>1200000)fail('Tệp vượt giới hạn 1,2 MB.');
 const v=new Uint8Array(bytes);
 const enc=v[0]===255&&v[1]===254?'utf-16le':v[0]===254&&v[1]===255?'utf-16be':'utf-8';
 try{return new TextDecoder(enc,{fatal:true}).decode(v);}
 catch{fail('Tệp không phải UTF-8 hoặc UTF-16 có BOM. Hãy xuất lại ở công cụ gốc.');}
}
function tsvToCsv(s){
 let quoted=false,out='';
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(c==='"'){if(quoted&&s[i+1]==='"'){out+='""';i++;continue;}quoted=!quoted;}
  if(!quoted&&c==='\t')out+=',';
  else if(!quoted&&c===',')out+='\u0001';
  else out+=c;
 }
 return out;
}
const head=s=>short(s,100).toLowerCase().replace(/^\uFEFF/,'');
function enNumber(v,percentage=false){
 const s=String(v??'').trim();
 if(!s||s==='—'||s==='-'||/^<|^>/.test(s))return null;
 if(percentage&&!/^(?:\d+(?:\.\d+)?|\.\d+)%?$/.test(s))return null;
 const stripped=percentage?s.replace(/%$/,''):s;
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(stripped))return null;
 return metric(Number(stripped.replace(/,/g,''))/(percentage&&s.endsWith('%')?100:1));
}
const plannerVn=['lượt tìm kiếm trung bình hằng tháng','lượt tìm kiếm trung bình hàng tháng','số lượt tìm kiếm trung bình hằng tháng','số lượt tìm kiếm trung bình hàng tháng','số lượt tìm kiếm trung bình mỗi tháng','lượt tìm kiếm trung bình mỗi tháng'];
function plannerViVolume(v){
 const s=String(v??'').trim().replace(/[\u00a0\u202f]/g,' ');
 const one=x=>/^\d+$/.test(x)?x:/^\d{1,3}(?:[. ]\d{3})+$/.test(x)?x.replace(/[. ]/g,''):null;
 const integer=one(s);if(integer!==null)return integer;
 const r=/^(\d[\d. ]*?)\s*([KM]?)\s*[-–—]\s*(\d[\d. ]*?)\s*([KM]?)$/i.exec(s);
 if(!r)return '';
 const lo=one(r[1]),hi=one(r[3]);return lo!==null&&hi!==null?lo+r[2]+'–'+hi+r[4]:'';
}
function imported(text,provider,us=false,platform='',period={}){
 const startDate=reportDate(period.startDate),endDate=reportDate(period.endDate);
 if((period.startDate||period.endDate)&&(!startDate||!endDate||startDate>endDate))fail('Chọn đủ ngày đầu và cuối hợp lệ của báo cáo.');
 if(typeof text!=='string'||text.length>1200000||!['planner_csv','keywordtool_csv','keywordio_csv','gsc_csv'].includes(provider))fail('Tệp nhập không hợp lệ.');
 const parse=typeof module!=='undefined'?require('./core.js').parseCSV:root.Lab.parseCSV;
 const aliases=provider==='planner_csv'?
  [['keyword','keywords','từ khóa','từ khoá'],['avg. monthly searches','avg monthly searches','average monthly searches','avg. monthly search volume',...plannerVn]]:provider==='keywordtool_csv'?
  [['keyword','keywords'],['search volume','volume','monthly search volume']]:
  [['top queries','query','queries'],['clicks'],['impressions']];
 const rowText=text.split(/\r?\n/);
 if(provider==='keywordio_csv'){
  let labels;
  const at=rowText.slice(0,40).findIndex(line=>/(^|[,\t])["]?(keyword|keywords|suggestion|keyword suggestion)["]?(?=[,\t]|$)/i.test(line.trim()));
  if(at<0){
   if(rowText.slice(0,10).some(l=>l.includes('\t'))||rowText.every(x=>!x.trim()))fail('Dùng CSV có cột Keyword hoặc TXT mỗi dòng một keyword.');
   labels=rowText;
  }else{
   const tsv=rowText[at].includes('\t'),content=rowText.slice(at).join('\n');
   if(content.includes('\u0001'))fail('Tệp chứa ký tự điều khiển không hỗ trợ.');
   const rows=parse(tsv?tsvToCsv(content):content);
   const cols=rows.shift()??[];
   const col=cols.findIndex(h=>['keyword','keywords','suggestion','keyword suggestion'].includes(head(h)));
   if(col<0)fail('Không tìm thấy cột Keyword.');
   labels=rows.filter(r=>r.length===cols.length).map(r=>r[col].replace(/\u0001/g,','));
  }
  const seen=new Set(),rows=[];
  for(const value of labels){
   const k=normalizeTerm(value);
   if(!k||seen.has(k.toLowerCase()))continue;
   seen.add(k.toLowerCase());rows.push({keyword:k,volume:null,cpc:null});
   if(rows.length>=300)break;
  }
  if(!rows.length)fail('Danh sách không có keyword hợp lệ.');
  return normalize({provider,runAt:time(),rows,platform,startDate,endDate,market:us?'US':'unknown',limits:[
   'Keyword.io: chỉ đọc gợi ý trong tệp xuất, không tự gọi hay quét website; không có volume hoặc CPC trong lần nhập này.',
   us?'Mỹ theo bộ lọc bạn xác nhận.':'Địa lý chưa xác nhận.',
   'Tối đa 300 từ khóa duy nhất. Đối chiếu từng từ bằng Keyword Planner hoặc nguồn đo khác.'
  ]},provider);
 }
 const headLine=rowText.slice(0,40).findIndex(line=>{
  if(!line.includes(',')&&!line.includes('\t'))return false;
  const cols=line.split(/[\t,]/).map(x=>head(x.replace(/^"|"$/g,'')));
  return aliases.every(group=>group.some(x=>cols.includes(x)));
 });
 if(headLine<0)fail('Không nhận ra cột. Xuất báo cáo tiếng Anh với các cột gốc của công cụ.');
 const clean=rowText.slice(headLine).join('\n');
 if(clean.includes('\u0001'))fail('Tệp chứa ký tự điều khiển không hỗ trợ.');
 const isTsv=rowText[headLine].includes('\t');
 const rows=parse(isTsv?tsvToCsv(clean):clean);
 if(isTsv)for(const r of rows)for(let i=0;i<r.length;i++)r[i]=r[i].replace(/\u0001/g,',');
 const header=rows.shift()?.map(head)??[];
 const find=names=>header.findIndex(x=>names.includes(x));
 const values=(r,names)=>r[find(names)];
 const seen=new Set();
 const mapped=[];
 let skipped=0,duplicate=0;
 for(const row of rows){
  const label=normalizeTerm(values(row,aliases[0]));
  if(row.length!==header.length||!label){skipped++;continue;}
  const unique=label.toLowerCase();
  if(seen.has(unique)){duplicate++;continue;}
  seen.add(unique);
  if(provider==='planner_csv'){
   const index=enNumber(values(row,['competition (indexed value)','competition indexed value']));
   const rawVolume=values(row,aliases[1]);
   const cleanVolume=plannerVn.includes(header[find(aliases[1])])?plannerViVolume(rawVolume):rawVolume;
   mapped.push({keyword:label,volume:enNumber(cleanVolume),volumeRange:cleanVolume,competitionIndex:index,competition:values(row,['competition']),currency:values(row,['currency'])??''});
  }else if(provider==='keywordtool_csv'){
   const cpc=enNumber(values(row,['cpc','cost per click']));
   mapped.push({keyword:label,volume:enNumber(values(row,aliases[1])),volumeRange:values(row,aliases[1]),cpc,competition:values(row,['competition']),currency:values(row,['currency'])??''});
  }else{
   mapped.push({query:label,clicks:enNumber(values(row,aliases[1])),impressions:enNumber(values(row,aliases[2])),ctr:enNumber(values(row,['ctr']),true),position:enNumber(values(row,['position']))});
  }
 }
 const limits=[us?'Mỹ: theo bộ lọc bạn xác nhận.':'Địa lý chưa xác minh. Không dùng như số liệu chắc chắn của Mỹ.',
  startDate?'Kỳ đo theo ngày bạn xác nhận.':'Chưa rõ kỳ đo. Ngày nhập không phải ngày cập nhật số liệu.',
  provider==='planner_csv'?'Không suy CPC từ giá thầu đầu trang. Giữ khoảng volume riêng; không dùng trung điểm thay giá trị chính xác.':provider==='keywordtool_csv'?'Volume từ nền tảng bạn chọn, không chuẩn hóa để so nền tảng khác. Không đoán tiền tệ nếu báo cáo không ghi.':'Impression và click chỉ của website trong tệp. Không thay thế volume thị trường.'];
 if(skipped||duplicate)limits.push('Đã bỏ '+skipped+' dòng lỗi/nhạy cảm và '+duplicate+' từ khóa trùng; không cộng trùng các dòng.');
 if(mapped.length>300)limits.push('Chỉ giữ 300 dòng đầu. Lọc lại trong nguồn nếu cần thêm.');
 if(!mapped.length)fail('Tệp không có dòng keyword hợp lệ.');
 return normalize({provider,runAt:time(),rows:mapped.slice(0,300),market:us?'US':'unknown',platform,startDate,endDate,limits},provider);
}
function exportRows(entries,now=time()){
 const seen=new Map(),rows=[];
 for(const {report,row} of entries.slice(0,120)){
  if(report.provider==='youtube')continue;
  const identity=report.reportId??report;
  const k=row.keyword.toLowerCase();
  const terms=seen.get(identity)??new Set();
  if(terms.has(k))continue;
  terms.add(k);seen.set(identity,terms);
  const note=(report.market==='US'?'US':'Chưa xác nhận US')+'; '+(report.startDate&&report.endDate?report.startDate+'–'+report.endDate+'; ':'')+
   (report.platform?platforms[report.platform]+'; ':'')+(report.provider==='keywordio_csv'?'gợi ý, không có volume hoặc CPC':isDemand(report.provider)?'volume ước tính hoặc chưa có, không phải doanh số':'click/impression chỉ của website')+
   '; ngày đọc '+(report.runAt?.slice(0,10)??'chưa rõ')+(row.currency&&row.cpc!==null?'; CPC '+row.currency:'')+'.';
  const output={keyword:row.keyword,provider:row.provider,intent:row.intent,note:buckets[row.cluster]+'; '+note,
   market:report.market??'unknown',platform:report.platform??null,startDate:report.startDate??null,endDate:report.endDate??null,runAt:report.runAt??null};
  if(report.reportId)output.reportId=report.reportId;
  if(row.volumeRange)output.volumeRange={...row.volumeRange};
  for(const f of ['volume','clicks','impressions','cpc'])if(row[f]!==null&&row[f]!==undefined)output[f]=row[f];
  rows.push(output);
 }
 return {schema:'onelab-keywords/v1',runAt:now,rows};
}
function browser(){
 const $=id=>document.getElementById(id);
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const label=providers;
 const notices={provider_not_configured:'Nguồn chưa kết nối.',paid_confirmation_required:'Xác nhận dùng credit cho lần tra cứu này.',invalid_query:'Kiểm tra từ khóa và định dạng.',rate_limited:'Đã chạm giới hạn lượt tra cứu. Không thử lại tự động.',provider_quota:'Nguồn đã chạm quota hoặc credit.',provider_auth_failed:'Nguồn từ chối quyền. Kiểm tra cấu hình phía máy chủ.',provider_unavailable:'Nguồn không phản hồi. Không tự gọi lại.',provider_timeout:'Nguồn quá thời gian. Không tự gọi lại: nhà cung cấp vẫn có thể ghi nhận credit.',provider_invalid_response:'Phản hồi nguồn không khớp định dạng.',sign_in_required:'Cần đăng nhập để gọi nguồn.',origin_rejected:'Không chấp nhận yêu cầu từ ngoài ứng dụng.'};
 const n=new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
 const num=x=>x===null||x===undefined?'—':n.format(x);
 const shownVolume=r=>r.volume!==null?num(r.volume):r.volumeRange?num(r.volumeRange.lower)+'–'+num(r.volumeRange.upper)+' (khoảng)':'—';
 const pct=x=>x===null||x===undefined?'—':n.format(x*100)+'%';
 const sync={flags:{},reports:[],chosen:new Map(),loading:false,seq:0};
 const provider=()=> $('kw-provider').value;
 const paid=()=>provider().startsWith('dataforseo')||provider()==='keywordtool';
 const message=s=>{$('kw-notice').textContent=s||'';};
 function updateKinds(){
  const menu=$('kw-kind'),value=menu.value;
  const allowed=keywordtoolKinds[$('kw-platform').value]??['suggestions'];
  menu.innerHTML=allowed.map(k=>'<option value="'+k+'">'+esc(variants[k])+'</option>').join('');
  if(allowed.includes(value))menu.value=value;
 }
 function buttons(){
  $('kw-paid-wrap').hidden=!paid();
  $('kw-platform-wrap').hidden=provider()!=='keywordtool';
  $('kw-run').disabled=sync.loading||!sync.flags[provider()]||(paid()&&!$('kw-paid').checked);
 }
 async function request(url,body){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),30000);
  try{
   const r=await fetch(url,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',signal:ctrl.signal,...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
   let result;try{result=await r.json();}catch{fail('Không nhận được dữ liệu máy chủ.');}
   if(!r.ok)fail(notices[result?.error]||'Không thực hiện được yêu cầu. Không có lần gọi tự động thứ hai.');
   return result;
  }catch(e){if(e?.name==='AbortError')fail('Yêu cầu quá thời gian; không thử lại tự động. Nguồn có thể đã ghi nhận lượt gọi.');throw e;}
  finally{clearTimeout(timer);}
 }
 function capabilities(){
  return request('./api/research/capabilities').then(raw=>{
   const list=['keywordtool','dataforseo_ideas','dataforseo','gsc','youtube'];
   for(const k of list)sync.flags[k]=raw?.[k]===true;
   $('kw-cap').innerHTML=list.map(k=>'<span class="'+(sync.flags[k]?'on':'')+'">'+esc(label[k])+': '+(sync.flags[k]?'đã cấu hình':'chưa kết nối')+'</span>').join('');
   const first=list.find(k=>sync.flags[k]);if(first)$('kw-provider').value=first;
  }).catch(()=>{$('kw-cap').textContent='Chưa xác minh được kết nối nguồn. Bạn vẫn có thể nhập CSV.';}).finally(buttons);
 }
 function setReport(report){
  report.id=String(++sync.seq);
  sync.reports.unshift(report);
  const dropped=sync.reports.splice(20);
  for(const prev of dropped)for(let i=0;i<prev.rows.length;i++)sync.chosen.delete(prev.id+':'+i);
  const menu=$('kw-view');
  menu.innerHTML=sync.reports.map(r=>'<option value="'+r.id+'">'+esc(label[r.provider]+' · '+(r.keyword||'tệp nhập')+(r.platform?' · '+platforms[r.platform]:'')+' · #'+r.id)+'</option>').join('');
  menu.value=report.id;$('kw-filter').value='';$('kw-intent').value='';$('kw-group').value='';
  render();
 }
 function drawCount(){
  $('kw-picked').textContent=sync.chosen.size+' keyword đã chọn qua các báo cáo trong phiên. YouTube không nằm trong tệp keyword.';
  $('kw-export').disabled=!sync.chosen.size;$('kw-handoff').disabled=!sync.chosen.size;
  const selections=[...sync.chosen.values()], groups=new Map();
  for(const e of selections){
   const key=e.row.keyword.toLowerCase(),list=groups.get(key)??[];
   if(!list.some(v=>v.report.reportId===e.report.reportId))list.push(e);
   groups.set(key,list);
  }
  const matched=[...groups.values()].filter(x=>x.length>1);
  $('kw-overlap').innerHTML=matched.length?'<h3>Đối chiếu cụm trùng chính xác</h3><p class="note">Trùng cụm không phải bằng chứng độc lập. So theo kỳ, nền tảng và địa lý; không cộng volume với impression.</p><ul>'+matched.slice(0,12).map(list=>'<li><strong>'+esc(list[0].row.keyword)+'</strong> · '+list.map(e=>esc(label[e.report.provider]+(e.report.platform?' / '+platforms[e.report.platform]:'')+(e.report.market==='US'?' / Mỹ':' / địa lý chưa rõ'))+(e.report.startDate?' / '+esc(e.report.startDate)+' đến '+esc(e.report.endDate):' / kỳ chưa rõ')+(e.row.volume!==null&&e.row.volume!==undefined||e.row.volumeRange?' '+shownVolume(e.row)+' volume':'')+(e.row.impressions!==null&&e.row.impressions!==undefined?' '+num(e.row.impressions)+' impression':'')).join(' · ')+'</li>').join('')+'</ul>':'';
 }
 function render(){
  const report=sync.reports.find(v=>v.id===$('kw-view').value)??sync.reports[0];
  if(!report)return;
  $('kw-workbench').hidden=false;
  $('kw-context').textContent=label[report.provider]+' · '+report.rows.length+' kết quả · '+(report.market==='US'?'Mỹ':report.market==='US-viewable'?'Video xem được tại Mỹ':'địa lý chưa xác nhận')+
    (report.platform?' · '+platforms[report.platform]:'')+(report.suggestionKind?' · '+variants[report.suggestionKind]:'')+(report.startDate&&report.endDate?' · '+report.startDate+' đến '+report.endDate:'')+(report.costUsd!==null?' · chi phí nguồn: $'+n.format(report.costUsd):'');
  $('kw-limit').innerHTML=report.limits.length?'<ul>'+report.limits.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'';
  const vids=$('kw-videos');
  const table=$('kw-table');
  const yt=report.provider==='youtube';
  $('kw-filter').disabled=yt;$('kw-intent').disabled=yt; $('kw-group').disabled=yt; $('kw-group-summary').hidden=yt;
  if(yt){
   table.innerHTML='';
   vids.innerHTML='<p><strong>Nguồn: YouTube.</strong> Link xem nguyên video; không tải tự động hay chấm xếp hạng từ view.</p>'+
    (report.rows.length?'<ul class="kw-vlist">'+report.rows.map(v=>'<li><a href="https://www.youtube.com/watch?v='+v.videoId+'" target="_blank" rel="noopener noreferrer">'+esc(v.title)+'</a><span class="note"> · '+esc(v.channel)+' '+esc(v.publishedAt.slice(0,10))+'</span></li>').join('')+'</ul>':'<p>Không có kết quả phù hợp.</p>');
   drawCount();return;
  }
  vids.innerHTML='';
  const q=$('kw-filter').value.trim().toLowerCase(), wanted=$('kw-intent').value, group=$('kw-group').value;
  const groupCounts=new Map();
  for(const row of report.rows)groupCounts.set(row.cluster,(groupCounts.get(row.cluster)??0)+1);
  $('kw-group-summary').textContent=Object.keys(buckets).filter(x=>groupCounts.has(x)).map(x=>buckets[x]+': '+groupCounts.get(x)).join(' · ');
  const market=isDemand(report.provider);
  const rows=report.rows.map((row,i)=>({row,idx:i})).filter(({row})=>row.keyword.toLowerCase().includes(q)&&(!wanted||row.intent===wanted)&&(!group||row.cluster===group));
  rows.sort((a,b)=>((market?b.row.volume:b.row.clicks)??-1)-((market?a.row.volume:a.row.clicks)??-1)||a.row.keyword.localeCompare(b.row.keyword));
  if(!rows.length)table.innerHTML='<p>Không có từ khóa khớp. Đổi bộ lọc hoặc tra cứu thêm.</p>';
  else table.innerHTML='<table><caption>Cùng nguồn mới so sánh. Dấu — là chưa có dữ liệu.</caption><thead><tr><th>Chọn</th><th>Keyword</th><th>Ý định dự đoán</th>'+
    (market?'<th>Volume/tháng</th><th>CPC</th><th>Cạnh tranh Ads</th>':'<th>Click</th><th>Impression</th><th>CTR</th><th>Vị trí TB</th>')+
    '</tr></thead><tbody>'+rows.map(({row,idx})=>{
     const id=report.id+':'+idx;
     const monthly=row.monthly?.slice(-4).map(x=>esc(x.month)+': '+num(x.volume)).join(' · ')??'';
     const shift=monthlyShift(row.monthly);
     return '<tr><td><input type="checkbox" data-key="'+id+'" aria-label="Chọn '+esc(row.keyword)+'" '+(sync.chosen.has(id)?'checked':'')+'></td><td><strong>'+esc(row.keyword)+'</strong>'+
      (monthly?'<div class="monthly">'+monthly+'</div>':'')+(shift?'<div class="monthly">3 tháng cuối so 3 tháng trước: '+pct(shift.ratio)+' · '+esc(shift.span)+'</div>':'')+'</td><td>'+esc(lex[row.intent])+'<div class="note">'+esc(buckets[row.cluster])+'</div>'+'</td>'+
      (market?'<td>'+shownVolume(row)+'</td><td>'+num(row.cpc)+(row.cpc!==null&&row.currency?' '+esc(row.currency):'')+'</td><td>'+esc(row.competition||'—')+(row.competitionIndex!==null?' · '+num(row.competitionIndex)+'/100':'')+'</td>':
       '<td>'+num(row.clicks)+'</td><td>'+num(row.impressions)+'</td><td>'+pct(row.ctr)+'</td><td>'+num(row.position)+'</td>')+'</tr>';
    }).join('')+'</tbody></table>';
  drawCount();
 }
 $('kw-provider').addEventListener('change',()=>{$('kw-paid').checked=false;buttons();});
 $('kw-paid').addEventListener('change',buttons);
 $('kw-platform').addEventListener('change',()=>{updateKinds();$('kw-paid').checked=false;buttons();});
 $('kw-kind').addEventListener('change',()=>{$('kw-paid').checked=false;buttons();});
 $('kw-seed').addEventListener('input',()=>{if($('kw-paid').checked){$('kw-paid').checked=false;buttons();}});
 updateKinds();
 $('kw-query').addEventListener('submit',async ev=>{
  ev.preventDefault();if(sync.loading)return;
  const p=provider(),keyword=normalizeTerm($('kw-seed').value);
  if(!keyword||keyword.length>80){message('Nhập keyword tối đa 80 ký tự và không kèm dữ liệu nhạy cảm.');return;}
  if(!sync.flags[p]||(paid()&&!$('kw-paid').checked))return;
  const spend=paid();sync.loading=true;$('kw-paid').checked=false;buttons();message('Đang hỏi '+label[p]+'…');
  try{
   const opts=p==='keywordtool'?{platform:$('kw-platform').value,suggestionKind:$('kw-kind').value}:{};
   const data=await request('./api/research/query',{provider:p,keyword,...opts,...(spend?{acknowledgePaid:true}:{})});
   setReport(normalize(data,p));
   message('Đã đọc kết quả. Không gọi thêm nguồn tự động.');
  }catch(e){message(e.message);}finally{sync.loading=false;buttons();}
 });
 $('kw-import').addEventListener('change',()=>{$('kw-import-platform-wrap').hidden=!['keywordtool_csv','keywordio_csv'].includes($('kw-import').value);});
 $('kw-load').addEventListener('click',async()=>{
  const file=$('kw-file').files[0];
  if(!file){message('Chọn tệp báo cáo trước.');return;}
  if(file.size>1200000){message('Tệp vượt giới hạn 1,2 MB.');return;}
  try{const r=imported(csvText(await file.arrayBuffer()),$('kw-import').value,$('kw-us').checked,$('kw-import-platform').value,{startDate:$('kw-start').value,endDate:$('kw-end').value});setReport(r);message('Đã đọc '+r.rows.length+' dòng trên thiết bị, không tải lên máy chủ.');}
  catch(e){message(e.message);}
 });
 for(const id of ['kw-view','kw-filter','kw-intent','kw-group'])$(id).addEventListener(id==='kw-filter'?'input':'change',render);
 $('kw-table').addEventListener('change',e=>{
  const box=e.target.closest('input[data-key]');if(!box)return;
  const [id,i]=box.dataset.key.split(':');
  const report=sync.reports.find(r=>r.id===id);
  if(!report?.rows[i])return;
  if(box.checked){
   if(sync.chosen.size>=120){box.checked=false;message('Chọn tối đa 120 từ khóa mỗi lượt xuất.');return;}
   sync.chosen.set(box.dataset.key,{report,row:report.rows[i]});
  }else sync.chosen.delete(box.dataset.key);
  drawCount();
 });
 $('kw-handoff').addEventListener('click',()=>{
  const payload=exportRows([...sync.chosen.values()]);
  if(!payload.rows.length)return;
  try{
   sessionStorage.setItem('onelab.keyword-handoff.v1',JSON.stringify(payload));
   location.assign('./marketing-lab.html#keyword-handoff');
  }catch{message('Trình duyệt không cho chuyển tạm. Hãy xuất JSON rồi nhập bằng tay.');}
 });
 $('kw-export').addEventListener('click',()=>{
  const data=exportRows([...sync.chosen.values()]);
  if(!data.rows.length)return;
  const href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));
  const a=document.createElement('a');a.href=href;a.download='onelab-keywords.json';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(href),1000);
  message('Mở Góc bán & trang sản phẩm, rồi nhập tệp onelab-keywords.json.');
 });
 const seed=normalizeTerm(new URLSearchParams(location.hash.slice(1)).get('seed'));
 if(seed)$('kw-seed').value=seed.slice(0,80);
 capabilities();
}
if(typeof module!=='undefined')module.exports={normalize,imported,exportRows,metric,intent,csvText,cluster,monthlyShift};else { root.OneLabPlanner=Object.freeze({imported,csvText}); if(document.getElementById('kw-seed'))browser(); }
})(globalThis);

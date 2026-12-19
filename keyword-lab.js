(function(root){
'use strict';
const Opportunity=typeof module!=='undefined'?require('./opportunity-core.js'):root.OpportunityCore;
const Planner=typeof module!=='undefined'?require('./planner-response.js'):root.PlannerResponse;
const Lab=typeof module!=='undefined'?require('./core.js'):root.Lab;
const plannerWeb='google_planner_web',plannerHistory='google_planner';
const importedBatch='planner_batch_response';
const capturedBatchNote='Đọc từ Batch Response. Từ khóa gốc, phạm vi và ngày đọc do người nhập xác nhận.';
const legacyCapturedBatchNote='Đọc từ tệp Batch Response. Từ khóa gốc, phạm vi và ngày đọc do người nhập xác nhận.';
const isPlanner=p=>p===plannerWeb||p===plannerHistory;
const plannerLabels={seed:'Cụm đã tra',suggestion:'Gợi ý liên quan',reported:'Có số được báo cáo',
 close_variant:'Gộp biến thể gần',not_reported:'Chưa có số được báo cáo'};
const providers={
 [plannerWeb]:'Keyword Planner · ý tưởng',
 [plannerHistory]:'Keyword Planner · lịch sử API',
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
const isDemand=p=>isPlanner(p)||p.startsWith('dataforseo')||p==='planner_csv'||p.startsWith('keywordtool')||p==='keywordio_csv';
const lex={buy:'Có dấu hiệu mua',compare:'So sánh',solve:'Học / giải quyết vấn đề',unknown:'Chưa rõ'};
const short=(s,n=250)=>typeof s==='string'?s.replace(/\s+/g,' ').trim().slice(0,n):'';
const fail=s=>{throw Error(s)};
const metric=(v,min=0,max=1e12)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
const secret=/(?:\b[\w.+-]+@[\w.-]+\.[a-z]{2,}|github_pat_|ghp_|shpat_|sk-(?:proj-)?[a-z0-9_-]{16}|Bearer\s+\S+)/i;
const sessionSchema='onelab-keyword-session/v1',reportLimit=20,selectionLimit=120,sessionBytes=16*1024*1024;
const cleanText=(value,max)=>typeof value==='string'&&value.length<=max&&!/[\x00-\x1f\x7f]/.test(value)&&!secret.test(value);
const publicLabel=(value,max)=>{const label=short(value,max);return cleanText(label,max)?label:''};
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
const monthOrdinal=s=>Number(s.slice(0,4))*12+Number(s.slice(5,7));
function monthlyShift(points,openMonth=''){
 if(!Array.isArray(points)||points.length<6)return null;
 const p=(openMonth?points.filter(row=>row.month<openMonth):points).slice(-6);
 if(p.length<6||(openMonth&&monthOrdinal(p.at(-1).month)!==monthOrdinal(openMonth)-1))return null;
 for(let i=0;i<p.length;i++){
  if(p[i].volume===null||!/^\d{4}-(0[1-9]|1[0-2])$/.test(p[i].month))return null;
  if(i&&monthOrdinal(p[i].month)!==monthOrdinal(p[i-1].month)+1)return null;
 }
 const before=p.slice(0,3).reduce((a,x)=>a+x.volume,0)/3;
 const after=p.slice(3).reduce((a,x)=>a+x.volume,0)/3;
 return before>=10?{ratio:after/before-1,span:p[0].month+' → '+p[5].month}:null;
}
function plannerComparisonSeries({report,row}){
 if(!isPlanner(report.provider)||report.market!=='US'||report.platform!=='google'||!report.runAt||!row.monthly?.length)return [];
 const openMonth=report.runAt.slice(0,7);
 return row.monthly.filter(point=>point.month<openMonth);
}
function comparePlannerMonths(left,right){
 return Opportunity.alignPlannerMonths(plannerComparisonSeries(left),plannerComparisonSeries(right));
}
const plannerMonthDifference=({left,right})=>left===null||right===null?null:right-left;
function plannerComparisonCsv(a,b){
 const rows=comparePlannerMonths(a,b);
 return rows.length?Lab.csv(Opportunity.plannerComparisonTable(rows,a,b)):null;
}
function summarizePlannerMonths(rows){
 const paired=rows.filter(row=>row.left!==null&&row.right!==null);
 const average=side=>paired.reduce((total,row)=>total+row[side],0)/paired.length;
 const six=rows.slice(-6);
 const commonWindow=six.length===6&&six.every(row=>row.left!==null&&row.right!==null);
 const shift=side=>commonWindow?monthlyShift(six.map(row=>({month:row.month,volume:row[side]}))):null;
 return {paired:paired.length,averages:paired.length>=3?{left:average('left'),right:average('right')}:null,
  shifts:{left:shift('left'),right:shift('right')}};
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
const normalizeTerm=s=>publicLabel(s,150);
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
  if(isPlanner(requested)&&Object.hasOwn(plannerLabels,item.plannerMatch))result.plannerMatch=item.plannerMatch;
  if(isDemand(requested)){
   result.volume=metric(item.volume);result.volumeRange=result.volume===null?volumeRange(item.volumeRange):null;result.cpc=metric(item.cpc);result.competitionIndex=metric(item.competitionIndex,0,100);
   result.competition=publicLabel(item.competition,25);
   result.currency=requested.startsWith('dataforseo')?'USD':publicLabel(short(item.currency??raw.currency,3).toUpperCase(),3);
   result.monthly=Array.isArray(item.monthly)?item.monthly.filter(x=>x&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x.month)).slice(-24).map(x=>({month:x.month,volume:metric(x.volume)})):[];
  }else{
   result.clicks=metric(item.clicks);result.impressions=metric(item.impressions);
   result.ctr=metric(item.ctr,0,1);result.position=metric(item.position,0,100000);
  }
  rows.push(result);
 }
 const runAt=typeof raw.runAt==='string'&&Number.isFinite(Date.parse(raw.runAt))?new Date(raw.runAt).toISOString():null;
 const assumedMarket=requested.endsWith('_csv')?(raw.market==='US'?'US':'unknown'):(requested==='youtube'?'US-viewable':'US');
 return {reportId:newReportId(),provider:requested,keyword:normalizeTerm(raw.keyword)||'',runAt,rows,market:assumedMarket,platform:Object.hasOwn(platforms,raw.platform)?raw.platform:(requested.startsWith('dataforseo')||['planner_csv','gsc','gsc_csv'].includes(requested))?'google':null,suggestionKind:Object.hasOwn(variants,raw.suggestionKind)?raw.suggestionKind:null,startDate:reportDate(raw.startDate),endDate:reportDate(raw.endDate),costUsd:metric(raw.costUsd),limits:Array.isArray(raw.limits)?raw.limits.slice(0,15).map(x=>publicLabel(x,350)).filter(Boolean):[]};
}
function normalizePlanner(raw,provider,keyword,receivedAt=time()){
 if(provider===plannerWeb){
  let report;
  try{report=Opportunity.plannerReport(raw,keyword,receivedAt.slice(0,10));}
  catch{fail('Phản hồi gợi ý Keyword Planner sai từ khóa hoặc phạm vi.');}
  const rows=report.rows.map(r=>({keyword:r.keyword,volume:r.monthlyVolume,monthly:r.monthly,competition:r.competitionCode===null?'':String(r.competitionCode),
   plannerMatch:Opportunity.sameKeyword(r.keyword,keyword)?'seed':'suggestion'}));
  const limits=['Mức volume Google trả cho từng cụm. Mã cạnh tranh được giữ theo nguồn.'];
  if(rows.some(r=>r.monthly?.length))limits.push('Chuỗi tháng là số Google báo cho từng cụm. Dấu — là tháng thiếu dữ liệu.');
  if(!rows.some(r=>r.plannerMatch==='seed'))limits.push('Chưa thấy đúng cụm “'+keyword+'” trong trang gợi ý đầu tiên.');
  if(report.captureOrigin)limits.push(capturedBatchNote);
  const normalized=normalize({...report,runAt:receivedAt,rows,limits},provider);
  return {...normalized,...(report.captureOrigin?{captureOrigin:report.captureOrigin}:{})};
 }
 const invalid='Phản hồi lịch sử Keyword Planner sai dữ liệu hoặc phạm vi.';
 const value=v=>v===null||Number.isSafeInteger(v)&&metric(v)!==null;
 if(provider!==plannerHistory||raw?.kind!=='google_ads_historical'||raw.keyword!==keyword||raw.market!=='US'||
    raw.language!=='en'||raw.network!=='GOOGLE_SEARCH'||!['reported','not_reported'].includes(raw.status)||
    !['requested_term','close_variant','none'].includes(raw.match)||typeof raw.runAt!=='string'||
    !Number.isFinite(Date.parse(raw.runAt))||!value(raw.averageMonthly)||!Array.isArray(raw.months)||raw.months.length>24)fail(invalid);
 const runAt=new Date(raw.runAt).toISOString(),openMonth=runAt.slice(0,7),seen=new Set();
 const monthly=raw.months.map(m=>{
  if(!m||typeof m.month!=='string'||!/^(?:20\d\d|2100)-(?:0[1-9]|1[0-2])$/.test(m.month)||m.month>openMonth||
     seen.has(m.month)||!value(m.searches))fail(invalid);
  seen.add(m.month);
  return {month:m.month,volume:m.searches};
 }).sort((a,b)=>a.month.localeCompare(b.month));
 const reported=raw.averageMonthly!==null||monthly.some(m=>m.volume!==null);
 if(reported!==(raw.status==='reported')||(reported&&raw.match==='none'))fail(invalid);
 const plannerMatch=!reported?'not_reported':raw.match==='close_variant'?'close_variant':'reported';
 const limits=[reported?'Trung bình tháng có thể gồm các biến thể gần. Kỳ của số trung bình chưa được ghi trong báo cáo này.':
  'Google chưa báo cáo số liệu cho cụm này.'];
 if(monthly.length)limits.push('Các tháng trong phản hồi: '+monthly[0].month+' đến '+monthly.at(-1).month+'.');
 return normalize({provider,runAt,keyword,platform:'google',rows:[{keyword,volume:raw.averageMonthly,monthly,plannerMatch}],limits},provider);
}
function importPlannerBatch(text,keyword,readOn,scopeConfirmed,today=time().slice(0,10)){
 const query=Opportunity.plannerQuery(keyword);
 const report=Planner.readCapturedBatch(text,{keyword:query,readOn,today,scopeConfirmed,
  includeKeyword:label=>Opportunity.plannerPublicKeyword(label)&&!!publicLabel(label,150)});
 const normalized=normalizePlanner({...report,captureOrigin:Opportunity.plannerBatchOrigin},plannerWeb,query,readOn+'T00:00:00.000Z');
 if(!normalized.rows.length)fail('Báo cáo Batch không có dòng từ khóa phù hợp để nhập.');
 return normalized;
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
 const parse=Lab.parseCSV;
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
 for(const {report,row} of entries.slice(0,selectionLimit)){
  if(report.provider==='youtube')continue;
  const identity=report.reportId??report;
  const k=row.keyword.toLowerCase();
  const terms=seen.get(identity)??new Set();
  if(terms.has(k))continue;
  terms.add(k);seen.set(identity,terms);
  const note=(report.market==='US'?'US':'Chưa xác nhận US')+'; '+(report.startDate&&report.endDate?report.startDate+'–'+report.endDate+'; ':'')+
   (report.platform?platforms[report.platform]+'; ':'')+(report.provider==='keywordio_csv'?'gợi ý, không có volume hoặc CPC':isDemand(report.provider)?'volume ước tính hoặc chưa có, không phải doanh số':'click/impression chỉ của website')+
   '; ngày đọc '+(report.runAt?.slice(0,10)??'chưa rõ')+(row.currency&&row.cpc!==null?'; CPC '+row.currency:'')+'.';
  const scope=isPlanner(report.provider)?labelPlannerRow(row,report):'';
  const output={keyword:row.keyword,provider:row.provider,intent:row.intent,note:buckets[row.cluster]+'; '+note+scope,
   market:report.market??'unknown',platform:report.platform??null,startDate:report.startDate??null,endDate:report.endDate??null,runAt:report.runAt??null};
  if(report.reportId)output.reportId=report.reportId;
  if(row.volumeRange)output.volumeRange={...row.volumeRange};
  for(const f of ['volume','clicks','impressions','cpc'])if(row[f]!==null&&row[f]!==undefined)output[f]=row[f];
  rows.push(output);
 }
 return {schema:'onelab-keywords/v1',runAt:now,rows};
}
function labelPlannerRow(row,report){
 return ' '+providers[report.provider]+' · Google Search tiếng Anh · Tra “'+report.keyword+'”'+
  (row.plannerMatch?' · '+plannerLabels[row.plannerMatch]:'')+'.'+
  (report.captureOrigin?' '+Opportunity.plannerOriginNote(report):'');
}
const exactFields=(value,fields)=>!!value&&typeof value==='object'&&!Array.isArray(value)&&
 Object.keys(value).length===fields.length&&fields.every(k=>Object.hasOwn(value,k));
const reportFields=['reportId','provider','keyword','runAt','rows','market','platform','suggestionKind','startDate','endDate','costUsd','limits'];
const reportKeys=report=>report?.captureOrigin===undefined?reportFields:[...reportFields,'captureOrigin'];
const demandFields=['keyword','volume','volumeRange','cpc','competitionIndex','competition','currency','monthly'];
const searchFields=['keyword','clicks','impressions','ctr','position'];
const storedRowFields=provider=>isPlanner(provider)?[...demandFields,'plannerMatch']:isDemand(provider)?demandFields:searchFields;
const pickFields=(row,fields)=>Object.fromEntries(fields.map(key=>[key,row[key]]));
const validSessionId=s=>typeof s==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(s);
const isoTimestamp=s=>typeof s==='string'&&s.length===24&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const numericValue=(v,max)=>v===null||metric(v,0,max)!==null;
function plannerIdeaForRow(report,index,today=time().slice(0,10)){
 if(report?.provider!==plannerWeb||report.market!=='US'||report.platform!=='google'||!isoTimestamp(report.runAt))return null;
 const row=report.rows[index];
 if(!row||row.volumeRange!==null||!['','1','2','3'].includes(row.competition))return null;
 const period=report.startDate&&report.endDate?[report.startDate.slice(0,7),report.endDate.slice(0,7)]:null;
 try{
  const idea=Opportunity.plannerEvidence({kind:'google_ads_web_ideas',market:report.market,language:'en',network:'GOOGLE_SEARCH',
   query:report.keyword,keyword:row.keyword,readOn:report.runAt.slice(0,10),period,monthlyVolume:row.volume,
   competitionCode:row.competition===''?null:Number(row.competition),...(row.monthly?.length?{monthly:row.monthly}:{}),
   ...(report.captureOrigin?{captureOrigin:report.captureOrigin}:{})},today);
  const {startDate=null,endDate=null}=Opportunity.plannerPeriodDates(idea.period);
  return report.startDate===startDate&&report.endDate===endDate?idea:null;
 }catch{return null;}
}
function plannerDiscoveryForReport(report,today=time().slice(0,10)){
 if(report?.provider!==plannerWeb||!Array.isArray(report.rows)||!report.rows.length||report.rows.length>10)return null;
 const ideas=report.rows.map((_,index)=>plannerIdeaForRow(report,index,today));
 if(!ideas.every(Boolean))return null;
 const {kind,market,language,network,query,period,readOn,captureOrigin}=ideas[0];
 const rows=ideas.map(({keyword,monthlyVolume,competitionCode,monthly})=>
  ({keyword,monthlyVolume,competitionCode,...(monthly?{monthly}:{})}));
 try{return Opportunity.plannerDiscoveryHandoff({kind,market,language,network,keyword:query,period,rows,
  ...(captureOrigin?{captureOrigin}:{})},readOn,today);}
 catch{return null;}
}
function requireSession(value){
 if(!value)fail('Phiên Keyword Lab sai định dạng hoặc chứa dữ liệu ngoài phạm vi.');
}
function restoreRow(r,provider){
 requireSession(exactFields(r,storedRowFields(provider))&&cleanText(r.keyword,150)&&r.keyword===normalizeTerm(r.keyword)&&r.keyword);
 if(isDemand(provider)){
  requireSession(numericValue(r.volume)&&numericValue(r.cpc)&&numericValue(r.competitionIndex,100)&&
   cleanText(r.competition,25)&&cleanText(r.currency,3)&&Array.isArray(r.monthly)&&r.monthly.length<=24);
  requireSession(r.monthly.every(p=>exactFields(p,['month','volume'])&&typeof p.month==='string'&&
   /^\d{4}-(0[1-9]|1[0-2])$/.test(p.month)&&numericValue(p.volume)));
  const range=r.volumeRange;
  requireSession(range===null||r.volume===null&&exactFields(range,['lower','upper'])&&
   Number.isSafeInteger(range.lower)&&Number.isSafeInteger(range.upper)&&range.lower>=0&&range.lower<range.upper&&range.upper<=1e12);
 }else{
  requireSession(numericValue(r.clicks)&&numericValue(r.impressions)&&numericValue(r.ctr,1)&&numericValue(r.position,100000));
 }
 if(provider===plannerWeb)requireSession(['seed','suggestion'].includes(r.plannerMatch)&&r.cpc===null&&r.volumeRange===null);
 if(provider===plannerHistory)requireSession(['reported','close_variant','not_reported'].includes(r.plannerMatch)&&r.cpc===null&&r.volumeRange===null&&
  (r.plannerMatch!=='not_reported'||r.volume===null&&r.monthly.every(p=>p.volume===null)));
 if(provider==='keywordio_csv')requireSession(r.volume===null&&r.volumeRange===null&&r.cpc===null&&r.monthly.length===0);
 return {...r,provider,intent:intent(r.keyword),cluster:cluster(r.keyword)};
}
function restoreReport(r){
 requireSession(exactFields(r,reportKeys(r))&&validSessionId(r.reportId)&&typeof r.provider==='string'&&
  Object.hasOwn(providers,r.provider)&&r.provider!=='youtube'&&cleanText(r.keyword,150)&&Array.isArray(r.rows)&&r.rows.length<=1000);
 requireSession(r.captureOrigin===undefined||r.provider===plannerWeb&&r.captureOrigin===Opportunity.plannerBatchOrigin);
 const csv=r.provider.endsWith('_csv');
 requireSession((r.market==='US'||csv&&r.market==='unknown')&&(r.platform===null||typeof r.platform==='string'&&Object.hasOwn(platforms,r.platform))&&
  (r.suggestionKind===null||typeof r.suggestionKind==='string'&&Object.hasOwn(variants,r.suggestionKind))&&numericValue(r.costUsd)&&
  (r.runAt===null||isoTimestamp(r.runAt))&&Array.isArray(r.limits)&&r.limits.length<=15&&r.limits.every(v=>cleanText(v,350)));
 requireSession((r.startDate===null||reportDate(r.startDate))&&(r.endDate===null||reportDate(r.endDate))&&
  (!r.startDate||!r.endDate||r.startDate<=r.endDate));
 const rows=r.rows.map(row=>restoreRow(row,r.provider));
 if(isPlanner(r.provider))requireSession(r.platform==='google'&&r.runAt!==null&&r.costUsd===null&&r.suggestionKind===null);
 if(r.provider===plannerWeb){
  const period=r.startDate&&r.endDate?[r.startDate.slice(0,7),r.endDate.slice(0,7)]:null;
  requireSession(rows.length<=10&&!!r.startDate===!!r.endDate&&(!period||period[1]<r.runAt.slice(0,7))&&rows.every(row=>
   row.plannerMatch===(Opportunity.sameKeyword(row.keyword,r.keyword)?'seed':'suggestion')&&Opportunity.validPlannerSeries(row.monthly,period)));
 }
 if(r.provider===plannerHistory)requireSession(rows.length===1&&r.startDate===null&&r.endDate===null&&
  Opportunity.sameKeyword(rows[0].keyword,r.keyword));
 const notes=r.provider===plannerWeb?r.limits.map(note=>note===legacyCapturedBatchNote?capturedBatchNote:note):r.limits;
 const captureOrigin=r.captureOrigin??(r.provider===plannerWeb&&notes.includes(capturedBatchNote)?Opportunity.plannerBatchOrigin:null);
 const limits=captureOrigin&&!notes.includes(capturedBatchNote)?[...notes.slice(0,14),capturedBatchNote]:notes;
 return {...r,rows,limits,...(captureOrigin?{captureOrigin}:{})};
}
function readKeywordSession(content){
 if(typeof content!=='string'||content.length>sessionBytes)fail('Tệp phiên vượt 16 MB.');
 let data;
 try{data=JSON.parse(content.replace(/^\uFEFF/,''));}catch{fail('Không đọc được JSON của phiên Keyword Lab.');}
 requireSession(exactFields(data,['schema','savedAt','reports','selected','view'])&&data.schema===sessionSchema&&isoTimestamp(data.savedAt)&&
  Array.isArray(data.reports)&&data.reports.length>=1&&data.reports.length<=reportLimit&&
  Array.isArray(data.selected)&&data.selected.length<=selectionLimit);
 const reports=data.reports.map(restoreReport),byId=new Map(reports.map(r=>[r.reportId,r]));
 const view=data.view;
 const comparing=view&&Object.hasOwn(view,'monthComparison');
 requireSession(byId.size===reports.length&&exactFields(view,['reportId','filter','intent','group',...(comparing?['monthComparison']:[])])&&
  byId.has(view.reportId)&&cleanText(view.filter,150)&&
  (view.intent===''||typeof view.intent==='string'&&Object.hasOwn(lex,view.intent))&&
  (view.group===''||typeof view.group==='string'&&Object.hasOwn(buckets,view.group)));
 const seen=new Set();
 for(const s of data.selected){
  requireSession(exactFields(s,['reportId','index'])&&byId.has(s.reportId)&&
   Number.isInteger(s.index)&&s.index>=0&&s.index<byId.get(s.reportId).rows.length);
  const key=s.reportId+':'+s.index;
  requireSession(!seen.has(key));seen.add(key);
 }
 if(comparing){
  const saved=view.monthComparison;
  requireSession(exactFields(saved,['left','right','open'])&&typeof saved.open==='boolean');
  const refs=[saved.left,saved.right].map(ref=>{
   requireSession(exactFields(ref,['reportId','index'])&&typeof ref.reportId==='string'&&Number.isInteger(ref.index));
   const key=ref.reportId+':'+ref.index;
   requireSession(seen.has(key));
   const report=byId.get(ref.reportId);
   requireSession(plannerComparisonSeries({report,row:report.rows[ref.index]}).some(point=>point.volume!==null));
   return key;
  });
  requireSession(refs[0]!==refs[1]);
 }
 return {reports,selected:data.selected,view};
}
function keywordSession(reports,selected,view,savedAt=time()){
 const stored=reports.filter(r=>r.provider!=='youtube');
 if(!stored.length)fail('Chưa có báo cáo từ khóa để lưu phiên.');
 const active=stored.some(r=>r.reportId===view.reportId);
 const fallback={reportId:stored[0].reportId,filter:'',intent:'',group:'',
  ...(view.monthComparison?{monthComparison:view.monthComparison}:{})};
 return {schema:sessionSchema,savedAt:new Date(savedAt).toISOString(),
  reports:stored.map(r=>({...pickFields(r,reportKeys(r)),rows:r.rows.map(row=>pickFields(row,storedRowFields(r.provider)))})),
  selected,view:active?{...view,filter:publicLabel(view.filter,150)}:fallback};
}
function browser(){
 const $=id=>document.getElementById(id);
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const label=providers;
 const localPlannerGuide=root.Lab.plannerFileGuide;
 const sources=[plannerWeb,plannerHistory,'keywordtool','dataforseo_ideas','dataforseo','gsc','youtube'];
 const notices={provider_not_configured:'Nguồn chưa kết nối.',paid_confirmation_required:'Xác nhận dùng credit cho lần tra cứu này.',invalid_query:'Kiểm tra từ khóa và định dạng.',rate_limited:'Đã chạm giới hạn lượt tra cứu. Không thử lại tự động.',provider_quota:'Nguồn đã chạm quota hoặc credit.',provider_auth_failed:'Nguồn từ chối quyền. Kiểm tra cấu hình phía máy chủ.',provider_unavailable:'Nguồn không phản hồi. Không tự gọi lại.',provider_timeout:'Nguồn quá thời gian. Không tự gọi lại: nhà cung cấp vẫn có thể ghi nhận credit.',provider_invalid_response:'Phản hồi nguồn không khớp định dạng.',sign_in_required:'Cần đăng nhập để gọi nguồn.',origin_rejected:'Không chấp nhận yêu cầu từ ngoài ứng dụng.'};
 const n=new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
 const num=x=>x===null||x===undefined?'—':n.format(x);
 const shownVolume=r=>r.volume!==null?num(r.volume):r.volumeRange?num(r.volumeRange.lower)+'–'+num(r.volumeRange.upper)+' (khoảng)':'—';
 const pct=x=>x===null||x===undefined?'—':n.format(x*100)+'%';
 const sync={flags:{},plannerConfig:null,plannerRead:null,plannerHealth:null,plannerVerifiedAt:'',sourceTouched:false,checking:false,sourceError:false,reports:[],chosen:new Map(),loading:false,seq:0};
 const plannerWait=root.Lab.plannerLookupWait(drawLookup);
 const capabilitiesPath='./api/research/capabilities',plannerReloadPath='./_local/planner/reload';
 const tabKey='onelab.keyword-session.tab.v1';
 const tabKeep=$('kw-tab-keep');
 let tabText=null,tabTimer=null,tabAvailable=true;
 try{tabText=root.sessionStorage.getItem(tabKey);}catch{tabAvailable=false;}
 const provider=()=> $('kw-provider').value;
 const displayedReport=()=>sync.reports.find(r=>r.id===$('kw-view').value)??sync.reports[0];
 const paid=()=>provider().startsWith('dataforseo')||provider()==='keywordtool';
 const plannerRejected=()=>provider()===plannerWeb&&sync.plannerConfig!==null&&sync.plannerRead==='rejected';
 const message=s=>{$('kw-notice').textContent=s||'';};
 function updateKinds(){
  const menu=$('kw-kind'),value=menu.value;
  const allowed=keywordtoolKinds[$('kw-platform').value]??['suggestions'];
  menu.innerHTML=allowed.map(k=>'<option value="'+k+'">'+esc(variants[k])+'</option>').join('');
  if(allowed.includes(value))menu.value=value;
 }
 function drawLookup(){
  const canSearch=sync.flags[provider()]&&!plannerRejected();
  const text=provider()===plannerWeb&&canSearch?plannerWait.message():'';
  const hint=$('kw-planner-wait');
  hint.textContent=text;hint.hidden=!text;
  $('kw-run').disabled=sync.loading||sync.checking||!canSearch||!!text||(paid()&&!$('kw-paid').checked);
 }
 function buttons(){
  $('kw-paid-wrap').hidden=!paid();
  $('kw-platform-wrap').hidden=provider()!=='keywordtool';
  drawLookup();
  $('kw-check-sources').disabled=sync.loading||sync.checking;
  const reloadButton=$('kw-reload-planner');
  reloadButton.hidden=provider()!==plannerWeb||!Object.hasOwn(localPlannerGuide,sync.plannerConfig);
  reloadButton.disabled=sync.loading||sync.checking;
  $('kw-load').disabled=sync.loading;
  $('kw-discovery').disabled=sync.loading;
  $('kw-session-open').disabled=sync.loading;
  $('kw-session-save').disabled=!sync.reports.some(r=>r.provider!=='youtube');
  tabKeep.disabled=!tabAvailable||sync.loading||$('kw-session-save').disabled;
  for(const id of ['kw-tab-restore','kw-tab-discard']){
   $(id).hidden=tabText===null;$(id).disabled=sync.loading;
  }
  const scope=$('kw-planner-scope');
  scope.hidden=!isPlanner(provider());
  scope.textContent='Phạm vi Google Search · Hoa Kỳ · tiếng Anh.';
  const setup=$('kw-planner-setup');
  const reload=' Bấm Nạp lại tệp phiên Google sau khi lưu tệp.';
  const hint=Object.hasOwn(localPlannerGuide,sync.plannerConfig)?localPlannerGuide[sync.plannerConfig]+reload:'';
  const recovery=sync.plannerConfig?
   'Google đã từ chối tệp đang nạp. Thay tệp bằng phiên mới, bấm Nạp lại tệp phiên Google rồi tra một từ khóa để xác nhận.':
   'Cập nhật phiên Google Ads trong cấu hình của máy chủ rồi tra một từ khóa để xác nhận.';
  setup.textContent=sync.flags[plannerWeb]?(sync.plannerRead==='rejected'?recovery:''):
   hint;
  setup.hidden=provider()!==plannerWeb||sync.checking||sync.sourceError||!setup.textContent;
 }
 async function request(url,body,method=body?'POST':'GET'){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),30000);
  try{
   const r=await fetch(url,{method,credentials:'same-origin',cache:'no-store',signal:ctrl.signal,...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
   let result;try{result=await r.json();}catch{fail('Không nhận được dữ liệu máy chủ.');}
   const configRead=url===capabilitiesPath||url===plannerReloadPath;
   const plannerQuery=body?.provider===plannerWeb;
   if(plannerQuery||configRead){
    plannerWait.update(r.headers,result);
    const config=r.headers.get('x-onelab-planner-config');
    if(configRead||config)sync.plannerConfig=config;
    if(plannerQuery&&config&&config!=='loaded')sync.flags[plannerWeb]=false;
    sync.plannerHealth=r.headers.get('x-onelab-planner-status');
    sync.plannerVerifiedAt=root.Lab.plannerVerificationTime(r.headers);
   }
   if(!r.ok){
    const code=result?.error;
    const details=body?.provider===plannerWeb&&code==='provider_auth_failed'?'Google đã từ chối phiên Keyword Planner. Các báo cáo đã mở vẫn dùng được.':null;
    const error=new Error(details||root.Lab.researchRetryMessage(result)||notices[code]||'Không thực hiện được yêu cầu. Không có lần gọi tự động thứ hai.');
    error.code=code;
    throw error;
   }
   return result;
  }catch(e){if(e?.name==='AbortError')fail('Yêu cầu quá thời gian; không thử lại tự động. Nguồn có thể đã ghi nhận lượt gọi.');throw e;}
  finally{clearTimeout(timer);}
 }
 function renderCapabilities(){
  const screen=$('kw-cap');
  if(sync.sourceError){screen.textContent='Chưa đọc được cấu hình nguồn. Anh vẫn có thể nhập CSV.';return;}
  screen.innerHTML=sources.map(k=>{
   const enabled=sync.flags[k]===true;
   const web=k===plannerWeb;
   const invalid=web&&!enabled&&sync.plannerConfig!=='missing'&&Object.hasOwn(localPlannerGuide,sync.plannerConfig);
   const status=enabled?(web&&sync.plannerRead==='rejected'?'Google từ chối phiên ở lần tra trước':
    web&&sync.plannerRead==='accepted'?'Google đã trả kết quả ở lần tra trước':
    web?'đã cấu hình, chờ lượt tra xác nhận':'đã cấu hình'):
    invalid?'cần kiểm tra tệp phiên':'chưa kết nối';
   const warning=invalid||(web&&sync.plannerRead==='rejected');
   const verified=web&&enabled&&['accepted','rejected'].includes(sync.plannerRead)&&sync.plannerVerifiedAt;
   return '<span class="'+(warning?'warn':enabled&&(!web||sync.plannerRead==='accepted')?'on':'')+'">'+esc(label[k])+': '+status+
    (verified?' · '+esc(verified):'')+'</span>';
  }).join('');
 }
 async function capabilities(initial=false,reloadPlanner=false){
  if(sync.checking||sync.loading)return;
  sync.checking=true;
  $('kw-cap').textContent=reloadPlanner?'Đang đọc lại tệp phiên Google…':'Đang kiểm tra cấu hình nguồn…';
  buttons();
  try{
   const raw=reloadPlanner?await request(plannerReloadPath,undefined,'POST'):await request(capabilitiesPath);
   sync.flags=Object.fromEntries(sources.map(k=>[k,raw?.[k]===true]));
   sync.sourceError=false;
   if(['accepted','rejected','unverified'].includes(sync.plannerHealth))sync.plannerRead=sync.plannerHealth;
   else if(reloadPlanner||!sync.flags[plannerWeb])sync.plannerRead=null;
   if(reloadPlanner)message(sync.plannerRead==='rejected'?'Tệp đang nạp vẫn là phiên Google đã từ chối. Hãy lưu một tệp phiên mới.':
    sync.flags[plannerWeb]?'Đã nạp tệp phiên Google. Bấm Tra cứu để xác nhận phiên với Google Ads.':'Chưa nạp được tệp phiên. Xem hướng dẫn bên dưới mục Nguồn.');
   const first=sources.find(k=>sync.flags[k]);
   if(first&&initial&&!sync.sourceTouched)$('kw-provider').value=first;
  }catch{sync.sourceError=true;sync.flags={};if(reloadPlanner)message('Chưa đọc được tệp phiên từ OneLab trên máy.');}
  finally{sync.checking=false;renderCapabilities();buttons();}
 }
 function setReport(report){
  report.id=String(++sync.seq);
  const previous=sync.reports.findIndex(loaded=>loaded.reportId===report.reportId);
  const removed=previous<0?[]:sync.reports.splice(previous,1);
  sync.reports.unshift(report);
  removed.push(...sync.reports.splice(reportLimit));
  for(const prev of removed)for(let i=0;i<prev.rows.length;i++)sync.chosen.delete(prev.id+':'+i);
  selectReport(report.id,{filter:'',intent:'',group:''});buttons();
  queueTabSave();
 }
 function selectReport(id,view){
  const menu=$('kw-view');
  menu.innerHTML=sync.reports.map(r=>'<option value="'+r.id+'">'+esc(label[r.provider]+' · '+(r.keyword||'tệp nhập')+(r.platform?' · '+platforms[r.platform]:'')+' · #'+r.id)+'</option>').join('');
  menu.value=id;$('kw-filter').value=view.filter;$('kw-intent').value=view.intent;$('kw-group').value=view.group;
  render();
 }
 function currentSession(){
  const refs=new Map([...sync.chosen].map(([key,{report}])=>[key,{reportId:report.reportId,index:Number(key.split(':')[1])}]));
  const panel=$('kw-month-comparison'),left=refs.get($('kw-month-left').value),right=refs.get($('kw-month-right').value);
  return keywordSession(sync.reports,[...refs.values()],{reportId:displayedReport()?.reportId,filter:$('kw-filter').value,
   intent:$('kw-intent').value,group:$('kw-group').value,
   ...(!panel.hidden&&left&&right?{monthComparison:{left,right,open:panel.open}}:{})});
 }
 function openSession(opened,source){
  if(sync.reports.length&&!confirm('Mở '+opened.reports.length+' báo cáo sẽ thay phiên hiện tại. Tiếp tục?'))return false;
  sync.seq=opened.reports.length;
  sync.reports=opened.reports.map((r,i)=>({...r,id:String(sync.seq-i)}));
  const byId=new Map(sync.reports.map(r=>[r.reportId,r]));
  sync.chosen=new Map(opened.selected.map(({reportId,index})=>{
   const report=byId.get(reportId);return [report.id+':'+index,{report,row:report.rows[index]}];
  }));
  const panel=$('kw-month-comparison');
  panel.open=false;
  for(const id of ['kw-month-left','kw-month-right'])$(id).replaceChildren();
  selectReport(byId.get(opened.view.reportId).id,opened.view);
  const compared=opened.view.monthComparison;
  if(compared){
   const key=ref=>byId.get(ref.reportId).id+':'+ref.index;
   $('kw-month-left').value=key(compared.left);
   $('kw-month-right').value=key(compared.right);
   panel.open=compared.open;
   renderMonthComparison();
  }
  message('Đã mở '+sync.reports.length+' báo cáo và '+sync.chosen.size+' từ khóa đã chọn '+source+'.');
  $('kw-results-title').focus({preventScroll:true});
  return true;
 }
 function tabStatus(text){
  const note=$('kw-tab-status');note.textContent=text;note.hidden=!text;
 }
 function saveTab(){
  clearTimeout(tabTimer);tabTimer=null;
  if(!tabKeep.checked||!sync.reports.some(r=>r.provider!=='youtube'))return;
  try{
   const stored=root.sessionStorage.getItem(tabKey);
   if(stored!==tabText){
    tabText=stored;tabKeep.checked=false;
    tabStatus('Bản lưu trong tab đã thay đổi. Mở lại bản lưu trước khi tiếp tục tự lưu.');
   }else{
    const data=currentSession(),next=JSON.stringify(data);
    if(new Blob([next]).size>sessionBytes)fail('Phiên vượt giới hạn lưu.');
    root.sessionStorage.setItem(tabKey,next);tabText=next;
    tabStatus('Đã giữ '+data.reports.length+' báo cáo trong tab.');
   }
  }catch{
   tabKeep.checked=false;
   tabStatus('Trình duyệt chưa lưu được phiên trong tab. Anh có thể tải phiên JSON.');
  }
  buttons();
 }
 function queueTabSave(){
  if(!tabKeep.checked)return;
  clearTimeout(tabTimer);tabTimer=setTimeout(saveTab,250);
 }
 function discardTab(){
  try{
   const stored=root.sessionStorage.getItem(tabKey);
   clearTimeout(tabTimer);tabTimer=null;tabKeep.checked=false;
   if(stored!==tabText){
    tabText=stored;tabStatus(stored===null?'Bản lưu trong tab đã được bỏ.':'Bản lưu trong tab đã thay đổi. Bấm Bỏ bản lưu lần nữa nếu muốn xóa bản hiện tại.');
   }else{
    root.sessionStorage.removeItem(tabKey);tabText=null;tabStatus('Đã bỏ bản lưu trong tab.');
   }
  }catch{tabStatus('Chưa bỏ được bản lưu trong tab.');}
  buttons();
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
  const options=[...sync.chosen].filter(([,entry])=>plannerComparisonSeries(entry).some(p=>p.volume!==null));
  const panel=$('kw-month-comparison'),left=$('kw-month-left'),right=$('kw-month-right');
  panel.hidden=options.length<2;
  const previous=[left.value,right.value];
  for(const select of [left,right])select.replaceChildren(...options.map(([id,{row,report}])=>{
   const option=document.createElement('option');
   option.value=id;
   const read=report.runAt?report.runAt.slice(0,10)+' '+report.runAt.slice(11,19)+' UTC':'Chưa rõ ngày đọc';
   option.textContent=row.keyword+' · '+label[report.provider]+' · '+read+' · #'+report.id;
   return option;
  }));
  if(panel.hidden){panel.open=false;return;}
  const ids=options.map(([id])=>id);
  left.value=ids.includes(previous[0])?previous[0]:ids.find(id=>id!==previous[1]);
  right.value=ids.includes(previous[1])&&previous[1]!==left.value?previous[1]:ids.find(id=>id!==left.value);
  renderMonthComparison();
 }
 function renderMonthComparison(changed){
  const left=$('kw-month-left'),right=$('kw-month-right');
  if(left.value===right.value){
   const other=changed===left?right:left;
   other.value=[...other.options].find(option=>option.value!==left.value).value;
  }
  const a=sync.chosen.get(left.value),b=sync.chosen.get(right.value);
  if(!a||!b)return;
  const rows=comparePlannerMonths(a,b);
  const {paired,averages,shifts}=summarizePlannerMonths(rows);
  const extra=[a,b].some(e=>e.row.plannerMatch==='close_variant')?' Báo cáo lịch sử có gộp biến thể gần.':'';
  $('kw-month-scope').textContent='Google Search · Hoa Kỳ · tiếng Anh. '+(rows.length?
   paired+'/'+rows.length+' tháng có số ở cả hai dòng. Dấu — là thiếu số.':'Hai dòng chưa có tháng đã kết thúc trùng kỳ.')+extra;
  const names=$('kw-month-names');
  names.hidden=!rows.length;
  $('kw-month-name-left').textContent=a.row.keyword;
  $('kw-month-name-right').textContent=b.row.keyword;
  const summary=$('kw-month-summary'),axis=$('kw-month-scale');
  summary.hidden=!rows.length;
  const averagesText=averages?'Trung bình trên '+paired+' tháng cùng có số · A '+num(averages.left)+' · B '+num(averages.right)+' lượt tìm/tháng.':
   'Cần ít nhất 3 tháng cùng có số để tính trung bình so sánh.';
  const shownShift=change=>change?(change.ratio>0?'+':'')+pct(change.ratio):'nền dưới 10 lượt/tháng';
  const shiftText=shifts.left||shifts.right?'3 tháng cuối so 3 tháng trước ('+(shifts.left??shifts.right).span+') · A '+
   shownShift(shifts.left)+' · B '+shownShift(shifts.right)+'.':
   'Thay đổi theo kỳ cần 6 tháng liền nhau có đủ số và trung bình 3 tháng đầu tối thiểu 10 lượt/tháng.';
  $('kw-month-average').textContent=averagesText;
  $('kw-month-shift').textContent=shiftText;
  const samePhrase=Opportunity.sameKeyword(a.row.keyword,b.row.keyword);
  $('kw-month-match').hidden=!rows.length||!samePhrase;
  $('kw-month-export').disabled=!rows.length;
  const scale=Math.max(0,...rows.flatMap(row=>[row.left??0,row.right??0]));
  axis.hidden=!scale;
  axis.textContent='Thanh trong bảng dùng chung thang từ 0 đến '+num(scale)+' lượt tìm.';
  function monthCell(value,side){
   return '<td>'+num(value)+(scale&&value!==null?'<span class="kw-month-bar kw-month-bar--'+side+
    '" style="--bar-width:'+value/scale*100+'%" aria-hidden="true"></span>':'')+'</td>';
  }
  const delta=row=>{
   const change=plannerMonthDifference(row);
   return (change>0?'+':'')+num(change);
  };
  $('kw-month-table').innerHTML=rows.length?'<table aria-label="Lượt tìm của hai dòng theo tháng"><thead><tr><th scope="col">Tháng</th><th scope="col">Dòng A</th><th scope="col">Dòng B</th>'+
   (samePhrase?'<th scope="col">B trừ A</th>':'')+'</tr></thead><tbody>'+
   rows.map(row=>'<tr><th scope="row">'+esc(row.month)+'</th>'+monthCell(row.left,'a')+monthCell(row.right,'b')+
    (samePhrase?'<td>'+delta(row)+'</td>':'')+'</tr>').join('')+'</tbody></table>':'';
 }
 function render(){
  const report=displayedReport();
  if(!report)return;
  $('kw-workbench').hidden=false;
  const planner=isPlanner(report.provider);
  $('kw-discovery-tools').hidden=!plannerDiscoveryForReport(report);
  $('kw-discovery-status').textContent='';
  $('kw-context').textContent=label[report.provider]+(report.keyword?' · Tra “'+report.keyword+'”':'')+' · '+report.rows.length+' kết quả · '+
   (report.market==='US'?'Mỹ':report.market==='US-viewable'?'Video xem được tại Mỹ':'địa lý chưa xác nhận')+
   (planner?' · Google Search · tiếng Anh':report.platform?' · '+platforms[report.platform]:'')+
   (report.suggestionKind?' · '+variants[report.suggestionKind]:'')+(report.startDate&&report.endDate?' · kỳ '+report.startDate+' đến '+report.endDate:'')+
   (planner?' · Đọc ngày '+report.runAt.slice(0,10)+' UTC':'')+
   (report.costUsd!==null?' · chi phí nguồn: $'+n.format(report.costUsd):'');
  $('kw-limit').innerHTML=report.limits.length?'<ul>'+report.limits.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'';
  const vids=$('kw-videos');
  const table=$('kw-table');
  $('kw-opportunity-notice').textContent='';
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
  else table.innerHTML='<table'+(planner?' class="kw-planner-table"':'')+'><caption>Cùng nguồn mới so sánh. Dấu — là chưa có dữ liệu.</caption><thead><tr><th>Chọn</th><th>Keyword</th><th>Ý định dự đoán</th>'+
    (planner?'<th>Volume/tháng</th>'+(report.provider===plannerWeb?'<th>Mã cạnh tranh Ads</th>':''):
     market?'<th>Volume/tháng</th><th>CPC</th><th>Cạnh tranh Ads</th>':'<th>Click</th><th>Impression</th><th>CTR</th><th>Vị trí TB</th>')+
    '</tr></thead><tbody>'+rows.map(({row,idx})=>{
     const id=report.id+':'+idx;
     const openMonth=report.provider===plannerHistory?report.runAt.slice(0,7):'';
     const monthly=row.monthly?.slice(-4).map(x=>esc(x.month)+(x.month===openMonth?' (chưa kết thúc)':'')+': '+num(x.volume)).join(' · ')??'';
     const series=report.provider===plannerWeb&&row.monthly.length>4?'<details class="monthly"><summary>Xem '+row.monthly.length+' tháng</summary><ul>'+
      row.monthly.map(x=>'<li>'+esc(x.month)+' · '+num(x.volume)+'</li>').join('')+'</ul></details>':'';
     const shift=monthlyShift(row.monthly,openMonth);
     const draft=report.provider===plannerWeb&&plannerIdeaForRow(report,idx)?'<button type="button" class="text kw-row-draft" data-draft-row="'+idx+
      '" aria-label="Mở hồ sơ nháp cho '+esc(row.keyword)+' trong tab mới">Mở hồ sơ nháp</button>':'';
     return '<tr><td><input type="checkbox" data-key="'+id+'" aria-label="Chọn '+esc(row.keyword)+'" '+(sync.chosen.has(id)?'checked':'')+'></td><td><strong>'+esc(row.keyword)+'</strong>'+
      (row.plannerMatch?'<div class="note">'+plannerLabels[row.plannerMatch]+'</div>':'')+
      (monthly?'<div class="monthly">'+monthly+'</div>':'')+(shift?'<div class="monthly">3 tháng cuối so 3 tháng trước: '+pct(shift.ratio)+' · '+esc(shift.span)+'</div>':'')+series+draft+'</td><td>'+esc(lex[row.intent])+'<div class="note">'+esc(buckets[row.cluster])+'</div>'+'</td>'+
      (planner?'<td>'+shownVolume(row)+'</td>'+(report.provider===plannerWeb?'<td>'+esc(row.competition||'—')+'</td>':''):
       market?'<td>'+shownVolume(row)+'</td><td>'+num(row.cpc)+(row.cpc!==null&&row.currency?' '+esc(row.currency):'')+'</td><td>'+esc(row.competition||'—')+(row.competitionIndex!==null?' · '+num(row.competitionIndex)+'/100':'')+'</td>':
       '<td>'+num(row.clicks)+'</td><td>'+num(row.impressions)+'</td><td>'+pct(row.ctr)+'</td><td>'+num(row.position)+'</td>')+'</tr>';
    }).join('')+'</tbody></table>';
  drawCount();
 }
 $('kw-provider').addEventListener('change',()=>{sync.sourceTouched=true;$('kw-paid').checked=false;buttons();});
 $('kw-check-sources').addEventListener('click',()=>void capabilities());
 $('kw-reload-planner').addEventListener('click',()=>void capabilities(false,true));
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&sync.plannerConfig!==null)void capabilities();
 });
 $('kw-paid').addEventListener('change',buttons);
 $('kw-platform').addEventListener('change',()=>{updateKinds();$('kw-paid').checked=false;buttons();});
 $('kw-kind').addEventListener('change',()=>{$('kw-paid').checked=false;buttons();});
 $('kw-seed').addEventListener('input',()=>{if($('kw-paid').checked){$('kw-paid').checked=false;buttons();}});
 updateKinds();buttons();
 $('kw-query').addEventListener('submit',async ev=>{
  ev.preventDefault();if(sync.loading||sync.checking)return;
  const p=provider(),keyword=normalizeTerm($('kw-seed').value);
  if(!keyword||keyword.length>80){message('Nhập keyword tối đa 80 ký tự và không kèm dữ liệu nhạy cảm.');return;}
  if(!sync.flags[p]||plannerRejected()||(p===plannerWeb&&plannerWait.active())||(paid()&&!$('kw-paid').checked))return;
  const spend=paid();sync.loading=true;$('kw-paid').checked=false;buttons();message('Đang hỏi '+label[p]+'…');
  try{
   const opts=p==='keywordtool'?{platform:$('kw-platform').value,suggestionKind:$('kw-kind').value}:{};
   const data=await request('./api/research/query',{provider:p,keyword,...opts,...(spend?{acknowledgePaid:true}:{})});
   setReport(isPlanner(p)?normalizePlanner(data,p,keyword):normalize(data,p));
   if(p===plannerWeb){sync.plannerRead=sync.plannerHealth??'accepted';renderCapabilities();}
   message('Đã đọc kết quả. Không gọi thêm nguồn tự động.');
  }catch(e){
   if(p===plannerWeb&&e.code==='provider_auth_failed'){sync.plannerRead=sync.plannerHealth??'rejected';renderCapabilities();}
   if(p===plannerWeb&&e.code==='provider_not_configured'){sync.flags[plannerWeb]=false;sync.plannerRead=null;renderCapabilities();}
   message(p===plannerWeb&&e.code==='rate_limited'&&plannerWait.active()?'':e.message);
  }finally{sync.loading=false;buttons();}
 });
 function updateImport(){
  const format=$('kw-import').value;
  $('kw-import-platform-wrap').hidden=!['keywordtool_csv','keywordio_csv'].includes(format);
  $('kw-import-batch').hidden=format!==importedBatch;
  $('kw-import-csv').hidden=format===importedBatch;
  $('kw-load').textContent=format===importedBatch?'Đọc Batch Response trên thiết bị':'Đọc tệp trên thiết bị';
 }
 $('kw-import').addEventListener('change',updateImport);
 updateImport();
 const importFile=$('kw-file'),batchResponse=$('kw-batch-response');
 importFile.addEventListener('change',()=>{if(importFile.files.length&&$('kw-import').value===importedBatch)batchResponse.value='';});
 batchResponse.addEventListener('input',()=>{if(batchResponse.value)importFile.value='';});
 $('kw-load').addEventListener('click',async()=>{
  if(sync.loading)return;
  const file=importFile.files[0],format=$('kw-import').value,batch=format===importedBatch,pasted=batchResponse.value;
  if(!batch&&!file){message('Chọn tệp báo cáo trước.');return;}
  if(!batch&&file.size>1200000){message('Tệp vượt giới hạn 1,2 MB.');return;}
  const options=batch?[$('kw-batch-seed').value,$('kw-batch-date').value,$('kw-batch-scope').checked]:
   [format,$('kw-us').checked,$('kw-import-platform').value,{startDate:$('kw-start').value,endDate:$('kw-end').value}];
  sync.loading=true;buttons();
  try{
   const r=batch?importPlannerBatch(await Planner.capturedBatchText(file,pasted),...options):imported(csvText(await file.arrayBuffer()),...options);
   if(batch){
    if(importFile.files[0]===file)importFile.value='';
    if(batchResponse.value===pasted)batchResponse.value='';
   }
   setReport(r);message('Đã đọc '+r.rows.length+' dòng trên thiết bị, không tải lên máy chủ.');
  }
  catch(e){message(e.message);}
  finally{sync.loading=false;buttons();}
 });
 $('kw-session-open').addEventListener('click',()=>$('kw-session-file').click());
 $('kw-session-file').addEventListener('change',async()=>{
  const input=$('kw-session-file'),file=input.files[0];input.value='';
  if(!file||sync.loading)return;
  sync.loading=true;buttons();
  try{
   if(file.size>sessionBytes)fail('Tệp phiên vượt 16 MB.');
   if(openSession(readKeywordSession(await file.text()),'từ tệp'))queueTabSave();
  }catch(e){message(e.message);}
  finally{sync.loading=false;buttons();}
 });
 function download(name,file){
  const href=URL.createObjectURL(file);
  const a=document.createElement('a');a.href=href;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(href),1000);
 }
 function downloadJson(name,data,indent){
  const file=new Blob([JSON.stringify(data,null,indent)+'\n'],{type:'application/json'});
  if(file.size>sessionBytes)fail('Tệp phiên vượt 16 MB.');
  download(name,file);
 }
 $('kw-session-save').addEventListener('click',()=>{
  try{
   const data=currentSession();
   downloadJson('onelab-keyword-session.json',data);
   message('Đã tải phiên gồm '+data.reports.length+' báo cáo từ khóa.');
  }catch(e){message(e.message);}
 });
 tabKeep.addEventListener('change',()=>{
  if(!tabKeep.checked){discardTab();return;}
  if(tabText!==null&&!confirm('Thay bản lưu trong tab bằng phiên đang xem?')){tabKeep.checked=false;return;}
  saveTab();
 });
 $('kw-tab-discard').addEventListener('click',discardTab);
 $('kw-tab-restore').addEventListener('click',()=>{
  try{
   const stored=root.sessionStorage.getItem(tabKey);
   if(stored===null){tabText=null;tabStatus('Bản lưu trong tab đã được bỏ.');return;}
   if(openSession(readKeywordSession(stored),'từ bộ nhớ tab')){
    clearTimeout(tabTimer);tabTimer=null;tabText=stored;tabKeep.checked=true;
    tabStatus('Đã mở lại bản lưu. Các thay đổi sẽ được giữ trong tab.');
   }
  }catch(e){tabStatus(e.message);}
  finally{buttons();}
 });
 root.addEventListener('pagehide',()=>{if(tabTimer!==null)saveTab();});
 for(const id of ['kw-view','kw-filter','kw-intent','kw-group'])$(id).addEventListener(id==='kw-filter'?'input':'change',()=>{render();queueTabSave();});
 for(const id of ['kw-month-left','kw-month-right'])$(id).addEventListener('change',e=>{
  renderMonthComparison(e.currentTarget);queueTabSave();
 });
 $('kw-month-comparison').addEventListener('toggle',queueTabSave);
 root.addEventListener('pagehide',()=>{if(tabTimer!==null)saveTab();});
 $('kw-month-export').addEventListener('click',()=>{
  const a=sync.chosen.get($('kw-month-left').value),b=sync.chosen.get($('kw-month-right').value);
  const data=a&&b?plannerComparisonCsv(a,b):null;
  if(data)download('onelab-keyword-planner-months.csv',new Blob([data],{type:'text/csv;charset=utf-8'}));
 });
 $('kw-table').addEventListener('click',e=>{
  const button=e.target.closest('button[data-draft-row]');
  if(!button)return;
  const note=$('kw-opportunity-notice'),idea=plannerIdeaForRow(displayedReport(),Number(button.dataset.draftRow));
  if(!idea){note.textContent='Chưa chuyển được dữ kiện của dòng này.';return;}
  try{
   Opportunity.openDraft('planner-idea',idea);
   note.textContent='Đã mở hồ sơ nháp cho “'+idea.keyword+'” trong tab mới.';
  }catch(error){note.textContent=error.message;}
 });
 $('kw-discovery').addEventListener('click',()=>{
  const note=$('kw-discovery-status'),report=displayedReport(),payload=plannerDiscoveryForReport(report);
  if(!payload){note.textContent='Chưa có báo cáo Planner phù hợp để sàng lọc.';return;}
  try{
   const selected=[...sync.chosen.values()].filter(entry=>entry.report===report);
   Opportunity.openPlannerDiscovery(payload,selected.length===1?selected[0].row.keyword:undefined);
   note.textContent='Đã mở báo cáo trong tab Discovery mới.';
  }catch(error){note.textContent=error.message;}
 });
 $('kw-table').addEventListener('change',e=>{
  const box=e.target.closest('input[data-key]');if(!box)return;
  const [id,i]=box.dataset.key.split(':');
  const report=sync.reports.find(r=>r.id===id);
  if(!report?.rows[i])return;
  if(box.checked){
   if(sync.chosen.size>=selectionLimit){box.checked=false;message('Chọn tối đa 120 từ khóa mỗi lượt xuất.');return;}
   sync.chosen.set(box.dataset.key,{report,row:report.rows[i]});
  }else sync.chosen.delete(box.dataset.key);
  drawCount();
  queueTabSave();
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
  downloadJson('onelab-keywords.json',data,2);
  message('Mở Góc bán & trang sản phẩm, rồi nhập tệp onelab-keywords.json.');
 });
 function reportFromReading({capture:{report,readOn},receivedAt},savedId){
  const result=normalizePlanner(report,plannerWeb,report.keyword,report.captureOrigin?readOn+'T00:00:00.000Z':receivedAt);
  if(savedId)result.reportId=savedId;
  return result;
 }
 function showPlannerReadings(readings,selectedKeywords,compare,savedIds=[]){
  const reports=readings.map((reading,index)=>reportFromReading(reading,savedIds[index]));
  const selected=reports.flatMap(report=>selectedKeywords.map(keyword=>{
   const index=report.rows.findIndex(row=>Opportunity.sameKeyword(row.keyword,keyword)&&(!compare||row.monthly?.some(point=>point.volume!==null)));
   if(index<0)throw Error('invalid_planner_evidence');
   return {report,row:report.rows[index],index};
  }));
  $('kw-seed').value=reports.at(-1).keyword;$('kw-provider').value=plannerWeb;sync.sourceTouched=true;
  reports.forEach(setReport);
  if(selected.length){
   for(const {report,row,index} of selected)sync.chosen.set(report.id+':'+index,{report,row});
   render();queueTabSave();
  }
  if(compare){
   $('kw-month-left').value=selected[0].report.id+':'+selected[0].index;
   $('kw-month-right').value=selected[1].report.id+':'+selected[1].index;
   renderMonthComparison();
   const panel=$('kw-month-comparison');panel.open=true;panel.querySelector('summary').focus();
   queueTabSave();
  }
 }
 async function openSavedPlannerComparison(firstId,secondId,keyword){
  message('Đang đọc hai báo cáo đã lưu…');
  try{
   if(firstId===secondId||![firstId,secondId].every(id=>/^[a-f0-9]{64}$/.test(id)))throw Error('invalid_saved_report');
   const [first,second]=await Promise.all([firstId,secondId].map(id=>request('./api/planner-reports/'+id)));
   const {earlier,later,terms}=Opportunity.compareSavedPlannerReports(first,second,time().slice(0,10));
   const term=keyword?terms.find(term=>Opportunity.sameKeyword(term.keyword,keyword)):terms[0];
   if(!term){message('Cụm từ trong liên kết không có tháng đủ số ở cả hai báo cáo.');return;}
   const firstIsEarlier=first.capture.readOn===earlier.capture.readOn&&first.receivedAt===earlier.receivedAt;
   const savedIds=firstIsEarlier?[firstId,secondId]:[secondId,firstId];
   showPlannerReadings([earlier,later],[term.keyword],true,savedIds);
   message('Đã mở hai báo cáo từ thư viện Keyword Planner để so sánh theo tháng.');
  }catch(error){
   message(error.code==='not_found'?'Ít nhất một báo cáo đã bị xóa hoặc không có trong workspace này.':
    error.code==='sign_in_required'?'Đăng nhập workspace để mở hai báo cáo đã lưu.':'Chưa mở được cặp báo cáo để đối chiếu.');
  }
 }
 async function openSavedPlannerReport(id,position,keyword){
  message('Đang đọc báo cáo đã lưu…');
  try{
   if(!/^[a-f0-9]{64}$/.test(id))throw Error('invalid_saved_report');
   const saved=Opportunity.readPlannerWorkbench(await request('./api/planner-reports/'+id),time().slice(0,10));
   const sourceRows=saved.capture.report.rows;
   const target=/^[0-9]$/.test(position??'')?sourceRows[Number(position)]:
    keyword?sourceRows.find(row=>Opportunity.sameKeyword(row.keyword,keyword)):null;
   const index=target?sourceRows.filter(row=>normalizeTerm(row.keyword)).indexOf(target):-1;
   const report=reportFromReading(saved,id);
   $('kw-seed').value=report.keyword;$('kw-provider').value=plannerWeb;sync.sourceTouched=true;
   setReport(report);
   if(index>=0){
    sync.chosen.set(report.id+':'+index,{report,row:report.rows[index]});
    render();queueTabSave();
   }
   message('Đã mở báo cáo từ thư viện Keyword Planner.');
   $('kw-results-title').focus();
  }catch(error){
   message(error.code==='not_found'?'Báo cáo đã bị xóa hoặc không có trong workspace này.':
    error.code==='sign_in_required'?'Đăng nhập workspace để mở báo cáo đã lưu.':'Chưa mở được báo cáo đã lưu trong thư viện.');
  }
 }
 const comparingHome=location.hash==='#planner-compare';
 if(comparingHome||location.hash==='#planner-report'){
  history.replaceState(null,'',location.pathname+location.search);
  try{
   const raw=sessionStorage.getItem(Opportunity.plannerWorkbenchHandoffKey);
   sessionStorage.removeItem(Opportunity.plannerWorkbenchHandoffKey);
   if(!raw||raw.length>(comparingHome?65536:32768))throw Error('invalid_planner_evidence');
   const today=time().slice(0,10),payload=JSON.parse(raw);
   let readings,selectedKeywords;
   if(comparingHome){
    const {earlier,later,keyword}=Opportunity.readPlannerWorkbenchComparison(payload,today);
    readings=[earlier,later];
    selectedKeywords=[keyword??later.capture.report.keyword];
   }else{
    const {focusKeyword,selectedKeywords:marks,...rawReading}=payload;
    const reading=Opportunity.readPlannerWorkbench(rawReading,today);
    readings=[reading];
    selectedKeywords=Opportunity.plannerHandoffSelection(reading.capture.report,marks);
    const focus=Opportunity.plannerHandoffKeyword(reading.capture.report,focusKeyword);
    if(focus&&!selectedKeywords.length)selectedKeywords=[focus];
   }
   showPlannerReadings(readings,selectedKeywords,comparingHome);
   if(comparingHome){
    message('Đã mở hai lượt tra từ trang chính để so sánh theo tháng.');
   }else{
    message('Đã mở kết quả Google Ads từ trang chính.'+(selectedKeywords.length===1?' Đã chọn “'+selectedKeywords[0]+'”.':
     selectedKeywords.length?' Đã chọn '+selectedKeywords.length+' cụm.':''));
    ($('kw-table').querySelector('input:checked')??$('kw-results-title')).focus();
   }
  }catch{message('Chưa mở được báo cáo từ trang chính. Quay lại tab OneLab để mở kết quả đang xem.');}
 }
 const params=new URLSearchParams(location.hash.slice(1)), seed=normalizeTerm(params.get('seed'));
 const savedPlanner=params.get('savedPlanner');
 if(params.has('plannerA')||params.has('plannerB')){
  $('kw-provider').value=plannerWeb;sync.sourceTouched=true;
  void openSavedPlannerComparison(params.get('plannerA'),params.get('plannerB'),params.get('keyword'));
 }else if(savedPlanner!==null){
  $('kw-provider').value=plannerWeb;sync.sourceTouched=true;
  void openSavedPlannerReport(savedPlanner,params.get('row'),params.get('keyword'));
 }
 if(seed)$('kw-seed').value=seed.slice(0,80);
 if(params.get('source')===plannerWeb){$('kw-provider').value=plannerWeb;sync.sourceTouched=true;}
 if(!tabAvailable)tabStatus('Trình duyệt chưa cho phép lưu trong tab. Anh vẫn có thể dùng tệp JSON.');
 else if(tabText!==null)tabStatus('Có bản lưu trong tab. Bấm Mở bản lưu để tiếp tục phiên trước.');
 void capabilities(true);
}
if(typeof module!=='undefined')module.exports={normalize,normalizePlanner,imported,importPlannerBatch,exportRows,keywordSession,readKeywordSession,plannerIdeaForRow,plannerDiscoveryForReport,metric,intent,csvText,cluster,monthlyShift,comparePlannerMonths,plannerComparisonCsv,summarizePlannerMonths};else { root.OneLabPlanner=Object.freeze({imported,csvText}); if(document.getElementById('kw-seed'))browser(); }
})(globalThis);

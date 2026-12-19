/* Shared by the opportunity workbench and its authenticated API. */
((root)=>{
'use strict';
const DAY=86400000, version='opportunity-v1',logicVersion='opportunity-cost-v3';
const limits={title:100,segment:180,problem:600,keyword:80,hypothesis:650,alternative:220,gap:460,quoteLabel:160,supplierSku:90,variantSpec:220,
 metric:140,unit:40,protocol:600,observedNote:490,pauseNote:360};
const amounts=['price','landed','fees','returns','handling'];
const costKeys=['samplePrice','sampleShip','unitPrice','orderShip','importCost'];
const costDefaults=()=>({samplePrice:null,sampleShip:null,tiers:[],unitPrice:null,orderShip:null,importCost:null,zip:'',proof:'',confirmed:false});
const numbers=[...amounts,'days','maxDays','margin','target','observed'];
const dates=['quoteDate','planDate','resultDate'];
const defaults=()=>({version,market:'US',...Object.fromEntries(Object.keys(limits).map(k=>[k,''])),
 ...Object.fromEntries(numbers.map(k=>[k,null])),...Object.fromEntries(dates.map(k=>[k,''])),
 alternativeUrl:'',quoteUrl:'',alternativeDate:'',direction:'atMost',status:'open',observations:[],retailComparisons:[],supplierQuotes:[],plannerEvidence:null,discoveryEvidence:null,
 offerCosts:costDefaults(),margin:20,maxDays:10});
const kinds=['signal','pain','context','counter','counterResolved'];
const validId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
const matchKeys=(value,keys)=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const day=value=>{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return NaN;
 const n=Date.parse(value);
 return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===value?n:NaN;
};
const unsafe=/(?:github_pat_|gh[pousr]_|shp(?:at|ca|pa|ss|ua|ka)_|sk-(?:proj-)?[a-z0-9_-]{16}|bearer\s+\S{8}|-----BEGIN [A-Z ]*PRIVATE KEY|(?:access[_-]?token|api[_-]?key|client[_-]?secret|password|signature|token)\s*[=:]|[\w.+-]+@[a-z\d.-]+\.[a-z]{2,})/i;
const phone=/(?:^|[^\d])(?:\+?\d[ .()\-]*){9,15}(?:$|[^\d])/;
function plain(value,max){
 return typeof value==='string'&&value.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)&&!unsafe.test(value)&&!phone.test(value);
}
function supplierQuoteRequest({product,specification,zip,reference}){
 const line=value=>typeof value==='string'?value.trim().replace(/\s+/g,' '):'';
 const name=line(product),variant=line(specification),destination=line(zip);
 if(!name||!variant||!/^\d{5}$/.test(destination))return '';
 const sku=typeof reference==='string'&&/^[a-z\d_-]{1,48}$/i.test(reference)?'\nOur reference: '+reference:'';
 return `Hello, could you provide an itemized quote in USD for a small US pilot?

Product: ${name}
Exact specification: ${variant}
Destination: US ZIP ${destination}${sku}

1. One unit shipped directly to a customer at this ZIP. Confirm the exact configuration and your variant SKU. List item price, packaging, tracked shipping, duties, taxes and any other fees, plus the total delivered cost. State which charges are included and which the customer may need to pay on delivery.
2. Quote one sample, 10 units and 50 units separately. Confirm the sample matches the specification, and list the item and delivery costs for each quantity. State your minimum order quantity and current availability.
3. For single-unit orders, state ship-from location, carrier, tracking and time to dispatch, plus typical and maximum transit times. Confirm whether you can fulfill recurring single-unit orders.
4. Describe your quality checks and your terms for cancellation, damaged or incorrect items, lost parcels and returns. Include claim deadlines, evidence required and who pays for replacement or return shipping.
5. Share any product documents available for this exact variant. Confirm whether we can use your product photos and videos in our store and ads.

Thank you.`;
}
function reference(value){
 if(typeof value!=='string'||!value||value.length>350||/[\s\\]/.test(value)||unsafe.test(value))return null;
 try{
  const u=new URL(value);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||
     !/^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,63}$/i.test(u.hostname)||
     /(?:^|\.)(?:localhost|local|test|internal|invalid)$/i.test(u.hostname))return null;
  const question=/^\/questions\/(\d+)(?:\/.*)?$/.exec(u.pathname);
  const isSE=/^(?:[a-z0-9-]+\.)?stackexchange\.com$/.test(u.hostname);
  // Canonicalize title slugs on Stack Exchange to avoid counting alternate links twice.
  if(question&&isSE)u.pathname='/questions/'+question[1];
  if(u.pathname.length>1)u.pathname=u.pathname.replace(/\/+$/,'');
  return u.href;
 }catch{return null;}
}
function observationReference(value){
 const watch=typeof value==='string'&&/^https:\/\/(?:www\.|m\.)?facebook\.com\/watch\/?\?v=(\d{1,32})$/.exec(value);
 return watch?'https://www.facebook.com/watch?v='+watch[1]:reference(value);
}
const retailRules={
 'www.walmart.com':[/^\/ip\/(?:[a-z0-9-]+\/)?(\d{4,16})$/i,'Walmart'],
 'business.walmart.com':[/^\/ip\/(?:[a-z0-9-]+\/)?(\d{4,16})$/i,'Walmart Business'],
 'www.target.com':[/^\/p\/[a-z0-9-]+\/(?:-\/)?A-(\d{5,14})$/i,'Target'],
 'www.homedepot.com':[/^\/p\/[a-z0-9-]+\/(\d{7,14})$/i,'Home Depot'],
 'shop.tiktok.com':[/^\/us\/pdp\/(?:[a-z0-9-]+\/)?(\d{5,32})$/i,'TikTok Shop US']
};
function retailReference(value){
 const url=reference(value);
 if(!url)return null;
 const u=new URL(url),rule=Object.hasOwn(retailRules,u.hostname)?retailRules[u.hostname]:null;
 const match=rule?.[0].exec(u.pathname);
 if(!match)return null;
 const merchant=rule[1];
 if(merchant.startsWith('Walmart'))u.pathname='/ip/'+match[1];
 if(merchant==='Target')u.pathname='/p/-/A-'+match[1];
 return {url:u.href,merchant};
}
function tiktokShopProductLink(value,id){
 if(typeof value!=='string'||value.length>1000||typeof id!=='string'||!/^\d{5,32}$/.test(id))return '';
 try{
  const url=new URL(value);
  if(url.origin!=='https://shop.tiktok.com'||url.username||url.password)return '';
  const path=url.pathname.replace(/\/$/,'');
  const product=retailRules['shop.tiktok.com'][0].exec(path);
  if(product?.[1]===id)return url.origin+path;
  const regions=url.searchParams.getAll('region');
  if(path==='/view/product/'+id&&regions.length===1&&regions[0]==='US')
   return url.origin+path+'?region=US&local=en';
 }catch{return '';}
 return '';
}
const retailLimit=8;
const retailAvailability={unknown:'Chưa ghi nhận',in_stock:'Trang báo còn hàng',out_of_stock:'Trang báo hết hàng'};
function retailComparisons(rows,today){
 if(!Array.isArray(rows)||rows.length>retailLimit)throw Error('invalid_retail_comparison');
 const seen=new Set();
 return rows.map(row=>{
  if(!matchKeys(row,['url','title','variant','pack','priceUsd','date','availability'])||
     !plain(row.title,140)||!row.title.trim()||!plain(row.variant,180)||!row.variant.trim()||
     !Number.isInteger(row.pack)||row.pack<1||row.pack>1000||!usd(row.priceUsd)||
     !(day(row.date)<=day(today))||typeof row.availability!=='string'||!Object.hasOwn(retailAvailability,row.availability))throw Error('invalid_retail_comparison');
  const ref=retailReference(row.url);
  if(!ref)throw Error('invalid_retail_link');
  const u=new URL(ref.url),key=u.hostname+':'+u.pathname.split('/').at(-1)+'|'+row.date;
  if(seen.has(key))throw Error('duplicate_retail_comparison');
  seen.add(key);
  return {...row,url:ref.url,title:row.title.trim(),variant:row.variant.trim()};
 });
}
function retailComparisonSignature(rows){
 const ordered=[...rows].sort((a,b)=>{
  const left=a.url+'|'+a.date,right=b.url+'|'+b.date;
  return left<right?-1:left>right?1:0;
 });
 return JSON.stringify(ordered.map(row=>[row.url,row.date,row.title,row.variant,row.pack,row.priceUsd,row.availability]));
}
async function retailComparisonDigest(rows){
 return rows?.length?digestSignature(retailComparisonSignature(rows)):null;
}
function catalogObservation(value,today){
 if(!matchKeys(value,['id','version','readOn'])||typeof value.id!=='string'||!/^\d{1,8}$/.test(value.id)||
    !(day(value.version)<=day(value.readOn)&&day(value.readOn)<=day(today)))return null;
 return {kind:'signal',date:value.readOn,url:'https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt',
  note:'Nhóm Google Merchant '+value.id+' · danh mục en-US, phiên bản '+value.version+'. Dùng làm đầu mối để kiểm chứng sản phẩm.'};
}
const plannerIdeaHandoffKey='onelab.planner-idea-handoff.v1';
const discoveryHandoffKey='onelab.discovery-opportunity-handoff.v1';
const plannerDiscoveryHandoffKey='onelab.planner-discovery-handoff.v1';
const plannerWorkbenchHandoffKey='onelab.planner-keywords-handoff.v1';
const plannerRecentTabKey='onelab.home-planner.tab.v1';
const plannerKind='google_ads_web_ideas';
const plannerBatchOrigin='batch_response';
const plannerOriginNote=value=>value?.captureOrigin===plannerBatchOrigin?'Phạm vi do người nhập báo cáo Batch xác nhận.':'';
const plannerReadLabel=(readOn,receivedAt,origin)=>readOn+(origin?' UTC · Batch Response':' '+receivedAt.slice(11,19)+' UTC');
const plannerScope={kind:plannerKind,market:'US',language:'en',network:'GOOGLE_SEARCH'};
const plannerFields=[...Object.keys(plannerScope),'query','keyword','readOn','period','monthlyVolume','competitionCode'];
const plannerMonth=s=>typeof s==='string'&&/^20\d\d-(?:0[1-9]|1[0-2])$/.test(s);
const plannerPeriod=(p,readOn)=>p===null||Array.isArray(p)&&p.length===2&&p.every(plannerMonth)&&p[0]<=p[1]&&p[1]<readOn.slice(0,7);
const sameKeyword=(a,b)=>a.trim().replace(/\s+/g,' ').toLowerCase()===b.trim().replace(/\s+/g,' ').toLowerCase();
function plannerQuery(value){
 const q=typeof value==='string'?value.trim().replace(/\s+/g,' '):'';
 return plain(q,80)&&/^[A-Za-z0-9][A-Za-z0-9 '-]{1,79}$/.test(q)&&/[a-z]/i.test(q)&&q.split(' ').length<=10?q:'';
}
const plannerPublicKeyword=value=>plain(value,150)&&!!value.trim();
const foldCaseSearch=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').trim();
function caseSearchTerms(value){
 if(!plain(value,100))throw Error('invalid_case_search');
 return foldCaseSearch(value).split(/\s+/).filter(Boolean);
}
function caseMatchesSearch(data,terms){
 if(!terms.length)return true;
 const fields=[data.title,data.keyword,data.plannerEvidence?.keyword].filter(value=>typeof value==='string').map(foldCaseSearch);
 return terms.every(term=>fields.some(field=>field.includes(term)));
}
function plannerEvidence(value,today){
 if(value===null)return null;
 const hasMonthly=!!value&&Object.hasOwn(value,'monthly');
 const hasOrigin=!!value&&Object.hasOwn(value,'captureOrigin');
 const fields=[...plannerFields,...(hasMonthly?['monthly']:[]),...(hasOrigin?['captureOrigin']:[])];
 if(!matchKeys(value,fields)||!Object.entries(plannerScope).every(([k,v])=>value[k]===v)||
    !plain(value.query,80)||!value.query.trim()||!plannerPublicKeyword(value.keyword)||
    !Number.isFinite(day(value.readOn))||!(day(value.readOn)<=day(today))||!plannerPeriod(value.period,value.readOn)||
    !(value.monthlyVolume===null||Number.isSafeInteger(value.monthlyVolume)&&value.monthlyVolume>=0)||
    (hasMonthly&&!validPlannerSeries(value.monthly,value.period))||
    (hasOrigin&&value.captureOrigin!==plannerBatchOrigin)||
    ![null,1,2,3].includes(value.competitionCode))throw Error('invalid_planner_evidence');
 const p=value.period;
 return {...plannerScope,query:value.query.trim(),keyword:value.keyword.trim(),readOn:value.readOn,period:p&&[...p],
  monthlyVolume:value.monthlyVolume,competitionCode:value.competitionCode,
  ...(hasOrigin?{captureOrigin:value.captureOrigin}:{}),
  ...(value.monthly?.length?{monthly:value.monthly.map(({month,volume})=>({month,volume}))}:{})};
}
function comparePlannerEvidence(previous,incoming){
 if(!previous)return 'new';
 if(!sameKeyword(previous.keyword,incoming.keyword))return 'different';
 if(previous.readOn>incoming.readOn)return 'older';
 const comparable=reading=>({...reading,keyword:reading.keyword.toLowerCase().replace(/\s+/g,' '),
  query:reading.query.toLowerCase().replace(/\s+/g,' ')});
 return JSON.stringify(comparable(previous))===JSON.stringify(comparable(incoming))?'same':'update';
}
function alignPlannerMonths(left,right){
 if(!left.length||!right.length)return [];
 const ordinal=month=>Number(month.slice(0,4))*12+Number(month.slice(5,7));
 const map=series=>new Map(series.map(point=>[ordinal(point.month),point.volume]));
 const a=map(left),b=map(right);
 const end=Math.min(Math.max(...a.keys()),Math.max(...b.keys()));
 const start=Math.max(Math.min(...a.keys()),Math.min(...b.keys()),end-23);
 const rows=[];
 for(let i=start;i<=end;i++){
  const year=Math.floor((i-1)/12),month=String((i-1)%12+1).padStart(2,'0');
  rows.push({month:year+'-'+month,left:a.get(i)??null,right:b.get(i)??null});
 }
 return rows;
}
function comparePlannerReadings(a,b){
 if(!Object.entries(plannerScope).every(([key,value])=>a[key]===value&&b[key]===value))return {status:'scope',rows:[],paired:0};
 if(!sameKeyword(a.keyword,b.keyword))return {status:'different',rows:[],paired:0};
 if(!a.monthly?.length||!b.monthly?.length)return {status:'missing',rows:[],paired:0};
 const rows=alignPlannerMonths(a.monthly,b.monthly);
 const paired=rows.filter(row=>row.left!==null&&row.right!==null).length;
 return {status:rows.length?'aligned':'disjoint',rows,paired};
}
function plannerIdeas(report,query,readOn){
 if(!report||!Object.entries(plannerScope).every(([k,v])=>report[k]===v)||report.keyword!==query||
    !Number.isFinite(day(readOn))||!plannerPeriod(report.period,readOn)||!Array.isArray(report.rows)||report.rows.length>10||
    (Object.hasOwn(report,'captureOrigin')&&report.captureOrigin!==plannerBatchOrigin))
  throw Error('invalid_planner_evidence');
 const ideas=report.rows.map(row=>plannerEvidence({...plannerScope,query,keyword:row?.keyword,readOn,period:report.period,
  monthlyVolume:row?.monthlyVolume,competitionCode:row?.competitionCode,
  ...(report.captureOrigin?{captureOrigin:report.captureOrigin}:{}),
  ...(row&&Object.hasOwn(row,'monthly')?{monthly:row.monthly}:{})},readOn));
 return ideas;
}
function plannerPeriodDates(period){
 return period?{startDate:period[0]+'-01',
  endDate:new Date(Date.UTC(Number(period[1].slice(0,4)),Number(period[1].slice(5)),0)).toISOString().slice(0,10)}:{};
}
function plannerReport(raw,query,readOn){
 const ideas=plannerIdeas(raw,query,readOn),period=raw.period&&[...raw.period];
 return {provider:'google_planner_web',...plannerScope,keyword:query,platform:'google',runAt:readOn,period,...plannerPeriodDates(period),
  ...(raw.captureOrigin?{captureOrigin:raw.captureOrigin}:{}),
  rows:ideas.map(({keyword,monthlyVolume,competitionCode,monthly})=>({keyword,monthlyVolume,competitionCode,...(monthly?{monthly}:{})}))};
}
function plannerDiscoveryHandoff(raw,readOn,today){
 const query=raw?.keyword;
 if(!(day(readOn)<=day(today))||!plain(query,80)||!/^[A-Za-z0-9][A-Za-z0-9 '-]{1,79}$/.test(query)||
    !/[a-z]/i.test(query)||query.split(/ +/).length>10)throw Error('invalid_planner_evidence');
 const {kind,market,language,network,keyword,period,rows,captureOrigin}=plannerReport(raw,query,readOn);
 if(!rows.length)throw Error('invalid_planner_evidence');
 return {readOn,report:{kind,market,language,network,keyword,period,rows,...(captureOrigin?{captureOrigin}:{})}};
}
function readPlannerDiscoveryHandoff(payload,today){
 if(!matchKeys(payload,['readOn','report']))throw Error('invalid_planner_evidence');
 return plannerDiscoveryHandoff(payload.report,payload.readOn,today);
}
function readPlannerWorkbench(payload,today){
 if(!matchKeys(payload,['capture','receivedAt']))throw Error('invalid_planner_evidence');
 const capture=readPlannerDiscoveryHandoff(payload.capture,today),{receivedAt}=payload;
 const receivedOn=typeof receivedAt==='string'?receivedAt.slice(0,10):'';
 const imported=capture.report.captureOrigin===plannerBatchOrigin;
 if(typeof receivedAt!=='string'||receivedAt.length!==24||!Number.isFinite(Date.parse(receivedAt))||
    new Date(receivedAt).toISOString()!==receivedAt||!(day(receivedOn)<=day(today))||
    (imported?receivedOn<capture.readOn:receivedOn!==capture.readOn))
  throw Error('invalid_planner_evidence');
 return {capture,receivedAt};
}
function plannerHandoffKeyword(report,value){
 if(value===undefined)return null;
 if(!plannerPublicKeyword(value))throw Error('invalid_planner_evidence');
 const row=report.rows.find(row=>sameKeyword(row.keyword,value));
 if(!row)throw Error('invalid_planner_evidence');
 return row.keyword;
}
function plannerHandoffSelection(report,values){
 if(values===undefined)return [];
 if(!Array.isArray(values)||!values.length||values.length>report.rows.length)throw Error('invalid_planner_evidence');
 const keywords=values.map(value=>{
  if(typeof value!=='string')throw Error('invalid_planner_evidence');
  return plannerHandoffKeyword(report,value);
 });
 if(new Set(keywords).size!==keywords.length)throw Error('invalid_planner_evidence');
 return keywords;
}
function plannerComparisonRow(reading,keyword=reading.capture.report.keyword){
 const {report}=reading.capture;
 return report.rows.find(row=>sameKeyword(row.keyword,keyword)&&row.monthly?.some(point=>point.volume!==null));
}
function plannerReadBefore(earlier,later){
 return earlier.capture.readOn<later.capture.readOn||earlier.capture.readOn===later.capture.readOn&&
  !earlier.capture.report.captureOrigin&&!later.capture.report.captureOrigin&&earlier.receivedAt<later.receivedAt;
}
function plannerAlignedTerm(earlier,later,keyword){
 const left=plannerComparisonRow(earlier,keyword),right=plannerComparisonRow(later,keyword);
 if(!left||!right)return null;
 const rows=alignPlannerMonths(left.monthly,right.monthly);
 const paired=rows.filter(row=>row.left!==null&&row.right!==null).length;
 const known=new Map();
 for(const {month,volume} of left.monthly)if(volume!==null)known.set(month,{month,left:volume,right:null});
 for(const {month,volume} of right.monthly){
  if(volume===null)continue;
  const current=known.get(month)??{month,left:null,right:null};
  current.right=volume;known.set(month,current);
 }
 const observed=[...known.values()].sort((a,b)=>a.month.localeCompare(b.month));
 return {keyword:right.keyword,rows,paired,observed};
}
function plannerReadingsOverlap(earlier,later,keyword){
 if(!plannerReadBefore(earlier,later)||!sameKeyword(earlier.capture.report.keyword,later.capture.report.keyword))return false;
 return !!plannerAlignedTerm(earlier,later,keyword)?.paired;
}
function compareSavedPlannerReports(first,second,today){
 const a=readPlannerWorkbench(first,today),b=readPlannerWorkbench(second,today);
 if(!sameKeyword(a.capture.report.keyword,b.capture.report.keyword))throw Error('invalid_planner_pair');
 const [earlier,later]=plannerReadBefore(a,b)?[a,b]:[b,a];
 if(!plannerReadBefore(earlier,later))throw Error('planner_pair_order_required');
 const matches=[];
 for(const row of later.capture.report.rows){
  if(matches.some(term=>sameKeyword(term.keyword,row.keyword)))continue;
  const term=plannerAlignedTerm(earlier,later,row.keyword);
  if(term)matches.push(term);
 }
 if(!matches.length)throw Error('planner_pair_series_required');
 const terms=matches.filter(term=>term.paired);
 if(!terms.length)throw Error('planner_pair_no_overlap');
 const exact=terms.findIndex(term=>sameKeyword(term.keyword,later.capture.report.keyword));
 if(exact>0)terms.unshift(terms.splice(exact,1)[0]);
 return {earlier,later,terms};
}
function visiblePlannerComparisonRows(term,scope){
 return scope==='all'?term.observed:scope==='paired'?term.rows.filter(row=>row.left!==null&&row.right!==null):term.rows;
}
function plannerComparisonTable(rows,a,b){
 const samePhrase=sameKeyword(a.row.keyword,b.row.keyword);
 const fields=['keyword','query','provider','report_id','read_date_utc','period_start','period_end','match','capture_origin'];
 const metadata=({report,row})=>[row.keyword,report.keyword,report.provider,report.reportId,report.runAt?.slice(0,10),
  report.startDate,report.endDate,row.plannerMatch,report.captureOrigin];
 const scope=['US','google_search','en',...metadata(a),...metadata(b)];
 return [['month','estimated_searches_a','estimated_searches_b','difference_b_minus_a','market','network','language',
  ...fields.map(field=>field+'_a'),...fields.map(field=>field+'_b')],
  ...rows.map(({month,left,right})=>[month,left,right,samePhrase&&left!==null&&right!==null?right-left:null,...scope])];
}
function plannerRecentComparison(reports,selected,keyword){
 const later=reports[selected];
 if(!later)return null;
 const earlier=reports.filter(row=>plannerReadingsOverlap(row,later,keyword)).sort((a,b)=>
  b.capture.readOn.localeCompare(a.capture.readOn)||b.receivedAt.localeCompare(a.receivedAt))[0];
 return earlier?{earlier,later,...(keyword===undefined?{}:{keyword})}:null;
}
function readPlannerWorkbenchComparison(payload,today){
 const hasKeyword=!!payload&&Object.hasOwn(payload,'keyword');
 const keys=hasKeyword?['earlier','later','keyword']:['earlier','later'];
 if(!matchKeys(payload,keys)||hasKeyword&&!plannerPublicKeyword(payload.keyword))throw Error('invalid_planner_evidence');
 const earlier=readPlannerWorkbench(payload.earlier,today),later=readPlannerWorkbench(payload.later,today);
 if(!plannerReadingsOverlap(earlier,later,payload.keyword))throw Error('invalid_planner_evidence');
 return {earlier,later,...(hasKeyword?{keyword:payload.keyword}:{})};
}
const plannerRecentLimit=6;
const plannerLibraryLimit=40,plannerLibraryBundleLimit=plannerLibraryLimit*32768+1024;
const plannerLibrarySchema='onelab-planner-library/v1';
function readPlannerLibraryBundle(value,today){
 if(!matchKeys(value,['schema','reports'])||value.schema!==plannerLibrarySchema||!Array.isArray(value.reports)||
    value.reports.length>plannerLibraryLimit)throw Error('invalid_planner_library');
 return {schema:plannerLibrarySchema,reports:value.reports.map(row=>readPlannerWorkbench(row,today))};
}
function readPlannerRecent(text,today){
 if(typeof text!=='string'||text.length>128*1024)throw Error('invalid_planner_evidence');
 const value=JSON.parse(text);
 if(!matchKeys(value,['reports','selected'])||!Array.isArray(value.reports)||!value.reports.length||
    value.reports.length>plannerRecentLimit||!Number.isSafeInteger(value.selected)||value.selected<0||value.selected>=value.reports.length)
  throw Error('invalid_planner_evidence');
 return {reports:value.reports.map(row=>readPlannerWorkbench(row,today)),selected:value.selected};
}
function validPlannerSeries(monthly,period){
 return Array.isArray(monthly)&&monthly.length<=12&&(!monthly.length||!!period&&monthly.every((m,i)=>
  matchKeys(m,['month','volume'])&&plannerMonth(m.month)&&m.month>=period[0]&&m.month<=period[1]&&
  (i===0||m.month>monthly[i-1].month)&&(m.volume===null||Number.isSafeInteger(m.volume)&&m.volume>=0&&m.volume<=1e12)));
}
function openHandoff(path,key,payload,error){
 const tab=root.open('','_blank');
 if(!tab)throw Error('Trình duyệt chặn tab mới. Cho phép mở tab rồi bấm lại.');
 try{
  tab.opener=null;
  tab.sessionStorage.removeItem(plannerRecentTabKey);
  tab.sessionStorage.setItem(key,JSON.stringify(payload));
  tab.location.replace(new URL(path,root.location.href));
 }catch{
  tab.close();
  throw Error(error);
 }
}
function openDraft(kind,payload){
 if(kind!=='discovery'&&kind!=='planner-idea')throw Error('Chưa xác định được loại hồ sơ nháp.');
 const key=kind==='discovery'?discoveryHandoffKey:plannerIdeaHandoffKey;
 openHandoff('./opportunity.html#'+kind,key,payload,'Chưa chuyển được dữ kiện sang tab hồ sơ.');
}
function openPlannerDiscovery(payload,focusKeyword,selectedKeywords){
 openHandoff('./discovery.html#planner-report',plannerDiscoveryHandoffKey,{...payload,focusKeyword,selectedKeywords},'Chưa chuyển được báo cáo sang Discovery.');
}
function openPlannerWorkbench(capture,receivedAt,focusKeyword,selectedKeywords){
 openHandoff('./keyword-lab.html#planner-report',plannerWorkbenchHandoffKey,{capture,receivedAt,focusKeyword,selectedKeywords},'Chưa chuyển được báo cáo sang Keyword Lab.');
}
function openPlannerWorkbenchComparison(payload){
 openHandoff('./keyword-lab.html#planner-compare',plannerWorkbenchHandoffKey,payload,'Chưa chuyển được hai báo cáo sang Keyword Lab.');
}
function openDiscoveryUpdate(id,evidence,source){
 if(!validId(id))throw Error('invalid_discovery_evidence');
 openHandoff('./opportunity.html#discovery-update',discoveryHandoffKey,{id,evidence,source},'Chưa chuyển được dữ kiện sang hồ sơ đã lưu.');
}
const discoverySources={
 google_planner_web:{platform:'google',label:'Keyword Planner · Google US'},
 planner_csv:{platform:'google',label:'Keyword Planner CSV/TSV · Google US do người nhập xác nhận'},
 dataforseo_ideas:{platform:'google',label:'DataForSEO · Google US'},
 keywordtool:{platform:'amazon',label:'KeywordTool.io · Amazon US'},
 keywordio_observation:{platform:'google',label:'Keyword.io · quan sát Google US'}
};
const discoveryRowLimit=12;
function validDiscoveryVolumeRange(range){
 return matchKeys(range,['lower','upper'])&&Number.isSafeInteger(range.lower)&&Number.isSafeInteger(range.upper)&&
  range.lower>=0&&range.upper>range.lower&&range.upper<=1e12;
}
function discoveryEvidence(value,today){
 if(value===null)return null;
 if(!matchKeys(value,['candidate','topic','market','asOf','focus','rows'])||value.market!=='US'||!(day(value.asOf)<=day(today))||
    !plain(value.candidate,240)||!value.candidate.trim()||!plain(value.topic,80)||!value.topic.trim()||
    !plain(value.focus,240)||!value.focus.trim()||!Array.isArray(value.rows)||!value.rows.length||value.rows.length>discoveryRowLimit)
  throw Error('invalid_discovery_evidence');
 const seen=new Set(),rows=value.rows.map(r=>{
  const hasOrigin=!!r&&Object.hasOwn(r,'captureOrigin');
  const hasMonthly=!!r&&Object.hasOwn(r,'monthly');
  const hasRange=!!r&&Object.hasOwn(r,'volumeRange');
  if(!matchKeys(r,['keyword','provider','platform','readOn','period','volume',...(hasOrigin?['captureOrigin']:[]),...(hasMonthly?['monthly']:[]),
     ...(hasRange?['volumeRange']:[])])||
     typeof r.provider!=='string'||!Object.hasOwn(discoverySources,r.provider)||r.platform!==discoverySources[r.provider].platform||
     (hasOrigin&&(r.provider!=='google_planner_web'||r.captureOrigin!==plannerBatchOrigin))||
     !plain(r.keyword,240)||!r.keyword.trim()||!(day(r.readOn)<=day(value.asOf)))throw Error('invalid_discovery_evidence');
  const p=r.period;
  if(p!==null&&(!Array.isArray(p)||p.length!==2||!(day(p[0])<=day(p[1])&&day(p[1])<=day(r.readOn))))throw Error('invalid_discovery_evidence');
  if((r.provider==='planner_csv'&&!p)||(hasRange&&(r.provider!=='planner_csv'||r.volume!==null||!validDiscoveryVolumeRange(r.volumeRange))))
   throw Error('invalid_discovery_evidence');
  if(hasMonthly){
   const period=p&&p.map(date=>date.slice(0,7));
   if(r.provider!=='google_planner_web'||!period||!plannerPeriod(period,r.readOn)||!validPlannerSeries(r.monthly,period))
    throw Error('invalid_discovery_evidence');
   const {startDate,endDate}=plannerPeriodDates(period);
   if(p[0]!==startDate||p[1]!==endDate)throw Error('invalid_discovery_evidence');
  }
  if(r.volume!==null&&(!Number.isSafeInteger(r.volume)||r.volume<0||r.volume>1e12||
     r.provider==='keywordio_observation'||(r.provider==='google_planner_web'&&!p)))throw Error('invalid_discovery_evidence');
  const key=r.provider+'|'+r.keyword.trim().replace(/\s+/g,' ').toLowerCase();
  if(seen.has(key))throw Error('invalid_discovery_evidence');
  seen.add(key);
  return {keyword:r.keyword.trim(),provider:r.provider,platform:r.platform,readOn:r.readOn,period:p&&[...p],volume:r.volume,
   ...(hasOrigin?{captureOrigin:r.captureOrigin}:{}),
   ...(hasRange?{volumeRange:{lower:r.volumeRange.lower,upper:r.volumeRange.upper}}:{}),
   ...(hasMonthly&&r.monthly.length?{monthly:r.monthly.map(({month,volume})=>({month,volume}))}:{})};
 });
 if(!rows.some(r=>sameKeyword(r.keyword,value.focus)))throw Error('invalid_discovery_evidence');
 return {candidate:value.candidate.trim(),topic:value.topic.trim(),asOf:value.asOf,market:'US',focus:value.focus.trim(),rows};
}
function discoveryDraft(payload,today){
 if(!matchKeys(payload,['evidence','reference']))throw Error('invalid_discovery_evidence');
 const e=discoveryEvidence(payload.evidence,today),lead=payload.reference;
 if(!e)throw Error('invalid_discovery_evidence');
 const observations=[];
 if(lead!==null){
  const url=reference(lead?.url);
  if(!matchKeys(lead,['date','url'])||!url||!(day(lead.date)<=day(e.asOf)))throw Error('invalid_discovery_evidence');
  observations.push({kind:'signal',date:lead.date,url,note:'Nguồn giao dịch ghi trong Discovery. Đối chiếu lại mặt hàng và giao dịch ở nguồn gốc.'});
 }
 return {...defaults(),title:e.candidate.slice(0,limits.title),keyword:e.focus.length<=limits.keyword?e.focus:e.topic,
  discoveryEvidence:e,observations};
}
const validDiscoverySource=source=>matchKeys(source,['id','candidateId'])&&typeof source.id==='string'&&/^[a-f0-9]{64}$/.test(source.id)&&
 typeof source.candidateId==='string'&&/^[a-z0-9][a-z0-9-]{0,239}$/.test(source.candidateId);
function readDiscoveryDraftHandoff(payload,today){
 if(!payload||typeof payload!=='object')throw Error('invalid_discovery_evidence');
 const {source,...data}=payload;
 if(source!==undefined&&!validDiscoverySource(source))throw Error('invalid_discovery_evidence');
 return {draft:discoveryDraft(data,today),source:source??null};
}
function discoverySocialObservation(source,date,note,today){
 const url=observationReference(source);
 return url&&day(date)<=day(today)&&plain(note,320)&&note.trim()?
  {kind:'signal',date,url,note:note.trim()}:null;
}
function readDiscoveryUpdate(payload,today){
 const {source,...data}=payload??{};
 if(!matchKeys(data,['id','evidence'])||!validId(data.id)||!data.evidence||source!==undefined&&!validDiscoverySource(source))
  throw Error('invalid_discovery_evidence');
 return {id:data.id,evidence:discoveryEvidence(data.evidence,today),...(source?{source}:{})};
}
const researchKeyword=value=>value.trim().replace(/\s+/g,' ').toLowerCase();
const discoveryRowKey=row=>row.provider+'|'+researchKeyword(row.keyword);
const discoveryRowSignature=row=>[discoveryRowKey(row),row.readOn,row.period,row.volume,row.captureOrigin??null,
 (row.monthly??[]).map(point=>[point.month,point.volume]),...(row.volumeRange?[[row.volumeRange.lower,row.volumeRange.upper]]:[])];
function discoveryEvidenceSignature(evidence){
 const rows=evidence.rows.map(discoveryRowSignature)
  .sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 return JSON.stringify([researchKeyword(evidence.candidate),researchKeyword(evidence.topic),evidence.market,researchKeyword(evidence.focus),rows]);
}
async function discoveryEvidenceDigest(evidence){
 return evidence?digestSignature(discoveryEvidenceSignature(evidence)):null;
}
async function digestSignature(signature){
 const bytes=await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(signature));
 return Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
}
const sameDiscoveryScope=(previous,incoming)=>previous&&incoming&&previous.market===incoming.market&&
 sameKeyword(previous.candidate,incoming.candidate)&&sameKeyword(previous.topic,incoming.topic);
function discoveryEvidenceChanges(previous,incoming){
 if(!sameDiscoveryScope(previous,incoming))return null;
 const before=new Map(previous.rows.map(row=>[discoveryRowKey(row),row]));
 const after=new Map(incoming.rows.map(row=>[discoveryRowKey(row),row]));
 const changes=[],counts={added:0,removed:0,changed:0,unchanged:0};
 for(const key of new Set([...before.keys(),...after.keys()])){
  const a=before.get(key),b=after.get(key);
  const type=!a?'added':!b?'removed':JSON.stringify(discoveryRowSignature(a))===JSON.stringify(discoveryRowSignature(b))?'unchanged':'changed';
  counts[type]++;
  if(type==='unchanged')continue;
  const aligned=!!(a?.period&&b?.period&&a.period[0]===b.period[0]&&a.period[1]===b.period[1]);
  const volumeDelta=aligned&&a.volume!==null&&b.volume!==null?b.volume-a.volume:null;
  changes.push({type,before:a??null,after:b??null,volumeDelta});
 }
 return {counts,changes,focusChanged:!sameKeyword(previous.focus,incoming.focus)};
}
function compareDiscoveryEvidence(previous,incoming){
 if(!sameDiscoveryScope(previous,incoming))return 'different';
 if(discoveryEvidenceSignature(previous)===discoveryEvidenceSignature(incoming))return 'same';
 const before=new Map(previous.rows.map(row=>[discoveryRowKey(row),row]));
 const latest=rows=>rows.reduce((day,row)=>row.readOn>day?row.readOn:day,'');
 const providers=new Set(incoming.rows.map(row=>row.provider));
 if(incoming.asOf<previous.asOf||latest(incoming.rows)<latest(previous.rows)||
    incoming.rows.some(row=>(before.get(discoveryRowKey(row))?.readOn??'')>row.readOn)||
    [...providers].some(provider=>latest(incoming.rows.filter(row=>row.provider===provider))<latest(previous.rows.filter(row=>row.provider===provider))))
  return 'older';
 return 'update';
}
const cents=n=>Math.round(n*100);
const usd=n=>n===null||(Number.isFinite(n)&&n>=0&&n<=1e6&&Math.abs(n*100-cents(n))<=1e-7);
function normalizeCosts(c){
 if(!matchKeys(c,Object.keys(costDefaults()))||typeof c.confirmed!=='boolean'||typeof c.zip!=='string'||! /^(?:[0-9]{5})?$/.test(c.zip)
   ||!plain(c.proof,260)||!Array.isArray(c.tiers)||c.tiers.length>5||costKeys.some(k=>!usd(c[k])))
  throw Error('invalid_offer_cost');
 const tiers=c.tiers.map(t=>{
  if(!matchKeys(t,['min','unitPrice'])||!Number.isSafeInteger(t.min)||t.min<2||t.min>1e7||!usd(t.unitPrice)||!(t.unitPrice>0))
    throw Error('invalid_bulk_tier');
  return {min:t.min,unitPrice:t.unitPrice};
 }).sort((a,b)=>a.min-b.min);
 if(new Set(tiers.map(t=>t.min)).size!==tiers.length)throw Error('invalid_bulk_tier');
 return {...c,tiers,proof:c.proof.trim()};
}
const supplierQuoteLimit=3;
const supplierQuoteFields={quoteLabel:limits.quoteLabel,supplierSku:limits.supplierSku,variantSpec:limits.variantSpec,proof:260,terms:320};
const supplierQuoteKeys=[...Object.keys(supplierQuoteFields),'quoteUrl','quoteDate','zip','days','minOrder','unitPrice','orderShip','importCost','confirmed'];
function normalizeSupplierQuotes(quotes,today){
 if(!Array.isArray(quotes)||quotes.length>supplierQuoteLimit)throw Error('invalid_supplier_quote');
 const seen=new Set();
 return quotes.map(q=>{
  if(!matchKeys(q,supplierQuoteKeys)||Object.entries(supplierQuoteFields).some(([key,max])=>!plain(q[key],max))||
     !q.quoteLabel.trim()||!q.supplierSku.trim()||!q.variantSpec.trim()||
     typeof q.confirmed!=='boolean'||typeof q.zip!=='string'||!/^(?:[0-9]{5})?$/.test(q.zip)||
     (q.quoteDate!==''&&!(day(q.quoteDate)<=day(today)))||
     (q.days!==null&&(!Number.isInteger(q.days)||q.days<1||q.days>365))||
     (q.minOrder!==null&&(!Number.isInteger(q.minOrder)||q.minOrder<1||q.minOrder>1e7))||
     ['unitPrice','orderShip','importCost'].some(k=>!usd(q[k])))throw Error('invalid_supplier_quote');
  const url=q.quoteUrl===''?'':reference(q.quoteUrl);
  if(url===null)throw Error('invalid_link');
  const row={...q,quoteUrl:url};
  for(const key of Object.keys(supplierQuoteFields))row[key]=row[key].trim();
  const identity=JSON.stringify([researchKeyword(row.quoteLabel),researchKeyword(row.supplierSku),row.zip,row.quoteDate]);
  if(seen.has(identity))throw Error('duplicate_supplier_quote');
  seen.add(identity);
  return row;
 });
}
function profile(raw,today=new Date().toISOString().slice(0,10)){
 const end=day(today), keys=Object.keys(defaults());
 const optional=['offerCosts','plannerEvidence','discoveryEvidence','retailComparisons','supplierQuotes'];
 if(!Number.isFinite(end)||!raw||!matchKeys(raw,keys.filter(k=>!optional.includes(k)||Object.hasOwn(raw,k)))||
    raw.version!==version||raw.market!=='US')throw Error('invalid_case');
 const result=defaults();
 for(const [key,max] of Object.entries(limits)){
  if(!plain(raw[key],max))throw Error('invalid_text');
  result[key]=raw[key].trim();
 }
 if(!result.title||!['atMost','atLeast'].includes(raw.direction)||!['open','paused'].includes(raw.status))throw Error('invalid_case');
 result.direction=raw.direction;result.status=raw.status;
 result.offerCosts=normalizeCosts(Object.hasOwn(raw,'offerCosts')?raw.offerCosts:costDefaults());
 result.plannerEvidence=plannerEvidence(Object.hasOwn(raw,'plannerEvidence')?raw.plannerEvidence:null,today);
 result.discoveryEvidence=discoveryEvidence(Object.hasOwn(raw,'discoveryEvidence')?raw.discoveryEvidence:null,today);
 result.retailComparisons=retailComparisons(Object.hasOwn(raw,'retailComparisons')?raw.retailComparisons:[],today);
 result.supplierQuotes=normalizeSupplierQuotes(Object.hasOwn(raw,'supplierQuotes')?raw.supplierQuotes:[],today);
 if(raw.status==='paused'&&!result.pauseNote)throw Error('pause_reason_required');
 for(const k of numbers){
  const n=raw[k],max=k==='margin'?100:k==='maxDays'||k==='days'?365:1e6;
  if(n!==null&&(!Number.isFinite(n)||n<0||n>max||Math.abs(n*100-Math.round(n*100))>1e-7||
     (['days','maxDays'].includes(k)&&(!Number.isInteger(n)||n<1))))throw Error('invalid_number');
  result[k]=n;
 }
 for(const k of [...dates,'alternativeDate']){
  if(raw[k]!==''&&!(day(raw[k])<=end))throw Error('invalid_date');
  result[k]=raw[k];
 }
 for(const k of ['alternativeUrl','quoteUrl']){
  const canonical=reference(raw[k]);
  if(raw[k]!==''&&!canonical)throw Error('invalid_link');
  result[k]=canonical||'';
 }
 if(!Array.isArray(raw.observations)||raw.observations.length>10)throw Error('invalid_observation');
 const seen=new Set();
 result.observations=raw.observations.map(row=>{
  if(!matchKeys(row,['kind','date','url','note'])||!kinds.includes(row.kind)||!(day(row.date)<=end)||!plain(row.note,320))throw Error('invalid_observation');
  const url=observationReference(row.url);
  if(!url||seen.has(url))throw Error(url?'duplicate_reference':'invalid_link');
  seen.add(url);
  const note=row.note.trim();
  if(row.kind!=='signal'&&!note)throw Error('observation_note_required');
  return {kind:row.kind,date:row.date,url,note};
 });
 if(result.resultDate&&result.planDate&&day(result.resultDate)<day(result.planDate))throw Error('invalid_date');
 return result;
}
// A tab draft can hold unfinished rows. Only profile() can authorize a saved revision.
const draftLinks=['alternativeUrl','quoteUrl','url'];
const draftNumbers=new Set([...numbers,...costKeys,'min','pack','priceUsd','minOrder']);
function validateDraftFields(row,keys,urlReference=reference){
 if(!matchKeys(row,keys))throw Error('invalid_case');
 for(const key of keys){
  const value=row[key];
  if(draftLinks.includes(key)){
   if(value!==''&&!urlReference(value))throw Error('invalid_link');
  }else if(draftNumbers.has(key)){
   if(value!==null&&!Number.isFinite(value))throw Error('invalid_number');
  }else if(key==='confirmed'){
   if(typeof value!=='boolean')throw Error('invalid_offer_cost');
  }else if(!plain(value,limits[key]??650)){
   throw Error('invalid_text');
  }
 }
}
function validateDraftRows(rows,limit,keys,urlReference){
 if(!Array.isArray(rows)||rows.length>limit)throw Error('invalid_case');
 for(const row of rows)validateDraftFields(row,keys,urlReference);
}
function draftProfile(data,today){
 if(!matchKeys(data,Object.keys(defaults())))throw Error('invalid_case');
 const {offerCosts,observations,retailComparisons:retail,supplierQuotes:quotes,plannerEvidence:planner,discoveryEvidence:discovery,...fields}=data;
 if(fields.version!==version||fields.market!=='US')throw Error('invalid_case');
 validateDraftFields(fields,Object.keys(fields));
 if(!matchKeys(offerCosts,Object.keys(costDefaults())))throw Error('invalid_offer_cost');
 const {tiers,...costs}=offerCosts;
 validateDraftFields(costs,Object.keys(costs));
 validateDraftRows(tiers,5,['min','unitPrice']);
 validateDraftRows(observations,10,['kind','date','url','note'],observationReference);
 validateDraftRows(retail,retailLimit,['url','title','variant','pack','priceUsd','date','availability']);
 validateDraftRows(quotes,supplierQuoteLimit,supplierQuoteKeys);
 return {...data,plannerEvidence:plannerEvidence(planner,today),discoveryEvidence:discoveryEvidence(discovery,today)};
}
const scopeKeys=['quoteLabel','supplierSku','variantSpec','hypothesis','metric','unit','protocol','planDate','target','direction'];
function scope(c){
 if(!scopeKeys.every(k=>typeof c[k]==='string'?!!c[k].trim():Number.isFinite(c[k])))return null;
 return scopeKeys.map(k=>typeof c[k]==='string'?c[k].trim().replace(/\s+/g,' '):c[k]);
}
function bindMeasurement(c){
 const offer=scope(c);
 if(!offer||!Number.isFinite(c.observed)||!c.resultDate||!c.observedNote||!(day(c.resultDate)>=day(c.planDate)))return null;
 return {scope:offer,observed:c.observed,unit:c.unit,date:c.resultDate,note:c.observedNote};
}
function measurementMatches(c,basis){
 const candidate=bindMeasurement(c);
 return !!candidate&&!!basis&&JSON.stringify(basis.scope)===JSON.stringify(candidate.scope)&&
  basis.observed===candidate.observed&&basis.date===candidate.date&&basis.note===candidate.note;
}
function quoteSummary(c,today){
 const cost=c.offerCosts??costDefaults();
 const orderFields=['unitPrice','orderShip','importCost'];
 const entered=orderFields.every(k=>Number.isFinite(cost[k]))&&cost.unitPrice>0;
 const gaps=[];
 if(!c.quoteLabel||!c.supplierSku||!c.variantSpec)gaps.push('offerIdentity');
 if(!/^[0-9]{5}$/.test(cost.zip))gaps.push('offerZip');
 if(!entered)gaps.push('offerBreakdown');
 if(!cost.proof)gaps.push('offerSource');
 if(!c.quoteDate||!Number.isFinite(day(c.quoteDate))||!(day(c.quoteDate)<=day(today))||c.days===null)gaps.push('offerDate');
 if(!cost.confirmed)gaps.push('offerConfirm');
 const complete=gaps.length===0;
 const stale=complete&&day(today)-day(c.quoteDate)>30*DAY;
 const sampleTotal=Number.isFinite(cost.samplePrice)&&Number.isFinite(cost.sampleShip)?(cents(cost.samplePrice)+cents(cost.sampleShip))/100:null;
 return {state:stale?'expired':complete?'ready':'missing',gaps,
  landedUsd:complete&&!stale?orderFields.reduce((total,k)=>total+cents(cost[k]),0)/100:null,
  sampleTotalUsd:sampleTotal,bulkMinimumUsd:cost.tiers.length?cost.tiers[0].min*cents(cost.tiers[0].unitPrice)/100:null,
  quoteZip:complete?cost.zip:'',quoteDate:complete?c.quoteDate:'',legacyLandedUsd:c.landed??null};
}
function discoveryQuoteDraft(record,today){
 if(!record?.data||record.archivedAt||!validDiscoverySource(record.discoverySource))return null;
 const data=record.data,quote=quoteSummary(data,today);
 if(quote.state!=='ready')return null;
 const source=data.quoteUrl&&data.quoteUrl.length<=200?data.quoteUrl:data.quoteLabel;
 return {source,date:quote.quoteDate,landed:quote.landedUsd,
  price:data.price,fees:Number.isFinite(data.fees)&&Number.isFinite(data.handling)?(cents(data.fees)+cents(data.handling))/100:null,
  reserve:data.returns,zip:quote.quoteZip,supplierSku:data.supplierSku};
}
function compareSupplierQuotes(data,today){
 const primary=quoteSummary(data,today);
 return normalizeSupplierQuotes(data.supplierQuotes??[],today).map(quote=>{
  const {unitPrice,orderShip,importCost,zip,proof}=quote;
  const current=quoteSummary({...quote,offerCosts:{...costDefaults(),unitPrice,orderShip,importCost,zip,proof,
   confirmed:quote.confirmed&&quote.minOrder===1}},today);
  const sameSupplier=sameKeyword(quote.quoteLabel,data.quoteLabel)||!!quote.quoteUrl&&quote.quoteUrl===data.quoteUrl;
  const sameVariant=!!data.variantSpec&&sameKeyword(quote.variantSpec,data.variantSpec);
  const sameZip=!!data.offerCosts?.zip&&quote.zip===data.offerCosts.zip;
  const comparable=primary.state==='ready'&&current.state==='ready'&&!sameSupplier&&sameVariant&&sameZip;
  return {quote,current,sameSupplier,sameVariant,sameZip,comparable,
   priceDifferenceUsd:comparable?(cents(current.landedUsd)-cents(primary.landedUsd))/100:null,
   daysDifference:comparable?quote.days-data.days:null};
 });
}
function review(c,today=new Date().toISOString().slice(0,10),sampleBasis=null){
 const next=[],notes=[];
 const pain=c.observations.some(o=>o.kind==='pain');
 const counter=c.observations.some(o=>o.kind==='counter');
 if(!c.problem||!c.segment)next.push('problem');
 if(!pain)next.push('pain');
 if(!c.alternative||!c.alternativeUrl||!c.alternativeDate||!c.gap)next.push('alternative');
 if(!c.hypothesis)next.push('hypothesis');
 const plan=!!(c.metric&&c.unit&&c.protocol&&c.planDate&&c.target!==null);
 if(!plan)next.push('plan');
 const researchGaps=next.length;
 const offer=quoteSummary(c,today), quote=offer.state==='ready';
 if(!quote)next.push(offer.state==='expired'?'staleQuote':'quote');
 let economics=null;
 if(quote&&['price','fees','returns','handling'].every(k=>c[k]!==null)&&c.price>0){
  const net=cents(c.price)-[offer.landedUsd,c.fees,c.returns,c.handling].reduce((n,v)=>n+cents(v),0);
  economics={netUsd:net/100,marginPercent:net/cents(c.price)*100};
 }
 if(!economics||c.margin===null)next.push('economics');
 if(c.maxDays===null)next.push('deliveryTarget');
 const measurement=measurementMatches(c,sampleBasis);
 if(!measurement)next.push(sampleBasis||c.observed!==null?'sampleScope':'sample');
 const passed=measurement?(c.direction==='atMost'?c.observed<=c.target:c.observed>=c.target):null;
 if(counter)notes.push('counter');
 const stop=[];
 if(c.status==='paused')stop.push('paused');
 if(passed===false)stop.push('failedSample');
 if(quote&&economics&&economics.netUsd<=0)stop.push('loss');
 const reviewBar=[];
 if(quote&&c.maxDays!==null&&c.days>c.maxDays)reviewBar.push('late');
 if(quote&&economics&&c.margin!==null&&economics.marginPercent+1e-9<c.margin)reviewBar.push('margin');
 const state=stop.length?'stop':researchGaps?'research':next.length||reviewBar.length||counter?'sample':'organic';
 const tested=sampleBasis?{supplier:sampleBasis.scope[0],sku:sampleBasis.scope[1],variant:sampleBasis.scope[2],
  claim:sampleBasis.scope[3],metric:sampleBasis.scope[4],unit:sampleBasis.unit,date:sampleBasis.date,observed:sampleBasis.observed,
  target:sampleBasis.scope[8],direction:sampleBasis.scope[9],matches:measurement}:null;
 return {version:logicVersion,state,next,notes,stop,reviewBar,economics,offer,passed,tested};
}
const sampleReasonLimit=420;
const sampleEligible=state=>state==='sample'||state==='organic';
function sampleDecision(raw){
 if(!matchKeys(raw,['revision','target','reason'])||!Number.isSafeInteger(raw.revision)||raw.revision<0||raw.revision>=Number.MAX_SAFE_INTEGER||
    !plain(raw.reason,sampleReasonLimit)||!raw.reason.trim())throw Error('invalid_sample_decision');
 const {target}=raw;
 if(target!==null&&(!matchKeys(target,['id','revision'])||!validId(target.id)||!Number.isSafeInteger(target.revision)||target.revision<1))
  throw Error('invalid_sample_decision');
 return {revision:raw.revision,target,reason:raw.reason.trim()};
}
function cadiaExample(){
 const source='https://www.sourcingai.com/smart-products/cadiakitchen/over-the-door-towel-rack-over-door-towel-rack-for-bathroom-door-triple-towel-storage-holder-with-hooks-EhcCyCWLpfUO';
 return {...defaults(),title:'Cadia: giá treo khăn sau cửa',keyword:'over the door towel rack',quoteLabel:'Shengzhou Cadia Electric',quoteUrl:source,
  segment:'Người thuê nhà ở Mỹ, phòng tắm nhỏ',problem:'Thiếu chỗ treo khăn mà không khoan; móc không được cản cửa đóng.',
  alternative:'Giá tương tự KABB, ảnh chụp giá tham khảo $21,90',alternativeUrl:'https://www.walmart.com/ip/251702242',alternativeDate:'2026-12-13',
  gap:'Cần chứng minh treo được hai khăn tắm cỡ lớn mà vẫn đóng được cửa.',
  hypothesis:'Treo tách được hai khăn tắm cỡ lớn không làm cấn cửa trên cấu hình đã đo.',
  metric:'Số cấu hình cửa thử đóng được với hai khăn tắm ướt',unit:'cấu hình',
  target:3,direction:'atLeast',planDate:'2026-12-13',protocol:'Đo ba khe cửa, treo hai khăn tắm ướt, đóng chốt mười lần mỗi cửa; ghi dấu cọ hoặc kẹt. Chưa thử.',
  observations:[
   {kind:'pain',date:'2026-12-13',url:'https://diy.stackexchange.com/questions/331668',note:'Người đăng gặp khó khi gắn giá trong phòng tắm nhỏ; không xác nhận nhu cầu mua tại Mỹ.'},
   {kind:'counter',date:'2026-12-13',url:'https://business.walmart.com/ip/20320508519',note:'Đối thủ đã nêu khe tối thiểu 2 mm. Chưa chứng minh giữ hai khăn tắm lớn; không coi công bố kích thước là lợi thế riêng.'}
  ],
  offerCosts:{...costDefaults(),samplePrice:15,tiers:[{min:100,unitPrice:5.9},{min:5000,unitPrice:5},{min:20000,unitPrice:3.9}]}};
}
const api={version,defaults,costDefaults,costKeys,cadiaExample,kinds,profile,draftProfile,review,reference,observationReference,catalogObservation,plannerIdeas,plannerReport,plannerEvidence,comparePlannerEvidence,alignPlannerMonths,comparePlannerReadings,foldCaseSearch,caseSearchTerms,caseMatchesSearch,
 plannerDiscoveryHandoffKey,plannerDiscoveryHandoff,readPlannerDiscoveryHandoff,openPlannerDiscovery,plannerBatchOrigin,plannerOriginNote,plannerReadLabel,
 plannerQuery,plannerPublicKeyword,plannerWorkbenchHandoffKey,openPlannerWorkbench,readPlannerWorkbench,plannerHandoffKeyword,plannerHandoffSelection,plannerRecentTabKey,plannerRecentLimit,readPlannerRecent,
 plannerLibraryLimit,plannerLibraryBundleLimit,plannerLibrarySchema,readPlannerLibraryBundle,
 plannerRecentComparison,compareSavedPlannerReports,visiblePlannerComparisonRows,plannerComparisonTable,openPlannerWorkbenchComparison,readPlannerWorkbenchComparison,
 discoveryEvidence,discoveryDraft,readDiscoveryDraftHandoff,discoverySocialObservation,validDiscoverySource,discoverySources,discoveryRowLimit,validDiscoveryVolumeRange,discoveryHandoffKey,openDiscoveryUpdate,readDiscoveryUpdate,compareDiscoveryEvidence,discoveryEvidenceChanges,discoveryEvidenceDigest,
 plannerIdeaHandoffKey,plannerPeriodDates,validPlannerSeries,openDraft,sameKeyword,validId,limits,numbers,scopeKeys,bindMeasurement,measurementMatches,
 retailReference,tiktokShopProductLink,retailComparisons,retailComparisonSignature,retailComparisonDigest,retailAvailability,retailLimit,supplierQuoteLimit,supplierQuoteFields,compareSupplierQuotes,supplierQuoteRequest,discoveryQuoteDraft,sampleReasonLimit,sampleEligible,sampleDecision};
if(typeof module!=='undefined')module.exports=api;else root.OpportunityCore=api;
})(globalThis);

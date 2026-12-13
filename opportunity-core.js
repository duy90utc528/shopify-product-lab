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
 alternativeUrl:'',quoteUrl:'',alternativeDate:'',direction:'atMost',status:'open',observations:[],offerCosts:costDefaults(),margin:20,maxDays:10});
const kinds=['signal','pain','context','counter','counterResolved'];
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
function profile(raw,today=new Date().toISOString().slice(0,10)){
 const end=day(today), keys=Object.keys(defaults());
 const legacy=matchKeys(raw,keys.filter(k=>k!=='offerCosts'));
 if(!Number.isFinite(end)||(!legacy&&!matchKeys(raw,keys))||raw.version!==version||raw.market!=='US')throw Error('invalid_case');
 const result=defaults();
 for(const [key,max] of Object.entries(limits)){
  if(!plain(raw[key],max))throw Error('invalid_text');
  result[key]=raw[key].trim();
 }
 if(!result.title||!['atMost','atLeast'].includes(raw.direction)||!['open','paused'].includes(raw.status))throw Error('invalid_case');
 result.direction=raw.direction;result.status=raw.status;
 result.offerCosts=normalizeCosts(legacy?costDefaults():raw.offerCosts);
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
  const url=reference(row.url);
  if(!url||seen.has(url))throw Error(url?'duplicate_reference':'invalid_link');
  seen.add(url);
  const note=row.note.trim();
  if(row.kind!=='signal'&&!note)throw Error('observation_note_required');
  return {kind:row.kind,date:row.date,url,note};
 });
 if(result.resultDate&&result.planDate&&day(result.resultDate)<day(result.planDate))throw Error('invalid_date');
 return result;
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
const api={version,defaults,costDefaults,costKeys,cadiaExample,kinds,profile,review,reference,limits,numbers,scopeKeys,bindMeasurement,measurementMatches};
if(typeof module!=='undefined')module.exports=api;else root.OpportunityCore=api;
})(globalThis);

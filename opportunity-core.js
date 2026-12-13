/* Shared by the opportunity workbench and its authenticated API. */
((root)=>{
'use strict';
const DAY=86400000, version='opportunity-v1',logicVersion='opportunity-scope-v2';
const limits={title:100,segment:180,problem:600,keyword:80,hypothesis:650,alternative:220,gap:460,quoteLabel:160,supplierSku:90,variantSpec:220,
 metric:140,unit:40,protocol:600,observedNote:490,pauseNote:360};
const amounts=['price','landed','fees','returns','handling'];
const numbers=[...amounts,'days','maxDays','margin','target','observed'];
const dates=['quoteDate','planDate','resultDate'];
const defaults=()=>({version,market:'US',...Object.fromEntries(Object.keys(limits).map(k=>[k,''])),
 ...Object.fromEntries(numbers.map(k=>[k,null])),...Object.fromEntries(dates.map(k=>[k,''])),
 alternativeUrl:'',quoteUrl:'',alternativeDate:'',direction:'atMost',status:'open',observations:[],margin:20,maxDays:10});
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
function profile(raw,today=new Date().toISOString().slice(0,10)){
 const end=day(today), keys=Object.keys(defaults());
 if(!Number.isFinite(end)||!matchKeys(raw,keys)||raw.version!==version||raw.market!=='US')throw Error('invalid_case');
 const result=defaults();
 for(const [key,max] of Object.entries(limits)){
  if(!plain(raw[key],max))throw Error('invalid_text');
  result[key]=raw[key].trim();
 }
 if(!result.title||!['atMost','atLeast'].includes(raw.direction)||!['open','paused'].includes(raw.status))throw Error('invalid_case');
 result.direction=raw.direction;result.status=raw.status;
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
 const quote=!!(c.quoteLabel&&c.supplierSku&&c.variantSpec&&c.quoteDate&&c.landed>0&&c.days!==null);
 const stale=quote&&day(today)-day(c.quoteDate)>30*DAY;
 if(!quote||stale)next.push(stale?'staleQuote':'quote');
 let economics=null;
 if(amounts.every(k=>c[k]!==null)&&c.price>0){
  const cents=k=>Math.round(c[k]*100);
  const net=cents('price')-amounts.slice(1).reduce((n,k)=>n+cents(k),0);
  economics={netUsd:net/100,marginPercent:net/cents('price')*100};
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
 if(quote&&!stale&&economics&&economics.netUsd<=0)stop.push('loss');
 const reviewBar=[];
 if(quote&&!stale&&c.maxDays!==null&&c.days>c.maxDays)reviewBar.push('late');
 if(quote&&!stale&&economics&&c.margin!==null&&economics.marginPercent+1e-9<c.margin)reviewBar.push('margin');
 const state=stop.length?'stop':researchGaps?'research':next.length||reviewBar.length||counter?'sample':'organic';
 const tested=sampleBasis?{supplier:sampleBasis.scope[0],sku:sampleBasis.scope[1],variant:sampleBasis.scope[2],
  claim:sampleBasis.scope[3],metric:sampleBasis.scope[4],unit:sampleBasis.unit,date:sampleBasis.date,observed:sampleBasis.observed,
  target:sampleBasis.scope[8],direction:sampleBasis.scope[9],matches:measurement}:null;
 return {version:logicVersion,state,next,notes,stop,reviewBar,economics,passed,tested};
}
const api={version,defaults,kinds,profile,review,reference,limits,numbers,scopeKeys,bindMeasurement,measurementMatches};
if(typeof module!=='undefined')module.exports=api;else root.OpportunityCore=api;
})(globalThis);

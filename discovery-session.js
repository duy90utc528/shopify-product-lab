/* OneLab Discovery session format shared by browser and storage. */
(function(root){
'use strict';
const Opportunity=typeof module!=='undefined'?require('./opportunity-core.js'):root.OpportunityCore;
const plannerProvider='google_planner_web';
const plannerCsv='planner_csv';
const socialLead='social_lead';
const SOCIAL_VARIANT_LIMIT=20;
const socialVariantId=id=>typeof id==='string'&&/^social-variant-[a-f0-9]{32}$/.test(id);
const LIMIT_ROWS=40;
const LIBRARY_LIMIT=20;
const LIBRARY_BUNDLE_LIMIT=8*1024*1024;
const librarySchema='onelab-discovery-library/v1';
const COMPARISON_LIMIT=3;
const MAX_WORKSPACE_BYTES=2*1024*1024;
const clean=(s,n=160)=>typeof s==='string'?s.replace(/\s+/g,' ').trim().slice(0,n):'';
const keyText=s=>clean(s,300).toLowerCase();
function validSeed(value){
 const s=String(value??'').replace(/\s+/g,' ').trim();
 if(!/^[A-Za-z0-9][A-Za-z0-9 '-]{1,79}$/.test(s)||!/[a-z]/i.test(s)||s.split(' ').length>10||
    /(?:gh[pousr]_|github_pat_|shpat_|ya29\.|sk-[a-z0-9]{12,}|(?:\D*\d){9})/i.test(s))return '';
 return s;
}
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const sensitive=/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}|shpat_|github_pat_|gh[pousr]_|ya29\.|Bearer\s+\S+|sk-[a-z0-9]{12,}/i;
const badWorkspace=()=>{throw Error('Hồ sơ OneLab không đúng định dạng hoặc có dữ liệu ngoài phạm vi.');};
function evidenceSource(value,kind){
 if(typeof value!=='string'||value.length>200||/[\x00-\x1f]/.test(value))return '';
 let source=value.trim();
 if(/^https?:\/\//i.test(source)){
  try{
   const url=new URL(source);
   if(url.protocol!=='https:'||url.username||url.password)return '';
   source=url.origin+url.pathname;
   if(kind==='social'&&['tiktok.com','www.tiktok.com'].includes(url.hostname)&&
      /^\/@[A-Za-z0-9._-]+\/video\/\d+\/?$/.test(url.pathname))return source;
  }catch{return '';}
 }
 return !sensitive.test(source)&&!source.includes('@')?source:'';
}
function socialLink(value){
 try{
  const url=new URL(value);
  if(url.protocol!=='https:'||url.username||url.password||url.port)return null;
  const host=url.hostname.replace(/^(www\.|m\.|old\.)/,'');
  const path=url.pathname.replace(/\/+$/,'');
  const formats={
   'tiktok.com':['TikTok',/^\/@[\w.-]+\/video\/(\d+)$/],
   'instagram.com':['Instagram',/^\/(?:reel|reels|p|tv)\/([\w-]+)$/],
   'facebook.com':['Facebook',/^\/(?:reel|watch\/live|[\w.-]+\/(?:videos|posts))\/([\w-]+)$/],
   'youtube.com':['YouTube',/^\/(?:shorts|live|embed)\/([\w-]{11})$/],
   'youtu.be':['YouTube',/^\/([\w-]{11})$/],
   'reddit.com':['Reddit',/^\/(?:r\/[\w]+\/)?comments\/([a-z0-9]+)(?:\/.*)?$/],
   'lifehacks.stackexchange.com':['Stack Exchange',/^\/questions\/(\d+)(?:\/.*)?$/],
   'diy.stackexchange.com':['Stack Exchange',/^\/questions\/(\d+)(?:\/.*)?$/],
   'pets.stackexchange.com':['Stack Exchange',/^\/questions\/(\d+)(?:\/.*)?$/]
  };
  if(!Object.hasOwn(formats,host))return null;
  const [network,pattern]=formats[host];
  const videoQuery=host==='youtube.com'&&path==='/watch';
  const facebookQuery=host==='facebook.com'&&path==='/watch';
  const groupPost=host==='facebook.com'?/^\/groups\/[\w.-]+\/(?:posts|permalink)\/(\d{1,32})$/.exec(path):null;
  const id=videoQuery||facebookQuery?url.searchParams.get('v'):groupPost?.[1]??pattern.exec(path)?.[1];
  if(!id||!(facebookQuery?/^\d+$/ :network==='YouTube'?/^[\w-]{11}$/ :/^[\w-]+$/).test(id))return null;
  const redditComment=network==='Reddit'?
   /^\/(?:r\/\w+\/)?comments\/[a-z0-9]+\/[\w-]+\/([a-z0-9]{1,16})$/.exec(path)?.[1]:null;
  const source=network==='YouTube'?'https://www.youtube.com/watch?v='+id:
   facebookQuery?'https://www.facebook.com/watch?v='+id:network==='Stack Exchange'?'https://'+host+'/questions/'+id:
   network==='Reddit'?'https://www.reddit.com/comments/'+id+(redditComment?'/_/'+redditComment:''):url.origin+path;
  const namespace=network==='Stack Exchange'?host:network;
  return {network,source,key:namespace+':'+id};
 }catch{return null;}
}
const socialSharePaths={
 'vm.tiktok.com':['TikTok',/^\/[\w-]{3,64}\/?$/],
 'vt.tiktok.com':['TikTok',/^\/[\w-]{3,64}\/?$/],
 'facebook.com':['Facebook',/^\/share\/(?:[rvp]\/)?[\w-]{3,64}\/?$/],
 'fb.watch':['Facebook',/^\/[\w-]{3,64}\/?$/],
 'instagram.com':['Instagram',/^\/share\/(?:(?:reel|p)\/)?[\w-]{3,64}\/?$/],
 'reddit.com':['Reddit',/^\/r\/\w+\/s\/[\w-]{3,64}\/?$/]
};
function socialShareLink(value){
 try{
  const url=new URL(value);
  if(url.protocol!=='https:'||url.username||url.password||url.port)return null;
  const host=url.hostname.replace(/^(www\.|m\.|old\.)/,'');
  if(!Object.hasOwn(socialSharePaths,host))return null;
  const [network,pattern]=socialSharePaths[host];
  if(!pattern.test(url.pathname))return null;
  const source=url.origin+url.pathname;
  return {network,source,key:'share:'+host+url.pathname.replace(/\/$/,'')};
 }catch{return null;}
}
const calendarDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
 Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const captureDate=value=>calendarDate(value)||(typeof value==='string'&&calendarDate(value.slice(0,10))&&
 value[10]==='T'&&value.length<40&&Number.isFinite(Date.parse(value)));
const amount=(x,min=0,max=1e12)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const safeText=(x,max)=>typeof x==='string'&&x.length<=max&&!!x.trim()&&!/[\x00-\x1f]/.test(x)&&!sensitive.test(x);
function plannerReport(raw,topic,readOn){
 const keyword=validSeed(raw?.keyword);
 if(!keyword||keyText(keyword)!==keyText(topic))throw Error('Báo cáo Keyword Planner không khớp từ khóa gốc.');
 try{return Opportunity.plannerReport(raw,keyword,readOn);}
 catch{throw Error('Không xác minh được phạm vi báo cáo Keyword Planner.');}
}
function variantPlannerReport(raw,keyword,readOn){
 const report=raw?.provider===plannerCsv?plannerCsvReport(raw,keyword):plannerReport(raw,keyword,readOn);
 const exact=report.rows.filter(row=>Opportunity.sameKeyword(row.keyword,keyword));
 if(exact.length!==1)throw Error('Báo cáo cần đúng một dòng trùng từ khóa của biến thể.');
 return {...report,rows:exact};
}
function plannerCsvReport(raw,topic){
 if(!validSeed(topic)||raw?.provider!==plannerCsv||raw.scope!=='confirmed_by_user'||raw.market!=='US'||raw.platform!=='google'||
    (raw.topic!==undefined&&raw.topic!==topic)||!calendarDate(raw.runAt)||!calendarDate(raw.startDate)||!calendarDate(raw.endDate)||
    raw.startDate>raw.endDate||raw.endDate>raw.runAt||!Array.isArray(raw.rows)||!raw.rows.length||raw.rows.length>60)badWorkspace();
 const seen=new Set(),rows=raw.rows.map(row=>{
  const keyword=clean(row?.keyword);
  if(!safeText(row?.keyword,80)||!/^[a-z][a-z0-9 '-]{1,79}$/i.test(keyword)||seen.has(keyText(keyword))||
     (row.volume!==null&&(!Number.isSafeInteger(row.volume)||!amount(row.volume)))||
     (row.volumeRange!==undefined&&(row.volume!==null||!Opportunity.validDiscoveryVolumeRange(row.volumeRange))))badWorkspace();
  seen.add(keyText(keyword));
  return {keyword,volume:row.volume,...(row.volumeRange?{volumeRange:{lower:row.volumeRange.lower,upper:row.volumeRange.upper}}:{})};
 });
 const {runAt,startDate,endDate}=raw;
 return {provider:plannerCsv,platform:'google',market:'US',scope:'confirmed_by_user',topic,runAt,startDate,endDate,rows};
}
function variantPlannerDecision(variant,planner){
 const previous=variant.planner;
 if(!previous||!Opportunity.sameKeyword(previous.keyword??previous.topic,variant.name))return 'apply';
 if(previous.runAt>planner.runAt||previous.endDate&&planner.endDate&&previous.endDate>planner.endDate)return 'older';
 const hasEstimate=report=>{
  const [row]=report.rows;
  return !!report.endDate&&(Number.isSafeInteger(row.monthlyVolume??row.volume)||!!row.volumeRange||
   !!row.monthly?.some(point=>Number.isSafeInteger(point.volume)));
 };
 if(hasEstimate(previous)&&!hasEstimate(planner))return 'missing';
 return JSON.stringify(previous)===JSON.stringify(planner)?'same':'apply';
}
function variantPlannerCsvPlan(raw,topic,variants){
 const report=plannerCsvReport(raw,topic);
 const rows=new Map(report.rows.map(row=>[keyText(row.keyword),row]));
 return variants.map(variant=>{
  const {id,name}=variant,row=rows.get(keyText(name));
  if(!row)return {id,name,status:'unmatched'};
  const planner={...report,topic:name,rows:[row]};
  return {id,name,planner,status:variantPlannerDecision(variant,planner)};
 });
}
function restoredReport(raw,topic,mode){
 if(mode==='live'&&raw?.provider===socialLead){
  if(raw.platform!=='social'||raw.market!=='US'||raw.topic!==topic||!calendarDate(raw.runAt)||!Array.isArray(raw.rows)||raw.rows.length)badWorkspace();
  const report={provider:socialLead,platform:'social',market:'US',topic,runAt:raw.runAt,rows:[]};
  if(raw.includeTopic!==undefined){
   if(typeof raw.includeTopic!=='boolean')badWorkspace();
   if(!raw.includeTopic)report.includeTopic=false;
  }
  if(raw.variants!==undefined){
   if(!Array.isArray(raw.variants)||raw.variants.length>SOCIAL_VARIANT_LIMIT)badWorkspace();
   const ids=new Set(),names=new Set();
   const variants=raw.variants.map(variant=>{
    const name=validSeed(variant?.name);
    if(!name||!socialVariantId(variant.id)||ids.has(variant.id)||names.has(keyText(name))||
       typeof variant.parentId!=='string'||!/^[a-z0-9][a-z0-9-]{0,239}$/.test(variant.parentId)||variant.parentId===variant.id)badWorkspace();
    ids.add(variant.id);names.add(keyText(name));
    const item={id:variant.id,name,parentId:variant.parentId};
    if(variant.planner!==undefined){
     const stored=variant.planner;
     if(![plannerProvider,plannerCsv].includes(stored?.provider)||stored.platform!=='google'||stored.rows?.length!==1)badWorkspace();
     try{item.planner=variantPlannerReport(stored,stored.keyword??stored.topic,stored.runAt);}catch{badWorkspace();}
    }
    return item;
   });
   if(variants.length)report.variants=variants;
  }
  if(report.includeTopic===false&&!report.variants?.length)badWorkspace();
  return report;
 }
 if(mode==='live'&&raw?.provider===plannerProvider){
  if(raw.platform!=='google')badWorkspace();
  try{return plannerReport(raw,topic,raw.runAt);}catch{badWorkspace();}
 }
 if(mode==='live'&&raw?.provider===plannerCsv)return plannerCsvReport(raw,topic);
 const modeAllows=mode==='sample'?raw?.provider==='keywordio_observation':['dataforseo_ideas','keywordtool'].includes(raw?.provider);
 const platform=raw?.provider==='keywordtool'?'amazon':'google';
 if(!object(raw)||!modeAllows||raw.market!=='US'||raw.platform!==platform||
    !Array.isArray(raw.rows)||raw.rows.length>LIMIT_ROWS||!captureDate(raw.runAt??raw.observedOn)||
    (raw.keyword!==undefined&&keyText(validSeed(raw.keyword))!==keyText(topic))||
    (raw.topic!==undefined&&keyText(validSeed(raw.topic))!==keyText(topic)))badWorkspace();
 const report={provider:raw.provider,market:'US',platform,runAt:raw.runAt??raw.observedOn,rows:[]};
 if(mode==='sample'){
  report.topic=topic;
  report.url='https://www.keyword.io/';
 }
 if(raw.keyword!==undefined)report.keyword=topic;
 if(raw.costUsd!=null&&amount(raw.costUsd))report.costUsd=raw.costUsd;
 if(raw.currency==='USD')report.currency='USD';
 if(raw.suggestionKind==='suggestions')report.suggestionKind=raw.suggestionKind;
 if(raw.startDate!==undefined||raw.endDate!==undefined){
  if(!calendarDate(raw.startDate)||!calendarDate(raw.endDate))badWorkspace();
  report.startDate=raw.startDate;report.endDate=raw.endDate;
 }
 for(const row of raw.rows){
  if(!object(row)||!safeText(row.keyword,250)||(row.market!==undefined&&row.market!=='US')||
     (row.platform!==undefined&&row.platform!==platform)||(row.provider!==undefined&&row.provider!==report.provider))badWorkspace();
  const result={keyword:row.keyword};
  if(mode!=='sample'){
   for(const key of ['volume','cpc','competitionIndex','cmp']){
    if(row[key]===undefined)continue;
    if(row[key]!==null&&(!amount(row[key])||(key==='volume'&&!Number.isSafeInteger(row[key]))))badWorkspace();
    result[key]=row[key];
   }
   if([null,'HIGH','MEDIUM','LOW'].includes(row.competition))result.competition=row.competition;
   if(row.monthly!==undefined){
    if(!Array.isArray(row.monthly)||row.monthly.length>48)badWorkspace();
    result.monthly=row.monthly.map(m=>{
     if(!object(m)||typeof m.month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(m.month)||
        (m.volume!==null&&(!Number.isSafeInteger(m.volume)||!amount(m.volume))))badWorkspace();
     return {month:m.month,volume:m.volume};
    });
   }
  }
  report.rows.push(result);
 }
 return report;
}
const numbersByKind={social:[],sold:['units'],quote:['landed','price','fees','reserve','buffer'],
 organic:['orders','refunds','days','creatives','delivered','contribution','unresolved']};
function socialProvenance(raw){
 const {date,publishedOn,searchQuery,geography,geographyBasis,availability}=raw;
 const entry={};
 if(publishedOn!==undefined){
  if(!calendarDate(publishedOn)||publishedOn>date)badWorkspace();
  entry.publishedOn=publishedOn;
 }
 if(searchQuery!==undefined){
  if(!safeText(searchQuery,120)||searchQuery.includes('@'))badWorkspace();
  entry.searchQuery=searchQuery;
 }
 if(geography!==undefined){
  if(!['US','outside_us','unknown'].includes(geography))badWorkspace();
  entry.geography=geography;
 }
 if(geographyBasis!==undefined){
  if(!safeText(geographyBasis,160)||geographyBasis.includes('@'))badWorkspace();
  entry.geographyBasis=geographyBasis;
 }
 if(availability!==undefined){
  if(!['available','unavailable','deleted','restricted'].includes(availability))badWorkspace();
  entry.availability=availability;
 }
 return entry;
}
function restoredEvidence(raw){
 if(!object(raw)||!Object.hasOwn(numbersByKind,raw.kind)||raw.market!=='US'||raw.verified!==true||
    !safeText(raw.candidateId,240)||!calendarDate(raw.date))badWorkspace();
 const source=raw.kind==='social'?(socialLink(raw.source)?.source||evidenceSource(raw.source,raw.kind)):evidenceSource(raw.source,raw.kind);
 if(raw.kind==='social'){
  if(!source.startsWith('https://')||!safeText(raw.buyerSignal,240)||!safeText(raw.demoIdea,240)||
     raw.buyerSignal.includes('@')||raw.demoIdea.includes('@'))badWorkspace();
  const entry={candidateId:raw.candidateId,kind:raw.kind,date:raw.date,source,verified:true,market:'US',buyerSignal:raw.buyerSignal,demoIdea:raw.demoIdea};
  if(raw.relatedSources!==undefined){
   if(!Array.isArray(raw.relatedSources)||raw.relatedSources.length>9||!socialLink(source))badWorkspace();
   const links=[socialLink(source),...raw.relatedSources.map(socialLink)];
   if(links.some(link=>!link)||new Set(links.map(link=>link.key)).size!==links.length)badWorkspace();
   entry.relatedSources=links.slice(1).map(link=>link.source);
  }
  Object.assign(entry,socialProvenance(raw));
  if(raw.signalType!==undefined){
   if(!['unclassified','problem','purchase','demo'].includes(raw.signalType))badWorkspace();
   entry.signalType=raw.signalType;
  }
  if(raw.independent!==undefined){
   if(typeof raw.independent!=='boolean')badWorkspace();
   entry.independent=raw.independent;
  }
  if(raw.socialGroup!==undefined){
   if(typeof raw.socialGroup!=='string'||!/^clip-[a-f0-9]{32}$/.test(raw.socialGroup))badWorkspace();
   entry.socialGroup=raw.socialGroup;
  }
  return entry;
 }
 const dateKey=raw.kind==='quote'?'validUntil':'startDate';
 const flag=raw.kind==='quote'?'samplePassed':'paidOrganic';
 if(!source||!calendarDate(raw[dateKey])||(raw.kind!=='sold'&&typeof raw[flag]!=='boolean'))badWorkspace();
 const result={candidateId:raw.candidateId,kind:raw.kind,date:raw.date,source,verified:true,market:'US',[dateKey]:raw[dateKey]};
 if(raw.kind==='quote'&&raw.quoteZip!==undefined){
  if(typeof raw.quoteZip!=='string'||!/^\d{5}$/.test(raw.quoteZip))badWorkspace();
  result.quoteZip=raw.quoteZip;
 }
 if(raw.kind!=='sold')result[flag]=raw[flag];
 for(const key of numbersByKind[raw.kind]){
  if(!amount(raw[key],-1e12))badWorkspace();
  result[key]=raw[key];
 }
 return result;
}
function workspaceData(raw){
 const topic=typeof raw?.topic==='string'?validSeed(raw.topic):'';
 if(!object(raw)||raw.schema!=='onelab-discovery/v1'||!['live','sample'].includes(raw.mode)||raw.market!=='US'||!topic||
    (raw.candidateRules!==undefined&&raw.candidateRules!==2)||
    !Array.isArray(raw.reports)||raw.reports.length<1||raw.reports.length>(raw.mode==='sample'?1:4+Number(raw.reports.some(report=>report?.provider===socialLead)))||
    !Array.isArray(raw.manual)||raw.manual.length>(raw.mode==='sample'?0:100))badWorkspace();
 const reports=raw.reports.map(report=>restoredReport(report,topic,raw.mode));
 if(new Set(reports.map(r=>r.provider)).size!==reports.length)badWorkspace();
 const compared=raw.compared??[];
 if(!Array.isArray(compared)||compared.length>COMPARISON_LIMIT||compared.some(id=>!safeText(id,240))||
    new Set(compared).size!==compared.length)badWorkspace();
 return {topic,mode:raw.mode,candidateRules:raw.candidateRules??1,reports,manual:raw.manual.map(restoredEvidence),selected:raw.selected,compared};
}
function workspacePayload({mode,topic,candidateRules,chosen,reports,manual,compared=[]}){
 return {schema:'onelab-discovery/v1',mode,market:'US',topic,selected:chosen,reports,manual,
  ...(candidateRules===2?{candidateRules}:{}),
  ...(compared.length?{compared}:{})};
}
function normalizeWorkspace(raw){
 const {topic,mode,candidateRules,reports,manual,selected,compared}=workspaceData(raw);
 return workspacePayload({topic,mode,candidateRules,reports,manual,chosen:safeText(selected,240)?selected:null,compared});
}
function compareCandidateDetails(before,after,beforeSocial,afterSocial){
 function changes(left,right,key){
  const a=new Map(left.map(row=>[key(row),row])),b=new Map(right.map(row=>[key(row),row]));
  return [...new Set([...a.keys(),...b.keys()])].flatMap(id=>{
   const first=a.get(id),second=b.get(id);
   return JSON.stringify(first)===JSON.stringify(second)?[]:[{before:first??null,after:second??null}];
  });
 }
 const criteria=changes(before?.breakdown??[],after?.breakdown??[],row=>row.key);
 const readings=changes(before?.keywordRows??[],after?.keywordRows??[],row=>JSON.stringify([row.provider,row.platform,keyText(row.keyword)]));
 const social=changes(beforeSocial,afterSocial,row=>socialLink(row.source)?.key??row.source);
 const oldReview=before?.signals?.socialReview??null,newReview=after?.signals?.socialReview??null;
 const socialReview=JSON.stringify(oldReview)===JSON.stringify(newReview)?null:{before:oldReview,after:newReview};
 return {criteria,readings,social,socialReview};
}
function socialByCandidate(manual=[]){
 const rows=new Map();
 for(const row of manual){
  if(row.kind!=='social')continue;
  if(!rows.has(row.candidateId))rows.set(row.candidateId,[]);
  rows.get(row.candidateId).push(row);
 }
 return rows;
}
function compareWorkspaceResults(before,after){
 if(keyText(before.topic)!==keyText(after.topic)||before.mode!==after.mode)throw Error('different_discovery_topic');
 const indexes=[before,after].map(({output})=>new Map(output.candidates.map(candidate=>[candidate.id,candidate])));
 const [left,right]=indexes,ids=new Set([...left.keys(),...right.keys()]);
 const oldSocial=socialByCandidate(before.manual),newSocial=socialByCandidate(after.manual);
 const counts={added:0,removed:0,changed:0,unchanged:0},candidates=[];
 for(const id of ids){
  const a=left.get(id),b=right.get(id);
  const details=compareCandidateDetails(a,b,oldSocial.get(id)??[],newSocial.get(id)??[]);
  const changed=a&&b&&(a.name!==b.name||a.stage!==b.stage||a.score!==b.score||details.criteria.length||details.readings.length||
    details.social.length||details.socialReview);
  const type=!a?'added':!b?'removed':changed?'changed':'unchanged';
  counts[type]++;
  if(type!=='unchanged')candidates.push({name:(b??a).name,type,before:a??null,after:b??null,...details});
 }
 const providers=new Set([...before.reports,...after.reports].map(report=>report.provider));
 const sources=[...providers].map(provider=>{
  const a=before.reports.find(report=>report.provider===provider),b=after.reports.find(report=>report.provider===provider);
  return {provider,before:a??null,after:b??null,changed:JSON.stringify(a)!==JSON.stringify(b)};
 });
 return {counts,candidates,sources};
}
function readLibraryBundle(raw){
 if(!object(raw)||Object.keys(raw).length!==2||raw.schema!==librarySchema||
    !Array.isArray(raw.workspaces)||raw.workspaces.length>LIBRARY_LIMIT)throw Error('invalid_discovery_library');
 return {schema:librarySchema,workspaces:raw.workspaces.map(entry=>{
  const {savedAt,workspace}=entry??{};
  if(!object(entry)||Object.keys(entry).length!==2||!captureDate(savedAt)||savedAt.length!==24||new Date(savedAt).toISOString()!==savedAt)
   throw Error('invalid_discovery_library');
  return {savedAt,workspace:normalizeWorkspace(workspace)};
 })};
}
async function discoveryWorkspaceId(snapshot){
 const digest=await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(snapshot));
 return [...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
}
function opportunityPayload(candidate,topic,asOf,reference=null){
 const rows=candidate.keywordRows.map(r=>({keyword:r.keyword,provider:r.provider,platform:r.platform,readOn:r.runAt,
  period:r.startDate&&r.endDate?[r.startDate,r.endDate]:null,volume:r.volume,...(r.captureOrigin?{captureOrigin:r.captureOrigin}:{}),
  ...(r.provider===plannerProvider&&r.monthly?.length?{monthly:r.monthly}:{}),...(r.volumeRange?{volumeRange:r.volumeRange}:{})}));
 const focus=rows.find(r=>Opportunity.sameKeyword(r.keyword,candidate.name))??rows.find(r=>r.keyword.length<=Opportunity.limits.keyword)??rows[0];
 if(!focus)throw Error('Ứng viên chưa có từ khóa để đưa vào hồ sơ.');
 const {trend}=candidate.signals??{};
 const trendRow=rows.find(r=>r.monthly?.length&&r.keyword===trend?.keyword&&r.provider===trend.provider);
 const selected=[focus,...rows.filter(r=>r!==focus)].slice(0,Opportunity.discoveryRowLimit);
 if(trendRow&&!selected.includes(trendRow))selected[selected.length-1]=trendRow;
 const csvRow=rows.find(r=>r.provider===plannerCsv&&(r.volume!==null||r.volumeRange))??rows.find(r=>r.provider===plannerCsv);
 if(csvRow&&!selected.some(r=>r.provider===plannerCsv))selected[selected.at(-1)===trendRow?selected.length-2:selected.length-1]=csvRow;
 const evidence=Opportunity.discoveryEvidence({candidate:candidate.name,topic,asOf,market:'US',focus:focus.keyword,
  rows:selected},asOf);
 return {evidence,reference};
}
function opportunitySocialReference(value,websiteDemo=false){
 const link=socialLink(value);
 return !link?(websiteDemo?Opportunity.reference(value)??'':''):
  link.network==='YouTube'?'https://youtu.be/'+link.key.slice('YouTube:'.length):link.source;
}
function demoReference(value){
 return socialLink(value)?.source??Opportunity.reference(value);
}
const api={plannerProvider,plannerCsv,LIMIT_ROWS,LIBRARY_LIMIT,LIBRARY_BUNDLE_LIMIT,librarySchema,COMPARISON_LIMIT,MAX_WORKSPACE_BYTES,SOCIAL_VARIANT_LIMIT,clean,keyText,validSeed,
 plannerReport,variantPlannerReport,plannerCsvReport,variantPlannerDecision,variantPlannerCsvPlan,evidenceSource,socialLead,socialLink,socialShareLink,demoReference,opportunitySocialReference,socialProvenance,badWorkspace,captureDate,workspaceData,workspacePayload,normalizeWorkspace,compareWorkspaceResults,readLibraryBundle,discoveryWorkspaceId,opportunityPayload};
if(typeof module!=='undefined')module.exports=api;else root.DiscoverySession=api;
})(globalThis);

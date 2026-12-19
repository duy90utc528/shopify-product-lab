/* OneLab Discovery workflow. All live requests are explicit and bounded. */
(function(root){
'use strict';
const Opportunity=typeof module!=='undefined'?require('./opportunity-core.js'):root.OpportunityCore;
const Session=typeof module!=='undefined'?require('./discovery-session.js'):root.DiscoverySession;
const {plannerProvider,plannerCsv,LIMIT_ROWS,COMPARISON_LIMIT,MAX_WORKSPACE_BYTES,SOCIAL_VARIANT_LIMIT,clean,keyText,validSeed,
 plannerReport,variantPlannerReport,plannerCsvReport,evidenceSource,socialLead,socialLink,socialShareLink,badWorkspace,captureDate,workspaceData,workspacePayload,normalizeWorkspace,opportunityPayload}=Session;
const SETUPS=[
 {id:plannerProvider,job:'Lấy ý tưởng và mức volume từ phiên Keyword Planner đã kết nối.',paid:false},
 {id:'dataforseo_ideas',job:'Lấy ý tưởng liên quan và xu hướng/volume khi có.',paid:true},
 {id:'keywordtool',job:'Gợi ý từ nền tảng mua sắm; không đo đơn Amazon.',paid:true}
].map(source=>({...source,label:Opportunity.discoverySources[source.id].label}));
const ERROR={
 provider_not_configured:'Chưa kết nối nguồn trong cấu hình riêng tư.',
 paid_confirmation_required:'Thiếu xác nhận dùng credit.',
 rate_limited:'Đã chạm giới hạn lượt gọi. Không tự thử lại.',
 provider_quota:'Nguồn báo đã hết quota hoặc credit.',
 provider_auth_failed:'Nguồn từ chối quyền truy cập.',
 provider_timeout:'Nguồn chưa phản hồi đúng hạn. Có thể đã trừ quota.',
 provider_unavailable:'Nguồn không khả dụng.',
 provider_invalid_response:'Định dạng trả về không hợp lệ.',
 invalid_query:'Từ khóa không phù hợp với nguồn.'
};
const CANDIDATE_PAGE_SIZE=24;
const TAB_HISTORY_LIMIT=5;
const TAB_HISTORY_MAX_LENGTH=MAX_WORKSPACE_BYTES+2048;
const tabHistorySchema='onelab-discovery-tab-history/v1';
const rejectionLabels={
 problem:'Câu hỏi hoặc cụm chưa chỉ rõ mặt hàng',
 unrelated:'Ngoài ngách đang tìm',
 ambiguous:'Cụm so sánh chưa rõ mặt hàng',
 brand:'Thương hiệu hoặc nhà bán',
 noise:'Dòng không phù hợp làm truy vấn'
};
function rejectionGroups(rejected,topic){
 const groups=new Map(Object.keys(rejectionLabels).map(kind=>[kind,new Map()]));
 for(const [index,item] of rejected.entries()){
  const group=groups.get(item.kind);
  if(!group)continue;
  const key=keyText(item.text)||index;
  let row=group.get(key);
  if(!row){row={text:item.text,reason:item.reason,sources:[],seed:''};group.set(key,row);}
  if(!item.provider)continue;
  if(!row.sources.some(s=>s.provider===item.provider&&s.runAt===item.runAt&&s.captureOrigin===item.captureOrigin)){
   const {provider,runAt,captureOrigin}=item;
   row.sources.push({provider,runAt,captureOrigin});
  }
  if(!row.seed&&(item.kind==='problem'||item.kind==='unrelated')){
   const seed=validSeed(item.text);
   if(seed&&keyText(seed)!==keyText(topic)&&Opportunity.plannerQuery(seed))row.seed=seed;
  }
 }
 return [...groups].filter(([,rows])=>rows.size).map(([kind,rows])=>({kind,rows:[...rows.values()]}));
}
function buildPlan(seed,flags){
 const q=validSeed(seed);
 if(!q)return [];
 return SETUPS.map(x=>({...x,enabled:flags[x.id]===true,query:{
  provider:x.id,keyword:q,...(x.id==='keywordtool'?{platform:'amazon',suggestionKind:'suggestions'}:{})
 }}));
}
function safeURL(value){
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&u.hostname==='www.ebay.com'?u.href:'';}
 catch{return '';}
}
function hostReport(raw,job,readOn=new Date().toISOString().slice(0,10)){
 if(job.id===plannerProvider)return plannerReport(raw,job.query.keyword,readOn);
 if(!raw||raw.provider!==job.id||!Array.isArray(raw.rows)||raw.rows.length>200||
    (job.id==='keywordtool'&&raw.platform!=='amazon'))throw Error('Phản hồi không khớp nguồn/nền tảng đã chọn.');
 return {...raw,rows:raw.rows.slice(0,LIMIT_ROWS),market:'US',platform:job.id==='keywordtool'?'amazon':'google'};
}
function listingRows(data,at){
 if(data?.provider!=='ebay_browse'||!Array.isArray(data.rows))throw Error('Phản hồi danh mục eBay không hợp lệ.');
 return data.rows.slice(0,30).filter(x=>x&&x.currency==='USD'&&Number.isFinite(x.price)&&x.price>=0&&safeURL(x.url)&&clean(x.title)).map(x=>({
  itemId:clean(x.itemId,100),title:clean(x.title,260),url:safeURL(x.url),price:x.price,currency:'USD',market:'US',observedAt:at
 }));
}
function marketingPayload(candidate, reports, runAt=new Date().toISOString()){
 const keys=new Set((candidate.keywords??[]).map(x=>keyText(typeof x==='string'?x:x.keyword)));
 const rows=[];
 const scoped=reports.find(report=>report.provider===socialLead)?.variants?.find(variant=>variant.id===candidate.id)?.planner;
 const applicable=candidate.variantOf?(scoped&&Opportunity.sameKeyword(scoped.keyword??scoped.topic,candidate.name)?[scoped]:[]):reports;
 for(const report of applicable){
  const allowedRows=(report.rows??[]).filter(x=>keys.has(keyText(x.keyword)));
  for(const x of allowedRows.slice(0,20)){
   const keyword=clean(x.keyword,150);
   if(!keyword)continue;
   const planner=report.provider===plannerProvider,csv=report.provider===plannerCsv;
   const reading=planner||csv?candidate.keywordRows?.find(row=>row.provider===report.provider&&keyText(row.keyword)===keyText(keyword)):x;
   const volume=reading?.volume;
   const note=planner?'Keyword Planner · US · English · Google Search. Mức volume ước tính của từng cụm.':
    csv?Opportunity.discoverySources[plannerCsv].label+'.':
    report.market+' · '+clean(report.platform||'không ghi nền tảng',50)+' · '+
    (report.provider==='keywordio_observation'?'Gợi ý quan sát, không có số volume.':'Gợi ý/ước tính từ nguồn; không phải đơn bán.');
   const origin=planner?Opportunity.plannerOriginNote(report):'';
   rows.push({keyword,provider:report.provider,runAt:report.runAt??runAt,note:origin?note+' '+origin:note,market:report.market,platform:report.platform??null,
     ...(report.startDate&&report.endDate?{startDate:report.startDate,endDate:report.endDate}:{}),
     ...(Number.isFinite(volume)&&volume>=0?{volume}:{}),...(csv&&reading?.volumeRange?{volumeRange:reading.volumeRange}:{})});
   if(rows.length===100)break;
  }
  if(rows.length===100)break;
 }
 return {schema:'onelab-keywords/v1',runAt,rows};
}
function socialSearchLinks(keyword){
 const query=validSeed(keyword);
 if(!query)return [];
 const sites=[['TikTok','tiktok.com'],['YouTube','youtube.com/watch'],['Reddit','reddit.com/r/'],
  ['Instagram Reels','instagram.com/reel/'],['Facebook Reels','facebook.com/reel/'],['Nhóm Facebook','facebook.com/groups/']];
 return [
  {label:'Tìm trên TikTok',url:'https://www.tiktok.com/search/video?'+new URLSearchParams({q:query})},
  {label:'Tìm trên YouTube',url:'https://www.youtube.com/results?'+new URLSearchParams({search_query:query})},
  ...sites.map(([label,site])=>({label:label+' qua Google',url:'https://www.google.com/search?'+new URLSearchParams({q:'site:'+site+' '+query})}))
 ];
}
function readWorkspace(content,discover,asOf){
 if(typeof content!=='string'||content.length>MAX_WORKSPACE_BYTES)badWorkspace();
 let raw;
 try{raw=JSON.parse(content.replace(/^\uFEFF/,''));}catch{badWorkspace();}
 const {topic,mode,candidateRules,reports,manual,selected,compared}=workspaceData(raw);
 const output=discover({topic,market:'US',asOf,candidateRules,reports,manual,listings:[]});
 const chosen=output.candidates.some(c=>c.id===selected)?selected:null;
 return {topic,mode,candidateRules,reports,manual,output,chosen,compared:compared.filter(id=>output.candidates.some(c=>c.id===id))};
}
function discoveryTabSnapshot(state){
 const text=JSON.stringify(normalizeWorkspace(workspacePayload(state)));
 if(text.length>MAX_WORKSPACE_BYTES)badWorkspace();
 return text;
}
const tabTopicKey=snapshot=>snapshot.mode+'|'+keyText(snapshot.topic);
function readDiscoveryTabHistory(text){
 if(text===null)return [];
 if(typeof text!=='string'||text.length>TAB_HISTORY_MAX_LENGTH)badWorkspace();
 const raw=JSON.parse(text);
 if(raw?.schema!==tabHistorySchema)return [{snapshot:normalizeWorkspace(raw),savedAt:null}];
 if(!Array.isArray(raw.entries)||!raw.entries.length||raw.entries.length>TAB_HISTORY_LIMIT)badWorkspace();
 const seen=new Set();
 return raw.entries.map(({snapshot,savedAt})=>{
  const clean=normalizeWorkspace(snapshot),key=tabTopicKey(clean);
  const timestampValid=savedAt===null||captureDate(savedAt)&&savedAt.length===24&&new Date(savedAt).toISOString()===savedAt;
  if(!timestampValid||seen.has(key))badWorkspace();
  seen.add(key);
  return {snapshot:clean,savedAt};
 });
}
function updateDiscoveryTabHistory(entries,state,savedAt){
 const snapshotText=discoveryTabSnapshot(state);
 const snapshot=JSON.parse(snapshotText),key=tabTopicKey(snapshot);
 const current=entries[0];
 if(current?.savedAt&&JSON.stringify(current.snapshot)===snapshotText)return {entries,text:null,pruned:0};
 const others=entries.filter(entry=>tabTopicKey(entry.snapshot)!==key);
 const next=[{snapshot,savedAt},...others].slice(0,TAB_HISTORY_LIMIT);
 let text=JSON.stringify({schema:tabHistorySchema,entries:next});
 while(text.length>TAB_HISTORY_MAX_LENGTH&&next.length>1){
  next.pop();
  text=JSON.stringify({schema:tabHistorySchema,entries:next});
 }
 if(text.length>TAB_HISTORY_MAX_LENGTH)badWorkspace();
 return {entries:next,text,pruned:others.length+1-next.length};
}
function readPlannerUndo(text,workspace){
 if(!text||text.length>65536||workspace.mode!=='live')return null;
 const data=JSON.parse(text),replaced=workspace.reports.find(report=>report.provider===plannerProvider);
 if(!data||!replaced||JSON.stringify(data.replaced)!==JSON.stringify(replaced))return null;
 const id=value=>typeof value==='string'&&value.length>0&&value.length<=240;
 const validChoice=value=>value===null||id(value);
 const validCompared=values=>Array.isArray(values)&&values.length<=COMPARISON_LIMIT&&values.every(id)&&
  new Set(values).size===values.length;
 const {index,chosen,chosenAfter,compared,comparedAfter}=data;
 if(!Number.isInteger(index)||index<0||index>=workspace.reports.length||!validChoice(chosen)||!validChoice(chosenAfter)||
    !validCompared(compared)||!validCompared(comparedAfter)||data.previous?.provider!==plannerProvider||data.previous.platform!=='google')return null;
 const previous=plannerReport(data.previous,workspace.topic,data.previous.runAt);
 return {previous,replaced,index,chosen,chosenAfter,compared,comparedAfter};
}
function shortlistPlanner(rows,keyword){
 return rows.filter(row=>[plannerProvider,plannerCsv].includes(row.provider)&&row.platform==='google'&&
  Opportunity.sameKeyword(row.keyword,keyword)&&(Number.isFinite(row.volume)||row.volumeRange))
  .sort((a,b)=>b.runAt.localeCompare(a.runAt))[0];
}
if(typeof module!=='undefined'){module.exports={validSeed,rejectionGroups,buildPlan,hostReport,plannerReport,plannerCsvReport,listingRows,marketingPayload,opportunityPayload,socialSearchLinks,readWorkspace,discoveryTabSnapshot,readDiscoveryTabHistory,updateDiscoveryTabHistory,readPlannerUndo,shortlistPlanner};return;}
const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cur=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const qty=new Intl.NumberFormat('vi-VN');
const formatRange=range=>qty.format(range.lower)+'–'+qty.format(range.upper);
const sourceLabel=id=>id===socialLead?'Ứng viên tự ghi nhận':Opportunity.discoverySources[id]?.label??id;
const scopeDates=row=>row.startDate&&row.endDate?' · '+row.startDate+' đến '+row.endDate:' · kỳ chưa rõ';
const originSuffix=row=>row.captureOrigin?' · '+Opportunity.plannerOriginNote(row):'';
const reportSummary=report=>(report.runAt?.slice(0,10)||'Chưa có ngày')+' · '+(report.provider===socialLead?'Chưa đo nhu cầu':report.rows.length+' dòng')+
 ([plannerProvider,plannerCsv].includes(report.provider)?scopeDates(report)+originSuffix(report):'');
const state={flags:{},plannerConfig:null,plannerHealth:null,plannerVerifiedAt:'',topic:'',reports:[],manual:[],runLog:[],mode:'',candidateRules:2,restored:false,output:null,chosen:null,compared:[],plan:[],busy:false,ebay:null,ebayTimer:null};
const plannerWait=root.Lab.plannerLookupWait(updatePlannerControls);
const savedPlannerPath='./api/planner-reports',savedPlannerMenu=$('disc-planner-library-report');
const savedPlannerStatus=$('disc-planner-library-status');
const plannerReviewDialog=$('disc-planner-review');
const tiktokPreview=$('disc-tiktok-preview'),tiktokPlayer=$('disc-tiktok-player');
const discoveryLibraryPath='./api/discovery-workspaces',discoveryLibraryMenu=$('disc-workspace-choice');
let discoveryLibraryRows=null,discoveryLibraryBusy=false;
let sharedSocialKey=null;
let discoveryUsageId=null;
let savedDiscoverySource=null;
let comparedWorkspaceIds=null;
let loadingSavedPlannerList=false,savedPlannerListLoaded=false;
let plannerReview=null,plannerUndo=null;
let plannerRunning=false;
let socialEdit=null;
const socialLinkPreviews=new Map();
const quoteDrafts=new Map(),quoteDraftFields=['date','source','validUntil','quoteZip','price','landed','fees','reserve','buffer'];
let activeQuoteDraft=null;
let groupingRecord=null;
let variantFormCandidate=null;
const youtubeReferences=new Map();
let youtubePending=null;
let candidatePage=0;
let opportunityMatches=null;
let failedAttempt=null,retryPlan=false;
const tabKey='onelab.discovery-session.tab.v1',tabPreference=tabKey+'.keep',plannerUndoKey=tabKey+'.planner-undo';
const tabKeep=$('disc-tab-keep'),tabMenu=$('disc-tab-history');
let tabEntries=[],tabAvailable=true,tabUnreadable=false;
try{
 tabKeep.checked=sessionStorage.getItem(tabPreference)!=='off';
 const text=sessionStorage.getItem(tabKey);
 try{tabEntries=readDiscoveryTabHistory(text);}
 catch{tabUnreadable=true;}
}catch{tabAvailable=false;tabKeep.checked=false;}
function tabControls(selection=tabMenu.value){
 tabKeep.disabled=!tabAvailable||state.busy;
 $('disc-tab-history-picker').hidden=!tabEntries.length;
 const choices=tabEntries.map(({snapshot,savedAt})=>[tabTopicKey(snapshot),snapshot.topic+
  (snapshot.mode==='sample'?' · Hồ sơ mẫu':'')+(savedAt?' · '+savedAt.slice(0,10)+' '+savedAt.slice(11,16)+' UTC':'')]);
 if(choices.length!==tabMenu.options.length||choices.some(([key,label],i)=>tabMenu.options[i]?.value!==key||tabMenu.options[i]?.text!==label))
  tabMenu.replaceChildren(...choices.map(([key,label])=>new Option(label,key)));
 tabMenu.value=choices.some(([key])=>key===selection)?selection:choices[0]?.[0]??'';
 tabMenu.disabled=state.busy;
 $('disc-tab-open').hidden=!tabEntries.length;
 $('disc-tab-open').disabled=state.busy;
 const clear=$('disc-tab-clear');
 clear.hidden=!tabEntries.length&&!tabUnreadable;
 clear.disabled=state.busy;
 clear.textContent=tabEntries.length>1?'Bỏ tất cả bản lưu trong tab':'Bỏ bản lưu trong tab';
}
function tabStatus(text){
 $('disc-tab-status').textContent=text;
 $('disc-tab-status').hidden=!text;
}
function persistPlannerUndo(){
 if(!tabAvailable)return;
 try{
  if(tabKeep.checked&&plannerUndo&&tabEntries[0]?.snapshot.reports.some(report=>JSON.stringify(report)===JSON.stringify(plannerUndo.replaced)))
   sessionStorage.setItem(plannerUndoKey,JSON.stringify(plannerUndo));
  else sessionStorage.removeItem(plannerUndoKey);
 }catch{/* Undo remains available while the current page is open. */}
}
function saveDiscoveryTab(snapshot=state,savedAt=new Date().toISOString()){
 if(!tabAvailable||!tabKeep.checked||!snapshot.reports.length)return false;
 try{
  const stored=updateDiscoveryTabHistory(tabEntries,snapshot,savedAt);
  if(stored.text!==null)sessionStorage.setItem(tabKey,stored.text);
  tabEntries=stored.entries;tabUnreadable=false;
  persistPlannerUndo();
  tabStatus('Đã lưu phiên trong tab này.'+(stored.pruned?' '+stored.pruned+' bản lưu cũ nhất đã rời lịch sử của tab.':''));
  tabControls(tabTopicKey(tabEntries[0].snapshot));
  return true;
 }catch{
  tabStatus('Chưa lưu được phiên trong tab. Có thể tải hồ sơ JSON để giữ dữ liệu.');
  return false;
 }
}
function tabSwitchNotice(){
 const entry=tabEntries.find(item=>tabTopicKey(item.snapshot)===tabTopicKey(state));
 try{
  if(entry&&JSON.stringify(entry.snapshot)===discoveryTabSnapshot(state))
   return 'Anh có thể quay lại phiên hiện tại từ danh sách bản lưu trong tab.';
 }catch{}
 return 'Tải hồ sơ JSON nếu cần giữ phiên hiện tại.';
}
const display=code=>ERROR[code]||'Không đọc được nguồn. Dữ liệu từ các nguồn khác vẫn giữ nguyên.';
function alert(s){$('notice').textContent=s||'';}
async function request(path,data,timeout=48000,signal){
 const controller=new AbortController();
 const abort=()=>controller.abort();
 if(signal?.aborted)abort();
 else signal?.addEventListener('abort',abort,{once:true});
 const limit=setTimeout(()=>controller.abort(),timeout);
 try{
  const res=await fetch(path,{method:data?'POST':'GET',credentials:'same-origin',cache:'no-store',signal:controller.signal,
   ...(data?{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
  let json;try{json=await res.json();}catch{throw Error('Máy chủ không trả JSON.');}
  const planner=data?.provider===plannerProvider;
  const configRead=path==='./api/research/capabilities';
  const config=res.headers.get('x-onelab-planner-config');
  if(planner||configRead){
   plannerWait.update(res.headers,json);
   if(configRead||config){
    state.plannerConfig=config;
    state.plannerHealth=res.headers.get('x-onelab-planner-status');
    state.plannerVerifiedAt=root.Lab.plannerVerificationTime(res.headers);
    if(planner&&(config!=='loaded'||state.plannerHealth==='rejected'))state.flags[plannerProvider]=false;
   }
  }
  if(!res.ok){
   const rejected=planner&&json?.error==='provider_auth_failed';
   if(rejected&&state.plannerConfig&&(!config||state.plannerHealth==='rejected')){
    state.plannerHealth='rejected';state.flags[plannerProvider]=false;providersUI();
    updatePlannerControls();
   }
   const message=rejected?'Google đã từ chối phiên. Mở Keyword Lab để kiểm tra cấu hình.':
    planner&&json?.error==='provider_not_configured'?'Chưa có phiên Google Ads sử dụng được. Mở Keyword Lab để xem cấu hình.':
    root.Lab.researchRetryMessage(json)||display(json?.error);
   throw Object.assign(Error(message),{code:json?.error});
  }
  return json;
 }catch(e){if(e.name==='AbortError')throw Error(ERROR.provider_timeout);throw e;}
 finally{clearTimeout(limit);signal?.removeEventListener('abort',abort);}
}
function plannerLookupMessage(){
 if(state.plannerHealth==='rejected')return 'Google đã từ chối phiên. Mở Keyword Lab để nạp lại cấu hình.';
 if(plannerRunning)return 'Đang tra Keyword Planner.';
 return plannerWait.message();
}
function updatePlannerControls(){
 planButtons();
 document.dispatchEvent(new Event('plannerlookupchange'));
}
async function queryPlanner(keyword,signal){
 const message=plannerLookupMessage();
 if(message)throw Error(message);
 plannerRunning=true;updatePlannerControls();
 try{return await request('./api/research/query',{provider:plannerProvider,keyword},signal?19000:48000,signal);}
 finally{plannerRunning=false;providersUI();updatePlannerControls();}
}
function providersUI(){
 $('providers').innerHTML=[...SETUPS,{id:'ebay_browse',label:'eBay US · listing',job:'Đối chiếu sản phẩm đang được chào bán, không phải giao dịch đã bán.'}]
 .map(x=>{
  const planner=x.id===plannerProvider;
  const enabled=state.flags[x.id];
  const invalid=planner&&!enabled&&state.plannerConfig!=='missing'&&Object.hasOwn(root.Lab.plannerFileGuide,state.plannerConfig);
  const rejected=planner&&state.plannerHealth==='rejected';
  const accepted=planner&&enabled&&state.plannerHealth==='accepted';
  const status=rejected?'Google đã từ chối phiên':accepted?'Google đã trả kết quả ở lần tra trước':invalid?'cần kiểm tra cấu hình':enabled?'đã cấu hình':'chưa kết nối';
  const verified=(accepted||rejected)&&state.plannerVerifiedAt?' · '+state.plannerVerifiedAt:'';
  const job=rejected?'Nạp tệp phiên mới trong Keyword Lab.':invalid?'Mở Keyword Lab để xem nguyên nhân và cách nạp lại cấu hình.':
   planner&&enabled?(accepted?'':'Phiên Google được kiểm tra khi anh chủ động tra từ khóa.'):x.job;
  return '<div class="provider-line"><strong>'+esc(x.label)+' · '+status+esc(verified)+'</strong>'+esc(job)+'</div>';
 }).join('');
}
async function checkProviders(){
 try{
  const plannerBefore=state.flags[plannerProvider];
  const x=await request('./api/research/capabilities',null,10000);
  for(const id of [...SETUPS.map(x=>x.id),'ebay_browse','youtube'])state.flags[id]=x[id]===true;
  if(state.plannerHealth==='rejected')state.flags[plannerProvider]=false;
  if(!state.busy&&state.plan.length&&plannerBefore!==state.flags[plannerProvider]){
   resetPlan();alert('Trạng thái Keyword Planner đã đổi. Xem lại các lượt tra trước khi xác nhận.');
  }
 }
 catch{if(!state.busy&&!state.output)alert('Chưa xác minh được nguồn trực tiếp. Có thể thử hồ sơ craft US mà không gọi API.');}
 providersUI();
 updatePlannerControls();
 renderYoutube();
 renderProductVideoControls();
}
function checkedJobs(){
 return state.plan.filter(x=>x.enabled&&state.flags[x.id]&&$('policy-'+x.id)?.checked);
}
function plannerPlanMessage(){
 const chosen=state.plan.some(job=>job.id===plannerProvider&&job.enabled)&&$('policy-'+plannerProvider)?.checked;
 if(!chosen)return '';
 if(!state.flags[plannerProvider])return 'Keyword Planner cần kết nối lại. Bỏ chọn nguồn này nếu muốn chạy các nguồn khác.';
 return plannerLookupMessage();
}
function planButtons(){
 const wait=plannerPlanMessage(),note=$('discovery-plan-planner-wait');
 note.textContent=wait;
 note.hidden=!wait;
 $('run').disabled=state.busy||!$('approve').checked||!checkedJobs().length||!!wait;
}
function resetPlan(){
 $('approve').checked=false;$('request-plan').hidden=true;state.plan=[];retryPlan=false;
 planButtons();
}
function prepare(){
 prepareSources($('seed').value);
}
function prepareSources(value,sourceIds=null){
 const seed=validSeed(value);
 if(!seed){alert('Nhập 2–80 ký tự tiếng Anh, tối đa 10 từ, không đưa thông tin cá nhân hay khóa truy cập.');return;}
 const sources=buildPlan(seed,state.flags);
 retryPlan=!!sourceIds;
 state.plan=sourceIds?sources.filter(job=>sourceIds.includes(job.id)):sources;
 $('plan-rows').innerHTML=state.plan.map(x=>'<div class="disc-plan-row"><label class="check"><input type="checkbox" id="policy-'+x.id+'" '+(x.enabled?'checked':'disabled')+'><span><b>'+esc(x.label)+'</b> · '+
  (x.enabled?(x.paid?'1 lượt trả phí/credit':'1 lượt đọc Keyword Planner'):'chưa kết nối')+'<br>'+esc(x.job)+' Từ khóa: '+esc(seed)+'</span></label></div>').join('');
 for(const j of state.plan)$('policy-'+j.id).addEventListener('change',()=>{$('approve').checked=false;planButtons();});
 $('request-plan').hidden=false;$('approve').checked=false;planButtons();
 alert(checkedJobs().length?(retryPlan?'Kiểm tra các nguồn gặp lỗi và khoản phí trước khi xác nhận tra lại.':
  'Kiểm tra các lượt gọi và khoản phí của nhà cung cấp trước khi xác nhận.'):
  retryPlan?'Các nguồn gặp lỗi cần kết nối lại trước khi tra.':'Chưa có nguồn trực tiếp để chạy. Hồ sơ ví dụ không yêu cầu khóa.');
}
function focusPlan(){
 const title=$('discovery-plan-title');
 title.focus({preventScroll:true});title.scrollIntoView({block:'start'});
}
function prepareRetry(){
 if(state.busy||!failedAttempt)return;
 const {topic,failures}=failedAttempt;
 $('seed').value=topic;
 prepareSources(topic,failures.map(failure=>failure.id));
 focusPlan();
}
function evaluateDiscovery(topic,reports,manual,candidateRules=state.candidateRules){
 return root.DiscoveryEngine.discover({topic,reports,manual,candidateRules,market:'US',asOf:new Date().toISOString().slice(0,10),listings:[]});
}
function calc(focusKeyword){
 if(!root.DiscoveryEngine?.discover){alert('Không tải được bộ sàng lọc sản phẩm.');return;}
 showDiscovery(evaluateDiscovery(state.topic,state.reports,state.manual),focusKeyword);
}
function showDiscovery(output,focusKeyword){
 state.output=output;
 if(focusKeyword){
  const candidate=state.output.candidates.find(c=>c.keywordRows.some(row=>
   row.provider===plannerProvider&&Opportunity.sameKeyword(row.keyword,focusKeyword)));
  state.chosen=candidate?.id??null;
  opportunityMatches=null;
 }
 if(state.chosen&&!chosen())state.chosen=null;
 state.compared=state.compared.filter(id=>state.output.candidates.some(c=>c.id===id));
 render();
 saveDiscoveryTab();
}
function chosen(){return state.output?.candidates.find(x=>x.id===state.chosen);}
function renderOpportunityMatches(){
 const group=opportunityMatches,rows=group?.cases??[];
 const status=$('discovery-match-status'),list=$('discovery-match-results'),more=$('discovery-match-more');
 $('discovery-find-opportunity').disabled=state.busy||!!group?.loading;
 status.textContent=group?.loading?'Đang tìm hồ sơ…':group?.error?'Chưa đọc được hồ sơ. Thử lại khi kết nối ổn định.':
  group?rows.length+' hồ sơ cùng ứng viên.':'';
 status.hidden=!status.textContent;
 list.innerHTML=rows.map(row=>{
  const detail=[row.archivedAt?'Lưu trữ':'Đang theo dõi','Cập nhật '+row.updatedAt.slice(0,10),'Ngách “'+row.discoveryTopic+'”'];
  if(row.keyword)detail.push('Từ khóa “'+row.keyword+'”');
  const update=!row.archivedAt&&Opportunity.sameKeyword(row.discoveryTopic,state.topic)?
   '<button type="button" class="soft" data-discovery-update="'+esc(row.id)+'"'+(state.busy?' disabled':'')+
   ' aria-label="'+esc('So với báo cáo mới · '+row.title)+'">So với báo cáo mới</button>':'';
  return '<li><a href="./opportunity.html#case='+esc(row.id)+'" target="_blank" rel="noopener">'+esc(row.title)+'</a>'+
   '<p class="quiet">'+esc(detail.join(' · '))+'</p>'+update+'</li>';
 }).join('');
 list.hidden=!rows.length;
 more.hidden=!group?.next;
 more.disabled=state.busy||!!group?.loading;
}
async function findOpportunities(append=false){
 const candidate=chosen();
 if(!candidate||state.busy||opportunityMatches?.loading||append&&!opportunityMatches?.next)return;
 const group=append?opportunityMatches:{cases:[],next:null};
 opportunityMatches=group;group.loading=true;group.error=false;renderOpportunityMatches();
 const params=new URLSearchParams({candidate:candidate.name,view:append?'archived':'all'});
 if(append)params.set('before',group.next);
 try{
  const result=await request('./api/opportunities?'+params,null,10000);
  if(opportunityMatches!==group)return;
  const seen=new Set(group.cases.map(row=>row.id));
  for(const row of result.cases){
   if(seen.has(row.id)||!Opportunity.validId(row.id))continue;
   seen.add(row.id);group.cases.push(row);
  }
  group.next=result.next;
 }catch{group.error=true;}
 finally{
  group.loading=false;
  if(opportunityMatches===group)renderOpportunityMatches();
 }
}
function comparisonVolume(c){
 const value=c.signals.volume;
 const row=value===null?c.keywordRows.find(r=>r.volumeRange):c.keywordRows.find(r=>r.keyword===c.signals.volumeKeyword&&r.volume===value);
 if(!row)return 'Chưa có volume áp dụng';
 const volume=value===null?formatRange(row.volumeRange)+'/tháng (khoảng)':qty.format(value)+'/tháng';
 return '<strong>'+esc(volume)+'</strong><small>'+esc('“'+row.keyword+'” · '+sourceLabel(row.provider)+scopeDates(row)+originSuffix(row))+'</small>';
}
function trendReadingLabel(reading){
 const expectedPlatform=Opportunity.discoverySources[reading.provider]?.platform;
 const platform=reading.platform===expectedPlatform?'':' · '+reading.platform;
 return sourceLabel(reading.provider)+platform+' · “'+reading.keyword+'” · '+reading.runAt+originSuffix(reading);
}
const trendReadingKey=reading=>JSON.stringify([reading.keyword,reading.provider,reading.platform,reading.runAt]);
function renderTrendReading(candidate){
 const {trendReadings}=candidate.signals;
 const key=$('discovery-trend-reading').value;
 const reading=trendReadings.find(entry=>trendReadingKey(entry)===key);
 const out=$('discovery-trend-data');
 if(!reading){out.replaceChildren();return;}
 const max=Math.max(1,...trendReadings.flatMap(entry=>entry.window.map(point=>point.volume??0)));
 const amount=n=>qty.format(n)+' lượt/tháng';
 const windowRows=months=>months.map(({month,volume,duplicate})=>'<tr><th scope="row">'+esc(month)+'</th><td>'+
  (volume===null?(duplicate?'Trùng số liệu':'Chưa có số'):
   '<div class="disc-trend-value"><span>'+qty.format(volume)+'</span><meter min="0" max="'+max+'" value="'+volume+'" aria-hidden="true"></meter></div>')+
  '</td></tr>').join('');
 out.innerHTML='<p class="quiet">'+esc(trendReadingLabel(reading))+'</p>'+
  (reading===candidate.signals.trend?'':'<p>'+esc(reading.reason)+'</p>')+
  (reading.before===null?'':'<dl class="disc-trend-means"><div><dt>Bình quân 3 tháng trước</dt><dd>'+amount(reading.before)+
   '</dd></div><div><dt>Bình quân 3 tháng gần nhất</dt><dd>'+amount(reading.after)+'</dd></div></dl>')+
  '<table class="disc-trend-table"><caption>Lượt tìm ước tính theo tháng</caption><thead><tr><th scope="col">Tháng</th><th scope="col">Lượt tìm</th></tr></thead>'+
  '<tbody>'+windowRows(reading.window.slice(0,3))+'</tbody><tbody class="disc-recent-months">'+windowRows(reading.window.slice(3))+'</tbody></table>';
}
function renderSearchEvidence(candidate){
 const {trend,trendReadings}=candidate.signals,score=candidate.breakdown.find(item=>item.key==='search');
 const details=$('discovery-trend-details'),menu=$('discovery-trend-reading');
 const keep=menu.dataset.candidate===candidate.id?menu.value:'';
 const options=trendReadings.map(reading=>new Option(trendReadingLabel(reading),trendReadingKey(reading)));
 $('discovery-search-score').textContent=score.points+'/'+score.max+' điểm · '+score.why;
 $('discovery-search-summary').textContent=trend.reason;
 if(menu.dataset.candidate!==candidate.id)details.open=false;
 details.hidden=!options.length;
 $('discovery-trend-picker').hidden=options.length<2;
 menu.dataset.candidate=candidate.id;
 if(menu.options.length!==options.length||options.some((option,index)=>
  option.value!==menu.options[index]?.value||option.text!==menu.options[index]?.text))menu.replaceChildren(...options);
 const preferred=trend.keyword?trend:trendReadings.find(reading=>reading.ratio!==null)??trendReadings[0];
 menu.value=options.some(option=>option.value===keep)?keep:preferred?trendReadingKey(preferred):'';
 renderTrendReading(candidate);
}
$('discovery-trend-reading').addEventListener('change',()=>{
 const candidate=chosen();
 if(candidate)renderTrendReading(candidate);
});
function renderComparison(){
 const panel=$('discovery-comparison'),table=$('discovery-comparison-table'),scroll=$('discovery-comparison-scroll');
 const {candidates}=state.output;
 const compared=state.compared.map(id=>candidates.find(c=>c.id===id));
 const count=compared.length,canCompare=count>=2;
 panel.hidden=candidates.length<2&&count===0;
 $('discovery-comparison-count').textContent=count+'/'+COMPARISON_LIMIT+' đã chọn';
 $('discovery-comparison-hint').textContent=canCompare?'Đối chiếu bằng chứng theo ứng viên. Có thể cuộn ngang trên điện thoại.':
  candidates.length<2?'Cần thêm ứng viên để so sánh.':'Chọn ít nhất hai ứng viên từ các thẻ bên dưới.';
 $('discovery-comparison-picks').innerHTML=compared.map(c=>'<li><button type="button" class="soft" data-drop-compare="'+esc(c.id)+
  '" aria-label="'+esc('Bỏ '+c.name+' khỏi so sánh')+'"'+(state.busy?' disabled':'')+'>'+esc(c.name)+' <span aria-hidden="true">×</span></button></li>').join('');
 scroll.hidden=!canCompare;
 if(!canCompare){table.replaceChildren();return;}
 const breakdown=key=>c=>esc(c.breakdown.find(item=>item.key===key).why);
 const rows=[
  ['Trạng thái',c=>esc(c.stageLabel)],['Nhu cầu tìm kiếm',comparisonVolume],
  ['Xu hướng',c=>{
   const trend=c.signals.trend;
   const source=trend.keyword?'<small>'+esc('“'+trend.keyword+'” · '+sourceLabel(trend.provider)+originSuffix(trend))+'</small>':'';
   const average=trend.before===null?'':'<small>'+qty.format(trend.before)+' → '+qty.format(trend.after)+' lượt/tháng</small>';
   return esc(trend.reason+(trend.span?' · '+trend.span:''))+average+source;
  }],
  ['Giao dịch đã bán',breakdown('market')],['Báo giá và mẫu',breakdown('supply')],['Đơn của shop',breakdown('organic')],
  ['Bước kiểm tiếp',c=>esc(c.next)],
  ['Hồ sơ ứng viên',c=>'<button type="button" class="soft" data-candidate="'+esc(c.id)+'" aria-label="'+esc('Kiểm chứng '+c.name)+'"'+
   (state.busy?' disabled':'')+'>Kiểm chứng</button>']
 ];
 table.innerHTML='<thead><tr><th scope="col">Bằng chứng</th>'+compared.map(c=>'<th scope="col">'+esc(c.name)+'</th>').join('')+
  '</tr></thead><tbody>'+rows.map(([label,cell])=>'<tr><th scope="row">'+label+'</th>'+compared.map(c=>'<td>'+cell(c)+'</td>').join('')+'</tr>').join('')+'</tbody>';
}
function syncCandidateComparison(){
 const count=state.compared.length;
 for(const input of $('candidates').querySelectorAll('[data-compare]')){
  input.checked=state.compared.includes(input.dataset.compare);
  input.disabled=state.busy||!input.checked&&count>=COMPARISON_LIMIT;
  input.closest('.tools').querySelector('[data-show-comparison]').hidden=!input.checked||count<2;
 }
}
function chips(values){return (Array.isArray(values)?values:[]).slice(0,7).map(x=>'<li>'+esc(x)+'</li>').join('');}
const evidenceLabels={social:'Tín hiệu social',sold:'Giao dịch đã bán',quote:'Báo giá và mẫu',organic:'Đơn Shopify organic'};
const socialSignalLabels={problem:'Vấn đề khách gặp',purchase:'Hỏi mua cụ thể',demo:'Demo đúng dạng hàng'};
function renderRejections(out){
 const panel=$('rejected'),host=$('rejected-groups'),groups=rejectionGroups(out.rejected,state.topic);
 const firstView=!host.childElementCount,openGroups=new Set([...host.querySelectorAll('details[open]')].map(x=>x.dataset.kind));
 panel.hidden=!groups.length;
 if(!groups.length){host.replaceChildren();return;}
 if(firstView&&!out.candidates.length)panel.open=true;
 $('rejected-count').textContent=groups.reduce((n,group)=>n+group.rows.length,0)+' mục';
 $('rejected-hint').hidden=!groups.some(group=>group.rows.some(row=>row.seed));
 host.innerHTML=groups.map(({kind,rows},index)=>'<details data-kind="'+kind+'"'+
  (openGroups.has(kind)||firstView&&!out.candidates.length&&index===0?' open':'')+'><summary>'+esc(rejectionLabels[kind])+' · '+rows.length+
  '</summary><ul>'+rows.map(row=>{
   const sources=row.sources.map(source=>sourceLabel(source.provider)+' · '+source.runAt+originSuffix(source));
   const action=row.seed?'<button type="button" class="text" data-research-seed="'+esc(row.seed)+'" aria-label="'+
    esc('Chuẩn bị lượt tra cho '+row.seed)+'"'+(state.busy?' disabled':'')+'>Chuẩn bị lượt tra</button>':'';
   return '<li><strong>'+esc(row.text||'Dòng đã ẩn')+'</strong><p>'+esc(row.reason)+'</p>'+
    (sources.length?'<p class="quiet">'+esc(sources.join(' / '))+'</p>':'')+action+'</li>';
  }).join('')+'</ul></details>').join('');
}
function renderPlannerOutcomes(out){
 const panel=$('disc-planner-outcomes'),host=$('disc-planner-outcome-rows');
 const report=state.reports.find(row=>row.provider===plannerProvider);
 panel.hidden=!report?.rows.length;
 if(panel.hidden){panel.open=false;host.replaceChildren();return;}
 const byKeyword=new Map(),rejected=new Map();
 for(const candidate of out.candidates)for(const row of candidate.keywordRows){
  if(row.provider===plannerProvider)byKeyword.set(keyText(row.keyword),candidate);
 }
 for(const row of out.rejected)if(row.provider===plannerProvider&&row.text)rejected.set(keyText(row.text),row);
 let matched=0;
 host.innerHTML=report.rows.map(({keyword})=>{
  const entity=root.DiscoveryEngine.entity(keyword,state.topic,state.candidateRules),label=entity.text||'Cụm đã ẩn';
  const key=keyText(entity.text),candidate=byKeyword.get(key),rejection=rejected.get(key);
  if(candidate){
   matched++;
   return `<li><div><strong>${esc(label)}</strong><p>${esc(candidate.name)} · ${esc(candidate.stageLabel)}</p>
    <p>${esc(candidate.next)}</p></div><button type="button" class="soft" data-candidate="${esc(candidate.id)}"
    aria-label="${esc('Kiểm chứng ứng viên từ '+label)}"${state.busy?' disabled':''}>Kiểm chứng ứng viên</button></li>`;
  }
  const seed=rejection&&['problem','unrelated'].includes(rejection.kind)?validSeed(rejection.text):'';
  const canPrepare=seed&&keyText(seed)!==keyText(state.topic)&&Opportunity.plannerQuery(seed);
  const explanation=rejection?.reason||(!entity.text?entity.reason:'Xem cảnh báo nguồn phía trên để biết vì sao cụm này chưa được dùng.');
  return `<li><div><strong>${esc(label)}</strong><p>${rejection?esc(rejectionLabels[rejection.kind]):'Chưa có trong kết quả'}</p><p>${esc(explanation)}</p></div>${
   canPrepare?`<button type="button" class="text" data-research-seed="${esc(seed)}" aria-label="${esc('Chuẩn bị lượt tra cho '+seed)}"${state.busy?' disabled':''}>Chuẩn bị lượt tra</button>`:''}</li>`;
 }).join('');
 $('disc-planner-outcome-count').textContent=matched+'/'+report.rows.length+' cụm dẫn đến ứng viên';
}
function manualEvidenceItems(rows,asOf,editable=false){
 const newest=new Map();
 const latestQuotes=root.DiscoveryEngine.currentQuotes(rows,asOf);
 const groupSizes=new Map();
 for(const row of rows)if(row.socialGroup)groupSizes.set(row.socialGroup,(groupSizes.get(row.socialGroup)??0)+1);
 const records=rows.map(row=>{
  const issue=root.DiscoveryEngine.manualCheck(row,asOf)||
   (row.kind==='quote'&&!latestQuotes.has(row)?'Đã có báo giá mới của cùng nguồn và ZIP.':'');
  const record={row,issue};
  if(!issue&&(!newest.has(row.kind)||newest.get(row.kind).row.date<=row.date))newest.set(row.kind,record);
  return record;
 });
 return records.map(record=>{
  const {row,issue}=record;
  const item=document.createElement('li'),title=document.createElement('strong');
  const scope=row.kind==='social'?row.date:row.kind==='quote'?row.date+' · hiệu lực đến '+row.validUntil+
   (row.quoteZip?' · ZIP '+row.quoteZip:''):row.startDate+' đến '+row.date;
  title.textContent=evidenceLabels[row.kind]+' · '+scope;
  item.append(title,document.createTextNode(' · '));
  if(row.source.startsWith('https://')){
   const link=document.createElement('a');link.href=row.source;link.target='_blank';link.rel='noopener noreferrer';
   link.textContent=socialLink(row.source)?.network??'Mở nguồn';item.append(link);
   if(row.kind==='social'&&!root.DiscoveryEngine.socialAvailabilityIssue(row.availability))addTikTokPreview(item,row.source);
  }else item.append(document.createTextNode(row.source));
  const note=document.createElement('p');note.className='quiet';
  if(row.kind==='social'){
   const groupSize=groupSizes.get(row.socialGroup)??0;
   const availabilityIssue=root.DiscoveryEngine.socialAvailabilityIssue(row.availability);
   note.textContent=[socialSignalLabels[row.signalType],row.independent?'Nguồn độc lập đã đối chiếu':'Chưa đối chiếu độc lập',
    groupSize>1?groupSize+' ghi nhận cùng clip':'',row.buyerSignal,row.demoIdea,availabilityIssue,issue!==availabilityIssue?issue:''].filter(Boolean).join(' · ');
   for(const source of row.relatedSources??[]){
    const link=document.createElement('a');link.href=source;link.target='_blank';link.rel='noopener noreferrer';
    link.textContent=socialLink(source)?.network??'Mở bài đăng lại';item.append(document.createTextNode(' · '),link);
    if(!root.DiscoveryEngine.socialAvailabilityIssue(row.availability))addTikTokPreview(item,source);
   }
   if(editable){
    const action=(label,handler)=>{
     const button=document.createElement('button');button.type='button';button.className='soft';button.textContent=label;
     button.disabled=state.busy;button.addEventListener('click',handler);item.append(document.createTextNode(' '),button);
    };
    action('Sửa ghi nhận',()=>openSocialForm(row));
    if(!issue&&Session.demoReference(row.source))action('Dùng cảnh này trong Marketing Lab',()=>transfer(row));
    if(rows.some(other=>canGroupSocial(row,other)))action('Gộp cùng clip',()=>{
     groupingRecord=row;renderSocialGroupForm();$('disc-social-group-target').focus();
    });
    if(groupSize>1)action('Tách khỏi nhóm clip',()=>splitSocialGroup(row));
   }
  }else note.textContent=issue||(newest.get(row.kind)===record?'Đang dùng để đánh giá.':'Đã có ghi nhận phù hợp được ưu tiên.');
  item.append(note);
  if(row.kind==='social'){
   const provenance=document.createElement('p');provenance.className='quiet';
   const geographyLabel={US:'Nguồn tại Mỹ',outside_us:'Nguồn ngoài Mỹ'};
   provenance.textContent=[row.publishedOn?'Đăng '+row.publishedOn:'Chưa biết ngày đăng',
    row.searchQuery?'Tìm “'+row.searchQuery+'”':'Chưa ghi cụm tìm',geographyLabel[row.geography]??'Địa lý nguồn chưa xác định',
    row.geographyBasis?'Căn cứ '+row.geographyBasis:''].filter(Boolean).join(' · ');
   item.append(provenance);
  }
  return item;
 });
}
function socialRecordNetworks(row){
 if(row.kind!=='social')return new Set();
 return new Set([row.source,...row.relatedSources??[]].map(value=>socialLink(value)?.network).filter(Boolean));
}
function renderManual(candidate){
 const rows=state.manual.filter(row=>row.candidateId===candidate.id);
 const menu=$('manual-network-filter'),networkCount=$('manual-network-count'),networks=new Map();
 const byRow=rows.map(row=>[row,socialRecordNetworks(row)]);
 for(const [,names] of byRow)for(const name of names)networks.set(name,(networks.get(name)??0)+1);
 const current=networks.size>=2&&menu.dataset.candidate===candidate.id&&networks.has(menu.value)?menu.value:'';
 menu.replaceChildren(new Option('Tất cả ghi nhận',''),...[...networks].sort(([a],[b])=>a.localeCompare(b))
  .map(([name,count])=>new Option(name+' · '+count+' ghi nhận',name)));
 menu.value=current;menu.dataset.candidate=candidate.id;
 $('manual-network-filter-label').hidden=networks.size<2;
 const visible=current?byRow.filter(([,names])=>names.has(current)).map(([row])=>row):rows;
 networkCount.hidden=!current;
 networkCount.textContent=current?visible.length+'/'+rows.length+' ghi nhận có link '+current+'.':'';
 $('manual-count').textContent=rows.length+' ghi nhận tự đối chiếu.';
 $('manual-records').replaceChildren(...manualEvidenceItems(visible,state.output.asOf,true));
 syncSocialTarget();
 renderSocialGroupForm();
 renderSocialLinkPreview(candidate,rows);
}
function renderSocialLinkPreview(candidate,rows){
 $('disc-social-link-preview').hidden=state.mode!=='live';
 const preview=socialLinkPreviews.get(candidate.id);
 const input=$('disc-social-links'),value=preview?.input??'';
 if(input.value!==value)input.value=value;
 const saved=new Set(rows.filter(row=>row.kind==='social').flatMap(row=>[row.source,...row.relatedSources??[]])
  .map(source=>socialLink(source)?.key));
 const entries=preview?.entries??[];
 const pending=entries.filter(entry=>entry.needsFullLink).length;
 $('disc-social-link-status').textContent=preview?.entries?[
  (entries.length-pending)+' bài khác nhau',
  pending?pending+' link chia sẻ cần mở để lấy địa chỉ bài':'',
  preview.duplicates?preview.duplicates+' link trùng trong danh sách':'',
  preview.invalid?preview.invalid+' dòng không nhận diện được':''
 ].filter(Boolean).join(' · '):'';
 $('disc-social-link-items').replaceChildren(...entries.map(({key,network,source,needsFullLink})=>{
  const item=document.createElement('li'),link=document.createElement('a');
  const path=new URL(source);
  link.href=source;link.target='_blank';link.rel='noopener noreferrer';
  link.textContent=network+' · '+(needsFullLink?'Mở link chia sẻ':path.pathname+path.search);
  item.append(link);
  if(needsFullLink){
   item.append(document.createTextNode(' · Sao chép địa chỉ bài sau khi mở và dán vào danh sách.'));
   return item;
  }
  addTikTokPreview(item,source);
  if(saved.has(key)||preview.moved.has(key))item.append(document.createTextNode(' · Đã ghi nhận'));
  else{
   const button=document.createElement('button');
   button.type='button';button.className='soft';button.textContent='Ghi nhận bài này';
   button.disabled=state.busy;
   button.addEventListener('click',()=>openSocialForm(null,source));
   item.append(document.createTextNode(' '),button);
  }
  return item;
 }));
}
function addTikTokPreview(item,source){
 const link=socialLink(source);
 const id=/^TikTok:(\d{5,32})$/.exec(link?.key??'')?.[1];
 if(!id)return;
 const button=document.createElement('button');
 button.type='button';button.className='soft';button.textContent='Xem video tại đây';
 button.addEventListener('click',()=>{
  if(tiktokPreview.open)return;
  const frame=document.createElement('iframe');
  frame.title='Video TikTok';frame.referrerPolicy='no-referrer';frame.allow='fullscreen';
  frame.setAttribute('sandbox','allow-scripts allow-same-origin');
  frame.src='https://www.tiktok.com/player/v1/'+id+'?autoplay=0&rel=0';
  $('disc-tiktok-original').href=link.source;
  $('disc-tiktok-status').textContent='';
  tiktokPreview.showModal();
  tiktokPlayer.replaceChildren(frame);
 });
 item.append(document.createTextNode(' '),button);
}
tiktokPreview.addEventListener('close',()=>tiktokPlayer.replaceChildren());
root.addEventListener('message',event=>{
 const player=tiktokPlayer.firstElementChild;
 if(tiktokPreview.open&&player&&event.source===player.contentWindow&&event.origin==='https://www.tiktok.com'&&
  event.data?.['x-tiktok-player']===true&&event.data.type==='onPlayerError')
  $('disc-tiktok-status').textContent='Trình phát chưa mở được video này. Dùng link bài gốc để kiểm tra.';
});
function canGroupSocial(row,other){
 return row?.kind==='social'&&other?.kind==='social'&&row.candidateId===other.candidateId&&row!==other&&
  (!row.socialGroup||row.socialGroup!==other.socialGroup);
}
function renderSocialGroupForm(){
 const record=groupingRecord?.candidateId===state.chosen&&state.manual.includes(groupingRecord)?groupingRecord:null;
 const form=$('disc-social-group-form'),select=$('disc-social-group-target');
 const targets=record?state.manual.flatMap((row,index)=>canGroupSocial(record,row)?[{row,index}]:[]):[];
 form.hidden=!targets.length;
 if(form.hidden)return;
 const current=select.value;
 select.replaceChildren(new Option('Chọn ghi nhận chứa cùng clip',''),...targets.map(({row,index})=>{
  const link=socialLink(row.source);
  return new Option((link?link.key.replace(':',' · '):row.source)+' · '+row.buyerSignal,String(index));
 }));
 if(targets.some(({index})=>String(index)===current))select.value=current;
 select.disabled=state.busy;
 form.querySelector('button[type=submit]').disabled=state.busy;
}
function groupSocialRecords(event){
 event.preventDefault();
 const source=groupingRecord,value=$('disc-social-group-target').value;
 const target=value!==''?state.manual[Number(value)]:null;
 if(state.busy||!state.manual.includes(source)||source?.candidateId!==state.chosen||!canGroupSocial(source,target))return;
 const group=target.socialGroup??source.socialGroup??'clip-'+crypto.randomUUID().replace(/-/g,'');
 state.manual=state.manual.map(row=>row.kind==='social'&&row.candidateId===source.candidateId&&
  (row===source||row===target||source.socialGroup&&row.socialGroup===source.socialGroup)?{...row,socialGroup:group}:row);
 groupingRecord=null;socialEdit=null;
 calc();alert('Đã gộp thành một tín hiệu. Các link và ghi chú vẫn ở từng bài.');
}
function splitSocialGroup(record){
 if(state.busy||!state.manual.includes(record)||record.candidateId!==state.chosen||!record.socialGroup)return;
 const member=state.manual.filter(row=>row.kind==='social'&&row.candidateId===record.candidateId&&row.socialGroup===record.socialGroup);
 state.manual=state.manual.map(row=>{
  if(row!==record&&!(member.length===2&&member.includes(row)))return row;
  const {socialGroup,...rest}=row;
  return row===record?{...rest,independent:false}:rest;
 });
 groupingRecord=null;socialEdit=null;
 calc();alert('Đã tách ghi nhận. Đối chiếu lại tính độc lập của bài đã tách.');
}
function socialLeadReport(){
 return state.reports.find(report=>report.provider===socialLead);
}
function setSocialVariants(variants,includeTopic=socialLeadReport()?.includeTopic!==false){
 const report={provider:socialLead,platform:'social',market:'US',topic:state.topic,runAt:new Date().toISOString().slice(0,10),rows:[],
  ...(includeTopic?{}:{includeTopic:false}),...(variants.length?{variants}:{})};
 const keep=includeTopic||variants.length>0;
 state.reports=state.reports.filter(item=>item.provider!==socialLead).concat(keep?[report]:[]);
 const label=sourceLabel(socialLead);
 state.runLog=state.runLog.filter(item=>item.label!==label).concat(keep?[{label,result:reportSummary(report)}]:[]);
}
function variantCanBeRemoved(variant,variants){
 return !!variant&&!variant.planner&&!state.manual.some(row=>row.candidateId===variant.id)&&!variants.some(item=>item.parentId===variant.id)&&
  (state.reports.length>1||socialLeadReport()?.includeTopic!==false||variants.length>1);
}
function renderVariantControls(candidate){
 const panel=$('disc-variants');
 panel.hidden=state.mode!=='live'||!candidate;
 const demand=$('disc-variant-demand');
 demand.hidden=panel.hidden||!candidate?.variantOf;
 demand.disabled=state.busy;
 const topicDemand=$('disc-social-demand');
 topicDemand.hidden=panel.hidden||!socialTopicKeyword(candidate);
 topicDemand.disabled=state.busy;
 $('disc-variant-csv').hidden=demand.hidden;
 $('disc-variant-csv').disabled=state.busy;
 const variants=socialLeadReport()?.variants??[],variant=variants.find(item=>item.id===candidate?.id);
 $('disc-variant-csv-batch').hidden=panel.hidden||variants.length<2;
 $('disc-variant-csv-batch').disabled=state.busy;
 document.dispatchEvent(new Event('discovery-variant-change'));
 if(panel.hidden)return;
 if(variantFormCandidate!==candidate.id){
  variantFormCandidate=candidate.id;
  $('disc-variant-name').value=variant?.name??'';
  $('disc-variant-status').textContent='';
  $('manual-form').elements.newVariant.value='';
 }
 $('disc-variant-submit').disabled=state.busy||variants.length>=SOCIAL_VARIANT_LIMIT;
 $('disc-variant-rename').hidden=!variant;
 $('disc-variant-rename').disabled=state.busy;
 $('disc-variant-remove').hidden=!variantCanBeRemoved(variant,variants);
 $('disc-variant-remove').disabled=state.busy;
 const reading=variant?.planner, note=$('disc-variant-planner-note');
 note.hidden=!reading;
 const query=reading?.keyword??reading?.topic;
 note.textContent=reading?'Đã lưu '+sourceLabel(reading.provider)+' cho “'+query+'” · '+reading.runAt+
  (Opportunity.sameKeyword(query,variant.name)?'.':'. Tra tên mới để cập nhật số liệu biến thể.') : '';
}
function socialTopicKeyword(candidate){
 if(state.mode!=='live'||!candidate||candidate.variantOf||!socialLeadReport()||socialLeadReport().includeTopic===false)return '';
 const topic=root.DiscoveryEngine.entity(state.topic,state.topic,state.candidateRules);
 return topic.kind==='product'&&topic.id===candidate.id?validSeed(state.topic):'';
}
function variantDemandName(id){
 return state.mode==='live'?socialLeadReport()?.variants?.find(variant=>variant.id===id)?.name??'':'';
}
function selectedVariant(){
 const candidate=chosen();
 return candidate?.variantOf?{id:candidate.id,name:candidate.name}:null;
}
function saveVariantPlanner(id,raw,readOn){
 const name=variantDemandName(id);
 if(state.busy||!name)throw Error('Biến thể đã thay đổi. Mở lại từ ứng viên để lưu báo cáo.');
 const planner=variantPlannerReport(raw,name,readOn);
 const variants=socialLeadReport().variants;
 const decision=Session.variantPlannerDecision(variants.find(variant=>variant.id===id),planner);
 if(decision==='older')throw Error('Giữ báo cáo đã lưu vì lượt nhập có ngày đọc hoặc kỳ đo cũ hơn.');
 if(decision==='missing')throw Error('Giữ báo cáo đã lưu vì lượt nhập chưa có số liệu cho đúng cụm.');
 setSocialVariants(variants.map(variant=>variant.id===id?{...variant,planner}:variant));
 state.chosen=id;opportunityMatches=null;
 calc();
}
function variantPlannerCsvBatch(raw,write=false){
 const variants=state.mode==='live'?socialLeadReport()?.variants??[]:[];
 if(state.busy||variants.length<2)return [];
 const plan=Session.variantPlannerCsvPlan(raw,state.topic,variants);
 const updates=new Map(plan.filter(row=>row.status==='apply').map(row=>[row.id,row.planner]));
 if(write&&updates.size){
  setSocialVariants(variants.map(variant=>updates.has(variant.id)?{...variant,planner:updates.get(variant.id)}:variant));
  opportunityMatches=null;
  calc();
 }
 return plan;
}
function variantName(value,existingId){
 const name=validSeed(value);
 return name&&!state.output.candidates.some(item=>item.id!==existingId&&keyText(item.name)===keyText(name))?name:'';
}
function variantFor(name,parentId){
 return {id:'social-variant-'+crypto.randomUUID().replace(/-/g,''),name,parentId};
}
function appendSocialVariant(variant){
 const report=socialLeadReport();
 setSocialVariants([...(report?.variants??[]),variant],!!report&&report.includeTopic!==false);
 state.chosen=variant.id;
}
function changeVariant(action){
 const candidate=chosen();
 if(state.busy||state.mode!=='live'||!candidate)return;
 const report=socialLeadReport(),variants=report?.variants??[],current=variants.find(item=>item.id===candidate.id);
 if(action==='remove'){
  if(!variantCanBeRemoved(current,variants))return;
  setSocialVariants(variants.filter(item=>item!==current));
  state.chosen=current.parentId;socialEdit=null;opportunityMatches=null;
  calc();alert('Đã bỏ biến thể trống.');return;
 }
 const name=variantName($('disc-variant-name').value,action==='rename'?candidate.id:null),status=$('disc-variant-status');
 if(!name){
  status.textContent='Nhập tên tiếng Anh khác với tên các ứng viên trong phiên.';return;
 }
 if(action==='add'){
  if(variants.length>=SOCIAL_VARIANT_LIMIT)return;
  appendSocialVariant(variantFor(name,candidate.id));
 }else{
  if(!current)return;
  setSocialVariants(variants.map(item=>item===current?{...item,name}:item));
 }
 socialEdit=null;opportunityMatches=null;
 calc();status.textContent=action==='add'?'Đã tạo biến thể riêng. Sửa ghi nhận của ứng viên cũ để chuyển link và ghi chú sang đây.':'Đã đổi tên biến thể.';
}
function socialSearchKeyword(candidate){
 if(!candidate)return '';
 const topic=root.DiscoveryEngine.entity(state.topic,state.topic,state.candidateRules);
 return validSeed(topic.id===candidate.id?state.topic:candidate.name);
}
let productVideoRunning=false;
const productVideoFormat=new Intl.NumberFormat('vi-VN');
function renderProductVideoControls(){
 const run=$('product-video-run');
 run.disabled=productVideoRunning||!state.flags.youtube;
 const status=$('product-video-status');
 if(!state.flags.youtube)status.textContent='Kết nối YouTube Data API để quét video công khai.';
 else if(!productVideoRunning&&(!status.dataset.started||status.dataset.started==='unavailable'))
  status.textContent='Có thể nhập sản phẩm hoặc lấy ứng viên từ mục Tìm vấn đề khách gặp.';
 if(!state.flags.youtube)status.dataset.started='unavailable';
}
function renderProductVideos(keyword,result,error){
 const card=document.createElement('article'),heading=document.createElement('h3'),note=document.createElement('p');
 const action=document.createElement('div'),list=document.createElement('ul');
 card.className='card';heading.textContent=keyword;note.className='quiet';action.className='tools';list.className='disc-records';
 const button=(label,fn)=>{
  const el=document.createElement('button');
  el.type='button';el.className='soft';el.textContent=label;el.addEventListener('click',fn);return el;
 };
 action.append(button('Kiểm nhu cầu Google US',()=>root.OneLabDemand.select({name:keyword,seed:keyword},
  {context:'Đối chiếu nhu cầu tìm kiếm cho “'+keyword+'”.'})));
 const tiktok=socialSearchLinks(keyword)[0];
 if(tiktok){
  const link=document.createElement('a');link.href=tiktok.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=tiktok.label;
  action.append(link);
 }
 if(error){
  note.textContent=error;
  card.append(heading,note,action);
  return card;
 }
 const rows=result.rows;
 note.textContent=rows.length?rows.length+' video có thể xem ở Mỹ · Đọc '+result.runAt.slice(0,10)+' UTC. Lượt xem và bình luận tính trên mọi nguồn truy cập.':
  'YouTube không trả video phù hợp trong mẫu 180 ngày.';
 for(const video of rows){
  const item=document.createElement('li'),link=document.createElement('a'),meta=document.createElement('p');
  link.href='https://www.youtube.com/watch?v='+video.videoId;link.rel='noopener noreferrer';link.target='_blank';
  link.textContent=video.title;meta.className='quiet';
  const count=(value,label)=>Number.isSafeInteger(value)&&value>=0?productVideoFormat.format(value)+' '+label:label+' chưa có số';
  meta.textContent=[video.channel,video.publishedAt.slice(0,10),count(video.views,'lượt xem'),count(video.comments,'bình luận')].join(' · ');
  item.append(link,meta,button('Ghi nhận sau khi xem',()=>{
   startSocialLead(keyword,link.href);
  }));
  list.append(item);
 }
 card.append(heading,note,action,list);
 return card;
}
async function scanProductVideos(keywords){
 const status=$('product-video-status'),input=$('product-video-terms');
 if(productVideoRunning)return;
 if(keywords){
  input.value=keywords.slice(0,3).join('\n');
  $('product-video-radar').scrollIntoView({block:'start'});
 }
 const lines=input.value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
 const terms=[...new Map(lines.map(line=>[keyText(line),validSeed(line)])).values()];
 if(!state.flags.youtube||!terms.length||terms.length>3||terms.some(term=>!term||!Opportunity.plannerQuery(term))){
  status.textContent=state.flags.youtube?'Nhập một đến ba tên dạng sản phẩm bằng tiếng Anh.':'Kết nối YouTube Data API để quét video công khai.';
  return;
 }
 productVideoRunning=true;input.disabled=true;status.dataset.started='yes';renderProductVideoControls();
 const target=$('product-video-results');
 target.replaceChildren();
 let count=0,halted=false;
 try{
  for(const [index,keyword] of terms.entries()){
   status.textContent='Đang kiểm tra video cho “'+keyword+'” ('+(index+1)+'/'+terms.length+').';
   const started=Date.now();
   try{
    const result=await request('./api/research/query',{provider:'youtube',keyword,videoResearch:true});
    if(result?.provider!=='youtube'||result.videoResearch!==true||result.keyword!==keyword||
       !Number.isFinite(Date.parse(result.runAt))||!Array.isArray(result.rows)||result.rows.length>8||
       result.rows.some(video=>!/^[-\w]{11}$/.test(video?.videoId??'')||typeof video.title!=='string'||
        typeof video.channel!=='string'||!Number.isFinite(Date.parse(video.publishedAt))))throw Error('Phản hồi YouTube không đúng định dạng.');
    target.append(renderProductVideos(keyword,result));
    count+=result.rows.length;
   }catch(error){
    target.append(renderProductVideos(keyword,null,error.message));
    if(['rate_limited','provider_quota','provider_auth_failed','provider_not_configured'].includes(error.code)){
     halted=true;break;
    }
   }
   const remaining=3200-(Date.now()-started);
   if(index+1<terms.length&&remaining>0)await new Promise(resolve=>setTimeout(resolve,remaining));
  }
  status.textContent=(halted?'Đã dừng do kết nối hoặc hạn mức. ':'')+count+' video trong mẫu đã đọc. Dùng cảnh demo và phản hồi thật để chọn ứng viên thử.';
 }finally{
  productVideoRunning=false;input.disabled=false;renderProductVideoControls();
 }
}
$('product-video-form').addEventListener('submit',event=>{event.preventDefault();void scanProductVideos();});
function renderYoutube(){
 const candidate=chosen(),keyword=socialSearchKeyword(candidate);
 const reference=youtubeReferences.get(candidate?.id);
 const result=reference?.keyword===keyword?reference:null;
 const searching=youtubePending?.id===candidate?.id&&youtubePending?.keyword===keyword;
 $('disc-youtube-search').disabled=!keyword||!state.flags.youtube||!!youtubePending||state.busy;
 $('disc-youtube-record').hidden=state.mode==='sample'||!result?.rows?.length;
 $('disc-youtube-record').disabled=state.busy;
 $('disc-youtube-status').textContent=searching?'Đang tìm video YouTube.':
  result?.message??(state.flags.youtube?'':'Chưa kết nối YouTube Data API.');
 const scope=$('disc-youtube-scope');
 scope.hidden=!result?.runAt;
 scope.textContent=result?.runAt?'YouTube · “'+keyword+'” · Có thể xem ở Mỹ · Đọc '+result.runAt.slice(0,10)+' UTC':'';
 $('disc-youtube-results').replaceChildren(...(result?.rows??[]).map(video=>{
  const item=document.createElement('li'),link=document.createElement('a');
  link.href='https://www.youtube.com/watch?v='+video.videoId;link.rel='noopener noreferrer';link.target='_blank';
  link.textContent=video.title;item.append(link,document.createTextNode(' · '+video.channel+' · '+video.publishedAt.slice(0,10)));
  if(state.mode==='live'){
   const existing=state.manual.find(row=>row.kind==='social'&&row.candidateId===candidate.id&&
    socialKeys([row.source,...row.relatedSources??[]]).has(socialKey(link.href)));
   const record=document.createElement('button');
   record.type='button';record.className='soft';
   record.textContent=existing?'Mở ghi nhận đã có':'Ghi nhận video này';record.disabled=state.busy;
   record.addEventListener('click',()=>{
    openSocialForm(existing??null,link.href);
    if(!existing)$('manual-form').elements.searchQuery.value=keyword;
   });
   item.append(document.createTextNode(' '),record);
  }
  return item;
 }));
}
function renderFastMoss(candidate=chosen()){
 const button=$('disc-fastmoss-search'),radar=root.OneLabFastMoss;
 button.hidden=state.mode==='sample'||!radar?.available;
 button.disabled=state.busy||!socialSearchKeyword(candidate)||radar?.pending===true;
}
function renderSocialSearch(candidate){
 const panel=$('disc-social-search'),keyword=socialSearchKeyword(candidate);
 const links=state.mode==='live'?socialSearchLinks(keyword):[];
 panel.hidden=!links.length;
 $('disc-social-search-keyword').textContent=links.length?keyword:'';
 $('disc-social-search-links').replaceChildren(...links.map(({label,url})=>{
  const link=document.createElement('a');
  link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=label;
  return link;
 }));
}
async function searchYoutube(){
 const candidate=chosen(),keyword=socialSearchKeyword(candidate);
 if(!keyword||youtubePending||state.busy||!state.flags.youtube)return;
 const {id}=candidate,controller=new AbortController();
 const pending={id,keyword,controller};
 youtubePending=pending;renderYoutube();
 try{
  const result=await request('./api/research/query',{provider:'youtube',keyword},19000,controller.signal);
  if(youtubePending!==pending)return;
  if(result?.provider!=='youtube'||result.keyword!==keyword||!Number.isFinite(Date.parse(result.runAt))||
     !Array.isArray(result.rows)||result.rows.length>8)throw Error('Phản hồi YouTube không đúng định dạng.');
  const rows=result.rows.filter(row=>/^[\w-]{11}$/.test(row?.videoId??'')&&typeof row.title==='string'&&
   typeof row.channel==='string'&&typeof row.publishedAt==='string');
  youtubeReferences.set(id,{keyword,rows,runAt:result.runAt,message:rows.length?rows.length+' video tham chiếu.':'YouTube không trả video phù hợp.'});
 }catch(err){
  if(youtubePending!==pending)return;
  const old=youtubeReferences.get(id),previous=old?.keyword===keyword?old:null;
  youtubeReferences.set(id,{...previous,keyword,message:err.message+(previous?.rows?.length?' Kết quả tham chiếu trước vẫn hiển thị.':'')});
 }finally{
  if(youtubePending===pending){youtubePending=null;renderYoutube();}
 }
}
function renderCandidateList(){
 const {candidates}=state.output;
 const search=$('disc-candidate-query'),stage=$('disc-candidate-stage'),social=$('disc-candidate-social');
 const terms=Opportunity.foldCaseSearch(search.value).split(/\s+/).filter(Boolean);
 const matching=candidates.filter(c=>{
  const text=Opportunity.foldCaseSearch([c.name,...c.keywords].join(' '));
  return (!social.checked||c.signals.social)&&terms.every(term=>text.includes(term));
 });
 const stages=new Map(candidates.map(c=>[c.stage,c.stageLabel]));
 const counts=new Map();
 for(const c of matching)counts.set(c.stage,(counts.get(c.stage)??0)+1);
 const selected=stages.has(stage.value)?stage.value:'';
 const stageOptions=[['','Tất cả trạng thái · '+matching.length],
  ...[...stages].map(([key,label])=>[key,label+' · '+(counts.get(key)??0)])];
 if(stageOptions.length!==stage.options.length||stageOptions.some(([key,label],i)=>stage.options[i]?.value!==key||stage.options[i]?.text!==label))
  stage.replaceChildren(...stageOptions.map(([key,label])=>new Option(label,key)));
 stage.value=selected;
 search.disabled=stage.disabled=social.disabled=state.busy;
 $('disc-candidate-filters').hidden=!candidates.length;
 const shown=selected?matching.filter(c=>c.stage===selected):matching;
 candidatePage=Math.min(candidatePage,Math.max(0,Math.ceil(shown.length/CANDIDATE_PAGE_SIZE)-1));
 const start=candidatePage*CANDIDATE_PAGE_SIZE,items=shown.slice(start,start+CANDIDATE_PAGE_SIZE);
 $('disc-candidate-count').textContent=items.length?'Hiện '+(start+1)+'–'+(start+items.length)+' / '+shown.length+' ứng viên':
  candidates.length?'Không tìm thấy ứng viên khớp tìm kiếm và trạng thái.':'';
 $('disc-candidate-pagination').hidden=shown.length<=CANDIDATE_PAGE_SIZE;
 $('disc-candidate-previous').disabled=state.busy||candidatePage===0;
 $('disc-candidate-next').disabled=state.busy||start+items.length>=shown.length;
 const html=items.map(c=>'<article class="disc-card"><span class="tag '+(c.observed?'green':'amber')+'">'+esc(c.stageLabel)+'</span><h3>'+esc(c.name)+'</h3>'+
  '<p class="quiet">Ưu tiên nghiên cứu: '+esc(c.score)+'/100 · không phải xác suất bán được.</p><ul>'+chips(c.why)+'</ul>'+
  (c.signals.social?'<details><summary>Social · '+esc(c.signals.socialReview?.label??'Có đầu mối')+'</summary><p>'+esc(c.signals.social.buyerSignal)+'</p><p>'+esc(c.signals.social.demoIdea)+'</p><a href="'+esc(c.signals.social.source)+'" target="_blank" rel="noopener noreferrer">Mở bài đã xem</a></details>':'')+
  '<details><summary>Cần thêm bằng chứng gì?</summary><ul>'+chips(c.missing)+'</ul>'+
  '<ul>'+((c.breakdown??[]).slice(0,9)).map(b=>'<li>'+esc(b.label)+': '+esc(b.points)+'/'+esc(b.max)+' · '+esc(b.why)+'</li>').join('')+'</ul></details>'+
  '<p><b>Bước tiếp:</b> '+esc(c.next)+'</p><button type="button" class="'+(c.id===state.chosen?'primary':'soft')+'" data-candidate="'+esc(c.id)+'">'+(c.id===state.chosen?'Đang kiểm chứng':'Chọn để kiểm chứng')+'</button>'+
  (candidates.length<2?'':'<div class="tools"><label class="disc-compare-pick"><input type="checkbox" data-compare="'+esc(c.id)+'" aria-label="'+esc('So sánh '+c.name)+'">'+
   'Đưa vào so sánh</label><a href="#discovery-comparison" data-show-comparison hidden>Mở bảng</a></div>')+'</article>');
 $('candidates').innerHTML=html.length?'<div class="disc-cards">'+html.join('')+'</div>':
  candidates.length?'':'<p>Chưa có cụm từ đủ rõ để tạo ứng viên sản phẩm trong lượt này.</p>';
 syncCandidateComparison();
}
function discoveryKeywordItems(candidate){
 return candidate.keywordRows.slice(0,24).map(row=>{
  const monthly=row.provider===plannerProvider&&row.monthly.length?'<details class="disc-keyword-months"><summary>Xem lượt tìm theo tháng</summary>'+
   '<dl>'+row.monthly.map(point=>'<div><dt>'+esc(point.month)+'</dt><dd>'+
   (point.volume===null?'Chưa có số':qty.format(point.volume))+'</dd></div>').join('')+'</dl></details>':'';
  return '<li><strong>'+esc(row.keyword)+'</strong> · '+esc(sourceLabel(row.provider))+
   '<p>'+esc(row.runAt+scopeDates(row)+' · '+(row.volumeRange?formatRange(row.volumeRange)+' lượt tìm/tháng (khoảng)':
    row.volume===null?'Chưa có volume áp dụng':'Mức volume '+qty.format(row.volume)+'/tháng')+originSuffix(row))+'</p>'+monthly+'</li>';
 }).join('');
}
function renderSampleShortlist(out){
 const panel=$('disc-sample-shortlist'),host=$('disc-sample-shortlist-rows');
 panel.hidden=state.mode==='sample'||!out.candidates.some(row=>row.signals.socialReview);
 const ids=panel.hidden?[]:out.sampleShortlist;
 $('disc-sample-shortlist-empty').hidden=ids.length>0;
 host.innerHTML=ids.map(id=>{
  const candidate=out.candidates.find(row=>row.id===id);
  const {sampleDemo,sampleLead,sampleCorroboration,sampleSupply,margin,socialReview}=candidate.signals;
  const evidence=socialReview.independent+' nguồn độc lập · '+socialReview.independentDemos+' demo độc lập · '+socialReview.purchaseSignals+' nguồn có dấu hiệu hỏi mua';
  const planner=shortlistPlanner(candidate.keywordRows,socialSearchKeyword(candidate));
  const demand=planner?'Google US · '+(planner.volumeRange?formatRange(planner.volumeRange):qty.format(planner.volume))+
   ' lượt/tháng cho “'+planner.keyword+'”'+(planner.volumeRange?' (khoảng)':''):'Google US · chưa đo';
  const demandSource=planner?'<br><small>'+esc(sourceLabel(planner.provider)+' · đọc '+planner.runAt+
   scopeDates(planner)+originSuffix(planner))+'</small>':'';
  const costs='Giá dự kiến '+cur.format(sampleSupply.price)+' · đến tay '+cur.format(sampleSupply.landed)+
   ' · dư '+qty.format(margin)+' USD/đơn sau phí và dự phòng';
  const quoteUntil='Báo giá còn hiệu lực đến '+sampleSupply.validUntil+(sampleSupply.quoteZip?' · ZIP '+sampleSupply.quoteZip:'');
  const supplySource=sampleSupply.link?
   `<a href="${esc(sampleSupply.link)}" target="_blank" rel="noopener noreferrer">${esc(quoteUntil)}</a>`:
   esc(quoteUntil+' · '+sampleSupply.source);
  const corroboration=sampleCorroboration.source!==sampleDemo.source?
   `<p>${esc(sampleCorroboration.note)} <a href="${esc(sampleCorroboration.source)}" target="_blank" rel="noopener noreferrer">Xem nguồn đối chiếu độc lập</a></p>`:'';
  return `<li><strong>${esc(candidate.name)}</strong><p>${esc(evidence)}</p>
   <p>${esc(sampleLead.note)} <a href="${esc(sampleLead.source)}" target="_blank" rel="noopener noreferrer">Xem ghi nhận gốc</a></p>${corroboration}
   <p>${esc(demand)}${demandSource}</p><p>${esc(costs)}<br>${supplySource}</p>
   <p>${esc(sampleDemo.idea)}</p>
   <div class="tools"><a href="${esc(sampleDemo.source)}" target="_blank" rel="noopener noreferrer">Mở bài demo</a>
   <button type="button" class="soft" data-candidate="${esc(id)}"${state.busy?' disabled':''}>Mở hồ sơ ứng viên</button></div></li>`;
 }).join('');
}
function renderSharedLibrary(){
 const rows=discoveryLibraryRows?.filter(row=>row.mode==='live')??[];
 const menu=$('disc-shared-social-workspace'),selected=menu.value;
 const key=JSON.stringify(rows.map(row=>[row.id,row.topic,row.savedAt]));
 if(menu.dataset.entries!==key){
  menu.replaceChildren(new Option('Chọn phiên đã lưu',''),...rows.map(row=>
   new Option(row.topic+' · '+workspaceSaveLabel(row.savedAt),row.id)));
  menu.dataset.entries=key;
  if(rows.some(row=>row.id===selected))menu.value=selected;
 }
 const disabled=state.busy||discoveryLibraryBusy;
 $('disc-shared-social-library').hidden=!rows.length;
 menu.disabled=disabled;
 $('disc-shared-social-open').disabled=disabled||!rows.some(row=>row.id===menu.value);
}
function sharedSocialRecords(){
 if(!sharedSocialKey||state.mode!=='live')return [];
 return state.manual.filter(row=>row.kind==='social'&&
  [row.source,...row.relatedSources??[]].some(url=>socialLink(url)?.key===sharedSocialKey));
}
function renderSharedSocial(candidate=chosen()){
 const chosenLive=state.mode==='live'&&candidate;
 $('disc-shared-social-target').textContent=chosenLive?'Ứng viên đang mở: '+candidate.name:
  'Mở một phiên đã lưu và chọn ứng viên, hoặc tạo ứng viên từ bài này.';
 $('disc-shared-social-attach').disabled=!chosenLive||state.busy;
 $('disc-shared-social-new').disabled=state.busy;
 const list=$('disc-shared-social-other-records');
 const ids=new Set(sharedSocialRecords().map(row=>row.candidateId));
 const matches=(state.output?.candidates??[]).filter(row=>row.id!==candidate?.id&&ids.has(row.id));
 list.replaceChildren(...matches.map(row=>{
  const item=document.createElement('li'),button=document.createElement('button');
  button.type='button';button.className='soft';button.dataset.sharedCandidate=row.id;
  button.disabled=state.busy;button.textContent='Mở ghi nhận đã có · '+row.name;
  item.append(button);return item;
 }));
 list.hidden=!matches.length;
 renderSharedLibrary();
}
function render(){
 if(plannerUndo&&currentPlannerReport(plannerUndo.replaced.keyword)!==plannerUndo.replaced){
  plannerUndo=null;persistPlannerUndo();
 }
 const undo=$('disc-planner-undo');undo.hidden=!plannerUndo;undo.disabled=state.busy;
 const out=state.output;
 if(!out)return;
 $('results').hidden=false;
 $('results-meta').textContent=(state.restored==='tab'?'Đã mở từ tab · ':state.restored==='library'?'Đã mở từ thư viện · ':
  state.restored?'Đã mở từ JSON · ':'')+
  (state.mode==='sample'?'Hồ sơ quan sát thử · không có volume/đơn':'Lượt tra cứu · chưa xác nhận sản phẩm thắng')+' · '+state.topic+' · '+out.candidates.length+' ứng viên';
 const runLabel=state.restored?'Nguồn và ngày đã lưu':'Nguồn và thời điểm đọc';
 $('runs').innerHTML=state.runLog.length?'<details><summary>'+runLabel+'</summary><ul>'+state.runLog.map(x=>'<li>'+esc(x.label)+' · '+esc(x.result)+'</li>').join('')+'</ul></details>':'';
 $('warnings').innerHTML=out.warnings?.length?'<ul>'+chips(out.warnings)+'</ul>':'';
 renderSampleShortlist(out);
 renderPlannerOutcomes(out);
 renderCandidateList();
 renderComparison();
 renderRejections(out);
 $('save').disabled=state.busy||!state.reports.length;
 discoveryLibraryControls();
 const c=chosen();$('evidence').hidden=!c;
 syncQuoteDraft(c);
 renderSharedSocial(c);
 savedPlannerControls();
 renderYoutube();
 renderVariantControls(c);
 if(c){
  const parent=c.variantOf&&out.candidates.find(item=>item.id===c.variantOf);
  $('picked').textContent=c.name+' · '+c.stageLabel+(parent?' · Biến thể của '+parent.name:'');
  const gaps=state.mode==='live'?c.signals.sampleGaps??[]:[];
  $('disc-sample-gaps').hidden=!gaps.length;
  $('disc-sample-gaps-list').replaceChildren(...gaps.map(text=>{
   const item=document.createElement('li');
   item.textContent=text;
   return item;
  }));
  renderSearchEvidence(c);
  renderOpportunityMatches();
  $('discovery-draft').disabled=state.busy||(!c.keywordRows.length&&!state.manual.some(row=>row.kind==='social'&&row.candidateId===c.id));
  $('discovery-keyword-details').hidden=!c.keywordRows.length;
  $('discovery-keyword-rows').innerHTML=discoveryKeywordItems(c);
  const payload=marketingFor(c);
  $('marketing').disabled=!payload.rows.length||state.busy;
  $('lookup').disabled=!state.flags.ebay_browse||state.busy||!validSeed(c.name);
  const list=state.ebay;
  const ls=list&&list.candidateId===c.id&&list.expires>Date.now()?list.rows:[];
  $('listing').innerHTML=ls.length?'<h3>Listing tham khảo trên eBay</h3><p class="quiet">Đọc lúc '+esc(list.runAt)+' UTC. Không dùng listing này để xếp hạng, không lưu vào hồ sơ.</p><div class="disc-listing">'+ls.map(x=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(safeURL(x.url))+'">'+esc(x.title)+' · '+esc(cur.format(x.price))+'</a>').join('')+'</div>':'<p class="quiet">Chưa có tham khảo eBay cho ứng viên này. Nếu nguồn chưa kết nối, nút tra cứu bị tắt.</p>';
  $('manual-panel').hidden=state.mode==='sample';
  $('disc-record-social').hidden=state.mode==='sample';
  $('disc-record-social').disabled=state.busy;
  $('disc-supplier-request').hidden=state.mode!=='live';
  $('disc-supplier-request').disabled=state.busy;
  renderFastMoss(c);
  renderSocialSearch(c);
  renderManual(c);
 }else $('manual-panel').hidden=true;
}
function resetRun(topic,mode){
 $('manual-network-filter').dataset.candidate='';
 state.candidateRules=2;
 socialEdit=null;
 quoteDrafts.clear();syncQuoteDraft(null);
 socialLinkPreviews.clear();$('disc-social-link-preview').open=false;
 groupingRecord=null;$('disc-social-group-form').hidden=true;
 variantFormCandidate=null;$('disc-variants').open=false;
 $('disc-social-search').open=false;
 youtubePending?.controller.abort();youtubePending=null;youtubeReferences.clear();$('disc-youtube').open=false;
 clearTimeout(state.ebayTimer);state.ebay=null;state.topic=topic;state.mode=mode;state.reports=[];state.manual=[];state.runLog=[];state.chosen=null;state.output=null;
 plannerUndo=null;savedDiscoverySource=null;
 const fragment=new URLSearchParams(location.hash.slice(1));
 if(fragment.has('seed')&&keyText(fragment.get('seed'))!==keyText(topic)){
  fragment.delete('seed');
  history.replaceState(null,'',location.pathname+location.search+(fragment.size?'#'+fragment:''));
 }
 state.compared=[];$('discovery-comparison').open=false;opportunityMatches=null;
 candidatePage=0;$('disc-candidate-query').value='';$('disc-candidate-stage').value='';$('disc-candidate-social').checked=false;
 $('rejected').open=false;$('rejected-groups').replaceChildren();
 $('disc-planner-outcomes').open=false;
 state.restored=false;
 $('disc-workspace-save-status').textContent='';
 $('results').hidden=true;$('evidence').hidden=true;$('manual-panel').hidden=true;
 showAttempt('',[]);
}
function busy(value){
 state.busy=value;
 $('plan').disabled=value;$('example').disabled=value;$('seed').disabled=value;$('restore').disabled=value;
 $('discovery-retry').disabled=value;
 $('disc-social-lead').disabled=value;
 tabControls();savedPlannerControls();planButtons();if(state.output)render();else{discoveryLibraryControls();renderSharedSocial();}
}
function showAttempt(topic,failures,reused=new Set()){
 failedAttempt=failures.length?{topic,failures}:null;
 const details=$('discovery-attempt');
 details.hidden=!failures.length;details.open=!!failures.length;
 $('discovery-attempt-title').textContent=failures.length?'Nguồn gặp lỗi khi tra “'+topic+'”':'';
 $('discovery-attempt-errors').replaceChildren(...failures.map(({id,label,message,pending})=>{
  const item=document.createElement('li');
  item.textContent=label+' · '+message+(pending?' · Chưa tra lại.':'')+(reused.has(id)?' · Đang dùng báo cáo đã đọc trước đó.':'');
  return item;
 }));
}
async function run(){
 const jobs=checkedJobs();
 if(!jobs.length||!$('approve').checked||state.busy||plannerPlanMessage())return;
 if(!root.DiscoveryEngine?.discover){alert('Không tải được bộ sàng lọc sản phẩm.');return;}
 const topic=jobs[0].query.keyword;
 const refresh=state.mode==='live'&&keyText(state.topic)===keyText(topic);
 const prompt=refresh?'Cập nhật các nguồn đã chọn cho ngách này? OneLab giữ các ghi nhận tự đối chiếu.':
  'Nếu nhận được báo cáo, OneLab sẽ mở phiên cho ngách mới. '+tabSwitchNotice()+' Tiếp tục?';
 if(state.reports.length&&!confirm(prompt))return;
 $('approve').checked=false;
 const selected=new Set(jobs.map(job=>job.id));
 const pending=retryPlan&&failedAttempt?failedAttempt.failures.filter(failure=>!selected.has(failure.id))
  .map(failure=>({...failure,pending:true})):[];
 showAttempt('',[]);busy(true);
 alert('Đang chạy '+jobs.length+' lượt đã xác nhận.');
 try{
  const outcomes=await Promise.all(jobs.map(async j=>{
   try{
    const data=j.id===plannerProvider?await queryPlanner(j.query.keyword):
     await request('./api/research/query',j.paid?{...j.query,acknowledgePaid:true}:j.query);
    return {report:hostReport(data,j)};
   }catch(e){return {failure:{id:j.id,label:j.label,message:e.message}};}
  }));
  const failures=[...outcomes.flatMap(x=>x.failure?[x.failure]:[]),...pending];
  const received=outcomes.flatMap(x=>x.report?[x.report]:[]);
  if(!received.length){
   showAttempt(topic,failures,new Set(refresh?state.reports.map(report=>report.provider):[]));
   alert(state.reports.length?'Lượt tra chưa nhận được báo cáo. Phiên đang xem vẫn dùng được.':'Lượt tra chưa nhận được báo cáo. Xem lỗi của từng nguồn bên dưới.');
   return;
  }
  const bySource=new Map(refresh?state.reports.map(report=>[report.provider,report]):[]);
  for(const report of received)bySource.set(report.provider,report);
  const reports=[...bySource.values()],applied=new Set(received.map(report=>report.provider));
  const reused=new Set(reports.filter(report=>!applied.has(report.provider)).map(report=>report.provider));
  const output=evaluateDiscovery(refresh?state.topic:topic,reports,refresh?state.manual:[],refresh?state.candidateRules:2);
  if(!refresh)resetRun(topic,'live');
  state.restored=false;opportunityMatches=null;
  state.reports=reports;
  state.runLog=reports.map(report=>{
   const saved=reused.has(report.provider);
   const cost=!saved&&Number.isFinite(report.costUsd)?' · '+cur.format(report.costUsd):'';
   return {label:sourceLabel(report.provider),result:(saved?'Báo cáo đã đọc trước đó · ':'')+reportSummary(report)+cost};
  });
  showAttempt(topic,failures,reused);
  showDiscovery(output);
  const retained=reused.size?' Giữ '+reused.size+' báo cáo đã đọc trước đó.':'';
  alert('Đã sàng lọc từ '+received.length+' báo cáo mới.'+retained);
 }catch(e){alert(e.message);}
 finally{busy(false);}
}
async function example(){
 if(state.busy)return;
 if(state.reports.length&&!confirm('Mở phiên ví dụ? '+tabSwitchNotice()))return;
 busy(true);
 try{
  const x=await request('./discovery-sample.json',null,10000);
  if(x?.provider!=='keywordio_observation'||x.market!=='US'||!Array.isArray(x.rows))throw Error('Không đọc được hồ sơ ví dụ.');
  $('seed').value=x.topic;resetPlan();resetRun(x.topic,'sample');state.reports=[{...x,runAt:x.observedOn}];calc();
  alert('Ví dụ quan sát Google US qua Keyword.io. Từ khóa có thật trong hồ sơ, nhưng không có số volume hay bằng chứng mua.');
 }catch(e){alert(e.message);}
 finally{busy(false);}
}
async function lookup(){
 const c=chosen();if(!c||state.busy||!state.flags.ebay_browse)return;
 const keyword=validSeed(c.name);if(!keyword){alert('Tên ứng viên không phù hợp truy vấn eBay.');return;}
 busy(true);alert('Đối chiếu “'+keyword+'” với listing eBay US.');
 try{
  const raw=await request('./api/research/query',{provider:'ebay_browse',keyword},52000);
  const next=listingRows(raw,String(raw.runAt??new Date().toISOString()).slice(0,10));
  const now=Date.now(),until=Date.parse(raw.expiresAt??'');
  const expires=Math.min(now+30*60*1000,Number.isFinite(until)?until:now+30*60*1000);
  clearTimeout(state.ebayTimer);
  state.ebay={candidateId:c.id,expires,rows:next.slice(0,12),runAt:clean(raw.runAt,32)};
  state.ebayTimer=setTimeout(()=>{state.ebay=null;render();},Math.max(0,expires-now));
  render();
  alert('Nhận '+next.length+' listing để xem riêng. Không đưa chúng vào điểm hoặc file hồ sơ.');
 }catch(e){alert(e.message);}
 finally{busy(false);}
}
function marketingFor(candidate,record){
 const payload=marketingPayload(candidate,state.reports);
 const social=record??candidate.signals.social;
 if(!social)return payload;
 const keyword=validSeed(candidate.name)||state.topic;
 const demo=(!record&&candidate.signals.sampleDemo)||{source:social.source,idea:social.demoIdea};
 const buyerSignal=record?.buyerSignal??candidate.signals.sampleLead?.note??social.buyerSignal;
 const source=Session.demoReference(demo.source);
 payload.rows.push({keyword,provider:'social_observation',market:'US',platform:'social',runAt:payload.runAt,
  note:'Ghi nhận của người bán. Khách quan tâm: '+buyerSignal+
   (source?'':' Cảnh cần xác minh bằng mẫu thật: '+demo.idea),
  ...(source?{socialDemo:{source,idea:demo.idea}}:{})});
 return payload;
}
function transfer(record){
 const c=chosen();if(!c||state.busy)return;
 if(record&&(!state.manual.includes(record)||record.candidateId!==c.id||
  root.DiscoveryEngine.manualCheck(record,state.output.asOf)))return;
 const data=marketingFor(c,record);
 if(!data.rows.length){alert('Chưa có keyword quan sát đủ cụ thể để chuyển sang góc bán.');return;}
 try{sessionStorage.setItem('onelab.keyword-handoff.v1',JSON.stringify(data));location.assign('./marketing-lab.html#keyword-handoff');}
 catch{alert('Trình duyệt chặn chuyển dữ liệu trong tab. Tải hồ sơ JSON hoặc chọn keyword trong Keyword Lab.');}
}
function savedDiscoveryId(){
 return savedDiscoverySource?.reports===state.reports?savedDiscoverySource.id:undefined;
}
function openCandidateOpportunity(candidate,workspace,sourceId){
 const {asOf}=workspace.output;
 const leads=workspace.manual.filter(r=>r.candidateId===candidate.id&&r.kind==='sold'&&!root.DiscoveryEngine.manualCheck(r,asOf))
  .map(r=>({date:r.date,url:Opportunity.reference(r.source)})).filter(r=>r.url);
 const lead=leads.reduce((latest,row)=>!latest||row.date>=latest.date?row:latest,null);
 const payload=opportunityPayload(candidate,workspace.topic,asOf,lead);
 if(sourceId)payload.source={id:sourceId,candidateId:candidate.id};
 payload.socialObservations=opportunitySocialObservations(workspace,candidate);
 Opportunity.openDraft('discovery',payload);
}
function opportunitySocialObservations(workspace,candidate){
 const rows=workspace.manual.filter(row=>row.kind==='social'&&row.candidateId===candidate.id&&row.geography!=='outside_us'&&
  !root.DiscoveryEngine.socialAvailabilityIssue(row.availability));
 const validWebsiteDemo=row=>row.signalType==='demo'&&!socialLink(row.source)&&!!Opportunity.reference(row.source)&&
  !root.DiscoveryEngine.manualCheck(row,workspace.output.asOf);
 const {sampleLead,sampleDemo,sampleCorroboration}=candidate.signals;
 const referenceDemo=sampleDemo??rows.find(validWebsiteDemo);
 const referenceKey=socialKey(referenceDemo?.source);
 const primary=referenceDemo&&!sampleLead?rows.find(row=>row.independent===true&&socialLink(row.source)&&
  !root.DiscoveryEngine.manualCheck(row,workspace.output.asOf)):null;
 const leadKey=socialLink(sampleLead?.source)?.key;
 const corroborationKey=socialLink(sampleCorroboration?.source)?.key;
 const priority=row=>{
  const key=socialKey(row.source);
  if(row===primary||key&&key===leadKey&&row.date===sampleLead.date&&row.buyerSignal===sampleLead.note)return 0;
  if(key&&key===referenceKey&&row.date===referenceDemo.date&&row.demoIdea===(referenceDemo.idea??referenceDemo.demoIdea))return 1;
  if(key&&key===corroborationKey&&row.date===sampleCorroboration.date&&row.buyerSignal===sampleCorroboration.note)return 2;
  return 3;
 };
 rows.sort((a,b)=>priority(a)-priority(b));
 const excerpt=text=>text.length>130?text.slice(0,129).trimEnd()+'…':text;
 const seen=new Set(),result=[];
 const entries=rows.map(row=>{
  const key=socialKey(row.source);
  const buyer=key&&key===leadKey?sampleLead:key&&key===corroborationKey?sampleCorroboration:null;
  const buyerDate=buyer&&row.date!==buyer.date?' (ghi ngày '+buyer.date+')':'';
  const demo=key&&key===referenceKey?(referenceDemo.idea??referenceDemo.demoIdea):row.demoIdea;
  const demoDate=key&&key===referenceKey&&row.date!==referenceDemo.date?' (ghi ngày '+referenceDemo.date+')':'';
  return {source:row.source,date:row.date,...(validWebsiteDemo(row)?{websiteDemo:true}:{}),
   note:'Khách quan tâm'+buyerDate+': '+excerpt(buyer?.note??row.buyerSignal)+'\nCảnh thử mẫu'+demoDate+': '+excerpt(demo)};
 }).concat(rows.flatMap(row=>(row.relatedSources??[]).map(source=>({
   source,date:row.date,note:'Bản đăng lại của một bài đã ghi trong Discovery.'
  }))));
 for(const entry of entries){
  const link=Session.opportunitySocialReference(entry.source,entry.websiteDemo);
  if(!link||seen.has(link))continue;
  seen.add(link);
  result.push(entry);
  if(result.length===3)break;
 }
 return result;
}
function transferOpportunity(){
 const c=chosen();if(!c||state.busy)return;
 try{
  if(!c.keywordRows.length){
   const id=savedDiscoveryId();
   sessionStorage.setItem('onelab.opportunity-handoff.v1',JSON.stringify({title:c.name,keyword:validSeed(c.name)||state.topic,
    socialObservations:opportunitySocialObservations(state,c),...(id?{source:{id,candidateId:c.id}}:{})}));
   location.assign('./opportunity.html#radar');return;
  }
  openCandidateOpportunity(c,state,savedDiscoveryId());
  $('discovery-draft-status').textContent='Đã mở hồ sơ nháp cho “'+c.name+'” trong tab mới.';
 }catch(e){
  $('discovery-draft-status').textContent=e.message==='invalid_discovery_evidence'?'Chưa chuyển được các dữ kiện từ khóa của ứng viên.':e.message;
 }
}
function applyPlannerReport(report,topic,focusKeyword,selectedCount=0){
 if(state.busy)throw Error('Discovery đang xử lý một lượt khác.');
 if(!report.rows.length)throw Error('Chưa có gợi ý để sàng lọc.');
 const sameTopic=state.mode==='live'&&keyText(state.topic)===keyText(topic);
 if(!sameTopic){
  if(state.reports.length&&!confirm('Mở phiên cho ngách “'+topic+'”? '+tabSwitchNotice()))return false;
  resetRun(topic,'live');
 }
 resetPlan();$('seed').value=state.topic;
 state.reports=state.reports.filter(x=>x.provider!==report.provider).concat(report);
 const label=sourceLabel(report.provider);
 state.runLog=state.runLog.filter(x=>x.label!==label).concat({label,result:reportSummary(report)});
 calc(focusKeyword);
 if(selectedCount>1)$('disc-planner-outcomes').open=true;
 const candidate=focusKeyword&&chosen();
 let title=$('discovery-results-title');
 if(candidate){
  alert('Đang kiểm chứng '+candidate.name+' từ cụm “'+focusKeyword+'”.');
  $('discovery-keyword-details').open=true;
  title=$('discovery-evidence-title');
 }else if(focusKeyword){
  const rejection=state.output?.rejected.find(row=>Opportunity.sameKeyword(row.text,focusKeyword));
  if(rejection){
   $('rejected').open=true;
   const group=$('rejected-groups').querySelector('[data-kind="'+rejection.kind+'"]');
   if(group)group.open=true;
  }
  alert('Chưa có ứng viên từ cụm “'+focusKeyword+'”. '+(rejection?.reason??'Xem điều kiện của dữ liệu trong kết quả sàng lọc.'));
 }else{
  alert(selectedCount?'Đã sàng lọc '+selectedCount+' cụm đã đánh dấu.':report.provider===plannerCsv?
   'Đã sàng lọc '+report.rows.length+' cụm khớp trong báo cáo CSV/TSV.':'Đã sàng lọc từ kết quả Keyword Planner đang mở.');
 }
 title.scrollIntoView({block:'start'});title.focus({preventScroll:true});
 return true;
}
root.OneLabDiscovery={
 plannerLookupMessage,
 queryPlanner,
 startSocialLead,
 scanProductVideos,
 variantDemandName,
 selectedVariant,
 saveVariantPlanner,
 variantPlannerCsvBatch,
 usePlannerReport(raw,readOn,focusKeyword,selectedKeywords){
  const selection=Opportunity.plannerHandoffSelection(raw,selectedKeywords);
  const report=plannerReport(raw,raw.keyword,readOn);
  const focus=selection.length===1?selection[0]:Opportunity.plannerHandoffKeyword(report,focusKeyword);
  if(selection.length)report.rows=report.rows.filter(row=>selection.some(keyword=>Opportunity.sameKeyword(row.keyword,keyword)));
  return applyPlannerReport(report,report.keyword,focus,selection.length);
 },
 usePlannerCsv(raw){
  const seed=validSeed($('seed').value);
  if(!seed)throw Error('Nhập ngách tiếng Anh ở ô chủ đề Discovery trước khi đưa báo cáo vào shortlist.');
  const topic=state.mode==='live'&&keyText(state.topic)===keyText(seed)?state.topic:seed;
  return applyPlannerReport(plannerCsvReport(raw,topic),topic);
 }
};
function savedPlannerControls(){
 const hasReports=savedPlannerMenu.options.length>1;
 const disabled=state.busy||loadingSavedPlannerList;
 const apply=$('disc-planner-library-apply');
 $('disc-planner-library-picker').hidden=apply.hidden=!hasReports;
 $('disc-planner-library-refresh').disabled=savedPlannerMenu.disabled=disabled;
 apply.disabled=disabled||!savedPlannerMenu.value;
 const variant=$('disc-planner-library-variant');
 variant.hidden=!hasReports||!chosen()?.variantOf;
 variant.disabled=disabled||!savedPlannerMenu.value;
}
async function loadSavedPlannerList(){
 if(loadingSavedPlannerList)return;
 const selection=savedPlannerMenu.value;
 loadingSavedPlannerList=true;savedPlannerControls();
 savedPlannerStatus.textContent='Đang đọc thư viện…';
 try{
  const {reports}=await request(savedPlannerPath,undefined,12000);
  const options=reports.map(({id,keyword,readOn,receivedAt,captureOrigin})=>new Option(
   keyword+' · '+Opportunity.plannerReadLabel(readOn,receivedAt,captureOrigin),id));
  savedPlannerMenu.replaceChildren(new Option('Chọn báo cáo',''),...options);
  if(options.some(option=>option.value===selection))savedPlannerMenu.value=selection;
  savedPlannerListLoaded=true;
  savedPlannerStatus.textContent=options.length?'':'Chưa có báo cáo trong thư viện. Có thể lưu báo cáo Keyword Planner từ trang chủ.';
 }catch(e){
  savedPlannerStatus.textContent=e.code==='sign_in_required'?'Mở workspace đã đăng nhập để đọc báo cáo.':
   'Chưa đọc được thư viện. Anh có thể làm mới danh sách.';
 }finally{loadingSavedPlannerList=false;savedPlannerControls();}
}
function currentPlannerReport(topic){
 return state.mode==='live'&&keyText(state.topic)===keyText(topic)?
  state.reports.find(report=>report.provider===plannerProvider):null;
}
function renderPlannerReviewTerm(){
 const term=plannerReview?.terms[Number($('disc-planner-review-term').value)];
 if(!term)return;
 const {left,right}=term;
 const measure=n=>n==null?'—':qty.format(n);
 const average=row=>row?.monthlyVolume==null?'—':measure(row.monthlyVolume)+' lượt/tháng';
 const rows=Opportunity.alignPlannerMonths(left?.monthly??[],right?.monthly??[]);
 const paired=rows.filter(row=>row.left!==null&&row.right!==null).length;
 const text=rows.length?paired+'/'+rows.length+' tháng có số ở cả hai báo cáo. Dấu — là tháng chưa có số.':
  left&&right?'Chênh lệch cần số theo tháng từ hai báo cáo trong cùng kỳ.':
   left?'Cụm này chỉ có trong báo cáo đang dùng.':'Cụm này chỉ có trong báo cáo đã chọn.';
 const table=rows.length?'<table><caption>Lượt tìm ước tính theo tháng</caption><thead><tr>'+
  '<th scope="col">Tháng</th><th scope="col">Đang dùng</th><th scope="col">Đã chọn</th><th scope="col">Chênh lệch</th></tr></thead><tbody>'+
  rows.map(({month,left,right})=>{
   const delta=left===null||right===null?null:right-left;
   return '<tr><th scope="row">'+esc(month)+'</th><td>'+measure(left)+'</td><td>'+measure(right)+'</td><td>'+
    (delta>0?'+':'')+measure(delta)+'</td></tr>';
  }).join('')+'</tbody></table>':'';
 $('disc-planner-review-term-data').innerHTML='<dl><div><dt>Ước tính đang dùng</dt><dd>'+average(left)+
  '</dd></div><div><dt>Ước tính đã chọn</dt><dd>'+average(right)+'</dd></div></dl><p class="quiet">'+text+'</p>'+table;
}
function openPlannerReview(previous,report){
 const indexed=new Map(previous.rows.map(row=>[keyText(row.keyword),{keyword:row.keyword,left:row}]));
 for(const row of report.rows){
  const key=keyText(row.keyword);
  indexed.set(key,{...indexed.get(key),keyword:row.keyword,right:row});
 }
 const terms=[...indexed.values()];
 plannerReview={previous,report,terms,output:state.output};
 const meta=(label,source)=>'<article class="disc-planner-review-receipt"><h3>'+label+'</h3><p>Đọc ngày '+esc(source.runAt)+
  ' · '+source.rows.length+' cụm</p><p>'+esc(source.period?.join(' đến ')??'Chưa có kỳ đo')+'</p>'+
  (source.captureOrigin?'<p class="quiet">'+esc(Opportunity.plannerOriginNote(source))+'</p>':'')+'</article>';
 $('disc-planner-review-reports').innerHTML=meta('Đang dùng',previous)+meta('Đã chọn',report);
 $('disc-planner-review-topic').textContent=report.keyword+(report.runAt<previous.runAt?' · Báo cáo đã chọn có ngày đọc cũ hơn.':'');
 renderPlannerCandidateImpact(previous,report);
 const menu=$('disc-planner-review-term');
 menu.replaceChildren(...terms.map(({keyword,left,right},index)=>new Option(
  keyword+(left&&right?'':left?' · Chỉ bản đang dùng':' · Chỉ bản đã chọn'),String(index))));
 const exact=terms.findIndex(term=>term.left&&term.right&&Opportunity.sameKeyword(term.keyword,report.keyword));
 const shared=terms.findIndex(term=>term.left&&term.right);
 menu.value=String(exact>=0?exact:Math.max(0,shared));
 renderPlannerReviewTerm();
 plannerReviewDialog.showModal();
 $('disc-planner-review-title').focus();
}
function renderPlannerCandidateImpact(previous,report){
 const output=state.output??{candidates:[]},scope={topic:state.topic,mode:state.mode};
 const reports=state.reports.filter(source=>source!==previous).concat(report);
 const next=evaluateDiscovery(state.topic,reports,state.manual);
 const {counts,candidates}=Session.compareWorkspaceResults({...scope,reports:state.reports,output},{...scope,reports,output:next});
 const ranks=items=>new Map(items.map((candidate,i)=>[candidate.id,i+1]));
 const beforeRanks=ranks(output.candidates),afterRanks=ranks(next.candidates);
 const display=(candidate,positions)=>candidate?`${esc(candidate.stageLabel)}<br><small>Hạng ${positions.get(candidate.id)} · ${candidate.score}/100</small>`:'—';
 const impact={added:'Xuất hiện',removed:'Rời danh sách',changed:'Dữ kiện thay đổi'};
 const selected=output.candidates.find(candidate=>candidate.id===state.chosen);
 const removedComparisons=state.compared.filter(id=>!afterRanks.has(id)).length;
 const notes=[selected&&!afterRanks.has(selected.id)?'Ứng viên đang kiểm chứng “'+selected.name+'” sẽ được bỏ chọn.':'',
  removedComparisons?removedComparisons+' ứng viên sẽ rời bảng so sánh đang mở.':''].filter(Boolean);
 $('disc-planner-review-impact').textContent='Số ứng viên '+output.candidates.length+' → '+next.candidates.length+
  ' · '+counts.added+' xuất hiện · '+counts.removed+' rời danh sách · '+counts.changed+' thay đổi dữ kiện hoặc điểm.';
 const visible=candidates.slice(0,20),panel=$('disc-planner-review-changes');
 panel.innerHTML=notes.map(note=>'<p>'+esc(note)+'</p>').join('')+(visible.length?`<table aria-label="Ứng viên thay đổi sau khi sàng lọc"><thead><tr>
  <th scope="col">Ứng viên</th><th scope="col">Đang dùng</th><th scope="col">Đã chọn</th></tr></thead><tbody>${visible.map(({name,type,before,after})=>
  `<tr><th scope="row">${esc(name)}<br><small>${impact[type]}</small></th><td>${display(before,beforeRanks)}</td><td>${display(after,afterRanks)}</td></tr>`).join('')}</tbody></table>`:'')+
  (visible.length<candidates.length?`<p>Hiện ${visible.length}/${candidates.length} ứng viên thay đổi.</p>`:'');
}
function commitSavedPlanner(report,previous=null){
 const undo=previous?{previous,replaced:report,index:state.reports.indexOf(previous),chosen:state.chosen,compared:[...state.compared]}:null;
 if(applyPlannerReport(report,report.keyword)){
  if(undo){
   plannerUndo={...undo,chosenAfter:state.chosen,comparedAfter:[...state.compared]};
   persistPlannerUndo();
   render();
  }
  const message='Đã sàng lọc '+report.rows.length+' cụm từ báo cáo đã lưu ngày '+report.runAt+'.';
  savedPlannerStatus.textContent=message;alert(message);
 }else savedPlannerStatus.textContent='Đã giữ phiên Discovery đang xem.';
}
function undoSavedPlanner(){
 const undo=plannerUndo;
 if(state.busy||!undo||currentPlannerReport(undo.replaced.keyword)!==undo.replaced)return;
 const reports=state.reports.filter(report=>report!==undo.replaced);
 reports.splice(undo.index,0,undo.previous);
 const output=evaluateDiscovery(state.topic,reports,state.manual);
 if(state.chosen===undo.chosenAfter)state.chosen=undo.chosen;
 if(state.compared.length===undo.comparedAfter.length&&state.compared.every((id,i)=>id===undo.comparedAfter[i]))
  state.compared=undo.compared;
 resetPlan();plannerUndo=null;opportunityMatches=null;
 state.reports=reports;
 const label=sourceLabel(plannerProvider);
 state.runLog=state.runLog.map(entry=>entry.label===label?{label,result:reportSummary(undo.previous)}:entry);
 showDiscovery(output);
 const message='Đã khôi phục báo cáo Keyword Planner đọc ngày '+undo.previous.runAt+'.';
 savedPlannerStatus.textContent=message;alert(message);
 $('discovery-results-title').focus({preventScroll:true});
}
async function readSavedPlanner(id){
 const raw=await request(savedPlannerPath+'/'+id,undefined,12000);
 return Opportunity.readPlannerWorkbench(raw,new Date().toISOString().slice(0,10)).capture;
}
async function openSavedPlannerLink(id,keyword){
 if(!/^[a-f0-9]{64}$/.test(id)||keyword!==null&&!Opportunity.plannerPublicKeyword(keyword)){
  alert('Liên kết báo cáo Keyword Planner không hợp lệ.');return;
 }
 busy(true);alert('Đang mở báo cáo Keyword Planner đã lưu…');
 let capture;
 try{capture=await readSavedPlanner(id);}
 catch(error){
  alert(error.code==='not_found'?'Báo cáo Keyword Planner không còn trong thư viện của workspace này.':
   error.code==='sign_in_required'?'Đăng nhập workspace để mở báo cáo Keyword Planner.':'Chưa mở được báo cáo Keyword Planner đã lưu. Tải lại trang để thử lại.');
 }finally{busy(false);}
 if(!capture)return;
 try{
  if(root.OneLabDiscovery.usePlannerReport(capture.report,capture.readOn,keyword??undefined))
   history.replaceState(null,'',location.pathname+location.search);
 }catch(error){
  alert(error.message==='invalid_planner_evidence'?'Cụm từ hoặc phạm vi trong liên kết không còn khớp báo cáo Keyword Planner.':error.message);
 }
}
async function applySavedPlanner(variantId){
 const id=savedPlannerMenu.value;
 if(state.busy||loadingSavedPlannerList||!/^[a-f0-9]{64}$/.test(id))return;
 busy(true);savedPlannerStatus.textContent='Đang mở báo cáo đã lưu…';
 let capture;
 try{
  capture=await readSavedPlanner(id);
 }catch(e){
  if(e.code==='not_found'){
   savedPlannerMenu.selectedOptions[0]?.remove();
   savedPlannerMenu.value='';
  }
  savedPlannerStatus.textContent=e.code==='not_found'?'Báo cáo đã không còn trong thư viện. Chọn báo cáo khác hoặc làm mới danh sách.':
   e.message==='invalid_planner_evidence'?'Chưa xác minh được ngày đọc hoặc phạm vi của báo cáo này.':
    'Chưa mở được báo cáo. Anh có thể thử lại.';
 }finally{busy(false);}
 if(!capture)return;
 try{
  if(variantId){
   saveVariantPlanner(variantId,capture.report,capture.readOn);
   savedPlannerStatus.textContent='Đã gắn đúng cụm từ báo cáo đã lưu với biến thể.';
   return;
  }
  const report=plannerReport(capture.report,capture.report.keyword,capture.readOn);
  const previous=currentPlannerReport(report.keyword);
  if(!previous){commitSavedPlanner(report);return;}
  if(JSON.stringify(previous)===JSON.stringify(report)){
   savedPlannerStatus.textContent='Discovery đang dùng báo cáo này.';
   return;
  }
  savedPlannerStatus.textContent='';
  openPlannerReview(previous,report);
 }catch(e){savedPlannerStatus.textContent=e.message;}
}
$('disc-planner-review-term').addEventListener('change',renderPlannerReviewTerm);
$('disc-planner-review-apply').addEventListener('click',()=>{
 const review=plannerReview;
 plannerReviewDialog.close();
 if(!review)return;
 if(state.busy||state.output!==review.output||currentPlannerReport(review.report.keyword)!==review.previous){
  savedPlannerStatus.textContent='Phiên Discovery đã thay đổi. Mở lại báo cáo để đối chiếu.';
  return;
 }
 try{commitSavedPlanner(review.report,review.previous);}
 catch(e){savedPlannerStatus.textContent=e.message;}
});
plannerReviewDialog.addEventListener('close',()=>{plannerReview=null;});
$('disc-planner-undo').addEventListener('click',()=>{
 try{undoSavedPlanner();}catch(error){alert(error.message);}
});
$('disc-planner-library').addEventListener('toggle',e=>{
 if(e.currentTarget.open&&!savedPlannerListLoaded)void loadSavedPlannerList();
});
$('disc-planner-library-refresh').addEventListener('click',()=>void loadSavedPlannerList());
$('disc-planner-library-apply').addEventListener('click',()=>void applySavedPlanner());
$('disc-planner-library-variant').addEventListener('click',()=>{
 const candidate=chosen();
 if(candidate?.variantOf)void applySavedPlanner(candidate.id);
});
savedPlannerMenu.addEventListener('change',savedPlannerControls);
function downloadDiscoveryJson(filename,payload){
 const u=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)+'\n'],{type:'application/json'}));
 const a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
function download(){
 if(!state.output)return;
 downloadDiscoveryJson('onelab-product-discovery.json',{...workspacePayload(state),
  note:'Priority for research, not a winner prediction. Owner evidence is self-attested.',result:state.output});
}
function applyWorkspace(opened,source){
 resetPlan();resetRun(opened.topic,opened.mode);
 Object.assign(state,opened,{restored:source});
 if(source==='library'&&opened.id)savedDiscoverySource={id:opened.id,reports:opened.reports};
 const position=state.output.candidates.findIndex(c=>c.id===state.chosen);
 candidatePage=Math.floor(Math.max(0,position)/CANDIDATE_PAGE_SIZE);
 $('seed').value=opened.topic;
 state.runLog=opened.reports.map(report=>({label:sourceLabel(report.provider),result:reportSummary(report)}));
 render();
}
const workspaceSaveLabel=savedAt=>savedAt.slice(0,10)+' '+savedAt.slice(11,19)+' UTC';
function discoveryLibraryControls(selection=discoveryLibraryMenu.value){
 renderSharedLibrary();
 const rows=discoveryLibraryRows??[],disabled=discoveryLibraryBusy||state.busy;
 const search=$('disc-workspace-query'),evidenceOnly=$('disc-workspace-evidence-only');
 const terms=Opportunity.foldCaseSearch(search.value).split(/\s+/).filter(Boolean);
 const filtered=rows.filter(row=>{
  const providers=(row.providers??[]).flatMap(provider=>[provider,sourceLabel(provider)]);
  const text=Opportunity.foldCaseSearch([row.topic,...providers,row.mode==='sample'?'Hồ sơ mẫu':''].join(' '));
  return (!evidenceOnly.checked||row.evidence>0)&&terms.every(term=>text.includes(term));
 });
 const filtering=terms.length>0||evidenceOnly.checked;
 search.disabled=evidenceOnly.disabled=disabled;
 $('disc-workspace-clear-query').hidden=!filtering;
 $('disc-workspace-clear-query').disabled=disabled;
 const count=$('disc-workspace-count');
 count.hidden=!filtering||discoveryLibraryRows===null;
 count.textContent=filtered.length?filtered.length+' / '+rows.length+' phiên khớp':'Không có phiên khớp bộ lọc.';
 const options=filtered.map(({id,topic,mode,savedAt})=>[id,topic+(mode==='sample'?' · Hồ sơ mẫu':'')+
  ' · '+workspaceSaveLabel(savedAt)]);
 if(options.length!==discoveryLibraryMenu.options.length||options.some(([id,label],index)=>
  discoveryLibraryMenu.options[index]?.value!==id||discoveryLibraryMenu.options[index]?.text!==label))
  discoveryLibraryMenu.replaceChildren(...options.map(([id,label])=>new Option(label,id)));
 discoveryLibraryMenu.value=filtered.some(row=>row.id===selection)?selection:filtered[0]?.id??'';
 const picked=filtered.find(row=>row.id===discoveryLibraryMenu.value);
 if(discoveryUsageId!==picked?.id){
  discoveryUsageId=null;$('disc-workspace-usage-results').hidden=true;
 }
 const other=$('disc-workspace-compare-choice'),selectedOther=other.value;
 const eligible=picked?rows.filter(row=>row.id!==picked.id&&row.mode===picked.mode&&keyText(row.topic)===keyText(picked.topic)):[];
 $('disc-workspace-compare-picker').hidden=!eligible.length;
 if(eligible.length!==other.options.length||eligible.some(({id},i)=>other.options[i]?.value!==id))
  other.replaceChildren(...eligible.map(row=>new Option(workspaceSaveLabel(row.savedAt),row.id)));
 other.value=eligible.some(row=>row.id===selectedOther)?selectedOther:eligible[0]?.id??'';
 other.disabled=$('disc-workspace-compare').disabled=disabled;
 if(comparedWorkspaceIds&&(comparedWorkspaceIds[0]!==picked?.id||comparedWorkspaceIds[1]!==other.value)){
  comparedWorkspaceIds=null;$('disc-workspace-diff').hidden=true;
 }
 $('disc-workspace-picker').hidden=!picked;
 const providers=(picked?.providers??[]).map(sourceLabel);
 $('disc-workspace-meta').textContent=picked?[picked.reports+' báo cáo',picked.evidence+' ghi nhận kiểm chứng',...providers].join(' · '):'';
 discoveryLibraryMenu.disabled=$('disc-workspace-open').disabled=$('disc-workspace-delete').disabled=
  $('disc-workspace-export-one').disabled=$('disc-workspace-usage').disabled=disabled;
 $('disc-workspace-refresh').disabled=disabled;
 $('disc-workspace-save').disabled=disabled||!state.reports.length;
 $('disc-workspace-export').disabled=disabled||!rows.length;
 $('disc-workspace-import').disabled=disabled;
}
async function discoveryLibraryRequest(path,method='GET',body){
 const headers=new Headers();
 if(body)headers.set('content-type','application/json');
 if(method!=='GET'&&root.OneLabLocalWorkspace)headers.set('x-onelab-workspace-instance',root.OneLabLocalWorkspace);
 const response=await fetch(path,{method,credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000),headers,body});
 const data=await response.json();
 if(!response.ok)throw Error(data.error);
 return {data,status:response.status};
}
async function readDiscoveryLibraryWorkspace(id,{atSaveDate=false,asOf}={}){
 const {data}=await discoveryLibraryRequest(discoveryLibraryPath+'/'+encodeURIComponent(id));
 const evaluatedOn=asOf??(atSaveDate?data.savedAt.slice(0,10):new Date().toISOString().slice(0,10));
 return {...readWorkspace(JSON.stringify(data.workspace),root.DiscoveryEngine.discover,evaluatedOn),id,savedAt:data.savedAt};
}
function discoveryCandidateDiff(row,beforeWorkspace,afterWorkspace){
 const link=(candidate,workspace,label,historical=false)=>candidate?`<a target="_blank" rel="noopener noreferrer" href="./discovery.html#${esc(new URLSearchParams({
  workspace:workspace.id,candidate:candidate.id,...(historical?{asOf:workspace.output.asOf}:{})}))}">${label}</a>`:'';
 const score=criterion=>criterion?`${criterion.points}/${criterion.max} · ${esc(criterion.why)}`:'—';
 const reading=value=>{
  if(!value)return '—';
  const volume=value.volumeRange?formatRange(value.volumeRange)+' lượt/tháng':value.volume===null?'Chưa có volume áp dụng':qty.format(value.volume)+' lượt/tháng';
  const monthly=value.monthly?.length?value.monthly.map(point=>point.month+' · '+(point.volume===null?'—':qty.format(point.volume))).join(' / '):'';
  return esc(value.runAt+scopeDates(value)+' · '+volume+originSuffix(value))+(monthly?`<small>${esc(monthly)}</small>`:'');
 };
 const change=(label,a,b)=>`<li><strong>${esc(label)}</strong><p>Bản cũ · ${a}</p><p>Bản mới · ${b}</p></li>`;
 const criteria=row.criteria.map(({before,after})=>change((after??before).label,score(before),score(after)));
 const readings=row.readings.map(({before,after})=>{
  const source=after??before;
  return change(source.keyword+' · '+sourceLabel(source.provider),reading(before),reading(after));
 });
 const socialReview=review=>review?esc(review.label+' · '+review.independent+' nguồn độc lập đã đối chiếu'):'—';
 const social=row.social.map(({before,after})=>{
  const source=after??before;
  const notes=(record,workspace)=>{
   if(!record)return '—';
   const status=root.DiscoveryEngine.socialAvailabilityIssue(record.availability)||'Đã mở được';
   const geography={US:'Nguồn tại Mỹ',outside_us:'Nguồn ngoài Mỹ',unknown:'Chưa rõ địa lý'};
   const grouped=record.socialGroup?workspace.manual.filter(row=>row.candidateId===record.candidateId&&
    row.source!==record.source&&row.socialGroup===record.socialGroup).map(row=>row.source):[];
   return esc([record.date,status,geography[record.geography]??geography.unknown,record.geographyBasis,
    socialSignalLabels[record.signalType],record.independent?'Đã đối chiếu độc lập':'Chưa đối chiếu độc lập',
    record.buyerSignal,record.demoIdea,record.publishedOn?'Đăng '+record.publishedOn:'',record.searchQuery?'Tìm “'+record.searchQuery+'”':'',
    record.relatedSources?.length?'Link đăng lại '+record.relatedSources.join(', '):'',grouped.length?'Cùng clip với '+grouped.join(', '):'']
    .filter(Boolean).join(' · '));
  };
  const post=socialLink(source.source);
  return change('Social · '+(post?post.key.replace(':',' · '):'Ghi nhận'),notes(before,beforeWorkspace),notes(after,afterWorkspace));
 });
 const details=criteria.concat(readings,social,row.socialReview?[change('Ưu tiên theo social',
  socialReview(row.socialReview.before),socialReview(row.socialReview.after))]:[]);
 const draft=(candidate,side,label)=>candidate?.keywordRows.length?`<button type="button" class="soft" data-archived-draft="${side}"
  data-archived-candidate="${esc(candidate.id)}" aria-label="${esc(label+' cho '+candidate.name)}">${label}</button>`:'';
 return `<details class="disc-workspace-candidate-diff"><summary aria-label="${esc('Xem dữ kiện thay đổi của '+row.name)}">Xem dữ kiện thay đổi</summary>
  ${details.length?'<ul>'+details.join('')+'</ul>':''}
  <div class="tools">${link(row.before,beforeWorkspace,'Xem bản cũ tại ngày lưu',true)}${link(row.after,afterWorkspace,'Xem bản mới tại ngày lưu',true)}</div>
  <div class="tools">${link(row.before,beforeWorkspace,'Mở ứng viên trong bản cũ')}${link(row.after,afterWorkspace,'Mở ứng viên trong bản mới')}</div>
  <div class="tools">${draft(row.before,'before','Tạo hồ sơ từ bản cũ')}${draft(row.after,'after','Tạo hồ sơ từ bản mới')}</div>
  <p class="quiet disc-workspace-draft-status" role="status" hidden></p></details>`;
}
function renderDiscoveryLibraryDiff(before,after){
 const {counts,candidates,sources}=Session.compareWorkspaceResults(before,after),host=$('disc-workspace-diff');
 const types={added:'Xuất hiện',removed:'Rời kết quả',changed:'Có thay đổi'};
 const score=candidate=>candidate?`${esc(candidate.stageLabel)}<small>${candidate.score}/100</small>`:'—';
 const report=source=>source?`${esc((source.runAt??source.observedOn).slice(0,10))} · ${source.rows.length} dòng`:'—';
 host.innerHTML=`<h3 id="disc-workspace-diff-title">Đối chiếu phiên đã lưu</h3>
  <p class="quiet">${esc(workspaceSaveLabel(before.savedAt))} → ${esc(workspaceSaveLabel(after.savedAt))}. Mỗi bản được tính theo ngày lưu của chính bản đó.</p>
  <p>${counts.added} xuất hiện · ${counts.removed} rời kết quả · ${counts.changed} thay đổi · ${counts.unchanged} giữ nguyên</p>
  ${candidates.length?`<div class="disc-fields disc-workspace-diff-filters">
   <label>Tìm ứng viên trong bảng so sánh<input id="disc-workspace-diff-query" type="search" maxlength="100" autocomplete="off"></label>
   <label>Loại thay đổi<select id="disc-workspace-diff-filter"><option value="all">Tất cả thay đổi</option>${Object.entries(types).map(([key,label])=>
    `<option value="${key}">${label} · ${counts[key]}</option>`).join('')}</select></label>
  </div><p id="disc-workspace-diff-count" class="quiet" role="status"></p>
  <div class="scroll" id="disc-workspace-diff-table"><table><thead><tr><th scope="col">Ứng viên</th><th scope="col">Bản cũ</th><th scope="col">Bản mới</th></tr></thead>
   <tbody>${candidates.map(row=>`<tr><th scope="row">${esc(row.name)}<small>${types[row.type]}</small></th><td>${score(row.before)}</td><td>${score(row.after)}</td></tr>
    <tr class="disc-workspace-candidate-detail-row"><td colspan="3">${discoveryCandidateDiff(row,before,after)}</td></tr>`).join('')}</tbody></table></div>`:''}
  <h4>Nguồn và ngày đọc</h4><p class="quiet">Ghi nhận kiểm chứng · ${before.manual.length} → ${after.manual.length}</p>
  <ul>${sources.map(source=>`<li><strong>${esc(sourceLabel(source.provider))}</strong> · ${report(source.before)} → ${report(source.after)}${source.changed?' · Dữ liệu đổi':''}</li>`).join('')}</ul>`;
 if(candidates.length){
  const search=$('disc-workspace-diff-query'),filter=$('disc-workspace-diff-filter'),table=$('disc-workspace-diff-table');
  const entries=table.querySelector('tbody').rows;
  const visibleNames=candidates.map(row=>Opportunity.foldCaseSearch(row.name));
  const update=()=>{
   const terms=Opportunity.foldCaseSearch(search.value).split(/\s+/).filter(Boolean);
   let visible=0;
   candidates.forEach((row,i)=>{
    const show=(filter.value==='all'||row.type===filter.value)&&terms.every(term=>visibleNames[i].includes(term));
    entries[i*2].hidden=entries[i*2+1].hidden=!show;
    if(show)visible++;
   });
   table.hidden=!visible;
   $('disc-workspace-diff-count').textContent=visible?'Hiện '+visible+'/'+candidates.length+' ứng viên có thay đổi':'Không có ứng viên khớp bộ lọc.';
  };
  search.addEventListener('input',update);filter.addEventListener('change',update);update();
 }
 host.onclick=event=>{
  const action=event.target.closest('[data-archived-draft]');
  if(!action)return;
  const workspace=action.dataset.archivedDraft==='before'?before:after;
  const candidate=workspace.output.candidates.find(item=>item.id===action.dataset.archivedCandidate);
  if(!candidate)return;
  const status=action.closest('details').querySelector('.disc-workspace-draft-status');
  try{
   openCandidateOpportunity(candidate,workspace,workspace.id);
   status.textContent='Đã mở hồ sơ nháp với dữ kiện sàng lọc ngày '+workspace.output.asOf+'.';
  }catch(error){status.textContent=error.message==='invalid_discovery_evidence'?'Chưa chuyển được dữ kiện từ khóa của ứng viên.':error.message;}
  status.hidden=false;
 };
 host.hidden=false;host.focus({preventScroll:true});host.scrollIntoView({block:'nearest'});
}
async function openDiscoveryLibraryLink(id,candidateId,quoteCase,quoteRevision){
 if(!/^[a-f0-9]{64}$/.test(id)||candidateId&&!/^[a-z0-9][a-z0-9-]{0,239}$/.test(candidateId)){
  alert('Liên kết phiên Discovery chưa đúng định dạng.');return;
 }
 busy(true);alert('Đang mở phiên Discovery đã lưu…');
 let opened;
 try{opened=await readDiscoveryLibraryWorkspace(id);}
 catch(e){
  alert(e.message==='not_found'?'Phiên này đã rời thư viện hoặc thuộc workspace khác.':'Chưa mở được phiên Discovery đã lưu.');
 }finally{busy(false);}
 if(!opened)return;
 if(candidateId)opened.chosen=opened.output.candidates.some(candidate=>candidate.id===candidateId)?candidateId:null;
 applyWorkspace(opened,'library');saveDiscoveryTab();
 alert(candidateId&&!opened.chosen?'Đã mở báo cáo gốc. Ứng viên liên kết đã rời kết quả sàng lọc theo ngày hiện tại.':'Đã mở phiên từ thư viện.');
 const title=$(opened.chosen?'discovery-evidence-title':'discovery-results-title');
 title.focus({preventScroll:true});title.scrollIntoView({block:'start'});
 if(quoteCase)await openOpportunityQuote(id,candidateId,quoteCase,quoteRevision);
}
async function openOpportunityQuote(workspaceId,candidateId,caseId,revision){
 const candidate=chosen();
 if(state.mode!=='live'||candidate?.id!==candidateId||!Opportunity.validId(caseId)||!/^[1-9]\d{0,14}$/.test(revision??'')){
  alert('Chưa mở được đúng biến thể để đối chiếu báo giá.');return;
 }
 busy(true);
 try{
  const record=await request('./api/opportunities/'+caseId,null,10000);
  const source=record.discoverySource;
  if(savedDiscoverySource?.id!==workspaceId||chosen()!==candidate||String(record.revision)!==revision||
    source?.id!==workspaceId||source.candidateId!==candidateId){
   alert('Hồ sơ hoặc biến thể đã đổi. Mở báo giá từ phiên bản đang lưu của Hồ sơ cơ hội.');return;
  }
  const quote=Opportunity.discoveryQuoteDraft(record,new Date().toISOString().slice(0,10));
  if(!quote){alert('Báo giá một đơn chưa đủ dữ liệu hoặc cần kiểm tra lại ngày xác nhận.');return;}
  quoteDrafts.set(quoteDraftKey(candidate),{source:quote.source,date:quote.date,landed:quote.landed,
   price:quote.price,fees:quote.fees,reserve:quote.reserve,quoteZip:quote.zip,
   origin:'Báo giá một đơn cho mã '+quote.supplierSku+' · ZIP '+quote.zip+' · bản hồ sơ '+revision+
    '. Điền hạn hiệu lực, khoản đệm và xác nhận trước khi ghi.'});
  const kind=$('manual-kind');
  syncQuoteDraft(null);
  kind.value='quote';kind.dispatchEvent(new Event('change'));
  $('manual-panel').querySelector('details').open=true;
  kind.focus();
 }catch{
  alert('Chưa đọc được báo giá từ Hồ sơ cơ hội.');
 }finally{busy(false);}
}
async function openHistoricalDiscovery(id,candidateId,asOf){
 const panel=$('disc-historical'),status=$('disc-historical-status'),title=$('disc-historical-title');
 const recovery=$('disc-historical-recovery'),backup=$('disc-historical-backup');
 $('content').classList.add('disc-historical-view');panel.hidden=false;
 title.focus();
 if(!/^[a-f0-9]{64}$/.test(id)||!/^[a-z0-9][a-z0-9-]{0,239}$/.test(candidateId??'')||
    asOf?.length!==10||!captureDate(asOf)||asOf>new Date().toISOString().slice(0,10)){
  status.textContent='Liên kết đối chiếu Discovery chưa đúng định dạng.';return;
 }
 status.textContent='Đang đọc bản lưu Discovery…';
 try{
  const archived=await readDiscoveryLibraryWorkspace(id,{asOf});
  recovery.hidden=true;
  const candidate=archived.output.candidates.find(row=>row.id===candidateId);
  const current=$('disc-historical-current');
  current.href='./discovery.html#'+new URLSearchParams({workspace:id,candidate:candidateId});
  current.hidden=false;
  status.textContent='Ngách “'+archived.topic+'” · Đối chiếu ngày '+asOf+' · Lưu lúc '+workspaceSaveLabel(archived.savedAt);
  $('disc-historical-content').innerHTML=candidate?`<h3>${esc(candidate.name)}</h3><p>${esc(candidate.stageLabel)} · ${candidate.score}/100</p>
   <h4>Dữ kiện từ khóa tại ngày đối chiếu</h4><ul class="disc-records">${discoveryKeywordItems(candidate)}</ul>
   <details><summary>Căn cứ chấm điểm</summary><ul>${candidate.breakdown.map(part=>`<li><strong>${esc(part.label)} · ${part.points}/${part.max}</strong><p>${esc(part.why)}</p></li>`).join('')}</ul></details>`:
   '<p>Không tìm thấy ứng viên này khi sàng lọc bản lưu ở ngày ghi trong liên kết.</p>';
  if(candidate){
   const manual=archived.manual.filter(row=>row.candidateId===candidate.id);
   $('disc-historical-manual').hidden=!manual.length;
   $('disc-historical-manual-records').replaceChildren(...manualEvidenceItems(manual,asOf));
   const draft=$('disc-historical-draft');
   draft.hidden=!candidate.keywordRows.length;
   draft.onclick=()=>{
    const message=$('disc-historical-draft-status');
    try{
     openCandidateOpportunity(candidate,archived,archived.id);
     message.textContent='Đã mở hồ sơ nháp với dữ kiện ngày '+asOf+'.';
    }catch(error){message.textContent=error.message==='invalid_discovery_evidence'?'Chưa chuyển được dữ kiện từ khóa của ứng viên.':error.message;}
   };
  }
 }catch(error){
  status.textContent=error.message==='not_found'?'Phiên này đã rời thư viện hoặc thuộc workspace khác.':'Chưa mở được bản lưu tại ngày đối chiếu.';
  recovery.hidden=error.message!=='not_found';
  backup.onchange=async()=>{
   const file=backup.files[0];backup.value='';if(!file||backup.disabled)return;
   if(file.size===0||file.size>Session.LIBRARY_BUNDLE_LIMIT){status.textContent='Chọn tệp sao lưu Discovery có dung lượng tối đa 8 MiB.';return;}
   backup.disabled=true;status.textContent='Đang kiểm tra bản sao…';
   try{
    const bundle=Session.readLibraryBundle(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));
    const ids=await Promise.all(bundle.workspaces.map(({workspace})=>Session.discoveryWorkspaceId(JSON.stringify(workspace))));
    const entry=bundle.workspaces[ids.indexOf(id)];
    if(!entry){status.textContent='Tệp này không có đúng phiên Discovery trong liên kết.';return;}
    await discoveryLibraryRequest(discoveryLibraryPath+'/transfer','POST',JSON.stringify({...bundle,workspaces:[entry]}));
    await openHistoricalDiscovery(id,candidateId,asOf);
   }catch(failure){status.textContent=failure.message==='discovery_workspace_limit'?'Thư viện đã đầy. Cần còn chỗ cho phiên này.':
    failure.message==='invalid_discovery_library'||failure instanceof SyntaxError?'Tệp sao lưu Discovery không đúng định dạng.':
     'Chưa khôi phục được phiên Discovery. Anh có thể thử lại.';}
   finally{backup.disabled=false;}
  };
 }
}
async function manageDiscoveryLibrary(action,bundle){
 if(discoveryLibraryBusy||state.busy)return;
 const output=state.output,selected=discoveryLibraryMenu.value;
 const path=discoveryLibraryPath+'/'+encodeURIComponent(selected);
 const target=discoveryLibraryRows?.find(row=>row.id===selected);
 if(['open','delete','export-one','usage'].includes(action)&&!target)return;
 const status=$('disc-workspace-status'),notice=action==='save'?$('disc-workspace-save-status'):status;
 const waiting={save:'Đang lưu phiên…',open:'Đang mở phiên…',delete:'Đang kiểm tra liên kết…',import:'Đang nhập thư viện…',compare:'Đang đọc hai phiên để đối chiếu…'};
 notice.textContent=waiting[action]??'Đang đọc thư viện…';
 discoveryLibraryBusy=true;discoveryLibraryControls();
 let success='',selection=selected;
 try{
  if(action==='compare'){
   const other=$('disc-workspace-compare-choice').value;
   if(!target||!other||selected===other)return;
   $('disc-workspace-diff').hidden=true;comparedWorkspaceIds=null;
   const pair=await Promise.all([readDiscoveryLibraryWorkspace(selected,{atSaveDate:true}),readDiscoveryLibraryWorkspace(other,{atSaveDate:true})]);
   pair.sort((a,b)=>a.savedAt.localeCompare(b.savedAt));
   renderDiscoveryLibraryDiff(...pair);
   comparedWorkspaceIds=[selected,other];notice.textContent='';return;
  }
  if(action==='open'){
   const opened=await readDiscoveryLibraryWorkspace(selected);
   if(state.busy||state.output!==output){notice.textContent='Phiên đang xem vừa thay đổi. Anh có thể mở lại bản lưu.';return;}
   if(state.reports.length&&!confirm('Chuyển sang phiên đã lưu của “'+opened.topic+'”? '+tabSwitchNotice())){notice.textContent='';return;}
   applyWorkspace(opened,'library');saveDiscoveryTab();
   $('discovery-results-title').focus();notice.textContent='Đã mở phiên từ thư viện.';
   return;
  }
  if(action==='save'){
   const reports=state.reports;
   const {data,status:code}=await discoveryLibraryRequest(discoveryLibraryPath,'POST',discoveryTabSnapshot(state));
   if(state.reports===reports)savedDiscoverySource={id:data.id,reports};
   selection=data.id;
   success=code===201?'Đã lưu phiên vào thư viện.':'Phiên này đã có trong thư viện.';
  }
  if(action==='export'){
   const {data}=await discoveryLibraryRequest(discoveryLibraryPath+'/transfer');
   const normalized=Session.readLibraryBundle(data);
   downloadDiscoveryJson('onelab-discovery-library-'+new Date().toISOString().slice(0,10)+'.json',normalized);
   notice.textContent='Đã tải '+normalized.workspaces.length+' phiên Discovery.';
   return;
  }
  if(action==='export-one'){
   const {data:{savedAt,workspace}}=await discoveryLibraryRequest(path);
   const bundle=Session.readLibraryBundle({schema:Session.librarySchema,workspaces:[{savedAt,workspace}]});
   const slug=keyText(workspace.topic).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50);
   downloadDiscoveryJson('onelab-discovery-'+slug+'-'+savedAt.slice(0,10)+'.json',bundle);
   notice.textContent='Đã tải bản sao phiên “'+workspace.topic+'”. Có thể nhập lại qua Nhập thư viện JSON.';
   return;
  }
  if(action==='usage'){
   const panel=$('disc-workspace-usage-results');panel.hidden=true;
   const {data}=await discoveryLibraryRequest(path+'?usage=details');
   const {references,currentCases,historicalRevisions}=data,total=currentCases+historicalRevisions;
   const summary=total?currentCases+' bản hiện tại · '+historicalRevisions+' bản lịch sử.':'Chưa có hồ sơ cơ hội dùng phiên này làm nguồn.';
   panel.innerHTML=`<p>${esc(summary)}</p>${references.length?'<ul class="disc-records">'+references.map(ref=>{
    const fragment=new URLSearchParams({case:ref.id,discoveryRevision:ref.revision,discoverySource:selected,
     ...(ref.historical?{}:{discovery:'current'})});
    return `<li><a href="./opportunity.html#${esc(fragment)}" target="_blank" rel="noopener noreferrer">${esc(ref.title)}</a>
    <small> · Bản ${esc(ref.revision)}${ref.historical?' trong lịch sử':' hiện tại'}${ref.archivedAt?' · Hồ sơ đã lưu trữ':''}</small></li>`;
   }).join('')+'</ul>':''}${references.length<total?`<p>Hiện ${references.length}/${total} liên kết gần nhất.</p>`:''}`;
   discoveryUsageId=selected;panel.hidden=false;panel.focus({preventScroll:true});notice.textContent='';return;
  }
  if(action==='import'){
   const {data}=await discoveryLibraryRequest(discoveryLibraryPath+'/transfer','POST',JSON.stringify(bundle));
   success='Đã nhập '+data.added+' phiên. Có '+data.duplicates+' bản trùng.';
  }
  if(action==='delete'){
   let effect='';
   try{
    const {data}=await discoveryLibraryRequest(path+'?usage=1');
    if(data.currentCases||data.historicalRevisions)
     effect='\n\nLiên kết nguồn sẽ không mở được từ '+data.currentCases+' bản hồ sơ hiện tại và '+data.historicalRevisions+
      ' bản lịch sử. Các hồ sơ vẫn giữ dữ kiện đã lưu.';
   }catch(error){
    if(error.message==='not_found')throw error;
    effect='\n\nChưa kiểm tra được những hồ sơ có liên kết tới phiên này.';
   }
   if(!confirm('Xóa bản lưu của “'+target.topic+'” khỏi thư viện Discovery?'+effect)){notice.textContent='';return;}
   notice.textContent='Đang xóa bản lưu…';
   await discoveryLibraryRequest(path,'DELETE');
   success='Đã xóa bản lưu khỏi thư viện.';
  }
  const {data}=await discoveryLibraryRequest(discoveryLibraryPath);
  discoveryLibraryRows=data.workspaces;
  notice.textContent=success||(!discoveryLibraryRows.length?'Thư viện chưa có phiên nghiên cứu.':'');
 }catch(e){
  const reason={discovery_workspace_limit:action==='import'?'Thư viện thiếu chỗ cho cả tệp. Chưa nhập phiên nào.':
    'Thư viện đã đủ 20 phiên. Xóa một bản lưu để lưu thêm.',
   sign_in_required:'Mở workspace đã đăng nhập để dùng thư viện.',
   workspace_instance_changed:'OneLab đã mở phiên mới. Tải lại trang trước khi thay đổi thư viện.',
   not_found:'Bản lưu đã rời thư viện. Bấm Làm mới thư viện để cập nhật danh sách.',
   sensitive_data:'Bỏ thông tin liên hệ và dữ liệu đăng nhập trước khi lưu.',
   request_too_large:'Phiên này vượt dung lượng lưu trong thư viện.',
   invalid_discovery_workspace:'Phiên có dữ liệu ngoài phạm vi lưu trữ.',
   invalid_discovery_library:'Tệp thư viện có phiên sai định dạng hoặc ngoài phạm vi lưu trữ.',
   different_discovery_topic:'Chọn hai phiên cùng ngách và cùng loại.'}[e.message];
  notice.textContent=success?success+' Danh sách thư viện cần được làm mới.':reason??'Chưa thực hiện được. Anh có thể thử lại.';
 }finally{discoveryLibraryBusy=false;discoveryLibraryControls(selection);}
}
async function previewDiscoveryLibraryImport(input){
 const file=input.files[0];input.value='';
 if(!file||discoveryLibraryBusy||state.busy)return;
 const status=$('disc-workspace-status');
 if(file.size===0||file.size>Session.LIBRARY_BUNDLE_LIMIT){
  status.textContent='Chọn tệp thư viện Discovery JSON có dung lượng từ 1 byte đến 8 MiB.';
  return;
 }
 discoveryLibraryBusy=true;discoveryLibraryControls();status.textContent='Đang đọc tệp thư viện…';
 let bundle;
 try{bundle=Session.readLibraryBundle(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));}
 catch{status.textContent='Tệp thư viện Discovery không đúng định dạng.';}
 finally{discoveryLibraryBusy=false;discoveryLibraryControls();}
 if(!bundle)return;
 const count=bundle.workspaces.length;
 if(!count){status.textContent='Tệp thư viện chưa có phiên nghiên cứu.';return;}
 if(confirm('Nhập '+count+' phiên trong tệp vào thư viện Discovery? OneLab sẽ bỏ qua các bản trùng.')){
  if(!state.busy)await manageDiscoveryLibrary('import',bundle);
  else status.textContent='Discovery đang xử lý một lượt khác. Chọn lại tệp sau khi lượt này hoàn tất.';
 }else status.textContent='Đã hủy nhập thư viện.';
}
$('disc-workspace-library').addEventListener('toggle',e=>{
 if(e.currentTarget.open&&discoveryLibraryRows===null)void manageDiscoveryLibrary('refresh');
});
for(const action of ['save','open','delete','refresh','export','export-one','compare','usage'])
 $('disc-workspace-'+action).addEventListener('click',()=>void manageDiscoveryLibrary(action));
$('disc-workspace-compare-choice').addEventListener('change',()=>discoveryLibraryControls());
$('disc-workspace-import').addEventListener('click',()=>$('disc-workspace-file').click());
$('disc-workspace-file').addEventListener('change',e=>void previewDiscoveryLibraryImport(e.currentTarget));
discoveryLibraryMenu.addEventListener('change',()=>discoveryLibraryControls());
$('disc-workspace-query').addEventListener('input',()=>discoveryLibraryControls());
$('disc-workspace-evidence-only').addEventListener('change',()=>discoveryLibraryControls());
$('disc-workspace-clear-query').addEventListener('click',()=>{
 const search=$('disc-workspace-query');search.value='';$('disc-workspace-evidence-only').checked=false;
 discoveryLibraryControls();search.focus();
});
function restoreDiscoveryTab({expectedTopic='',key=''}={}){
 if(!tabEntries.length||state.busy)return;
 const topic=keyText(expectedTopic);
 const matching=topic?tabEntries.filter(entry=>keyText(entry.snapshot.topic)===topic):tabEntries;
 const entry=key?matching.find(item=>tabTopicKey(item.snapshot)===key):
  topic?matching.find(item=>item.snapshot.mode==='live')??matching[0]:matching[0];
 if(!entry){
  if(topic)tabStatus('Tab này có bản lưu của một ngách khác.');
  return;
 }
 try{
  const opened=readWorkspace(JSON.stringify(entry.snapshot),root.DiscoveryEngine.discover,new Date().toISOString().slice(0,10));
  if(state.reports.length&&!confirm('Chuyển phiên Discovery đang xem sang bản lưu của “'+opened.topic+'”? '+tabSwitchNotice()))return;
  applyWorkspace(opened,'tab');
  if(tabKeep.checked){
   try{plannerUndo=readPlannerUndo(sessionStorage.getItem(plannerUndoKey),state);}
   catch{plannerUndo=null;}
   if(plannerUndo)render();
  }
  tabControls(tabTopicKey(entry.snapshot));
  const original={...entry.snapshot,chosen:entry.snapshot.selected};
  if(!tabKeep.checked||saveDiscoveryTab(original,entry.savedAt??new Date().toISOString()))tabStatus('Đã mở lại phiên từ bản lưu trong tab.');
 }catch{tabStatus('Chưa mở được bản lưu trong tab. Có thể chọn hồ sơ JSON.');}
}
async function restore(file){
 if(!file||state.busy)return;
 busy(true);
 try{
  if(file.size>MAX_WORKSPACE_BYTES)throw Error('Tệp hồ sơ vượt 2 MB.');
  const asOf=new Date().toISOString().slice(0,10);
  const opened=readWorkspace(await file.text(),root.DiscoveryEngine.discover,asOf);
  if(state.reports.length&&!confirm('Mở hồ sơ JSON này trong Discovery? '+tabSwitchNotice()))return;
  applyWorkspace(opened,'file');
  saveDiscoveryTab();
  alert('Đã mở hồ sơ. Ưu tiên và bằng chứng được tính lại theo ngày '+asOf+' (UTC).');
  $('discovery-results-title').focus();
 }catch(e){alert(e.message);}
 finally{busy(false);}
}
function openSocialForm(row=null,source=''){
 const form=$('manual-form'),kind=$('manual-kind');
 socialEdit=row;
 form.reset();
 kind.value='social';kind.dispatchEvent(new Event('change'));
 form.elements.date.value=row?.date??new Date().toISOString().slice(0,10);
 form.elements.source.value=row?.source??source;
 form.elements.buyerSignal.value=row?.buyerSignal??'';
 form.elements.demoIdea.value=row?.demoIdea??'';
 form.elements.relatedSources.value=row?.relatedSources?.join('\n')??'';
 form.elements.publishedOn.value=row?.publishedOn??'';
 form.elements.searchQuery.value=row?.searchQuery??'';
 form.elements.geography.value=row?.geography??'unknown';
 form.elements.geographyBasis.value=row?.geographyBasis??'';
 form.elements.availability.value=row?.availability??'available';
 form.elements.signalType.value=row?.signalType??'unclassified';
 form.elements.independent.checked=row?.independent===true;
 form.elements.verified.checked=!!row;
 if(row)form.elements.targetCandidate.value=row.candidateId;
 renderSocialVariantOverlap();
 $('manual-panel').querySelector('details').open=true;
 form.elements.source.focus();
}
function syncSocialTarget(){
 const {targetCandidate:select,newVariant}=$('manual-form').elements;
 const social=$('manual-kind').value==='social';
 const editing=social&&socialEdit?.candidateId===state.chosen;
 const allowVariant=social&&!editing&&(socialLeadReport()?.variants?.length??0)<SOCIAL_VARIANT_LIMIT;
 $('manual-new-variant-label').hidden=!allowVariant;
 newVariant.disabled=!allowVariant||state.busy;
 $('manual-candidate-label').hidden=!editing;
 select.disabled=!editing||state.busy;
 if(editing){
  const target=select.value||state.chosen;
  select.replaceChildren(...state.output.candidates.map(candidate=>new Option(candidate.name,candidate.id)));
  select.value=state.output.candidates.some(candidate=>candidate.id===target)?target:state.chosen;
 }
 renderSocialVariantOverlap();
}
const quoteDraftKey=candidate=>candidate?JSON.stringify([candidate.id,candidate.name]):null;
function syncQuoteDraft(candidate){
 const form=$('manual-form');
 const key=form.elements.kind.value==='quote'?quoteDraftKey(candidate):null;
 if(key===activeQuoteDraft)return;
 activeQuoteDraft=key;
 const draft=quoteDrafts.get(key);
 for(const name of quoteDraftFields)form.elements[name].value=draft?.[name]??'';
 form.elements.samplePassed.checked=draft?.samplePassed??false;
 form.elements.verified.checked=false;
 $('disc-quote-origin').textContent=draft?.origin??'';
 if(key)renderQuotePreview(form,candidate);
}
function updateQuoteDraft(form,candidate){
 if(!activeQuoteDraft||activeQuoteDraft!==quoteDraftKey(candidate))return;
 quoteDrafts.set(activeQuoteDraft,{
  ...quoteDrafts.get(activeQuoteDraft),
  ...Object.fromEntries(quoteDraftFields.map(name=>[name,form.elements[name].value])),
  samplePassed:form.elements.samplePassed.checked
 });
 renderQuotePreview(form,candidate);
}
function renderQuotePreview(form,candidate){
 const values=Object.fromEntries(['price','fees','reserve','buffer','landed'].map(key=>[key,form.elements[key].valueAsNumber]));
 const estimate=root.DiscoveryEngine.quoteEconomics(values);
 const status=$('disc-quote-preview');
 const prefix='Báo giá cho '+candidate.name+'. ';
 if(estimate?.maxLanded==null){
  status.textContent=prefix+'Nhập giá thu, phí, dự phòng hoàn và khoản đệm để xem giá vốn giao tối đa.';
  return;
 }
 const cap=estimate.maxLanded>0?'Giá vốn giao tối đa '+cur.format(estimate.maxLanded)+' để còn dư sau các khoản đã nhập.':
  'Giá thu hiện tại không còn chỗ cho giá vốn giao sau các khoản đã nhập.';
 status.textContent=prefix+cap+(estimate.margin===null?'':' Phần dư ở giá vốn đang nhập '+cur.format(estimate.margin)+'/đơn.');
}
function socialKey(value){
 return socialLink(value)?.key??Opportunity.reference(value);
}
function socialKeys(sources){
 return new Set(sources.map(url=>socialKey(url.trim())).filter(Boolean));
}
function socialOverlapCandidates(keys,target,editing){
 if(!keys.size)return [];
 const previous=editing&&editing.candidateId===target?socialKeys([editing.source,...editing.relatedSources??[]]):new Set();
 const ids=new Set();
 for(const row of state.manual){
  if(row.kind!=='social'||row===editing||row.candidateId===target)continue;
  const existing=socialKeys([row.source,...row.relatedSources??[]]);
  if([...existing].some(key=>keys.has(key)&&!previous.has(key)))ids.add(row.candidateId);
 }
 return state.output?.candidates.filter(candidate=>ids.has(candidate.id))??[];
}
function renderSocialVariantOverlap(){
 const form=$('manual-form').elements,confirmation=form.confirmVariantOverlap;
 const source=form.source.value.trim();
 const websiteDemo=form.kind.value==='social'&&form.signalType.value==='demo'&&!socialLink(source)&&
  !socialShareLink(source)&&!!Opportunity.reference(source);
 form.independent.disabled=websiteDemo;
 if(websiteDemo)form.independent.checked=false;
 $('disc-website-demo-note').hidden=!websiteDemo;
 const newVariant=form.newVariant.disabled?'':form.newVariant.value.trim();
 const target=newVariant?null:form.targetCandidate.disabled?state.chosen:form.targetCandidate.value;
 const keys=socialKeys([source,...form.relatedSources.value.split(/\r?\n/)]);
 const editing=socialEdit?.candidateId===state.chosen?socialEdit:null;
 const matches=form.kind.value==='social'?socialOverlapCandidates(keys,target,editing):[];
 const scope=JSON.stringify([target,newVariant,[...keys].sort(),matches.map(candidate=>candidate.id)]);
 if(confirmation.dataset.scope!==scope)confirmation.checked=false;
 confirmation.dataset.scope=scope;
 confirmation.disabled=!matches.length;
 confirmation.required=!!matches.length;
 $('disc-social-variant-overlap').hidden=!matches.length;
 $('disc-social-variant-overlap-status').textContent=matches.length?'Link này đã được ghi ở ứng viên '+
  matches.map(({name})=>'“'+name+'”').join(', ')+'. Xác nhận lại phần bài dùng cho biến thể này.':'';
}
function startSocialLead(seed,source=''){
 if(state.busy)return;
 const topic=validSeed(seed);
 if(!topic){alert('Nhập tên dạng sản phẩm bằng tiếng Anh vào ô từ khóa gốc.');$('seed').focus();return;}
 if(state.mode!=='live'||keyText(topic)!==keyText(state.topic)){
  if(state.reports.length&&!confirm('Mở phiên cho ngách “'+topic+'”? '+tabSwitchNotice()))return;
  resetPlan();resetRun(topic,'live');
 }
 setSocialVariants(socialLeadReport()?.variants??[],true);
 $('seed').value=state.topic;
 const entity=root.DiscoveryEngine.entity(state.topic,state.topic,state.candidateRules);
 state.chosen=entity.kind==='product'?entity.id:'social-'+root.DiscoveryEngine.normalize(state.topic).replace(/ /g,'-');
 opportunityMatches=null;
 calc();openSocialForm(null,source);
}
function manual(ev){
 ev.preventDefault();const c=chosen();if(!c||state.busy)return;
 const f=new FormData(ev.currentTarget),str=k=>String(f.get(k)??'').trim(),
  n=k=>str(k)===''?NaN:Number(str(k)),checked=k=>f.has(k);
 if(!checked('verified')){alert('Chỉ ghi số liệu đã tự đối chiếu.');return;}
 const kind=str('kind'),date=str('date');
 if(kind==='quote'&&activeQuoteDraft!==quoteDraftKey(c)){
  syncQuoteDraft(c);
  alert('Ứng viên đã đổi. Kiểm tra và xác nhận báo giá của biến thể đang mở.');return;
 }
 if(kind==='social'&&socialShareLink(str('source'))){
  alert('Mở link chia sẻ rồi dán đường dẫn đầy đủ của bài từ thanh địa chỉ.');return;
 }
 const editing=kind==='social'&&socialEdit?.candidateId===c.id?state.manual.indexOf(socialEdit):-1;
 const newVariantName=kind==='social'&&editing<0?str('newVariant'):'';
 const name=newVariantName?variantName(newVariantName):'';
 if(newVariantName&&(!name||(socialLeadReport()?.variants?.length??0)>=SOCIAL_VARIANT_LIMIT)){
  alert('Nhập tên biến thể bằng tiếng Anh chưa có trong phiên và kiểm tra giới hạn 20 biến thể.');return;
 }
 const variant=name?variantFor(name,c.id):null;
 const target=variant?.id??(editing>=0?str('targetCandidate')||c.id:c.id);
 const moving=editing>=0&&target!==c.id;
 if(moving&&!state.output.candidates.some(item=>item.id===target)){alert('Ứng viên nhận ghi nhận đã thay đổi.');return;}
 const primary=kind==='social'&&socialLink(str('source'));
 const publicDemo=kind==='social'&&str('signalType')==='demo'&&!primary&&Opportunity.reference(str('source'));
 const source=primary?primary.source:publicDemo||evidenceSource(str('source'),kind);
 if(!source){
  alert('Dùng nguồn công khai hoặc mã tham khảo nội bộ, không đưa tên/email khách hay khóa truy cập.');return;
 }
 const row={candidateId:target,kind,date,source,verified:true,market:'US'};
 if(kind==='social'){
  const aliases=str('relatedSources').split(/\r?\n/).filter(line=>line.trim()).map(line=>socialLink(line.trim()));
  if((!primary&&!publicDemo&&(editing<0||str('source')!==socialEdit.source))||aliases.length>9||aliases.some(link=>!link)||!primary&&aliases.length){
   alert('Dùng link bài social đầy đủ hoặc trang HTTPS công khai cho mục Demo đúng dạng hàng. Link đăng lại cần thuộc một mạng xã hội được hỗ trợ.');return;
  }
  const links=new Map([primary,...aliases].filter(Boolean).map(link=>[link.key,link.source]));
  const key=publicDemo||socialKey(source);
  if(!primary&&key)links.set(key,source);
  const conflict=state.manual.some((record,index)=>index!==editing&&record.kind==='social'&&record.candidateId===target&&
   [...socialKeys([record.source,...record.relatedSources??[]])].some(key=>links.has(key)));
  if(conflict){alert('Bài này đã có trong ứng viên. Mở ghi nhận cũ để thêm link đăng lại.');return;}
  if(socialOverlapCandidates(new Set(links.keys()),target,editing>=0?socialEdit:null).length&&!checked('confirmVariantOverlap')){
   renderSocialVariantOverlap();$('manual-form').elements.confirmVariantOverlap.focus();return;
  }
  try{
   Object.assign(row,Session.socialProvenance({date,publishedOn:str('publishedOn')||undefined,searchQuery:str('searchQuery')||undefined,
    geography:str('geography'),geographyBasis:str('geographyBasis')||undefined,availability:str('availability')}));
  }catch{
   alert('Kiểm tra ngày đăng không sau ngày đọc. Cụm tìm và căn cứ địa lý chỉ ghi nội dung công khai, không nhập dữ liệu cá nhân.');return;
  }
  Object.assign(row,{buyerSignal:str('buyerSignal'),demoIdea:str('demoIdea'),
   signalType:str('signalType'),independent:!publicDemo&&!moving&&checked('independent')});
  if(editing>=0&&!moving&&socialEdit.socialGroup)row.socialGroup=socialEdit.socialGroup;
  if(links.size>1)row.relatedSources=[...links.values()].slice(1);
  const issue=root.DiscoveryEngine.manualCheck({...row,availability:'available',geography:'unknown'},new Date().toISOString().slice(0,10));
  if(issue){alert(issue);return;}
 }
 if(kind==='sold')Object.assign(row,{units:n('units'),startDate:str('startDate')});
 if(kind==='quote')Object.assign(row,{landed:n('landed'),price:n('price'),fees:n('fees'),reserve:n('reserve'),buffer:n('buffer'),
  validUntil:str('validUntil'),samplePassed:checked('samplePassed'),...(str('quoteZip')?{quoteZip:str('quoteZip')}:{} )});
 if(kind==='organic')Object.assign(row,{orders:n('orders'),refunds:n('refunds'),days:n('days'),creatives:n('creatives'),delivered:n('delivered'),contribution:n('contribution'),unresolved:n('unresolved'),startDate:str('startDate'),paidOrganic:checked('paidOrganic')});
 if(!date||!['social','sold','quote','organic'].includes(kind)||Object.values(row).some(x=>typeof x==='number'&&!Number.isFinite(x))||
    (kind==='sold'&&(!row.startDate||!/^https:\/\//i.test(source)))||
    (kind==='organic'&&!row.startDate)||(kind==='quote'&&!row.validUntil)){
  alert('Điền đủ kỳ ngày, các con số và nguồn phù hợp trước khi lưu.');return;
 }
 if(['sold','quote','organic'].includes(kind)){
  const today=new Date().toISOString().slice(0,10);
  const issue=row.date>today?(kind==='quote'?'Ngày xác nhận báo giá chưa đến.':'Ngày cuối kỳ chưa đến.'):
   root.DiscoveryEngine.manualCheck(row,row.date);
  if(issue){alert(issue);return;}
 }
 if(editing<0&&state.manual.length>=100){alert('Giới hạn 100 bằng chứng mỗi phiên.');return;}
 if(editing>=0)state.manual[editing]=row;
 else state.manual.push(row);
 if(kind==='quote'){
  quoteDrafts.delete(activeQuoteDraft);
  syncQuoteDraft(null);
  syncQuoteDraft(c);
 }
 socialEdit=null;
 if(variant){
  appendSocialVariant(variant);
  if(primary)socialLinkPreviews.get(c.id)?.moved?.add(primary.key);
  ev.currentTarget.elements.newVariant.value='';
  opportunityMatches=null;
 }
 if(moving){state.chosen=target;opportunityMatches=null;}
 syncSocialTarget();
 calc();alert(variant?'Đã tạo biến thể và gắn ghi nhận social.':moving?'Đã chuyển ghi nhận. Đối chiếu lại nguồn độc lập trong ứng viên mới.':editing>=0?'Đã cập nhật ghi nhận social.':'Đã ghi bằng chứng tự khai. Thiếu tiêu chí thì trạng thái không được nâng.');
}
$('seed').addEventListener('input',resetPlan);
$('disc-social-links').addEventListener('input',event=>{
 const candidate=chosen();
 if(!candidate)return;
 socialLinkPreviews.set(candidate.id,{input:event.currentTarget.value,moved:socialLinkPreviews.get(candidate.id)?.moved});
 renderSocialLinkPreview(candidate,[]);
});
$('disc-social-link-form').addEventListener('submit',event=>{
 event.preventDefault();
 const candidate=chosen();
 if(!candidate||state.busy)return;
 const input=$('disc-social-links').value,links=new Map();
 let invalid=0,duplicates=0;
 for(const line of input.split(/\r?\n/)){
  if(!line.trim())continue;
  const direct=socialLink(line.trim()),shared=direct?null:socialShareLink(line.trim());
  const entry=direct??(shared&&{...shared,needsFullLink:true});
  if(!entry){invalid++;continue;}
  if(links.has(entry.key)){duplicates++;continue;}
  links.set(entry.key,entry);
 }
 const moved=socialLinkPreviews.get(candidate.id)?.moved??new Set();
 socialLinkPreviews.set(candidate.id,{input,entries:[...links.values()],duplicates,invalid,moved});
 renderSocialLinkPreview(candidate,state.manual.filter(row=>row.candidateId===candidate.id));
});
$('plan').addEventListener('click',prepare);
$('disc-social-lead').addEventListener('click',()=>startSocialLead($('seed').value));
$('disc-variant-form').addEventListener('submit',event=>{event.preventDefault();changeVariant('add');});
$('disc-variant-rename').addEventListener('click',()=>changeVariant('rename'));
$('disc-variant-remove').addEventListener('click',()=>changeVariant('remove'));
$('disc-variant-demand').addEventListener('click',()=>{
 const candidate=chosen(),seed=validSeed(candidate?.name);
 if(state.busy||!candidate?.variantOf||!seed)return;
 root.OneLabDemand.select({seed,name:candidate.name},{context:'Đối chiếu biến thể trong ngách “'+state.topic+'”.',variantId:candidate.id});
});
$('disc-social-demand').addEventListener('click',()=>{
 const candidate=chosen(),seed=socialTopicKeyword(candidate),reports=state.reports;
 if(state.busy||!seed)return;
 root.OneLabDemand.select({seed,name:candidate.name},{context:'Đối chiếu ứng viên “'+candidate.name+'” trong phiên Discovery này.',
  saveTopic(raw,readOn){
   if(state.busy||state.reports!==reports||!socialTopicKeyword(state.output?.candidates.find(row=>row.id===candidate.id))){
    throw Error('Phiên đã thay đổi. Mở lại đối chiếu Google từ ứng viên.');
   }
   const report=variantPlannerReport(raw,seed,readOn);
   const prior=state.reports.find(row=>row.provider===report.provider);
   if(prior&&JSON.stringify(prior)!==JSON.stringify(report)&&
      !confirm('Thay báo cáo Keyword Planner của phiên này bằng dòng đúng cụm “'+seed+'”?'))return false;
   return applyPlannerReport(report,seed,report.rows[0].keyword,1);
  }});
});
$('disc-variant-csv').addEventListener('click',()=>{
 const variant=selectedVariant();
 if(!variant||state.busy)return;
 root.OneLabPlannerInbox.setBatch([variant.name]);
 $('planner-batch').focus();
});
$('disc-variant-csv-batch').addEventListener('click',()=>{
 const variants=state.mode==='live'?socialLeadReport()?.variants??[]:[];
 if(state.busy||variants.length<2)return;
 root.OneLabPlannerInbox.setBatch(variants.map(variant=>variant.name));
 $('planner-batch').focus();
});
function prepareResearchSeed(e){
 const seed=validSeed(e.target.closest('[data-research-seed]')?.dataset.researchSeed);
 if(!seed||state.busy)return;
 $('seed').value=seed;
 prepare();
 focusPlan();
}
$('rejected-groups').addEventListener('click',prepareResearchSeed);
$('disc-planner-outcome-rows').addEventListener('click',e=>{
 if(e.target.closest('[data-candidate]'))selectCandidate(e);
 else prepareResearchSeed(e);
});
$('discovery-retry').addEventListener('click',prepareRetry);
$('approve').addEventListener('change',planButtons);
$('run').addEventListener('click',run);
$('example').addEventListener('click',example);
$('restore').addEventListener('click',()=>$('restore-file').click());
$('restore-file').addEventListener('change',e=>{
 const file=e.target.files[0];e.target.value='';void restore(file);
});
tabKeep.addEventListener('change',()=>{
 try{
  sessionStorage.setItem(tabPreference,tabKeep.checked?'on':'off');
  if(tabKeep.checked)saveDiscoveryTab();
  else{persistPlannerUndo();tabStatus('Đã tắt tự lưu cho tab này.');}
 }catch{tabStatus('Trình duyệt không cho lưu phiên trong tab.');}
});
$('disc-tab-open').addEventListener('click',()=>restoreDiscoveryTab({key:tabMenu.value}));
$('disc-tab-clear').addEventListener('click',()=>{
 if(state.busy||tabEntries.length>1&&!confirm('Bỏ cả '+tabEntries.length+' bản lưu Discovery trong tab này?'))return;
 try{
  sessionStorage.removeItem(tabKey);
  sessionStorage.removeItem(plannerUndoKey);
  sessionStorage.setItem(tabPreference,'off');
  tabEntries=[];tabUnreadable=false;tabKeep.checked=false;tabControls();
  tabStatus('Đã bỏ bản lưu và tắt tự lưu trong tab này.');
 }catch{tabStatus('Chưa bỏ được bản lưu trong tab.');}
});
$('lookup').addEventListener('click',lookup);
$('discovery-find-opportunity').addEventListener('click',()=>void findOpportunities());
$('discovery-match-more').addEventListener('click',()=>void findOpportunities(true));
$('discovery-match-results').addEventListener('click',e=>{
 const id=e.target.closest('[data-discovery-update]')?.dataset.discoveryUpdate,c=chosen();
 if(!id||!c||state.busy)return;
 try{
  const {evidence}=opportunityPayload(c,state.topic,state.output.asOf);
  const sourceId=savedDiscoveryId();
  Opportunity.openDiscoveryUpdate(id,evidence,sourceId?{id:sourceId,candidateId:c.id}:undefined);
 }catch(error){$('discovery-match-status').textContent=error.message;}
});
$('discovery-draft').addEventListener('click',transferOpportunity);
$('disc-supplier-request').addEventListener('click',()=>{
 const candidate=chosen();
 if(!candidate||state.mode!=='live'||state.busy)return;
 root.SupplierRequest.open({product:state.topic,specification:candidate.name});
});
$('marketing').addEventListener('click',()=>transfer());
$('save').addEventListener('click',download);
$('manual-form').addEventListener('submit',manual);
$('manual-form').addEventListener('input',event=>{
 if(['source','relatedSources','targetCandidate','newVariant','signalType'].includes(event.target.name))renderSocialVariantOverlap();
 if(quoteDraftFields.includes(event.target.name)||event.target.name==='samplePassed')updateQuoteDraft(event.currentTarget,chosen());
});
$('disc-social-group-form').addEventListener('submit',groupSocialRecords);
$('disc-social-group-cancel').addEventListener('click',()=>{groupingRecord=null;renderSocialGroupForm();});
$('manual-kind').addEventListener('change',e=>{
 for(const section of document.querySelectorAll('[data-proof]'))section.hidden=!section.dataset.proof.split(' ').includes(e.target.value);
 syncSocialTarget();
 syncQuoteDraft(chosen());
});
$('disc-record-social').addEventListener('click',()=>openSocialForm());
$('manual-network-filter').addEventListener('change',()=>{
 const candidate=chosen();
 if(candidate)renderManual(candidate);
});
$('disc-youtube-search').addEventListener('click',()=>void searchYoutube());
$('disc-youtube-record').addEventListener('click',()=>{
 const candidate=chosen(),reference=youtubeReferences.get(candidate?.id);
 if(!reference?.rows?.length||reference.keyword!==socialSearchKeyword(candidate))return;
 openSocialForm();
 $('manual-form').elements.searchQuery.value=reference.keyword;
});
document.addEventListener('onelab-fastmoss-state',()=>renderFastMoss());
$('disc-fastmoss-search').addEventListener('click',()=>{
 const candidate=chosen();
 if(!candidate||state.mode==='sample'||state.busy)return;
 const {id,name}=candidate,reports=state.reports;
 root.OneLabFastMoss?.prepareVideoSearch(socialSearchKeyword(candidate),keyword=>{
  if(state.busy||state.reports!==reports||!state.output?.candidates.some(row=>row.id===id&&row.name===name))return false;
  chooseCandidate(id);
  openSocialForm();
  $('manual-form').elements.searchQuery.value=keyword;
  return true;
 });
});
function selectCandidate(e){
 const id=e.target.closest('[data-candidate]')?.dataset.candidate;
 if(!id||state.busy)return;
 chooseCandidate(id);
}
function chooseCandidate(id){
 if(state.chosen!==id){opportunityMatches=null;socialEdit=null;groupingRecord=null;}
 state.chosen=id;$('discovery-draft-status').textContent='';render();saveDiscoveryTab();
 const title=$('discovery-evidence-title');
 title.focus({preventScroll:true});title.scrollIntoView({block:'nearest'});
}
$('discovery-comparison-table').addEventListener('click',selectCandidate);
$('disc-sample-shortlist-rows').addEventListener('click',selectCandidate);
function refreshCandidateFilter(){
 if(!state.output||state.busy)return;
 candidatePage=0;renderCandidateList();
}
function changeCandidatePage(change){
 if(!state.output||state.busy)return;
 candidatePage=Math.max(0,candidatePage+change);
 renderCandidateList();
 const count=$('disc-candidate-count');
 count.focus({preventScroll:true});count.scrollIntoView({block:'start'});
}
$('disc-candidate-query').addEventListener('input',refreshCandidateFilter);
$('disc-candidate-stage').addEventListener('change',refreshCandidateFilter);
$('disc-candidate-social').addEventListener('change',refreshCandidateFilter);
$('disc-candidate-previous').addEventListener('click',()=>changeCandidatePage(-1));
$('disc-candidate-next').addEventListener('click',()=>changeCandidatePage(1));
$('candidates').addEventListener('click',e=>{
 if(e.target.closest('[data-show-comparison]')){
  e.preventDefault();$('discovery-comparison').open=true;
  const title=$('discovery-comparison-title');
  title.focus({preventScroll:true});title.scrollIntoView({block:'start'});
 }else selectCandidate(e);
});
function updateComparedCandidates(){
 syncCandidateComparison();renderComparison();saveDiscoveryTab();
}
$('candidates').addEventListener('change',e=>{
 const input=e.target.closest('[data-compare]');
 if(!input||state.busy)return;
 const id=input.dataset.compare;
 if(input.checked&&state.compared.length<COMPARISON_LIMIT)state.compared.push(id);
 else if(!input.checked)state.compared=state.compared.filter(value=>value!==id);
 updateComparedCandidates();
});
$('discovery-comparison-picks').addEventListener('click',e=>{
 const button=e.target.closest('[data-drop-compare]');
 if(!button||state.busy)return;
 const index=state.compared.indexOf(button.dataset.dropCompare);
 state.compared=state.compared.filter(id=>id!==button.dataset.dropCompare);
 updateComparedCandidates();
 const buttons=$('discovery-comparison-picks').querySelectorAll('button');
 const fallback=$('discovery-comparison').hidden?$('disc-candidate-query'):$('discovery-comparison-title');
 (buttons[index]??buttons[buttons.length-1]??fallback).focus();
});
const fragment=new URLSearchParams(location.hash.slice(1)),seed=validSeed(fragment.get('seed'));
const historicalLink=fragment.has('workspace')&&fragment.has('asOf');
const incomingSocial=fragment.get('social');
if(seed)$('seed').value=seed;
if(historicalLink){
 void openHistoricalDiscovery(fragment.get('workspace'),fragment.get('candidate'),fragment.get('asOf'));
}else if(fragment.has('workspace')){
 if(incomingSocial===null)history.replaceState(null,'',location.pathname+location.search);
 void openDiscoveryLibraryLink(fragment.get('workspace'),fragment.get('candidate'),fragment.get('quoteCase'),fragment.get('quoteRevision'));
}else if(fragment.has('plannerSaved')){
 void openSavedPlannerLink(fragment.get('plannerSaved'),fragment.get('keyword'));
}else if(location.hash==='#planner-report'){
 history.replaceState(null,'',location.pathname+location.search);
 try{
  const payload=sessionStorage.getItem(Opportunity.plannerDiscoveryHandoffKey);
  sessionStorage.removeItem(Opportunity.plannerDiscoveryHandoffKey);
  if(!payload||payload.length>32768)throw Error('invalid_planner_evidence');
  const {focusKeyword,selectedKeywords,...capture}=JSON.parse(payload);
  const {report,readOn}=Opportunity.readPlannerDiscoveryHandoff(capture,new Date().toISOString().slice(0,10));
  root.OneLabDiscovery.usePlannerReport(report,readOn,focusKeyword,selectedKeywords);
 }catch{alert('Chưa mở được báo cáo Planner. Quay lại tab trước để chuyển báo cáo đang xem.');}
}else if(tabKeep.checked)restoreDiscoveryTab({expectedTopic:seed});
let socialCaptureListeners;
function receiveSocial(incoming,{focus=false}={}){
 socialCaptureListeners?.abort();
 socialCaptureListeners=new AbortController();
 const {signal}=socialCaptureListeners;
 const panel=$('disc-shared-social');
 const sharedSocial=incoming?.length<=1024&&socialLink(incoming);
 sharedSocialKey=sharedSocial?sharedSocial.key:null;
 panel.hidden=incoming===null;
 if(incoming===null)return;
 const target=$('disc-shared-social-link');
 $('disc-shared-social-actions').hidden=!sharedSocial;
 $('disc-shared-social-status').textContent=sharedSocial?'Kiểm tra đúng biến thể và điền ghi chú trước khi lưu.':
  'Chưa nhận diện được bài social. Mở đường dẫn đầy đủ của bài gốc rồi gửi lại.';
 const current=new URLSearchParams();
 if(sharedSocial){
  const openSharedRecord=()=>{
   const candidate=chosen();
   if(!candidate||state.mode!=='live')return;
   const existing=sharedSocialRecords().find(row=>row.candidateId===candidate.id);
   openSocialForm(existing??null,sharedSocial.source);
   $('disc-shared-social-status').textContent=existing?
    'Bài này đã có trong “'+candidate.name+'”. Đã mở ghi nhận cũ để anh xem lại.':
    'Đã mở biểu mẫu cho “'+candidate.name+'”.';
  };
  current.set('social',sharedSocial.source);
  target.href=sharedSocial.source;
  target.textContent='Mở bài gốc · '+sharedSocial.network;
  $('disc-shared-social-attach').addEventListener('click',()=>{
   if(!state.busy)openSharedRecord();
  },{signal});
  $('disc-shared-social-other-records').addEventListener('click',event=>{
   const id=event.target.closest('[data-shared-candidate]')?.dataset.sharedCandidate;
   if(state.busy||!id||!sharedSocialRecords().some(row=>row.candidateId===id))return;
   chooseCandidate(id);openSharedRecord();
  },{signal});
  $('disc-shared-social-workspace').addEventListener('change',renderSharedLibrary,{signal});
  $('disc-shared-social-open').addEventListener('click',async()=>{
   const id=$('disc-shared-social-workspace').value,status=$('disc-shared-social-status');
   if(state.busy||!discoveryLibraryRows?.some(row=>row.mode==='live'&&row.id===id))return;
   if(savedDiscoveryId()===id&&chosen()){openSharedRecord();return;}
   if(state.reports.length&&!confirm('Chuyển sang phiên Discovery đã lưu? '+tabSwitchNotice()))return;
   busy(true);
   try{
    const opened=await readDiscoveryLibraryWorkspace(id);
    if(signal.aborted)return;
    if(opened.mode!=='live')throw Error('unsupported_workspace');
    applyWorkspace(opened,'library');saveDiscoveryTab();
    const otherRecords=$('disc-shared-social-other-records');
    if(!otherRecords.hidden&&!sharedSocialRecords().some(row=>row.candidateId===state.chosen)){
     status.textContent='Bài này đã có ở ứng viên khác trong phiên. Chọn ghi nhận bên dưới để mở lại.';
    }else if(chosen()){
     openSharedRecord();
    }else{
     $('discovery-results-title').focus();
     status.textContent='Chọn ứng viên trong kết quả rồi bấm Ghi vào ứng viên đang mở.';
    }
   }catch{if(!signal.aborted)status.textContent='Chưa mở được phiên đã lưu. Anh có thể thử lại hoặc tạo ứng viên mới.';}
   finally{busy(false);}
  },{signal});
  if(!state.busy&&discoveryLibraryRows===null)void manageDiscoveryLibrary('refresh');
  $('disc-shared-social-form').addEventListener('submit',event=>{
   event.preventDefault();
   const field=$('disc-shared-social-topic'),topic=validSeed(field.value);
   if(!topic){$('disc-shared-social-status').textContent='Nhập tên dạng sản phẩm bằng tiếng Anh.';field.focus();return;}
   startSocialLead(topic,sharedSocial.source);
  },{signal});
 }
 history.replaceState(null,'',location.pathname+location.search+(current.size?'#'+current:''));
 $('disc-shared-social-dismiss').addEventListener('click',()=>{
  socialCaptureListeners.abort();
  sharedSocialKey=null;
  panel.hidden=true;
  const url=new URL(location.href),params=new URLSearchParams(url.hash.slice(1));
  if(params.has('social')){
   params.delete('social');
   url.hash=params.toString();
   history.replaceState(null,'',url);
  }
 },{signal});
 renderSharedSocial();
 if(focus){
  const title=$('disc-shared-social-title');
  title.focus({preventScroll:true});
  title.scrollIntoView({block:'start'});
 }
}
if(!historicalLink){
 if(incomingSocial!==null)receiveSocial(incomingSocial);
 window.addEventListener('hashchange',()=>{
  const next=new URLSearchParams(location.hash.slice(1));
  if(![...next.keys()].every(key=>key==='social'))return;
  if(next.has('social')||!$('disc-shared-social').hidden)receiveSocial(next.get('social'),{focus:true});
 });
}
tabControls();
if(!tabAvailable)tabStatus('Trình duyệt không cho giữ phiên trong tab. Có thể dùng tệp JSON.');
else if(tabUnreadable)tabStatus('Chưa đọc được bản lưu trong tab. Có thể chọn hồ sơ JSON.');
function discardExpired(){if(state.ebay&&state.ebay.expires<=Date.now()){state.ebay=null;render();}}
window.addEventListener('pageshow',discardExpired);
document.addEventListener('visibilitychange',()=>{
 discardExpired();
 if(!historicalLink&&!document.hidden&&!state.busy&&(state.plannerConfig||state.flags[plannerProvider]))void checkProviders();
});
if(!historicalLink)checkProviders();
})(globalThis);

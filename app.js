'use strict';
(()=>{
const {uid,day,money,urlOK,check,statusList,sources,scoreNames,weights,criteria,costNames,metricCols,numeric,mediumList,fields,draftProduct,rank,calc,aggregate,overdue,slug,utm,csv,metricKey,validateMetric,upsert,validateState,demoState}=Lab;
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}),usd=x=>x===null?'—':fmt.format(x),pct=x=>x===null?'—':(x*100).toFixed(1)+'%',date=s=>s?s.split('-').reverse().slice(0,2).join('/'):'—';
const mediumNames={organic:'Organic',paid:'Paid',unknown:'Chưa rõ nguồn'};
const creativeName=id=>id==='total'?'Tổng cùng phạm vi':id==='unknown'?'Không gắn clip':id;
const moneyFields=new Set(numeric.slice(6));
const metricValue=(key,value)=>moneyFields.has(key)?usd(value):String(value);
const paths={
 board:'M4 6h12 M4 12h12 M4 18h12 M19 6h1 M19 12h1 M19 18h1',
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 search:'M15 15l6 6 M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10',
 box:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7 5l9 5',
 store:'M3 10l2-7h14l2 7 M5 14v7h14v-7 M9 21v-6h6v6 M3 10q2 6 6 0 3 6 6 0 4 6 6 0',
 video:'M3 5h14v14H3z M17 10l5-3v10l-5-3 M8 9v6l5-3z',
 chart:'M4 3v17h17 M8 16v-5 M13 16V5 M18 16V9',
 truck:'M2 5h12v12H8 M4 17H2V5 M14 9h4l4 5v3h-2 M14 17h2 M8 17a2 2 0 1 0-4 0a2 2 0 1 0 4 0 M20 17a2 2 0 1 0-4 0a2 2 0 1 0 4 0',
 wallet:'M20 8H5a2 2 0 0 1 0-4h13v4 M3 6v13a1 1 0 0 0 1 1h16V8 M21 12h-6v4h6z',
 data:'M4 5a8 3 0 1 0 16 0a8 3 0 1 0-16 0 M4 5v14a8 3 0 0 0 16 0V5 M4 12a8 3 0 0 0 16 0',
 plus:'M12 5v14 M5 12h14',go:'M5 12h14 M13 6l6 6-6 6',up:'M6 18L18 6 M7 6h11v11',menu:'M3 6h18 M3 12h18 M3 18h18',check:'M4 13l5 5L20 6',x:'M6 6l12 12 M6 18L18 6',download:'M12 3v12 M7 10l5 5 5-5 M4 15v5h16v-5',edit:'M4 16l12-12 4 4-12 12H4z M14 6l4 4',copy:'M8 8h12v13H8z M4 16V3h12',lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3'
};
const icon=k=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
const pages={board:'Bàn điều hành',home:'Tổng quan',search:'Tìm sản phẩm',box:'Nguồn hàng',store:'Cửa hàng',video:'Nội dung',chart:'Đo lường',truck:'Giao & hoàn',wallet:'Lợi nhuận',data:'Dữ liệu'};
const btn=(action,label,cls='',id='',ic='')=>`<button type="button" class="${cls}" data-action="${action}" data-id="${esc(id)}">${ic?icon(ic):''}${esc(label)}</button>`;
const goto=(k,label=pages[k],cls='soft')=>btn('nav',label,cls,k,'go');
const ext=(link,label)=>urlOK(link)?`<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(label)} ${icon('up')}</a>`:'';
const badge=(s,cls='')=>`<span class="tag ${cls}">${esc(s)}</span>`;
const bar=(percent)=>`<progress max="100" value="${Math.max(0,Math.min(100,percent))}"></progress>`;
function card(title,body,action='',cls=''){return `<section class="card ${cls}"><div class="row head"><h2>${esc(title)}</h2>${action}</div>${body}</section>`}
const lead=(title,text,action='')=>`<div class="row lead"><div><h1>${esc(title)}</h1><p>${esc(text)}</p></div><div class="tools">${action}</div></div>`;
const empty=s=>`<p class="empty">${esc(s)}</p>`;
const row=(a,b)=>`<div class="row line"><div>${a}</div><div>${b}</div></div>`;
const table=(headers,body)=>`<div class="scroll"><table><thead><tr>${headers.map(h=>'<th>'+esc(h)+'</th>').join('')}</tr></thead><tbody>${body.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
const kpi=(label,value,sub,cls='')=>`<article class="kpi ${cls}"><small>${esc(label)}</small><strong>${esc(value)}</strong><span>${esc(sub)}</span></article>`;
const tip=s=>'<p class="hint">'+esc(s)+'</p>';
const field=(name,label,val='',type='text',attrs='',full=false)=>`<label class="${full?'wide':''}">${esc(label)}${type==='area'?`<textarea name="${name}" maxlength="4000" rows="3" ${attrs}>${esc(val)}</textarea>`:`<input type="${type}" name="${name}" value="${esc(val)}" maxlength="250" ${attrs}>`}</label>`;
const number=(name,label,val=0,step='.01',extra='')=>field(name,label,val,'number',`required min="0" max="1000000000" step="${step}" ${extra}`);
const select=(name,label,value,options,full=false)=>`<label class="${full?'wide':''}">${esc(label)}<select name="${name}">${options.map(o=>`<option ${o===value?'selected':''}>${esc(o)}</option>`).join('')}</select></label>`;
const controls=(id,edit,del)=>`<div class="tools">${btn(edit,'Sửa','text',id)}${del?btn(del,'Xóa','text red',id):''}</div>`;

const {inspect,workflow,shortlist,mergePilot,workspaceWriter}=Lab;
const emptyState=()=>({schema:'onelab/v1',demo:false,products:[],active:''});
let state=emptyState(),page='home',filter='all',timer,mode='loading',writer=null,dirtyLocal=false,loadingPilot=false;
let pendingPlan=null,pendingPlanBundle=null;
let pendingOpportunity=null;
let readingOpportunity=false;
let downloadingLocalBackup=false;
let readingConflict=false;
let boardFilter='all',boardQuery='',boardPage=0,boardTasks=[];
const boardPageSize=16;
const overviewPeriods={7:'7 ngày gần nhất',30:'30 ngày gần nhất',90:'90 ngày gần nhất',custom:'Tùy chọn ngày',all:'Toàn bộ'};
const overviewMeasures={net:'Doanh thu thuần',profit:'Lãi đóng góp'};
let overviewPeriod='7',overviewMeasure='net',overviewCustom=null;
let orderView={product:'',group:'all',query:'',page:0};
let metricView={product:'',date:''};
const boardCases={rows:null,linked:new Map(),busy:false,error:false,readAt:null};
const boardDiscoveryKeys=new WeakMap();
const boardRetailKeys=new WeakMap();
const boardSample={decision:undefined,error:false,readAt:null};
const homePlannerTabKey=OpportunityCore.plannerRecentTabKey;
const homePlanner={seed:'',enabled:false,health:null,config:null,verifiedAt:'',checked:false,checking:false,running:false,error:false,message:'',
 importing:false,importMessage:'',installMessage:'',reports:[],selected:0,storageNotice:'',failedKeyword:''};
const homePlannerWait=Lab.plannerLookupWait(drawHomePlannerLookup);
const plannerLibrary={busy:false,reports:null,query:'',selected:'',compareId:'',comparison:null,message:''};
const shownPlannerReports=new WeakMap(),plannerTermViews=new WeakMap();
const activePlannerReport=()=>homePlanner.reports[homePlanner.selected];
const plannerReadLabel=OpportunityCore.plannerReadLabel;
const plannerNumber=new Intl.NumberFormat('vi-VN');
const plannerVolume=row=>row.monthlyVolume===null?'Chưa có volume':plannerNumber.format(row.monthlyVolume)+'/tháng';
function recentPlannerComparison(keyword){
 return OpportunityCore.plannerRecentComparison(homePlanner.reports,homePlanner.selected,keyword);
}
try{
 const saved=sessionStorage.getItem(homePlannerTabKey);
 if(saved!==null){
  const recent=OpportunityCore.readPlannerRecent(saved,new Date().toISOString().slice(0,10));
  Object.assign(homePlanner,recent);
  homePlanner.seed=activePlannerReport().capture.report.keyword;
 }
}catch{homePlanner.storageNotice='Chưa mở được báo cáo đã lưu trong tab.';}
const active=()=>state.products.find(p=>p.id===state.active);
const getPage=()=>Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'home';
page=getPage();
const notice=(s)=>{const el=$('#toast');el.textContent=s;el.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('show'),4200)};
const titleSync=()=>{
 if(state.demo)return 'Mẫu · không đồng bộ';
 if(mode!=='cloud')return 'Chỉ trong phiên này';
 const {revision,busy,error}=writer.status();
 return error?'Chưa đồng bộ':busy?'Đang lưu…':revision?(writer.localInstance?'Đã lưu trên máy · v':'Đã lưu · v')+revision:
  writer.localInstance?'Không gian trên máy':'Đã kết nối';
};
const localInstanceHeader='x-onelab-workspace-instance';
const workspaceHeaders=instance=>instance?{[localInstanceHeader]:instance}:{};
async function api(url,method='GET',payload,headers=method==='GET'?{}:workspaceHeaders(globalThis.OneLabLocalWorkspace)){
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),13000);
 try{
  const res=await fetch(url,{method,credentials:'same-origin',cache:'no-store',signal:controller.signal,
   headers:payload?{'Content-Type':'application/json',...headers}:headers,...(payload?{body:JSON.stringify(payload)}:{})});
  if(!res.ok)throw Object.assign(new Error('HTTP '+res.status),{status:res.status});
  const data=await res.json();
  if(url!=='./api/workspace'||method!=='GET')return data;
  const local=res.headers.get('x-onelab-storage')==='local-sqlite';
  const localInstance=local?res.headers.get(localInstanceHeader):null;
  check(!local||/^[a-f0-9]{48}$/.test(localInstance),'Chưa xác minh được phiên OneLab trên máy.');
  return {...data,localInstance};
 }finally{clearTimeout(timeout)}
}
function syncUI(){
 const status=$('#sync');
 if(status)status.textContent=titleSync();
 const info=$('#issues');if(!info)return;
 const err=writer?.status().error,code=err?.status;
 const needsComparison=code===409||code===412;
 const message=state.demo?'Chế độ minh họa. Không phải số liệu kinh doanh. Thay đổi mẫu chỉ trong phiên này.':
 mode!=='cloud'?(readingConflict?'Đang kiểm tra lại workspace đã lưu…':'Chưa đọc được workspace trên máy chủ. Dữ liệu đang làm được giữ trong tab này.'):
 code===412?'OneLab trên máy đã mở phiên mới. Bản đang sửa được giữ trong tab để đối chiếu với workspace vừa mở.':
 code===409?'Có bản mới ở tab hoặc thiết bị khác. So sánh hai bản để hợp nhất thay đổi trước khi lưu tiếp.':
 code===401&&writer?.localInstance?'Phiên trên máy đã hết. Mở liên kết mới từ cửa sổ OneLab rồi quay lại tab này để thử lưu.':
 code===422?'Máy chủ từ chối dữ liệu. Kiểm tra định dạng, URL, mã ẩn danh và thông tin nhạy cảm rồi thử lại.':
 err?'Chưa lưu được lên máy chủ. Bản sửa vẫn ở tab này. Tải JSON trước khi rời trang.':'';
 info.hidden=!message;
 const connect=state.demo?btn('pilot','Nạp hồ sơ ứng viên US','soft'):
  mode!=='temporary'?btn('reload','Mở lại máy chủ','soft'):
  readingConflict?'':btn('reconnect','Kết nối lại workspace','primary');
 info.innerHTML=message?`<p>${esc(message)}</p><div class="tools">${needsComparison&&!state.demo?btn('mergeConflict','So sánh và hợp nhất','primary'):''}${state.products.length?btn('backup','Tải JSON','soft','','download'):''}${err&&!needsComparison?btn('retry','Thử lưu lại','primary'):''}${connect}</div>`:'';
}
function hasPending(){return dirtyLocal||!!writer?.status().dirty}
window.addEventListener('beforeunload',e=>{if(hasPending()){e.preventDefault();e.returnValue=''}});
const loadWorkspace=s=>validateState(s,new Date(Date.now()+14*3600000).toISOString().slice(0,10));
function readWorkspace(dto){
 check(Number.isSafeInteger(dto.revision)&&dto.revision>=0&&
  (dto.state===null?dto.revision===0:dto.revision>0&&dto.state?.demo===false));
 return dto.state===null?emptyState():loadWorkspace(dto.state);
}
function connectWriter(dto,baseline){
 const {revision,localInstance}=dto;
 const send=body=>api('./api/workspace','PUT',body,workspaceHeaders(localInstance));
 return {...workspaceWriter(revision,send,syncUI,baseline),localInstance};
}
async function init(){
 try{
  const dto=await api('./api/workspace');
  state=readWorkspace(dto);
  mode='cloud';
  writer=connectWriter(dto,state);
 }catch{mode='temporary'}
 restoreCreativeHandoff();
 readOpportunityLink();
 restoreLedgerView();
 render();
 void refreshBoardCases();
}
function change(fn,message='Đã cập nhật',next=''){
 const previous=JSON.stringify(state);
 try{
  fn();loadWorkspace(state);
  if(!state.demo&&writer){
   check(new Blob([JSON.stringify(state)]).size<=1780000,'Dữ liệu vượt 1,78 MB. Hãy lưu trữ bớt rồi thử lại.');
   writer.queue(state);dirtyLocal=false;
  }else dirtyLocal=true;
  }catch(e){
  state=JSON.parse(previous);
  if(modal.open){
   const submit=modal.querySelector('button.primary');
   if(submit)submit.disabled=true;
   throw new Error(e.message+' Đóng và mở lại biểu mẫu để thử lại.');
  }
  throw e;
 }
 if(next)navigate(next);else render();
 notice(mode!=='cloud'||state.demo?'Chỉ lưu tạm. Hãy sao lưu JSON trước khi đóng.':writer.status().error?'Chưa đồng bộ. Tải JSON để giữ thay đổi.':message);
}
async function pilot(){
 if(loadingPilot)return;
 loadingPilot=true;
 try{
  const input=await api('./pilot-us-2026-12.json');
  const candidate=mergePilot(state,input);
  const apply=()=>change(()=>state=candidate,'Đã nạp hồ sơ nghiên cứu. Chưa chốt sản phẩm.','search');
  if(state.demo)return confirmDo('Thoát bản mẫu?','Thay số liệu minh họa trong phiên này bằng hồ sơ nghiên cứu. Không nhập đơn hay doanh thu mẫu.',apply,'Nạp hồ sơ');
  if(!state.products.length)return apply();
  const n=candidate.products.length-state.products.length;
  confirmDo('Bổ sung '+n+' ứng viên?','Giữ nguyên dữ liệu hiện có, bỏ qua mã đã trùng. SKU ưu tiên của bạn không đổi.',apply,'Thêm ứng viên');
 }catch(e){notice(e.message.startsWith('Các ứng viên')?e.message:'Không nạp được hồ sơ. Kiểm tra kết nối hoặc nhập tệp JSON.')}
 finally{loadingPilot=false}
}

const upload=target=>{const file=$('#file');file.accept=target==='creative-plan'?'.csv,.json':target==='metrics'?'.csv':'.json';file.value='';file.dataset.target=target;file.click()};
function download(file,text,mime='text/plain'){
 const blob=text instanceof Blob?text:new Blob([text],{type:mime+';charset=utf-8'});
 const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
async function backupLocalWorkspace(){
 const saving=writer;
 if(!saving?.localInstance||downloadingLocalBackup)return;
 downloadingLocalBackup=true;
 try{
  notice('Đang chuẩn bị bản sao SQLite…');
  await saving.whenIdle();
  check(writer===saving&&!saving.status().dirty&&(state.demo||!dirtyLocal),'Bản sửa chưa lưu. Hãy lưu thành công hoặc tải JSON để giữ bản đang sửa.');
  const response=await fetch('./_local/backup',{method:'POST',credentials:'same-origin',cache:'no-store',
   headers:workspaceHeaders(saving.localInstance),signal:AbortSignal.timeout(45000)});
  check(response.ok&&response.headers.get('content-type')==='application/octet-stream',
   response.status===412?'Phiên OneLab đã đổi. Mở lại workspace trước khi tải bản sao SQLite.':
   response.status===401?'Phiên trên máy đã hết. Mở lại OneLab rồi thử sao lưu.':'Chưa tải được bản sao SQLite.');
  const stamp=new Date().toISOString().slice(0,19).replaceAll(':','-')+'Z';
  download('onelab-workspace-'+stamp+'.sqlite',await response.blob());
  notice('Đã tải bản sao SQLite của không gian trên máy.');
 }catch(error){notice(error.name==='TimeoutError'?'Quá thời gian tải bản sao SQLite.':error.message);}
 finally{downloadingLocalBackup=false;}
}
const localBackupButton=()=>writer?.localInstance?btn('backupLocal','Tải bản sao SQLite','soft','','download'):'';
const saveCSV=(name,rows)=>download(name+'.csv',csv(rows),'text/csv');
const navLink=k=>`<button class="nav ${page===k?'on':''}" type="button" data-action="nav" data-id="${k}" ${page===k?'aria-current="page"':''}>${icon(k)}${pages[k]}</button>`;
const mobileMenu=window.matchMedia('(max-width:980px)');
function syncMenu(){
 const open=mobileMenu.matches&&document.body.classList.contains('menu'),sidebar=$('#sidebar');
 sidebar.inert=mobileMenu.matches&&!open;
 if(open){sidebar.setAttribute('role','dialog');sidebar.setAttribute('aria-modal','true');}
 else{sidebar.removeAttribute('role');sidebar.removeAttribute('aria-modal');}
 $('#shell').inert=open;
 $('.skip').inert=open;
 $('#scrim').hidden=!open;
 $('#open-menu')?.setAttribute('aria-expanded',String(open));
}
function closeMenu(restoreFocus=false){
 const open=document.body.classList.contains('menu');
 document.body.classList.remove('menu');syncMenu();
 if(open&&restoreFocus)$('#open-menu')?.focus({preventScroll:true});
}
function focusMenu(focused){
 const sidebar=$('#sidebar');
 const buttons=[...sidebar.querySelectorAll('button:not(:disabled)')];
 const match=buttons.find(button=>button.dataset.action===focused?.action&&button.dataset.id===focused?.id);
 (match??sidebar.querySelector('[aria-current="page"]')??buttons[0])?.focus();
}
mobileMenu.addEventListener('change',()=>{
 const focusWasInMenu=$('#sidebar').contains(document.activeElement);
 closeMenu();
 if(mobileMenu.matches&&focusWasInMenu)$('#open-menu')?.focus({preventScroll:true});
});
function navigate(k){
 closeMenu();page=k;filter='all';if(location.hash!=='#'+k)history.pushState({},'','#'+k);
 render();window.scrollTo(0,0);$('#content').focus({preventScroll:true});void refreshBoardCases();
}
window.addEventListener('popstate',()=>{
 const menuWasOpen=document.body.classList.contains('menu');
 closeMenu();page=getPage();filter='all';readOpportunityLink();restoreLedgerView();render();
 if(menuWasOpen)$('#content').focus({preventScroll:true});
 void refreshBoardCases();
});
window.addEventListener('pageshow',e=>{if(e.persisted)void refreshBoardCases()});

const brand=`<div class="brand"><i><b></b><b></b><b></b></i>OneLab</div>`;
const trends=`<a href="./research-trends.html" target="_blank" rel="noopener">Phân tích CSV Google Trends ${icon('up')}</a>`;
function homePlannerCard(){
 return `${globalThis.OneLabLocalWorkspace?`<section class="card row"><div><h2>Radar sản phẩm</h2>
 <p>Khám phá sản phẩm từ video và TikTok Shop Mỹ, theo dõi thay đổi mỗi ngày.</p></div>
 <a class="primary btn" href="./discovery.html#product-radar">Tìm sản phẩm tiềm năng</a></section>`:''}
 <section class="card home-planner" id="home-planner" aria-labelledby="home-planner-title">
 <div class="row head"><h2 id="home-planner-title">Kiểm tra từ khóa trên Google Ads</h2><span class="tag">Google Search · Hoa Kỳ</span></div>
 <p id="home-planner-status" class="note" role="status"></p>
 <form id="home-planner-query">
  <label for="home-planner-seed">Từ khóa tiếng Anh</label>
  <div class="tools"><input id="home-planner-seed" value="${esc(homePlanner.seed)}" maxlength="80" placeholder="Ví dụ: pet hair on sofa" required>
   <button id="home-planner-run" type="submit" class="primary" aria-describedby="home-planner-wait" disabled>Tra Google Ads</button>
   <button id="home-planner-find-saved" type="button" class="soft" data-action="homePlannerFindSaved">Tìm báo cáo đã lưu</button></div>
  <p id="home-planner-wait" class="note" role="timer" hidden></p>
 </form>
 <div class="tools home-planner-actions">${globalThis.OneLabLocalWorkspace?`<button type="button" class="soft" data-action="homePlannerConnect">Kết nối Google Ads</button>`:''}<a id="home-planner-config" href="./keyword-lab.html#source=google_planner_web" target="_blank" rel="noopener">Cấu hình trong Keyword Lab</a>
 <button id="home-planner-check" type="button" class="text" data-action="homePlannerCheck">Kiểm tra cấu hình</button>
 <button id="home-planner-reload" type="button" class="soft" data-action="homePlannerReload" hidden>Nạp lại tệp phiên Google</button></div>
 ${globalThis.OneLabLocalWorkspace?'<p id="home-planner-connect-message" class="note" role="status" hidden></p>':''}
 ${globalThis.OneLabLocalWorkspace?`<details id="home-planner-install-details">
  <summary>Cài phiên Google trên máy</summary>
  <p><a href="https://ads.google.com/aw/keywordplanner/home" target="_blank" rel="noopener noreferrer">Mở Keyword Planner để đăng nhập</a></p>
  <ol><li>Trong Keyword Planner, tra một từ khóa với Hoa Kỳ, tiếng Anh và Google Search.</li>
   <li>Trong Network, chọn <strong>Copy as cURL</strong> cho request <code>BatchService/Batch</code> đã trả gợi ý.</li>
   <li>Dán lệnh bên dưới. Nhập từ khóa vào ô tra cứu rồi bấm <strong>Cài phiên và tra</strong>.</li></ol>
  <form id="home-planner-install">
   <label for="home-planner-command">Dán lệnh cURL từ DevTools</label>
   <textarea id="home-planner-command" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
   <label for="home-planner-curl">Hoặc chọn tệp cURL (.txt)</label>
   <input id="home-planner-curl" type="file" accept=".txt,text/plain">
   <div class="tools"><button id="home-planner-install-run" type="submit" class="soft">Lưu phiên</button>
    <button id="home-planner-install-query" type="submit" class="primary" aria-describedby="home-planner-install-query-hint">Cài phiên và tra</button></div>
   <p id="home-planner-install-query-hint" class="note">Để cài và tra trong một bước, nhập từ khóa vào ô tra cứu bên trên.</p>
   <p id="home-planner-install-message" class="note" role="status" hidden></p>
  </form>
 </details>`:''}
 <details id="home-planner-batch">
  <summary>Đọc báo cáo Batch Response đã có</summary>
  <form id="home-planner-import">
   <label for="home-planner-response">Dán nội dung tab Response của request Batch</label>
   <textarea id="home-planner-response" name="responseText" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
   <label for="home-planner-file">Hoặc chọn tệp Response (.txt hoặc .json)</label>
   <input id="home-planner-file" name="report" type="file" accept=".txt,.json">
   <div class="home-planner-import-fields">
    <label for="home-planner-import-seed">Từ khóa gốc<input id="home-planner-import-seed" name="seed" maxlength="80" value="${esc(homePlanner.seed)}" required></label>
    <label for="home-planner-import-date">Ngày lấy báo cáo (UTC)<input id="home-planner-import-date" name="readOn" type="date" min="2000-01-01" max="${new Date().toISOString().slice(0,10)}" required></label>
   </div>
   <label class="home-planner-confirm"><input id="home-planner-import-scope" name="scope" type="checkbox" required> Lượt tra dùng Hoa Kỳ, tiếng Anh và Google Search.</label>
   <button id="home-planner-import-run" class="soft" type="submit">Đọc báo cáo trên máy</button>
   <p id="home-planner-import-message" class="note" role="status" hidden></p>
  </form>
 </details>
 <p id="home-planner-message" role="status" hidden></p>
 <div id="home-planner-recovery" class="tools" hidden>
  <p id="home-planner-recovery-context" class="note"></p>
  <button type="button" class="soft" id="home-planner-find-failed" data-action="homePlannerFindSaved" data-id="failed">Tìm báo cáo đã lưu cho lượt này</button>
 </div>
 <div id="home-planner-recent" class="home-planner-recent" hidden>
  <label for="home-planner-report">Lượt tra gần đây trong tab</label>
  <div class="tools"><select id="home-planner-report"></select>
   <button id="home-planner-clear" type="button" class="text" data-action="homePlannerClear">Xóa lịch sử trong tab</button></div>
 </div>
 <p id="home-planner-storage" class="note" role="status" hidden></p>
 <div id="home-planner-result" hidden></div>
 <details id="home-planner-library">
  <summary>Thư viện Keyword Planner</summary>
  <div class="home-planner-library-filter">
   <label for="home-planner-library-query">Từ khóa trong báo cáo</label>
   <div class="tools"><input id="home-planner-library-query" type="search" maxlength="150" value="${esc(plannerLibrary.query)}" autocomplete="off">
    <button type="button" id="home-planner-library-clear-query" class="text" data-action="homePlannerClearSavedQuery" hidden>Xóa tìm kiếm</button></div>
  </div>
  <p id="home-planner-library-count" class="note" role="status" hidden></p>
  <div id="home-planner-library-selection" hidden>
   <label for="home-planner-saved-report">Báo cáo đã lưu</label>
   <select id="home-planner-saved-report"></select>
   <p id="home-planner-library-match" class="note" hidden></p>
   <p id="home-planner-library-period" class="note"></p>
   <div class="tools"><button class="soft" type="button" id="home-planner-library-open" data-action="homePlannerLibrary" data-id="open">Mở báo cáo</button>
   <a class="soft board-link" id="home-planner-library-keywords" target="_blank" rel="noopener">Mở trong Keyword Lab</a>
   <a class="soft board-link" id="home-planner-library-discovery" target="_blank" rel="noopener">Mở trong Discovery</a>
   <button class="text" type="button" id="home-planner-library-delete" data-action="homePlannerDelete">Xóa khỏi thư viện</button></div>
   <details id="home-planner-library-compare">
    <summary>Đối chiếu hai báo cáo theo tháng</summary>
    <p id="home-planner-library-compare-empty" class="note" hidden>Cần thêm một báo cáo đã lưu của cùng từ khóa gốc.</p>
    <div id="home-planner-library-compare-picker" hidden>
     <label for="home-planner-compare-report">Báo cáo dùng để đối chiếu</label>
     <select id="home-planner-compare-report"></select>
     <button class="soft" type="button" id="home-planner-library-compare-run" data-action="homePlannerLibrary" data-id="compare">So sánh theo tháng</button>
    </div>
    <div id="home-planner-library-comparison" hidden></div>
   </details>
  </div>
  <p id="home-planner-library-empty" class="note" hidden>Chưa có báo cáo đã lưu.</p>
  <div class="tools">
   <button class="text" type="button" id="home-planner-library-refresh" data-action="homePlannerLibrary" data-id="refresh">Làm mới thư viện</button>
   <button class="soft" type="button" id="home-planner-library-export" data-action="homePlannerLibrary" data-id="export" disabled>Tải thư viện JSON</button>
   <button class="soft" type="button" id="home-planner-library-import" data-action="homePlannerChooseLibrary">Nhập thư viện JSON</button>
  </div>
  <input type="file" id="home-planner-library-file" accept=".json,application/json" hidden>
 </details>
 <p id="home-planner-library-status" class="note" role="status" hidden></p>
 </section>`;
}
function drawHomePlannerLookup(){
 const button=$('#home-planner-run');
 if(!button)return;
 const {running,importing,checking,enabled,health}=homePlanner;
 const wait=$('#home-planner-wait');
 const ready=enabled&&health!=='rejected';
 const message=ready?homePlannerWait.message():'';
 wait.textContent=message;wait.hidden=!message;
 button.disabled=running||importing||plannerLibrary.busy||checking||!ready||!!message;
}
function drawHomePlanner(){
 if(!$('#home-planner'))return;
 const p=homePlanner;
 const status=p.checking==='install'?'Đang kiểm tra và cài tệp phiên Google…':p.checking==='reload'?'Đang nạp lại tệp phiên Google…':p.checking?'Đang kiểm tra cấu hình…':
  p.error?'Chưa đọc được cấu hình. Bấm Kiểm tra cấu hình để thử lại.':
  p.enabled?(p.health==='rejected'?(p.config?'Google đã từ chối phiên. Bấm Kết nối Google Ads để cập nhật.':
   'Google đã từ chối phiên. Mở cấu hình để cập nhật phiên Google Ads.'):
   p.health==='accepted'?'Google đã trả kết quả với phiên này ở lần tra trước.':'Đã cấu hình. Tra một từ khóa để xác nhận phiên.'):
  p.config==='missing'?'Chưa có phiên Google Ads. '+(globalThis.OneLabLocalWorkspace?'Bấm Kết nối Google Ads.':'Mở cấu hình trong Keyword Lab.'):
  Object.hasOwn(Lab.plannerFileGuide,p.config)?Lab.plannerFileGuide[p.config]:'Chưa kết nối Keyword Planner.';
 const verified=p.enabled&&!p.checking&&['accepted','rejected'].includes(p.health)?p.verifiedAt:'';
 $('#home-planner-status').textContent=status+(verified?' Phản hồi lúc '+verified+'.':'');
 $('#home-planner-seed').disabled=p.running||p.checking==='install';
 drawHomePlannerLookup();
 $('#home-planner-check').disabled=p.running||p.checking;
 $('#home-planner-reload').hidden=!p.config;
 $('#home-planner-reload').disabled=p.running||p.checking;
 const installForm=$('#home-planner-install');
 if(installForm){
  installForm.setAttribute('aria-busy',String(p.checking==='install'));
  const command=$('#home-planner-command'),file=$('#home-planner-curl');
  command.disabled=file.disabled=p.checking==='install';
  const hasCapture=command.value.trim()||file.files.length;
  const installingUnavailable=p.running||p.importing||plannerLibrary.busy||!!p.checking||!hasCapture;
  const query=OpportunityCore.plannerQuery(p.seed);
  $('#home-planner-install-run').disabled=installingUnavailable;
  $('#home-planner-install-query').disabled=installingUnavailable||!query;
  $('#home-planner-install-query-hint').textContent=query?'Từ khóa sẽ tra · '+query:'Để cài và tra trong một bước, nhập từ khóa vào ô tra cứu bên trên.';
  $('#home-planner-install-message').textContent=p.installMessage;
  $('#home-planner-install-message').hidden=!p.installMessage;
 }
 $('#home-planner-import-run').disabled=p.running||p.importing||plannerLibrary.busy;
 $('#home-planner-import').setAttribute('aria-busy',String(p.importing));
 for(const input of $('#home-planner-import').querySelectorAll('input,textarea'))input.disabled=p.importing;
 $('#home-planner-import-message').textContent=p.importMessage;
 $('#home-planner-import-message').hidden=!p.importMessage;
 const q=OpportunityCore.plannerQuery(p.seed);
 $('#home-planner-config').href='./keyword-lab.html#source=google_planner_web'+(q?'&seed='+encodeURIComponent(q):'');
 $('#home-planner-message').textContent=p.message;
 $('#home-planner-message').hidden=!p.message;
 const menu=$('#home-planner-report'),latest=p.reports.map(report=>report.receivedAt).join('|');
 $('#home-planner-recent').hidden=!p.reports.length;
 if(menu.dataset.latest!==latest){
  menu.replaceChildren(...p.reports.map(({capture,receivedAt},i)=>new Option(
   capture.report.keyword+' · '+plannerReadLabel(capture.readOn,receivedAt,capture.report.captureOrigin),String(i))));
  menu.dataset.latest=latest;
 }
 menu.value=String(p.selected);
 menu.disabled=$('#home-planner-clear').disabled=p.running||p.importing||plannerLibrary.busy;
 $('#home-planner-storage').textContent=p.storageNotice;
 $('#home-planner-storage').hidden=!p.storageNotice;
 const out=$('#home-planner-result');
 const current=activePlannerReport();
 const recovery=$('#home-planner-recovery');
 recovery.hidden=!p.failedKeyword;
 $('#home-planner-find-failed').disabled=p.running||plannerLibrary.busy;
 if(p.failedKeyword){
  const earlier=current?' Đang hiển thị báo cáo đã đọc cho “'+current.capture.report.keyword+'” ngày '+current.capture.readOn+' UTC.':'';
  $('#home-planner-recovery-context').textContent='Lượt tra cho “'+p.failedKeyword+'” chưa có báo cáo mới.'+earlier;
 }
 out.hidden=!current;
 if(!current){out.replaceChildren();shownPlannerReports.delete(out);drawPlannerLibrary();return;}
 if(shownPlannerReports.get(out)===current){drawPlannerLibrary();return;}
 const {capture:{report:r,readOn}}=current;
 const exactIndex=r.rows.findIndex(row=>OpportunityCore.sameKeyword(row.keyword,r.keyword));
 const exact=r.rows[exactIndex];
 const period=r.period?r.period.join(' đến '):'Chưa có kỳ đo';
 const origin=OpportunityCore.plannerOriginNote(r);
 const view=plannerTermViews.get(current)??{index:Math.max(exactIndex,0),open:false};
 plannerTermViews.set(current,view);
 out.innerHTML=`<h3 id="home-planner-result-title" tabindex="-1">“${esc(r.keyword)}”</h3><p>${exact?'Cụm trùng khớp · '+plannerVolume(exact):'Chưa thấy đúng cụm trong trang kết quả.'}</p>
 <p class="note">Kỳ báo cáo ${esc(period)} · Đọc ngày ${esc(readOn)} UTC${origin?' · '+esc(origin):''}</p>
 <details id="home-planner-terms" ${view?.open?'open':''}><summary>${r.rows.length} cụm trong báo cáo</summary>
  <div class="home-planner-term-controls">
   <label for="home-planner-term-filter">Lọc gợi ý<input id="home-planner-term-filter" type="search" maxlength="150" autocomplete="off" value="${esc(view.filter??'')}"></label>
   <label for="home-planner-term-sort">Sắp xếp<select id="home-planner-term-sort"><option value="report">Theo báo cáo</option><option value="volume" ${view.sort==='volume'?'selected':''}>Lượt tìm cao trước</option></select></label>
  </div>
  <p id="home-planner-term-count" class="note" role="status" hidden></p>
  <label for="home-planner-term">Cụm muốn xem</label>
  <select id="home-planner-term"></select>
  <div id="home-planner-term-detail"><p id="home-planner-term-status" role="status"></p><div id="home-planner-term-months"></div></div>
  <div class="tools home-planner-mark-actions">
   ${btn('homePlannerMark','Đánh dấu cụm đang xem','soft','term')}
   ${btn('homePlannerMark','Đánh dấu các cụm đang hiện','text','visible')}
   ${btn('homePlannerMark','Bỏ hết đánh dấu','text','clear')}
  </div>
  <p id="home-planner-mark-count" class="note" role="status" hidden></p>
  ${btn('homePlannerDraft','Mở hồ sơ nháp cho cụm đã chọn','soft','selected')}
 </details>
 <div class="tools">${exact?btn('homePlannerDraft','Mở hồ sơ nháp cho cụm trùng khớp','soft'):''}
 ${btn('homePlannerWorkbench','Mở kết quả trong Keyword Lab','soft')}${btn('homePlannerDiscovery','Sàng lọc trong Discovery','soft')}
 <button id="home-planner-compare-recent" type="button" class="soft" data-action="homePlannerCompare" hidden>So với lượt tra trước</button>
 ${btn('homePlannerCsv','Tải báo cáo CSV','soft')}${btn('homePlannerLibrary','Lưu vào thư viện','soft','save')}</div>`;
 shownPlannerReports.set(out,current);
 drawHomePlannerTermOptions(current);
 drawPlannerLibrary();
}
function drawHomePlannerTermOptions(reading){
 const {report}=reading.capture,view=plannerTermViews.get(reading);
 const needle=foldPlannerSearch(view.filter??''),terms=needle?needle.split(' '):[];
 const options=report.rows.map((row,index)=>({row,index})).filter(({row})=>{
  const label=foldPlannerSearch(row.keyword);
  return terms.every(term=>label.includes(term));
 });
 if(view.sort==='volume')options.sort((a,b)=>(b.row.monthlyVolume??-1)-(a.row.monthlyVolume??-1));
 const menu=$('#home-planner-term'),count=$('#home-planner-term-count');
 menu.replaceChildren(...options.map(({row,index})=>new Option(row.keyword+' · '+plannerVolume(row),String(index))));
 if(!options.some(({index})=>index===view.index))view.index=options[0]?.index??-1;
 menu.value=String(view.index);menu.disabled=!options.length;
 count.hidden=!needle;
 count.textContent=!options.length?'Không có cụm khớp bộ lọc.':options.length+'/'+report.rows.length+' cụm khớp bộ lọc.';
 $('#home-planner-terms [data-action="homePlannerDraft"]').disabled=!options.length;
 drawHomePlannerTerm(report,view.index);
}
function drawHomePlannerTerm(report,index){
 const status=$('#home-planner-term-status'),row=report.rows[index];
 if(!status)return;
 const compare=$('#home-planner-compare-recent');
 drawHomePlannerMarks(activePlannerReport());
 $('#home-planner-term-detail').hidden=!row;
 if(!row){status.textContent='';$('#home-planner-term-months').replaceChildren();compare.hidden=true;compare.dataset.id='';return;}
 const exact=OpportunityCore.sameKeyword(row.keyword,report.keyword);
 status.textContent=(exact?'Cụm trùng khớp':'Gợi ý liên quan đến “'+report.keyword+'”')+' · '+plannerVolume(row);
 compare.hidden=!recentPlannerComparison(row.keyword);
 compare.dataset.id=row.keyword;
 const monthly=row.monthly?.length?`<div class="home-planner-months"><table>
  <caption>Lượt tìm ước tính theo tháng</caption><thead><tr><th scope="col">Tháng</th><th scope="col">Lượt tìm</th></tr></thead>
  <tbody>${row.monthly.map(({month,volume})=>`<tr><th scope="row">${esc(month)}</th><td>${volume===null?'—':plannerNumber.format(volume)}</td></tr>`).join('')}</tbody>
 </table></div><p class="note">Dấu — là tháng thiếu số.</p>`:'<p class="note">Báo cáo chưa có số theo tháng cho cụm này.</p>';
 $('#home-planner-term-months').innerHTML=monthly;
}
function drawHomePlannerMarks(reading){
 const {index,marked}=plannerTermViews.get(reading),size=marked?.size??0;
 const button=id=>$(`[data-action="homePlannerMark"][data-id="${id}"]`);
 const marker=button('term');
 marker.disabled=index<0;
 marker.textContent=marked?.has(index)?'Bỏ đánh dấu cụm đang xem':'Đánh dấu cụm đang xem';
 button('visible').disabled=[...$('#home-planner-term').options].every(option=>marked?.has(Number(option.value)));
 button('clear').hidden=!size;
 const count=$('#home-planner-mark-count');
 count.hidden=!size;count.textContent=size?'Đã đánh dấu '+size+' cụm.':'';
 $('[data-action="homePlannerWorkbench"]').textContent=size?'Mở '+size+' cụm đã đánh dấu trong Keyword Lab':'Mở kết quả trong Keyword Lab';
 $('[data-action="homePlannerDiscovery"]').textContent=size?'Sàng lọc '+size+' cụm đã đánh dấu trong Discovery':'Sàng lọc trong Discovery';
}
function downloadHomePlannerCsv(reading){
 if(!reading)return;
 const {capture:{report,readOn},receivedAt}=reading;
 const months=[...new Set(report.rows.flatMap(row=>(row.monthly??[]).map(point=>point.month)))].sort();
 const header=['keyword','query','match','avg_monthly_searches','competition_code',
  'market','language','network','read_date_utc','received_at_utc','period_start','period_end','capture_origin',
  ...months.map(month=>'searches_'+month)];
 const rows=report.rows.map(row=>{
  const match=OpportunityCore.sameKeyword(row.keyword,report.keyword)?'exact':'suggestion';
  const monthly=new Map((row.monthly??[]).map(point=>[point.month,point.volume]));
  return [row.keyword,report.keyword,match,row.monthlyVolume,row.competitionCode,report.market,report.language,report.network,
   readOn,receivedAt,report.period?.[0],report.period?.[1],report.captureOrigin??'live_https',...months.map(month=>monthly.get(month))];
 });
 const seed=report.keyword.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50);
 download('onelab-keyword-planner-'+seed+'-'+readOn+'.csv',Lab.csv([header,...rows]),'text/csv');
}
function rememberHomePlanner(){
 const p=homePlanner;
 try{
  if(p.reports.length)sessionStorage.setItem(homePlannerTabKey,JSON.stringify({reports:p.reports,selected:p.selected}));
  else sessionStorage.removeItem(homePlannerTabKey);
  p.storageNotice='';
  return true;
 }catch{
  p.storageNotice=p.reports.length?'Chưa lưu được báo cáo trong tab. Anh vẫn có thể dùng kết quả đang mở.':'Chưa xóa được lịch sử trong tab.';
  return false;
 }
}
function storeHomePlannerReport(capture,receivedAt){
 const p=homePlanner;
 p.failedKeyword='';
 const equivalent=p.reports.find(row=>(capture.report.captureOrigin||row.receivedAt===receivedAt)&&
  JSON.stringify(row.capture)===JSON.stringify(capture));
 p.reports=[equivalent??{capture,receivedAt},...p.reports.filter(row=>row!==equivalent)].slice(0,OpportunityCore.plannerRecentLimit);
 p.selected=0;
 rememberHomePlanner();
}
function drawSavedPlannerComparison(reports,selected,busy){
 const library=plannerLibrary,peer=$('#home-planner-compare-report');
 const current=reports.find(row=>row.id===selected);
 const matches=current?reports.filter(row=>row.id!==selected&&OpportunityCore.sameKeyword(row.keyword,current.keyword)):[];
 const key=matches.map(row=>row.id).join('|');
 if(peer.dataset.reports!==key){
  peer.replaceChildren(new Option('Chọn một báo cáo',''),...matches.map(({id,readOn,receivedAt,captureOrigin})=>
   new Option(plannerReadLabel(readOn,receivedAt,captureOrigin),id)));
  peer.dataset.reports=key;
 }
 if(!matches.some(row=>row.id===library.compareId))library.compareId='';
 peer.value=library.compareId;peer.disabled=busy;
 $('#home-planner-library-compare-empty').hidden=!!matches.length;
 $('#home-planner-library-compare-picker').hidden=!matches.length;
 $('#home-planner-library-compare-run').disabled=busy||!library.compareId;
 const comparison=library.comparison,out=$('#home-planner-library-comparison');
 const active=!!comparison&&comparison.selected===selected&&comparison.compareId===library.compareId;
 out.hidden=!active;
 if(!active){out.replaceChildren();delete out.dataset.reports;return;}
 const pair=selected+'|'+library.compareId;
 if(out.dataset.reports!==pair){
  const {earlier,later,terms}=comparison.result;
  const readLabel=reading=>plannerReadLabel(reading.capture.readOn,reading.receivedAt,reading.capture.report.captureOrigin);
  const picker=terms.length>1?`<label for="home-planner-compare-term">Cụm từ đối chiếu</label>
   <select id="home-planner-compare-term">${terms.map(({keyword},i)=>`<option value="${i}">${esc(keyword)}</option>`).join('')}</select>`:'';
  out.innerHTML=`<h3 id="home-planner-comparison-title" tabindex="-1">“${esc(current.keyword)}”</h3>
   <p class="note">A · ${esc(readLabel(earlier))}<br>B · ${esc(readLabel(later))}</p>
   ${picker}
   <label for="home-planner-compare-months">Phạm vi tháng</label>
   <select id="home-planner-compare-months">
    <option value="common">Kỳ chung của hai báo cáo</option>
    <option value="paired">Chỉ tháng có số ở cả hai</option>
    <option value="all">Toàn bộ tháng có dữ liệu</option>
   </select>
   <div class="home-planner-months"><table><caption id="home-planner-comparison-caption"></caption>
    <thead><tr><th scope="col">Tháng</th><th scope="col">A</th><th scope="col">B</th><th scope="col">B − A</th></tr></thead>
    <tbody></tbody>
   </table></div>
   <p id="home-planner-comparison-coverage" class="note" role="status"></p>
   <div class="tools">${btn('homePlannerSavedComparisonDiscovery','Sàng lọc cụm này từ báo cáo B','soft')}${
    btn('homePlannerSavedComparisonCsv','Tải CSV đối chiếu','soft')}<a id="home-planner-comparison-keywords" class="soft board-link"
     target="_blank" rel="noopener">Mở bảng trong Keyword Lab</a></div>`;
  out.dataset.reports=pair;
 }
 const termPicker=$('#home-planner-compare-term');
 if(termPicker)termPicker.value=String(comparison.termIndex);
 drawSavedPlannerTerm(comparison);
}
function drawSavedPlannerTerm(comparison){
 const term=comparison.result.terms[comparison.termIndex],{keyword,rows,paired,observed}=term;
 const [earlier,later]=comparison.readingIds;
 $('#home-planner-comparison-keywords').href='./keyword-lab.html#'+new URLSearchParams({plannerA:earlier,plannerB:later,keyword});
 const common=OpportunityCore.visiblePlannerComparisonRows(term,'paired');
 const selection=comparison.months??'common';
 const visible=OpportunityCore.visiblePlannerComparisonRows(term,selection);
 const n=value=>value===null?'—':plannerNumber.format(value);
 const delta=(a,b)=>a===null||b===null?'—':(b>a?'+':'')+n(b-a);
 $('#home-planner-compare-months').value=selection;
 $('#home-planner-comparison-caption').textContent='Lượt tìm ước tính theo tháng · '+keyword;
 $('#home-planner-library-comparison tbody').innerHTML=visible.map(({month,left,right})=>
  `<tr><th scope="row">${esc(month)}</th><td>${n(left)}</td><td>${n(right)}</td><td>${delta(left,right)}</td></tr>`).join('');
 const onlyA=observed.filter(row=>row.right===null).length,onlyB=observed.filter(row=>row.left===null).length;
 const summary=[paired+'/'+rows.length+' tháng có số ở cả hai báo cáo trong kỳ chung.',
  onlyA||onlyB?'Chỉ có số ở A: '+onlyA+' tháng. Chỉ có số ở B: '+onlyB+' tháng.':'',
  visible.some(row=>row.left===null||row.right===null)?'Dấu — là tháng thiếu số.':''];
 if(common.length>=3){
  const average=side=>common.reduce((total,row)=>total+row[side],0)/paired;
  const a=average('left'),b=average('right');
  summary.push('Trung bình trên '+paired+' tháng có số ở cả hai · A '+n(a)+' · B '+n(b)+' · Chênh '+delta(a,b)+' lượt tìm/tháng.');
 }
 $('#home-planner-comparison-coverage').textContent=summary.filter(Boolean).join(' ');
}
function downloadSavedPlannerComparison(comparison){
 const {earlier,later,terms}=comparison.result,term=terms[comparison.termIndex];
 const months=OpportunityCore.visiblePlannerComparisonRows(term,comparison.months);
 const entry=({capture:{report,readOn}},reportId)=>{
  const row=report.rows.find(row=>OpportunityCore.sameKeyword(row.keyword,term.keyword));
  return {report:{reportId,provider:'google_planner_web',keyword:report.keyword,runAt:readOn,
   ...OpportunityCore.plannerPeriodDates(report.period),captureOrigin:report.captureOrigin??'live_https'},
   row:{keyword:row.keyword,plannerMatch:OpportunityCore.sameKeyword(row.keyword,report.keyword)?'exact':'suggestion'}};
 };
 const [a,b]=[earlier,later].map((reading,index)=>entry(reading,comparison.readingIds[index]));
 return saveCSV('onelab-keyword-planner-doi-chieu-'+later.capture.readOn,OpportunityCore.plannerComparisonTable(months,a,b));
}
const foldPlannerSearch=value=>OpportunityCore.foldCaseSearch(value).replace(/\s+/g,' ');
function filteredPlannerReports(reports,query){
 const needle=foldPlannerSearch(query);
 const terms=needle.split(' ');
 const matches=text=>terms.every(term=>text.includes(term));
 return reports.flatMap(report=>{
  if(!needle)return [{report,match:'',order:0}];
  const seed=foldPlannerSearch(report.keyword);
  if(seed===needle)return [{report,match:'',order:0}];
  const related=(report.keywords??[]).map(keyword=>({keyword,label:foldPlannerSearch(keyword)}));
  const exact=related.find(row=>row.label===needle);
  if(exact)return [{report,match:exact.keyword,order:1}];
  if(matches(seed))return [{report,match:'',order:2}];
  const partial=related.find(row=>matches(row.label));
  return partial?[{report,match:partial.keyword,order:3}]:[];
 }).sort((a,b)=>a.order-b.order||b.report.readOn.localeCompare(a.report.readOn));
}
function drawPlannerLibrary(){
 const {busy,reports,query,message}=plannerLibrary,menu=$('#home-planner-saved-report');
 const results=filteredPlannerReports(reports??[],query);
 const search=$('#home-planner-library-query');
 if(search.value!==query)search.value=query;
 $('#home-planner-library-clear-query').hidden=!query;
 $('#home-planner-find-saved').disabled=busy;
 const matched=results.find(row=>row.report.id===plannerLibrary.selected)??results[0];
 const selected=matched?.report.id??'';
 if(plannerLibrary.selected!==selected){
  plannerLibrary.selected=selected;plannerLibrary.compareId='';plannerLibrary.comparison=null;
 }
 const hasSelection=!!selected;
 const key=results.map(({report})=>report.id).join('|');
 if(menu.dataset.reports!==key){
  menu.replaceChildren(...results.map(({report:{id,keyword,readOn,receivedAt,captureOrigin}})=>new Option(
   keyword+' · '+plannerReadLabel(readOn,receivedAt,captureOrigin),id)));
  menu.dataset.reports=key;
 }
 menu.value=selected;
 $('#home-planner-library-selection').hidden=!results.length;
 const empty=$('#home-planner-library-empty');
 empty.hidden=reports===null||!!results.length;
 empty.textContent=reports?.length?'Không tìm thấy báo cáo khớp từ khóa.':'Chưa có báo cáo đã lưu.';
 const count=$('#home-planner-library-count');
 count.hidden=!query.trim()||!reports?.length;
 count.textContent=count.hidden?'':results.length+' / '+reports.length+' báo cáo khớp';
 const match=$('#home-planner-library-match');
 match.hidden=!matched?.match;
 match.textContent=matched?.match?'Có cụm “'+matched.match+'” trong báo cáo.':'';
 const read=matched?.report;
 const discovery=$('#home-planner-library-discovery'),keywords=$('#home-planner-library-keywords');
 if(read){
  const focus=matched.match||(query&&read.keywords?.find(keyword=>foldPlannerSearch(keyword)===foldPlannerSearch(query)));
  const fragment=new URLSearchParams({plannerSaved:read.id});
  if(focus)fragment.set('keyword',focus);
  discovery.href='./discovery.html#'+fragment;
  const workbench=new URLSearchParams({savedPlanner:read.id,keyword:focus||read.keyword});
  keywords.href='./keyword-lab.html#'+workbench;
 }else{
  discovery.removeAttribute('href');
  keywords.removeAttribute('href');
 }
 const period=read?.periodStart&&read.periodEnd?[read.periodStart,read.periodEnd]:null;
 const today=new Date().toISOString().slice(0,10);
 const {endDate}=OpportunityCore.plannerPeriodDates(period);
 const timing=[period?'Kỳ dữ liệu '+period.join(' – '):'Chưa rõ kỳ dữ liệu',
  Lab.researchDatePast90(read?.readOn,today)?'Ngày đọc đã quá 90 ngày':'',
  Lab.researchDatePast90(endDate,today)?'Kỳ dữ liệu kết thúc quá 90 ngày trước':''];
 $('#home-planner-library-period').textContent=read?timing.filter(Boolean).join(' · '):'';
 $('#home-planner-library-status').textContent=message;
 $('#home-planner-library-status').hidden=!message;
 $('#home-planner-library').setAttribute('aria-busy',String(busy));
 menu.disabled=$('#home-planner-library-delete').disabled=busy||!hasSelection;
 const blocked=busy||homePlanner.running||homePlanner.importing;
 $('#home-planner-library-open').disabled=blocked||!hasSelection;
 $('#home-planner-library-refresh').disabled=busy;
 $('#home-planner-library-export').disabled=busy||!reports?.length;
 $('#home-planner-library-import').disabled=busy;
 const save=$('[data-action="homePlannerLibrary"][data-id="save"]');
 if(save)save.disabled=blocked;
 drawSavedPlannerComparison(reports??[],selected,blocked);
}
async function managePlannerLibrary(action,explicitId,bundle){
 const library=plannerLibrary,reading=activePlannerReport(),id=explicitId??library.selected;
 const query=library.query;
 const path='./api/planner-reports', byId=path+'/'+encodeURIComponent(id);
 if(library.busy||(['open','save','compare'].includes(action)&&(homePlanner.running||homePlanner.importing)))return;
 if((action==='save'&&!reading)||(['open','delete','compare'].includes(action)&&!id))return;
 const compareId=library.compareId;
 if(action==='compare'&&(!compareId||id===compareId))return;
 library.busy=true;library.message='Đang đọc thư viện…';drawHomePlanner();
 let savedMessage='',desiredSelection=library.selected;
 try{
  if(action==='export'){
   const today=new Date().toISOString().slice(0,10);
   const backup=OpportunityCore.readPlannerLibraryBundle(await api(path+'/transfer'),today);
   download('onelab-keyword-planner-'+today+'.json',JSON.stringify(backup,null,2),'application/json');
   library.message='Đã tải '+backup.reports.length+' báo cáo trong thư viện.';
   return;
  }
  if(action==='compare'){
   const [first,second]=await Promise.all([api(byId),api(path+'/'+encodeURIComponent(compareId))]);
   const result=OpportunityCore.compareSavedPlannerReports(first,second,new Date().toISOString().slice(0,10));
   const termIndex=Math.max(0,result.terms.findIndex(term=>foldPlannerSearch(term.keyword)===foldPlannerSearch(query)));
   const firstIsEarlier=first.capture.readOn===result.earlier.capture.readOn&&first.receivedAt===result.earlier.receivedAt;
   library.comparison={selected:id,compareId,result,termIndex,readingIds:firstIsEarlier?[id,compareId]:[compareId,id]};
   library.message='';
   drawHomePlanner();$('#home-planner-comparison-title')?.focus();
   return;
  }
  if(action==='open'){
   const {capture,receivedAt}=OpportunityCore.readPlannerWorkbench(await api(byId),new Date().toISOString().slice(0,10));
   storeHomePlannerReport(capture,receivedAt);
   const hint=query&&filteredPlannerReports(library.reports??[],query).find(({report})=>report.id===id)?.match;
   const needle=foldPlannerSearch(hint||query);
   const term=needle?capture.report.rows.findIndex(row=>foldPlannerSearch(row.keyword)===needle):-1;
   if(term>=0){
    plannerTermViews.set(activePlannerReport(),{index:term,open:true,focused:true});
    shownPlannerReports.delete($('#home-planner-result'));
   }
   const keyword=capture.report.keyword;
   homePlanner.seed=keyword;homePlanner.message='';library.message='Đã mở báo cáo đã lưu cho “'+keyword+'”.';
   const input=$('#home-planner-seed');if(input)input.value=keyword;
   drawHomePlanner();$(term>=0?'#home-planner-term':'#home-planner-result-title')?.focus();
   return;
  }
  if(action==='import'){
   const result=await api(path+'/transfer','POST',bundle);
   savedMessage='Đã nhập '+result.added+' báo cáo. Số dòng trùng '+result.duplicates+'.';
  }else if(action==='save'){
   const stored=await api(path,'POST',reading);
   desiredSelection=stored.id;
   savedMessage='Đã lưu báo cáo vào thư viện.';
  }else if(action==='delete'){
   await api(byId,'DELETE');
   library.reports=library.reports?.filter(row=>row.id!==id)??null;
   if(library.selected===id)library.selected=desiredSelection='';
   savedMessage='Đã xóa báo cáo khỏi thư viện.';
  }
  const {reports}=await api(path);
  library.reports=reports;
  library.selected=reports.some(row=>row.id===desiredSelection)?desiredSelection:'';
  library.message=savedMessage;
 }catch(error){
  if(action==='compare')library.comparison=null;
  const pairMessages={invalid_planner_pair:'Chọn hai báo cáo của cùng từ khóa gốc.',
   planner_pair_order_required:'Cần hai báo cáo có thứ tự đọc xác định. Với Batch Response, hãy chọn hai ngày đọc khác nhau.',
   planner_pair_series_required:'Cần số liệu theo tháng của ít nhất một cụm xuất hiện trong cả hai báo cáo.',
   planner_pair_no_overlap:'Chưa có tháng nào có số ở cả hai báo cáo.'};
  const problem=pairMessages[error.message]??(error.status===412?'OneLab trên máy đã mở phiên mới. Tải lại trang để dùng thư viện hiện tại.':
   error.status===401?'Đăng nhập workspace để dùng thư viện Keyword Planner.':
   error.status===409?(action==='import'?'Thư viện thiếu chỗ cho cả tệp. Xem lại số báo cáo đã lưu hoặc chọn tệp nhỏ hơn.':
    'Thư viện đã đủ '+OpportunityCore.plannerLibraryLimit+' báo cáo. Xóa một bản đã lưu nếu cần thêm báo cáo.'):
   error.status===404?'Báo cáo đã bị xóa. Bấm Làm mới thư viện để đọc lại danh sách.':
   'Chưa truy cập được thư viện Keyword Planner. Thử lại sau.');
  library.message=[savedMessage,problem].filter(Boolean).join(' ');
 }finally{library.busy=false;drawHomePlanner();}
}
async function previewPlannerLibraryImport(input){
 const file=input.files[0];input.value='';
 if(!file||plannerLibrary.busy)return;
 try{
  check(file.size>0&&file.size<=OpportunityCore.plannerLibraryBundleLimit,'Chọn tệp JSON thư viện Keyword Planner trong giới hạn dung lượng.');
  const raw=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
  const bundle=OpportunityCore.readPlannerLibraryBundle(raw,new Date().toISOString().slice(0,10));
  if(!input.isConnected||modal.open)return;
  if(!bundle.reports.length){plannerLibrary.message='Tệp chưa có báo cáo để nhập.';drawHomePlanner();return;}
  confirmDo('Nhập thư viện Keyword Planner?',
   'Tệp chứa '+bundle.reports.length+' báo cáo. OneLab thêm báo cáo mới và giữ bản đã lưu khi gặp báo cáo trùng.',()=>{
    check(!plannerLibrary.busy,'Thư viện đang xử lý yêu cầu khác. Thử lại sau.');
    return managePlannerLibrary('import',undefined,bundle);
   },'Nhập báo cáo');
 }catch(error){
  if(!input.isConnected)return;
  plannerLibrary.message=error.message.startsWith('Chọn tệp')?error.message:'Tệp thư viện không đúng định dạng hoặc ngày đọc không hợp lệ.';
  drawHomePlanner();
 }
}
async function importHomePlanner(form){
 const p=homePlanner;
 if(p.running||p.importing||plannerLibrary.busy)return;
 const file=form.elements.report.files[0],keyword=OpportunityCore.plannerQuery(form.elements.seed.value);
 const readOn=form.elements.readOn.value,scopeConfirmed=form.elements.scope.checked,pasted=form.elements.responseText.value;
 p.importing=true;p.message='';p.importMessage='Đang đọc báo cáo trên máy…';drawHomePlanner();
 let opened=false;
 try{
  const text=await PlannerResponse.capturedBatchText(file,pasted);
  const receivedAt=new Date().toISOString(),today=receivedAt.slice(0,10);
  const report=PlannerResponse.readCapturedBatch(text,{keyword,readOn,today,scopeConfirmed,includeKeyword:OpportunityCore.plannerPublicKeyword});
  const capture=OpportunityCore.plannerDiscoveryHandoff({...report,captureOrigin:OpportunityCore.plannerBatchOrigin},readOn,today);
  storeHomePlannerReport(capture,receivedAt);
  p.seed=keyword;p.message='Đã đọc Batch Response cho “'+keyword+'”.';p.importMessage='';opened=true;
  const seed=$('#home-planner-seed');if(seed)seed.value=keyword;
  form.reset();form.elements.seed.value=keyword;
 }catch(error){p.importMessage=error.message==='invalid_planner_evidence'?'Báo cáo Batch không khớp phạm vi hoặc kỳ đo.':error.message;}
 finally{p.importing=false;drawHomePlanner();}
 if(opened&&form.isConnected){$('#home-planner-batch').open=false;$('#home-planner-result-title')?.focus();}
}
async function homePlannerRequest(path,{keyword,method=keyword?'POST':'GET'}={}){
 const response=await fetch(path,{method,credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(keyword?35000:8500),
  ...(keyword?{headers:{'content-type':'application/json'},body:JSON.stringify({provider:'google_planner_web',keyword})}:{})});
 const data=await response.json();
 homePlannerWait.update(response.headers,data);
 const config=response.headers.get('x-onelab-planner-config');
 if(keyword&&config){
  homePlanner.config=config;
  homePlanner.health=response.headers.get('x-onelab-planner-status');
  homePlanner.verifiedAt=Lab.plannerVerificationTime(response.headers);
  if(config!=='loaded')homePlanner.enabled=false;
 }
 if(!response.ok)throw Object.assign(new Error(data.error),{data,localPlanner:!!config});
 return {response,data};
}
function showPlannerConnect(message){
 const target=$('#home-planner-connect-message');
 if(!target)return;
 target.textContent=message;
 target.hidden=false;
}
let plannerConnectTimer;
document.addEventListener('onelab-planner-connect-status',event=>{
 const status=event.detail;
 const messages={
  started:'Hoàn tất đăng nhập trong tab Google nếu được hỏi. OneLab sẽ tự kết nối khi vào được Keyword Planner.',
  searching:'OneLab đang chạy lượt tra đầu tiên để kết nối Google Ads…',
  installed:'Đã lưu phiên Google Ads. Anh có thể tra từ khóa ngay trong OneLab.',
  manual:'OneLab chưa mở được ô tra tự động. Trong tab Google, tra một cụm ở mục Khám phá từ khóa mới để hoàn tất kết nối.',
  retry:'Chưa lưu được phiên. Bấm Kết nối Google Ads để thử lại.',
  failed:'Chưa mở được kết nối. Kiểm tra tiện ích và mở OneLab ở cổng 4174.'
 };
 if(!Object.hasOwn(messages,status))return;
 clearTimeout(plannerConnectTimer);
 showPlannerConnect(messages[status]);
 if(status==='searching')plannerConnectTimer=setTimeout(()=>showPlannerConnect(messages.retry),25000);
 if(status==='installed')void checkHomePlanner({manual:true});
});
async function checkHomePlanner({manual=false,reload=false}={}){
 const p=homePlanner;
 if(!$('#home-planner')||p.checking||p.running||reload&&!p.config)return;
 p.checking=reload?'reload':'check';drawHomePlanner();
 try{
  const {response,data}=reload?await homePlannerRequest('./_local/planner/reload',{method:'POST'}):
   await homePlannerRequest('./api/research/capabilities');
  p.enabled=data.google_planner_web===true;
  p.config=response.headers.get('x-onelab-planner-config');
  p.verifiedAt=Lab.plannerVerificationTime(response.headers);
  const health=response.headers.get('x-onelab-planner-status');
  p.health=health??(!p.enabled||reload||manual&&p.health==='rejected'?null:p.health);
  if(reload)p.message=p.health==='rejected'?'Tệp vừa nạp vẫn là phiên bị Google từ chối. Hãy lưu một tệp phiên mới.':
   p.enabled?'Đã nạp lại tệp phiên. Bấm Tra Google Ads để kiểm chứng.':'Chưa nạp được phiên Google Ads. Xem trạng thái kết nối bên trên.';
  p.error=false;
 }catch{
  p.enabled=false;p.error=true;
  if(reload)p.message='Chưa đọc lại được tệp phiên từ OneLab trên máy.';
 }
 finally{p.checked=true;p.checking=false;drawHomePlanner();}
}
async function installHomePlanner(form,lookup){
 const p=homePlanner;
 if(!globalThis.OneLabLocalWorkspace||p.running||p.importing||plannerLibrary.busy||p.checking||lookup&&!OpportunityCore.plannerQuery(p.seed))return;
 const command=form.querySelector('#home-planner-command').value.trim();
 const capture=command?new Blob([command]):form.querySelector('#home-planner-curl').files[0];
 if(!capture)return;
 if(!capture.size||capture.size>(command?45000:90002)){
  p.installMessage='Dán một lệnh cURL hoặc chọn một tệp cURL có dung lượng hợp lệ.';drawHomePlanner();return;
 }
 p.checking='install';p.installMessage='';drawHomePlanner();
 let installed=false;
 try{
  const response=await fetch('./_local/planner/install',{method:'POST',mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',
   headers:{...workspaceHeaders(globalThis.OneLabLocalWorkspace),'Content-Type':'application/octet-stream'},body:capture,signal:AbortSignal.timeout(12000)});
  const data=await response.json();
  if(!response.ok){
   p.installMessage=Object.hasOwn(Lab.plannerFileGuide,data.error)?Lab.plannerFileGuide[data.error]:({
    invalid_target:'Đường dẫn tệp phiên hiện tại cần trỏ đến một tệp thường.',
    install_failed:'Không ghi được tệp phiên. Kiểm tra quyền ghi của thư mục dữ liệu OneLab.',
    workspace_instance_changed:'Phiên OneLab trên máy đã đổi. Tải lại trang rồi nhập lại lệnh cURL.'
   })[data.error]||'Chưa cài được tệp phiên Google.';
   return;
  }
  p.enabled=data.google_planner_web===true;
  p.config=response.headers.get('x-onelab-planner-config');
  p.health=response.headers.get('x-onelab-planner-status');
  p.verifiedAt=Lab.plannerVerificationTime(response.headers);
  p.checked=true;p.error=false;p.message='';
  homePlannerWait.update(response.headers,data);
  p.installMessage=p.health==='rejected'?'Google đã từ chối phiên này. Dùng lệnh cURL từ lượt tra mới.':
   p.enabled?'Đã lưu phiên trên máy. Bấm Tra Google Ads để xác nhận phiên.':'Xem trạng thái kết nối bên trên.';
  installed=p.enabled&&p.health!=='rejected';
  form.reset();
 }catch{p.installMessage='Chưa kết nối được OneLab trên máy để lưu phiên.';}
 finally{p.checking=false;drawHomePlanner();}
 if(lookup&&installed){
  if(homePlannerWait.active()){
   p.installMessage='Đã lưu phiên. Chờ hết thời gian giới hạn ở ô tra cứu rồi thử lại.';drawHomePlanner();return;
  }
  p.installMessage='Đã lưu phiên. Đang tra từ khóa với Google…';
  const verified=await queryHomePlanner();
  p.installMessage=verified?'Đã lưu phiên và nhận phản hồi từ Google.':p.health==='rejected'?
   'Google đã từ chối phiên vừa lưu. Dùng lệnh cURL từ lượt tra mới.':'Đã lưu phiên. Xem kết quả xác minh ở ô tra cứu.';
  drawHomePlanner();
 }
}
async function queryHomePlanner(){
 const p=homePlanner,q=OpportunityCore.plannerQuery(p.seed);
 if(p.running||p.importing||plannerLibrary.busy||p.checking||!p.enabled||p.health==='rejected'||homePlannerWait.active())return;
 if(!q){p.message='Nhập một cụm từ tiếng Anh từ 2 đến 80 ký tự. Không dùng dữ liệu cá nhân.';drawHomePlanner();return;}
 p.running=true;p.failedKeyword='';p.message='Đang đọc Keyword Planner…';drawHomePlanner();
 try{
  const {data,response}=await homePlannerRequest('./api/research/query',{keyword:q});
  const receivedAt=new Date().toISOString(),readOn=receivedAt.slice(0,10);
  const report=OpportunityCore.plannerReport(data,q,readOn);
  if(!response.headers.has('x-onelab-planner-config'))p.health='accepted';
  if(!report.rows.length){p.failedKeyword=q;p.message='Google không trả dòng gợi ý cho “'+q+'”.';return true;}
  const capture=OpportunityCore.plannerDiscoveryHandoff(report,readOn,readOn);
  storeHomePlannerReport(capture,receivedAt);
  p.message='Đã đọc báo cáo cho “'+q+'”.';
  return true;
 }catch(error){
  p.failedKeyword=q;
  const code=error.data?.error;
  if(code==='provider_auth_failed'&&!error.localPlanner)p.health='rejected';
  if(code==='provider_not_configured')p.enabled=false;
  p.message=code==='rate_limited'&&homePlannerWait.active()?'':Lab.researchRetryMessage(error.data)||({
   provider_auth_failed:p.config?'Google đã từ chối phiên. Cài phiên mới để tiếp tục.':'Google đã từ chối phiên. Mở cấu hình để cập nhật.',
   provider_not_configured:'Chưa kết nối Keyword Planner.',provider_invalid_response:'Phản hồi không khớp định dạng báo cáo Keyword Planner. Anh có thể nhập Batch Response đã có.',
   provider_timeout:'Google chưa trả kết quả trong thời gian chờ.',invalid_query:'Từ khóa không đúng định dạng.',
   provider_quota:'Google đã giới hạn lượt tra.',
   provider_unavailable:'Keyword Planner tạm thời không khả dụng. Anh có thể thử lại sau.'
  })[code]||(error.name==='TimeoutError'?'Đã hết thời gian chờ Google.':'Chưa đọc được báo cáo Keyword Planner.');
 }finally{p.running=false;drawHomePlanner();}
}
function welcome(){
 return `<section class="launch">
 <article>
 <div class="overline">HỒ SƠ THỊ TRƯỜNG  /  MỸ  ·  12.2026</div>
 <h1>Chọn một sản phẩm<br>để thử bán.</h1>
 <p>So sánh ba ứng viên bằng nguồn công khai. Ưu tiên kiểm chứng bộ đôi charm thêu: người mua có chọn một bộ cho hai người thay vì hai kit rời?</p>
 <div class="tools">${btn('pilot','Nạp hồ sơ ứng viên US','primary','','go')}${btn('start','Tự thêm SKU','ghost','','plus')}</div>
 <small>Hồ sơ nghiên cứu. Chưa xác nhận doanh số hoặc giá vốn.</small><div class="tools"><a class="ghost btn" href="./discovery.html">Tìm sản phẩm từ một ngách</a><a class="ghost btn" href="./keyword-lab.html">Keyword Lab</a><a class="ghost btn" href="./marketing-lab.html">Góc bán &amp; trang sản phẩm</a>${goto('board','Bàn điều hành','ghost')}</div></article>
 <svg class="sewing" aria-hidden="true" viewBox="0 0 360 295" fill="none">
 <defs><pattern id="cloth" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 5h10M5 0v10" stroke="#d9e1ce" stroke-width="1.7"/></pattern>
 <g id="patch"><path d="M0 -82v42" stroke="#fdd58c" stroke-width="7"/><circle cy="-90" r="15" stroke="#fdd58c" stroke-width="5"/>
 <rect x="-60" y="-47" width="120" height="120" rx="21" fill="#fbf7e8" stroke="#fff4d9" stroke-width="5"/><rect x="-60" y="-47" width="120" height="120" rx="21" fill="url(#cloth)"/>
 <rect x="-51" y="-38" width="102" height="102" rx="14" stroke="#64897b" stroke-width="2" stroke-dasharray="6 4"/></g></defs>
 <path d="M34 120C-10 26 122 -2 199 26S357 70 314 198S155 248 241 212S322 294 108 278" stroke="#aed5aa" stroke-width="2" stroke-dasharray="5 7"/>
 <g transform="translate(108,137)rotate(-16)"><use href="#patch"/>
 <path fill="#ec825f" d="M-34 -8h9v-9h17v9H8v-9h17v9h9v26h-9v9h-9v9H7v9H-7v-9h-9v-9h-9v-9h-9Z"/></g>
 <g transform="translate(232,169)rotate(14)"><use href="#patch"/>
 <path fill="#246f57" d="M-10 -25H10v18h10V3h18v20H20v10H10v18H-10V33h-10V23h-18V3h18V-7h10Z"/>
 <rect x="-10" y="3" width="20" height="20" fill="#ffc66c"/></g>
 </svg></section>
 ${homePlannerCard()}
 <div class="row"><h2>Ba giả thuyết để kiểm chứng</h2>${trends}</div>
 <div class="columns starter">${[
  ['Kit thêu hai charm','Thử nhu cầu mua theo cặp. Đối chiếu giao dịch và chi phí từng bộ.'],
  ['Kit vá denim','Quay thử một vết rách thật. Đối chiếu bộ vá với vật tư mua rời.'],
  ['Giá đỡ mahjong','Kiểm kích thước dùng được với từng bộ quân và giá giao đến Mỹ.']
 ].map(([name,desc],i)=>`<article class="card"><small>0${i+1}</small><h2>${name}</h2><p>${desc}</p></article>`).join('')}</div>
 <div class="row"><p>Đã có dữ liệu? Không tự nhập dữ liệu trình duyệt cũ.</p><div class="tools">${localBackupButton()}${btn('restore','Nhập JSON','soft')}${btn('raw','Tải bản V1','text')}${btn('demo','Xem bản mô phỏng','text')}</div></div>`;
}
function render(){
 if(mode==='loading')return;
 const p=active(),onBoard=page==='board';
 document.title=(p||onBoard?pages[page]:'Bắt đầu')+' · OneLab';
 document.body.classList.toggle('welcome',!p);
 const status=`<strong id="sync" aria-live="polite">${titleSync()}</strong>`;
 if(!p){
  closeMenu();
  $('#sidebar').innerHTML='';
  $('#top').innerHTML=brand+`<div class="tools">${status}${onBoard?goto('home','Bắt đầu','text'):badge('US · USD','market')}</div>`;
  $('#content').innerHTML=opportunityBanner()+pendingCreativeBanner()+(onBoard?board():welcome());syncUI();drawHomePlanner();
  if(!homePlanner.checked)void checkHomePlanner();
  return;
 }
 const focusedMenuButton=$('#sidebar').contains(document.activeElement)?document.activeElement.dataset:null;
 $('#sidebar').innerHTML=brand+`<button type="button" class="mobile text sidebar-close" data-action="closeMenu" data-id="">${icon('x')}Đóng menu</button>
 <nav aria-label="Các màn hình">${navLink('board')}${navLink('home')}<small>SẢN PHẨM</small>${['search','box','store'].map(navLink).join('')}<small>VẬN HÀNH</small>${['video','chart','truck','wallet'].map(navLink).join('')}</nav>
 <div class="space"></div>${navLink('data')}<div class="connection">${status}<br><span>Shopify · nhập thủ công</span></div>`;
 $('#top').innerHTML=`<div class="tools"><button type="button" id="open-menu" class="mobile" data-action="menu" aria-controls="sidebar" aria-expanded="false">Menu</button>${onBoard?goto('home','SKU đang xem','text'):
  `<div class="picker"><span>SKU</span><select aria-label="Chọn sản phẩm" id="current">${state.products.map(x=>`<option value="${esc(x.id)}" ${p.id===x.id?'selected':''}>${state.nominee===x.id?'★ ':''}${esc(x.name)}</option>`).join('')}</select></div>`}</div>
 <div class="tools">${badge('US · USD','market')}${state.demo?badge('Mẫu','amber'):''}${state.demo?btn('start','Bắt đầu','primary'):btn('new','Thêm SKU','primary','','plus')}</div>`;
 const nominated=state.products.find(x=>x.id===state.nominee);
 const focus=!onBoard&&nominated&&p!==nominated?`<div class="row hint"><span>Đang xem ${esc(p.sku)}. Ưu tiên bán: <b>${esc(nominated.sku)}</b>.</span>${btn('focus','Về SKU ưu tiên','text',nominated.id,'go')}</div>`:'';
 $('#content').innerHTML=focus+opportunityBanner()+pendingCreativeBanner(p)+({board,home,search,box,store,video,chart,truck,wallet,data}[page])(p);
 syncMenu();
 if(document.body.classList.contains('menu'))focusMenu(focusedMenuButton);
 syncUI();drawHomePlanner();
 if(!homePlanner.checked)void checkHomePlanner();
}
function stageList(p,f){
 const done=f.stages.filter(s=>s.ok).length;
 const steps=f.stages.map((s,i)=>`<button type="button" class="stage ${s.ok?'cleared':s===f.next?'now':''}" data-action="nav" data-id="${s.page}">
 <i>${s.ok?icon('check'):String(i+1).padStart(2,'0')}</i><span>${s.name}</span>${icon('go')}</button>`).join('');
 return card('Lộ trình '+p.sku,bar(done*10)+`<div class="stages">${steps}</div>`,badge(done+'/10 mốc'));
}
function decision(p){
 if(p.id===state.nominee)return btn('nominate','Bỏ ưu tiên','text',p.id);
 return btn('nominate','Chọn làm SKU ưu tiên','primary',p.id,'check');
}
function actionPanel(p,f){
 const task=Lab.workspaceTask(state,p,f),urgent=task.urgent;
 const next=urgent?task.next:f.next;
 const reason=urgent&&task.delivery?'':next?.why||(!urgent?'Rà soát trần CAC và rủi ro trước khi quyết định.':'');
 const alerts=urgent?workspaceTaskBadges(task):'';
 const action=urgent?btn('openWorkspaceTask','Mở '+next.name,'primary',p.id,'go'):
  next===f.stages[1]?decision(p):goto(next?.page||'wallet','Tiếp tục','primary');
 return `<section class="action-panel${urgent?' action-panel--attention':''}" aria-labelledby="home-action-title">
 <div><div class="overline">${urgent?'CẦN XỬ LÝ':next?'BƯỚC TIẾP THEO':'ĐÃ QUA 10 MỐC'} · ${esc(p.sku)}</div>
 <h2 id="home-action-title">${esc(next?.name||'Đánh giá ngân sách thử nhỏ')}</h2>
 ${alerts?`<div class="tools">${alerts}</div>`:''}
 ${reason?`<p>${esc(reason)}</p>`:''}</div>${action}</section>`;
}

const overviewDate=value=>value?value.split('-').reverse().join('/'):'—';
const axisUsd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2});
const overviewMonth=key=>Number(key.slice(0,4))*12+Number(key.slice(5,7))-1;
const calendarDayMs=86400000;
const calendarShift=(date,days)=>new Date(Date.parse(date)+days*calendarDayMs).toISOString().split('T')[0];
const rangeDays=({from,to})=>(Date.parse(to)-Date.parse(from))/calendarDayMs+1;
function overviewRange(previous=false){
 if(overviewPeriod==='all')return null;
 const range=overviewPeriod==='custom'?overviewCustom:{from:day(1-Number(overviewPeriod)),to:day()};
 if(!overviewRangeValid(range))return null;
 if(!previous)return range;
 const days=rangeDays(range),from=calendarShift(range.from,-days);
 return Lab.validDate(from)?{from,to:calendarShift(range.from,-1)}:null;
}
function overviewRangeValid(range){
 return range&&Lab.validDate(range.from)&&Lab.validDate(range.to)&&range.from<=range.to&&range.to<=day();
}
const rowsInRange=(rows,{from,to})=>rows.filter(row=>row.date>=from&&row.date<=to);
function overviewPerformance(rows){
 const range=overviewRange(),dayCount=range?rangeDays(range):null,daily=dayCount!==null&&dayCount<=90;
 const {from,to}=range??{};
 const report=Lab.reconcileMetrics(range?rowsInRange(rows,range):rows);
 const dates=[...new Set(report.primary.map(row=>row.date))].sort();
 const groups=new Map();
 for(const row of report.primary){
  const key=daily?row.date:row.date.slice(0,7);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(row);
 }
 const keys=daily?Array.from({length:dayCount},(_,i)=>calendarShift(from,i)):[...groups.keys()].sort();
 const monthStart=from?.slice(0,7)??keys[0],monthEnd=to?.slice(0,7)??keys.at(-1);
 const offset=daily||!monthStart?0:overviewMonth(monthStart);
 const slots=daily?keys.length:monthEnd?overviewMonth(monthEnd)-offset+1:0;
 const points=keys.map((key,i)=>({key,index:daily?i:overviewMonth(key)-offset,
  value:groups.has(key)?aggregate(groups.get(key)):null}));
 return {daily,dayCount,from:from??dates[0],to:to??dates.at(-1),dates,report,points,slots};
}
function overviewTrend({daily,points,slots}){
 const measure=overviewMeasure,name=overviewMeasures[measure];
 const values=points.flatMap(point=>point.value?[point.value[measure]]:[]);
 if(!values.length)return empty('Chưa có báo cáo trong kỳ này.');
 const lo=Math.min(0,...values),hi=Math.max(0,...values),rawStep=(hi-lo||1)/4;
 const power=10**Math.floor(Math.log10(rawStep));
 const step=Math.max(.01,[1,2,2.5,5,10].find(n=>n*power>=rawStep)*power);
 const bottom=Math.floor(lo/step),top=Math.max(bottom+1,Math.ceil(hi/step));
 const y=value=>174-(value/step-bottom)/(top-bottom)*148;
 const zero=y(0),slot=452/slots,width=Math.min(44,slot*.62);
 const x=i=>70+(i+.5)*slot;
 const ticks=Array.from({length:top-bottom+1},(_,i)=>i+bottom);
 const minLabelGap=daily&&points.length===7?59:85;
 const periodWord=daily?'ngày':'tháng';
 let lastLabel=-Infinity;
 return `<svg role="img" class="graph" viewBox="0 0 540 208" aria-label="${name} theo ${periodWord}. Cột dưới đường 0 là giá trị âm. Khoảng trống là ${periodWord} thiếu báo cáo.">
 ${ticks.map(t=>`<path d="M70 ${y(t*step)}H522" stroke="${t===0?'#748981':'#e4ebe8'}"/>
 <text x="65" text-anchor="end" y="${y(t*step)+4}">${axisUsd.format(t*step)}</text>`).join('')}
 ${points.map(({key,index,value},i)=>{
  const cx=x(index),end=x(points.at(-1).index);
  const mark=i===0||i===points.length-1||cx-lastLabel>=minLabelGap&&end-cx>=minLabelGap;
  if(mark)lastLabel=cx;
  const dateLabel=mark?`<text x="${cx}" text-anchor="${i===0&&cx<96?'start':i===points.length-1&&cx>500?'end':'middle'}"
   y="195">${daily?date(key):key.slice(5)+'/'+key.slice(0,4)}</text>`:'';
  if(!value)return dateLabel;
  const amount=value[measure],title=`<title>${daily?overviewDate(key):key} · ${usd(amount)}</title>`;
  return dateLabel+(amount===0?`<circle cx="${cx}" cy="${zero}" r="${Math.min(3.2,slot/3)}" fill="#14765f">${title}</circle>`:
   `<rect x="${cx-width/2}" y="${Math.min(zero,y(amount))}" width="${width}" height="${Math.abs(y(amount)-zero)}"
    fill="${amount<0?'#ad493b':'#268771'}" rx="2">${title}</rect>`);
 }).join('')}</svg>`;
}
function overviewComparison(rows,{report,from,to,dayCount:days},previous,open){
 const {after,before,complete,delta}=Lab.compareMetricPeriods(report,Lab.reconcileMetrics(rowsInRange(rows,previous)),days);
 const issues=[];
 if(!complete)issues.push('Cần có báo cáo đủ '+days+' ngày ở cả hai kỳ để tính chênh lệch.');
 if(after.conflict||before.conflict)issues.push('Có nhóm chi tiết vượt dòng tổng. Đối soát nhóm này trước khi đọc chênh lệch.');
 const signed=(value,format)=>value===null?'—':(value>0?'+':'')+format(value);
 const amount=(summary,key,format)=>summary.totals?format(summary.totals[key]):'—';
 const pp=value=>value.toFixed(1)+' điểm %';
 const totals=[
  ['Doanh thu thuần','net',usd,usd],['Lãi đóng góp','profit',usd,usd],
  ['Đơn báo cáo','orders',String,String],['Đơn / phiên','cvr',pct,pp]
 ].map(([label,key,format,difference])=>[label,amount(before,key,format),amount(after,key,format),
  delta?signed(key==='cvr'&&delta.cvr!==null?Math.round(delta.cvr*1000)/10:delta[key],difference):'—']);
 const dates=range=>overviewDate(range.from)+' – '+overviewDate(range.to);
 return `<details class="overview-comparison" id="overview-comparison"${open?' open':''}>
  <summary>So với kỳ trước</summary>
  <p class="note">Kỳ trước · ${dates(previous)} · ${before.days}/${days} ngày có báo cáo</p>
  <p class="note">Kỳ này · ${dates({from,to})} · ${after.days}/${days} ngày có báo cáo</p>
  ${issues.length?tip(issues.join(' ')):''}
  ${table(['Chỉ số','Kỳ trước','Kỳ này','Chênh lệch'],totals)}
  <div class="tools">${btn('openOverviewMetrics','Mở kỳ trước trong Đo lường','text','previous','go')}</div>
 </details>`;
}
function overviewReading(p,compareOpen=false){
 if(overviewPeriod==='custom'&&!overviewRange())return '<p role="status">Chọn hai ngày hợp lệ, từ ngày đầu đến hết ngày cuối. Ngày cuối không được sau hôm nay.</p>';
 const period=overviewPerformance(p.metrics),{daily,dayCount,from,to,dates,report,points,slots}=period;
 const count=report.primary.length,a=aggregate(report.primary);
 const periodWord=daily?'ngày':'tháng';
 const missing=dayCount===null?slots-points.length:dayCount-dates.length;
 const missingUnit=dayCount===null?'tháng':'ngày';
 const coverage=from&&to?overviewDate(from)+' – '+overviewDate(to):'Chưa ghi ngày báo cáo';
 const coverageNote=coverage+' · '+dates.length+' ngày có báo cáo'+(missing?' · '+missing+' '+missingUnit+' thiếu báo cáo':'');
 const rollupIssue=report.rollups.some(group=>group.exceeded.length);
 const previous=overviewRange(true);
 return `<p class="note" id="overview-coverage" role="status">${esc(coverageNote)}</p>
 ${rollupIssue?tip('Có nhóm chi tiết vượt dòng tổng trong kỳ này. Chỉ số dùng dòng tổng của nhóm.'):''}
 <div class="kpis">
  ${kpi('Doanh thu thuần',count?usd(a.net):'—',count?a.orders+' đơn đã thu':'Chưa ghi số liệu')}
  ${kpi('Lãi đóng góp',count?usd(a.profit):'—','Sau chi phí biến đổi, nội dung và ads',a.profit<0?'loss':'')}
  ${kpi('Đơn / phiên',pct(a.cvr),count?a.sessions+' phiên vào cửa hàng':'Chưa ghi số liệu')}
  ${kpi('Tiền hoàn',count?usd(a.refunds):'—','Theo báo cáo marketing')}
 </div>
 ${previous?overviewComparison(p.metrics,period,previous,compareOpen):''}
 <div class="overview-analysis">
  <section aria-labelledby="overview-trend-title">
   <h3 id="overview-trend-title">${overviewMeasures[overviewMeasure]} theo ${periodWord}</h3>${overviewTrend(period)}
   ${count?`<details><summary>Xem số theo ${periodWord}</summary>${table([daily?'Ngày':'Tháng','Thuần','Lãi đóng góp'],
    points.map(({key,value})=>[daily?overviewDate(key):key,usd(value?.net??null),usd(value?.profit??null)]))}</details>`:''}
  </section>
  <section aria-labelledby="overview-source-title"><h3 id="overview-source-title">Hiệu quả theo nguồn</h3>
   ${byGroup(report.primary,r=>mediumNames[r.medium])}</section>
 </div>`;
}

function gateBody(f){
 const g=f.g;
 const rules=[...g.rules,['Chỉ một SKU ưu tiên, đã sàng lọc và kiểm mẫu',f.ready],['Trang bán thật, đủ 12 clip và đối soát UTM',f.stages.slice(5,8).every(s=>s.ok)],['Đơn giao có thu tiền, đã đối soát',f.stages[8].ok]];
 const n=rules.filter(r=>r[1]).length;
 return `<div class="row"><b>${n}/${rules.length} điều kiện</b>${badge(state.demo?'Mẫu · không chạy ads':f.pass?'Có thể thử nhỏ':'Chưa chạy ads',f.pass?'green':'amber')}</div>${bar(n/rules.length*100)}<div class="conditions">${rules.map(([s,b])=>`<div class="${b?'ok':''}"><i>${b?icon('check'):''}</i>${esc(s)}</div>`).join('')}</div>`;
}
function home(p){
 const f=workflow(state,p);
 const pending=p.orders.filter(r=>[0,1,2,4,7].includes(statusList.indexOf(r.status))).length;
 return lead(p.name,p.id===state.nominee?'SKU ưu tiên · '+p.sku:'Ứng viên · '+p.sku,decision(p))+
 actionPanel(p,f)+
 homePlannerCard()+
 `<section class="card overview-performance" aria-labelledby="overview-title">
  <div class="row head"><h2 id="overview-title">Hiệu quả SKU</h2>
   <div class="tools"><label class="overview-period">Kỳ báo cáo <select id="overview-period">
    ${Object.entries(overviewPeriods).map(([key,label])=>`<option value="${key}"${overviewPeriod===key?' selected':''}>${label}</option>`).join('')}
   </select></label><label class="overview-period">Biểu đồ <select id="overview-measure">
    ${Object.entries(overviewMeasures).map(([key,label])=>`<option value="${key}"${overviewMeasure===key?' selected':''}>${label}</option>`).join('')}
   </select></label></div>
  </div>
  <div class="overview-custom" id="overview-custom"${overviewPeriod==='custom'?'':' hidden'}>
   <label>Từ ngày <input id="overview-from" type="date" max="${day()}" value="${esc(overviewCustom?.from)}"></label>
   <label>Đến hết ngày <input id="overview-to" type="date" max="${day()}" value="${esc(overviewCustom?.to)}"></label>
  </div>
  <div id="overview-reading">${overviewReading(p)}</div>
  <div class="tools overview-actions">${[
   ['openOverviewMetrics','Mở Đo lường'],['openOverviewOrders','Mở sổ đơn theo kỳ'],['openOverviewReconciliation','Đối soát cùng kỳ']
  ].map(([action,label])=>`<button type="button" class="soft" data-action="${action}" ${overviewPeriod==='custom'&&!overviewRange()?'disabled':''}>${label}</button>`).join('')}</div>
 </section>
 <div class="split"><div class="stack">${stageList(p,f)}</div>
 <div class="stack">${card('Sổ đơn',`<p><strong>${pending}</strong> đơn cần theo dõi · ${f.delayed} đơn trễ hẹn</p>`,goto('truck','Mở sổ đơn','text'))}
 ${card('Điều kiện thử quảng cáo',gateBody(f)+goto('wallet','Xem cách tính','text'))}</div></div>`;
}
const boardCaseLabels={
 research:['Cần nghiên cứu',''],sample:['Cần kiểm chứng','amber'],
 organic:['Có thể thử organic nhỏ','green'],stop:['Dừng hoặc sửa giả thuyết','redtag']
};
const boardReadTime=new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
function boardCaseStatus(){
 if(state.demo)return 'Hồ sơ riêng hiện khi anh mở workspace.';
 if(mode!=='cloud')return 'Cần kết nối workspace để đọc hồ sơ.';
 if(boardCases.busy)return 'Đang đọc hồ sơ đã lưu…';
 if(boardCases.error)return boardCases.readAt?'Chưa làm mới được. Đang xem bản đọc lúc '+boardReadTime.format(boardCases.readAt)+'.':'Chưa đọc được danh sách hồ sơ.';
 return boardCases.readAt?'Đã đọc lúc '+boardReadTime.format(boardCases.readAt)+'.':'';
}
function boardCaseRows(){
 if(state.demo||mode!=='cloud'||boardCases.rows===null)return '';
 const links=new Map(state.products.filter(p=>p.opportunity).map(p=>[p.opportunity.id,p]));
 return boardCases.rows.length?`<div class="board-cases">${boardCases.rows.map(c=>{
  const p=links.get(c.id),[label,tone]=boardCaseLabels[c.state];
  const linked=p?' · '+p.sku+(p.opportunity.revision!==c.revision?' dùng bản '+p.opportunity.revision:''):'';
  const planner=boardPlannerNotice(p,c);
  const discovery=boardDiscoveryNotice(p,c);
  const retail=boardRetailNotice(p,c);
  return `<article class="board-case"><div class="row">${badge(label,tone)}<small><time datetime="${esc(c.updatedAt)}">${esc(c.updatedAt.slice(0,10))}</time></small></div>
   <h3><a href="${opportunityHref(c)}">${esc(c.title)}</a></h3><p>Bản ${c.revision}${esc(linked)}</p>
   ${planner?`<div class="tools board-planner-notice">${badge(planner,'amber')}${btn('boardOpportunityPlanner','Đối chiếu Planner','text',p.id)}</div>`:''}
   ${discovery?`<div class="tools board-planner-notice">${badge(discovery,'amber')}${btn('boardOpportunityDiscovery','Đối chiếu Discovery','text',p.id)}</div>`:''}
   ${retail?`<div class="tools board-planner-notice">${badge(retail,'amber')}${btn('boardOpportunityRetail','Đối chiếu giá chào bán','text',p.id)}</div>`:''}</article>`;
 }).join('')}</div>`:empty('Chưa có hồ sơ cơ hội đã lưu.');
}
function boardPlannerNotice(p,c){
 if(!p||!Object.hasOwn(c,'plannerEvidence'))return '';
 try{
  const {changed,next}=Lab.opportunityPlannerUpdate(p,{...c,data:{market:'US',plannerEvidence:c.plannerEvidence}});
  if(changed)return next.evidence?'Có ghi nhận Planner mới':'Hồ sơ gốc đã bỏ ghi nhận Planner';
 }catch{/* The SKU can still be opened to review the saved source. */}
 return '';
}
function boardDiscoveryNotice(p,c){
 if(!p||!Object.hasOwn(c,'discoveryDigest')||c.archivedAt||c.revision<(p.opportunityDiscovery?.revision??p.opportunity.revision))return '';
 const evidence=p.opportunityDiscovery?.evidence;
 const saved=evidence?boardDiscoveryKeys.get(evidence):null;
 if(saved===undefined||saved===c.discoveryDigest)return '';
 return c.discoveryDigest?'Báo cáo Discovery đã thay đổi':'Hồ sơ gốc đã bỏ báo cáo Discovery';
}
function boardRetailNotice(p,c){
 if(!p||!Object.hasOwn(c,'retailDigest')||c.archivedAt||c.revision<(p.opportunityRetail?.revision??p.opportunity.revision))return '';
 const rows=p.opportunityRetail?.rows;
 const saved=rows?.length?boardRetailKeys.get(rows):null;
 if(saved===undefined||saved===c.retailDigest)return '';
 if(!c.retailDigest)return 'Hồ sơ gốc đã bỏ giá chào bán';
 return saved?'Ghi nhận giá chào bán đã thay đổi':'Có ghi nhận giá chào bán mới';
}
function syncBoardCases(updateRows=false){
 const panel=$('#board-cases-panel');if(!panel)return;
 $('#board-case-status').textContent=boardCaseStatus();
 if(updateRows){
  $('#board-case-rows').innerHTML=boardCaseRows();
  const filter=document.activeElement?.matches('[data-action="filterBoard"]')?document.activeElement.dataset.id:null;
  drawBoardOperations();
  if(filter)$(`.board-filters [data-id="${filter}"]`)?.focus({preventScroll:true});
 }
 const button=panel.querySelector('[data-action="refreshBoardCases"]');
 if(button)button.disabled=boardCases.busy;
 syncBoardSample();
}
async function readBoardCases(){
 const data=await api('./api/opportunities?include=research');
 const validDigest=digest=>digest===null||typeof digest==='string'&&/^[0-9a-f]{64}$/.test(digest);
 const olderLinked=data?.linkedCases??[];
 const validCase=c=>
  Lab.opportunitySource({id:c?.id,revision:c?.revision})&&typeof c.title==='string'&&
  typeof c.updatedAt==='string'&&Number.isFinite(Date.parse(c.updatedAt))&&Object.hasOwn(boardCaseLabels,c.state)&&
  (c.archivedAt==null||typeof c.archivedAt==='string'&&Number.isFinite(Date.parse(c.archivedAt)))&&
  validDigest(c.discoveryDigest)&&(!Object.hasOwn(c,'retailDigest')||validDigest(c.retailDigest));
 check(Array.isArray(data?.cases)&&data.cases.length<=30&&data.cases.every(validCase)&&
  Array.isArray(olderLinked)&&olderLinked.length<=250&&olderLinked.every(validCase));
 const linked=new Map([...data.cases,...olderLinked].map(c=>[c.id,c]));
 const products=state.products.filter(p=>linked.has(p.opportunity?.id));
 const reports=products.map(p=>p.opportunityDiscovery?.evidence).filter(evidence=>evidence&&!boardDiscoveryKeys.has(evidence));
 const prices=products.map(p=>p.opportunityRetail?.rows).filter(rows=>rows?.length&&!boardRetailKeys.has(rows));
 await Promise.allSettled([
  ...reports.map(async evidence=>boardDiscoveryKeys.set(evidence,await OpportunityCore.discoveryEvidenceDigest(evidence))),
  ...prices.map(async rows=>boardRetailKeys.set(rows,await OpportunityCore.retailComparisonDigest(rows)))
 ]);
 boardCases.rows=data.cases;boardCases.linked=linked;boardCases.readAt=Date.now();
}
async function readBoardSample(){
 const data=await api('./api/opportunities/sample-decision'),decision=data?.decision;
 check(decision===null||decision&&Number.isSafeInteger(decision.revision)&&decision.revision>0&&
  typeof decision.reason==='string'&&typeof decision.updatedAt==='string'&&Number.isFinite(Date.parse(decision.updatedAt))&&
  (decision.status==='none'?decision.target===null:['selected','stale'].includes(decision.status)&&
   Lab.opportunitySource({id:decision.target?.id,revision:decision.target?.revision})&&typeof decision.target.title==='string'));
 boardSample.decision=decision;boardSample.readAt=Date.now();
}
async function refreshBoardCases(){
 if(page!=='board'||mode!=='cloud'||state.demo||boardCases.busy)return;
 boardCases.busy=true;boardCases.error=false;syncBoardCases();
 const [cases,sample]=await Promise.allSettled([readBoardCases(),readBoardSample()]);
 boardCases.error=cases.status==='rejected';
 boardSample.error=sample.status==='rejected';
 boardCases.busy=false;syncBoardCases(!boardCases.error);
}
const sampleDecisionHref='./opportunity.html#op-sample-decision';
function sampleBoardStatus(){
 if(boardCases.busy)return 'Đang đọc quyết định kiểm mẫu…';
 if(boardSample.error)return boardSample.readAt?'Chưa làm mới được quyết định. Đang xem bản đọc lúc '+boardReadTime.format(boardSample.readAt)+'.':
  'Chưa đọc được quyết định kiểm mẫu.';
 return '';
}
function boardSampleBody(){
 const decision=boardSample.decision;
 const reviewLink=`<a class="soft board-link" href="${sampleDecisionHref}">Mở quyết định kiểm mẫu</a>`;
 if(decision===undefined)return boardSample.error?`<div class="tools">${reviewLink}</div>`:'';
 if(decision===null)return `<p>Chưa lưu quyết định kiểm mẫu.</p><div class="tools">${reviewLink}</div>`;
 const {target,status,reason,updatedAt,current}=decision;
 const product=target?state.products.find(p=>p.opportunity?.id===target.id):null;
 const label=status==='selected'?'Đang ưu tiên kiểm mẫu':status==='stale'?'Cần xác nhận lại':'Chưa có ứng viên phù hợp';
 const tone=status==='selected'?'green':status==='stale'?'amber':'';
 const action=boardCases.busy||boardSample.error||status!=='selected'?'':
  btn('openSampleCandidate',product?'Mở Nguồn hàng của '+product.sku:'Xem trước SKU ứng viên','primary','','go');
 const linkage=product?' · '+product.sku+(product.opportunity.revision===target.revision?'':' dùng bản '+product.opportunity.revision):'';
 const stale=status!=='stale'?'':current?.archivedAt?'Hồ sơ đã lưu trữ ngày '+current.archivedAt.slice(0,10)+'.':
  current?'Hồ sơ hiện tại là bản '+current.revision+' · '+current.title+'.':'Hồ sơ đã đổi bản hoặc không còn trong danh sách hiện tại.';
 return `<div class="board-sample-body"><div class="row">${badge(label,tone)}<small><time datetime="${esc(updatedAt)}">${esc(updatedAt.slice(0,10))}</time></small></div>
  ${target?`<h3><a href="${opportunityHref(target)}">${esc(target.title)}</a></h3><small>Bản hồ sơ ${target.revision}${esc(linkage)}</small>`:''}
  ${stale?`<p>${esc(stale)} Mở quyết định để xác nhận lại.</p>`:''}
  <p>${esc(reason)}</p><div class="tools">${action}${reviewLink}</div></div>`;
}
function syncBoardSample(){
 const panel=$('#board-sample-status');if(!panel)return;
 panel.textContent=sampleBoardStatus();
 $('#board-sample-body').innerHTML=boardSampleBody();
 $('#board-sample-reload').disabled=boardCases.busy;
}
async function openSampleCandidate(){
 const shown=boardSample.decision;
 if(page!=='board'||boardCases.busy||boardSample.error||shown?.status!=='selected')return;
 await refreshBoardCases();
 if(page!=='board'||state.demo||mode!=='cloud')return;
 const verified=boardSample.decision;
 if(boardSample.error||verified?.status!=='selected'||verified.revision!==shown.revision||
  verified.target.id!==shown.target.id||verified.target.revision!==shown.target.revision){
  notice('Quyết định kiểm mẫu chưa xác nhận được hoặc đã thay đổi. Xem lại trên Bàn điều hành.');
  return;
 }
 const {id,revision}=verified.target,product=state.products.find(p=>p.opportunity?.id===id);
 if(product){
  clearOpportunityLink();
  if(product===active())navigate('box');
  else change(()=>state.active=product.id,'Đã mở Nguồn hàng của '+product.sku,'box');
  return;
 }
 pendingOpportunity={id,revision};
 navigate('search');
 await reviewOpportunity();
}
function quoteAlertLabel({daysLeft}){
 if(daysLeft<0)return 'Báo giá đã quá hạn';
 return daysLeft===0?'Hôm nay là hạn cuối của báo giá':'Báo giá còn '+daysLeft+' ngày';
}
function boardTaskTarget(task,filter){
 if(filter==='ads'&&task.adAction)return task.adAction;
 if(filter==='quotes'&&task.quoteAction)return task.quoteAction;
 if(filter==='research')return {name:'Hồ sơ cơ hội',page:'search',anchor:'sku-research-source',why:'Xem ngày đọc và đối chiếu dữ kiện đang dùng trên SKU.'};
 return task.next;
}
function boardResearchAlerts(product){
 if(state.demo)return {dates:[],updates:[],archived:null};
 const {planner,discovery,discoveryTotal}=Lab.workspaceResearchDates(product);
 const dates=[planner?'Dữ kiện Planner quá 90 ngày':'',discovery?discovery+'/'+discoveryTotal+' dòng Discovery quá 90 ngày':''].filter(Boolean);
 const c=mode==='cloud'?boardCases.linked.get(product.opportunity?.id):null;
 const archived=c?.archivedAt?c:null;
 const updates=c&&!archived?[
  {label:boardPlannerNotice(product,c),action:'boardOpportunityPlanner',button:'Đối chiếu Planner'},
  {label:boardDiscoveryNotice(product,c),action:'boardOpportunityDiscovery',button:'Đối chiếu Discovery'},
  {label:boardRetailNotice(product,c),action:'boardOpportunityRetail',button:'Đối chiếu giá chào bán'}
 ].filter(({label})=>label):[];
 return {dates,updates,archived};
}
function workspaceTaskBadges(t,filter){
 const adsOnly=filter==='ads',quotesOnly=filter==='quotes';
 const ads=t.adAlert;
 const adBadges=ads&&!quotesOnly?[
  ...(ads.status==='limit'?[]:[badge(adStatusText[ads.status],'amber')]),
  ...ads.limits.map(key=>badge(adLimitLabels[key],'redtag'))
 ].join(''):'';
 const operationBadges=adsOnly||quotesOnly?'':(t.delayed?badge(t.delayed+' đơn trễ','redtag'):'')+
  (t.returns?badge(t.returns+' yêu cầu trả','redtag'):'')+(t.conflict?badge('Chênh lệch organic','amber'):'');
 const quoteBadge=t.quoteAlert&&!adsOnly?badge(quoteAlertLabel(t.quoteAlert),t.quoteAlert.daysLeft<0?'redtag':'amber'):'';
 return operationBadges+adBadges+quoteBadge;
}
function boardTask(t,filter){
 const {product:p}=t,next=boardTaskTarget(t,filter);
 const heading=`<div class="row"><small>${esc(p.sku)}</small>${t.focus?badge('SKU ưu tiên','green'):''}</div><h3>${esc(p.name)}</h3>`;
 if(filter==='delivery'){
  const {counts,nextDue}=t.dispatch;
  const actions=boardOrderGroups.filter(group=>counts[group]).map(group=>
   `<button type="button" class="soft" data-action="openBoardDelivery" data-id="${esc(p.id)}" data-group="${group}">${orderGroups[group]} · ${counts[group]}</button>`).join('');
  return `<article class="board-task board-task-groups"><div class="board-task-copy">${heading}
   ${nextDue?`<p>Ngày hẹn gần nhất chưa quá hạn <time datetime="${esc(nextDue)}">${esc(nextDue)}</time>.</p>`:''}
   <div class="tools" role="group" aria-label="Lọc đơn của ${esc(p.sku)}">${actions}</div></div></article>`;
 }
 if(filter==='content'){
  const {due,incomplete,firstDate}=t.content;
  const actions=[['due',due],['incomplete',incomplete]].filter(([,count])=>count).map(([group,count])=>
   `<button type="button" class="soft" data-action="openBoardContent" data-id="${esc(p.id)}" data-group="${group}">${clipFilters[group]} · ${count}</button>`).join('');
  return `<article class="board-task board-task-groups"><div class="board-task-copy">${heading}
   ${firstDate?`<p>Ngày dự kiến sớm nhất <time datetime="${esc(firstDate)}">${esc(firstDate)}</time>.</p>`:''}
   <div class="tools" role="group" aria-label="Lịch clip của ${esc(p.sku)}">${actions}</div></div></article>`;
 }
 const showResearch=filter==='all'||filter==='research',archived=showResearch?t.research.archived:null;
 const research=showResearch?[
  ...t.research.dates,...t.research.updates.map(({label})=>label),...(archived?['Hồ sơ gốc đã lưu trữ']:[])
 ].map(label=>badge(label,'amber')).join(''):'';
 const alerts=(filter==='research'?'':workspaceTaskBadges(t,filter))+research;
 return `<article class="board-task">
  <div class="board-task-copy">${heading}
  ${alerts?`<div class="tools">${alerts}</div>`:''}
  ${next.page!=='truck'&&next.why?`<p><strong>${esc(next.name)}</strong> · ${esc(next.why)}</p>`:''}</div>
  <div class="board-task-actions">${btn('openWorkspaceTask',filter==='research'?'Mở nguồn trên SKU':'Mở '+next.name,'soft',p.id,'go')}
   ${archived?`<a class="board-link soft" href="${opportunityHref(archived)}">Mở hồ sơ đã lưu trữ</a>`:''}
   ${filter==='research'?t.research.updates.map(({action,button})=>btn(action,button,'text',p.id)).join(''):''}</div>
 </article>`;
}
function boardOperations(){
 const fold=OpportunityCore.foldCaseSearch;
 const terms=fold(boardQuery).split(/\s+/).filter(Boolean);
 const all=boardTasks.map(task=>({...task,research:boardResearchAlerts(task.product)}));
 const tasks=all.filter(({product})=>{
  const searchable=fold(product.sku+' '+product.name);
  return terms.every(term=>searchable.includes(term));
 });
 const urgent=tasks.filter(t=>t.urgent),ads=tasks.filter(t=>t.adAlert);
 const quotes=tasks.filter(t=>t.quoteAlert).sort((a,b)=>a.quoteAlert.daysLeft-b.quoteAlert.daysLeft);
 const delivery=tasks.filter(t=>t.dispatch.priority).sort((a,b)=>a.dispatch.priority-b.dispatch.priority||
  a.dispatch.sortDue.localeCompare(b.dispatch.sortDue));
 const needsResearch=t=>!!t.research.archived||t.research.dates.length+t.research.updates.length>0;
 const research=tasks.filter(needsResearch);
 const needsContent=t=>t.content.due>0||t.content.incomplete>0;
 const content=tasks.filter(needsContent).sort((a,b)=>Number(!!b.content.firstDate)-Number(!!a.content.firstDate)||
  a.content.firstDate.localeCompare(b.content.firstDate)||b.content.incomplete-a.content.incomplete);
 const shown={all:tasks,urgent,ads,quotes,research,delivery,content}[boardFilter];
 const noAlerts={ads:'Chưa có cảnh báo quảng cáo theo số liệu đã lưu.',
  quotes:'Chưa có báo giá đang áp dụng sắp hết hạn hoặc đã quá hạn.',
  research:'Chưa có SKU cần đối chiếu nguồn nghiên cứu hoặc có dữ kiện quá 90 ngày.',
  delivery:'Chưa có đơn quá hạn, yêu cầu trả, sắp đến hạn hoặc thiếu ngày hẹn.',
  content:'Chưa có clip đến lịch đăng hoặc clip đã đăng cần bổ sung.'};
 const options=[['all','Tất cả',tasks.length],['urgent','Cần xử lý',urgent.length]];
 if(all.some(t=>t.dispatch.priority)||boardFilter==='delivery')options.push(['delivery','Giao & hoàn',delivery.length]);
 if(all.some(needsContent)||boardFilter==='content')options.push(['content','Lịch clip',content.length]);
 if(boardTasks.some(t=>t.adAlert)||boardFilter==='ads')options.push(['ads','Quảng cáo',ads.length]);
 if(boardTasks.some(t=>t.quoteAlert)||boardFilter==='quotes')options.push(['quotes','Báo giá',quotes.length]);
 if(all.some(needsResearch)||boardFilter==='research')options.push(['research','Nghiên cứu',research.length]);
 boardPage=Math.min(boardPage,Math.max(0,Math.ceil(shown.length/boardPageSize)-1));
 const start=boardPage*boardPageSize,items=shown.slice(start,start+boardPageSize);
 const caption=shown.length?'Hiện '+(start+1)+'–'+(start+items.length)+' / '+shown.length+' SKU':
  terms.length?(tasks.length?'Không có SKU khớp cả tìm kiếm và bộ lọc.':'Không tìm thấy SKU theo mã hoặc tên.') :
   noAlerts[boardFilter]??'Chưa có việc cần xử lý theo số liệu đã lưu.';
 return `<div class="tools board-filters" role="group" aria-label="Lọc việc theo SKU">
  ${options.map(([key,label,count])=>
   `<button type="button" class="soft" data-action="filterBoard" data-id="${key}" aria-pressed="${boardFilter===key}">${label} · ${count}</button>`).join('')}
 </div>
 <p id="board-task-count" class="note" role="status" tabindex="-1">${caption}</p>
 ${items.map(task=>boardTask(task,boardFilter)).join('')}
 ${shown.length>boardPageSize?`<div class="tools board-pagination" aria-label="Trang việc theo SKU">
  <button type="button" data-action="boardPage" data-id="previous" ${boardPage===0?'disabled':''}>Trang trước</button>
  <button type="button" data-action="boardPage" data-id="next" ${start+items.length>=shown.length?'disabled':''}>Trang sau</button>
 </div>`:''}`;
}
function drawBoardOperations(){
 const operations=$('#board-operations');
 if(operations)operations.innerHTML=boardOperations();
}
function board(){
 const today=day();
 boardTasks=Lab.workspaceTasks(state).map(task=>{
  const {counts,items}=Lab.deliveryQueue(task.product.orders);
  const firstGroup=boardOrderGroups.findIndex(group=>counts[group]);
  const nextDue=counts.upcoming?items.find(item=>item.group==='upcoming').order.due:'';
  const sortDue=counts.late?items[0].order.due:counts.returns?'':nextDue;
  const {due,incomplete}=clipScheduleGroups(task.product.posts,today);
  const firstDate=due.map(({clip})=>clip.date).sort()[0]??'';
  return {...task,dispatch:{counts,priority:firstGroup<0?0:firstGroup+1,nextDue,sortDue},
   content:{due:due.length,incomplete:incomplete.length,firstDate}};
 });
 const operations=card('Việc theo SKU',boardTasks.length?
  `<label class="board-search">Tìm theo mã SKU hoặc tên sản phẩm
   <input id="board-query" type="search" maxlength="100" value="${esc(boardQuery)}"></label>
   <div id="board-operations">${boardOperations()}</div>`:
  empty('Chưa có SKU. Tạo ứng viên hoặc mở một hồ sơ đã lưu.'),
  boardTasks.length?'':btn('start','Thêm SKU','soft','','plus'));
 const dossiers=card('Hồ sơ cơ hội',`<div id="board-cases-panel">
  <p id="board-case-status" role="status">${esc(boardCaseStatus())}</p><div id="board-case-rows">${boardCaseRows()}</div>
  ${mode==='cloud'&&!state.demo?`<div class="tools board-case-actions"><button type="button" class="text" data-action="refreshBoardCases" ${boardCases.busy?'disabled':''}>Làm mới</button><a href="./opportunity.html">Mở Hồ sơ cơ hội</a></div>`:''}</div>`);
 const sample=mode==='cloud'&&!state.demo?card('Quyết định kiểm mẫu',
  `<p id="board-sample-status" role="status">${esc(sampleBoardStatus())}</p><div id="board-sample-body">${boardSampleBody()}</div>`,
  `<button type="button" class="text" data-action="refreshBoardCases" id="board-sample-reload" ${boardCases.busy?'disabled':''}>Làm mới quyết định</button>`,
  'board-sample'):'';
 return lead('Bàn điều hành','Xem việc cần xử lý trên các SKU và mở tiếp hồ sơ đang nghiên cứu.',
  '<a class="board-link soft" href="./app-intelligence.html">Nhu cầu ứng dụng</a><a class="board-link soft" href="./app-studio.html">Xưởng ứng dụng</a><a class="board-link soft" href="./discovery.html">Discovery</a><a class="board-link soft" href="./keyword-lab.html">Keyword Lab</a>')+
  sample+`<div class="split">${operations}${dossiers}</div>`;
}
function researchTable(p){
 const rows=shortlist(state.products);
 const lead=rows[0];
 const title=state.products.length>1?'Ưu tiên kiểm chứng: '+lead.p.sku:'So sánh ứng viên';
 const info=`<p>Ưu tiên số tiêu chí có dữ kiện, sau đó mới xét điểm giả thuyết tự chấm. Kiểm tra chất lượng từng nguồn trước khi chọn. Không phải dự báo doanh số.</p>`;
 return card(title,info+`<div class="candidates">${rows.map(({p:x,review,score},i)=>`<article class="candidate ${x===p?'current':''}">
 <div class="count">${String(i+1).padStart(2,'0')}</div><div><h3>${esc(x.name)}</h3><small>${esc(x.sku)} · ${score}/100 điểm giả thuyết</small></div>
 <div><strong>${review.covered}/6 tiêu chí</strong><small>${x.evidence.length} ghi nhận · ${review.hosts} tên miền</small></div>
 <div>${state.nominee===x.id?badge('Ưu tiên','green'):review.pass?badge('Đủ mục','green'):badge('Cần bổ sung','amber')}</div>
 <div>${x===p?btn('product','Sửa & chấm','text',p.id,'edit'):btn('switch','Xem hồ sơ','text',x.id,'go')}</div>
 </article>`).join('')}</div>`,btn('pilot','Nạp hồ sơ ứng viên US','soft'));
}
function evidenceReview(p){
 const a=inspect(p);
 return card('Điều kiện sàng lọc',`<div class="conditions">${a.checks.map(([k,ok])=>`<div class="${ok?'ok':''}"><i>${ok?icon('check'):''}</i>${esc(k)}</div>`).join('')}</div>
 <p>Chấm theo loại bằng chứng đã nhập, không tự xác minh nguồn. Với giao dịch, ghi ngày bán, giá thực thu, số lượng và thị trường. Không dùng lượt xem hay giá niêm yết.</p>`+goto('home','Mở lộ trình 10 bước'),badge(a.covered+'/6',a.pass?'green':'amber'));
}
const opportunityHref=ref=>'./opportunity.html#case='+esc(ref.id);
function opportunityPlannerSummary(record){
 const reading=record?.evidence;
 if(!reading)return record?`<p>Bản ${esc(record.revision)} không có ghi nhận Keyword Planner.</p>`:'<p>Chưa chép ghi nhận Keyword Planner vào SKU.</p>';
 return `<p><strong>${esc(reading.keyword)}</strong> · ${reading.monthlyVolume===null?'Chưa có volume':esc(reading.monthlyVolume)+' lượt tìm ước tính / tháng'}</p>
  <p>US · Google Search · Đọc ngày ${esc(reading.readOn)} · Bản ${esc(record.revision)}${reading.period?' · Kỳ '+esc(reading.period.join(' đến ')):''}</p>`+
  (reading.captureOrigin?'<p>'+esc(OpportunityCore.plannerOriginNote(reading))+'</p>':'')+
  (reading.monthly?.length?`<details><summary>Lượt tìm theo tháng</summary><ul>${reading.monthly.map(point=>
   '<li>'+esc(point.month)+' · '+(point.volume===null?'Chưa có số':esc(point.volume))+'</li>').join('')}</ul></details>`:'');
}
function opportunityDiscoveryVolume(source){
 if(source.volumeRange)return `${source.volumeRange.lower}–${source.volumeRange.upper} lượt tìm ước tính / tháng (khoảng)`;
 return source.volume===null?'Chưa có volume áp dụng':source.volume+' lượt tìm ước tính / tháng';
}
function opportunityDiscoverySummary(record){
 const reading=record?.evidence;
 if(!reading)return record?`<p>Bản ${esc(record.revision)} không có báo cáo Discovery.</p>`:'<p>Chưa lưu báo cáo Discovery trên SKU.</p>';
 const rows=reading.rows.map(source=>{
  const volume=opportunityDiscoveryVolume(source);
  const period=source.period?' · Kỳ '+esc(source.period.join(' đến ')):' · Chưa có kỳ đo';
  const monthly=source.monthly?.length?`<details><summary>Lượt tìm theo tháng</summary><ul>${source.monthly.map(point=>
   '<li>'+esc(point.month)+' · '+(point.volume===null?'Chưa có số':esc(point.volume))+'</li>').join('')}</ul></details>`:'';
  return `<li><strong>${esc(source.keyword)}</strong><p>${esc(OpportunityCore.discoverySources[source.provider].label)} · Đọc ngày ${esc(source.readOn)}${period}</p>
   <p>${esc(volume)}${source.captureOrigin?' · '+esc(OpportunityCore.plannerOriginNote(source)):''}</p>${monthly}</li>`;
 });
 return `<details class="sku-discovery"><summary>Báo cáo Discovery · Bản ${esc(record.revision)}</summary>
  <p>${esc(reading.candidate)} · Ngách “${esc(reading.topic)}” · Sàng lọc ngày ${esc(reading.asOf)}</p><ul>${rows.join('')}</ul></details>`;
}
function opportunityDiscoveryDiff(previous,incoming,preview=true){
 if(!previous||!incoming)return incoming?'<p>SKU sẽ lưu báo cáo Discovery đầu tiên.</p>':previous?'<p>Hồ sơ gốc đã bỏ báo cáo Discovery. Lưu thay đổi sẽ gỡ báo cáo đang chép trên SKU.</p>':'';
 const diff=OpportunityCore.discoveryEvidenceChanges(previous,incoming);
 if(!diff)return preview?'<p>Hồ sơ gốc đang dùng ứng viên hoặc ngách khác. Xem kỹ hai báo cáo trước khi thay trên SKU.</p>':
  '<p>Hai báo cáo thuộc ứng viên hoặc ngách khác nhau.</p>';
 const {counts,changes,focusChanged}=diff;
 if(!changes.length&&!focusChanged)return '';
 const title=preview?'Dữ kiện Discovery sẽ đổi trên SKU':'Dữ kiện thay đổi từ bản này';
 const left=preview?'SKU':'Bản trước',right=preview?'Hồ sơ':'Bản đang dùng';
 const labels={added:'Dòng mới',removed:'Dòng đã bỏ',changed:'Dòng thay đổi'};
 const line=row=>row?esc(row.readOn+' · '+(row.period?'Kỳ '+row.period.join(' đến '):'Chưa có kỳ đo')+' · '+opportunityDiscoveryVolume(row)):'—';
 const n=value=>value===null?'—':plannerNumber.format(value),signed=value=>value>0?'+'+n(value):n(value);
 return `<section class="sku-discovery-diff" aria-label="${title}"><h3>${title}</h3>
  <p>${counts.added} dòng mới · ${counts.removed} dòng đã bỏ · ${counts.changed} dòng thay đổi · ${counts.unchanged} dòng giữ nguyên</p>
  ${focusChanged?`<p>Cụm trọng tâm trong báo cáo · ${esc(previous.focus)} → ${esc(incoming.focus)}</p>`:''}
  ${changes.length?'<ul>'+changes.map(({type,before,after,volumeDelta})=>{
   const source=after??before,months=OpportunityCore.alignPlannerMonths(before?.monthly??[],after?.monthly??[]);
   const series=months.length?`<details><summary>So theo tháng</summary>${table(['Tháng',left,right,'Chênh lệch'],months.map(({month,left,right})=>
    [esc(month),n(left),n(right),signed(left===null||right===null?null:right-left)]))}<p class="hint">Dấu — là tháng thiếu số hoặc thiếu cặp để tính chênh lệch.</p></details>`:'';
   return `<li><strong>${esc(source.keyword)}</strong><p>${esc(OpportunityCore.discoverySources[source.provider].label)} · ${labels[type]}</p>
    <p>${left} · ${line(before)}</p><p>${right} · ${line(after)}</p>
    ${volumeDelta===null?'':`<p>Chênh cùng kỳ · ${signed(volumeDelta)}/tháng</p>`}${series}</li>`;
  }).join('')+'</ul>':''}</section>`;
}
function opportunityDiscoverySourceButton(record,label){
 return mode==='cloud'&&!state.demo&&record?.evidence?btn('skuDiscoverySources',label,'text',record.revision):'';
}
function opportunityDiscoveryHistory(record){
 const entries=record?.history;
 if(!entries?.length)return '';
 return `<details class="sku-discovery-history"><summary>Lịch sử Discovery trên SKU · ${entries.length} bản</summary>
  ${record.evidence?'':'<p>SKU hiện không có báo cáo Discovery đang dùng.</p>'}
  ${entries.map(entry=>`<section><h4>Bản ${entry.revision} · Thay ngày ${esc(entry.replacedOn)}</h4>
   ${opportunityDiscoverySummary(entry)}${opportunityDiscoverySourceButton(entry,'Tìm phiên nguồn của bản '+entry.revision)}${record.evidence?`<details><summary>So với báo cáo đang dùng</summary>${
    opportunityDiscoveryDiff(entry.evidence,record.evidence,false)||'<p>Hai bản có cùng dữ kiện từ khóa.</p>'}</details>`:''}</section>`).join('')}</details>`;
}
function opportunityRetailSummary(record,open=false){
 if(!record?.rows.length)return '<p>Chưa có ghi nhận giá chào bán.</p>';
 const items=Lab.retailPriceChanges(record.rows).map(({row:offer,previousOn,changeUsd})=>{
  const merchant=OpportunityCore.retailReference(offer.url)?.merchant??'Mở trang sản phẩm';
  const price=offer.priceUsd===null?'Chưa ghi giá':usd(offer.priceUsd)+(offer.pack>1?' / gói':' / món');
  const unit=offer.priceUsd!==null&&offer.pack>1?offer.priceUsd/offer.pack:null;
  const perItem=unit===null?'':` · ${unit>0&&unit<.01?'Dưới $0.01':usd(unit)} / món`;
  const change=changeUsd===null?'':changeUsd===0?'Cùng giá gói với ngày '+previousOn:
   (changeUsd>0?'Giá gói cao hơn ':'Giá gói thấp hơn ')+usd(Math.abs(changeUsd))+' so với '+previousOn;
  return `<li><strong>${esc(offer.title)}</strong> · ${ext(offer.url,merchant)}<p>${esc(offer.variant)} · ${offer.pack} món</p>
   <p>${price}${perItem} · ${esc(OpportunityCore.retailAvailability[offer.availability])} · Xem ngày ${esc(offer.date)}</p>${change?'<p>'+esc(change)+'</p>':''}</li>`;
 });
 return `<details class="sku-retail" ${open?'open':''}><summary>Giá chào bán US · Bản ${esc(record.revision)}</summary>
  <ul>${items.join('')}</ul></details>`;
}
function opportunityOrigin(p){
 if(!p.opportunity)return '';
 const reading=p.opportunityPlanner?.evidence;
 const different=reading&&p.query&&!OpportunityCore.sameKeyword(p.query,reading.keyword);
 return card('Hồ sơ cơ hội',`<p id="sku-research-source" tabindex="-1">SKU được tạo từ bản ${p.opportunity.revision}. Đối chiếu từng đầu mối trước khi phân loại bằng chứng.</p>`+
  opportunityPlannerSummary(p.opportunityPlanner)+(different?tip('Từ khóa nghiên cứu trên SKU hiện khác cụm đã đọc trong Planner.'):'')+
  (p.opportunityDiscovery?opportunityDiscoverySummary(p.opportunityDiscovery)+opportunityDiscoverySourceButton(p.opportunityDiscovery,'Tìm phiên nguồn Discovery')+
   opportunityDiscoveryHistory(p.opportunityDiscovery):'')+
  (p.opportunityRetail?opportunityRetailSummary(p.opportunityRetail):''),
  `<div class="tools"><a href="${opportunityHref(p.opportunity)}">Mở hồ sơ gốc</a>`+
  (mode==='cloud'&&!state.demo&&!readingOpportunity?
   btn('opportunityPlanner','Đối chiếu Keyword Planner','text')+btn('opportunityDiscovery','Đối chiếu Discovery','text')+
   btn('opportunityRetail','Đối chiếu giá chào bán','text'):'')+'</div>');
}
const sampleMarks={unchecked:'Chưa kiểm',pass:'Đạt',fail:'Không đạt'};
function sampleInspectionDetails(inspection){
 if(!inspection)return '';
 return '<ul class="sample-inspection">'+Object.entries(Lab.sampleCriteria).map(([key,label])=>
  `<li>${esc(label)} <strong>${esc(sampleMarks[inspection[key]])}</strong></li>`).join('')+'</ul>';
}
function sampleForm(p){
 const q=p.quotes.find(q=>q.id===p.selected);check(q,'Chọn báo giá trước khi thử mẫu.');
 const old=p.sample;
 const scope=[q.supplierSku,q.variant].filter(Boolean).join(' · ');
 const keys=Object.keys(Lab.sampleCriteria);
 const checklist=keys.map(key=>`<label>${esc(Lab.sampleCriteria[key])}<select name="${key}">${Object.entries(sampleMarks).map(([value,label])=>
  `<option value="${value}"${old?.inspection?.[key]===value?' selected':''}>${esc(label)}</option>`).join('')}</select></label>`).join('');
 const editor=form('Kiểm mẫu · '+q.name,(scope?`<p class="wide">${esc(scope)}</p>`:'')+
  field('date','Ngày kiểm tra mẫu',old?.date||day(),'date',`required max="${day()}"`,true)+
  `<fieldset class="wide sample-checklist"><legend>Các mục kiểm mẫu</legend>${checklist}</fieldset><p class="wide" id="sample-outcome" role="status"></p>`+
  field('note','Ghi nhận thực tế và lỗi cần xử lý',old?.note||'','area','required',true),d=>{
  check(active()===p&&p.selected===q.id&&p.quotes.includes(q)&&p.sample===old,'SKU, báo giá hoặc kết quả đã đổi. Mở lại phiếu kiểm mẫu.');
  const inspection=Object.fromEntries(keys.map(key=>[key,d[key]])),result=Lab.sampleInspectionResult(inspection);
  check(result,'Kiểm đủ các mục để ghi đạt, hoặc đánh dấu mục có lỗi để ghi không đạt.');
  change(()=>Lab.recordSample(p,{date:d.date,note:d.note,result,inspection}));
 });
 const update=()=>{
  const inspection=Object.fromEntries(keys.map(key=>[key,editor.elements.namedItem(key).value]));
  const result=Lab.sampleInspectionResult(inspection);
  editor.querySelector('#sample-outcome').textContent=result?'Kết quả mẫu · '+sampleMarks[result]:
   'Kiểm đủ các mục để ghi đạt. Nếu phát hiện lỗi, đánh dấu mục đó để ghi không đạt.';
  editor.querySelector('button.primary').disabled=!result;
 };
 editor.querySelector('.sample-checklist').addEventListener('change',update);
 update();
}
async function reviewOpportunitySample(p){
 if(!p?.opportunity||readingOpportunity||state.demo||mode!=='cloud')return;
 const quote=p.quotes.find(row=>row.id===p.selected),source=p.opportunity,previous=p.sample;
 if(!quote?.sourceRevision)return;
 const endpoint='./api/opportunities/'+source.id;
 const sameTarget=()=>active()===p&&p.opportunity===source&&p.selected===quote.id&&p.quotes.includes(quote)&&p.sample===previous&&page==='box';
 function showSampleReview(record,refreshed=false){
  const sourceLink=`<a href="${opportunityHref(source)}" target="_blank" rel="noopener noreferrer">Mở hồ sơ hiện tại</a>`;
  let review;
  try{review=Lab.incomingOpportunitySample(p,record);}
  catch(error){
   if(!refreshed&&!record.archivedAt)throw error;
   const editor=form('Đối chiếu kết quả mẫu',`<div class="wide"><p tabindex="-1" role="status">${esc(error.message)}</p>${sourceLink}</div>`);
   editor.querySelector('[role="status"]').focus();
   return;
  }
  const {sample,measurement,protocol,observation}=review;
  const outcome=sample.result==='pass'?'Đạt':'Không đạt';
  const updated=refreshed?'<p tabindex="-1" role="status">Hồ sơ đã có bản mới. Kiểm tra và xác nhận lại kết quả mẫu.</p>':'';
  const body=`<div class="wide intake-summary">${updated}<p><strong>${esc(quote.name)} · ${esc(quote.supplierSku)}</strong> · ${esc(quote.variant)}</p>
   <p><strong>${outcome}</strong> · ${esc(sample.date)} · Bản hồ sơ ${sample.sourceRevision} · ${sourceLink}</p>
   <p>${esc(measurement)}</p><p>Cách thử · ${esc(protocol)}</p><p>${esc(observation)}</p>
   ${previous?.result&&previous.result!=='pending'?`<p>Kết quả đang ghi trên SKU · ${previous.result==='pass'?'Đạt':'Không đạt'} · ${esc(previous.date)}</p>`:''}</div>
   <label class="wide check"><input type="checkbox" name="sampleScope" required> <span>Tôi xác nhận đây là mẫu thực tế của đúng SKU và cấu hình đang áp dụng, và đã đối chiếu chất lượng mẫu.</span></label>`;
  const editor=form('Đối chiếu kết quả mẫu',body,async values=>{
   check(values.sampleScope,'Xác nhận phạm vi và chất lượng mẫu trước khi lưu.');
   let current;
   try{current=await api(endpoint);}catch{throw Error('Chưa kiểm tra lại được hồ sơ gốc. Anh có thể thử lưu lại.');}
   check(modal.open&&$('#editor')===editor&&sameTarget(),'SKU hoặc báo giá đã đổi. Mở lại phần đối chiếu mẫu.');
   if(current.revision!==record.revision||current.archivedAt){showSampleReview(current,true);return;}
   const verified=Lab.incomingOpportunitySample(p,current);
   change(()=>Lab.recordSample(p,verified.sample),'Đã lưu kết quả kiểm mẫu cho '+p.sku);
  },'Lưu kết quả vào SKU');
  if(refreshed)editor.querySelector('[role="status"]').focus();
 }
 readingOpportunity=true;render();
 try{
  const record=await api(endpoint);
  if(!sameTarget()||modal.open)return;
  showSampleReview(record);
 }catch(e){notice(e.status===404?'Không tìm thấy hồ sơ gốc.':e.status?'Chưa đọc được hồ sơ gốc.':e.message);}
 finally{readingOpportunity=false;render();}
}
function sampling(p,q){
 const source=p.evidence.filter(e=>e.source==='Nguồn hàng');
 const sample=p.sample;
 const result={pass:'Đạt',fail:'Không đạt',pending:'Đang chờ'};
 const sampleSource=s=>s.sourceRevision&&p.opportunity?` · Bản hồ sơ ${s.sourceRevision} · <a href="${opportunityHref(p.opportunity)}">Mở hồ sơ hiện tại</a>`:'';
 const history=p.sampleHistory?.length?`<details><summary>Lịch sử kiểm mẫu · ${p.sampleHistory.length}</summary><ul>${p.sampleHistory.map(s=>
  '<li><b>'+esc(result[s.result])+'</b> · '+esc([s.date,s.supplier,s.supplierSku,s.variant].filter(Boolean).join(' · '))+sampleSource(s)+
  sampleInspectionDetails(s.inspection)+'<p class="sample-note">'+esc(s.note)+'</p></li>').join('')}</ul></details>`:'';
 const brief=`<div class="line">${source.map(e=>row(ext(e.url,new URL(e.url).hostname),`<p>${esc(e.note)}</p>`)).join('')}</div>
 <p>So sánh cùng cấu hình, số lượng, điểm nhận và điều kiện thuế. Không coi giá website là báo giá đã xác nhận.</p>`;
 const planLink=p.opportunity&&mode==='cloud'&&!state.demo?
  '<a class="soft" href="'+esc(opportunityHref(p.opportunity))+'">Mở phép thử trong Hồ sơ cơ hội</a>':'';
 const actions=(q?btn('sample','Ghi kết quả','primary')+(q.sourceRevision&&p.opportunity&&mode==='cloud'&&!state.demo&&!readingOpportunity?
  btn('opportunitySample','Đối chiếu mẫu từ hồ sơ','soft'):''):'')+planLink;
 return `<div class="split">${card('Đầu mối nhà cung cấp',brief)}
 ${card('Mẫu thực tế',(q?`<p>${esc(q.name)} · hẹn giao ${q.days} ngày</p>`+(sample?badge(result[sample.result],sample.result==='pass'?'green':'redtag')+' · '+esc(sample.date)+sampleSource(sample)+
  sampleInspectionDetails(sample.inspection)+'<p class="sample-note">'+esc(sample.note)+'</p>':empty('Chưa có biên bản thử mẫu.')):
  empty('Áp dụng báo giá trước khi ghi kết quả thử.'))+history,actions)}</div>`;
}
const priceScenarioFields=[['price','Giá niêm yết',1e9],['shippingIn','Phí giao khách trả',1e9],['landed','Giá vốn đến tay',3e9],['reserve','Dự phòng hoàn hàng',1e9],['cac','CAC giả định',1e9]];
const shippedCost=costs=>Lab.money(costs.unit+costs.ship+costs.duty);
const startingScenario=costs=>({price:Lab.money(costs.price),shippingIn:Lab.money(costs.shippingIn),landed:shippedCost(costs),reserve:Lab.money(costs.reserve),cac:0});
function priceScenarioOutput(costs,values){
 const result=values&&Lab.costScenario(costs,values);
 if(!result)return empty('Nhập đủ số USD hợp lệ. Giá niêm yết cần lớn hơn 0 và ít nhất bằng mức giảm giá đã lưu.');
 const {baseline,projected,afterCac,headroom}=result;
 const rows=[
  ['Phí giao khách trả',usd(costs.shippingIn),usd(values.shippingIn)],
  ['Giá vốn đến tay',usd(shippedCost(costs)),usd(values.landed)],
  ['Lãi đóng góp trước CAC',usd(baseline.cm),usd(projected.cm)],
  ['Lãi đóng góp sau CAC',usd(afterCac.baseline),usd(afterCac.projected)],
  ['Dư địa sau mức giữ lại và đệm rủi ro',usd(headroom.baseline),badge(usd(headroom.projected),headroom.projected>=0?'green':'redtag')]
 ];
 return table(['Mỗi đơn','Dữ kiện đang lưu','Mô phỏng'],rows)+
  row('Giá niêm yết tối thiểu trong mô phỏng',usd(projected.minPrice))+
  row('Trần giá vốn đến tay trong mô phỏng',usd(projected.maxLanded));
}
function readPriceScenario(){
 const values=Object.fromEntries(priceScenarioFields.map(([key])=>{
  const input=$('#scenario-'+key);
  return [key,input.validity.valid&&input.value!==''?input.valueAsNumber:null];
 }));
 return Object.values(values).includes(null)?null:values;
}
function drawPriceScenario(){
 const p=active(),output=$('#price-scenario-output');
 if(output&&p)output.innerHTML=priceScenarioOutput(p.costs,readPriceScenario());
}
function priceLab(p){
 const costs=p.costs;
 if(costs.unit<=0||costs.price<=0)return card('Mô phỏng giá và chi phí',empty('Thêm giá bán và giá nhập để có số liệu gốc trước khi mô phỏng.'));
 const values=startingScenario(costs),selected=Lab.compareQuotes(p).selected;
 const matches=selected&&['unit','ship','duty'].every(k=>selected.quote[k]===costs[k]);
 const source=matches?[selected.quote.name,selected.quote.zip&&'ZIP '+selected.quote.zip,
  selected.quote.sourceRevision&&'hồ sơ bản '+selected.quote.sourceRevision,selected.quote.quotedOn].filter(Boolean).join(' · '):'Chi phí đang lưu trên SKU';
 const renewal=matches?Lab.quoteRenewal(selected):null;
 const routes=Lab.checkoutRouteReadings(p).filter(({status})=>status==='passed');
 const checkout=routes.length?`<label class="price-scenario-route" for="scenario-route">Phí giao từ checkout thử<select id="scenario-route">
  <option value="">Chọn ZIP thử</option>${routes.map(({record})=>`<option value="${esc(record.zip)}">ZIP ${esc(record.zip)} · ${usd(record.shipping)} · ${esc(record.date)}</option>`).join('')}</select></label>
  <p id="scenario-route-note" class="hint" role="status" hidden></p>`:'';
 const inputs=priceScenarioFields.map(([key,label,max])=>`<label for="scenario-${key}">${label} (USD)<input type="number" id="scenario-${key}"
  min="${key==='price'||key==='landed' ? '.01' : '0'}" max="${max}" step="0.01" inputmode="decimal" value="${values[key]}" required></label>`).join('');
 return card('Mô phỏng giá và chi phí',`<div id="price-scenario"><p>Căn cứ · ${esc(source)}${renewal?' · '+quoteAlertLabel(renewal)+' · Ngày cuối '+esc(renewal.through):
   matches&&selected.status!=='ready'?' · '+esc(quoteStates[selected.status]):''}</p>
  ${checkout}
  <div class="price-scenario-inputs">${inputs}</div>
  <div class="tools">${btn('costScenario','Giá vốn +10%','soft','10')}${btn('costScenario','Giá vốn +20%','soft','20')}${btn('costScenario','Về số liệu gốc','text','reset')}</div>
  <div id="price-scenario-output" aria-live="polite">${priceScenarioOutput(costs,values)}</div>
  ${tip('Hai cột dùng chung CAC giả định. Mô phỏng lấy mức giảm giá, phí, mức lãi muốn giữ và đệm rủi ro từ SKU. Các giá trị nhập chỉ dùng trên màn hình này.')}</div>`);
}

function researchStudio(p){
 const seed=encodeURIComponent(p.query||'');
 return card('Từ keyword đến trang bán','<p>Tra cứu nguồn đã kết nối hoặc đọc báo cáo gốc. Chọn bằng chứng để tạo góc bán và cấu trúc trang sản phẩm.</p><div class="tools"><a href="./discovery.html#seed='+seed+'">Tìm sản phẩm từ ngách</a><a href="./keyword-lab.html#seed='+seed+'">Keyword Lab</a><a href="./marketing-lab.html">Góc bán &amp; trang sản phẩm</a></div>');
}
function search(p){
 const q=encodeURIComponent(p.query||p.name),links=[['Google Trends','https://trends.google.com/trends/explore?date=today%203-m&geo=US&q='+q],['Giao dịch eBay US','https://www.ebay.com/sch/i.html?LH_Sold=1&LH_Complete=1&_nkw='+q],['YouTube','https://www.youtube.com/results?search_query='+q],['TikTok','https://www.tiktok.com/search?q='+q],['Meta Ad Library','https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&q='+q+'&search_type=keyword_unordered'],['Reddit','https://www.reddit.com/search/?q='+q]];
 return lead('Sàng lọc sản phẩm','Chọn một SKU để kiểm chứng. Xem hồ sơ khác không đổi SKU ưu tiên.',decision(p))+
 opportunityOrigin(p)+researchStudio(p)+researchTable(p)+
 `<div class="row"><h2>${esc(p.name)}</h2><div class="tools">${trends}${btn('evidence','Ghi bằng chứng','primary','','plus')}</div></div>
<div class="split"><div class="stack">${card('Tìm bằng chứng',`<form id="find" class="tools"><input aria-label="Từ khóa" name="query" value="${esc(p.query||p.name)}" placeholder="Từ khóa sản phẩm hoặc vấn đề" required maxlength="180"><button class="primary">Cập nhật link</button></form><div class="links">${links.map(([k,h])=>ext(h,k)).join('')}</div><p>Tìm thủ công. Công cụ Google Trends chỉ phân tích CSV đã xuất, không tự quét thị trường và không đo doanh số. So 4 tuần gần nhất với 4 tuần trước, kiểm tra mùa vụ. Lượt xem không chứng minh doanh số.</p>`)}
 ${card('Nhật ký bằng chứng',p.evidence.length?p.evidence.map(e=>row(ext(e.url,e.source)+' · '+esc(e.date)+'<p>'+esc(e.note)+'</p>',controls(e.id,'evidence','deleteEvidence'))).join(''):empty('Lưu ngày, URL và nhận định cho mỗi tín hiệu.'),btn('evidence','Ghi nguồn','soft','','plus'))}</div>
 <div class="stack">${evidenceReview(p)}${card('Điểm giả thuyết',`<div class="big">${rank(p)} <small>/ 100</small></div>${scoreNames.map((name,i)=>`<div class="row"><span>${name} · ${weights[i]}%</span><b>${p.scores[i]}/5</b></div>${bar(p.scores[i]*20)}`).join('')}${tip('Bạn tự chấm 0–5; 0 là chưa có bằng chứng. Điểm cao không bảo đảm bán được.')}`)}
 ${card('Định vị','<b>Khách hàng</b><p>'+esc(p.buyer||'Chưa ghi')+'</p><b>Điểm khác biệt</b><p>'+esc(p.difference||'Chưa ghi')+'</p>'+goto('box'))}</div></div>`;
}
const checks=(p,from,to)=>criteria.slice(from,to).map((x,i)=>`<label class="check"><input type="checkbox" data-check="${from+i}" ${p.checks[from+i]?'checked':''}><span>${esc(x)}</span></label>`).join('');
const quoteKinds={'':'Chưa xác định',single:'Giao một đơn',sample:'Giá mẫu',bulk:'Giá sỉ'};
const quoteStates={ready:'Còn hiệu lực',expired:'Quá 30 ngày',incomplete:'Thiếu điều kiện',sample:'Giá mẫu',bulk:'Giá sỉ / MOQ trên 1'};
function quoteComparison(p){
 const {rows,groups,selected}=Lab.compareQuotes(p);
 const renewal=Lab.quoteRenewal(selected);
 const status=renewal?' · '+quoteAlertLabel(renewal)+' · Ngày cuối '+esc(renewal.through):
  selected&&selected.status!=='ready'?' · '+quoteStates[selected.status]:'';
 const applied=selected?`<p id="quote-applied" class="quote-applied" tabindex="-1"><strong>Đang áp dụng</strong> · ${esc(selected.quote.name)} · ${usd(selected.total)} / đơn${
  selected.quote.sourceRevision?' · hồ sơ bản '+selected.quote.sourceRevision:''}${status}${selected.superseded?' · Có báo giá mới hơn cùng phạm vi':''}</p>`:'';
 const renewalAction=renewal?`<div class="tools">${btn('renewQuote','Ghi báo giá gia hạn','soft',selected.quote.id)}</div>`:'';
 const pairs=groups.filter(g=>g.offers.length>=2);
 const summary=pairs.length?pairs.map(({zip,variant,offers})=>{
  const [best,next]=offers;
  const lead=offers.reduce((fast,r)=>r.quote.days<fast.quote.days?r:fast,best);
  return row('<strong>ZIP '+esc(zip)+' · '+esc(variant)+'</strong><p>'+offers.length+' nhà cung cấp</p>',
   '<strong>'+esc(best.quote.name)+' · '+usd(best.total)+'</strong><p>Chênh với giá kế tiếp '+usd(next.total-best.total)+
   ' · Giao nhanh nhất '+esc(lead.quote.name)+' ('+lead.quote.days+' ngày)</p>'+btn('compareQuote','Đối chiếu hai báo giá','soft',best.quote.id));
 }).join(''):empty('Cần hai nhà cung cấp có báo giá còn hiệu lực cho cùng cấu hình và ZIP.');
 const other=rows.filter(r=>r.status!=='ready');
 const ordered=groups.flatMap(g=>g.rows).concat(other);
 const cells=ordered.map(({quote:q,status,total,superseded})=>[
  '<strong>'+esc(q.name)+'</strong>'+(q.supplierSku?'<p>Mã NCC '+esc(q.supplierSku)+'</p>':'')+'<p>'+esc(q.note)+'</p>'+
   (q.sourceRevision?'<p>Nguồn ban đầu · hồ sơ bản '+q.sourceRevision+' · <a href="'+opportunityHref(p.opportunity)+'">Mở hồ sơ hiện tại</a></p>':'')+
   (q.sourceUrl?'<p>'+ext(q.sourceUrl,'Mở nguồn giá')+'</p>':''),
  esc([quoteKinds[q.kind??''],q.variant,q.zip?'ZIP '+q.zip:'',q.moq?'MOQ '+q.moq:'',q.quotedOn].filter(Boolean).join(' · '))+
   '<p>'+badge(quoteStates[status],status==='ready'?'green':'')+(superseded?' '+badge('Có bản mới hơn','amber'):'')+'</p>',
  usd(q.unit),usd(q.ship),usd(q.duty),'<strong>'+usd(total)+'</strong>',q.days||'—',
  (q.id===p.selected?badge('Đang áp dụng',status==='ready'?'green':''):status==='ready'?btn('choose','Áp dụng','soft',q.id):'')+
   controls(q.id,'quote','deleteQuote')]);
 return card('So báo giá giao đến Mỹ',applied+renewalAction+summary+(cells.length?table(['Nhà cung cấp','Phạm vi','Giá nhập','Vận chuyển','Thuế + gói','Tổng ghi nhận','Số ngày','Thao tác'],cells):''));
}
function reviewQuotePair(p,id){
 const {groups}=Lab.compareQuotes(p);
 const group=groups.find(g=>g.offers.some(row=>row.quote.id===id));
 check(group?.offers.length>=2,'Cần hai báo giá còn hiệu lực cho cùng cấu hình và ZIP.');
 const baseline=group.offers.find(row=>row.quote.id===p.selected)??group.offers[0];
 const alternatives=group.offers.filter(row=>row!==baseline);
 const editor=form('Đối chiếu hai báo giá',`<p class="wide">${esc(group.variant)} · ZIP ${esc(group.zip)} · Giao một đơn</p>
  ${alternatives.length>1?`<label class="wide">Nguồn đối chiếu<select name="quoteId">${alternatives.map(({quote})=>
   `<option value="${esc(quote.id)}">${esc(quote.name)}</option>`).join('')}</select></label>`:''}
  <div class="wide" id="quote-pair"></div>`);
 const output=editor.querySelector('#quote-pair'),picker=editor.elements.namedItem('quoteId');
 const draw=()=>{
  const alternative=alternatives.find(({quote})=>quote.id===picker?.value)??alternatives[0];
  const {quote:a,total:first}=baseline,{quote:b,total:second}=alternative;
  const priceDelta=Lab.money(second-first),dayDelta=b.days-a.days;
  const price=priceDelta===0?'cùng tổng chi phí':(priceDelta<0?'thấp hơn ':'cao hơn ')+usd(Math.abs(priceDelta));
  const delivery=dayDelta===0?'cùng thời gian giao':(dayDelta<0?'nhanh hơn ':'chậm hơn ')+Math.abs(dayDelta)+' ngày';
  const notes=quote=>`<div class="quote-pair-note">${esc(quote.note)}</div>`+(quote.sourceUrl?ext(quote.sourceUrl,'Mở nguồn giá'):'');
  output.innerHTML=`<p role="status"><strong>${esc(b.name)}</strong> ${price} và ${delivery}.</p>`+
   table(['Mục',a.name,b.name],[
    ['Tổng đến tay / đơn','<strong>'+usd(first)+'</strong>','<strong>'+usd(second)+'</strong>'],
    ['Giá nhập',usd(a.unit),usd(b.unit)],['Vận chuyển',usd(a.ship),usd(b.ship)],['Thuế + gói',usd(a.duty),usd(b.duty)],
    ['Giao dự kiến',a.days+' ngày',b.days+' ngày'],['Ngày báo giá',esc(a.quotedOn),esc(b.quotedOn)],
    ['Mã biến thể NCC',esc(a.supplierSku||'—'),esc(b.supplierSku||'—')],['Điều kiện và ghi chú',notes(a),notes(b)]
   ])+`<div class="tools quote-pair-actions">${btn('choose','Xem trước khi áp dụng','soft',b.id)}</div>`;
 };
 picker?.addEventListener('change',draw);
 draw();
}
function reviewQuoteApplication(p,id){
 const {rows,selected}=Lab.compareQuotes(p);
 const candidate=rows.find(row=>row.quote.id===id);
 check(candidate?.status==='ready','Chọn báo giá giao một đơn còn hiệu lực.');
 const before=selected?.quote,after=candidate.quote,sample=p.sample,selectedId=p.selected;
 const costs={...p.costs};
 const proposed={...costs,unit:after.unit,ship:after.ship,duty:after.duty};
 const delivery=quote=>quote?.days?quote.days+' ngày':'—';
 const supplier=quote=>quote?[quote.name,quote.supplierSku].filter(Boolean).join(' · '):'Chưa áp dụng báo giá';
 const comparison=[
  ['Nhà cung cấp',esc(supplier(before)),esc(supplier(after))],
  ['Cấu hình',esc(before?.variant||'—'),esc(after.variant)],
  ['ZIP giao hàng',esc(before?.zip||'—'),esc(after.zip)],
  ['Giao dự kiến',delivery(before),delivery(after)],
  ['Giá vốn đến tay / đơn',costs.unit>0?usd(shippedCost(costs)):'Chưa có giá nhập',usd(candidate.total)]
 ];
 const priced=costs.price>costs.discount;
 if(priced){
  const current=costs.unit>0?Lab.calc(costs):null;
  const next=Lab.calc(proposed);
  comparison.push(
   ['Lãi đóng góp trước CAC',usd(current?.cm??null),usd(next.cm)],
   ['Dư địa sau mức giữ lại và đệm rủi ro',usd(current?.stress??null),badge(usd(next.stress),next.stress>0?'green':'redtag')]
  );
 }
 const pricing=priced?'Dự tính mỗi đơn theo giá niêm yết '+usd(costs.price)+', mức giảm và các khoản phí đang ghi trên SKU.':
  'Thêm giá bán trong Lợi nhuận & quảng cáo để xem lãi dự kiến theo báo giá.';
 const simulated=structuredClone(p);
 Lab.applyQuote(simulated,after);
 const sampleEffect=sample?.result&&sample.result!=='pending'?(simulated.sample?
  '<p>Kết quả mẫu vẫn khớp nhà cung cấp, mã và cấu hình.</p>':'<p>Kết quả mẫu hiện tại sẽ chuyển vào lịch sử.</p>'):'';
 const checkoutEffect=Lab.checkoutStatus(p)==='passed'&&Lab.checkoutStatus(simulated)!=='passed'?
  '<p>Biên bản checkout thử hiện tại sẽ cần đối chiếu lại theo báo giá mới.</p>':'';
 const newerQuote=candidate.superseded?'<p>Đã có báo giá mới hơn cho cùng nhà cung cấp, biến thể và ZIP.</p>':'';
 const body=`<div class="wide" id="quote-apply-preview">${newerQuote}${table(['Mục','Hiện tại','Sau khi áp dụng'],comparison)}
  <p>${esc(pricing)}</p>${sampleEffect}${checkoutEffect}</div>`;
 return form('Xem trước khi áp dụng báo giá',body,()=>{
  const current=Lab.compareQuotes(p).rows.find(row=>row.quote.id===id);
  check(active()===p&&p.selected===selectedId&&p.sample===sample&&current?.quote===after&&
   Object.keys(costs).every(key=>p.costs[key]===costs[key]),'SKU hoặc báo giá đã thay đổi. Mở lại bản xem trước.');
  check(current.status==='ready','Báo giá đã hết hiệu lực. Chọn báo giá còn hiệu lực.');
  change(()=>Lab.applyQuote(p,current.quote));
 },'Xác nhận');
}
function box(p){
 const q=p.quotes.find(q=>q.id===p.selected);
 const copySource=p.opportunity&&mode==='cloud'&&!state.demo&&!readingOpportunity?
  btn('quoteFromOpportunity',p.quotes.some(q=>q.sourceRevision)?'Kiểm tra báo giá mới từ hồ sơ':'Chép báo giá từ hồ sơ','soft','','copy'):'';
 return lead('Nguồn hàng','Ghi giá giao một đơn, giá mẫu hoặc giá sỉ bằng USD.',btn('quote','Thêm báo giá','primary','','plus')+btn('rfq','Tạo bản hỏi giá','soft','','copy')+copySource)+
 quoteComparison(p)+
 sampling(p,q)+card('Kiểm chứng trước khi bán',checks(p,1,3)+tip('Chọn nhà cung cấp để cập nhật giá nhập, vận chuyển, thuế và đóng gói trong bảng lợi nhuận. Chi phí lịch sử không đổi.'),goto('wallet','Tính lợi nhuận'));
}
const listingText=p=>[p.offer.title||p.name,p.offer.copy,p.offer.policy].filter(Boolean).join('\n\n');
const checkoutLabels={missing:'Chưa có biên bản checkout',scope:'Cần thử lại đúng SKU, ZIP và cấu hình đang dùng',
 failed:'Thanh toán thử chưa thành công',mismatch:'Dữ kiện checkout chưa khớp',passed:'Checkout thử đã đối chiếu'};
const checkoutMismatchLabels={sku:'SKU',quantity:'Số lượng',currency:'Tiền tệ',zip:'ZIP',item:'Tiền hàng sau giảm',shipping:'Ship khách trả',total:'Tổng từ tiền hàng, ship và thuế'};
const checkoutScopeLabels={sku:'SKU',productUrl:'URL sản phẩm',offerCode:'Mã ưu đãi',quote:'Báo giá đang dùng',supplier:'Nhà cung cấp',
 variant:'Cấu hình',supplierSku:'Mã nhà cung cấp',deliveryDays:'Số ngày giao',policy:'Chính sách giao / hoàn',
 expectedItem:'Tiền hàng sau giảm',expectedShipping:'Ship khách trả',expectedZip:'ZIP'};
const checkoutMoneyFields=new Set(['item','shipping','total','expectedItem','expectedShipping']);
const checkoutAmount=(value,currency)=>currency&&currency!=='USD'&&value!=null?
 new Intl.NumberFormat('en-US',{style:'currency',currency,currencyDisplay:'code',minimumFractionDigits:2,maximumFractionDigits:2}).format(value):usd(value??null);
const checkoutCell=(key,value,currency)=>checkoutMoneyFields.has(key)?checkoutAmount(value,currency):esc(value||'—');
function checkoutDifferences({scopeChanges,mismatches},review){
 const scope=scopeChanges.length?`<div class="checkout-differences"><h3>Phạm vi đã đổi từ lần thử</h3><ul>${scopeChanges.map(({key,previous,current})=>{
  const summary=['policy','quote','productUrl'].includes(key)?'đã thay đổi':checkoutCell(key,previous)+' → '+checkoutCell(key,current);
  return '<li><strong>'+checkoutScopeLabels[key]+'</strong> · '+summary+'</li>';
 }).join('')}</ul></div>`:'';
 const observed=mismatches.length?`<div class="checkout-differences"><h3>Chênh lệch trong lượt thử</h3>${table(
  ['Mục','Theo dự kiến','Đã ghi nhận'],mismatches.map(({key,expected,observed})=>
   [esc(checkoutMismatchLabels[key]),checkoutCell(key,expected,key==='total'?review.observedCurrency:undefined),checkoutCell(key,observed,review.observedCurrency)]))}</div>`:'';
 return scope+observed;
}
const checkoutTotals=review=>[['Hàng',review.item],['Ship',review.shipping],['Thuế',review.tax],['Tổng',review.total]]
 .map(([title,amount])=>title+' '+checkoutAmount(amount,review.observedCurrency)).join(' · ');
const checkoutObserved=(review,includeZip=true)=>[review.observedSku,review.observedQuantity&&review.observedQuantity+' món',review.observedCurrency,includeZip&&'ZIP '+review.zip]
 .filter(Boolean).join(' · ');
function checkoutHistory(p){
 const entries=p.checkoutHistory??[];
 if(!entries.length)return '';
 return `<details class="checkout-history"><summary>Lịch sử checkout thử · ${entries.length}</summary><ul>${[...entries]
  .sort((a,b)=>b.date.localeCompare(a.date)).map(review=>{
   const {trialStatus}=Lab.checkoutComparison(p,review);
   const label=trialStatus==='passed'?'Khớp theo dữ liệu lúc thử':checkoutLabels[trialStatus];
   return `<li><b>${esc(review.date)} · ZIP ${esc(review.zip)}</b> · ${esc(label)}
    <p>${esc([checkoutObserved(review,false),review.variant,review.supplier].filter(Boolean).join(' · '))}</p>
    <p>${esc(checkoutTotals(review))}</p><p>${esc(review.note)}</p></li>`;
  }).join('')}</ul></details>`;
}
function checkoutNextSteps(plan){
 if(!plan.tasks.length)return '';
 const actions={page:()=>btn('offer','Mở thiết lập trang','text'),supply:()=>goto('box','Mở Nguồn hàng','text'),
  pricing:()=>goto('wallet','Mở chi phí','text')};
 return '<div class="checkout-next"><h3>Việc cần làm tiếp</h3><ol>'+plan.tasks.map(({key,text})=>
  '<li>'+esc(text)+(actions[key]?' '+actions[key]():'')+'</li>').join('')+'</ol></div>';
}
function checkoutRouteCard(p,plan){
 const labels={...checkoutLabels,passed:'Đã đối chiếu ZIP này',scope:'Phạm vi SKU đã đổi'};
 const routes=Lab.checkoutRouteReadings(p);
 const rows=routes.map(({record,status,shippingDelta,mismatches})=>{
  const money=value=>value===undefined?'—':record.observedCurrency?checkoutAmount(value,record.observedCurrency):esc(value.toFixed(2)+' · Chưa ghi tiền tệ');
  const delta=shippingDelta===null?'—':(shippingDelta>0?'+':'')+usd(shippingDelta);
  const details=[status==='mismatch'&&mismatches.length?'Cần kiểm tra '+mismatches.map(({key})=>checkoutMismatchLabels[key]).join(', '):'',record.note].filter(Boolean).join(' · ');
  return [`<strong>${esc(record.zip)}</strong><p>${esc(record.date)}</p>`,badge(labels[status]??'Thiếu dữ kiện',status==='passed'?'green':'amber')+`<p>${esc(details)}</p>`,
   money(record.shipping),money(record.tax),money(record.total),delta];
 });
 const body='<p>Dùng đơn thử để ghi phí giao và thuế ở ZIP khác. OneLab giữ lượt mới nhất cho tối đa '+Lab.checkoutRouteLimit+' ZIP.</p>'+
  (rows.length?table(['ZIP','Kết quả','Phí giao','Thuế','Tổng','Chênh phí giao với ZIP '+(plan.scope.expectedZip||'đang áp dụng')],rows):'');
 const scenario=routes.some(({status})=>status==='passed')&&p.costs.price>0&&p.costs.unit>0?goto('wallet','Mô phỏng lợi nhuận','text'):'';
 return card('Checkout ở ZIP khác',body+scenario,plan.canRecord?btn('checkoutRoute','Ghi lượt thử ZIP khác','soft'):'','checkout-routes');
}
function checkoutBrief(p){
 const {canCopy,scope,quantity,currency}=Lab.checkoutPlan(p);
 check(canCopy,'Cần trang HTTPS, báo giá có ZIP và cấu hình, cùng giá bán hợp lệ.');
 return ['Checkout thử · '+scope.sku,scope.productUrl,'Cấu hình · '+scope.variant,'Mã ưu đãi · '+(scope.offerCode||'Chưa ghi'),
  'Số lượng · '+quantity+' món · '+currency+' · ZIP '+scope.expectedZip,
  'Tiền hàng sau giảm · '+usd(scope.expectedItem)+' · Vận chuyển · '+usd(scope.expectedShipping)+' trước thuế',
  'Ghi lại SKU, số lượng, tiền tệ, các khoản và trạng thái thanh toán trên đơn thử.'].join('\n');
}
function checkoutCard(p){
 const review=p.checkoutReview,comparison=Lab.checkoutComparison(p),{status}=comparison,plan=Lab.checkoutPlan(p,comparison);
 const {canRecord,canCopy,scope,quantity,currency}=plan;
 const body=badge(checkoutLabels[status],status==='passed'?'green':'amber')+
  row('Đơn dự kiến cho '+esc(p.sku),quantity+' món · '+currency+(scope.expectedZip?' · ZIP '+esc(scope.expectedZip):'')+
   '<p>'+usd(scope.expectedItem)+' hàng + '+usd(scope.expectedShipping)+' vận chuyển, trước thuế</p>')+
  (review?row('Lần thử '+esc(review.date),esc(checkoutObserved(review)))+
   row('Số tiền tại checkout',checkoutTotals(review))+
   (comparison.trialStatus==='mismatch'&&review.expectedItem<=0?tip('Cần giá hàng dự kiến lớn hơn 0 để đối chiếu lượt thử.'):'')+
   '<p>'+esc(review.note)+'</p>':'')+
  checkoutDifferences(comparison,review)+checkoutNextSteps(plan)+checkoutHistory(p)+
  `<div class="tools">${canCopy?btn('copyCheckoutBrief','Sao chép dữ kiện thử','text','','copy'):''}${
   ext('https://help.shopify.com/en/manual/checkout-settings/test-orders','Hướng dẫn tạo đơn thử của Shopify')}</div>`;
 return card('Biên bản checkout thử',body,canRecord?btn('checkoutReview','Ghi lượt thử','soft'):'')+checkoutRouteCard(p,plan);
}
function store(p){
 const draft=workspaceDraft(p);
 return lead('Cửa hàng','Soạn nội dung cho một trang sản phẩm. Không tự đăng lên Shopify.',btn('offer','Sửa bản nháp','primary','','edit'))+
 `<div class="split"><div class="stack">${card('Trang sản phẩm',`<div class="preview"><small>${esc(p.sku)} · US</small><h2>${esc(p.offer.title||p.name)}</h2><strong>${p.costs.price?usd(p.costs.price-p.costs.discount):'Chưa đặt giá'}</strong><p>${esc(p.offer.copy||'Viết nỗi đau, cách dùng và bằng chứng từ mẫu thật.')}</p><p>${esc(p.offer.policy||'Thêm chính sách vận chuyển, trả hàng và hoàn tiền.')}</p></div><div class="tools">${btn('copyListing','Sao chép nội dung','soft','','copy')}${btn('listingCSV','Xem trước CSV nháp','soft','','download')}</div>${tip('Tệp sản phẩm chỉ tạo bản nháp. Soát giá, tồn kho, ảnh, vận chuyển, thuế và trạng thái trong Shopify trước khi đăng.')}`)}
 ${card('Điều kiện xuất CSV nháp',draft.blockers.length?shopifyDraftBlockers(draft.blockers):'<p>Đủ điều kiện tải CSV nháp cho SKU này.</p>')}
 ${card('Đối chiếu sau khi nhập Shopify',savedCatalogReview(p)+btn('verifyListing','Đối chiếu CSV từ Shopify','soft'))}
 </div><div class="stack">${card('Đường dẫn & ưu đãi',row('Mã ưu đãi',esc(p.offer.code))+row('URL',ext(p.offer.url,'Mở trang')||'Chưa có')+goto('video','Lập kế hoạch nội dung'))}${checkoutCard(p)}${card('Kiểm tra mở bán',checks(p,3,5)+ext('https://admin.shopify.com/','Mở Shopify Admin'))}</div></div>`;
}
function creativeSourceCard(posts){
 const sources=new Map();
 for(const {id,planSource} of posts){
  if(!planSource)continue;
  const key=planSource.id+'#'+planSource.revision;
  if(!sources.has(key))sources.set(key,{source:planSource,clips:[]});
  sources.get(key).clips.push(id);
 }
 if(!sources.size)return '';
 return card('Nguồn kế hoạch clip',[...sources.values()].map(({source,clips})=>row(
  `<strong>Bản ${source.revision} dùng để lập kế hoạch</strong><p>${esc(clips.join(', '))}</p>`,
  `<a href="${opportunityHref(source)}">Mở hồ sơ hiện tại</a>`)).join(''),'','creative-sources');
}
let clipView={product:'',filter:'all'};
const clipFilters={all:'Tất cả',due:'Đến lịch đăng',incomplete:'Đã đăng cần bổ sung',ready:'Đã đăng đủ dữ kiện'};
const clipGapLabels={hook:'Thiếu câu mở đầu',demo:'Thiếu cảnh minh chứng',date:'Thiếu ngày đăng',
 future:'Ngày đăng ở tương lai',link:'Thiếu link bài đăng',duplicate:'Trùng link bài đăng'};
function clipScheduleGroups(posts,today){
 const rows=Lab.contentSchedule(posts,today);
 return {all:rows,due:rows.filter(row=>row.due),incomplete:rows.filter(row=>row.gaps.length),ready:rows.filter(row=>row.ready)};
}
function clipSchedule(p){
 if(clipView.product!==p.id)clipView={product:p.id,filter:'all'};
 const today=day(),groups=clipScheduleGroups(p.posts,today),rows=groups.all;
 const visible=new Set(groups[clipView.filter]);
 const columns=p.angles.map((angle,i)=>{
  const clips=rows.slice(i*4,i*4+4).filter(row=>visible.has(row));
  return clips.length?card(angle,clips.map(({clip:v,gaps,due,ready})=>`<article class="post"><div class="row"><b>${esc(v.id)}</b>${badge(v.status,ready?'green':'')}</div>
 <h3>${esc(v.hook||'Chưa viết câu mở đầu')}</h3><p>${esc(v.demo||'Thêm cảnh demo hoặc CTA')}</p>
 ${due||gaps.length?`<div class="tools">${due?badge(v.date===today?'Đến lịch hôm nay':'Đã qua ngày dự kiến','amber'):''}${gaps.map(key=>badge(clipGapLabels[key],'amber')).join('')}</div>`:''}
 <div class="row"><small>${esc(v.channel)} · ${esc(date(v.date))}</small>${ext(v.link,'Video')}</div>
 <div class="tools">${btn('post','Sửa','text',v.id,'edit')}${btn('utm','Link UTM','text',v.id,'copy')}${ready&&!v.organicOffer?btn('recoverOrganicOffer','Bổ sung điều kiện bán','text',v.id):''}</div></article>`).join('')):'';
 }).join('');
 return `<div class="tools board-filters" role="group" aria-label="Lọc lịch clip">${Object.entries(clipFilters).map(([key,label])=>
  `<button type="button" class="soft" data-action="filterClips" data-id="${key}" aria-pressed="${clipView.filter===key}">${label} · ${groups[key].length}</button>`).join('')}</div>
  <p id="clip-result-count" class="note" role="status" tabindex="-1">${visible.size?'Hiện '+visible.size+' / '+rows.length+' clip':'Không có clip trong bộ lọc này.'}</p>
  ${columns?`<div class="columns">${columns}</div>`:''}`;
}
function video(p){
 const calendar=Lab.contentSchedule(p.posts).some(row=>row.scheduled)?btn('postCalendar','Tải lịch .ics','soft','','download'):'';
 return lead('Thử nghiệm nội dung','3 góc bán × 2 câu mở đầu × 2 lần quay · cùng giá, ưu đãi và trang đích.',btn('importCreative','Nhập kế hoạch CSV / JSON','soft')+btn('angles','Đặt 3 góc','soft','','edit')+btn('postCSV','Xuất lịch','primary','','download')+calendar)+
 tip('Ghi ngày, nội dung và link riêng cho đủ 12 clip. Dùng clip thật để chứng minh. Link bio dùng chung không thể quy đơn về từng clip: chọn unknown. Sao chép link chỉ tạo UTM, không đăng video.')+creativeSourceCard(p.posts)+
 `<section id="clip-view" aria-label="Lịch nội dung">${clipSchedule(p)}</section>`;
}
function byGroup(rows,key){
 const groups=[...new Set(rows.map(key))];
 return groups.length?table(['Nhóm','Phiên','Đơn','Doanh thu thuần','Lãi đóng góp','Lãi / 100 phiên'],groups.map(k=>{const a=aggregate(rows.filter(r=>key(r)===k));return [esc(k),a.sessions,a.orders,usd(a.net),usd(a.profit),usd(a.p100)]})):empty('Chưa có số liệu cho nhóm này.');
}
function rollupTable(rollups,allowEdit){
 const limit=30;
 const sorted=[...rollups].sort((a,b)=>Number(!!b.exceeded.length)-Number(!!a.exceeded.length)||b.total.date.localeCompare(a.total.date));
 const rows=sorted.slice(0,limit).map(({total,reported,count,exceeded,unallocated})=>{
  const scope=esc(total.date)+'<small>'+esc(total.channel)+' · '+esc(mediumNames[total.medium])+'</small>';
  const counts=row=>row.sessions+' phiên · '+row.orders+' đơn';
  const excess=exceeded.map(k=>fields[k]+' '+metricValue(k,total[k])+' → '+metricValue(k,reported[k])).join(' · ');
  const state=exceeded.length?badge('Chi tiết vượt tổng','redtag')+'<p>'+esc(excess)+'</p>':
   !count?badge('Chỉ có dòng tổng'):unallocated.length?badge('Còn phần chưa có chi tiết','amber'):badge('Khớp','green');
  return [scope,counts(total),count?counts(reported):'—',state,...(allowEdit?[`<div class="tools">${btn('metricScope','Xem dòng chi tiết','text',metricKey(total))}${btn('metric','Sửa tổng','text',metricKey(total))}</div>`]:[])];
 });
 return table(['Phạm vi','Dòng tổng','Cộng các dòng chi tiết','Đối chiếu',...(allowEdit?['']:[])],rows)+
  (sorted.length>limit?'<p>Hiện '+limit+' nhóm, ưu tiên nhóm có chênh lệch.</p>':'');
}
const metricViewDate=p=>metricView.product===p.id?metricView.date:'';
const metricViewRange=p=>metricView.product===p.id?metricView.range:null;
const organicViewChannel=p=>metricView.product===p.id?metricView.organicChannel:'';
const organicViewClip=p=>metricView.product===p.id?metricView.organicClip:'';
function visibleMetricRows(p){
 const date=metricViewDate(p),range=metricViewRange(p),channel=organicViewChannel(p),clip=organicViewClip(p);
 const rows=range?rowsInRange(p.metrics,range):p.metrics;
 return rows.filter(row=>(!date||row.date===date)&&
  (channel?row.channel===channel&&row.medium==='organic'&&(!clip||row.creative===clip):
   filter==='all'||row.medium===filter));
}
const clipAttributionReasons={unknown:'Số liệu được ghi Không gắn clip',publication:'Clip chưa đăng hoặc thiếu ngày, nội dung hay link bài đăng',
 channel:'Kênh báo cáo khác kênh của clip',date:'Ngày báo cáo trước ngày đăng clip',sessions:'Dòng báo cáo chưa có phiên',
 refunded:'Toàn bộ đơn trên dòng này đã hoàn',unallocated:'Đơn hoàn toàn bộ chưa phân bổ có thể làm hết số đơn còn lại'};
const clipAttributionLabel=({reason,missing})=>clipAttributionReasons[reason]+(missing?' · '+missing+' đơn chưa phân bổ':'');
function organicClipIssuesCard(p,rows){
 const issues=Lab.organicClipIssues(p,rows).sort((a,b)=>b.row.date.localeCompare(a.row.date)||b.row.orders-a.row.orders);
 if(!issues.length)return '';
 const items=issues.slice(0,30).map(issue=>{
  const {row}=issue;
  return [esc(row.date)+'<small>'+esc(row.channel)+'</small>',esc(creativeName(row.creative)),row.orders-row.refundOrders,
   esc(clipAttributionLabel(issue)),`<div class="tools">${btn('metric','Sửa số liệu','text',metricKey(row))}${
    issue.reason==='publication'||issue.reason==='channel'||issue.reason==='date'?btn('post','Kiểm tra clip','text',row.creative):''}</div>`];
 });
 return card('Đơn organic chưa đủ căn cứ gắn với clip',table(['Ngày và kênh','Phạm vi / clip','Đơn sau hoàn toàn bộ','Lý do',''],items)+
  (issues.length>items.length?`<p>Hiện ${items.length}/${issues.length} dòng gần nhất. Lọc ngày hoặc kỳ để xem thêm.</p>`:''),'','organic-clip-issues');
}
function chart(p){
 const rows=visibleMetricRows(p),report=Lab.reconcileMetrics(rows),a=aggregate(report.primary),date=metricViewDate(p),range=metricViewRange(p);
 const scope=metricView.product===p.id?metricView:{};
 rememberLedgerView({...scope,product:p.id,filter});
 const diag=!a.sessions?'Chưa có phiên. Kiểm tra link và nguồn truy cập.':!a.cart&&!a.orders?'Đã có phiên nhưng chưa thêm giỏ. Kiểm tra giá, demo và trang bán.':a.checkout&&!a.orders?'Kiểm tra phí ship, thời gian giao và thanh toán.':a.profit<0?'Lãi đóng góp âm. Xem lại biến phí và chi phí nội dung.':'Đọc lãi trên 100 phiên và đối chiếu các đơn đã hoàn trước khi so sánh.';
 return lead('Đo lường','Tổng hợp theo ngày, kênh, nguồn và clip. Đối soát theo cùng kỳ.',btn('metricsCSV','Xuất CSV','soft','','download')+btn('importMetrics','Nhập CSV','soft')+btn('metric','Ghi số liệu','primary','','plus'))+
 (date?`<div class="tools" id="metric-date-filter" tabindex="-1"><span>Ngày ghi số liệu ${esc(date)}${scope.organicChannel?' · Organic · '+esc(scope.organicChannel):''}${scope.organicClip?' · '+esc(scope.organicClip):''}</span>
  ${btn('clearMetricDate',scope.organicChannel?'Bỏ bộ lọc':'Bỏ lọc ngày','text')}${btn('crossMetricOrder',scope.organicChannel?'Mở đơn cùng kênh':'Mở sổ đơn cùng ngày','soft')}
  ${btn('salesPeriod','Quay lại kỳ đối soát','soft','return')}</div>`:'')+
 (range?`<div class="tools" id="metric-range-filter" tabindex="-1"><span>Kỳ báo cáo ${overviewDate(range.from)} – ${overviewDate(range.to)}</span>
  ${btn('clearMetricDate','Bỏ lọc kỳ','text')}${btn('crossMetricOrder','Mở sổ đơn cùng kỳ','soft')}</div>`:'')+
 (scope.organicChannel?'':`<div class="tools filter">${['all',...mediumList].map(k=>btn('filter',mediumNames[k]??'Tất cả',filter===k?'primary':'',k)).join('')}</div>`)+
 `<div class="kpis">${kpi('Phiên',rows.length?a.sessions:'—',a.cart+' phiên thêm giỏ')}${kpi('Đã thu',rows.length?a.orders:'—',a.checkout+' phiên checkout')}${kpi('Lãi / 100 phiên',usd(a.p100),rows.length?usd(a.profit)+' đóng góp':'Chưa có báo cáo')}${kpi('Khách mới',rows.length?a.customers:'—',a.refundOrders+' đơn hoàn toàn bộ')}</div>`+
 card('Đối soát theo kỳ','<p>Xem báo cáo marketing và sổ đơn của cùng SKU theo ngày tạo đơn.</p>',btn('salesPeriod','Mở đối soát','soft'))+
 (report.rollups.length?card('Đối soát dòng tổng','<div id="metric-rollups" tabindex="-1">'+
   tip('Chỉ số chung dùng dòng tổng khi có cùng ngày, kênh và nguồn. Các dòng chi tiết dùng để xem phân bổ theo clip.')+
   rollupTable(report.rollups,true)+'</div>'):'')+organicClipIssuesCard(p,rows)+
 card('Chi tiết theo góc bán',byGroup(report.detail,r=>r.creative==='unknown'?'Không gắn clip':'A'+r.creative[1]+' · '+p.angles[Number(r.creative[1])-1])+tip(diag)+checks(p,5,6))+
 card('Nhật ký số liệu',rows.length?table(['Ngày','Kênh','Nguồn','Phạm vi / clip','Phiên','Đơn','Lãi',''],[...rows].sort((a,b)=>b.date.localeCompare(a.date)).map(r=>[esc(r.date),esc(r.channel),esc(mediumNames[r.medium]),esc(creativeName(r.creative)),r.sessions,r.orders,usd(aggregate([r]).profit),controls(metricKey(r),'metric','deleteMetric')])):empty(date?'Chưa có dòng số liệu khớp bộ lọc của ngày này.':'Chưa có dòng nào. Nhập tay hoặc dùng mẫu CSV.'),btn('sampleCSV','Tải CSV mẫu','text'))+
 tip('Dùng total cho dòng tổng ngày × kênh × nguồn. Dùng unknown cho phần chưa gắn clip trong phạm vi đó. Chi phí mẫu và sản xuất nội dung phân bổ một lần.');
}
const orderGroups={all:'Tất cả',attention:'Cần xử lý',late:'Quá hạn',returns:'Yêu cầu trả',upcoming:'Sắp đến hạn',unscheduled:'Chưa có ngày hẹn'};
const boardOrderGroups=['late','returns','upcoming','unscheduled'];
const orderPageSize=25;
function rememberLedgerView(view){
 const saved={...view};
 if(Object.hasOwn(saved,'query')&&!/^[A-Za-z0-9_#-]{0,50}$/.test(saved.query.trim()))saved.query='';
 try{history.replaceState({...history.state,ledger:{...saved,screen:page}},'');}catch{/* Keep the current view if history storage is unavailable. */}
}
function restoreLedgerView(){
 if(page!=='truck'&&page!=='chart')return;
 const product=active()?.id,view=history.state?.ledger;
 const saved=view?.screen===page&&view.product===product&&product?view:{};
 const readRange=range=>range&&Lab.validDate(range.from)&&Lab.validDate(range.to)&&range.from<=range.to?{from:range.from,to:range.to}:undefined;
 const date=Lab.validDate(saved.date)?saved.date:undefined;
 const organicChannel=date&&typeof saved.organicChannel==='string'&&/^[a-z0-9_]+$/.test(saved.organicChannel)?saved.organicChannel:undefined;
 const organicClip=organicChannel&&typeof saved.organicClip==='string'&&/^a[1-3]h[12]v[12]$/.test(saved.organicClip)?saved.organicClip:undefined;
 const scope={product,date,range:readRange(saved.range),period:readRange(saved.period),organicChannel,organicClip};
 if(page==='chart'){
  metricView=scope;
  filter=mediumList.includes(saved.filter)?saved.filter:'all';
 }else orderView={...scope,group:Object.hasOwn(orderGroups,saved.group)?saved.group:'all',
  query:typeof saved.query==='string'&&/^[A-Za-z0-9_#-]{0,50}$/.test(saved.query.trim())?saved.query:'',
  page:Number.isSafeInteger(saved.page)&&saved.page>=0?saved.page:0};
}
function ordersInView(orders){
 if(orderView.organicChannel)return orders.filter(order=>order.date===orderView.date&&order.orderSource==='organic'&&
  order.organicChannel===orderView.organicChannel&&order.paid>0&&(!orderView.organicClip||order.organicClip===orderView.organicClip));
 if(orderView.date)return orders.filter(order=>order.date===orderView.date);
 return orderView.range?rowsInRange(orders,orderView.range):orders;
}
function filteredOrderQueue(queue){
 const query=orderView.query.trim().toLowerCase();
 return queue.items.filter(({order,group})=>order.ref.toLowerCase().includes(query)&&
  (orderView.group==='all'||group===orderView.group||orderView.group==='attention'&&['late','returns'].includes(group)));
}
function orderList(queue){
 const visible=filteredOrderQueue(queue);
 const lastPage=Math.max(0,Math.ceil(visible.length/orderPageSize)-1);
 orderView.page=Math.min(Math.max(orderView.page,0),lastPage);
 rememberLedgerView(orderView);
 const start=orderView.page*orderPageSize;
 const subset=visible.slice(start,start+orderPageSize);
 const summary=visible.length?`Hiện ${start+1}–${start+subset.length} / ${visible.length} đơn`:'Không có đơn khớp bộ lọc';
 const paging=lastPage>0?`<div class="tools order-pagination" aria-label="Trang sổ vận hành">
  <button type="button" data-action="orderPage" data-id="previous" ${orderView.page===0?'disabled':''}>Trang trước</button>
  <button type="button" data-action="orderPage" data-id="next" ${orderView.page===lastPage?'disabled':''}>Trang sau</button>
 </div>`:'';
 const details=subset.length?table(['Mã / SL','Tình trạng','Ngày hẹn','Ngày tạo','Đã thu','Đã hoàn',''],subset.map(({order:o,group})=>{
  const deadline=group==='late'?'Trễ hẹn':group==='upcoming'?'Sắp đến hạn':group==='unscheduled'?'Chưa có ngày hẹn':'';
  const linkShopify=!o.sync&&!/^S-[a-f0-9]{16}$/.test(o.ref)?btn('linkManualShopOrder','Liên kết mã Shopify','text',o.ref):'';
  return ['<b>'+esc(o.ref)+'</b> × '+o.qty+'<p>'+esc(o.note)+'</p>'+btn('order','Sửa','text',o.ref,'edit')+linkShopify,
   badge(o.status,group==='late'||group==='returns'?'redtag':o.status==='Đã giao'?'green':'')+
   (deadline?'<p>'+deadline+'</p>':'')+(o.sync?'<p>'+esc(o.sync)+'</p>':'')+
   (o.orderSource==='organic'?'<p>'+esc('Organic · '+o.organicChannel+' · '+o.organicClip)+'</p>':o.orderSource==='other'?'<p>Nguồn khác</p>':''),
   esc(o.due||'—'),esc(o.date),usd(o.paid),usd(o.refunded),btn('deleteOrder','Xóa','text red',o.ref,'x')];
 })):'';
 const exportButton=visible.length&&(orderView.group!=='all'||orderView.query.trim())?
  `<div class="tools">${btn('orderCSV','Xuất CSV theo bộ lọc','text','filtered','download')}</div>`:'';
 return `<p id="order-result-count" tabindex="-1" role="status">${summary}</p>`+exportButton+details+paging;
}
function drawOrderList(){
 const target=$('#order-results');
 if(target)target.innerHTML=orderList(Lab.deliveryQueue(ordersInView(active().orders)));
}
function truck(p){
 if(orderView.product!==p.id)orderView={product:p.id,group:'all',query:'',page:0};
 const orders=ordersInView(p.orders),queue=Lab.deliveryQueue(orders),{counts}=queue,delivered=orders.filter(o=>o.status==='Đã giao').length;
 const {date,range,organicChannel,organicClip}=orderView;
 const filters=`<div class="tools order-filters" role="group" aria-label="Lọc đơn">
  ${Object.entries(orderGroups).map(([key,label])=>`<button type="button" class="soft" data-action="filterOrders"
   data-id="${key}" aria-pressed="${orderView.group===key}">${label} · ${counts[key]}</button>`).join('')}</div>
  <label class="order-search">Tìm mã đơn<input type="search" id="order-query" maxlength="50" value="${esc(orderView.query)}"></label>
  ${date||range?`<div class="tools" id="order-date-filter"><span>${date?'Ngày tạo '+esc(date):'Kỳ ngày tạo '+overviewDate(range.from)+' – '+overviewDate(range.to)}${organicChannel?' · Đơn organic đã thu · '+esc(organicChannel):''}${organicClip?' · '+esc(organicClip):''}</span>
   ${btn('clearOrderDate',organicChannel?'Bỏ bộ lọc':date?'Bỏ lọc ngày':'Bỏ lọc kỳ','text')}
   ${btn('crossMetricOrder',organicChannel?'Mở Đo lường cùng kênh':date?'Mở Đo lường cùng ngày':'Mở Đo lường cùng kỳ','soft')}
   ${btn('salesPeriod',date?'Quay lại kỳ đối soát':'Mở đối soát','soft',date?'return':'')}
   ${orders.length?btn('orderCSV',date?'Xuất CSV theo ngày':'Xuất CSV theo kỳ','text','scoped','download'):''}</div>`:''}
  <div id="order-results">${orderList(queue)}</div>`;
 return lead('Giao & hoàn','Theo dõi công việc bằng mã ẩn danh. Không nhập tên, địa chỉ, số điện thoại của khách.',btn('snapshot','Nhập Shopify JSON','soft')+btn('order','Thêm đơn','primary','','plus'))+
 `<div class="kpis">${kpi('Đơn đã ghi',orders.length,'Không cộng vào Đo lường')}${kpi('Đang giao',orders.filter(o=>o.status==='Đang giao').length,delivered+' đơn đã giao')}${kpi('Quá hạn',orders.filter(overdue).length,'Theo ngày hẹn')}${kpi('Tiền hoàn',usd(orders.reduce((s,o)=>s+o.refunded,0)),orders.filter(o=>o.status==='Yêu cầu trả').length+' yêu cầu chờ')}</div>`+
 card('Sổ vận hành',orders.length||date||range?filters:empty('Chưa có đơn. Ghi tay hoặc nhập ảnh chụp dữ liệu từ bộ chuyển đổi Shopify.'),btn('orderCSV','Xuất toàn bộ CSV','text','','download'))+
 card('Đối soát',checks(p,6,7)+tip('Sổ vận hành tách khỏi số liệu marketing. Tiền thu có thể bao gồm thuế và phí vận chuyển. FULFILLED chỉ có nghĩa đã hoàn tất xử lý, không xác nhận khách nhận được hàng. Đổi trạng thái thủ công sau khi kiểm tra tracking. Thao tác ở đây không giao hàng hay chuyển tiền thật.'));
}
function wallet(p){
 const c=calc(p.costs),f=workflow(state,p),g=f.g,hasCosts=p.costs.unit>0&&p.costs.price>0;
 const today=day(),progress=Lab.adTrialProgress(p,today);
 const paidReport=Lab.reconcileMetrics(p.metrics.filter(r=>r.medium==='paid')),paidRows=paidReport.primary,paid=aggregate(paidRows);
 const attributed=row('Organic sau hoàn toàn bộ','<b>'+(g.a.orders-g.a.refundOrders)+'/10 đơn</b>')+
  row('Có đơn gắn clip đã đăng',g.conflict?'Cần đối soát dòng tổng':'<b>'+g.days+'/3 ngày · '+g.clips+'/2 clip</b>')+
  row('Organic đã giao, còn tiền thu và đã đối chiếu clip','<b>'+g.delivered+'/3 đơn</b>')+
  (g.unattributedDelivered?tip(g.unattributedDelivered+' đơn đã giao còn tiền thu chưa xác định nguồn.')+goto('truck','Mở sổ đơn','text'):'')+
  (g.deliveryClipIssues?tip(g.deliveryClipIssues+' đơn organic đã giao cần kiểm tra lại ngày đăng hoặc kênh của clip.')+goto('truck','Mở sổ đơn','text'):'')+
  (g.unresolved?tip(g.unresolved+' đơn hoàn toàn bộ chưa phân bổ theo clip trong các nhóm có đơn gắn clip.')+goto('chart','Đối soát dòng tổng','text'):'');
 return lead('Lợi nhuận & quảng cáo','Kịch bản cho một đơn chuẩn. USD, không tính thuế bán hàng thu hộ.',btn('costs','Sửa chi phí','primary','','edit'))+
 `<div class="kpis">${kpi('Thu / đơn',usd(p.costs.price?c.revenue:null),'Sau giảm giá + ship thu')}${kpi('Biến phí / đơn',usd(p.costs.unit?c.cost:null),'Gồm dự phòng hoàn')}${kpi('Lãi trước ads',usd(hasCosts?c.cm:null),hasCosts?pct(c.margin)+' trên doanh thu':'Cần giá bán và giá nhập')}${kpi('CAC mục tiêu',usd(hasCosts?c.goal:null),'Sau dự phòng xấu: '+usd(hasCosts?c.stress:null),hasCosts&&c.stress<=0?'loss':'')}</div>
 <div class="split"><div class="stack">${priceLab(p)}${card('Cấu phần theo đơn',Object.entries(costNames).map(([key,label])=>row(esc(label),'<b>'+(key==='rate'?p.costs.rate+'%':usd(p.costs[key]))+'</b>')).join(''))}</div>
 <div class="stack">${card('Điều kiện thử nhỏ',attributed+gateBody(f)+row('Trần CAC thận trọng',f.pass?usd(g.cap):'Chưa đạt')+tip('Mốc gợi ý, không bảo đảm thắng. Lấy mức thấp hơn giữa dự phóng và lãi organic/đơn, trừ mức muốn giữ và chi phí tăng. Không tự chạy ads.'))}
 ${adDecisionCard(p,f,today,progress)}
 ${progress?adTrialCard(p.adDecision,progress):''}
 ${p.adTrialHistory?.length?adTrialHistoryCard(p.adTrialHistory):''}
 ${card('Kết quả đã ghi theo kỳ','<p>So số đơn và xem tiền thu, hoàn, chi phí theo cùng kỳ.</p>',btn('salesPeriod','Mở đối soát','soft'))}
 ${card('Tổng paid đã ghi',!paidRows.length?empty('Chưa nhập báo cáo quảng cáo.'):
  (paidReport.rollups.some(group=>group.exceeded.length)?tip('Chi tiết paid vượt số tổng ở một số nhóm. Các chỉ số dùng dòng tổng đã nhập.')+goto('chart','Đối soát báo cáo'):'')+
  row('Chi quảng cáo',usd(paid.spend))+row('Khách mới',paid.customers)+row('CAC đã đo',usd(paid.cac))+row('Đóng góp sau ads',usd(paid.profit))+tip('Chỉ xem xét tăng khi nhiều ngày có CAC dưới trần, đóng góp dương và giao hàng ổn. Lãi đóng góp chưa trừ chi phí cố định và thuế thu nhập.'))}</div></div>`;
}
const adChoices={organic:'Giữ organic',test:'Thử quảng cáo nhỏ',stop:'Dừng thử'};
const adStatusText={
 missing:'Chưa ghi quyết định',organic:'Đang giữ organic',stop:'Đã chọn dừng thử',ready:'Quyết định thử còn hiệu lực',
 expired:'Đã hết ngày thử',scope:'SKU, báo giá, giá hoặc trang bán đã đổi',ineligible:'SKU hiện chưa đủ điều kiện thử',
 cap:'CAC đã ghi vượt trần hiện tại',dataConflict:'Cần đối soát báo cáo paid trong kỳ',limit:'Đã chạm giới hạn kế hoạch thử'
};
const adLimitLabels={budget:'Chi đã chạm ngân sách',maxCac:'CAC đã vượt mức tối đa',lossLimit:'Lỗ đóng góp đã chạm ngưỡng'};
function adDecisionCard(p,f,today,progress){
 const record=p.adDecision,status=Lab.adDecisionStatus(p,f,today,progress);
 const summary=record?row('Quyết định ngày '+esc(record.date),esc(adChoices[record.status]))+'<p>'+esc(record.note)+'</p>':'';
 const limits=record?.status==='test'?
  row('Hạn thử',esc(record.until))+row('Tổng ngân sách',usd(record.budget))+row('CAC tối đa',usd(record.maxCac))+row('Ngưỡng dừng lỗ',usd(record.lossLimit)):'';
 const actions=state.demo?tip('Ghi quyết định trên SKU thật.'):
  '<div class="tools">'+btn('adDecision','Giữ organic','soft','organic')+
  (f.pass?btn('adDecision','Ghi kế hoạch thử','soft','test'):'')+btn('adDecision','Dừng thử','text','stop')+'</div>';
 return card('Quyết định quảng cáo','<div id="ad-decision" tabindex="-1">'+badge(adStatusText[status],status==='ready'?'green':'amber')+
  summary+limits+actions+'</div>');
}
function adTrialCard(record,{from,to,dates,totals,conflict,limits}){
 const period='<p>'+esc(from)+' → '+esc(to)+(dates.length?' · '+dates.length+' ngày có báo cáo · mới nhất '+esc(dates.at(-1)):'')+'</p>';
 const comparisons=totals?
  row('Đã chi / Ngân sách','<b>'+usd(totals.spend)+' / '+usd(record.budget)+'</b>')+
  row('CAC đo được / Tối đa','<b>'+usd(totals.cac)+' / '+usd(record.maxCac)+'</b>')+
  row('Lãi đóng góp sau ads','<b>'+usd(totals.profit)+'</b>')+
  row('Ngưỡng dừng lỗ',usd(record.lossLimit))+
  (totals.cac===null?tip('Cần có khách mới trong báo cáo để tính CAC.'):''):
  empty('Chưa có báo cáo paid trong kỳ thử.');
 const alerts=conflict?tip('Chi tiết paid vượt dòng tổng. Các số dưới đây dùng dòng tổng đã nhập.'):
  limits.map(key=>tip(adLimitLabels[key])).join('');
 return card('Theo dõi kỳ thử','<div id="ad-trial-progress">'+period+alerts+comparisons+
  '<p>Chỉ tính dữ liệu paid đã nhập của SKU trong kỳ, gộp các kênh và dùng dòng tổng nếu có.</p></div>',
  goto('chart','Mở Đo lường','text'));
}
function adTrialHistoryCard(history){
 const reasons={organic:'Chuyển về organic',stop:'Dừng thử',expired:'Hết kỳ',scope:'Đổi phạm vi thử'};
 const entries=history.map(trial=>{
  const dateRange=esc(trial.starts??trial.date)+' → '+esc(trial.closedOn);
  const cac=trial.customers?money(trial.spend/trial.customers):null;
  const result=trial.reportDays?row('Đã chi',usd(trial.spend))+row('Khách mới',trial.customers)+
   row('CAC đo được',usd(cac))+row('Lãi đóng góp sau ads',usd(trial.profit))+
   '<p>'+trial.reportDays+' ngày có báo cáo · mới nhất '+esc(trial.lastReport)+'</p>':
   empty('Chưa có báo cáo paid khi đóng kỳ.');
  return '<details><summary>'+dateRange+' · '+esc(reasons[trial.reason])+'</summary>'+
   '<p>Ghi ngày '+esc(trial.archivedOn)+' · '+esc(trial.closeNote)+'</p>'+result+
   (trial.conflict?tip('Chi tiết paid vượt dòng tổng tại thời điểm đóng kỳ. Số lưu dùng dòng tổng.'):'')+
   '<p>Giới hạn đã duyệt · '+usd(trial.budget)+' ngân sách · '+usd(trial.maxCac)+' CAC · '+usd(trial.lossLimit)+' lỗ</p></details>';
 }).join('');
 return card('Lịch sử kỳ thử','<div id="ad-trial-history">'+entries+
  '<p>Số liệu được giữ theo báo cáo đã nhập tại thời điểm đóng kỳ.</p></div>');
}
function adDecisionForm(p,status){
 check(!state.demo&&Object.hasOwn(adChoices,status),'Chọn SKU thật và quyết định phù hợp.');
 const f=workflow(state,p),prior=p.adDecision?.status===status?p.adDecision:null;
 const test=status==='test';
 if(test)check(f.pass,'Hoàn thành các điều kiện thử nhỏ trước khi ghi kế hoạch.');
 const inputs=test?field('until','Ngày kết thúc thử',prior?.until>=day()?prior.until:'','date',`required min="${day()}"`)+
  number('budget','Tổng ngân sách (USD)',prior?.budget??'')+
  number('maxCac','CAC tối đa (USD)',prior?.maxCac??'')+
  number('lossLimit','Ngưỡng dừng lỗ (USD)',prior?.lossLimit??'')+
  '<p class="hint wide">Trần CAC hiện tại '+usd(f.g.cap)+'. Cập nhật kế hoạch trong kỳ vẫn giữ ngày bắt đầu. Quản lý lệnh dừng tại nền tảng quảng cáo.</p>':'';
 const editor=form(adChoices[status],inputs+field('note',test?'Cách theo dõi hoặc điều kiện dừng bổ sung':'Lý do quyết định',prior?.note??'','area','required',true),d=>{
  check(active()===p,'SKU đang xem đã thay đổi. Mở lại quyết định.');
  const values={status,note:d.note,...(test?{until:d.until,budget:Number(d.budget),maxCac:Number(d.maxCac),lossLimit:Number(d.lossLimit)}:{})};
  const update=Lab.adDecisionUpdate(p,values,workflow(state,p));
  change(()=>{Object.assign(p,update);},'Đã ghi quyết định quảng cáo');
 },'Lưu quyết định');
 editor.elements.namedItem('note').maxLength=400;
}
function data(p){
 return lead('Dữ liệu & sao lưu',writer?.localInstance?'SQLite giữ cả hồ sơ cơ hội và lịch sử đã lưu. JSON dùng để chuyển dữ liệu SKU.':'Dữ liệu thật đồng bộ khi máy chủ kết nối. Bản mô phỏng chỉ trong phiên tạm.')+
 card('Không gian làm việc',`<p>${state.products.length} SKU · ${state.demo?'Dữ liệu giả lập. Dùng “Bắt đầu” để tạo không gian sạch.':'Đang dùng dữ liệu của bạn.'}</p>
 <div class="tools">${localBackupButton()}${btn('backup','Sao lưu SKU dạng JSON','primary','','download')}${btn('restore','Khôi phục JSON','soft')}${state.demo?btn('start','Bắt đầu','soft'):''}${btn('raw','Tải bản V1','soft')}${writer?btn('history','Lịch sử đồng bộ','soft'):''}</div>
 ${tip('Sao lưu trước khi nhập hoặc thay thế. Không tự nạp dữ liệu V1. Không lưu mật khẩu, mã API, đường dẫn bí mật hay thông tin khách hàng. Mở một tab duy nhất để tránh xung đột.')}`)+
 card('Nhập báo cáo marketing',`<p>Xuất dữ liệu tổng hợp từ Shopify, chuẩn hóa theo mẫu rồi nhập cho SKU <b>${esc(p.sku)}</b>. Không nhập trực tiếp tệp khách hàng hay tệp đơn hàng gốc.</p>
 <div class="tools">${btn('sampleCSV','Tải CSV mẫu','soft')}${btn('importMetrics','Nhập CSV tổng hợp','soft')}${btn('snapshot','Nhập Shopify JSON','soft')}</div>
 ${tip('CSV: UTF-8, dấu phẩy, thập phân dấu chấm. Ngày theo YYYY-MM-DD. shopify-ops/v1: bộ chuyển đổi chỉ đọc trong thư mục integrations của mã nguồn. Chưa kết nối trực tiếp Shopify.')}`)+
 card('Về OneLab','<p>Quản lý một sản phẩm mỗi lần. Các SKU được tách riêng. Dữ liệu mẫu không phải kết quả kinh doanh. Các link tìm kiếm mở dịch vụ bên ngoài và chỉ chuyển từ khóa bạn chọn.</p>'+ext('https://help.shopify.com/en/manual/promoting-marketing/create-marketing/campaigns/understanding-campaigns','Hướng dẫn Shopify Campaigns'));
}
const modal=$('#modal');
let editorOpener=null;
function restoreEditorFocus(){
 if(modal.open)return;
 const opener=editorOpener;editorOpener=null;
 const hasFocus=()=>{
  const focused=document.activeElement;
  return focused&&focused!==document.body&&focused!==document.documentElement&&!modal.contains(focused);
 };
 if(hasFocus())return;
 const target=$('#content');
 if(!opener||opener.page!==page||opener.product!==active()?.id){target.focus({preventScroll:true});return;}
 const {element,region,action,id,group}=opener;
 const matches=action&&region?[...region.querySelectorAll('[data-action]')].filter(button=>
  button.dataset.action===action&&button.dataset.id===id&&button.dataset.group===group):[];
 const replacement=element.isConnected?element:element.id?document.getElementById(element.id):matches.length===1?matches[0]:null;
 replacement?.focus({preventScroll:true});
 if(!hasFocus())target.focus({preventScroll:true});
}
modal.addEventListener('close',()=>setTimeout(restoreEditorFocus,0));
function form(title,body,submit,caption='Lưu'){
 if(!modal.open){
  const element=document.activeElement,button=element?.closest('[data-action]');
  editorOpener=element?{element,region:element.closest('#content,#top,#issues'),page,product:active()?.id,
   action:button?.dataset.action,id:button?.dataset.id,group:button?.dataset.group}:null;
 }
 modal.innerHTML=`<form id="editor"><div class="row head"><h2 id="editor-title" tabindex="-1">${esc(title)}</h2>${btn('close','Đóng','text')}</div><div class="formgrid">${body}</div><p id="err" role="alert" tabindex="-1"></p><div class="tools foot">${btn('close','Hủy','')}${submit?'<button class="primary">'+esc(caption)+'</button>':''}</div></form>`;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;$('#editor-title').focus({preventScroll:true});
 const editor=$('#editor'),submitButton=editor.querySelector('button.primary');
 let pending=false;
 editor.onsubmit=async e=>{
  if(pending||!submit){e.preventDefault();return;}
  e.preventDefault();const d=Object.fromEntries(new FormData(e.target));Object.keys(d).forEach(k=>d[k]=d[k].trim());
  try{
   const result=submit?.(d);
   if(result instanceof Promise){pending=true;submitButton.disabled=true;await result;}
   if(modal.open&&$('#editor')===editor)modal.close();
  }catch(error){
   if(modal.open&&$('#editor')===editor){
    const alert=editor.querySelector('#err');alert.textContent=error.message;alert.focus();
   }
  }
  finally{if(pending){pending=false;submitButton.disabled=false;}}
 };
 return editor;
}
const confirmDo=(title,msg,fn,label='Xác nhận')=>form(title,'<p class="wide">'+esc(msg)+'</p>',fn,label);
function reviewWorkspaceBackup(backup){
 check(!backup.demo||state.demo||!state.products.length,'Không thay không gian thật bằng bản mô phỏng.');
 const original=JSON.stringify(state),openedWriter=writer,openedMode=mode;
 const {rows,removed}=Lab.previewWorkspaceBackup(state,backup);
 const updated=rows.filter(({product,status,overlaps})=>status==='conflict'&&overlaps.some(saved=>saved.id===product.id)).length;
 const populated=state.products.length>0;
 const additive=populated&&!state.demo&&!backup.demo&&rows.some(row=>row.status==='add');
 const current=()=>check(JSON.stringify(state)===original&&writer===openedWriter&&mode===openedMode,
  'Workspace đã thay đổi. Chọn lại tệp để cập nhật bản xem trước.');
 const label=product=>'<strong>'+esc(product.sku)+'</strong> · '+esc(product.name)+
  ' · '+product.orders.length+' đơn · '+product.metrics.length+' dòng số liệu';
 const list=rows.map(({product,status,overlaps},i)=>{
  const line=label(product);
  if(additive&&status==='add')return `<li><label class="check"><input type="checkbox" name="sku-${i}" checked>
   <span>${line}</span></label></li>`;
  const existing=status==='same'?'Đã có cùng bản dữ liệu':status==='conflict'?
   'Trùng với '+overlaps.map(row=>esc(row.sku)).join(', '):'Có trong tệp';
  return `<li>${line}<p class="hint">${existing}</p></li>`;
 }).join('');
 const removedList=removed.length?`<details class="wide"><summary>SKU mất khỏi workspace nếu thay toàn bộ (${removed.length})</summary>
  <ul class="backup-sku-list">${removed.map(product=>'<li>'+label(product)+'</li>').join('')}</ul></details>`:'';
 const target=backup.demo?'Mở dữ liệu mô phỏng trong tab.':writer?'Ghi vào workspace đang kết nối.':'Dữ liệu được giữ trong tab này.';
 const replace=()=>{
  current();
  change(()=>state=backup,'Đã khôi phục workspace từ JSON','home');
 };
 const append=values=>{
  current();
  const selected=rows.filter(({status},i)=>status==='add'&&values['sku-'+i]).map(({product})=>product);
  check(selected.length,'Chọn ít nhất một SKU mới.');
  const next=loadWorkspace({...state,products:[...state.products,...selected]});
  change(()=>state=next,'Đã thêm '+selected.length+' SKU từ bản sao','home');
 };
 const body=`<p class="wide">Tệp có ${rows.length} SKU · Workspace có ${state.products.length} SKU. ${target}</p>
  <div class="wide"><h3>SKU trong bản sao</h3><ul class="backup-sku-list">${list}</ul></div>${removedList}
  ${populated?`<div class="wide tools"><button type="button" class="soft" id="replace-workspace-backup">Thay toàn bộ từ bản sao</button></div>`:''}`;
 const editor=form('Xem trước bản sao JSON',body,additive?append:populated?null:replace,additive?'Thêm SKU đã chọn':'Nạp bản sao');
 const replaceButton=editor.querySelector('#replace-workspace-backup');
 if(replaceButton)replaceButton.onclick=()=>{
  try{
   current();
   form('Xác nhận thay toàn bộ workspace',`<p class="wide">Dùng toàn bộ ${rows.length} SKU và lựa chọn SKU ưu tiên trong tệp JSON.
    Thay nội dung ${updated} SKU đang có và bỏ ${removed.length} SKU khỏi workspace. ${target}</p>`+removedList+
    `<div class="wide tools">${btn('backup','Tải JSON hiện tại','soft','','download')}</div>`,replace,'Xác nhận thay toàn bộ');
  }catch(error){notice(error.message);}
 };
}
function salesPeriodDialog(p,period){
 const today=day(),{from,to}=period??{from:day(-29),to:today};
 const editor=form('Đối soát theo kỳ',field('from','Từ ngày',from,'date',`max="${today}" required`)+
  field('to','Đến hết ngày',to,'date',`max="${today}" required`)+
  '<div class="wide tools"><button type="button" class="soft" id="sales-period-export" disabled>Tải CSV đối soát</button>'+
  '<button type="button" class="soft" id="sales-organic-export" disabled>Tải CSV organic theo clip và góc</button>'+
  '<button type="button" class="soft" id="sales-pilot-export" disabled>Tải CSV kết luận pilot</button>'+
  '<button type="button" class="soft" id="sales-pilot-14">Chọn 14 ngày gần nhất</button></div>'+
  '<div id="sales-period-result" class="wide" aria-live="polite"></div>'+
  '<section class="wide" id="sales-organic-pilot" aria-label="Mốc pilot organic trong kỳ" hidden></section>'+
  '<section class="wide" id="sales-organic-clips" aria-label="Đối soát organic theo clip"></section>'+
  '<section class="wide" id="sales-organic-angles" aria-label="So sánh góc organic theo kênh" hidden></section>'+
  '<p class="wide hint">Chọn hai nguồn dùng cùng múi giờ. Đo lường dùng tất cả nguồn và lấy dòng tổng nếu có. Sổ đơn đếm theo ngày tạo, kể cả đơn từng thu rồi hoàn. Tiền thu có thể gồm thuế và ship. Phí giao dịch và giá vốn cần nằm trong biến phí của báo cáo marketing.</p>',null);
 const target=editor.querySelector('#sales-period-result'),organicTarget=editor.querySelector('#sales-organic-clips'),exportButton=editor.querySelector('#sales-period-export');
 const angleTarget=editor.querySelector('#sales-organic-angles');
 const pilotTarget=editor.querySelector('#sales-organic-pilot');
 const organicExport=editor.querySelector('#sales-organic-export');
 const pilotExport=editor.querySelector('#sales-pilot-export');
 let checkedReturnPeriod='';
 const canExportOrganic=report=>report.marketing!==null||report.paid>0;
 const canExportPilot=pilot=>pilot.hasLedger||pilot.retained!==null||pilot.conflict;
 editor.dataset.product=p.id;
 const [start,end]=['from','to'].map(key=>editor.elements.namedItem(key));
 function read(){
  const from=start.value,to=end.value;
  if(!Lab.validDate(from)||!Lab.validDate(to)||from>to||to>today)return null;
  return {from,to,...Lab.reconcileSalesPeriod(p.metrics,p.orders,from,to)};
 }
 const pilotFor=(from,to)=>{
  const returnsClosed=checkedReturnPeriod===from+'/'+to;
  return {returnsClosed,pilot:Lab.organicPilotPeriod(p,from,to,today,returnsClosed)};
 };
 function show(){
  const report=read();
  exportButton.disabled=!report?.dates.length;
  if(!report){
   organicExport.disabled=true;
   pilotExport.disabled=true;
   target.textContent='Chọn kỳ hợp lệ đến hôm nay.';
   organicTarget.replaceChildren();
   angleTarget.hidden=true;
   pilotTarget.hidden=true;
   return;
  }
  const {dates,marketing,operations}=report;
  const costLines=marketing?[
   ['Đơn báo cáo',marketing.orders],['Doanh thu báo cáo',usd(marketing.revenue)],['Hoàn trong báo cáo',usd(marketing.refunds)],['Thuần sau hoàn',usd(marketing.net)],
   ['Biến phí',usd(marketing.cost)],['Nội dung',usd(marketing.content)],['Quảng cáo',usd(marketing.spend)],['Lãi đóng góp',usd(marketing.profit)]
  ]:[];
  const ledgerLines=operations?[
   ['Đơn có thu',operations.paidCount],['Đã thu gộp',usd(operations.collected)],['Đã hoàn',usd(operations.refunded)],
   ['Thu trừ hoàn',usd(money(operations.collected-operations.refunded))]
  ]:[];
  const summaries=[['Báo cáo marketing',costLines],['Sổ vận hành',ledgerLines]].map(([label,items])=>
   '<section><h3>'+label+'</h3>'+(items.length?items.map(([key,value])=>row(key,'<b>'+value+'</b>')).join(''):empty('Chưa có dữ liệu trong kỳ.'))+'</section>').join('');
  const flagged=dates.filter(d=>d.issues.length);
  const status=flagged.length?badge(flagged.length+' ngày cần đối chiếu','amber'):
   dates.length?badge('Số đơn khớp trên '+dates.length+' ngày có dữ liệu','green'):'';
  const issueLabels={rollup_conflict:'Chi tiết vượt dòng tổng',missing_marketing:'Thiếu báo cáo',
   missing_ledger:'Chưa có trong sổ',order_mismatch:'Lệch số đơn'};
  const difference=delta=>delta===null?'—':delta>0?'+'+delta:String(delta);
  target.innerHTML=status+(flagged.length?
   table(['Ngày tạo','Báo cáo','Đã thu trong sổ','Báo cáo − sổ','Kiểm tra'],flagged.slice(0,30).map(d=>[
    esc(d.date),d.reported??'—',d.paid??'—',difference(d.difference),esc(d.issues.map(key=>issueLabels[key]).join(' · '))+`<div class="tools">
     ${btn('salesMetricDate','Mở Đo lường','text',d.date)}${btn('salesOrderDate','Mở sổ đơn','text',d.date)}</div>`
   ])):'')+(flagged.length>30?tip('Hiện 30 ngày gần nhất cần đối chiếu. Chọn kỳ ngắn hơn để xem các ngày trước.'):'')+
   '<div class="sales-summaries">'+summaries+'</div>';
  const organic=Lab.reconcileOrganicClips(p,report.from,report.to);
  organicExport.disabled=!canExportOrganic(organic);
  const periodKey=report.from+'/'+report.to;
  const {returnsClosed,pilot}=pilotFor(report.from,report.to);
  pilotExport.disabled=!canExportPilot(pilot);
  const pilotMessages={
   needs_data:['Cần thêm dữ liệu','amber'],stop:['Dừng thử để kiểm tra','redtag'],
   below_thresholds:['Chưa đạt mốc pilot','amber'],
   thresholds_met:[state.demo?'Đạt mốc trên dữ liệu minh họa':'Đạt mốc pilot','green']
  };
  const threshold=(actual,required)=>actual===null?'Chưa có số đã đối soát':actual+' / '+required;
  const profit=pilot.profitPerOrder===null?'Chưa có số đã đối soát':usd(pilot.profitPerOrder)+
   (pilot.buffer===null?' · chưa có mức đệm':' · cần lớn hơn '+usd(pilot.buffer));
  const pair=(csv,ledger)=>(csv??'—')+' / '+(ledger??'—');
  const reviewLinks=scope=>'<div class="tools">'+btn('salesMetricDate','Mở Đo lường','text',scope)+
   btn('salesOrderDate','Mở sổ đơn','text',scope)+'</div>';
  const deliveryReasons={publication:clipAttributionReasons.publication,channel:'Kênh ghi trên đơn khác kênh của clip',
   date:'Đơn được tạo trước ngày đăng clip'};
  const deliveryReview=pilot.deliveryReviewRows.length?'<details class="metric-preview"><summary>'+
   pilot.deliveryClipIssues+' đơn organic đã giao cần đối chiếu clip</summary>'+
   table(['Ngày tạo','Kênh · clip','Số đơn','Cần kiểm tra','Đối chiếu'],
    pilot.deliveryReviewRows.slice(0,20).map(({date,channel,creative,reason,count})=>[
     esc(date),esc(channel+' · '+creative),count,esc(deliveryReasons[reason]),
     btn('salesOrderDate','Mở sổ đơn','text',[date,channel,creative].join('|'))
    ]))+(pilot.deliveryReviewRows.length>20?tip('Tải CSV kết luận pilot để xem toàn bộ nhóm.'):'')+'</details>':'';
  const differences=pilot.differences.length?'<details class="metric-preview"><summary>'+
   pilot.differences.length+' nhóm organic có chênh lệch</summary>'+
   table(['Ngày tạo','Kênh · clip','Đã thu CSV / sổ','Hoàn toàn bộ CSV / sổ','Đối chiếu'],pilot.differences.slice(0,20).map(item=>{
    const scope=[item.date,item.channel,item.creative].filter(Boolean).join('|');
    return [esc(item.date),esc(item.channel+(item.creative?' · '+item.creative:'')),pair(item.reported,item.paid),
     pair(item.reportedRefunded,item.fullyRefunded),reviewLinks(scope)];
   }))+
   (pilot.differences.length>20?tip('Hiện 20 nhóm gần nhất. Chọn kỳ ngắn hơn để xem thêm.'):'')+'</details>':'';
  const refundDifferences=pilot.refundDifferences.length?'<details class="metric-preview"><summary>'+
   pilot.refundDifferences.length+' nhóm organic có số tiền hoàn khác nhau</summary>'+
   table(['Ngày tạo','Kênh','Hoàn CSV','Hoàn sổ đơn','CSV − sổ','Đối chiếu'],pilot.refundDifferences.slice(0,20).map(item=>[
    esc(item.date),esc(item.channel),usd(item.reported),usd(item.refunded),usd(item.difference),
    reviewLinks(item.date+'|'+item.channel)
   ]))+
   (pilot.refundDifferences.length>20?tip('Hiện 20 nhóm gần nhất. Chọn kỳ ngắn hơn để xem thêm.'):'')+
   tip('So khoản hoàn trên cùng phạm vi thuế, phí và ngày tạo đơn trước khi xác nhận kỳ hoàn.')+'</details>':'';
  const offerReview=pilot.offerRows.length?'<details class="metric-preview"><summary>Đối chiếu giá và trang bán theo clip</summary>'+
   (pilot.missingOfferClips?tip(pilot.missingOfferClips+' clip có phiên hoặc đơn chưa lưu giá và trang bán lúc đăng. Kỳ này chưa đủ căn cứ để so chung.'):'')+
   (pilot.mixedOffers?tip(pilot.mixedOfferDays.length?'Có ngày dùng nhiều ưu đãi: '+pilot.mixedOfferDays.join(', ')+'. Đối chiếu riêng theo clip và điều kiện bán.':
    'Đối chiếu các ngày có cùng giá, trang bán và chiến dịch trong bảng dưới.'):'')+
   table(['Ngày','Kênh · clip','Giá lúc đăng','Chiến dịch','Trang bán','Phiên CSV','Đơn CSV / sổ','Đối chiếu'],
    pilot.offerRows.slice(0,20).map(({date,channel,creative,offer,sessions,reported,paid})=>[
     esc(date),esc(channel+' · '+creative),usd(offer?.price??null),esc(offer?.campaign??'Chưa lưu ưu đãi'),
     offer&&urlOK(offer.url)?'<a href="'+esc(offer.url)+'" target="_blank" rel="noopener noreferrer">Mở trang bán</a>':'—',
     sessions??'—',pair(reported,paid),reviewLinks([date,channel,creative].join('|'))+
      (!offer?btn('recoverOrganicOffer','Bổ sung điều kiện bán','text',creative):'')
    ]))+(pilot.offerRows.length>20?tip('Tải CSV kết luận pilot để xem toàn bộ dòng.'):'')+'</details>':'';
  pilotTarget.hidden=false;
  pilotTarget.innerHTML='<h3>Mốc pilot organic trong kỳ</h3>'+
   badge(...pilotMessages[pilot.decision])+
   (pilot.missingOfferClips?badge(pilot.missingOfferClips+' clip thiếu điều kiện bán lúc đăng','amber'):'')+
   offerReview+
   (pilot.conflict?tip('Chi tiết organic vượt dòng tổng. Cần đối chiếu CSV trước khi dùng các mốc lấy từ báo cáo.'):'')+
   differences+
   refundDifferences+
   row('Đơn sau hoàn toàn bộ',threshold(pilot.retained,10))+
   row('Ngày có đơn gắn clip',threshold(pilot.days,3))+
   row('Clip gốc có đơn',threshold(pilot.clips,2))+
   row('Đơn organic đã giao còn tiền thu',threshold(pilot.hasLedger?pilot.delivered:null,3))+
   deliveryReview+
   row('Lãi đóng góp bình quân mỗi đơn đã thu',profit)+
   row('Đơn trễ, đang yêu cầu trả hoặc đã hủy còn tiền thu',pilot.hasLedger?pilot.openIssues:'Chưa có đơn trong sổ')+
   row('Đơn còn chờ xử lý hoặc đang giao',pilot.hasLedger?pilot.pending:'Chưa có đơn trong sổ')+
   row('Kiểm mẫu',pilot.samplePassed?'Đã đạt với báo giá đang chọn':'Chưa xác nhận đạt')+
   '<label class="check"><input type="checkbox" id="sales-pilot-returns-closed"'+(returnsClosed?' checked':'')+
   '><span>Đã đối chiếu số tiền hoàn và xác nhận các đơn trong kỳ đã hết thời hạn yêu cầu trả.</span></label>'+
   tip('Tính theo ngày tạo đơn trong kỳ và tình trạng giao, hoàn hiện có. Xác nhận kỳ hoàn chỉ áp dụng cho lần xem hiện tại.');
  pilotTarget.querySelector('input').onchange=event=>{
   checkedReturnPeriod=event.target.checked?periodKey:'';
   show();
   pilotTarget.querySelector('input').focus();
  };
  const unknown=organic.paid?`${organic.unknown}/${organic.paid} đơn có thu (${pct(organic.unknown/organic.paid)})`:'Chưa có đơn đã thu';
  organicTarget.innerHTML='<h3>Organic theo clip</h3>'+
   (organic.conflicts?badge(organic.conflicts+' nhóm CSV có chi tiết vượt dòng tổng','amber'):'')+
   row('Sổ đơn · chưa xác định nguồn',esc(unknown))+
   row('Sổ đơn · đã xác nhận nguồn khác',organic.other)+
   row('Báo cáo organic · đơn chưa gắn clip',organic.unallocated===null?'Đối chiếu dòng tổng trước':organic.unallocated)+
   (organic.rows.length?table(['Kênh · mã clip','Đơn từ CSV','Lãi đóng góp CSV','Đơn đã thu trong sổ','Đã giao và còn tiền thu'],organic.rows.map(clip=>[
    esc(clip.channel+' · '+(clip.creative==='unknown'?'Chưa xác định clip':clip.creative))+
     (clip.original!==clip.creative?`<small>Đăng lại ${esc(clip.original)}</small>`:''),
    clip.marketing?.orders??'—',usd(clip.marketing?.profit??null),clip.ledger?.paidCount??'—',clip.ledger?.delivered??'—'
   ])):empty('Chưa có báo cáo theo clip hoặc đơn đã xác nhận nguồn organic trong kỳ.'))+
   tip('CSV và sổ đơn là hai bên đối chiếu. Đơn từ CSV dùng để xem lãi đóng góp. Đơn đã giao chỉ tính trong sổ sau khi xác nhận nguồn và giao hàng.');
  angleTarget.hidden=!organic.angleRows.length&&!organic.excludedAngleRows;
  angleTarget.innerHTML='<h3>Góc organic theo kênh</h3>'+
   (organic.excludedAngleRows?tip(organic.excludedAngleRows+' dòng CSV chưa đủ căn cứ hoặc thuộc phạm vi có chi tiết vượt tổng. Xem số gốc trong bảng theo clip.'):'')+
   (organic.angleRows.length?table(['Kênh · góc clip gốc','Phiên CSV','Đơn CSV sau hoàn toàn bộ','Lãi CSV / 100 phiên','Đã thu trong sổ','Đã giao còn tiền thu'],
    organic.angleRows.map(({channel,angleIndex,marketing,ledger})=>[
     esc(channel+' · A'+(angleIndex+1)+' · '+p.angles[angleIndex]),marketing?.sessions??'—',marketing?marketing.orders-marketing.refundOrders:'—',
     usd(marketing?.p100??null),ledger?.paidCount??'—',ledger?.delivered??'—'
    ]))+tip('Bản đăng lại tính vào góc clip gốc và giữ kênh đăng. So các góc trên cùng kênh, SKU và kỳ.'):'');
 }
 exportButton.onclick=()=>{
  const report=read();
  if(active()!==p||!report?.dates.length)return;
  const {from,to,dates}=report;
  download(p.sku+'-reconciliation-'+from+'-'+to+'.csv',Lab.salesPeriodCsv(p.sku,from,to,dates),'text/csv');
 };
 organicExport.onclick=()=>{
  const period=read();
  if(active()!==p||!period)return;
  const {from,to}=period,report=Lab.reconcileOrganicClips(p,from,to);
  if(canExportOrganic(report))download(p.sku+'-organic-'+from+'-'+to+'.csv',Lab.organicPeriodCsv(p,from,to,report),'text/csv');
 };
 pilotExport.onclick=()=>{
  const period=read();
  if(active()!==p||!period)return;
  const {from,to}=period,{returnsClosed,pilot}=pilotFor(from,to);
  if(!canExportPilot(pilot))return;
  const organic=Lab.reconcileOrganicClips(p,from,to);
  download(p.sku+'-pilot-organic-'+from+'-'+to+'.csv',Lab.organicPilotCsv({
   sku:p.sku,from,to,today,demo:state.demo,returnsClosed,pilot,organic
  }),'text/csv');
 };
 function changePeriod(){checkedReturnPeriod='';show();}
 editor.querySelector('#sales-pilot-14').onclick=()=>{start.value=day(-13);end.value=today;changePeriod();};
 start.onchange=end.onchange=changePeriod;
 show();
}
function readOpportunityLink(){
 const params=new URLSearchParams(location.hash.slice(1));
 if(!params.has('opportunity'))return;
 const ref={id:params.get('opportunity'),revision:Number(params.get('revision'))};
 if(Lab.opportunitySource(ref))pendingOpportunity=ref;
 else notice('Liên kết hồ sơ cơ hội chưa hợp lệ.');
}
function clearOpportunityLink(){
 pendingOpportunity=null;
 if(new URLSearchParams(location.hash.slice(1)).has('opportunity'))
  history.replaceState(null,'',location.pathname+location.search+'#'+page);
}
function opportunityBanner(){
 const ref=pendingOpportunity;
 if(!ref)return '';
 const existing=state.products.find(p=>p.opportunity?.id===ref.id);
 const available=mode==='cloud'&&!state.demo;
 const note=existing?'Hồ sơ đã có SKU '+existing.sku+' trong workspace.':available?
  'Mở bản '+ref.revision+' để xem dữ kiện trước khi tạo SKU.':'Cần mở kết nối workspace để lấy hồ sơ đã lưu.';
 const action=existing?btn('openOpportunitySku','Mở SKU '+existing.sku,'primary',existing.id):
  available&&!readingOpportunity?btn('reviewOpportunity','Xem trước SKU','primary'):'';
 return `<section class="card opportunity-intake"><div class="row head"><h2>SKU từ hồ sơ cơ hội</h2>${btn('dismissOpportunity','Đóng đề xuất','text')}</div>
 <p>${esc(readingOpportunity?'Đang đọc hồ sơ đã lưu…':note)}</p>
 <div class="tools">${action}<a href="${opportunityHref(ref)}">Mở hồ sơ gốc</a></div></section>`;
}
function opportunityPreview(p,record){
 const {data:d,assessment:a}=record,labels={research:'Đang nghiên cứu',sample:'Cần kiểm chứng',organic:'Đủ điều kiện thử organic nhỏ',stop:'Đang dừng'};
 const quote=a.offer.state==='ready'?
  [d.quoteLabel,d.supplierSku,d.variantSpec,usd(a.offer.landedUsd)+' / đơn','ZIP '+a.offer.quoteZip,'ngày '+a.offer.quoteDate].join(' · '):
  a.offer.state==='expired'?'Báo giá đã quá 30 ngày.':'Chưa đủ chi tiết giá cho một đơn đến Mỹ.';
 const test=a.tested?.matches?
  (a.passed?'Đạt':'Chưa đạt')+' · '+a.tested.observed+' '+a.tested.unit+' · '+a.tested.date:
  a.tested?'Kết quả mẫu thuộc phạm vi khác.':'Chưa có số đo đúng phạm vi.';
 const observations=p.evidence.map(e=>`<li>${ext(e.url,e.date)} · ${esc(e.note)}</li>`).join('');
 return `<div class="wide intake-summary"><p><b>Bản ${p.opportunity.revision} · ${esc(labels[a.state])}</b></p>
 ${d.problem?`<p>${esc(d.problem)}</p>`:''}
 ${d.pauseNote?`<p>${esc(d.pauseNote)}</p>`:''}
 <p>${p.evidence.length} đầu mối sẽ vào nhật ký để anh đối chiếu.</p>
 ${p.opportunityPlanner?opportunityPlannerSummary(p.opportunityPlanner):''}
 ${p.opportunityDiscovery?opportunityDiscoverySummary(p.opportunityDiscovery):''}
 ${p.opportunityRetail?opportunityRetailSummary(p.opportunityRetail):''}
 <details><summary>Đầu mối và dữ kiện tham chiếu</summary>${observations?`<ul>${observations}</ul>`:''}
 <p><b>Báo giá</b> · ${esc(quote)}</p><p><b>Thử mẫu</b> · ${esc(test)}</p></details></div>`;
}
async function reviewOpportunity(){
 const ref=pendingOpportunity;
 if(!ref||readingOpportunity||mode!=='cloud'||state.demo)return;
 readingOpportunity=true;render();
 try{
  const record=await api('./api/opportunities/'+ref.id);
  if(pendingOpportunity!==ref||modal.open||state.demo)return;
  const product=Lab.productFromOpportunity(record,ref);
  manageProduct(product,false,record);
 }catch(e){
  if(pendingOpportunity===ref)notice(e.status===404?'Không tìm thấy hồ sơ trong tài khoản này.':
   e.status||e.name==='AbortError'?'Chưa đọc được hồ sơ đã lưu.':e.message);
 }finally{readingOpportunity=false;render();}
}
function opportunityQuoteOptions(p,record){
 const alternatives=Lab.incomingOpportunityComparisons(p,record);
 try{
  const {quote,previous}=Lab.incomingOpportunityQuote(p,record);
  return {primary:quote,previous,alternatives};
 }catch(error){
  if(!alternatives.length)throw error;
  return {primary:null,previous:p.quotes.find(q=>q.id===p.selected),alternatives};
 }
}
function opportunityQuoteChoice(quote,label,checked=false,name=quote.id){
 const total=usd(Lab.money(quote.unit+quote.ship+quote.duty));
 return `<label class="wide check"><input type="checkbox" name="${esc(name)}" ${checked?'checked':''}>
  <span><strong>${esc(label)} · ${esc(quote.name)} · ${esc(quote.supplierSku)}</strong><br>
  ${esc(quote.variant)} · ZIP ${esc(quote.zip)} · ${esc(quote.quotedOn)} · bản ${esc(quote.sourceRevision)}<br>
  ${usd(quote.unit)} nhập + ${usd(quote.ship)} ship + ${usd(quote.duty)} thuế và gói · ${total} / đơn · ${esc(quote.days)} ngày</span></label>`;
}
async function reviewOpportunityQuote(p){
 if(!p?.opportunity||readingOpportunity||state.demo||mode!=='cloud')return;
 const source=p.opportunity,endpoint='./api/opportunities/'+source.id;
 const stillCurrent=()=>active()===p&&p.opportunity===source&&page==='box';
 function showUnavailable(reason){
  const editor=form('Chép báo giá từ hồ sơ',`<div class="wide"><p tabindex="-1" role="status">${esc(reason)}</p>
   <a href="${opportunityHref(source)}">Mở hồ sơ gốc</a></div>`);
  editor.querySelector('[role="status"]').focus();
 }
 function showQuotes(record,selectedBefore){
  if(record.archivedAt){showUnavailable('Hồ sơ gốc đã lưu trữ. Khôi phục hồ sơ trước khi chép báo giá.');return;}
  let available;
  try{available=opportunityQuoteOptions(p,record);}
  catch(error){if(!selectedBefore)throw error;showUnavailable(error.message);return;}
  const {primary,previous,alternatives}=available;
  const choices=[...(primary?[primary]:[]),...alternatives];
  const summary=(label,q)=>`<section><h3>${label}</h3><p><strong>${esc(q.name)}${q.supplierSku?' · '+esc(q.supplierSku):''}</strong></p>
   <p>${esc(q.variant||'Chưa ghi cấu hình')} · ${q.zip?'ZIP '+esc(q.zip):'Chưa có ZIP'}${q.quotedOn?' · '+esc(q.quotedOn):''}${q.sourceRevision?' · bản '+q.sourceRevision:''}</p>
   <p>${usd(q.unit)} nhập + ${usd(q.ship)} ship + ${usd(q.duty)} thuế và gói · ${q.days} ngày giao</p>
   <p><strong>${usd(Lab.money(q.unit+q.ship+q.duty))} / đơn</strong></p></section>`;
  const before=previous?summary(previous.id===p.selected?'Báo giá đang áp dụng':'Báo giá đã chép',previous):'';
  const options=choices.map(q=>{
   const checked=selectedBefore?selectedBefore.some(old=>Lab.sameQuoteTerms(old,q)):q===primary||choices.length===1;
   return opportunityQuoteChoice(q,q===primary?'Báo giá chính':'Báo giá đối chiếu',checked);
  }).join('');
  const refreshed=selectedBefore?'<p tabindex="-1" role="status">Hồ sơ đã có bản mới. Kiểm tra và chọn các báo giá muốn chép.</p>':'';
  const editor=form('Chép báo giá từ hồ sơ',`<div class="wide intake-summary">${refreshed}${before}
   <p>Chọn báo giá để chép. Bấm <strong>Áp dụng</strong> trong Nguồn hàng khi muốn dùng một báo giá để tính lãi.</p></div>${options}`,async values=>{
   const selected=choices.filter(quote=>values[quote.id]);
   check(selected.length,'Chọn ít nhất một báo giá để chép.');
   let current;
   try{current=await api(endpoint);}catch{throw Error('Chưa kiểm tra lại được hồ sơ gốc. Anh có thể thử chép lại.');}
   check(modal.open&&$('#editor')===editor&&stillCurrent(),'SKU hoặc bản xem trước đã thay đổi.');
   if(current.revision!==record.revision||current.archivedAt){showQuotes(current,selected);return;}
   const latest=opportunityQuoteOptions(p,current),available=[latest.primary,...latest.alternatives].filter(Boolean);
   const verified=available.filter(quote=>selected.some(row=>row.id===quote.id));
   check(verified.length===selected.length,'Báo giá đã quá hạn hoặc đã có trên SKU. Mở lại phần xem trước.');
   change(()=>p.quotes.push(...verified),'Đã chép '+verified.length+' báo giá cho '+p.sku);
  },'Chép báo giá');
  if(selectedBefore)editor.querySelector('[role="status"]').focus();
 }
 readingOpportunity=true;render();
 try{
  const record=await api(endpoint);
  if(!stillCurrent()||modal.open)return;
  showQuotes(record);
 }catch(e){notice(e.status===404?'Không tìm thấy hồ sơ gốc.':e.status?'Chưa đọc được hồ sơ gốc.':e.message);}
 finally{readingOpportunity=false;render();}
}
async function reviewOpportunityResearch(p,kind){
 if(!p?.opportunity||readingOpportunity||state.demo||mode!=='cloud')return;
 const options={opportunityDiscovery:{title:'Discovery',evaluate:Lab.opportunityDiscoveryUpdate,summary:opportunityDiscoverySummary},
  opportunityPlanner:{title:'Keyword Planner',evaluate:Lab.opportunityPlannerUpdate,summary:opportunityPlannerSummary},
  opportunityRetail:{title:'giá chào bán',evaluate:Lab.opportunityRetailUpdate,summary:record=>opportunityRetailSummary(record,true)}};
 const {title,evaluate,summary}=options[kind];
 const source=p.opportunity,before=p[kind],endpoint='./api/opportunities/'+source.id;
 const stillCurrent=()=>active()===p&&p.opportunity===source&&p[kind]===before&&page==='search';
 function showReview(record,refreshed=false){
  if(record.archivedAt){
   const editor=form('Đối chiếu '+title,`<div class="wide"><p tabindex="-1" role="status">Hồ sơ gốc đã lưu trữ. Khôi phục hồ sơ trước khi cập nhật SKU.</p>
    <a href="${opportunityHref(source)}">Mở hồ sơ đã lưu trữ</a></div>`);
   editor.querySelector('[role="status"]').focus();
   return;
  }
  const update=evaluate(p,record);
  const review=`<div class="wide intake-summary">${refreshed?'<p tabindex="-1" role="status">Hồ sơ đã có bản mới. Xem bản đối chiếu vừa cập nhật.</p>':''}<div class="quote-import-review">
   <section><h3>Ghi nhận trên SKU</h3>${summary(update.previous)}</section>
  <section><h3>Hồ sơ gốc · Bản ${esc(record.revision)}</h3>${summary(update.next)}</section>
  </div>${kind==='opportunityDiscovery'&&update.changed?opportunityDiscoveryDiff(update.previous?.evidence,update.next.evidence):''}<p>${update.changed?(kind==='opportunityRetail'?'Giá chào bán dùng để đối chiếu cấu hình và định giá.':
   'Ghi nhận này dùng để tham khảo nhu cầu tìm kiếm.'):'SKU đã khớp với ghi nhận của hồ sơ gốc.'}</p></div>`;
  const editor=form('Đối chiếu '+title,review,update.changed?async()=>{
   let current;
   try{current=await api(endpoint);}catch{throw Error('Chưa kiểm tra lại được hồ sơ gốc. Anh có thể thử lưu lại.');}
   check(modal.open&&$('#editor')===editor&&stillCurrent(),'SKU hoặc bản xem trước đã thay đổi.');
   if(current.revision!==record.revision||current.archivedAt){showReview(current,true);return;}
   const verified=evaluate(p,current);
   check(verified.changed,'SKU đã khớp với ghi nhận của hồ sơ gốc.');
   change(()=>{p[kind]=verified.next;},'Đã lưu ghi nhận '+title+' cho '+p.sku);
  }:null,'Lưu ghi nhận');
  if(refreshed)editor.querySelector('[role="status"]').focus();
 }
 readingOpportunity=true;render();
 try{
  const record=await api(endpoint);
  if(!stillCurrent()||modal.open)return;
  showReview(record);
 }catch(e){notice(e.status===404?'Không tìm thấy hồ sơ gốc.':e.status?'Chưa đọc được hồ sơ gốc.':e.message);}
 finally{readingOpportunity=false;render();}
}
async function findSkuDiscoverySources(p,revision){
 if(!p?.opportunity||mode!=='cloud'||state.demo||modal.open)return;
 const record=p.opportunityDiscovery,reading=record?.revision===revision?record:record?.history?.find(item=>item.revision===revision);
 if(!reading?.evidence)return;
 const editor=form('Nguồn Discovery · Bản '+revision,`<div class="wide"><p>${esc(reading.evidence.candidate)} · Sàng lọc ngày ${esc(reading.evidence.asOf)}</p>
  <p id="sku-discovery-source-status" role="status">Đang tìm phiên đã lưu…</p><ul id="sku-discovery-source-links" hidden></ul></div>`);
 const status=editor.querySelector('#sku-discovery-source-status'),list=editor.querySelector('#sku-discovery-source-links');
 const stillOpen=()=>modal.open&&$('#editor')===editor&&active()===p&&p.opportunityDiscovery===record;
 try{
  const [result,digest]=await Promise.all([
   api('./api/opportunities/'+p.opportunity.id+'/discovery-workspaces?skuRevision='+revision),
   OpportunityCore.discoveryEvidenceDigest(reading.evidence)
  ]);
  if(!stillOpen())return;
  check(result.skuRevision===revision&&result.asOf===reading.evidence.asOf&&result.digest===digest,'Dữ kiện đã lưu đã đổi. Tải lại SKU rồi tìm lại phiên nguồn.');
  list.innerHTML=result.workspaces.map(({id,candidateId,savedAt})=>{
   const fragment=new URLSearchParams({workspace:id,candidate:candidateId,asOf:result.asOf});
   const verified=result.verifiedSource?.id===id&&result.verifiedSource.candidateId===candidateId;
   return `<li><a href="./discovery.html#${esc(fragment)}" target="_blank" rel="noopener noreferrer">Mở phiên lưu lúc ${esc(savedAt.slice(0,10)+' '+savedAt.slice(11,19)+' UTC')}</a>${
    verified?' <small>Nguồn đã xác minh trong hồ sơ cơ hội</small>':''}</li>`;
  }).join('');
  list.hidden=!result.workspaces.length;
  status.textContent=result.workspaces.length?result.workspaces.length+' phiên khớp báo cáo trên SKU.':'Chưa tìm thấy phiên khớp báo cáo trên SKU.';
 }catch(error){
  if(stillOpen())status.textContent=error.status===404?'Chưa tìm thấy bản này trên SKU đã đồng bộ. Kiểm tra trạng thái lưu rồi thử lại.':
   error.status?'Chưa đọc được thư viện Discovery. Anh có thể thử lại.':error.message;
 }
}
function pendingCreativeBanner(p){
 if(!pendingPlan)return '';
 const {origin:{keyword,provider},source}=pendingPlan;
 const linked=source&&state.products.find(item=>item.opportunity?.id===source.id);
 const sourceSummary=source?`<p>Hồ sơ nguồn · bản ${source.revision}${linked?' · SKU '+esc(linked.sku):' · Chưa có SKU liên kết trong workspace này'}</p>`:'';
 const chooseLinked=linked&&linked!==p?btn('reviewLinkedCreative','Xem trước cho '+linked.sku,'primary',linked.id):'';
 return `<section class="card creative-inbox"><div class="row head"><h2>Kế hoạch 12 clip đang chờ</h2><div class="tools">${btn('downloadCreative','Tải kế hoạch JSON','soft','','download')}${btn('discardCreative','Bỏ kế hoạch đang chờ','text')}</div></div>
 <p>${esc(keyword)} · ${esc(provider)}</p>${sourceSummary}<div class="tools">${chooseLinked}${p?btn('reviewCreative','Xem trước cho '+p.sku,chooseLinked?'soft':'primary'):
 btn('start','Tạo SKU để xem trước','primary')}</div></section>`;
}
function restoreCreativeHandoff(){
 try{
  const text=sessionStorage.getItem(Lab.creativeHandoffKey);
  if(text)stageCreativePlan(text);
 }catch{
  discardCreativePlan();notice('Không đọc được kế hoạch trong tab. Có thể nhập lại bằng CSV hoặc JSON.');
 }
 if(location.hash==='#content-plan'){
  page='video';history.replaceState(null,'',location.pathname+location.search+'#video');
  if(!pendingPlan)notice('Không có kế hoạch trong tab này. Có thể nhập CSV hoặc JSON trong mục Nội dung.');
 }
}
function discardCreativePlan(){
 pendingPlan=null;pendingPlanBundle=null;
 try{sessionStorage.removeItem(Lab.creativeHandoffKey);}catch{/* continue in this tab */}
}
function stageCreativePlan(text){
 const {plan,bundle}=Lab.readCreativeBundle(text);
 pendingPlan=plan;pendingPlanBundle=bundle;
 try{sessionStorage.setItem(Lab.creativeHandoffKey,JSON.stringify(bundle));}catch{/* continue in this tab */}
}
function creativeSocialReference(notes){
 const match=notes.split('\n').map(line=>/^(Bài social tham chiếu|Nguồn demo tham chiếu) · (\S+)$/.exec(line)).find(Boolean);
 const source=globalThis.DiscoverySession.demoReference(match?.[2]);
 return source?ext(source,match[1]==='Bài social tham chiếu'?'Mở bài social tham chiếu':'Mở nguồn demo tham chiếu'):'';
}
function reviewCreativePlan(p){
 check(p&&pendingPlan,'Chọn SKU và mở kế hoạch trước.');
 const plan=pendingPlan,sku=p.sku,preview=Lab.mergeCreativePlan(p,plan);
 const source=plan.source,matchesSource=source&&p.opportunity?.id===source.id;
 const sourceReview=source?`<p class="wide">Hồ sơ dùng để lập kế hoạch · bản ${source.revision}${matchesSource?' · SKU tạo từ bản '+p.opportunity.revision:''}</p>`:'';
 const mismatch=source&&!matchesSource?`<label class="check wide"><input type="checkbox" name="confirmDifferentSku" required> Tôi đã kiểm tra nội dung và muốn dùng kế hoạch từ hồ sơ khác cho ${esc(sku)}.</label>`:'';
 const updates=preview.review.filter(item=>item.state==='update').length,total=preview.added+updates;
 const outcomes={present:'Đã có cùng nội dung',angle:'Giữ góc hiện tại',protected:'Giữ clip hiện tại'};
 const rows=preview.review.map((item,i)=>{
  const clip=p.posts[i];
  const update=item.state==='update',eligible=update||item.state==='add';
  const current=['protected','angle','update'].includes(item.state)?`<details ${update?'open':''}><summary>Nội dung đang dùng</summary>
   <p>${esc(clip.status)}${clip.date?' · '+esc(clip.date):''}${item.previous?' · Bản hồ sơ '+item.previous.revision:''}</p>${clip.hook?'<p>'+esc(clip.hook)+'</p>':''}${clip.demo?'<p>'+esc(clip.demo)+'</p>':''}</details>`:'';
  const pick=eligible?`<input type="checkbox" data-creative-pick="${esc(item.id)}" data-operation="${item.state}"
   aria-label="${update?'Cập nhật':'Điền'} clip ${esc(item.id)}" ${update?'':'checked'}>`:'—';
  return [pick,esc(item.id),esc(item.angle),
   `<strong>${esc(item.hook)}</strong><details><summary>Cảnh quay và ghi chú</summary><p>${esc(plan.posts[i].demo)}</p>${creativeSocialReference(plan.posts[i].demo)}</details>${current}`,
   eligible?'<span data-creative-status>'+(update?'Có bản mới để xem':'Sẽ điền')+'</span>':esc(outcomes[item.state])];
 });
 const title='Kế hoạch cho '+sku;
 const body=`<p class="wide"><strong>${esc(p.name)}</strong> · ${preview.added} clip có thể điền${updates?' · '+updates+' bản nháp có thể cập nhật':''}.</p>
 ${sourceReview}${total?mismatch:''}
 <p class="wide">Chỉ có thể cập nhật bản nháp từ cùng hồ sơ khi anh chọn và clip chưa lên lịch, chưa đăng, chưa có số liệu.</p>
 ${total?'<p id="creative-preview-selection" class="wide" role="status"></p>':''}
 <div class="wide creative-preview">${table(['Chọn','Clip','Góc từ kế hoạch','Câu mở đầu','Kết quả'],rows)}</div>`;
 const editor=form(title,body,total?d=>{
  check(p===active()&&p.sku===sku&&pendingPlan===plan,'SKU hoặc kế hoạch đã thay đổi. Hãy mở lại bản xem trước.');
  check(!mismatch||d.confirmDifferentSku==='on','Xác nhận dùng kế hoạch cho SKU từ hồ sơ khác.');
  const selected=new Set([...editor.querySelectorAll('[data-creative-pick]:checked')].map(input=>input.dataset.creativePick));
  const current=Lab.mergeCreativePlan(p,plan,selected);
  check(JSON.stringify(current.review)===JSON.stringify(preview.review),'Dữ liệu clip đã đổi. Hãy mở lại bản xem trước.');
  const count=current.added+current.updated;
  check(count,'Chọn ít nhất một clip để lưu.');
  change(()=>{p.angles=current.angles;p.posts=current.posts;},current.updated?'Đã lưu '+count+' clip nháp':'Đã điền '+current.added+' clip nháp','video');
  if(count===total){discardCreativePlan();render();}
 }:null,'Điền '+preview.added+' clip nháp');
 if(total){
  const update=()=>{
   const picks=[...editor.querySelectorAll('[data-creative-pick]')],count=picks.filter(input=>input.checked).length;
   const submit=editor.querySelector('button.primary');
   for(const input of picks){
    const update=input.dataset.operation==='update';
    input.closest('tr').querySelector('[data-creative-status]').textContent=input.checked?(update?'Sẽ cập nhật':'Sẽ điền'):(update?'Có bản mới để xem':'Để sau');
   }
   const replacing=picks.some(input=>input.checked&&input.dataset.operation==='update');
   editor.querySelector('#creative-preview-selection').textContent=count+'/'+total+' clip có thể lưu đang được chọn.';
   submit.textContent=(replacing||updates&&!count?'Lưu ':'Điền ')+count+' clip nháp';submit.disabled=!count;
  };
  editor.querySelector('.creative-preview').addEventListener('change',update);
  update();
 }
}
function manageProduct(p,start=false,opportunity=null){
 const blank=!p||!!opportunity;if(!p)p=draftProduct();
 const quote=opportunity&&Lab.quoteFromOpportunity(opportunity);
 const comparisons=opportunity?Lab.incomingOpportunityComparisons(p,opportunity):[];
 const copyQuote=(quote?opportunityQuoteChoice(quote,'Chép báo giá chính',false,'copyQuote'):'')+
  comparisons.map(row=>opportunityQuoteChoice(row,'Chép báo giá đối chiếu')).join('');
 const base=field('name','Tên sản phẩm',p.name,'text','required maxlength="100"')+field('sku','SKU',p.sku,'text','required pattern="[A-Za-z0-9_\\-]{1,48}"')+field('query','Từ khóa tiếng Anh',p.query,'text','',true)+field('buyer','Khách hàng / bối cảnh',p.buyer,'text','',true)+field('difference','Điểm khác biệt',p.difference,'area','',true);
 const scores=scoreNames.map((n,i)=>select('s'+i,n+' · '+weights[i]+'%',String(p.scores[i]),['0','1','2','3','4','5'])).join('');
 const editor=form(opportunity?'Xem trước SKU ứng viên':start?'Bắt đầu với dữ liệu thật':blank?'Thêm sản phẩm':'Đánh giá sản phẩm',(opportunity?opportunityPreview(p,opportunity)+copyQuote:start?'<p class="wide">Tạo không gian mới, không sao chép số liệu mẫu. Sao lưu trước nếu bạn cần giữ thay đổi trên bản mẫu.</p>':'')+base+(blank?'':'<p class="wide">Tự chấm theo bằng chứng: 0 chưa biết, 5 mạnh nhất.</p>'+scores),async d=>{
  check(d.name&&/^[A-Za-z0-9_-]{1,48}$/.test(d.sku),'Tên bắt buộc. SKU gồm chữ Latin, số, _ hoặc -.');
  check(start||!state.products.some(x=>x.id!==p.id&&x.sku.toLowerCase()===d.sku.toLowerCase()),'SKU đã tồn tại.');
  let copied=[];
  if(opportunity){
   const sourceStillOpen=()=>modal.open&&$('#editor')===editor&&mode==='cloud'&&!state.demo&&pendingOpportunity?.id===p.opportunity.id&&
    pendingOpportunity.revision===p.opportunity.revision&&!state.products.some(x=>x.id===p.id||x.sku.toLowerCase()===d.sku.toLowerCase());
   const changedMessage='Hồ sơ đã đổi hoặc đã có SKU. Đóng bản xem trước và kiểm tra lại.';
   check(sourceStillOpen(),changedMessage);
   const requested=comparisons.filter(row=>d[row.id]);
   if(d.copyQuote||requested.length){
    let current;
    try{current=await api('./api/opportunities/'+p.opportunity.id);}
    catch{throw Error('Chưa kiểm tra lại được hồ sơ. Mở lại bản xem trước để thử tiếp.');}
    check(sourceStillOpen()&&current.revision===opportunity.revision&&!current.archivedAt,changedMessage);
    const currentComparisons=Lab.incomingOpportunityComparisons(p,current);
    copied=currentComparisons.filter(row=>requested.some(wanted=>wanted.id===row.id));
    const currentPrimary=d.copyQuote?Lab.quoteFromOpportunity(current):null;
    check(copied.length===requested.length&&(!d.copyQuote||currentPrimary),'Báo giá đã hết hiệu lực. Mở lại bản xem trước.');
    if(currentPrimary)copied.unshift(currentPrimary);
   }
  }
  if(!blank&&(p.orders.length||p.metrics.length))check(p.sku===d.sku,'SKU đã có dữ liệu. Thêm ứng viên mới để đổi mã.');
  change(()=>{for(const k of ['name','sku','query','buyer','difference'])p[k]=d[k];
   if(copied.length)p.quotes=copied;
   if(!blank)p.scores=weights.map((_,i)=>+d['s'+i]);
   if(start){state={schema:'onelab/v1',demo:false,active:p.id,products:[p]}}
   else if(blank){state.products.push(p);state.active=p.id}
  },'Đã lưu sản phẩm','search')
  if(opportunity){clearOpportunityLink();render();}
 },opportunity?'Tạo SKU ứng viên':'Lưu');
}
function metricForm(p,id,scopeId=''){
 const old=p.metrics.find(r=>metricKey(r)===id),r=old||{date:metricViewDate(p)||day(),channel:organicViewChannel(p)||'tiktok',
  medium:'organic',creative:organicViewClip(p)||'unknown'};
 if(scopeId)check(old&&p.metrics.some(row=>row.creative==='total'&&metricKey(row)===scopeId),'Phạm vi đã thay đổi. Mở lại bảng đối soát.');
 const back=scopeId?`<div class="wide tools">${btn('metricScope','Quay lại đối soát','soft',scopeId)}</div>`:'';
 const options=['unknown','total',...p.posts.map(v=>v.id)].map(value=>
  `<option value="${esc(value)}" ${value===r.creative?'selected':''}>${esc(creativeName(value))}</option>`).join('');
 form(old?'Sửa số liệu':'Ghi số liệu',back+field('date','Ngày',r.date,'date','required')+field('channel','Kênh',r.channel,'text','required')+select('medium','Nguồn',r.medium,mediumList)+
 `<label>Phạm vi hoặc mã clip<select name="creative">${options}</select></label>`+
 '<p class="wide">Chọn Tổng cùng phạm vi cho cả ngày, kênh và nguồn. Chọn Không gắn clip cho phần chưa quy được về clip nào. Ghi doanh thu sau giảm giá, trước hoàn, gồm ship thu và bỏ thuế thu hộ.</p>'+
 numeric.map((k,i)=>number(k,fields[k]+(i>=6?' ($)':''),r[k]??0,i>=6?'.01':'1')).join(''),d=>{
  const x={...d,channel:slug(d.channel)};numeric.forEach(k=>x[k]=Number(x[k]));validateMetric(x,p);
  check(!p.metrics.some(t=>t!==old&&metricKey(t)===metricKey(x)),'Khóa đã có, hãy sửa dòng hiện tại.');
  const nextScope=scopeId&&scopeId===id&&x.creative==='total'?metricKey(x):scopeId;
  change(()=>{p.metrics=old?p.metrics.map(item=>item===old?x:item):[...p.metrics,x];p.checks[5]=false},'Đã ghi số liệu',page==='chart'?'':'chart');
  if(nextScope&&p.metrics.some(row=>row.creative==='total'&&metricKey(row)===nextScope))reviewMetricScope(p,nextScope);
 });
}
function reviewMetricScope(p,id){
 const total=p.metrics.find(row=>row.creative==='total'&&metricKey(row)===id);
 check(total,'Dòng tổng đã thay đổi. Mở lại bảng đối soát.');
 const rows=p.metrics.filter(row=>row.date===total.date&&row.channel===total.channel&&row.medium===total.medium);
 const {detail,rollups:[{reported,exceeded,unallocated}]}=Lab.reconcileMetrics(rows);
 const clipIssues=new Map(Lab.organicClipIssues(p,rows).map(issue=>[issue.row,clipAttributionLabel(issue)]));
 const edit=(row,label,cls)=>`<button type="button" class="${cls}" data-action="metricScopeEdit" data-id="${esc(metricKey(row))}" data-group="${esc(id)}">${esc(label)}</button>`;
 const compared=numeric.filter(key=>exceeded.includes(key)||unallocated.includes(key));
 const comparison=compared.length?table(['Chỉ số','Dòng tổng','Cộng chi tiết','Chênh lệch'],compared.map(key=>{
  const delta=Lab.money(reported[key]-total[key]);
  return [esc(fields[key]),metricValue(key,total[key]),metricValue(key,reported[key]),
   badge((delta>0?'+':'−')+metricValue(key,Math.abs(delta)),delta>0?'redtag':'amber')];
 })):detail.length?'<p>Chi tiết khớp với dòng tổng trong phạm vi này.</p>':'';
 const entries=detail.length?table(['Phạm vi / clip','Phiên','Đơn đã thu','Đơn hoàn toàn bộ','Doanh thu',''],detail.map(row=>[
  esc(creativeName(row.creative))+(clipIssues.has(row)?`<small>${esc(clipIssues.get(row))}</small>`:''),row.sessions,row.orders,row.refundOrders,usd(row.revenue),edit(row,'Sửa '+creativeName(row.creative),'text')
 ])):'<p>Chưa có dòng chi tiết trong phạm vi này.</p>';
 const editor=form('Đối soát chi tiết',`<p class="wide">${esc(total.date)} · ${esc(total.channel)} · ${esc(mediumNames[total.medium])}</p>
  ${comparison?`<div class="wide metric-preview"><h3>Chi tiết trừ dòng tổng</h3>${comparison}</div>`:''}
  <div class="wide metric-preview"><h3>Dòng dùng để đối chiếu</h3>${entries}
  <div class="tools">${edit(total,'Sửa dòng tổng','soft')}</div></div>`);
 const heading=editor.querySelector('h2');heading.tabIndex=-1;heading.focus({preventScroll:true});
}
function reviewMetrics(p,{rows,issues}){
 const sku=p.sku,existing=p.metrics,report=Lab.previewMetricImport(existing,rows);
 const label=row=>esc(row.date)+'<small>'+esc(row.channel)+' · '+esc(mediumNames[row.medium])+' · '+esc(creativeName(row.creative))+'</small>';
 const differences=[...report.changes.map(({previous,row})=>({row,description:numeric.filter(k=>previous[k]!==row[k])
  .map(k=>fields[k]+' '+metricValue(k,previous[k])+' → '+metricValue(k,row[k])).join(' · ')})),
  ...report.inserted.map(row=>({row,description:'Mới · '+row.sessions+' phiên · '+row.orders+' đơn · '+usd(row.revenue)}))];
 const selected=new Set(issues.length?[]:differences.map(({row})=>metricKey(row)));
 let preview=issues.length?Lab.previewMetricImport(existing,[]):report;
 const invalid=issues.length?`<section class="wide metric-preview" id="metric-import-errors">
  <h3>${issues.length} dòng CSV cần sửa</h3>
  ${differences.length?'<p>Chọn những dòng hợp lệ muốn lưu sau khi xem lỗi.</p>':''}
  ${table(['Dòng trong tệp','Lý do'],issues.slice(0,20).map(item=>[item.line,esc(item.message)]))}
  ${issues.length>20?'<p>Hiện 20/'+issues.length+' dòng cần sửa.</p>':''}
  <button type="button" class="soft" id="metric-import-errors-export">Tải CSV danh sách lỗi</button></section>`:'';
 const picker=differences.length?`<section class="wide metric-preview" id="metric-import-picker">
  <label for="metric-import-query">Lọc ngày, kênh, nguồn hoặc clip<input id="metric-import-query" type="search" maxlength="100" autocomplete="off"></label>
  <div class="tools"><button type="button" class="soft" id="metric-import-all">Chọn tất cả</button>
   <button type="button" class="text" id="metric-import-none">Bỏ chọn tất cả</button></div>
  <p id="metric-import-selection" role="status"></p><div id="metric-import-rows"></div>
  <div class="tools" id="metric-import-pages" hidden><button type="button" id="metric-import-prev">Trang trước</button>
   <span id="metric-import-page" role="status"></span><button type="button" id="metric-import-next">Trang sau</button></div></section>`:'';
 const editor=form('Xem trước dữ liệu cho '+sku,`<p class="wide"><strong>${esc(p.name)}</strong> · ${report.inserted.length} dòng mới · ${report.changes.length} cập nhật · ${report.unchanged} giữ nguyên.</p>`+
  invalid+picker+'<div id="metric-import-impact" class="wide"></div>',differences.length?()=>{
  check(p===active()&&p.sku===sku&&p.metrics===existing,'SKU hoặc báo cáo đã đổi. Hãy mở lại bản xem trước.');
  check(selected.size,'Chọn ít nhất một dòng để lưu.');
  change(()=>{p.metrics=preview.next;p.checks[5]=false;},'Đã nhập '+selected.size+' dòng báo cáo cho '+sku,page==='chart'?'':'chart');
 }:null,'Lưu báo cáo');
 const find=id=>editor.querySelector('#'+id);
 find('metric-import-errors-export')?.addEventListener('click',()=>saveCSV(sku+'-metrics-errors',[
  ['Dòng trong tệp','Lý do'],...issues.map(item=>[item.line,item.message])
 ]));
 function drawImpact(){
  const rollups=preview.rollups.length?'<section class="metric-preview"><h3>Đối chiếu sau khi nhập</h3>'+rollupTable(preview.rollups,false)+'</section>':'';
  const clipChanges=Lab.previewMetricAttribution(p,preview);
  const statuses={new:'Cần kiểm tra',remaining:'Vẫn cần kiểm tra',resolved:'Hết cảnh báo này'};
  const clipRows=clipChanges.slice(0,20).map(({status,issue})=>[
   label(issue.row),badge(statuses[status],status==='resolved'?'green':'amber'),esc(clipAttributionLabel(issue))
  ]);
  const clipReview=clipRows.length?`<section class="metric-preview"><h3>Đối chiếu đơn organic theo clip</h3>
   ${table(['Dòng số liệu','Sau khi nhập','Lý do đối chiếu'],clipRows)}
   ${clipRows.length<clipChanges.length?`<p>Hiện ${clipRows.length}/${clipChanges.length} dòng cần đối chiếu.</p>`:''}</section>`:'';
  find('metric-import-impact').innerHTML=rollups+clipReview;
 }
 drawImpact();
 if(!differences.length)return;
 const query=find('metric-import-query'),host=find('metric-import-rows'),prev=find('metric-import-prev'),next=find('metric-import-next');
 const labelText=row=>[row.date,row.channel,mediumNames[row.medium],row.creative,creativeName(row.creative)].join(' ');
 let index=0;
 const pageSize=20;
 function drawRows(){
  const terms=OpportunityCore.foldCaseSearch(query.value).split(' ').filter(Boolean);
  const matched=differences.filter(({row})=>{
   const value=OpportunityCore.foldCaseSearch(labelText(row));return terms.every(term=>value.includes(term));
  });
  const start=index*pageSize;
  host.innerHTML=matched.length?table(['Chọn','Dòng số liệu','Cập nhật'],matched.slice(start,start+pageSize).map(({row,description})=>{
   const key=metricKey(row);
   return [`<input type="checkbox" data-metric-key="${esc(key)}" aria-label="Lưu ${esc(labelText(row))}" ${selected.has(key)?'checked':''}>`,label(row),esc(description)];
  })):'<p>Không tìm thấy dòng báo cáo khớp bộ lọc.</p>';
  find('metric-import-pages').hidden=matched.length<=pageSize;
  prev.disabled=index===0;next.disabled=start+pageSize>=matched.length;
  find('metric-import-page').textContent=(start+1)+'–'+Math.min(start+pageSize,matched.length)+' / '+matched.length;
 }
 function drawSelection(){
  find('metric-import-selection').textContent=selected.size+'/'+differences.length+' dòng được chọn.';
  editor.querySelector('button.primary').disabled=!selected.size;
 }
 function updateSelection(){
  const chosen=differences.filter(({row})=>selected.has(metricKey(row))).map(({row})=>row);
  preview=Lab.previewMetricImport(existing,chosen);
  drawSelection();drawImpact();
 }
 query.addEventListener('input',()=>{index=0;drawRows();});
 prev.addEventListener('click',()=>{index--;drawRows();});
 next.addEventListener('click',()=>{index++;drawRows();});
 find('metric-import-all').addEventListener('click',()=>{
  for(const {row} of differences)selected.add(metricKey(row));
  updateSelection();drawRows();
 });
 find('metric-import-none').addEventListener('click',()=>{selected.clear();updateSelection();drawRows();});
 host.addEventListener('change',event=>{
  const {checked,dataset:{metricKey:key}}=event.target;
  if(checked)selected.add(key);else selected.delete(key);
  updateSelection();
 });
 drawSelection();drawRows();
}
function reviewShopOrders(p,snapshot){
 check(snapshot.demo!==true||state.demo,'Bản chụp minh họa Shopify chỉ dùng trong không gian mô phỏng.');
 const sku=p.sku,existing=p.orders,sourceBefore=p.shopifySource,report=Lab.previewShopOrders(snapshot,p);
 const {added,changed,refreshed,skippedDetails,clockCorrections,unchanged,rows,linkingSource,matchedSource,confirmSource,organicSuggestions}=report;
 const reasons={older_snapshot:'Bản chụp cũ hơn',missing_timestamp:'Tệp thiếu thời điểm đọc',same_timestamp_conflict:'Cùng thời điểm đọc nhưng dữ liệu khác sổ đơn'};
 const conflicts=skippedDetails.filter(row=>row.reason==='same_timestamp_conflict').length;
 const skipped=skippedDetails.length-conflicts;
 const changedLabels={date:'Ngày tạo',qty:'SL',status:'Trạng thái',paid:'Thu',refunded:'Hoàn',sync:'Trạng thái Shopify'};
 const diff=[...changed.map(({previous,row})=>[
  row.ref,Object.entries(changedLabels).filter(([key])=>previous[key]!==row[key]).map(([key,label])=>{
   const show=v=>key==='paid'||key==='refunded'?usd(v):esc(v??'—');
   return label+' '+show(previous[key])+' → '+show(row[key]);
  }).join('<br>')]),...added.map(row=>[
  row.ref,'Đơn mới · '+esc(row.date)+' · '+esc(row.status)+' · Thu '+usd(row.paid)+' · Hoàn '+usd(row.refunded)])];
 const selected=new Set(diff.map(([ref])=>ref)),previousByRef=new Map(existing.map(order=>[order.ref,order]));
 const differenceRefs=new Set(selected);
 const refreshedRefs=new Set(refreshed.map(row=>row.ref));
 const rowsByRef=new Map(rows.map(row=>[row.ref,row]));
 const currentSuggestions=()=>organicSuggestions.filter(row=>!differenceRefs.has(row.ref)||selected.has(row.ref));
 const correctingClock=()=>clockCorrections.some(({ref})=>selected.has(ref)||refreshedRefs.has(ref));
 const sourceNote=snapshot.sourceId?`<p>Mã nguồn Shopify <strong>${esc(snapshot.sourceId)}</strong> · ${linkingSource?'Sẽ liên kết khi lưu':'Khớp nguồn của sổ đơn'}</p>`:'';
 const sourceConfirmation=confirmSource?`<label class="wide check"><input type="checkbox" id="confirm-shopify-source" required>
  <span>Tôi đã đối chiếu cửa hàng và khóa tạo mã đơn. Tệp này chưa có mã đơn trùng với sổ hiện tại.</span></label>`:'';
 const clockReview=clockCorrections.length?`<details class="wide metric-preview" open>
  <summary>${clockCorrections.length} đơn có mốc đọc trong sổ ở tương lai</summary>
  ${table(['Mã đơn','Bản trong sổ (UTC)','Bản nhập (UTC)'],clockCorrections.slice(0,20).map(({ref,storedAt,incomingAt})=>
   [esc(ref),esc(storedAt),esc(incomingAt)]))}
  ${clockCorrections.length>20?'<p>Hiện 20/'+clockCorrections.length+' đơn có mốc đọc cần sửa.</p>':''}</details>
  <label class="wide check"><input type="checkbox" id="confirm-shopify-clock">
   <span>Tôi đã kiểm tra đồng hồ và xác nhận dùng thời điểm đọc từ bản chụp này cho các đơn đang chọn.</span></label>`:'';
 const header=`<div class="wide"><p>${esc(sku)} · ${rows.length} mã khớp · ${snapshot.generatedAt?esc(snapshot.generatedAt):'Tệp thiếu thời điểm đọc'}</p>
  ${sourceNote}
  <p>${added.length} đơn mới · ${changed.length} có thay đổi · ${unchanged} giữ nguyên · ${refreshed.length} chỉ cập nhật thời điểm đọc · ${skipped} bỏ qua vì bản cũ hoặc thiếu thời điểm${conflicts?' · '+conflicts+' đơn cùng thời điểm nhưng khác dữ liệu':''}</p>
  <p id="shop-order-preview-totals"></p></div>`;
 const skippedReview=skippedDetails.length?`<details class="wide metric-preview" id="shop-order-skipped">
  <summary>Đơn bị bỏ qua · ${skippedDetails.length}</summary>
  ${conflicts?'<p>Xuất bản chụp mới từ Shopify để đối chiếu các đơn cùng thời điểm đọc nhưng khác dữ liệu.</p>':''}
  ${table(['Mã đơn','Lý do','Bản trong sổ (UTC)','Bản nhập (UTC)'],skippedDetails.slice(0,20).map(({ref,reason,storedAt,incomingAt})=>
   [esc(ref),esc(reasons[reason]),esc(storedAt),esc(incomingAt??'—')]))}
  ${skippedDetails.length>20?'<p>Hiện 20 trong '+skippedDetails.length+' đơn bị bỏ qua.</p>':''}
  <button type="button" class="soft" id="shop-order-skipped-export">Tải CSV các đơn bị bỏ qua</button></details>`:'';
 const organicReview=organicSuggestions.length?`<details class="wide metric-preview">
  <summary>UTM khớp clip organic · ${organicSuggestions.length} đơn</summary>
  ${table(['Mã đơn','Kênh · clip'],organicSuggestions.slice(0,20).map(row=>[esc(row.ref),esc(row.organicChannel+' · '+row.organicClip)]))}
  ${organicSuggestions.length>20?'<p>Hiện 20 mã đầu trong '+organicSuggestions.length+' đơn khớp.</p>':''}
  <label class="check"><input type="checkbox" id="confirm-shopify-organic"><span>Tôi đã đối chiếu nguồn organic và muốn gắn mã clip khớp UTM cho các đơn được lưu.</span></label>
  <p id="shopify-organic-count" role="status"></p></details>`:'';
 const details=diff.length?`<section class="wide metric-preview" id="shop-order-preview">
  <label for="shop-order-preview-query">Tìm mã đơn<input id="shop-order-preview-query" type="search" maxlength="50" autocomplete="off"></label>
  <div class="tools"><button type="button" class="soft" id="shop-order-preview-all">Chọn tất cả</button>
   <button type="button" class="text" id="shop-order-preview-none">Bỏ chọn tất cả</button></div>
  <p id="shop-order-preview-selection" role="status"></p>
  <div id="shop-order-preview-rows"></div>
  <div class="tools" id="shop-order-preview-pages" hidden><button type="button" id="shop-order-preview-prev">Trang trước</button>
   <span id="shop-order-preview-page" role="status"></span><button type="button" id="shop-order-preview-next">Trang sau</button></div>
 </section>`:'';
 const editor=form('Xem trước bản chụp Shopify',header+sourceConfirmation+clockReview+skippedReview+organicReview+details,
  diff.length||refreshed.length||matchedSource||organicSuggestions.length?()=>{
  check(active()===p&&p.sku===sku&&p.orders===existing&&p.shopifySource===sourceBefore,'SKU hoặc sổ đơn đã đổi. Nhập lại tệp để xem trước.');
  check(!confirmSource||editor.querySelector('#confirm-shopify-source').checked,'Xác nhận nguồn Shopify trước khi lưu.');
  check(!correctingClock()||editor.querySelector('#confirm-shopify-clock').checked,'Xác nhận sửa mốc đọc trong sổ trước khi lưu.');
  const pending=[...added,...changed.map(({row})=>row)].filter(row=>selected.has(row.ref));
  const approved=editor.querySelector('#confirm-shopify-organic')?.checked?currentSuggestions():[];
  check(pending.length||refreshed.length||matchedSource||approved.length,'Chọn ít nhất một đơn mới, có thay đổi hoặc đã đối chiếu nguồn.');
  const attributed=approved.map(({ref,organicClip,organicChannel})=>({...rowsByRef.get(ref),orderSource:'organic',organicClip,organicChannel}));
  const next=upsert(existing,[...pending,...refreshed,...attributed],row=>row.ref);
  change(()=>{p.orders=next;if(linkingSource)p.shopifySource=linkingSource;if(pending.length||attributed.length)p.checks[6]=false;},attributed.length?
   'Đã gắn '+attributed.length+' đơn organic đã đối chiếu':pending.length?'Đã nhập '+pending.length+' cập nhật vào sổ đơn':linkingSource?'Đã liên kết nguồn Shopify':'Đã lưu thời điểm đọc Shopify','truck');
 }:null,'Lưu cập nhật');
 const sourceCheck=editor.querySelector('#confirm-shopify-source'),clockCheck=editor.querySelector('#confirm-shopify-clock'),save=editor.querySelector('button.primary');
 const organicCheck=editor.querySelector('#confirm-shopify-organic');
 sourceCheck?.addEventListener('change',drawTotals);
 clockCheck?.addEventListener('change',drawTotals);
 organicCheck?.addEventListener('change',drawTotals);
 editor.querySelector('#shop-order-skipped-export')?.addEventListener('click',()=>{
  const exportRows=skippedDetails.map(({ref,reason,storedAt,incomingAt})=>[ref,reasons[reason],storedAt,incomingAt??'']);
  download('onelab-shopify-bo-qua.csv',Lab.csv([['Mã đơn','Lý do','Bản trong sổ (UTC)','Bản nhập (UTC)'],...exportRows]),'text/csv;charset=utf-8');
 });
 const totals=editor.querySelector('#shop-order-preview-totals');
 function drawTotals(){
  const matching=rows.map(row=>differenceRefs.has(row.ref)&&!selected.has(row.ref)?previousByRef.get(row.ref):row).filter(Boolean);
  const sum=key=>usd(money(matching.reduce((n,row)=>n+row[key],0)));
  totals.textContent='Trên các mã khớp sau khi lưu lựa chọn: đã thu '+sum('paid')+' · đã hoàn '+sum('refunded');
  const organicCount=organicCheck?currentSuggestions().length:0;
  if(organicCheck)editor.querySelector('#shopify-organic-count').textContent=organicCount+' đơn khớp trong lựa chọn hiện tại.';
  if(save)save.disabled=!!sourceCheck&&!sourceCheck.checked||correctingClock()&&!clockCheck?.checked||
   !selected.size&&!refreshed.length&&!matchedSource&&!(organicCheck?.checked&&organicCount);
  if(!diff.length)return;
  editor.querySelector('#shop-order-preview-selection').textContent=selected.size+'/'+diff.length+' đơn mới hoặc có thay đổi được chọn.';
 }
 drawTotals();
 if(!diff.length)return;
 const query=editor.querySelector('#shop-order-preview-query'),previewRows=editor.querySelector('#shop-order-preview-rows');
 const pages=editor.querySelector('#shop-order-preview-pages'),prev=editor.querySelector('#shop-order-preview-prev'),next=editor.querySelector('#shop-order-preview-next');
 let index=0;
 const pageSize=20;
 function drawRows(){
  const matched=diff.filter(([ref])=>ref.toLowerCase().includes(query.value.trim().toLowerCase()));
  const start=index*pageSize;
  previewRows.innerHTML=matched.length?table(['Chọn','Mã đơn','Cập nhật'],matched.slice(start,start+pageSize).map(([ref,description])=>[
   `<input type="checkbox" data-order-ref="${esc(ref)}" aria-label="Lưu cập nhật cho ${esc(ref)}" ${selected.has(ref)?'checked':''}>`,esc(ref),description
  ])):'<p>Không tìm thấy mã đơn mới hoặc có thay đổi.</p>';
  pages.hidden=matched.length<=pageSize;
  prev.disabled=index===0;next.disabled=start+pageSize>=matched.length;
  editor.querySelector('#shop-order-preview-page').textContent=(start+1)+'–'+Math.min(start+pageSize,matched.length)+' / '+matched.length;
 }
 query.addEventListener('input',()=>{index=0;drawRows();});
 prev.addEventListener('click',()=>{index--;drawRows();});
 next.addEventListener('click',()=>{index++;drawRows();});
 editor.querySelector('#shop-order-preview-all').addEventListener('click',()=>{
  for(const ref of differenceRefs)selected.add(ref);
  drawTotals();drawRows();
 });
 editor.querySelector('#shop-order-preview-none').addEventListener('click',()=>{selected.clear();drawTotals();drawRows();});
 previewRows.addEventListener('change',event=>{
  const {checked,dataset:{orderRef}}=event.target;
  if(checked)selected.add(orderRef);else selected.delete(orderRef);
  drawTotals();
 });
 drawRows();
}
function orderForm(p,id){
 const date=orderView.product===p.id&&orderView.date;
 const old=p.orders.find(t=>t.ref===id),o=old||{ref:'',qty:1,date:date||day(),due:'',paid:0,refunded:0,status:statusList[0],note:''};
 const sourceLabels={'':'Chưa xác định',organic:'Organic đã đối chiếu',other:'Nguồn khác đã đối chiếu'};
 const sourceField=`<label>Nguồn đơn<select name="orderSource">${Object.entries(sourceLabels).map(([value,label])=>
  `<option value="${value}" ${(o.orderSource??'')===value?'selected':''}>${label}</option>`).join('')}</select></label>`;
 const clips=p.posts.filter(clip=>clip.status==='Đã đăng'||clip.id===o.organicClip);
 const clipField=`<label>Mã clip organic<select name="organicClip"><option value="">Chọn clip đã đối chiếu</option>${clips.map(clip=>
  `<option value="${esc(clip.id)}" ${clip.id===o.organicClip?'selected':''}>${esc(clip.id+' · '+(clip.id===o.organicClip?o.organicChannel:clip.channel))}</option>`).join('')}</select></label>`;
 const priorClip=clips.find(clip=>clip.id===o.organicClip);
 const updatedChannel=priorClip?.channel&&slug(priorClip.channel);
 const channelReview=priorClip?.status==='Đã đăng'&&updatedChannel&&updatedChannel!==o.organicChannel?
  `<label class="wide check"><input type="checkbox" name="alignChannel">Tôi đã đối chiếu và xác nhận kênh của đơn là ${esc(updatedChannel)}.</label>`:'';
 const editor=form(old?'Cập nhật đơn':'Ghi đơn',field('ref','Mã ẩn danh',o.ref,'text',old?'readonly':'required')+number('qty','Số lượng',o.qty,'1')+field('date','Ngày tạo',o.date,'date','required')+field('due','Hẹn giao',o.due,'date')+number('paid','Đã thu ($)',o.paid)+number('refunded','Đã hoàn ($)',o.refunded)+select('status','Tình trạng',o.status,statusList,true)+sourceField+clipField+channelReview+field('note','Ghi chú nội bộ, không nhập thông tin khách',o.note,'area','',true),({alignChannel,...d})=>{
  check(/^[A-Za-z0-9_#-]{1,50}$/.test(d.ref)&&!p.orders.some(t=>t!==old&&t.ref===d.ref),'Mã đơn phải khác nhau, chỉ dùng chữ Latin, số, #, _ hoặc -.');
  check(+d.qty>0&&+d.paid>=+d.refunded&&d.date<=day()&&(!d.due||d.due>=d.date),'Kiểm tra số lượng, tiền đã thu/hoàn và ngày hẹn.');
  const x={...o,...d,qty:+d.qty,paid:+d.paid,refunded:+d.refunded};
  check(Object.hasOwn(sourceLabels,d.orderSource),'Chọn nguồn đã đối chiếu.');
  if(d.orderSource==='organic'){
   const clip=clips.find(clip=>clip.id===d.organicClip);
   const keepChannel=clip?.id===o.organicClip&&!alignChannel;
   const channel=keepChannel?o.organicChannel:clip&&slug(clip.channel);
   check(clip&&channel&&(keepChannel||clip.status==='Đã đăng'&&clip.date&&clip.date<=d.date),'Chọn clip đã đăng vào hoặc trước ngày tạo đơn.');
   x.organicChannel=channel;
  }else{delete x.organicClip;delete x.organicChannel;}
  if(!d.orderSource)delete x.orderSource;
  change(()=>{p.orders=upsert(p.orders,[x],t=>t.ref);p.checks[6]=false})
 });
 const source=editor.elements.namedItem('orderSource'),clip=editor.elements.namedItem('organicClip');
 const align=editor.elements.namedItem('alignChannel');
 const updateClip=()=>{
  const active=source.value==='organic';
  clip.disabled=!active;clip.required=active;clip.closest('label').hidden=!active;
  if(align){
   align.disabled=!active||clip.value!==o.organicClip;
   align.closest('label').hidden=align.disabled;
   if(align.disabled)align.checked=false;
  }
 };
 source.addEventListener('change',updateClip);clip.addEventListener('change',updateClip);updateClip();
}
function quoteForm(p,id,renew=false){
 const q=p.quotes.find(x=>x.id===id);
 if(renew)check(q&&q.id===p.selected&&Lab.quoteRenewal(Lab.compareQuotes(p).selected),'Báo giá đang áp dụng đã thay đổi. Mở lại mục Nguồn hàng.');
 const kind=q?q.kind??'':'single';
 const kinds=`<label class="wide">Loại báo giá<select name="kind">${Object.entries(quoteKinds).map(([value,label])=>
  `<option value="${value}" ${kind===value?'selected':''}>${esc(label)}</option>`).join('')}</select></label>`;
 const intro=renew?`<p class="wide">Báo giá đang dùng: ${esc(q.name)} · ${esc(q.quotedOn)} · ${usd(q.unit+q.ship+q.duty)} / đơn. Điền số tiền, thời gian giao và điều kiện anh vừa xác nhận. Sau khi lưu, chọn <strong>Áp dụng</strong> để xem trước tác động.</p>`:'';
 form(renew?'Ghi báo giá gia hạn':'Báo giá',intro+kinds+field('name','Nhà cung cấp',q?.name,'text','required',true)
  +(renew?field('supplierSku','Mã biến thể nhà cung cấp',q.supplierSku,'text','pattern=".{0,90}"',true):'')
  +field('variant','Cấu hình so sánh (kích cỡ, phụ kiện, đóng gói)',q?.variant,'text','size="30"',true)
  +field('zip','ZIP nhận hàng tại Mỹ',q?.zip,'text','inputmode="numeric" pattern="[0-9]{5}"')
  +field('quotedOn','Ngày xác nhận báo giá',renew?'':q?.quotedOn,'date',`max="${day()}" ${renew?'required':''}`)
  +field('moq','Số lượng tối thiểu (MOQ)',q?.moq,'number','min="1" step="1" max="1000000000"')
  +number('unit','Giá nhập ($)',renew?'':q?.unit??'')+number('ship','Ship ($)',renew?'':q?.ship??'')+number('duty','Thuế nhập + gói ($)',renew?'':q?.duty??'')
  +number('days','Số ngày giao (kịch bản chậm)',renew?'':q?.days??'',1)
  +field('note','Nguồn báo giá, tracking, điều kiện đổi trả',renew?'':q?.note,'area',renew?'required':'',true)
  +'<p class="hint wide">Để so giá giao một đơn, dùng cùng tên cấu hình và ZIP cho các nguồn. Chỉ nhập 0 USD nếu khoản đó đã được xác nhận bằng 0.</p>',d=>{
  check(d.name&&d.variant.length<=220&&+d.days>0&&+d.unit>0&&(!d.quotedOn||Lab.validDate(d.quotedOn)&&d.quotedOn<=day()),'Kiểm tra nhà cung cấp, cấu hình, chi phí, ngày và thời gian giao.');
  if(renew)check(active()===p&&p.selected===q.id&&p.quotes.includes(q)&&d.quotedOn>q.quotedOn,
   'Kiểm tra báo giá đang áp dụng và nhập ngày xác nhận mới hơn báo giá cũ.');
  const x={...(renew?{}:q),id:renew?uid():q?.id??uid(),name:d.name,note:d.note,kind:d.kind,zip:d.zip,variant:d.variant,quotedOn:d.quotedOn,
   ...(d.moq?{moq:Number(d.moq)}:{}),unit:+d.unit,ship:+d.ship,duty:+d.duty,days:+d.days};
  if(renew){
   if(d.supplierSku)x.supplierSku=d.supplierSku;
   check(Lab.compareQuotes({quotes:[x],selected:x.id}).selected.status==='ready','Nhập báo giá giao một đơn còn hiệu lực với đủ cấu hình, ZIP, MOQ và điều kiện.');
  }
  if(!d.moq)delete x.moq;
  if(q&&Object.keys(x).length===Object.keys(q).length&&Object.keys(x).every(k=>q[k]===x[k]))return;
  change(()=>{if(p.selected===x.id)Lab.applyQuote(p,x);p.quotes=upsert(p.quotes,[x],row=>row.id)})
 });
}
function costForm(p){
 form('Chi phí / đơn chuẩn',Object.entries(costNames).map(([k,n])=>number(k,n,p.costs[k],'.01',p.selected&&['unit','ship','duty'].includes(k)?'readonly':'')).join('')+'<p class="wide">Nếu đã chọn báo giá, sửa giá nhập, ship và thuế trong Nguồn hàng. Nhập mức phí gộp hiệu dụng của cổng thanh toán và Shopify; tính riêng phần phí khác nếu có.</p>',d=>{
  check(+d.rate<=100&&+d.discount<=+d.price,'Kiểm tra phí (%) và giảm giá.');
  change(()=>{Object.keys(costNames).forEach(k=>p.costs[k]=Number(d[k]));p.checks[4]=false})
 });
}
const conflictingDraftSku=(p,handle)=>state.products.find(other=>other.id!==p.id&&Lab.productDraftHandle(other)===handle)?.sku;
function workspaceDraft(p){
 const handle=Lab.productDraftHandle(p),price=Lab.money(p.costs.price-p.costs.discount),collision=handle&&conflictingDraftSku(p,handle);
 const blockers=[...workflow(state,p).draftBlockers];
 if(!Lab.validShopifyHandle(handle))blockers.push({name:'URL handle',page:'store',why:'Đặt URL handle hợp lệ trong Bản nháp Shopify.'});
 else if(collision)blockers.push({name:'URL handle',page:'store',why:'Handle '+handle+' trùng với SKU '+collision+' trong workspace.'});
 let csvText=null;
 if(!blockers.length)try{
  csvText=Lab.shopifyDraftCsv({title:p.offer.title,sku:p.sku,handle,price,sections:[{text:p.offer.copy},{text:p.offer.policy}]});
 }catch(error){blockers.push({name:'Dữ liệu CSV',page:'store',why:error.message});}
 return {handle,price,csvText,blockers};
}
function shopifyDraftBlockers(blockers){
 return '<ul class="draft-blockers">'+blockers.map(({name,page,why})=>`<li><div><strong>${esc(name)}</strong><p>${esc(why)}</p></div>${
  page==='store'?btn('offer','Mở thiết lập bản nháp','soft'):page==='home'?btn('start','Tạo SKU','soft'):goto(page,'Mở '+pages[page])}</li>`).join('')+'</ul>';
}
function previewWorkspaceDraft(p){
 const draft=workspaceDraft(p);
 const body=`<div class="wide" id="shopify-draft-preview">${row('Sản phẩm',esc(p.offer.title||p.name))}${row('SKU biến thể',esc(p.sku))}
  ${row('URL handle',draft.handle?'/products/'+esc(draft.handle):'Chưa đặt')}${row('Giá sau giảm',usd(draft.price)+' USD')}
  ${row('Trạng thái','Nháp · 1 biến thể')}
  ${draft.blockers.length?shopifyDraftBlockers(draft.blockers):
   '<p class="hint">Đối chiếu handle tại Shopify trước khi nhập. Khi tạo sản phẩm mới, để tùy chọn ghi đè theo handle ở trạng thái tắt.</p>'}</div>`;
 form('Xem trước CSV nháp Shopify',body,draft.csvText?()=>{
  check(active()===p&&page==='store','SKU đang xem đã thay đổi. Mở lại bản xem trước.');
  const current=workspaceDraft(p);
  check(draft.csvText===current.csvText,current.blockers[0]?.why||'Nội dung bản nháp đã thay đổi. Mở lại bản xem trước.');
  download(p.sku+'-draft.csv',current.csvText,'text/csv');
 }:null,'Tải CSV nháp');
}
const catalogLabels={title:'Tiêu đề',variants:'Số biến thể',option:'Cấu hình biến thể',sku:'SKU biến thể',price:'Giá cơ sở',status:'Trạng thái',published:'Đăng trên Online Store',
 missing:'Không tìm thấy handle trong tệp',duplicate:'SKU xuất hiện ở handle khác',currency:'Chưa xác nhận tiền tệ gốc là USD'};
const catalogSummary=review=>review.findings.length?'Cần kiểm tra lại · '+review.findings.map(key=>catalogLabels[key]).join(' · '):'Bản nháp cơ sở khớp với tệp Shopify';
function savedCatalogReview(p){
 const review=p.catalogReview;
 if(!review)return '<p>Dùng CSV vừa xuất từ Shopify Admin để soát SKU, giá cơ sở, biến thể và trạng thái của bản nháp.</p>';
 const current=Lab.catalogReviewMatches(p),status=current?catalogSummary(review):'Bản nháp đã đổi từ lần đối chiếu';
 return `<div class="saved-shopify-review">${badge(status,current&&!review.findings.length?'green':'amber')}
  <p>${esc(review.date)} · ${esc(review.sku)} · /products/${esc(review.handle)} · ${usd(review.price)} USD dự kiến</p>
  ${current?'':`<p>${esc(catalogSummary(review))}</p>`}${review.marketPrices?'<p>Tệp có giá riêng theo thị trường.</p>':''}</div>`;
}
function verifyWorkspaceListing(p){
 const expected=Lab.catalogBasis(p),{handle}=expected,prior=p.catalogReview;
 const directory=ext('https://help.shopify.com/en/manual/products/import-export/export-products','Cách xuất CSV sản phẩm');
 let csv=null,toSave=null;
 const editor=form('Đối chiếu CSV từ Shopify',`<p class="wide"><strong>${esc(p.sku)}</strong> · /products/${esc(handle)}</p>
  <p class="hint wide">Trong Shopify Admin, chọn sản phẩm vừa nhập rồi dùng Products → Export. Chọn tệp đó để so với bản nháp OneLab. ${directory}</p>
  <label class="wide">CSV sản phẩm từ Shopify<input type="file" id="shopify-catalog-file" accept=".csv,text/csv"></label>
  <label class="wide check"><input type="checkbox" id="shopify-base-usd"> Tiền tệ gốc của cửa hàng là USD</label>
  <div class="wide shopify-catalog-result" id="shopify-catalog-result" aria-live="polite"></div>
  <p class="hint wide">Tệp được đọc tại trình duyệt. Khi lưu, OneLab giữ kết quả đối chiếu gần nhất cho SKU này.</p>`,state.demo?null:()=>{
  check(active()===p&&p.catalogReview===prior&&toSave&&Lab.catalogReviewMatches(p,toSave),'Bản nháp hoặc kết quả đã đổi. Mở lại phần đối chiếu.');
  change(()=>{p.catalogReview=toSave;},'Đã lưu kết quả đối chiếu Shopify');
 },'Lưu kết quả đối chiếu');
 const fileInput=editor.querySelector('#shopify-catalog-file'),currency=editor.querySelector('#shopify-base-usd'),
  result=editor.querySelector('#shopify-catalog-result'),save=editor.querySelector('button.primary');
 const clear=()=>{toSave=null;if(save)save.disabled=true;};
 clear();
 function show(){
  clear();
  if(csv===null)return;
  try{
   const review=Lab.compareShopifyProductCsv(csv,expected,currency.checked);
   const singleVariant=review.fields.find(field=>field.key==='variants').match;
   const details=review.found?table(['Trường','OneLab','CSV Shopify'],review.fields.map(({key,expected,actual,match})=>{
    const hint=key==='price'&&!currency.checked?'Xác nhận USD để so giá':
     key==='option'&&singleVariant&&!actual?'Chưa có dữ liệu cấu hình trong tệp.':match?'':'Cần kiểm tra';
    return [catalogLabels[key],esc(expected===''?'Chưa đặt':expected),esc(actual===''?'—':String(actual).slice(0,160))+
     (hint?'<small>'+hint+'</small>':'')];
   })):
    tip('Không tìm thấy handle '+handle+' trong tệp. Kiểm tra lại sản phẩm đã chọn khi xuất CSV.');
   const duplicates=review.otherHandles.slice(0,5).map(value=>value.slice(0,75));
   const marketPrices=review.markets.some(market=>market.price||market.compareAt);
   const status=review.match?(marketPrices?'Bản nháp cơ sở khớp · Xem giá theo thị trường':'Bản nháp khớp với tệp Shopify'):
    review.found?'Cần kiểm tra các mục bên dưới':'Chưa tìm thấy sản phẩm';
   const marketIncluded=value=>value==='true'?'Có':value==='false'?'Không':value||'—';
   const marketRows=review.markets.map(({name,included,price,compareAt})=>
    [name,marketIncluded(included),price||'—',compareAt||'—'].map(value=>esc(value.slice(0,160))));
   const marketDetails=marketRows.length?`<details ${marketPrices?'open':''}><summary>Thiết lập theo thị trường</summary>
    ${table(['Thị trường','Có trong danh mục','Giá','Giá so sánh'],marketRows)}
    <p class="hint">Đọc giá theo tiền tệ và danh mục đã đặt cho từng thị trường trong Shopify.</p></details>`:'';
   result.innerHTML=badge(status,review.match&&!marketPrices?'green':'amber')+details+marketDetails+
    (duplicates.length?tip('SKU '+p.sku+' xuất hiện ở handle khác trong tệp: '+duplicates.join(', ')+
     (review.otherHandles.length>duplicates.length?' và '+(review.otherHandles.length-duplicates.length)+' handle khác.':'.')):'');
   if(save&&Lab.validShopifyHandle(handle)){
    toSave=Lab.catalogReviewFromComparison(expected,review,currency.checked);
    save.disabled=false;
   }
  }catch(error){result.textContent=error.message;}
 }
 currency.onchange=show;
 fileInput.onchange=async()=>{
  const [file]=fileInput.files;
  csv=null;
  clear();
  result.textContent='';
  if(!file)return;
  if(!file.size||file.size>4*1024*1024){
   result.textContent='Chọn CSV sản phẩm có dữ liệu và nhỏ hơn hoặc bằng 4 MB. Có thể xuất riêng sản phẩm cần kiểm tra.';
   return;
  }
  try{
   const input=await file.text();
   if(!modal.open||!result.isConnected||fileInput.files[0]!==file)return;
   csv=input;
   show();
  }catch{
   if(fileInput.files[0]===file)result.textContent='Không đọc được tệp. Hãy xuất lại CSV sản phẩm từ Shopify.';
  }
 };
}
function offerForm(p){
 const o=p.offer;
 form('Bản nháp Shopify',field('title','Tiêu đề',o.title||p.name,'text','required',true)+field('copy','Mô tả sản phẩm',o.copy,'area','',true)+
  field('policy','Cam kết giao / hoàn',o.policy,'area','',true)+field('url','URL trang sản phẩm',o.url,'url','placeholder="https://..."',true)+
  `<label>URL handle khi xuất CSV<input name="handle" maxlength="75" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value="${esc(o.handle??'')}"
   placeholder="${esc(Lab.productDraftHandle(p)||'ten-san-pham')}"></label>`+
  field('code','Mã ưu đãi dùng cho UTM',o.code,'text','required',true),d=>{
  check((!d.url||urlOK(d.url))&&slug(d.code),'Kiểm tra URL và mã ưu đãi.');
  const {handle,...offer}=d;
  if(handle){
   check(Lab.validShopifyHandle(handle),'URL handle dùng chữ thường, số và dấu gạch ngang.');
   const collision=conflictingDraftSku(p,handle);
   check(!collision,'Handle này trùng với SKU '+collision+' trong workspace.');
   offer.handle=handle;
  }
  const changed=['title','copy','policy','url','code'].some(key=>offer[key]!==o[key]);
  change(()=>{p.offer=offer;if(changed)p.checks[3]=p.checks[4]=false;});
 });
}
function checkoutForm(p,separateRoute=false){
 const quote=p.quotes.find(q=>q.id===p.selected);
 const {scope,quantity,currency}=Lab.checkoutPlan(p);
 const amounts={item:'Tiền hàng sau giảm',shipping:'Ship khách trả',tax:'Thuế checkout',total:'Tổng checkout'};
 const reading=d=>({
  date:d.date,zip:d.zip,result:d.result==='Thành công'?'pass':d.result==='Thất bại'?'fail':'',note:d.note,
  ...(d.observedSku?{observedSku:d.observedSku}:{}),
  ...(d.observedQuantity?{observedQuantity:Number(d.observedQuantity)}:{}),
  ...(d.observedCurrency?{observedCurrency:d.observedCurrency.toUpperCase()}:{}),
  ...Object.fromEntries(Object.keys(amounts).filter(k=>d[k]!=='').map(k=>[k,Number(d[k])]))
 });
 const expectation=separateRoute?`Dùng một món bằng USD. Nhập ZIP khác ${scope.expectedZip} và ghi lại phí giao cùng thuế hiển thị.`:
  `Dự kiến ${quantity} món · ${currency} · ZIP ${scope.expectedZip} · ${usd(scope.expectedItem)} hàng + ${usd(scope.expectedShipping)} ship, trước thuế.`;
 const editor=form(separateRoute?'Ghi lượt checkout ở ZIP khác':'Ghi lượt checkout thử',`<p class="wide">${esc(p.sku)} · ${esc(quote?.variant??'')} · ${ext(p.offer.url,'Mở trang sản phẩm')}</p>`+
  `<p class="hint wide">${esc(expectation)}</p>`+
  field('date','Ngày thử',day(),'date',`required max="${day()}"`)+field('zip','ZIP dùng khi thử',separateRoute?'':quote?.zip,'text','required pattern="[0-9]{5}" inputmode="numeric"')+
  field('observedSku','SKU trên đơn thử',undefined,'text','pattern="[A-Za-z0-9_\\-]{1,48}"')+
  select('result','Thanh toán thử','Chọn kết quả',['Chọn kết quả','Thành công','Thất bại'])+
  field('observedQuantity','Số lượng trên đơn thử','','number','min="1" max="1000000" step="1" inputmode="numeric"')+
  field('observedCurrency','Tiền tệ trên đơn thử','','text','pattern="[A-Za-z]{3}" placeholder="USD"')+
  Object.entries(amounts).map(([key,label])=>field(key,label,'','number','min="0" max="1000000000" step=".01"')).join('')+
  field('note','Ghi chú kết quả hoặc lỗi đã thấy','','area','required',true)+
  '<div class="wide" id="checkout-draft-preview"><h3>Đối chiếu trước khi lưu</h3><p id="checkout-draft-status" role="status"></p>'+
  '<p id="checkout-draft-total" hidden></p><p id="checkout-draft-history" hidden>Lượt thử này có ngày cũ hơn và sẽ vào lịch sử.</p>'+
  '<div id="checkout-draft-differences"></div></div>'+
  '<p class="hint wide">Chỉ ghi số tiền và kết quả trên đơn thử. Bỏ trống khoản chưa thấy nếu thanh toán thất bại.</p>',d=>{
   const current=Lab.checkoutPlan(p).scope;
   check(active()===p&&page==='store'&&quote&&p.quotes.includes(quote)&&
    Object.keys(scope).every(key=>scope[key]===current[key]),'Phạm vi checkout đã đổi. Mở lại biên bản.');
   check(['Thành công','Thất bại'].includes(d.result),'Chọn kết quả thanh toán thử.');
   check(d.result==='Thất bại'||d.observedQuantity&&d.observedCurrency,'Ghi số lượng thực thấy và mã tiền tệ trên đơn thử đã thanh toán.');
   if(separateRoute)return change(()=>Lab.recordCheckoutRoute(p,reading(d)),'Đã lưu lượt thử cho ZIP '+d.zip);
   const older=p.checkoutReview&&d.date<p.checkoutReview.date;
   change(()=>Lab.recordCheckout(p,reading(d)),older?'Đã lưu lượt thử vào lịch sử checkout':'Đã lưu biên bản checkout');
  });
 const status=editor.querySelector('#checkout-draft-status'),total=editor.querySelector('#checkout-draft-total');
 const differences=editor.querySelector('#checkout-draft-differences'),historyNote=editor.querySelector('#checkout-draft-history');
 const draftLabels={incomplete:'Điền dữ kiện đã thấy và ghi chú của lượt thử.',failed:'Có thể lưu lượt thanh toán thất bại.',
  mismatch:'Có dữ kiện lệch với đơn dự kiến hoặc với tổng tính từ các khoản đã nhập.',passed:'Dữ kiện nhập khớp với đơn dự kiến.'};
 function drawPreview(){
  const values=Object.fromEntries(new FormData(editor));
  for(const key of Object.keys(values))values[key]=editor.elements.namedItem(key).validity.valid?values[key].trim():'';
  const draft=reading(values),preview=separateRoute?Lab.previewCheckoutRoute(p,draft):Lab.previewCheckout(p,draft);
  const message=separateRoute&&draft.zip===scope.expectedZip?'Nhập ZIP khác của báo giá đang áp dụng.':
   separateRoute&&preview.status==='passed'?'Dữ kiện SKU, giá hàng và tổng thanh toán khớp.':draftLabels[preview.status];
  if(status.textContent!==message)status.textContent=message;
  total.hidden=preview.computedTotal===null||!draft.observedCurrency;
  total.textContent=total.hidden?'':'Cộng tiền hàng, phí giao và thuế · '+checkoutAmount(preview.computedTotal,draft.observedCurrency);
  historyNote.hidden=separateRoute||!p.checkoutReview||!draft.date||draft.date>=p.checkoutReview.date;
  differences.innerHTML=checkoutDifferences({scopeChanges:[],mismatches:preview.mismatches},draft);
 }
 editor.addEventListener('input',drawPreview);
 drawPreview();
}
function postForm(p,id){
 const v=p.posts.find(v=>v.id===id);
 const reference=creativeSocialReference(v.demo);
 const originals=p.posts.some(clip=>clip.repostOf===id)?[]:p.posts.filter(clip=>clip.id!==id&&!clip.repostOf);
 const repost=`<label class="wide">Nguồn video<select name="repostOf"><option value="">Clip riêng</option>${originals.map(clip=>`<option value="${esc(clip.id)}" ${v.repostOf===clip.id?'selected':''}>Đăng lại clip ${esc(clip.id)}</option>`).join('')}</select></label>`;
 form('Clip '+id,field('channel','Kênh',v.channel,'text','required')+field('date','Ngày đăng',v.date,'date')+field('hook','Câu mở đầu',v.hook,'area','',true)+field('demo','Cảnh minh chứng / CTA',v.demo,'area','',true)+(reference?'<p class="wide">'+reference+'</p>':'')+select('status','Trạng thái',v.status,['Ý tưởng','Đã quay','Đã dựng','Đã đăng'],true)+field('link','Link bài đã đăng',v.link,'url','',true)+repost,d=>{
  check(slug(d.channel)&&(!d.link||urlOK(d.link)),'Kiểm tra kênh và URL.');
  check(!d.repostOf||originals.some(clip=>clip.id===d.repostOf),'Chọn clip gốc cho bản đăng lại.');
  change(()=>{
   const offer=Lab.recordOrganicOffer(p,v,d);
   Object.assign(v,d);
   if(offer)v.organicOffer=offer;else delete v.organicOffer;
   if(!v.repostOf)delete v.repostOf;
   if(!v.hook&&!v.demo&&v.status==='Ý tưởng'&&!v.link)delete v.planSource;
   p.checks[5]=false;
  });
 });
}
async function copy(text){
 try{await navigator.clipboard.writeText(text);notice('Đã sao chép')}catch{form('Sao chép thủ công',field('text','Nội dung',text,'area','readonly',true));modal.querySelector('textarea').select()}
}
async function historyDialog(){
 try{
  const {events}=await api('./api/history');
  const records=events.map(e=>['v'+esc(e.revision),esc(new Date(e.updatedAt).toLocaleString('vi-VN')),esc(e.productCount)]);
  form('Lịch sử đồng bộ',`<div class="wide">${records.length?table(['Bản','Đã lưu lúc','Số SKU'],records):empty('Chưa có bản ghi.')}${tip('Đây là nhật ký ghi, không phải bản sao lưu để khôi phục.')}</div>`);
 }catch{notice('Không tải được lịch sử đồng bộ.')}
}
function versionDescription(value,kind,workspace){
 if(value===undefined)return 'Đã bỏ trong bản này';
 if(kind==='nominee')return workspace.products.find(p=>p.id===value)?.sku??'Chưa ưu tiên SKU';
 if(kind==='product')return `${value.name} · ${value.sku}\n${value.evidence.length} ghi nhận · ${value.quotes.length} báo giá · ${value.metrics.length} dòng số liệu · ${value.orders.length} đơn`;
 if(kind==='scores')return scoreNames.map((title,i)=>title+' '+value[i]+'/5').join(' · ');
 if(kind==='opportunityPlanner')return 'Bản '+value.revision+' · '+(value.evidence?
  [value.evidence.keyword,value.evidence.readOn,value.evidence.monthlyVolume??'Chưa có volume'].join(' · '):'Đã bỏ ghi nhận');
 if(kind==='opportunityDiscovery')return 'Bản '+value.revision+' · '+(value.evidence?
  [value.evidence.candidate,value.evidence.asOf,value.evidence.rows.length+' dòng từ khóa'].join(' · '):'Đã bỏ báo cáo')+
  (value.history?.length?' · '+value.history.length+' bản trong lịch sử':'');
 if(kind==='opportunityRetail')return 'Bản '+value.revision+' · '+value.rows.length+' ghi nhận giá chào bán';
 if(kind==='catalogReview')return [value.date,'/products/'+value.handle,usd(value.price),catalogSummary(value)].join(' · ');
 if(kind==='checkoutRoute')return [value.date,'ZIP '+value.zip,checkoutTotals(value),value.note].join('\n');
 if(kind==='adDecision'){
  const decision=value.adDecision;
  return [decision?[adChoices[decision.status],decision.date,decision.note].join(' · '):'Chưa ghi quyết định',
   (value.adTrialHistory?.length??0)+' kỳ đã đóng'].join('\n');
 }
 if(kind==='evidence')return `${value.source} · ${value.date}\n${value.note}\n${value.url}`;
 if(kind==='metric')return numeric.map(k=>fields[k]+' '+metricValue(k,value[k])).join(' · ');
 if(kind==='order')return `${value.status} · ${value.qty} món · đã thu ${usd(value.paid)} · đã hoàn ${usd(value.refunded)}\n${value.date} · hẹn ${value.due||'chưa ghi'}\n${value.note}${value.sync?'\n'+value.sync:''}`;
 if(kind==='shopifyLedger')return `${value.shopifySource||'Chưa liên kết nguồn Shopify'} · ${value.orders.length} đơn`;
 if(kind==='launch'){
  const quote=value.quotes.find(q=>q.id===value.selected);
  return [`Nguồn đã chọn · ${quote?.name||'Chưa có'} · ${value.quotes.length} báo giá`,
   'Mẫu · '+(value.sample?.result??'Chưa nhập')+(value.sample?.note?' · '+value.sample.note:'')+' · '+(value.sampleHistory?.length??0)+' bản trong lịch sử',
   'Giá và phí · '+Object.keys(costNames).map(k=>costNames[k]+' '+value.costs[k]).join(' · '),
   'Trang bán · '+(value.offer.title||'Chưa điền')+' · '+value.offer.url,
   'Checkout thử · '+(value.checkoutReview?[value.checkoutReview.date,value.checkoutReview.zip,value.checkoutReview.result].join(' · '):'Chưa ghi')+
    ' · '+(value.checkoutHistory?.length??0)+' lượt trước',
   value.offer.copy,value.offer.policy,
   'Góc bán · '+value.angles.join(' · '),
   'Clip · '+value.posts.filter(post=>post.hook||post.demo||post.link).map(post=>post.id+' '+post.hook).join(' · ')
  ].filter(Boolean).join('\n');
 }
 return value||'Trống';
}
async function reviewWorkspaceSync(reconnect=false){
 const stalled=writer,previousMode=mode;
 if(readingConflict||state.demo||modal.open)return;
 if(reconnect?mode!=='temporary'||stalled:![409,412].includes(stalled?.status().error?.status))return;
 readingConflict=true;
 if(reconnect)syncUI();
 try{
  const dto=await api('./api/workspace'),remote=readWorkspace(dto);
  if(writer!==stalled||mode!==previousMode||state.demo||modal.open)return;
  if(reconnect&&!dirtyLocal){
   state=remote;writer=connectWriter(dto,remote);mode='cloud';
   render();void refreshBoardCases();notice('Đã kết nối workspace.');return;
  }
  const sameInstance=stalled&&stalled.localInstance===dto.localInstance;
  const serialized=JSON.stringify(state),mine=JSON.parse(serialized),baseline=sameInstance?stalled.baseline():null;
  const review=Lab.mergeWorkspace(baseline,mine,remote);
  const side=(title,value,kind,workspace)=>`<details open><summary>${title}</summary><p>${esc(versionDescription(value,kind,workspace))}</p>
   ${value&&['product','launch','adDecision'].includes(kind)?`<details><summary>Dữ liệu đầy đủ</summary><p>${esc(JSON.stringify(value,null,2))}</p></details>`:''}</details>`;
  const conflicts=review.conflicts.map(({id,label,kind,mine:local,remote:stored})=>
   `<fieldset class="wide merge-choice"><legend>${esc(label)}</legend>
    <div class="merge-versions">${side('Bản trong tab',local,kind,mine)}${side('Bản đã lưu',stored,kind,remote)}</div>
    <label>Giữ dữ liệu từ<select required data-merge-choice name="${id}"><option value="">Chọn bản</option><option value="mine">Bản trong tab</option><option value="remote">Bản đã lưu</option></select></label></fieldset>`).join('');
  const source=reconnect?'Dữ liệu làm khi mất kết nối':sameInstance?'Bản chung v'+stalled.status().revision:'Phiên OneLab trên máy đã đổi';
  const intro=`<p class="wide">${source} · tab này ${mine.products.length} SKU · bản đã lưu v${dto.revision} có ${remote.products.length} SKU.</p>
   <p class="wide">${review.conflicts.length?review.conflicts.length+' mục cần chọn.':'Các thay đổi độc lập có thể ghép.'} Kiểm tra lựa chọn trước khi lưu. Thay đổi báo giá, mẫu và nội dung được xét cùng nhau để giữ đúng phạm vi kiểm chứng.</p>`;
  const outcomes={added:'Thêm',removed:'Bỏ',updated:'Cập nhật'};
  const changes=review.changes.length?`<details class="wide" open><summary>Phần ghép được từ tab này · ${review.changes.length} SKU</summary>
   <ul>${review.changes.map(item=>`<li>${outcomes[item.kind]} ${esc(item.sku)}</li>`).join('')}</ul></details>`:'';
  const tools=review.conflicts.length>1?`<div class="wide tools">${btn('conflictSide','Chọn cả bản trong tab','text','mine')}${btn('conflictSide','Chọn cả bản đã lưu','text','remote')}</div>`:'';
  form(reconnect?'Kết nối lại và hợp nhất workspace':'Hợp nhất workspace',intro+changes+tools+conflicts,choices=>{
   check(writer===stalled&&mode===previousMode&&JSON.stringify(state)===serialized,'Bản đang sửa đã đổi. Hãy mở lại màn hình so sánh.');
   check(review.conflicts.every(item=>['mine','remote'].includes(choices[item.id])),'Chọn một bản cho mỗi mục bị trùng.');
   const merged=Lab.mergeWorkspace(baseline,mine,remote,choices);
   const seen=new Set(),duplicates=new Set();
   for(const product of merged.state.products){
    const code=product.sku.toLowerCase();
    if(seen.has(code))duplicates.add(product.sku);
    seen.add(code);
   }
   check(!duplicates.size,'Mã SKU trùng trong hai bản là '+[...duplicates].join(', ')+'. Đóng so sánh và kiểm tra mã trong tab.');
   if(!merged.matchesRemote)loadWorkspace(merged.state);
   writer=connectWriter(dto,remote);
   mode='cloud';
   if(merged.matchesRemote){state=remote;dirtyLocal=false;render();void refreshBoardCases();notice('Đã mở bản đã lưu.');return;}
   try{
    change(()=>state=merged.state,'Đã hợp nhất, đang lưu.');
    void refreshBoardCases();
   }catch(error){writer=stalled;mode=previousMode;syncUI();throw error;}
  },'Xác nhận hợp nhất');
 }catch(error){notice(error.status?'Chưa đọc được bản đã lưu. Bản đang sửa vẫn còn.':error.message);}
 finally{readingConflict=false;if(reconnect)syncUI();}
}
function handle(action,id,group){
 const p=active(),v=p?.posts.find(v=>v.id===id);
 const del={deleteQuote:['quotes','id'],deleteEvidence:['evidence','id'],deleteMetric:['metrics','key'],deleteOrder:['orders','ref']}[action];
 if(del){const [arr,k]=del;return confirmDo('Xóa dòng?',arr==='quotes'&&id===p.selected?
  'Bỏ báo giá đang áp dụng và chuyển kết quả kiểm mẫu vào lịch sử. Anh cần chọn lại nguồn trước khi tiếp tục.':'Xóa dòng đã chọn khỏi SKU này.',()=>change(()=>{
  if(arr==='quotes'&&id===p.selected)Lab.applyQuote(p,null);
  p[arr]=p[arr].filter(x=>(k==='key'?metricKey(x):x[k])!==id);if(arr==='metrics')p.checks[5]=false;if(arr==='orders')p.checks[6]=false;
 }),'Xóa')}
 switch(action){
 case 'homePlannerCheck':return checkHomePlanner({manual:true});
 case 'homePlannerConnect':{
  clearTimeout(plannerConnectTimer);
  showPlannerConnect('Nếu chưa có tiện ích Kết nối Keyword Planner, hãy cài thư mục extensions/onelab-planner trong Chrome hoặc Edge.');
  document.dispatchEvent(new Event('onelab-planner-connect'));
  return;
 }
 case 'homePlannerReload':return checkHomePlanner({reload:true});
 case 'homePlannerMark':{
  const current=activePlannerReport();if(!current)return;
  const view=plannerTermViews.get(current),marked=view.marked??=new Set();
  if(id==='term'&&view.index>=0){if(marked.has(view.index))marked.delete(view.index);else marked.add(view.index);}
  if(id==='visible')for(const option of $('#home-planner-term').options)marked.add(Number(option.value));
  if(id==='clear')marked.clear();
  drawHomePlannerMarks(current);
  if(id==='clear')$('#home-planner-term-filter').focus();
  return;
 }
 case 'homePlannerWorkbench':case 'homePlannerDiscovery':{
  const current=activePlannerReport();if(!current)return;
  const {capture,receivedAt}=current;
  const view=plannerTermViews.get(current);
  const selectedKeywords=view?.marked?.size?capture.report.rows.filter((_,index)=>view.marked.has(index)).map(row=>row.keyword):undefined;
  const focusKeyword=!selectedKeywords&&view?.focused?capture.report.rows[view.index]?.keyword:undefined;
  return action==='homePlannerWorkbench'?OpportunityCore.openPlannerWorkbench(capture,receivedAt,focusKeyword,selectedKeywords):
   OpportunityCore.openPlannerDiscovery(capture,focusKeyword,selectedKeywords);
 }
 case 'homePlannerDraft':{
  const current=activePlannerReport();if(!current)return;
  const {report,readOn}=current.capture;
  const ideas=OpportunityCore.plannerIdeas(report,report.keyword,readOn),exact=ideas.findIndex(row=>OpportunityCore.sameKeyword(row.keyword,report.keyword));
  const idea=ideas[id==='selected'?(plannerTermViews.get(current)?.index??Math.max(exact,0)):exact];
  if(idea)return OpportunityCore.openDraft('planner-idea',idea);
  return;
 }
 case 'homePlannerCompare':{
  const comparison=recentPlannerComparison(id);
  if(comparison)return OpportunityCore.openPlannerWorkbenchComparison(comparison);
  return;
 }
 case 'homePlannerCsv':return downloadHomePlannerCsv(activePlannerReport());
 case 'homePlannerFindSaved':{
  const panel=$('#home-planner-library'),wasOpen=panel.open;
  plannerLibrary.query=foldPlannerSearch(id==='failed'?homePlanner.failedKeyword:homePlanner.seed);
  plannerLibrary.selected='';plannerLibrary.message='';
  panel.open=true;drawPlannerLibrary();
  $('#home-planner-library-query').focus();
  if(wasOpen&&plannerLibrary.reports===null)return managePlannerLibrary('refresh');
  return;
 }
 case 'homePlannerClearSavedQuery':
  plannerLibrary.query='';drawPlannerLibrary();$('#home-planner-library-query').focus();return;
 case 'homePlannerLibrary':
  if(['open','save','refresh','compare','export'].includes(id))return managePlannerLibrary(id);
  return;
 case 'homePlannerChooseLibrary':
  if(!plannerLibrary.busy)$('#home-planner-library-file').click();
  return;
 case 'homePlannerSavedComparisonDiscovery':case 'homePlannerSavedComparisonCsv':{
  const {comparison,selected,compareId}=plannerLibrary;
  if(!comparison||comparison.selected!==selected||comparison.compareId!==compareId)return;
  if(action==='homePlannerSavedComparisonCsv')return downloadSavedPlannerComparison(comparison);
  const {later,terms}=comparison.result;
  const {keyword}=terms[comparison.termIndex];
  return OpportunityCore.openPlannerDiscovery(later.capture,undefined,[keyword]);
 }
 case 'homePlannerDelete':{
  const report=plannerLibrary.reports?.find(row=>row.id===plannerLibrary.selected);
  if(!report||plannerLibrary.busy)return;
  return confirmDo('Xóa báo cáo khỏi thư viện?',report.keyword+' · '+report.readOn+' UTC',
   ()=>managePlannerLibrary('delete',report.id),'Xóa báo cáo');
 }
 case 'homePlannerClear':{
  if(homePlanner.running||homePlanner.importing||plannerLibrary.busy)return;
  const previous=homePlanner.reports;
  homePlanner.reports=[];
  if(rememberHomePlanner()){
   homePlanner.selected=0;
   homePlanner.failedKeyword='';
   homePlanner.message='Đã xóa lịch sử tra trong tab.';
   $('#home-planner-seed').focus();
  }else homePlanner.reports=previous;
  drawHomePlanner();
  return;
 }
 case 'refreshBoardCases':return refreshBoardCases();
 case 'openSampleCandidate':return openSampleCandidate();
 case 'filterBoard':
  if(page!=='board'||!['all','urgent','ads','quotes','research','delivery','content'].includes(id))return;
  boardFilter=id;boardPage=0;drawBoardOperations();
  $(`.board-filters [data-id="${id}"]`)?.focus({preventScroll:true});return;
 case 'boardPage':
  if(page!=='board'||!['previous','next'].includes(id))return;
  boardPage=Math.max(0,boardPage+(id==='next'?1:-1));
  drawBoardOperations();$('#board-task-count')?.focus();return;
 case 'boardOpportunityPlanner':case 'boardOpportunityDiscovery':case 'boardOpportunityRetail':{
  const product=state.products.find(x=>x.id===id);
  check(product?.opportunity,'SKU không còn trong workspace.');
  if(product===p)navigate('search');
  else change(()=>state.active=id,'Đã mở '+product.sku,'search');
  const kind={boardOpportunityPlanner:'opportunityPlanner',boardOpportunityDiscovery:'opportunityDiscovery',
   boardOpportunityRetail:'opportunityRetail'}[action];
  return reviewOpportunityResearch(product,kind);
 }
 case 'openBoardDelivery':case 'openWorkspaceTask':{
  const dispatch=action==='openBoardDelivery';
  if(dispatch&&(page!=='board'||!boardOrderGroups.includes(group)))return;
  const product=state.products.find(x=>x.id===id);
  check(product,'SKU không còn trong workspace.');
  const task=Lab.workspaceTask(state,product);
  const next=dispatch?{page:'truck',anchor:'order-result-count'}:boardTaskTarget(task,page==='board'?boardFilter:'all');
  const orderGroup=dispatch?group:task.delivery&&next.page==='truck'?'attention':null;
  if(orderGroup)orderView={product:id,group:orderGroup,query:'',page:0};
  if(next.anchor==='metric-rollups'&&metricView.product===id)metricView={product:id,date:''};
  if(product===p)navigate(next.page);
  else change(()=>state.active=id,'Đã mở '+product.sku,next.page);
  if(next.anchor)document.getElementById(next.anchor)?.focus();
  return;
 }
 case 'openBoardContent':{
  if(page!=='board'||!['due','incomplete'].includes(group))return;
  const product=state.products.find(x=>x.id===id);
  check(product,'SKU không còn trong workspace.');
  clipView={product:id,filter:group};
  if(product===p)navigate('video');
  else change(()=>state.active=id,'Đã mở '+product.sku,'video');
  $('#clip-result-count')?.focus();return;
 }
 case 'filterOrders':
  if(!Object.hasOwn(orderGroups,id))return;
  orderView.group=id;orderView.page=0;
  for(const button of document.querySelectorAll('.order-filters button'))button.setAttribute('aria-pressed',button.dataset.id===id);
  return drawOrderList();
 case 'salesPeriod':{
  const view=page==='chart'?metricView:orderView;
  const range=view.product===p.id?(id==='return'?view.period:view.range):null;
  return salesPeriodDialog(p,range);
 }
 case 'openOverviewMetrics':case 'openOverviewOrders':case 'openOverviewReconciliation':{
  if(page!=='home'||!p)return;
  const range=overviewRange(id==='previous');
  if(!range&&(overviewPeriod!=='all'||id==='previous'))return;
  if(action==='openOverviewReconciliation'){
   if(range)return salesPeriodDialog(p,range);
   const dates=[...p.metrics,...p.orders].map(row=>row.date).sort();
   return salesPeriodDialog(p,dates.length?{from:dates[0],to:dates.at(-1)}:null);
  }
  if(action==='openOverviewOrders'){
   orderView={product:p.id,group:'all',query:'',page:0,range};
   navigate('truck');
   $('#order-result-count')?.focus();
  }else{
   metricView={product:p.id,date:'',range};
   navigate('chart');
   $('#metric-range-filter')?.focus();
  }
  return;
 }
 case 'crossMetricOrder':{
  if(!p||!['chart','truck'].includes(page))return;
  const fromMetrics=page==='chart',view=fromMetrics?metricView:orderView;
  if(view.product!==p.id||(!view.date&&!view.range))return;
  const scope={product:p.id,date:view.date,range:view.range,period:view.period,organicChannel:view.organicChannel,organicClip:view.organicClip};
  if(fromMetrics)orderView={...scope,group:'all',query:'',page:0};
  else metricView=scope;
  navigate(fromMetrics?'truck':'chart');
  $(fromMetrics?'#order-result-count':scope.date?'#metric-date-filter':'#metric-range-filter')?.focus();
  return;
 }
 case 'salesOrderDate':case 'salesMetricDate':{
  const editor=$('#editor');
  const from=editor?.elements.namedItem('from')?.value,to=editor?.elements.namedItem('to')?.value;
  const [date,organicChannel,organicClip,extra]=id.split('|');
  check(p?.id===editor?.dataset.product&&[date,from,to].every(Lab.validDate)&&
   from<=date&&date<=to&&to<=day()&&extra===undefined&&(organicChannel===undefined||/^[a-z0-9_]+$/.test(organicChannel))&&
   (organicClip===undefined||/^a[1-3]h[12]v[12]$/.test(organicClip)),
   'Chọn lại ngày cần mở từ bảng đối soát.');
  const orders=action==='salesOrderDate',scope={product:p.id,date,period:{from,to},organicChannel,organicClip};
  if(orders)orderView={...scope,group:'all',query:'',page:0};
  else metricView=scope;
  modal.close();
  navigate(orders?'truck':'chart');
  $(orders?'#order-result-count':'#metric-date-filter')?.focus();
  return;
 }
 case 'clearOrderDate':
  delete orderView.date;
  delete orderView.range;
  delete orderView.period;
  delete orderView.organicChannel;
  delete orderView.organicClip;
  orderView.page=0;
  render();
  $('#order-query')?.focus({preventScroll:true});
  return;
 case 'clearMetricDate':
  metricView={product:p.id,date:''};
  render();
  $('#content')?.focus({preventScroll:true});
  return;
 case 'orderPage':
  if(!['previous','next'].includes(id))return;
  orderView.page+=id==='next'?1:-1;
  drawOrderList();
  $('#order-result-count')?.focus();
  return;
 case 'reviewOpportunity':return reviewOpportunity();
 case 'dismissOpportunity':clearOpportunityLink();return render();
 case 'openOpportunitySku':
  clearOpportunityLink();
  return p?.id===id?navigate('search'):change(()=>state.active=id,'Đã mở SKU từ hồ sơ','search');
 case 'pilot':return pilot();
 case 'demo':if(!p){state=demoState();navigate('home')}return;
 case 'history':return historyDialog();
 case 'retry':return writer?.retry();
 case 'mergeConflict':return reviewWorkspaceSync();
 case 'reconnect':return reviewWorkspaceSync(true);
 case 'conflictSide':
  if(['mine','remote'].includes(id))for(const option of modal.querySelectorAll('[data-merge-choice]'))option.value=id;
  return;
 case 'reload':if(!hasPending())return location.reload();
  return confirmDo('Mở bản máy chủ?','Bạn sẽ mất các thay đổi chưa lưu trong tab này. Tải JSON trước nếu cần giữ lại.',()=>{dirtyLocal=false;writer=null;location.reload()},'Bỏ bản tạm và tải lại');
 case 'focus':return change(()=>state.active=id,'Đã về SKU ưu tiên','home');
 case 'nominate':{
  const remove=state.nominee===p.id;
  return confirmDo(remove?'Bỏ ưu tiên '+p.sku+'?':'Ưu tiên '+p.sku+'?',remove?'Giữ toàn bộ dữ liệu. Khóa CSV nháp và liên kết paid cho đến khi chọn lại.':'Chỉ SKU này đi tiếp đến bước xuất bản nháp. Các ứng viên khác vẫn được giữ. Không xác nhận sản phẩm thắng và không tự bật bán.',()=>change(()=>state.nominee=remove?'':p.id,'Đã cập nhật SKU ưu tiên','home'),remove?'Bỏ ưu tiên':'Ưu tiên thử');
 }
 case 'sample':return sampleForm(p);
 case 'opportunitySample':return reviewOpportunitySample(p);
 case 'rfq':{
  const {selected,groups}=Lab.compareQuotes(p);
  const scope=['ready','expired'].includes(selected?.status)?selected.quote:groups.length===1?groups[0]:null;
  return SupplierRequest.open({product:p.query||p.name,specification:scope?.variant,zip:scope?.zip,reference:p.sku});
 }
 case 'close':return modal.close();
 case 'menu':
  if(!mobileMenu.matches)return;
  document.body.classList.add('menu');syncMenu();focusMenu();return;
 case 'closeMenu':return closeMenu(true);
 case 'nav':
  if(modal.open&&modal.querySelector('#shopify-draft-preview'))modal.close();
  if(id==='truck')orderView={product:p?.id,group:'all',query:'',page:0};
  if(id==='chart')metricView={product:p?.id,date:''};
  return navigate(id);
 case 'filter':filter=id;return render();
 case 'switch':return change(()=>state.active=id,'Đã chuyển SKU','search');
 case 'new':return manageProduct(null,state.demo);
 case 'start':return manageProduct(null,true);
 case 'product':return manageProduct(p);
 case 'evidence':{
  const e=p.evidence.find(x=>x.id===id)||{id:uid(),source:sources[0],date:day(),url:'',note:''};
  return form('Ghi bằng chứng',select('source','Loại',e.source,sources)+field('date','Ngày kiểm tra',e.date,'date','required')+field('url','URL nguồn',e.url,'url','required',true)+field('note','Quan sát, dữ kiện và phần còn thiếu',e.note,'area','required',true),d=>{
   check(urlOK(d.url)&&d.note&&d.date<=day(),'Cần URL nguồn, ngày và dữ kiện hợp lệ.');
   change(()=>p.evidence=upsert(p.evidence,[{id:e.id,...d}],x=>x.id))
  });
 }
 case 'quote':return quoteForm(p,id);
 case 'renewQuote':return quoteForm(p,id,true);
 case 'quoteFromOpportunity':return reviewOpportunityQuote(p);
 case 'opportunityPlanner':case 'opportunityDiscovery':case 'opportunityRetail':return reviewOpportunityResearch(p,action);
 case 'skuDiscoverySources':return findSkuDiscoverySources(p,Number(id));
 case 'compareQuote':return reviewQuotePair(p,id);
 case 'choose':{
  const fromPair=modal.open&&!!modal.querySelector('#quote-pair');
  const editor=reviewQuoteApplication(p,id);
  if(fromPair){const heading=editor.querySelector('h2');heading.tabIndex=-1;heading.focus();}
  return editor;
 }
 case 'costs':return costForm(p);
 case 'costScenario':{
  if(!p||!$('#price-scenario'))return;
  const initial=startingScenario(p.costs);
  if(id==='reset'){
   for(const [key,value] of Object.entries(initial))$('#scenario-'+key).value=value;
   if($('#scenario-route')){$('#scenario-route').value='';$('#scenario-route-note').hidden=true;}
  }
  else if(id==='10'||id==='20')$('#scenario-landed').value=Lab.money(initial.landed*(1+Number(id)/100));
  return drawPriceScenario();
 }
 case 'offer':return offerForm(p);
 case 'checkoutReview':return checkoutForm(p);
 case 'checkoutRoute':return checkoutForm(p,true);
 case 'copyCheckoutBrief':return copy(checkoutBrief(p));
 case 'copyListing':return copy(listingText(p));
 case 'listingCSV':return previewWorkspaceDraft(p);
 case 'verifyListing':return verifyWorkspaceListing(p);
 case 'adDecision':return adDecisionForm(p,id);
 case 'openAdDecision':
  modal.close();
  navigate('wallet');
  $('#ad-decision')?.focus();
  return;
 case 'angles':return form('Ba góc bán',p.angles.map((s,i)=>field('a'+i,'Góc '+(i+1),s,'text','required',true)).join('')+'<p class="wide">Đổi tên cập nhật cả báo cáo lịch sử. Dùng SKU mới cho giả thuyết khác.</p>',d=>{check(Object.values(d).every(x=>x&&x.length<=150),'Mỗi góc cần 1–150 ký tự.');change(()=>p.angles=Object.values(d))});
 case 'post':return postForm(p,id);
 case 'recoverOrganicOffer':{
  check(p&&v&&v.status==='Đã đăng'&&!v.organicOffer,'Mở lại clip đang thiếu điều kiện bán.');
  const scope={channel:v.channel,date:v.date,link:v.link};
  return form('Điều kiện bán lúc đăng · '+id,
   '<p class="wide">'+esc(p.sku+' · '+scope.channel+' · '+date(scope.date))+'. Nhập link UTM organic đã dùng và giá USD đã đối chiếu từ thời điểm đăng.</p>'+
   field('trackedUrl','Link UTM organic gốc','','url','required maxlength="2500"',true)+
   number('price','Giá đã chào (USD)','')+
   '<label class="check wide"><input type="checkbox" name="confirmed" required> Tôi đã đối chiếu link và giá với hồ sơ lúc đăng clip này.</label>',d=>{
    check(active()===p&&Object.entries(scope).every(([key,value])=>v[key]===value),'Thông tin clip đã thay đổi. Mở lại để đối chiếu.');
    const offer=Lab.recoverOrganicOffer(p,v,{trackedUrl:d.trackedUrl,price:d.price===''?NaN:Number(d.price),confirmed:d.confirmed==='on'});
    change(()=>{v.organicOffer=offer;},'Đã lưu điều kiện bán của clip');
   });
 }
 case 'filterClips':{
  const view=$('#clip-view');
  if(!view||!Object.hasOwn(clipFilters,id))return;
  clipView.filter=id;view.innerHTML=clipSchedule(p);
  view.querySelector(`[data-id="${id}"]`)?.focus({preventScroll:true});return;
 }
 case 'importCreative':return upload('creative-plan');
 case 'downloadCreative':
  if(pendingPlanBundle)return download('onelab-ke-hoach-clip.json',JSON.stringify(pendingPlanBundle,null,2),'application/json');
  return;
 case 'reviewCreative':return reviewCreativePlan(p);
 case 'reviewLinkedCreative':{
  const linked=state.products.find(item=>item.id===id);
  check(linked?.opportunity&&linked.opportunity.id===pendingPlan?.source?.id,'SKU liên kết đã thay đổi. Mở lại kế hoạch.');
  if(linked!==p)change(()=>state.active=id,'Đã mở '+linked.sku,'video');
  return reviewCreativePlan(linked);
 }
 case 'discardCreative':discardCreativePlan();return render();
 case 'postCSV':return saveCSV(p.sku+'-content',[['id','angle','date','channel','hook','demo','status','post_url','organic_url'],...p.posts.map((v,i)=>[v.id,p.angles[Math.floor(i/4)],v.date,v.channel,v.hook,v.demo,v.status,v.link,utm(p,v)])]);
 case 'postCalendar':{
  if(page!=='video'||!p)return;
  const calendar=Lab.contentCalendar(p);
  if(calendar)return download(p.sku+'-lich-noi-dung.ics',calendar,'text/calendar;charset=utf-8');
  return;
 }
 case 'utm':{
  check(utm(p,v),'Điền URL trang sản phẩm trong Cửa hàng trước.');
  const status=Lab.adDecisionStatus(p,workflow(state,p));
  const paid=status==='ready'?field('paid','Paid',utm(p,v,true),'area','readonly',true):
   '<p class="wide">'+esc(adStatusText[status])+'. Cần quyết định thử còn hiệu lực để mở link paid.</p>'+btn('openAdDecision','Mở quyết định quảng cáo','text');
  const note=v.organicOffer?'<p class="wide">Organic dùng trang bán và chiến dịch của thời điểm đăng · giá '+usd(v.organicOffer.price)+
   (v.organicOffer.recoveredOn?' · bổ sung ngày '+esc(date(v.organicOffer.recoveredOn)):'')+'.</p>':'';
  return form('UTM · '+id,note+field('organic','Organic',utm(p,v),'area','readonly',true)+btn('copyUtm','Sao chép organic','soft',id,'copy')+paid);
 }
 case 'copyUtm':return copy(utm(p,v));
 case 'metric':return metricForm(p,id);
 case 'metricScopeEdit':return metricForm(p,id,group);
 case 'metricScope':return reviewMetricScope(p,id);
 case 'order':return orderForm(p,id);
 case 'linkManualShopOrder':{
  const original=p.orders.find(order=>order.ref===id);
  check(original&&!original.sync,'Mở lại đơn ghi tay trong sổ.');
  return form('Liên kết đơn ghi tay với Shopify',
   '<p class="wide">Dùng mã ẩn danh từ bản chụp Shopify của đúng đơn. Nếu mã đã có trong sổ, OneLab gộp hai dòng sau khi kiểm tra ngày, số lượng, ghi chú và nguồn. Tiền thu và hoàn lấy từ Shopify.</p>'+
   field('shopifyRef','Mã Shopify ẩn danh','','text','required pattern="S-[a-f0-9]{16}" maxlength="18"')+
   '<label class="check wide"><input type="checkbox" name="confirmed" required> Tôi đã đối chiếu hai mã là cùng một đơn.</label>',d=>{
    check(active()===p&&p.orders.includes(original)&&d.confirmed==='on','Đối chiếu lại đơn ghi tay trước khi liên kết.');
    const orders=Lab.linkManualShopOrder(p.orders,id,d.shopifyRef);
    change(()=>{p.orders=orders;p.checks[6]=false;},'Đã liên kết đơn ghi tay với Shopify','truck');
   },'Liên kết mã Shopify');
 }
 case 'metricsCSV':{
  const date=metricViewDate(p),range=metricViewRange(p);
  const suffix=date?'-'+date:range?'-'+range.from+'-'+range.to:'';
  return saveCSV(p.sku+'-metrics'+suffix,[metricCols,...visibleMetricRows(p).map(row=>metricCols.map(k=>row[k]))]);
 }
 case 'sampleCSV':return saveCSV('onelab-template',[metricCols,[day(),'tiktok','organic','unknown',0,0,0,0,0,0,0,0,0,0,0]]);
 case 'orderCSV':{
  const cols=['ref','date','qty','due','status','paid','refunded','note','sync'];
  if(id==='filtered'){
   if(page!=='truck'||orderView.product!==p.id)return;
   const orders=filteredOrderQueue(Lab.deliveryQueue(ordersInView(p.orders)));
   if(!orders.length)return;
   const {date,range,group}=orderView;
   const from=date??range?.from??'',to=date??range?.to??'',asOf=day();
   const fields=cols.filter(key=>key!=='note');
   const rows=orders.map(({order,group:queueGroup})=>[p.sku,...fields.map(key=>order[key]),queueGroup,asOf,from,to]);
   return saveCSV(p.sku+'-orders-'+group+'-'+asOf,[['sku',...fields,'queue_group','as_of','filter_from','filter_to'],...rows]);
  }
  if(id!=='scoped')return saveCSV(p.sku+'-orders',[cols,...p.orders.map(order=>cols.map(key=>order[key]))]);
  const {date,range}=orderView;
  if(page!=='truck'||orderView.product!==p.id||(!date&&!range))return;
  const suffix=date||range.from+'-'+range.to;
  return saveCSV(p.sku+'-orders-'+suffix,[cols,...ordersInView(p.orders).map(order=>cols.map(key=>order[key]))]);
 }
 case 'importMetrics':return upload('metrics');
 case 'snapshot':return upload('snapshot');
 case 'restore':return upload('backup');
 case 'backupLocal':return backupLocalWorkspace();
 case 'backup':return download('onelab-'+day()+'.json',JSON.stringify(state,null,2),'application/json');
 case 'raw':{
  let raw;try{raw=localStorage.getItem('onelab.local.v1')}catch{}
  check(raw,'Không có bản V1 có thể đọc tại địa chỉ này. Hãy xuất JSON từ app V1.');
  return download('onelab-old.json',raw,'application/json');
 }
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]');if(!b)return;
 try{handle(b.dataset.action,b.dataset.id,b.dataset.group)}catch(err){notice(err.message)}
});
document.addEventListener('change',e=>{
 const b=e.target;
 if(['overview-period','overview-measure','overview-from','overview-to'].includes(b.id)){
  const product=active(),reading=$('#overview-reading');
  if(!product||!reading)return;
  if(b.id==='overview-period'&&Object.hasOwn(overviewPeriods,b.value)){
   if(b.value==='custom'&&!overviewCustom){
    overviewCustom=overviewRange()??{from:day(-29),to:day()};
    $('#overview-from').value=overviewCustom.from;
    $('#overview-to').value=overviewCustom.to;
   }
   overviewPeriod=b.value;
   $('#overview-custom').hidden=overviewPeriod!=='custom';
  }
  if(b.id==='overview-measure'&&Object.hasOwn(overviewMeasures,b.value))overviewMeasure=b.value;
  if(b.id==='overview-from'||b.id==='overview-to')overviewCustom={from:$('#overview-from').value,to:$('#overview-to').value};
  reading.innerHTML=overviewReading(product,$('#overview-comparison')?.open);
  const invalid=overviewPeriod==='custom'&&!overviewRange();
  for(const button of document.querySelectorAll('.overview-actions button'))button.disabled=invalid;
  return;
 }
 if(b.id==='home-planner-file'&&b.files.length)$('#home-planner-response').value='';
 if(b.id==='home-planner-curl'){
  if(b.files.length)$('#home-planner-command').value='';
  homePlanner.installMessage='';drawHomePlanner();return;
 }
 if(b.id==='scenario-route'){
  const p=active(),selection=p&&Lab.checkoutRouteReadings(p).find(({record,status})=>status==='passed'&&record.zip===b.value);
  const note=$('#scenario-route-note');
  note.hidden=!selection;
  if(selection){
   $('#scenario-shippingIn').value=selection.record.shipping;
   note.textContent='Đã dùng phí giao khách trả ở ZIP '+selection.record.zip+'. Nếu cước nhà cung cấp đổi, cập nhật ô Giá vốn đến tay.';
  }
  drawPriceScenario();return;
 }
 if(b.id==='home-planner-library-file'){void previewPlannerLibraryImport(b);return;}
 if(b.id==='home-planner-term'){
  const current=activePlannerReport(),index=Number(b.value);
  if(current&&b.value&&Number.isInteger(index)&&current.capture.report.rows[index]){
   const view=plannerTermViews.get(current);view.index=index;view.focused=true;
   drawHomePlannerTerm(current.capture.report,index);
  }
  return;
 }
 if(b.id==='home-planner-term-sort'){
  const reading=activePlannerReport();
  if(reading){plannerTermViews.get(reading).sort=b.value;drawHomePlannerTermOptions(reading);}
  return;
 }
 if(b.id==='home-planner-compare-term'){
  const {comparison,selected,compareId}=plannerLibrary,index=Number(b.value);
  if(comparison?.selected===selected&&comparison.compareId===compareId&&comparison.result.terms[index]){
   comparison.termIndex=index;drawSavedPlannerTerm(comparison);
  }
  return;
 }
 if(b.id==='home-planner-compare-months'){
  const {comparison,selected,compareId}=plannerLibrary;
  if(comparison?.selected===selected&&comparison.compareId===compareId&&['common','paired','all'].includes(b.value)){
   comparison.months=b.value;drawSavedPlannerTerm(comparison);
  }
  return;
 }
 if(b.id==='home-planner-saved-report'||b.id==='home-planner-compare-report'){
  const key=b.id==='home-planner-saved-report'?'selected':'compareId';
  plannerLibrary[key]=b.value;plannerLibrary.message='';drawPlannerLibrary();return;
 }
 if(b.id==='home-planner-report'){
  const selected=Number(b.value),report=homePlanner.reports[selected];
  if(report&&!homePlanner.running&&!homePlanner.importing&&!plannerLibrary.busy){
   homePlanner.selected=selected;
   homePlanner.seed=report.capture.report.keyword;
   homePlanner.failedKeyword='';
   $('#home-planner-seed').value=homePlanner.seed;
   homePlanner.message='';rememberHomePlanner();drawHomePlanner();
  }
  return;
 }
 try{
  if(b.id==='current')change(()=>state.active=b.value,'Đã chuyển SKU');
  if(b.hasAttribute('data-check'))change(()=>active().checks[+b.dataset.check]=b.checked);
 }catch(err){render();notice(err.message)}
});
$('#content').addEventListener('input',e=>{
 if(e.target.id==='home-planner-response'&&e.target.value)$('#home-planner-file').value='';
 if(e.target.id==='home-planner-command'){
  if(e.target.value.trim())$('#home-planner-curl').value='';
  homePlanner.installMessage='';drawHomePlanner();
 }
});
$('#content').addEventListener('submit',e=>{
 e.preventDefault();
 if(e.target.id==='home-planner-query'){homePlanner.seed=$('#home-planner-seed').value;void queryHomePlanner();return;}
 if(e.target.id==='home-planner-import'){void importHomePlanner(e.target);return;}
 if(e.target.id==='home-planner-install'){void installHomePlanner(e.target,e.submitter?.id==='home-planner-install-query');return;}
 if(e.target.id==='find'){const q=e.target.query.value.trim();try{change(()=>active().query=q,'Đã cập nhật link tìm kiếm')}catch(err){notice(err.message)}}
});
$('#content').addEventListener('input',e=>{
 if(e.target.id==='home-planner-seed'){homePlanner.seed=e.target.value;drawHomePlanner();}
 if(e.target.id==='home-planner-term-filter'){
  const reading=activePlannerReport();
  if(reading){plannerTermViews.get(reading).filter=e.target.value;drawHomePlannerTermOptions(reading);}
 }
 if(e.target.id==='home-planner-library-query'){plannerLibrary.query=e.target.value;drawPlannerLibrary();}
 if(e.target.closest('#price-scenario .price-scenario-inputs')){
  if(e.target.id==='scenario-shippingIn'&&$('#scenario-route')){$('#scenario-route').value='';$('#scenario-route-note').hidden=true;}
  drawPriceScenario();
 }
 if(e.target.id==='order-query'){orderView.query=e.target.value;orderView.page=0;drawOrderList();}
 if(e.target.id==='board-query'){boardQuery=e.target.value;boardPage=0;drawBoardOperations();}
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&homePlanner.checked)void checkHomePlanner();});
document.addEventListener('toggle',e=>{
 if(e.target.id==='home-planner-library'&&e.target.open){void managePlannerLibrary('refresh');return;}
 if(e.target.id==='home-planner-terms'){
  const reading=shownPlannerReports.get(e.target.closest('#home-planner-result'));
  if(reading){const view=plannerTermViews.get(reading);view.open=e.target.open;if(view.open)view.focused=true;}
  return;
 }
 if(e.target.id!=='home-planner-batch'||!e.target.open)return;
 const field=e.target.querySelector('#home-planner-import-seed');
 if(!field.value)field.value=homePlanner.seed;
},true);
$('#file').onchange=async e=>{
 const file=e.target.files[0],t=e.target.dataset.target,p=active();if(!file)return;
 try{
  const maxBytes=t==='creative-plan'?Lab.creativeBundleLimit:5*1024*1024;
  check(file.size>0&&file.size<=maxBytes,t==='creative-plan'?'Tệp kế hoạch clip trống hoặc vượt giới hạn.':'Cần tệp 1 byte đến 5 MB.');
  const text=await file.text();
  if(t==='creative-plan'){
   check(text.replace(/^\uFEFF/,'').trimStart().startsWith('{')||file.size<=Lab.creativePlanLimit,'Tệp CSV kế hoạch vượt 512 KB.');
   check(p===active(),'SKU đã thay đổi, hãy chọn lại tệp.');
   stageCreativePlan(text);render();return reviewCreativePlan(p);
  }
  if(t==='backup'){
   if(e.target.files[0]!==file||e.target.dataset.target!==t||modal.open)return;
   return reviewWorkspaceBackup(loadWorkspace(JSON.parse(text.replace(/^\uFEFF/,''))));
  }
  check(p&&p===active(),'SKU đã thay đổi, hãy chọn lại tệp.');
  if(t==='metrics')return reviewMetrics(p,Lab.inspectMetricCSV(text,p));
  const snap=JSON.parse(text);
  check(Boolean(snap.demo)===state.demo,'Không trộn tệp mẫu với dữ liệu thật. Chọn đúng không gian.');
  reviewShopOrders(p,snap);
 }catch(err){notice(err instanceof SyntaxError?'JSON không hợp lệ.':err.message)}
};
$('#scrim').onclick=()=>closeMenu(true);
$('.skip').addEventListener('click',event=>{event.preventDefault();$('#content').focus();});
document.addEventListener('keydown',event=>{
 if(!document.body.classList.contains('menu'))return;
 if(event.key==='Escape'){event.preventDefault();closeMenu(true);return;}
 if(event.key!=='Tab')return;
 const buttons=[...$('#sidebar').querySelectorAll('button:not(:disabled)')];
 const first=buttons[0],last=buttons.at(-1);
 if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
 if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
});
init();
})();


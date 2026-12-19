(() => {
'use strict';
const Core=globalThis.OpportunityCore,$=id=>document.getElementById(id),form=$('op-form');
const marketingLink=$('op-marketing'), workspaceLink=$('op-workspace'), handoffNote=$('op-handoff-note');
const fields=new Map([...form.querySelectorAll('[data-field]')].map(el=>[el.dataset.field,el]));
const costFields=new Map([...form.querySelectorAll('[data-cost]')].map(el=>[el.dataset.cost,el]));
const quoteFields=new Set(['quoteLabel','quoteUrl','quoteDate','supplierSku','variantSpec','days']);
const directCostFields=new Set(['unitPrice','orderShip','importCost','zip','proof']);
const testedFields=['observed','observedNote','resultDate'],confirmMeasure=$('op-bind-measurement');
const labels={research:'Cần nghiên cứu',sample:'Chưa đủ điều kiện thử bán',organic:'Có thể thử organic nhỏ',stop:'Dừng hoặc sửa giả thuyết'};
const items={
 problem:'Ghi khách nào và việc họ đang vướng.',pain:'Đọc một nguồn gốc và ghi rõ vướng mắc trực tiếp; giữ các tín hiệu chưa đọc ở mục thô.',
 alternative:'Đối chiếu một giải pháp đang có: nguồn, ngày và điểm chưa đáp ứng.',hypothesis:'Viết lý do để khách đổi sang sản phẩm của mình.',
 plan:'Chốt trước cách thử mẫu, ngưỡng và ngày chốt.',quote:'Chưa đủ báo giá giao một đơn. Không dùng giá mẫu hoặc giá sỉ để tính lãi.',
 offerIdentity:'Xác nhận nhà cung cấp, mã và cấu hình biến thể.',offerZip:'Nhập ZIP 5 số dùng để kiểm giá giao.',
 offerBreakdown:'Xác nhận giá hàng, cước giao và phí nhập/phụ phí của đúng một đơn.',offerSource:'Ghi căn cứ báo giá giao một đơn, không chỉ link giá sỉ.',
 offerDate:'Ghi ngày xác nhận và thời gian giao dự kiến.',offerConfirm:'Xác nhận đây là giá giao một đơn cho đúng ZIP và biến thể.',
 staleQuote:'Lấy lại báo giá, bản hiện tại quá 30 ngày.',economics:'Điền giá và đủ chi phí biến đổi cho một đơn.',
 deliveryTarget:'Đặt giới hạn số ngày giao.',sample:'Thử mẫu, nhập kết quả, ngày và quan sát thật.',sampleScope:'Kết quả cũ không xác nhận đúng SKU, cấu hình hoặc tiêu chí đang xét. Kiểm và ghi lại kết quả tương ứng.',
 counter:'Có bằng chứng ngược: xử lý hoặc dừng trước khi thử organic.',paused:'Anh đã tạm dừng hồ sơ.',
 failedSample:'Kết quả mẫu không đạt ngưỡng đã chốt.',loss:'Lãi đóng góp bằng 0 hoặc âm theo báo giá hiện tại.',
 late:'Giao dự kiến chậm hơn giới hạn.',margin:'Biên lãi dự kiến thấp hơn mục tiêu.'
};
const notices={
 measurement_confirmation_required:'Xác nhận đã thử đúng cấu hình trước khi lưu số đo mới.',
 measurement_scope_required:'Cần tên nguồn, mã biến thể, cấu hình, giả thuyết, tiêu chí, số đo và ngày thử hợp lệ.',
 invalid_case:'Thiếu tên hoặc hồ sơ không đúng định dạng.',invalid_text:'Ghi chú quá dài hoặc có dữ liệu nhạy cảm. Bỏ email, số điện thoại và thông tin đăng nhập.',
 invalid_link:'Dùng link HTTPS công khai, bỏ tham số theo dõi, phần sau dấu # và thông tin đăng nhập.',
 invalid_date:'Kiểm tra ngày: không ở tương lai và kết quả mẫu không trước ngày chốt cách thử.',
 invalid_number:'Số nằm ngoài phạm vi; dùng số không âm với tối đa 2 số thập phân. Số ngày phải là số nguyên dương.',
 invalid_offer_cost:'Kiểm tra ZIP và chi phí; dùng số không âm, tối đa hai số lẻ.',invalid_bulk_tier:'Mỗi bậc sỉ cần số lượng từ 2, giá dương và không trùng ngưỡng.',
 invalid_observation:'Mỗi bằng chứng cần loại, ngày và link hợp lệ.',duplicate_reference:'Hai dòng dẫn cùng một nguồn. Giữ một dòng và bổ sung ghi chú.',
 invalid_planner_evidence:'Ghi nhận Keyword Planner thiếu trường hoặc sai phạm vi. Mở kết quả tra cứu để chọn lại.',
 invalid_discovery_evidence:'Dữ kiện Discovery thiếu trường hoặc sai phạm vi. Mở lại ứng viên để chuyển dữ liệu.',
 observation_note_required:'Nguồn đã đọc cần có ghi chú anh đã xác nhận gì.',pause_reason_required:'Ghi lý do trước khi tạm dừng.',
 sign_in_required:'Cần mở bản riêng đã đăng nhập để lưu.',storage_unavailable:'Chưa kết nối kho dữ liệu. Bản đang nhập vẫn còn ở màn hình này.',
 workspace_instance_changed:'OneLab trên máy đã mở phiên mới. Chọn Giữ bản nháp trong tab trước khi tải lại trang.',
 case_limit:'Đã đủ 30 hồ sơ đang theo dõi. Lưu trữ một hồ sơ để có chỗ tiếp tục.',not_found:'Không tìm thấy hồ sơ trong tài khoản này.',
 case_archived:'Hồ sơ đã được lưu trữ. Mở lại bản đã lưu rồi khôi phục để tiếp tục.',
 invalid_retail_comparison:'Kiểm tra tên, cấu hình, số món trong gói, giá USD và ngày xem của mặt hàng đối chiếu.',
 invalid_retail_link:'Dùng URL HTTPS của đúng sản phẩm tại Walmart, Target, Home Depot hoặc TikTok Shop US, bỏ tham số theo dõi.',
 duplicate_retail_comparison:'Mặt hàng này đã được ghi trong cùng ngày. Sửa dòng hiện có hoặc ghi theo ngày khác.',
 invalid_supplier_quote:'Kiểm tra tên nguồn, mã biến thể, cấu hình, ZIP, ngày và số tiền của báo giá đối chiếu.',
 duplicate_supplier_quote:'Nguồn này đã có báo giá cho cùng mã biến thể, ZIP và ngày. Sửa dòng hiện có.',
 invalid_sample_decision:'Ghi lý do quyết định. Bỏ email, số điện thoại và thông tin đăng nhập.',
 sample_target_ineligible:'Hồ sơ chưa đủ kế hoạch kiểm mẫu hoặc đang dừng. Mở hồ sơ để kiểm tra.',
 sample_target_changed:'Hồ sơ đã đổi bản hoặc đã lưu trữ. Đọc lại danh sách trước khi chọn.',
 sample_decision_conflict:'Quyết định đã thay đổi ở tab khác. Đọc lại trước khi lưu lý do đang nhập.',
 revision_conflict:'Hồ sơ đã đổi ở tab khác. Bản đang nhập vẫn còn; có thể xuất tóm tắt trước khi mở lại bản đã lưu.',
 invalid_case_search:'Nhập tối đa 100 ký tự. Bỏ email, số điện thoại và dữ liệu đăng nhập.',
 request_too_large:'Hồ sơ quá dài.'
};
const money=new Intl.NumberFormat('vi-VN',{style:'currency',currency:'USD',maximumFractionDigits:2});
const dec=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1});
const kindLabels={signal:'Tín hiệu thô',pain:'Vướng mắc đã đọc nguồn',context:'Thông tin bổ sung',counter:'Bằng chứng ngược chưa xử lý',counterResolved:'Bằng chứng ngược đã xử lý (ghi lý do)'};
const today=()=>new Date().toISOString().slice(0,10);
let current=null, cases=[], dirty=false,busy=false, version=0,plannerEvidence=null,discoveryEvidence=null;
let discoverySavedLookup=null,discoveryDraftSource=null;
let plannerIntake=null,plannerSavedLookup=null;
let archivedView=false,archiveNext=null,listVersion=0,listLoaded=false,listBusy=false;
let librarySearch='';
const comparePanel=$('op-compare'),compareSlots=['op-compare-first','op-compare-second','op-compare-third'].map($);
let compareVersion=0,compareLoading=false,compareRows=null,comparePicks=[],compareFromLibrary=false;
const status=(message,canReload=false)=>{$('op-status').textContent=message;$('op-reload').hidden=!canReload;};
const draftKey='onelab.opportunity-draft.tab.v1',localDrafts=!!globalThis.OneLabLocalWorkspace;
let keptDraft=readKeptDraft(),keptEditor=null,keptVersion=null;

function readKeptDraft(){
 if(!localDrafts)return null;
 try{
  const raw=sessionStorage.getItem(draftKey);
  if(!raw||raw.length>100000)return null;
  const record=JSON.parse(raw);
  if(!Core.validId(record.id)||!(record.base===null||typeof record.base==='string'))return null;
  return {...record,data:Core.draftProfile(record.data,today())};
 }catch{return null;}
}
function draftBase(record){
 if(!record.revision)return null;
 // Reads add legacy defaults in a different property order than the save response.
 return JSON.stringify([record.revision,record.updatedAt,record.data,record.sampleBasis??null],(_,value)=>
  value&&typeof value==='object'&&!Array.isArray(value)
   ?Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])):value);
}
function renderKeptDraft(){
 const visible=!!keptDraft&&!keptEditor;
 $('op-kept-draft').hidden=!visible;
 $('op-kept-name').textContent=visible?(keptDraft.data.title||'Hồ sơ chưa đặt tên'):'';
 for(const id of ['op-kept-open','op-kept-copy','op-kept-discard'])$(id).disabled=busy;
}
function draftNotice(message='',offerCopy=false){
 $('op-kept-status').textContent=message;
 $('op-kept-open').hidden=offerCopy;
 $('op-kept-copy').hidden=!offerCopy;
}
function keepDraft(){
 if(!localDrafts||!dirty||busy||!current||current.archivedAt)return;
 if(keptDraft&&keptDraft.id!==current.id&&!keptEditor&&!window.confirm('Thay bản nháp đã giữ trong tab bằng hồ sơ đang nhập?'))return;
 let data;
 try{data=Core.draftProfile(values(true),today());}
 catch(e){status(notices[e.message]??'Kiểm tra lại dữ kiện trước khi giữ bản nháp.');return;}
 const draft={id:current.id,base:draftBase(current),data};
 try{
  const raw=JSON.stringify(draft);
  if(raw.length>100000)throw Error('draft_too_large');
  sessionStorage.setItem(draftKey,raw);
 }catch{status('Chưa giữ được bản nháp trong tab. Dùng Xuất tóm tắt quyết định để lưu phần dữ kiện chính.');return;}
 keptDraft=draft;keptEditor=current.id;keptVersion=version;
 draftNotice();renderKeptDraft();
 status('Đã giữ bản nháp. Sau khi tải lại trang, chọn Khôi phục bản nháp trong tab này.');
}
function clearKeptDraft(){
 try{sessionStorage.removeItem(draftKey);}
 catch{return false;}
 keptDraft=null;keptEditor=null;keptVersion=null;
 draftNotice();renderKeptDraft();
 return true;
}
async function restoreKeptDraft(asCopy=false){
 if(!keptDraft||!allowed())return;
 const draft=keptDraft;
 lock(true);
 try{
  let record={id:asCopy?crypto.randomUUID():draft.id,revision:0,data:Core.defaults()};
  if(!asCopy){
   const saved=await req('/'+draft.id).catch(e=>{
    if(e.message==='not_found')return null;
    throw e;
   });
   const baseMatches=draft.base===null?saved===null:!!saved&&!saved.archivedAt&&draftBase(saved)===draft.base;
   if(!baseMatches){
    draftNotice('Bản gốc đã đổi hoặc không còn trong danh sách theo dõi. Mở bản nháp thành hồ sơ mới để giữ phần đang sửa.',true);
    return;
   }
   if(saved)record=saved;
  }
  fill({...record,data:draft.data});
  current=record;
  changed();
  keptEditor=record.id;keptVersion=version;
  draftNotice();renderKeptDraft();
  status(asCopy?'Đã mở bản nháp thành hồ sơ mới. Kiểm tra dữ kiện rồi lưu hồ sơ.':'Đã khôi phục bản nháp. Kiểm tra dữ kiện rồi lưu hồ sơ.');
 }catch(e){draftNotice(notices[e.message]??'Chưa đọc được hồ sơ đã lưu. Bản nháp vẫn còn trong tab.');}
 finally{
  lock(false);
  if(keptEditor)fields.get('title').focus();
  else if(!$('op-kept-copy').hidden)$('op-kept-copy').focus();
 }
}
function el(tag,text='',cls=''){
 const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node;
}
function renderList(){
 $('op-view-active').setAttribute('aria-pressed',String(!archivedView));
 $('op-view-archived').setAttribute('aria-pressed',String(archivedView));
 $('op-list-more').hidden=!archivedView||!archiveNext;
 $('op-list-more').disabled=busy||listBusy;
 $('op-list-more').textContent=librarySearch?'Tìm tiếp':'Xem thêm';
 $('op-library-clear').hidden=!librarySearch;
 $('op-list').replaceChildren(...cases.map(c=>{
  const w=el('div');w.setAttribute('role','listitem');
  const summary=archivedView?'Lưu '+c.archivedAt.slice(0,10):(labels[c.state]??'Chưa rõ');
  const b=el('button',c.title+' · '+summary,'soft op-list-button');
  b.type='button';b.setAttribute('aria-current',String(c.id===current?.id));b.addEventListener('click',()=>open(c.id));w.append(b);
  if(!archivedView){
   w.className='op-library-row';
   const pick=el('button','So sánh','text op-library-compare-pick');
   pick.type='button';pick.dataset.compareCase=c.id;pick.setAttribute('aria-label','So sánh hồ sơ '+c.title);
   pick.addEventListener('click',()=>toggleLibraryPick(c));w.append(pick);
  }
  if(librarySearch){
   const keywords=[...new Set([c.keyword,c.plannerKeyword].filter(Boolean))];
   if(keywords.length)w.append(el('p',keywords.join(' · '),'op-muted op-list-keywords'));
  }
  return w;
 }));
 if(listLoaded&&!cases.length){
  const empty=librarySearch?(archiveNext?'Chưa thấy kết quả ở phần kho này. Bấm Tìm tiếp để đọc phần cũ hơn.':'Không tìm thấy hồ sơ khớp.'):
   archivedView?'Chưa có hồ sơ lưu trữ.':'Chưa có hồ sơ đang theo dõi.';
  $('op-list').append(el('p',empty,'op-muted'));
 }
 updateCompareControls();renderPlannerMatches();
}
function plannerMatches(data,idea){
 return [data.keyword,data.plannerKeyword,data.plannerEvidence?.keyword].some(keyword=>
  typeof keyword==='string'&&Core.sameKeyword(keyword,idea.keyword));
}
function intakeButton(label,action){
 const button=el('button',label,'soft');
 button.type='button';button.addEventListener('click',action);
 return button;
}
function renderPlannerMatches(){
 const panel=$('op-planner-intake'),matches=$('op-planner-matches'),review=$('op-planner-intake-review');
 const intake=plannerIntake;
 const related=intake?.matches??[];
 panel.hidden=!related.length;
 matches.replaceChildren();
 review.replaceChildren();
 if(panel.hidden)return;
 matches.append(...related.map(c=>intakeButton(c.title+' · Bản '+c.revision,()=>void reviewPlannerMatch(c.id))));
 if(!intake.selected)return;
 const {data,revision}=intake.selected,previous=data.plannerEvidence;
 const result=Core.comparePlannerEvidence(previous,intake.idea);
 const box=(title,value)=>{
  const section=el('section','','op-ob');
  section.append(el('h4',title));
  if(!value)section.append(el('p','Chưa có ghi nhận Planner.'));
  else section.append(el('strong',value.keyword),el('p',value.monthlyVolume===null?'Chưa có volume':dec.format(value.monthlyVolume)+' lượt tìm ước tính / tháng'),
   el('p','Đọc ngày '+value.readOn+' · '+(value.period?'Kỳ '+value.period.join(' đến '):'Chưa có kỳ đo'),'op-muted'),
   ...(value.captureOrigin?[el('p',Core.plannerOriginNote(value),'op-muted')]:[]));
  return section;
 };
 const comparison=el('div','','op-grid');
 comparison.append(box('Bản '+revision+' đã lưu',previous),box('Lượt tra mới',intake.idea));
 const notes={same:'Số liệu và phạm vi trùng bản đã lưu.',older:'Lượt chuyển sang được đọc trước bản đã lưu.',
  different:'Bản đã lưu đang giữ ghi nhận của một cụm khác.'};
 const actions=el('div','','op-toolbar');
 actions.append(intakeButton('Mở bản đã lưu',()=>openPlannerMatch(false)));
 if(result==='new'||result==='update')actions.append(intakeButton('Dùng lượt tra mới',()=>openPlannerMatch(true)));
 review.append(el('h4',data.title),comparison);
 if(notes[result])review.append(el('p',notes[result],'op-muted'));
 review.append(actions);
}
async function reviewPlannerMatch(id){
 const intake=plannerIntake,target=$('op-planner-intake-status');
 if(!intake||busy)return;
 intake.selected=null;renderPlannerMatches();
 target.textContent='Đang đọc bản đã lưu…';
 lock(true);
 try{
  const record=await req('/'+id);
  if(record.archivedAt||!plannerMatches(record.data,intake.idea)){
   target.textContent='Hồ sơ đã đổi từ khóa hoặc được lưu trữ. Hãy chọn hồ sơ khác.';
   return;
  }
  intake.selected=record;
  target.textContent='';
  renderPlannerMatches();
 }catch(e){target.textContent=notices[e.message]??'Chưa đọc được hồ sơ đã chọn.';}
 finally{
  lock(false);
  if(intake.selected)$('op-planner-intake-review').focus();
 }
}
function openPlannerMatch(update){
 const intake=plannerIntake;
 if(!intake?.selected||busy)return;
 const result=Core.comparePlannerEvidence(intake.selected.data.plannerEvidence,intake.idea);
 if(update&&!['new','update'].includes(result))return;
 if(version!==intake.version&&dirty&&!allowed())return;
 fill(intake.selected);
 if(update){
  plannerEvidence=intake.idea;
  renderPlannerEvidence();changed();
  status('Đã điền lượt tra mới vào hồ sơ. Xem lại rồi bấm Lưu hồ sơ.');
 }else status('Đã mở bản đã lưu.');
 (plannerEvidence?$('op-planner-heading'):fields.get('title')).focus();
}
function plannerMonthlyRows(e){
 return (e?.monthly??[]).map(point=>{
  const row=el('div');row.append(el('dt',point.month),el('dd',point.volume===null?'Chưa có số':dec.format(point.volume)));
  return row;
 });
}
function plannerReadingDetails(e){
 const volume=e.monthlyVolume===null?'Chưa có volume':dec.format(e.monthlyVolume)+' lượt tìm ước tính / tháng';
 const relation=Core.sameKeyword(e.query,e.keyword)?'Trùng cụm đã tra':'Gợi ý liên quan đến “'+e.query+'”';
 return [el('strong',e.keyword),el('p',relation+' · '+volume+
  (e.competitionCode===null?'':' · mã cạnh tranh '+e.competitionCode)),
  el('p','Hoa Kỳ · tiếng Anh · Google Search · Đọc ngày '+e.readOn+' · '+(e.period?'Kỳ '+e.period.join(' đến '):'Chưa có kỳ đo')),
  ...(e.captureOrigin?[el('p',Core.plannerOriginNote(e),'op-muted')]:[])];
}
function renderPlannerEvidence(){
 const e=plannerEvidence,panel=$('op-planner-evidence'),details=$('op-planner-details');
 panel.hidden=!e;
 $('op-planner-monthly').hidden=!e?.monthly?.length;
 $('op-planner-monthly-values').replaceChildren(...plannerMonthlyRows(e));
 details.replaceChildren(...(e?plannerReadingDetails(e):[]));
 if(e&&!Core.sameKeyword(fields.get('keyword').value,e.keyword))details.append(
  el('p','Ghi nhận thuộc cụm đã chọn trong Keyword Planner. Từ khóa hiện tại của hồ sơ đã khác.','op-muted'));
 renderSavedPlannerReports();
}
function canFindSavedPlannerReports(){
 return !!(current?.revision&&plannerEvidence&&current.data.plannerEvidence&&
  Core.comparePlannerEvidence(current.data.plannerEvidence,plannerEvidence)==='same');
}
function renderSavedPlannerReports(){
 const panel=$('op-planner-saved'),list=$('op-planner-saved-list'),status=$('op-planner-saved-status');
 panel.hidden=!canFindSavedPlannerReports();
 const result=panel.hidden?null:plannerSavedLookup;
 $('op-planner-saved-find').disabled=!!result?.loading;
 status.textContent=result?.message??'';
 status.hidden=!status.textContent;
 list.replaceChildren(...(result?.reports??[]).map(({id,index,readOn,receivedAt,captureOrigin})=>{
  const item=el('li'),when=captureOrigin?readOn+' · Batch Response · nhập '+receivedAt.slice(0,10)+' '+receivedAt.slice(11,19)+' UTC':
   readOn+' '+receivedAt.slice(11,19)+' UTC';
  const link=el('a','Mở báo cáo · '+when);link.href='./keyword-lab.html#'+new URLSearchParams({savedPlanner:id,row:index});
  link.target='_blank';link.rel='noopener noreferrer';item.append(link);
  return item;
 }));
 list.hidden=!list.children.length;
}
async function findSavedPlannerReports(){
 if(!canFindSavedPlannerReports()||plannerSavedLookup?.loading)return;
 const record=current,evidence=plannerEvidence;
 const task={loading:true,message:'Đang tìm báo cáo đã lưu…'};plannerSavedLookup=task;
 renderSavedPlannerReports();
 try{
  const {revision,reports}=await req('/'+record.id+'/planner-reports');
  if(current!==record||plannerEvidence!==evidence||plannerSavedLookup!==task)return;
  if(revision!==record.revision){task.message='Hồ sơ đã có bản mới. Mở lại hồ sơ để tìm theo ghi nhận hiện tại.';return;}
  task.reports=reports;task.message=reports.length?reports.length+' báo cáo khớp. Chọn một lượt để mở trong Keyword Lab.':
   'Chưa tìm thấy báo cáo khớp trong thư viện.';
 }catch{task.message='Chưa đọc được thư viện Keyword Planner. Thử lại sau.';}
 finally{task.loading=false;if(plannerSavedLookup===task)renderSavedPlannerReports();}
}
function plannerHistoryTable(rows,labels=['Lượt A','Lượt B','B trừ A']){
 const table=el('table');
 table.append(el('caption','Lượt tìm ước tính theo tháng'));
 const head=el('thead'),heading=el('tr');
 for(const name of ['Tháng',...labels]){
  const cell=el('th',name);cell.scope='col';heading.append(cell);
 }
 head.append(heading);
 const body=el('tbody');
 const amount=value=>value===null?'—':dec.format(value);
 for(const {month,left,right} of rows){
  const tr=el('tr'),label=el('th',month);label.scope='row';
  const delta=left===null||right===null?null:right-left;
  tr.append(label,el('td',amount(left)),el('td',amount(right)),el('td',(delta>0?'+':'')+amount(delta)));
  body.append(tr);
 }
 table.append(head,body);
 return table;
}
function renderPlannerHistoryComparison(choices){
 const panel=$('op-planner-history-compare'),left=$('op-planner-history-left'),right=$('op-planner-history-right');
 const scope=$('op-planner-history-scope'),status=$('op-planner-history-status'),output=$('op-planner-history-table');
 panel.hidden=choices.length<2;
 if(panel.hidden)return;
 for(const menu of [left,right])menu.replaceChildren(...choices.map(({evidence,revision},i)=>
  new Option('Bản '+revision+' · '+evidence.readOn+' · '+evidence.keyword,String(i))));
 left.value='1';right.value='0';
 const render=()=>{
  const a=choices[Number(left.value)].evidence,b=choices[Number(right.value)].evidence;
  for(const [menu,other] of [[left,right],[right,left]])for(const option of menu.options)option.disabled=option.value===other.value;
  const {status:kind,rows,paired}=Core.comparePlannerReadings(a,b);
  const period=e=>e.period?e.period.join(' đến '):'chưa có kỳ đo';
  scope.textContent='Kỳ A · '+period(a)+' | Kỳ B · '+period(b);
  const messages={scope:'Hai lượt đọc khác phạm vi.',different:'Hai lượt đọc thuộc hai từ khóa khác nhau.',
   missing:'Cần có chuỗi số liệu theo tháng ở cả hai lượt đọc.',disjoint:'Hai lượt đọc không có tháng trùng nhau.'};
  status.textContent=rows.length?paired+'/'+rows.length+' tháng có số ở cả hai lượt. Dấu — là thiếu số.':
   messages[kind];
  output.replaceChildren(...(rows.length?[plannerHistoryTable(rows)]:[]));
 };
 left.onchange=right.onchange=render;
 render();
}
function renderPlannerHistory({data,revision,plannerHistory:history=[]}){
 const panel=$('op-planner-history');
 panel.hidden=!history.length;panel.open=false;
 $('op-planner-history-title').textContent='Lịch sử Keyword Planner · '+history.length;
 const choices=data.plannerEvidence&&revision?[{evidence:data.plannerEvidence,revision},...history]:history;
 renderPlannerHistoryComparison(choices);
 $('op-planner-history-readings').replaceChildren(...history.map(({revision,replacedAt,evidence})=>{
  const reading=el('details','','op-planner-history-reading');
  reading.append(el('summary','Bản '+revision+' · '+evidence.keyword+' · '+evidence.readOn),...plannerReadingDetails(evidence),
   el('p','Chuyển vào lịch sử khi lưu ngày '+replacedAt.slice(0,10),'op-muted'));
  if(evidence.monthly?.length){
   const monthly=el('dl','','op-planner-history-months');
   monthly.append(...plannerMonthlyRows(evidence));
   reading.append(el('h4','Lượt tìm theo tháng'),monthly);
  }
  return reading;
 }));
}
function discoveryVolume(row){
 return row.volumeRange?dec.format(row.volumeRange.lower)+'–'+dec.format(row.volumeRange.upper)+' lượt tìm/tháng (khoảng)':
  row.volume===null?'Chưa có volume dùng để đối chiếu':'Mức volume '+dec.format(row.volume)+'/tháng';
}
function discoveryRowItems(e){
 return e.rows.map(r=>{
  const entry=el('li'),period=r.period?'Kỳ '+r.period.join(' đến '):'Chưa rõ kỳ đo';
  const volume=discoveryVolume(r);
  entry.append(el('strong',r.keyword),el('p',Core.discoverySources[r.provider].label+' · Đọc ngày '+r.readOn+' · '+period+' · '+volume+
   (r.captureOrigin?' · '+Core.plannerOriginNote(r):'')));
  if(r.monthly?.length){
   const details=el('details'),monthly=el('dl','','op-planner-history-months');
   monthly.append(...plannerMonthlyRows(r));
   details.append(el('summary','Lượt tìm theo tháng'),monthly);
   entry.append(details);
  }
  return entry;
 });
}
function renderDiscoveryEvidence(){
 const e=discoveryEvidence,rows=$('op-discovery-rows'),note=$('op-discovery-keyword-note');
 $('op-discovery-evidence').hidden=!e;
 $('op-discovery-draft-source').hidden=!discoveryDraftSource;
 if(discoveryDraftSource)describeDiscoverySource($('op-discovery-draft-source-link'),discoveryDraftSource,e?.asOf);
 renderSavedDiscoveryWorkspaces();
 if(!e){rows.replaceChildren();return;}
 $('op-discovery-context').textContent=e.candidate+' · Ngách “'+e.topic+'” · US · Sàng lọc ngày '+e.asOf;
 rows.replaceChildren(...discoveryRowItems(e));
 note.hidden=Core.sameKeyword(fields.get('keyword').value,e.focus);
 note.textContent='Cụm chuyển từ Discovery là “'+e.focus+'”. Số liệu vẫn gắn với từng dòng từ khóa gốc.';
 $('op-discovery-return').href='./discovery.html#seed='+encodeURIComponent(e.topic);
}
function describeDiscoverySource(link,source,asOf){
 const {id,candidateId}=source;
 link.href='./discovery.html#'+new URLSearchParams({workspace:id,candidate:candidateId,...(asOf?{asOf}:{})});
 link.textContent=asOf?'Mở phiên Discovery gốc tại ngày '+asOf:'Mở ứng viên trong phiên Discovery gốc';
 link.target='_blank';link.rel='noopener noreferrer';
 return link;
}
function canFindSavedDiscoveryWorkspaces(){
 return !!(current?.revision&&discoveryEvidence&&current.data.discoveryEvidence===discoveryEvidence);
}
function savedDiscoveryWorkspaceItems(workspaces,asOf){
 return workspaces.map(({id,candidateId,savedAt,mode,evidenceCount})=>{
  const item=el('li');
  const when=savedAt.slice(0,10)+' '+savedAt.slice(11,19)+' UTC';
  const link=el('a','Mở phiên lưu lúc '+when+(mode==='sample'?' · Hồ sơ mẫu':''));
  link.href='./discovery.html#'+new URLSearchParams({workspace:id,candidate:candidateId,...(asOf?{asOf}:{})});
  link.target='_blank';link.rel='noopener noreferrer';
  item.append(link,el('span',' · '+evidenceCount+' ghi nhận kiểm chứng','op-muted'));
  return item;
 });
}
function renderSavedDiscoveryWorkspaces(){
 const panel=$('op-discovery-saved'),list=$('op-discovery-saved-list'),status=$('op-discovery-saved-status');
 panel.hidden=!canFindSavedDiscoveryWorkspaces();
 const result=panel.hidden?null:discoverySavedLookup;
 $('op-discovery-saved-find').disabled=!!result?.loading;
 status.textContent=result?.message??'';
 status.hidden=!status.textContent;
 list.replaceChildren(...savedDiscoveryWorkspaceItems(result?.workspaces??[]));
 list.hidden=!list.children.length;
}
async function findSavedDiscoveryWorkspaces(){
 if(!canFindSavedDiscoveryWorkspaces()||discoverySavedLookup?.loading)return;
 const record=current,task={loading:true,message:'Đang tìm phiên đã lưu…'};
 discoverySavedLookup=task;renderSavedDiscoveryWorkspaces();
 try{
  const {revision,workspaces}=await req('/'+record.id+'/discovery-workspaces');
  if(current!==record||discoverySavedLookup!==task)return;
  if(revision!==record.revision){task.message='Hồ sơ đã có bản mới. Mở lại để tìm theo dữ kiện hiện tại.';return;}
  task.workspaces=workspaces;
  task.message=workspaces.length?workspaces.length+' phiên khớp dữ kiện từ khóa đã lưu.':'Chưa tìm thấy phiên khớp dữ kiện từ khóa.';
 }catch{task.message='Chưa đọc được thư viện Discovery. Anh có thể thử lại.';}
 finally{task.loading=false;if(discoverySavedLookup===task)renderSavedDiscoveryWorkspaces();}
}
function discoveryReading(title,evidence){
 const section=el('section','','op-ob');
 section.append(el('h4',title));
 if(!evidence){section.append(el('p','Chưa có dữ kiện Discovery.'));return section;}
 const list=el('ul');
 list.append(...discoveryRowItems(evidence));
 section.append(el('p',evidence.candidate+' · Ngách “'+evidence.topic+'” · Sàng lọc ngày '+evidence.asOf,'op-muted'),list);
 return section;
}
function discoveryDifferences(previous,incoming,diff=Core.discoveryEvidenceChanges(previous,incoming)){
 const section=el('section','','op-discovery-diff');
 if(!diff){section.append(el('p','Hai bản khác ứng viên hoặc ngách. Xem dữ kiện của từng bản để đối chiếu.','op-muted'));return section;}
 const {counts,changes,focusChanged}=diff;
 section.append(el('p',counts.added+' dòng mới · '+counts.removed+' dòng đã bỏ · '+counts.changed+' dòng thay đổi · '+counts.unchanged+' dòng giữ nguyên'));
 if(focusChanged)section.append(el('p','Cụm trọng tâm đổi từ “'+previous.focus+'” sang “'+incoming.focus+'”.','op-muted'));
 const line=row=>row?row.readOn+' · '+(row.period?'Kỳ '+row.period.join(' đến '):'Chưa rõ kỳ đo')+' · '+discoveryVolume(row):'—';
 const labels={added:'Dòng mới',removed:'Dòng đã bỏ',changed:'Dòng thay đổi'},list=el('ul','','op-discovery-diff-rows');
 for(const {type,before,after,volumeDelta} of changes){
  const row=after??before,item=el('li');
  item.append(el('strong',row.keyword),el('p',Core.discoverySources[row.provider].label+' · '+labels[type],'op-muted'),
   el('p','Bản trước · '+line(before)),el('p','Bản sau · '+line(after)));
  if(volumeDelta!==null)item.append(el('p','Chênh cùng kỳ · '+(volumeDelta>0?'+':'')+dec.format(volumeDelta)+'/tháng','op-muted'));
  list.append(item);
 }
 if(list.children.length)section.append(list);
 return section;
}
function renderDiscoveryHistory(record){
 const entries=record.discoveryHistory??[],panel=$('op-discovery-history');
 panel.hidden=!entries.length;panel.open=false;
 $('op-discovery-history-rows').replaceChildren(...entries.map(item=>{
  const section=discoveryReading('Bản '+item.revision+' · Thay ngày '+item.replacedAt.slice(0,10),item.evidence);
  section.id='op-discovery-revision-'+item.revision;
  if(item.discoverySource){
   const source=el('p');
   source.append(describeDiscoverySource(el('a'),item.discoverySource,item.evidence.asOf));
   section.append(source);
  }
  const button=el('button','Tìm phiên Discovery cho bản '+item.revision,'soft'),status=el('p','','op-muted'),list=el('ul');
  button.type='button';status.setAttribute('role','status');status.hidden=true;list.hidden=true;
  button.addEventListener('click',async()=>{
   if(current!==record||button.disabled)return;
   button.disabled=true;status.hidden=false;status.textContent='Đang tìm phiên đã lưu…';
   list.replaceChildren();list.hidden=true;
   try{
    const data=await req('/'+record.id+'/discovery-workspaces?revision='+item.revision);
    if(current!==record)return;
    if(data.revision!==record.revision||data.evidenceRevision!==item.revision){
     status.textContent='Hồ sơ đã có bản mới. Tải lại để xem lịch sử hiện tại.';return;
    }
    list.replaceChildren(...savedDiscoveryWorkspaceItems(data.workspaces,item.evidence.asOf));
    list.hidden=!data.workspaces.length;
    status.textContent=data.workspaces.length?data.workspaces.length+' phiên khớp dữ kiện của bản '+item.revision+'.':'Chưa tìm thấy phiên khớp dữ kiện của bản '+item.revision+'.';
   }catch(error){
    status.textContent=error.message==='not_found'?'Bản này đã rời lịch sử. Tải lại hồ sơ để xem các bản còn lưu.':'Chưa đọc được thư viện Discovery. Anh có thể thử lại.';
   }finally{button.disabled=false;}
  });
  section.append(button,status,list);
  const latest=record.data.discoveryEvidence;
  if(latest){
   const compare=el('button','So bản '+item.revision+' với bản đang lưu','soft'),box=el('section','','op-discovery-history-compare');
   compare.type='button';box.id='op-discovery-history-compare-'+item.revision;box.hidden=true;
   compare.setAttribute('aria-expanded','false');compare.setAttribute('aria-controls',box.id);
   compare.addEventListener('click',()=>{
    if(current!==record)return;
    box.hidden=!box.hidden;compare.setAttribute('aria-expanded',String(!box.hidden));
    if(box.hidden)return;
    const heading=el('h4','Bản '+item.revision+' và bản '+record.revision);heading.tabIndex=-1;
    const diff=Core.discoveryEvidenceChanges(item.evidence,latest);
    box.replaceChildren(heading,discoveryDifferences(item.evidence,latest,diff));
    if(diff)box.append(...discoveryMonthlyComparisons(item.evidence,latest,['Bản '+item.revision,'Bản '+record.revision,'Chênh lệch']));
    heading.focus();
   });
   section.append(compare,box);
  }
  return section;
 }));
}
function closeDiscoveryUpdate(){
 $('op-discovery-update').hidden=true;
 $('op-discovery-update-summary').replaceChildren();
 $('op-discovery-update-columns').replaceChildren();
 $('op-discovery-update-months').replaceChildren();
 $('op-discovery-apply').onclick=null;
}
function discoveryMonthlyComparisons(previous,incoming,headings){
 return incoming.rows.filter(row=>row.monthly?.length).flatMap(row=>{
  const old=previous?.rows.find(item=>item.provider===row.provider&&item.monthly?.length&&Core.sameKeyword(item.keyword,row.keyword));
  if(!old)return [];
  const months=Core.alignPlannerMonths(old.monthly,row.monthly);
  if(!months.length)return [];
  const comparison=el('details');
  comparison.append(el('summary','So theo tháng · '+row.keyword),
   el('p','Dấu — là chưa có số. Chênh lệch chỉ tính khi cả hai báo cáo có số của cùng tháng.','op-muted'),
   plannerHistoryTable(months,headings));
  return [comparison];
 });
}
function renderDiscoveryUpdate(record,evidence,source){
 const previous=record.data.discoveryEvidence;
 const result=Core.compareDiscoveryEvidence(previous,evidence);
 const notes={same:'Các dòng báo cáo trùng bản đã lưu.',older:'Báo cáo chuyển sang có ngày sàng lọc hoặc lượt đọc cũ hơn bản đã lưu.',
  different:'Báo cáo chuyển sang khác ứng viên hoặc ngách trong hồ sơ hiện hành.',
  update:'Xem từng dòng và kỳ đo trước khi dùng báo cáo mới.'};
 $('op-discovery-update').hidden=false;
 $('op-discovery-update-summary').replaceChildren(discoveryDifferences(previous,evidence));
 const incoming=discoveryReading('Báo cáo chuyển từ Discovery',evidence);
 if(source)incoming.append(describeDiscoverySource(el('a'),source,evidence.asOf));
 $('op-discovery-update-columns').replaceChildren(discoveryReading('Bản '+record.revision+' đã lưu',previous),incoming);
 $('op-discovery-update-months').replaceChildren(...(result==='different'?[]:
  discoveryMonthlyComparisons(previous,evidence,['Đã lưu','Chuyển sang','Chênh lệch'])));
 $('op-discovery-update-note').textContent=record.archivedAt?'Hồ sơ đang lưu trữ. Hãy khôi phục trước khi cập nhật.':notes[result];
 const apply=$('op-discovery-apply');
 apply.hidden=!!record.archivedAt||result!=='update';
 apply.onclick=()=>{
  if(busy||current!==record||apply.hidden)return;
  discoveryEvidence=evidence;discoveryDraftSource=source??null;
  closeDiscoveryUpdate();renderDiscoveryEvidence();changed();
  status('Đã điền báo cáo Discovery mới. Xem lại rồi bấm Lưu hồ sơ.');
  $('op-discovery-heading').focus();
 };
}
function renderDecision(d){
 const title=$('op-gate-title');
 title.className='op-gate--'+d.state;title.textContent=current?.archivedAt?'Đã lưu trữ':labels[d.state];
 $('op-gate-sub').textContent=current?.archivedAt?'Đánh giá hồ sơ · '+labels[d.state]+'.':
  d.state==='organic'?'Đủ điều kiện đầu vào để thử nhỏ. Chưa xác nhận đơn hàng.':
  d.state==='stop'?'Không tiến sang bán thử trong trạng thái này.':'Xem các điều kiện còn thiếu, không xếp hạng bằng lượt nhắc.';
 const offer=d.offer;
 const source=$('op-cost-source'),href=Core.reference(fields.get('quoteUrl').value);
 if(href)source.href=href;else source.removeAttribute('href');
 source.hidden=!href;
 $('op-money').textContent=d.economics?'Dự kiến '+money.format(d.economics.netUsd)+' / đơn · '+dec.format(d.economics.marginPercent)+'% · ZIP '+offer.quoteZip:
  offer.landedUsd!==null?'Chi phí đến tay '+money.format(offer.landedUsd)+' · ZIP '+offer.quoteZip+' · chưa đủ dữ liệu tính lãi':
  'Chưa tính lãi: chưa có báo giá giao một đơn còn hiệu lực.';
 if(offer.sampleTotalUsd!==null)$('op-sample-cost').textContent='Giá mẫu + cước mẫu: '+money.format(offer.sampleTotalUsd)+'. Không dùng để tính lãi.';
 else $('op-sample-cost').textContent=costFields.get('samplePrice').value?'Chưa biết tổng chi phí mẫu: còn thiếu cước.':'Chưa đủ giá và cước mẫu.';
 $('op-bulk-cost').textContent=offer.bulkMinimumUsd===null?'Chưa có bậc giá sỉ hợp lệ.':'Tiền hàng ở bậc nhỏ nhất: '+money.format(offer.bulkMinimumUsd)+'; chưa gồm vận chuyển và phí.';
 $('op-legacy-cost').textContent=offer.legacyLandedUsd===null?'':'Giá đã lưu trước đây: '+money.format(offer.legacyLandedUsd)+'. Không dùng để xét hồ sơ cho đến khi bổ sung báo giá đúng phạm vi.';
 const next=d.next.flatMap(k=>k==='quote'?[k,...offer.gaps]:[k]);
 $('op-next').replaceChildren(...[...new Set([...d.stop,...d.reviewBar,...next])].map(k=>el('li',items[k]??k)));
 $('op-advice').textContent=d.notes.map(k=>items[k]).join(' ');
 const test=d.tested;
 $('op-tested-scope').textContent=test?(test.matches?'Mẫu dùng cho đánh giá: ':'Mẫu cũ không dùng cho đánh giá: ')+[test.supplier,test.sku,test.variant,test.date].join(' · '):'';

}
function inputFor(key,label,type,value,max){
 const wrap=el('label',label);
 const inp=el(type==='textarea'?'textarea':'input');
 if(type!=='textarea')inp.type=type;else inp.rows=2;
 if(max)inp.maxLength=max;
 inp.dataset.key=key;inp.value=value??'';wrap.append(inp);return wrap;
}
function addObservation(value={kind:'signal',date:today(),url:'',note:''}){
 const host=$('op-observations');
 if(host.children.length>=10)return;
 const box=el('div','','op-ob'),head=el('div','','op-ob-head'),name=el('strong','Nguồn'),remove=el('button','Bỏ dòng','soft');
 remove.type='button';remove.addEventListener('click',()=>{box.remove();changed();});head.append(name,remove);
 const grid=el('div','','op-grid'),wrap=el('label','Loại bằng chứng'),select=el('select');select.dataset.key='kind';
 for(const k of Core.kinds){const opt=el('option',kindLabels[k]);opt.value=k;select.append(opt);}
 select.value=value.kind;wrap.append(select);
 grid.append(wrap,inputFor('date','Ngày đọc hoặc ngày tạo bài','date',value.date));
 const url=inputFor('url','Link công khai','url',value.url,350);
 const ref=Core.observationReference(value.url);
 if(ref){
  const link=el('a','Mở nguồn gốc');link.className='op-link';link.href=ref;link.target='_blank';link.rel='noopener noreferrer';
  url.append(link);url.querySelector('input').addEventListener('input',()=>link.remove(),{once:true});
 }
 box.append(head,grid,url,inputFor('note','Ghi chú ngắn','textarea',value.note,320));host.append(box);
}
function addBulk(tier={min:null,unitPrice:null}){
 const host=$('op-bulk');
 if(host.children.length>=5)return;
 const row=el('div','','op-grid op-bulk-row');
 const qty=inputFor('min','Từ số bộ','number',tier.min);
 const price=inputFor('unitPrice','USD / bộ','number',tier.unitPrice);
 const q=qty.firstElementChild,p=price.firstElementChild;
 q.min='2';q.step='1';q.inputMode='numeric';p.min='.01';p.step='.01';p.inputMode='decimal';
 const remove=el('button','Bỏ bậc','soft');remove.type='button';
 remove.addEventListener('click',()=>{row.remove();changed();});row.append(qty,price,remove);
 host.append(row);
}
function addRetail(saved){
 const host=$('op-retail-comparisons');
 if(host.children.length>=Core.retailLimit){status('Tối đa '+Core.retailLimit+' ghi nhận giá chào bán mỗi hồ sơ.');return;}
 const box=el('details','','op-ob'),summary=el('summary'),grid=el('div','','op-grid');
 const value=saved??{title:'',variant:'',url:'',pack:null,priceUsd:null,date:today(),availability:'unknown'};
 const fields=Object.fromEntries([
  ['title','Tên mặt hàng','text',140],['variant','Cấu hình / biến thể','text',180],['pack','Số món trong gói','number'],
  ['priceUsd','Giá niêm yết của gói (USD)','number'],['date','Ngày xem trang','date'],['url','URL sản phẩm','url',350]
 ].map(([key,label,type,max])=>{
  const field=inputFor(key,label,type,value[key],max);grid.append(field);return [key,field.firstElementChild];
 }));
 fields.pack.min='1';fields.pack.max='1000';fields.pack.step='1';fields.pack.inputMode='numeric';
 fields.priceUsd.min='0';fields.priceUsd.step='.01';fields.priceUsd.inputMode='decimal';
 const availability=el('label','Tình trạng trên trang'), select=el('select');select.dataset.key='availability';
 for(const [key,label] of Object.entries(Core.retailAvailability)){
  const option=el('option',label);option.value=key;select.append(option);
 }
 select.value=value.availability;availability.append(select);grid.append(availability);
 const unitPrice=el('p','','op-muted');
 const link=el('a','Mở trang sản phẩm','op-link'),remove=el('button','Bỏ mặt hàng','soft'),tools=el('div','','op-toolbar');
 remove.type='button';remove.addEventListener('click',()=>{box.remove();changed();});
 link.target='_blank';link.rel='noopener noreferrer';tools.append(link,remove);
 function updateSummary(){
  const ref=Core.retailReference(fields.url.value.trim()),price=fields.priceUsd.valueAsNumber,pack=fields.pack.valueAsNumber;
  link.hidden=!ref;if(ref)link.href=ref.url;else link.removeAttribute('href');
  unitPrice.hidden=!(price>=0&&Number.isInteger(pack)&&pack>1&&pack<=1000);
  unitPrice.textContent=unitPrice.hidden?'':'Tương đương '+money.format(price/pack)+' mỗi món trong gói.';
  summary.textContent=[fields.title.value.trim()||'Mặt hàng mới',ref?.merchant,Number.isInteger(pack)?pack+' món':'',
   Number.isFinite(price)?money.format(price):'Chưa có giá',fields.date.value].filter(Boolean).join(' · ');
 }
 updateSummary();box.addEventListener('input',updateSummary);box.open=!saved;
 box.append(summary,grid,unitPrice,tools);host.append(box);
 if(!saved){changed();fields.title.focus();}
}
function numeric(node,err='invalid_offer_cost'){
 if(node.validity.badInput)throw Error(err);
 return node.value===''?null:node.valueAsNumber;
}
const supplierQuoteInputs=[
 ['quoteLabel','Nhà cung cấp','text'],['supplierSku','Mã biến thể','text'],['variantSpec','Cấu hình','text'],
 ['quoteUrl','Link công khai của nguồn','url',350],['zip','ZIP giao hàng','text',5],['quoteDate','Ngày xác nhận','date'],
 ['unitPrice','Giá hàng (USD)','number','.01'],['orderShip','Cước giao (USD)','number','.01'],
 ['importCost','Thuế nhập và phụ phí (USD)','number','.01'],['days','Số ngày giao, kịch bản chậm','number','1'],
 ['minOrder','Số lượng đặt tối thiểu','number','1'],['proof','Căn cứ giá và cước','text'],['terms','Chính sách lỗi, đổi và hoàn','textarea']
];
function addSupplierQuote(value,saved=false){
 const host=$('op-supplier-quotes');
 if(host.children.length>=Core.supplierQuoteLimit)return;
 const box=el('details','','op-ob'),heading=el('summary','Nguồn đối chiếu'),grid=el('div','','op-grid');
 for(const [key,label,type,option] of supplierQuoteInputs){
  const wrap=inputFor(key,label,type,value[key],Core.supplierQuoteFields[key]??(type==='number'?undefined:option));
  const input=wrap.querySelector('[data-key]');
  if(type==='number'){
   input.step=option;input.min=option==='1'?'1':'0';input.inputMode=option==='1'?'numeric':'decimal';
  }
  if(key==='zip')input.inputMode='numeric';
  grid.append(wrap);
 }
 const confirm=inputFor('confirmed','Đã xác nhận đúng một đơn cho cấu hình và ZIP này.','checkbox');
 const checkbox=confirm.querySelector('input');checkbox.checked=value.confirmed===true;
 confirm.className='op-supplier-confirm';confirm.prepend(checkbox);
 const remove=el('button','Bỏ báo giá đối chiếu','soft'),link=el('a','Mở nguồn giá','op-link op-supplier-link');remove.type='button';
 link.target='_blank';link.rel='noopener noreferrer';link.hidden=true;
 remove.addEventListener('click',()=>{box.remove();changed();$('op-supplier-add').focus();});
 box.addEventListener('input',event=>{if(event.target!==checkbox&&event.target.dataset.key!=='terms')checkbox.checked=false;});
 box.open=!saved;
 const tools=el('div','','op-toolbar');tools.append(link,remove);
 box.append(heading,grid,confirm,el('p','','op-muted op-supplier-summary'),tools);host.append(box);
 if(!saved)box.querySelector('[data-key="quoteLabel"]').focus();
}
function supplierQuoteValues(){
 return [...$('op-supplier-quotes').children].map(box=>Object.fromEntries([...box.querySelectorAll('[data-key]')].map(node=>[
  node.dataset.key,node.type==='checkbox'?node.checked:node.type==='number'?numeric(node,'invalid_supplier_quote'):node.value.trim()
 ])));
}
function renderSupplierQuotes(data){
 const host=$('op-supplier-quotes'),add=$('op-supplier-add');
 add.disabled=!!current?.archivedAt||host.children.length>=Core.supplierQuoteLimit;
 [...host.children].forEach((box,i)=>{
  const heading=box.querySelector('summary'),result=box.querySelector('.op-supplier-summary'),link=box.querySelector('.op-supplier-link');
  const row=data.supplierQuotes?.[i];
  const labels=[row?.quoteLabel||'Nguồn đối chiếu',row?.supplierSku,row?.zip&&'ZIP '+row.zip].filter(Boolean);
  heading.textContent=labels.join(' · ');
  const href=Core.reference(row?.quoteUrl);link.hidden=!href;
  if(href)link.href=href;else link.removeAttribute('href');
  if(!row){result.textContent='';return;}
  let comparison;
  try{[comparison]=Core.compareSupplierQuotes({...data,supplierQuotes:[row]},today());}
  catch(e){result.textContent=notices[e.message]??'Chưa thể so báo giá.';return;}
  const {quote,current:reading,comparable,priceDifferenceUsd,daysDifference}=comparison;
  const notes=[];
  if(reading.state==='ready'){
   const landed=money.format(reading.landedUsd)+' đến tay khách';
   heading.textContent=labels.concat(landed).join(' · ');
   notes.push(landed+' · '+quote.days+' ngày');
  }
  else if(reading.state==='expired')notes.push('Báo giá quá 30 ngày.');
  else if(quote.minOrder!==null&&quote.minOrder>1)notes.push('MOQ '+quote.minOrder+' · cần giá giao đúng một đơn để so.');
  else notes.push('Chưa đủ báo giá giao một đơn đã xác nhận.');
  if(comparable){
   const price=priceDifferenceUsd===0?'Cùng chi phí':(priceDifferenceUsd<0?'Thấp hơn ':'Cao hơn ')+money.format(Math.abs(priceDifferenceUsd));
   const time=daysDifference===0?'cùng thời gian giao':(daysDifference<0?'nhanh hơn ':'chậm hơn ')+Math.abs(daysDifference)+' ngày';
   notes.push(price+' · '+time+' so với báo giá chính.');
  }else if(comparison.sameSupplier)notes.push('Cùng nguồn với báo giá chính.');
  else if(!comparison.sameZip||!comparison.sameVariant)notes.push('Cần cùng cấu hình và ZIP với báo giá chính để tính chênh lệch.');
  else if(reading.state==='ready')notes.push('Cần báo giá chính còn hiệu lực để tính chênh lệch.');
  result.textContent=notes.join(' ');
 });
}
function values(includeEmptyRows=false){
 const data=Core.defaults();
 data.landed=current?.data?.landed??null;
 data.plannerEvidence=plannerEvidence;
 data.discoveryEvidence=discoveryEvidence;
 for(const [key,node] of fields){
  if(Core.numbers.includes(key)){
   if(node.validity.badInput)throw Error('invalid_number');
   data[key]=node.value===''?null:node.valueAsNumber;
  }else data[key]=node.value;
 }
 for(const [key,node] of costFields){
  data.offerCosts[key]=Core.costKeys.includes(key)?numeric(node):key==='confirmed'?node.checked:node.value;
 }
 data.offerCosts.tiers=[...$('op-bulk').children].flatMap(row=>{
  const min=numeric(row.querySelector('[data-key="min"]'),'invalid_bulk_tier'),unitPrice=numeric(row.querySelector('[data-key="unitPrice"]'),'invalid_bulk_tier');
  return includeEmptyRows||min!==null||unitPrice!==null?[{min,unitPrice}]:[];
 });
 data.observations=[...$('op-observations').children].flatMap(box=>{
  const row=Object.fromEntries([...box.querySelectorAll('[data-key]')].map(n=>[n.dataset.key,n.value]));
  return includeEmptyRows||row.url||row.note?[row]:[];
 });
 data.retailComparisons=[...$('op-retail-comparisons').children].flatMap(box=>{
  const byKey=Object.fromEntries([...box.querySelectorAll('[data-key]')].map(n=>[n.dataset.key,n]));
  const {pack,priceUsd,...texts}=byKey;
  const fields=Object.fromEntries(Object.entries(texts).map(([key,node])=>[key,node.value.trim()]));
  const row={...fields,pack:numeric(pack,'invalid_retail_comparison'),priceUsd:numeric(priceUsd,'invalid_retail_comparison')};
  return includeEmptyRows||row.url||row.title||row.variant||row.pack!==null||row.priceUsd!==null?[row]:[];
 });
 data.supplierQuotes=supplierQuoteValues();
 return data;
}
function fill(record,source=null){
 discoveryDraftSource=source??record.discoverySource??null;
 plannerIntake=null;plannerSavedLookup=null;discoverySavedLookup=null;
 closeDiscoveryUpdate();
 current=record;dirty=false;version++;confirmMeasure.checked=false;
 keptEditor=null;keptVersion=null;draftNotice();renderKeptDraft();
 const data=record.data;
 for(const [key,node] of fields)node.value=data[key]??'';
 plannerEvidence=data.plannerEvidence??null;
 discoveryEvidence=data.discoveryEvidence??null;
 renderPlannerEvidence();
 renderPlannerHistory(record);
 renderDiscoveryEvidence();
 renderDiscoveryHistory(record);
 const cost=data.offerCosts??Core.costDefaults();
 for(const [key,node] of costFields)if(key==='confirmed')node.checked=cost[key];else node.value=cost[key]??'';
 $('op-bulk').replaceChildren();cost.tiers.forEach(addBulk);
 $('op-measurement').open=data.observed!==null;
 $('op-observations').replaceChildren();data.observations.forEach(addObservation);
 $('op-retail-comparisons').replaceChildren();(data.retailComparisons??[]).forEach(addRetail);
 $('op-supplier-quotes').replaceChildren();(data.supplierQuotes??[]).forEach(row=>addSupplierQuote(row,true));
 $('op-supplier-compare').open=!!data.supplierQuotes?.length;
 const recent=record.history??[];
 $('op-history').replaceChildren(...(recent.length?recent.map(x=>{
  const line=labels[x.assessment.state]??'Chưa rõ';
  const reasons=[...x.assessment.stop,...x.assessment.reviewBar,...x.assessment.next,...x.assessment.notes].slice(0,2);
  const action=x.action==='archive'?'Lưu trữ · ':x.action==='restore'?'Khôi phục · ':'';
  return el('li','Bản '+x.revision+' · '+x.updatedAt.slice(0,10)+' · '+action+line+(reasons.length?' · '+reasons.map(k=>items[k]).join(' '):'')+(x.assessment.tested?' · Mẫu '+x.assessment.tested.sku+' · '+x.assessment.tested.observed+' '+x.assessment.tested.unit:''));
 }):[el('li','Chưa có bản đã lưu.')]));
 form.hidden=false;$('op-empty').hidden=true;
 const hash=record.revision?'#case='+record.id:'';
 if(location.hash!==hash)history.replaceState(null,'',location.pathname+location.search+hash);
 const archived=!!record.archivedAt;
 for(const input of form.querySelectorAll('input,select,textarea,#op-observations button,#op-retail-comparisons button,#op-retail-add,#op-bulk button,#op-bulk-add,#op-observation-add,#op-planner-remove,#op-discovery-remove,#op-supplier-quotes button'))
  input.disabled=archived;
 $('op-archived').hidden=!archived;
 $('op-archived-date').textContent=archived?'Đã lưu trữ ngày '+record.archivedAt.slice(0,10)+'.':'';
 $('op-save').hidden=archived;
 $('op-archive').hidden=archived||!record.revision;
 updateHandoffLinks();
 renderDecision(record.assessment??Core.review(data,today(),record.sampleBasis));renderSupplierQuotes(data);renderList();
}
function updateHandoffLinks(){
 const archived=!!current?.archivedAt,available=!dirty&&!busy&&!archived&&current?.revision>0;
 $('op-archive').disabled=dirty||busy;
 $('op-keep-draft').hidden=!localDrafts||archived;
 $('op-keep-draft').disabled=!dirty||busy;
 for(const [link,path] of [[workspaceLink,'./'],[marketingLink,'./marketing-lab.html']]){
  link.hidden=!available;
  if(available)link.href=path+'#opportunity='+current.id+'&revision='+current.revision;
  else link.removeAttribute('href');
 }
 const quoteLink=$('op-quote-to-discovery'),quote=available&&Core.discoveryQuoteDraft(current,today());
 quoteLink.hidden=!quote;
 if(quote){
  const {id,candidateId}=current.discoverySource;
  quoteLink.href='./discovery.html#'+new URLSearchParams({
   workspace:id,candidate:candidateId,quoteCase:current.id,quoteRevision:String(current.revision)
  });
 }else quoteLink.removeAttribute('href');
 handoffNote.textContent=archived?'Khôi phục hồ sơ để tiếp tục chuẩn bị nội dung hoặc SKU.':
  available?'Dùng bản '+current.revision+' để chuẩn bị SKU ứng viên hoặc góc nội dung.':'Lưu hồ sơ để dùng lại dữ kiện.';
}
function changed(){
 dirty=true;version++;status('Có thay đổi chưa lưu.');
 updateHandoffLinks();
 try{
  const d=values();if(!d.title)d.title='Bản đang sửa';
  const clean=Core.profile({...d,supplierQuotes:[]},today());
  renderDecision(Core.review(clean,today(),confirmMeasure.checked?Core.bindMeasurement(clean):current?.sampleBasis));
  renderSupplierQuotes({...clean,supplierQuotes:d.supplierQuotes});
 }catch(e){renderDecision(Core.review(Core.defaults(),today()));renderSupplierQuotes(Core.defaults());$('op-money').textContent=notices[e.message]??'Chưa thể đánh giá bản đang nhập.';}
}
function allowed(){return !busy&&(!dirty||window.confirm('Bỏ các thay đổi chưa lưu ở hồ sơ này?'));}
function lock(value){
 busy=value;form.inert=value;form.setAttribute('aria-busy',String(value));
 for(const id of ['op-new','op-cadia','op-view-active','op-view-archived'])$(id).disabled=value;
 $('op-list-more').disabled=value||listBusy;updateHandoffLinks();renderKeptDraft();
}
async function req(path,method='GET',body){
 const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),12000);
 try{
  const headers=body?{'content-type':'application/json'}:{};
  if(method!=='GET'&&globalThis.OneLabLocalWorkspace)headers['x-onelab-workspace-instance']=globalThis.OneLabLocalWorkspace;
  const r=await fetch('./api/opportunities'+path,{method,credentials:'same-origin',cache:'no-store',signal:ac.signal,
   headers,...(body?{body:JSON.stringify(body)}:{})});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(data.error??'storage_unavailable');
  return data;
 }catch(e){if(e?.name==='AbortError')throw Error('storage_unavailable');throw e;}finally{clearTimeout(timer);}
}
function updateCompareControls(){
 const selected=comparePicks.filter(Boolean).map(c=>c.id);
 for(const [index,slot] of compareSlots.entries()){
  slot.value=comparePicks[index]?.id??'';
  slot.disabled=compareLoading||slot.options.length<3;
  for(const option of slot.options)option.disabled=option.value!==slot.value&&selected.includes(option.value);
 }
 const canCompare=!compareLoading&&selected.length>=2;
 $('op-compare-run').disabled=!canCompare||compareRows===null;
 $('op-library-compare-run').disabled=!canCompare;
 $('op-compare-reload').disabled=compareLoading;
 $('op-compare-results').setAttribute('aria-busy',String(compareLoading));
 for(const pick of $('op-list').querySelectorAll('[data-compare-case]')){
  const checked=selected.includes(pick.dataset.compareCase);
  pick.setAttribute('aria-pressed',String(checked));
  pick.disabled=compareLoading||(!checked&&selected.length===compareSlots.length);
 }
 for(const remove of $('op-library-compare-picks').querySelectorAll('button'))remove.disabled=compareLoading;
}
function renderLibraryComparison(){
 const picked=comparePicks.filter(Boolean);
 const list=$('op-library-compare-picks');
 $('op-library-compare').hidden=!picked.length;
 $('op-library-compare-count').textContent=picked.length+' / '+compareSlots.length+' hồ sơ đã chọn';
 list.replaceChildren(...picked.map((record,index)=>{
  const item=el('li'),remove=el('button','Bỏ','text');
  remove.type='button';remove.setAttribute('aria-label','Bỏ so sánh hồ sơ '+record.title);
  remove.addEventListener('click',()=>{
   toggleLibraryPick(record);
   const remaining=list.querySelectorAll('button');
   (remaining[index]??remaining[remaining.length-1]??$('op-library-query')).focus();
  });
  item.append(el('span',record.title),remove);
  return item;
 }));
}
function renderCompareOptions(){
 const entries=compareRows===null?[]:compareRows.concat(comparePicks.filter(c=>c&&!compareRows.some(row=>row.id===c.id)));
 for(const slot of compareSlots)slot.replaceChildren(new Option('Chọn hồ sơ',''),
  ...entries.map(c=>new Option(c.title+' · Bản '+c.revision,c.id)));
}
function setComparePicks(picks){
 comparePicks=picks;
 $('op-compare-results').replaceChildren();$('op-compare-status').textContent='';
 renderCompareOptions();renderLibraryComparison();updateCompareControls();
}
function toggleLibraryPick(record){
 if(compareLoading)return;
 const picked=comparePicks.filter(Boolean);
 if(picked.some(c=>c.id===record.id))setComparePicks(picked.filter(c=>c.id!==record.id));
 else if(picked.length<compareSlots.length)setComparePicks([...picked,record]);
}
async function loadCompareCases(){
 const ticket=++compareVersion,status=$('op-compare-status');
 compareLoading=true;updateCompareControls();
 $('op-compare-results').replaceChildren();status.textContent='Đang tải hồ sơ đang theo dõi…';
 try{
  const {cases:activeCases}=await req('');
  if(ticket!==compareVersion)return false;
  compareRows=activeCases;
  const currentPicks=comparePicks.map(c=>c?compareRows.find(row=>row.id===c.id):null);
  const removed=comparePicks.some((c,index)=>c&&!currentPicks[index]);
  setComparePicks(currentPicks);
  if(removed)status.textContent='Đã bỏ hồ sơ không còn trong danh sách đang theo dõi. Kiểm tra lại lựa chọn.';
  else if(compareRows.length<2)status.textContent='Cần ít nhất hai hồ sơ đang theo dõi để so sánh.';
  return !removed;
 }catch(error){
  if(ticket!==compareVersion)return false;
  compareRows=null;renderCompareOptions();
  status.textContent=notices[error.message]??'Chưa tải được danh sách hồ sơ.';
  return false;
 }finally{
  if(ticket===compareVersion){compareLoading=false;updateCompareControls();}
 }
}
async function openLibraryComparison(){
 if(compareLoading||compareFromLibrary)return;
 if(!comparePanel.open){
  compareFromLibrary=true;comparePanel.open=true;comparePanel.focus();
  return;
 }
 comparePanel.focus();
 if(await loadCompareCases())await compareCases();
}
function comparisonCard(record){
 const {data,assessment:a}=record,{offer,economics,tested}=a;
 const card=el('article','','op-compare-result');
 const details=el('dl'),metrics=[];
 metrics.push(['Khách gặp vướng mắc',[data.segment,data.problem].filter(Boolean).join('\n')||'Chưa ghi nhận']);
 metrics.push(['Lý do để khách đổi',[data.alternative&&'Đang dùng '+data.alternative,data.gap,data.hypothesis].filter(Boolean).join('\n')||'Chưa ghi nhận']);

 const pain=data.observations.filter(o=>o.kind==='pain').length;
 const counter=data.observations.filter(o=>o.kind==='counter').length;
 const evidence=[pain+' nguồn vướng mắc đã đọc',counter+' bằng chứng ngược cần xử lý'];
 const planner=data.plannerEvidence;
 if(planner){
  const value=planner.monthlyVolume===null?'chưa có volume':dec.format(planner.monthlyVolume)+' lượt tìm ước tính / tháng';
  evidence.push('Keyword Planner US · “'+planner.keyword+'” · '+value+' · '+(planner.period?.join(' đến ')??'Chưa có kỳ đo'));
 }
 if(data.discoveryEvidence)evidence.push(data.discoveryEvidence.rows.length+' dòng từ Discovery · “'+data.discoveryEvidence.focus+'”');
 metrics.push(['Bằng chứng trong hồ sơ',evidence.join('\n')]);
 metrics.push(['Mặt hàng đối chiếu',data.retailComparisons.length?data.retailComparisons.length+' ghi nhận giá chào bán hoặc tình trạng hàng':'Chưa có ghi nhận giá chào bán']);
 const quote=offer.state==='ready'?money.format(offer.landedUsd)+' đến tay khách · '+data.days+' ngày':'Báo giá quá 30 ngày';
 metrics.push(['Giao một đơn',offer.state==='missing'?'Chưa đủ dữ liệu báo giá':
  [quote,'ZIP '+offer.quoteZip+' · '+offer.quoteDate,data.variantSpec].join('\n')]);
 const suppliers=Core.compareSupplierQuotes(data,today());
 if(suppliers.length)metrics.push(['Nguồn đối chiếu',suppliers.map(({quote,current,comparable})=>
  quote.quoteLabel+' · '+(comparable?money.format(current.landedUsd)+' · '+quote.days+' ngày':'Chưa đủ điều kiện so cùng cấu hình và ZIP')).join('\n')]);
 metrics.push(['Lãi đóng góp dự kiến',economics?money.format(economics.netUsd)+' / đơn · '+dec.format(economics.marginPercent)+'%':'Chưa tính được']);
 const threshold=data.target===null?'':(data.direction==='atLeast'?'Ít nhất ':'Không quá ')+dec.format(data.target)+' '+data.unit;
 const plan=a.next.includes('plan')?'Chưa chốt đủ phép đo, ngưỡng và cách thử.':
  [data.metric,threshold,data.protocol,'Chốt ngày '+data.planDate].join('\n');
 metrics.push(['Kế hoạch kiểm mẫu',plan]);
 let sample=data.observed===null?'Chưa có kết quả mẫu':'Số đo cũ cần xác nhận phạm vi';
 if(tested)sample=tested.matches?(a.passed?'Đạt phép thử đã chốt':'Không đạt phép thử đã chốt')+'\n'+tested.observed+' '+tested.unit+' · '+tested.date:
  'Mẫu đã lưu cần kiểm lại theo cấu hình hoặc tiêu chí hiện tại';
 metrics.push(['Kết quả kiểm mẫu',sample]);
 for(const [label,value] of metrics)details.append(el('dt',label),el('dd',value));

 const next=[...new Set([...a.stop,...a.notes,...a.reviewBar,...a.next])];
 const followUp=el('details'),list=el('ul');
 list.append(...next.map(key=>el('li',items[key])));
 followUp.append(el('summary','Việc cần xử lý ('+next.length+')'),list);followUp.hidden=!next.length;
 const openCase=el('button','Mở hồ sơ','soft');openCase.type='button';
 openCase.addEventListener('click',async()=>{
  if(!allowed())return;
  await readCase(record.id);
  if(current?.id===record.id)fields.get('title').focus();
 });
 const actions=el('div','','op-toolbar');
 actions.append(openCase);
 if(Core.sampleEligible(a.state)){
  const pick=el('button','Chọn để kiểm mẫu','soft');
  pick.type='button';pick.dataset.prepareSample='';pick.disabled=sampleLoading;
  pick.addEventListener('click',()=>prepareSampleDecision(record));
  actions.append(pick);
 }
 card.append(el('h3',data.title),el('p','Bản '+record.revision+' · Cập nhật '+record.updatedAt.slice(0,10),'op-muted'),
  el('strong',labels[a.state],'op-gate--'+a.state));
 if(data.pauseNote)card.append(el('p',data.pauseNote,'op-muted'));
 card.append(details,followUp,actions);
 return card;
}
async function compareCases(){
 const selected=comparePicks.filter(Boolean);
 if(compareLoading||selected.length<2)return;
 const ticket=++compareVersion,results=$('op-compare-results'),status=$('op-compare-status');
 compareLoading=true;updateCompareControls();
 results.replaceChildren();status.textContent='Đang đọc các bản đã lưu…';
 try{
  const records=await Promise.allSettled(selected.map(c=>req('/'+c.id)));
  if(ticket!==compareVersion)return;
  let ready=0;
  const cards=records.map((result,index)=>{
   if(result.status==='fulfilled'&&!result.value.archivedAt){ready++;return comparisonCard(result.value);}
   const card=el('article','','op-compare-result');
   const reason=result.status==='fulfilled'?'Hồ sơ vừa được chuyển vào lưu trữ.':
    notices[result.reason?.message]??'Chưa mở được hồ sơ.';
   card.append(el('h3',selected[index].title+' · Bản '+selected[index].revision),el('p',reason,'op-muted'));
   return card;
  });
  results.replaceChildren(...cards);
  status.textContent=ready===records.length?'Đã đọc '+ready+' hồ sơ.':'Đọc được '+ready+' / '+records.length+' hồ sơ. Có thể tải lại danh sách và thử lại.';
 }catch{
  if(ticket===compareVersion)status.textContent='Chưa hiển thị được kết quả so sánh. Anh có thể tải lại danh sách.';
 }finally{
  if(ticket===compareVersion){compareLoading=false;updateCompareControls();}
 }
}
const sampleChoice=$('op-sample-case'),sampleReason=$('op-sample-reason');
let sampleView=null,sampleLoading=false;
function sampleControls(){
 sampleChoice.disabled=sampleLoading||!sampleView;
 sampleReason.readOnly=sampleLoading;
 $('op-sample-save').disabled=sampleChoice.disabled||!sampleChoice.value||!sampleReason.value.trim();
 $('op-sample-reload').disabled=sampleLoading;
 for(const button of $('op-compare-results').querySelectorAll('[data-prepare-sample]'))button.disabled=sampleLoading;
}
const selectionName=event=>event.target?event.target.title+' · Bản hồ sơ '+event.target.revision:'Chưa có ứng viên phù hợp';
function renderSampleDecision(view){
 sampleView=view;
 const latest=$('op-sample-current'),entry=view.decision;
 latest.hidden=false;
 latest.replaceChildren(el('strong',entry?selectionName(entry):'Chưa lưu quyết định kiểm mẫu'));
 if(entry){
  const updated=entry.current;
  const stale=updated?.archivedAt?'Hồ sơ đã lưu trữ ngày '+updated.archivedAt.slice(0,10)+'.':
   updated?'Hồ sơ hiện tại là bản '+updated.revision+' · '+updated.title+'.':'Hồ sơ đã đổi bản hoặc không còn trong danh sách hiện tại.';
  const label=entry.status==='stale'?'Cần xác nhận lại · '+stale:
   entry.status==='selected'?'Đang ưu tiên kiểm mẫu.':'Đã ghi nhận chưa chọn mẫu.';
  latest.append(el('p',label,entry.status==='stale'?'op-gate--stop':''),el('p',entry.reason),el('p','Đã lưu '+entry.updatedAt.slice(0,10),'op-muted'));
  if(entry.target){
   const openTarget=el('button','Mở hồ sơ đã chọn','soft');openTarget.type='button';
   openTarget.addEventListener('click',()=>open(entry.target.id));latest.append(openTarget);
  }
  if(entry.status==='stale'&&updated&&!updated.archivedAt){
   const chooseLatest=el('button','Chọn bản '+updated.revision+' để kiểm mẫu','soft');chooseLatest.type='button';
   chooseLatest.addEventListener('click',()=>prepareSampleDecision(updated));latest.append(chooseLatest);
  }
 }
 $('op-sample-history').hidden=!view.history.length;
 $('op-sample-history-list').replaceChildren(...view.history.map(event=>{
  const line=el('li');line.append(el('strong',selectionName(event)),el('p',event.reason),el('small',event.updatedAt.slice(0,10)));return line;
 }));
}
function prepareSampleDecision(record){
 if(sampleLoading)return;
 const panel=$('op-sample-decision');
 panel.open=true;
 panel.scrollIntoView({block:'start'});panel.focus({preventScroll:true});
 void loadSampleDecision(record);
}
async function loadSampleDecision(requested){
 if(sampleLoading)return;
 const status=$('op-sample-status');
 sampleLoading=true;sampleControls();status.textContent='Đang đọc quyết định và danh sách hồ sơ…';
 try{
  const [view,{cases:activeCases}]=await Promise.all([req('/sample-decision'),req('')]);
  const selected=requested?requested.id+'|'+requested.revision:sampleChoice.value;
  const eligible=activeCases.filter(c=>Core.sampleEligible(c.state));
  if(requested&&!activeCases.some(c=>c.id===requested.id)){
   let record;
   try{record=await req('/'+requested.id);}catch(error){if(error.message!=='not_found')throw error;}
   if(record?.revision===requested.revision&&!record.archivedAt&&Core.sampleEligible(record.assessment.state))
    eligible.unshift({id:record.id,revision:record.revision,title:record.data.title});
  }
  sampleChoice.replaceChildren(new Option('Chọn quyết định',''),new Option('Chưa có ứng viên phù hợp','none'),
   ...eligible.map(c=>new Option(c.title+' · Bản '+c.revision,c.id+'|'+c.revision)));
  const available=[...sampleChoice.options].some(option=>option.value===selected);
  if(available)sampleChoice.value=selected;
  renderSampleDecision(view);
  if(requested){
   status.textContent=available?'Đã chọn hồ sơ bản '+requested.revision+'. Nhập lý do rồi lưu quyết định.':
    'Bản hồ sơ vừa so sánh đã đổi, đã lưu trữ hoặc không còn đủ điều kiện. Đọc lại bảng so sánh để chọn bản phù hợp.';
   return;
  }
  status.textContent=eligible.length?'':'Hồ sơ cần hoàn tất phần vấn đề, đối chiếu và cách thử để xuất hiện trong danh sách.';
 }catch(error){
  sampleView=null;
  status.textContent=notices[error.message]??'Chưa tải được quyết định kiểm mẫu.';
 }finally{sampleLoading=false;sampleControls();}
}
$('op-sample-decision').addEventListener('toggle',()=>{if($('op-sample-decision').open)void loadSampleDecision();});
$('op-sample-reload').addEventListener('click',()=>void loadSampleDecision());
sampleChoice.addEventListener('change',sampleControls);
sampleReason.addEventListener('input',sampleControls);
$('op-sample-form').addEventListener('submit',async event=>{
 event.preventDefault();
 if(sampleLoading||!sampleView||!sampleChoice.value||!sampleReason.value.trim())return;
 const [id,revision]=sampleChoice.value.split('|'),target=id==='none'?null:{id,revision:Number(revision)};
 const status=$('op-sample-status');
 sampleLoading=true;sampleControls();status.textContent='Đang lưu quyết định…';
 try{
  const view=await req('/sample-decision','PUT',{revision:sampleView.revision,target,reason:sampleReason.value});
  renderSampleDecision(view);sampleChoice.value='';sampleReason.value='';
  status.textContent='Đã lưu quyết định kiểm mẫu.';
 }catch(error){
  if(['sample_decision_conflict','sample_target_changed','sample_target_ineligible'].includes(error.message))sampleView=null;
  status.textContent=notices[error.message]??'Chưa lưu được. Lý do đang nhập vẫn còn.';
 }finally{sampleLoading=false;sampleControls();}
});
function clearLibraryResults(){
 archiveNext=null;cases=[];listLoaded=false;listVersion++;
 renderList();
}
function changeLibrary(next){
 if(archivedView===next)return;
 archivedView=next;clearLibraryResults();
}
function searchLibrary(value){
 if(busy)return;
 const q=value.trim();
 try{Core.caseSearchTerms(q);}
 catch(e){$('op-list-status').textContent=notices[e.message];return;}
 librarySearch=q;$('op-library-query').value=q;clearLibraryResults();
 void refresh();
}
async function refresh(append=false){
 if(append&&(!archiveNext||listBusy||busy))return;
 const ticket=++listVersion;
 const params=new URLSearchParams();
 if(archivedView)params.set('view','archived');
 if(append)params.set('before',archiveNext);
 if(librarySearch)params.set('q',librarySearch);
 const query=params.size?'?'+params:'';
 listBusy=true;$('op-list-more').disabled=true;$('op-list-status').textContent='Đang tải danh sách…';
 try{
  const result=await req(query);
  if(ticket!==listVersion)return;
  cases=append?cases.concat(result.cases):result.cases;
  archiveNext=result.next??null;listLoaded=true;
  $('op-list-status').textContent=librarySearch&&cases.length?'Đã tìm thấy '+cases.length+' hồ sơ.':'';
  if(plannerIntake&&!archivedView&&!librarySearch)plannerIntake.matches=cases.filter(row=>plannerMatches(row,plannerIntake.idea));
 }catch(e){
  if(ticket===listVersion)$('op-list-status').textContent=notices[e.message]??'Chưa đọc được danh sách.';
 }finally{
  if(ticket===listVersion){listBusy=false;renderList();}
 }
}
async function readCase(id,incomingDiscovery,incomingSource){
 lock(true);
 try{
  try{
   const record=await req('/'+id);
   changeLibrary(!!record.archivedAt);fill(record);
   status(record.archivedAt?'Đã mở hồ sơ lưu trữ.':'Đã mở bản đã lưu.');
   if(incomingDiscovery)renderDiscoveryUpdate(record,incomingDiscovery,incomingSource);
  }catch(e){status(notices[e.message]??'Chưa tải được hồ sơ.');}
  if(!listLoaded)await refresh();
 }finally{
  lock(false);
  if(incomingDiscovery&&!$('op-discovery-update').hidden)$('op-discovery-update-title').focus();
 }
}
function open(id){ if(allowed())void readCase(id); }
async function changeArchive(archived){
 if(busy||dirty||!current?.revision||!!current.archivedAt===archived)return;
 const {id,revision,history=[]}=current;
 let focus;
 lock(true);
 try{
  const saved=await req('/'+id,'PUT',{revision,archived});
  const action=archived?'archive':'restore';
  if(archived&&comparePicks.some(c=>c?.id===id)){
   compareVersion++;compareLoading=false;
   compareRows=compareRows?.filter(c=>c.id!==id)??null;
   setComparePicks(comparePicks.filter(c=>c&&c.id!==id));
  }
  changeLibrary(archived);
  fill({...saved,history:[{revision:saved.revision,updatedAt:saved.updatedAt,assessment:saved.assessment,action},...history].slice(0,12)});
  status(archived?'Đã đưa hồ sơ vào lưu trữ.':'Đã khôi phục hồ sơ về danh sách theo dõi.');
  focus=archived?$('op-archived-date'):fields.get('title');
  if($('op-sample-decision').open)void loadSampleDecision();
  await refresh();
 }catch(e){status(notices[e.message]??'Chưa cập nhật được hồ sơ.',e.message==='revision_conflict');}
 finally{lock(false);focus?.focus();}
}
function addSocialObservations(d,entries){
 if(!Array.isArray(entries))return;
 const seen=new Set(d.observations.map(row=>row.url));
 const readOn=today();
 for(const item of entries.slice(0,3)){
  const legacy=typeof item==='string';
  const value=legacy?item:item?.source;
  const websiteDemo=!legacy&&item?.websiteDemo===true&&!globalThis.DiscoverySession.socialLink(value);
  const url=globalThis.DiscoverySession.opportunitySocialReference(value,websiteDemo);
  if(!url)continue;
  const row=Core.discoverySocialObservation(url,legacy?readOn:item.date,
   legacy?'Bài '+globalThis.DiscoverySession.socialLink(value).network+' đã chuyển từ Discovery.':item.note,readOn);
  if(row&&!seen.has(row.url)){
   if(websiteDemo)row.kind='context';
   seen.add(row.url);d.observations.push(row);
  }
 }
}
function fresh(handoff,example=false,fromCatalog=false){
 if(!allowed())return;
 const d=example?Core.cadiaExample():Core.defaults();
 if(handoff){
  if(typeof handoff.title==='string'&&handoff.title.length<=100)d.title=handoff.title;
  if(typeof handoff.keyword==='string'&&handoff.keyword.length<=80)d.keyword=handoff.keyword;
  if(fromCatalog){
   const observation=Core.catalogObservation(handoff.catalog,today());
   if(observation)d.observations.push(observation);
  }
  const ref=Core.retailReference(handoff.alternative?.url);
  if(ref){
   d.alternative=ref.merchant+' · tham khảo đang chào bán tại Mỹ';
   d.alternativeUrl=ref.url;d.alternativeDate=today();
  }
  const data=Array.isArray(handoff.links)?handoff.links.slice(0,3):[];
  const seen=new Set();
  for(const link of data){
   const url=Core.reference(link);if(!url||seen.has(url)||!/^https:\/\/(?:lifehacks|diy)\.stackexchange\.com\/questions\/\d+$/.test(url))continue;
   seen.add(url);d.observations.push({kind:'signal',date:today(),url,note:'Tín hiệu từ Radar, chưa đọc xác nhận.'});
  }
  addSocialObservations(d,handoff.socialObservations??handoff.socialLinks);
 }
 fill({id:crypto.randomUUID(),revision:0,data:d},Core.validDiscoverySource(handoff?.source)?handoff.source:null);
 if(handoff||example){dirty=true;updateHandoffLinks();}
 status(example?'Đã mở hồ sơ thật chưa lưu. Chưa có giá giao từng đơn hay mẫu đã thử.':
  fromCatalog?'Hồ sơ nháp từ danh mục Google. Ghi vấn đề cụ thể cần kiểm chứng trước khi chọn mẫu.':
  handoff?'Đã chuyển gợi ý thô. Đọc nguồn trước khi nâng nhãn.':'Hồ sơ mới chưa lưu.');fields.get('title').focus();
}
function openSourcedDraft(fromDiscovery){
 const key=fromDiscovery?Core.discoveryHandoffKey:Core.plannerIdeaHandoffKey;
 const error=fromDiscovery?'invalid_discovery_evidence':'invalid_planner_evidence';
 try{
  const raw=sessionStorage.getItem(key);
  sessionStorage.removeItem(key);
  const payload=JSON.parse(raw);
  let draft,source=null;
  if(fromDiscovery){
   const {socialObservations,socialLinks,...evidence}=payload;
   ({draft,source}=Core.readDiscoveryDraftHandoff(evidence,today()));
   addSocialObservations(draft,socialObservations??socialLinks);
  }
  else{
   const idea=Core.plannerEvidence(payload,today());
   if(!idea)throw Error(error);
   draft={...Core.defaults(),title:idea.keyword.slice(0,100),keyword:idea.keyword.length<=80?idea.keyword:idea.query,plannerEvidence:idea};
  }
  fill({id:crypto.randomUUID(),revision:0,data:draft},source);
  dirty=true;
  updateHandoffLinks();
  if(!fromDiscovery){
   plannerIntake={idea:draft.plannerEvidence,version,selected:null};
   $('op-planner-intake-status').textContent='';
   renderPlannerMatches();
  }
  status('Đã điền hồ sơ nháp từ '+(fromDiscovery?'Discovery':'Keyword Planner')+'. Bổ sung vấn đề cần kiểm chứng rồi lưu hồ sơ.');
  fields.get('title').focus();
 }catch{
  history.replaceState(null,'',location.pathname+location.search);
  status(notices[error]);
 }
}
$('op-new').addEventListener('click',()=>fresh());
$('op-cadia').addEventListener('click',()=>fresh(null,true));
$('op-keep-draft').addEventListener('click',keepDraft);
$('op-kept-open').addEventListener('click',()=>void restoreKeptDraft());
$('op-kept-copy').addEventListener('click',()=>void restoreKeptDraft(true));
$('op-kept-discard').addEventListener('click',()=>{
 if(window.confirm('Bỏ bản nháp đã giữ trong tab này?')&&!clearKeptDraft())draftNotice('Chưa bỏ được bản nháp. Thử lại trong tab này.');
});
comparePanel.addEventListener('toggle',async()=>{
 const run=compareFromLibrary;compareFromLibrary=false;
 if(comparePanel.open&&await loadCompareCases()&&run&&comparePanel.open)await compareCases();
});
$('op-library-compare-run').addEventListener('click',()=>void openLibraryComparison());
$('op-compare-reload').addEventListener('click',()=>void loadCompareCases());
$('op-compare-run').addEventListener('click',()=>void compareCases());
for(const [index,slot] of compareSlots.entries())slot.addEventListener('change',()=>{
 const next=comparePicks.slice();
 next[index]=compareRows?.find(c=>c.id===slot.value)??comparePicks.find(c=>c?.id===slot.value)??null;
 setComparePicks(next);
});
$('op-archive').addEventListener('click',()=>void changeArchive(true));
$('op-restore').addEventListener('click',()=>void changeArchive(false));
$('op-view-active').addEventListener('click',()=>{changeLibrary(false);void refresh();});
$('op-view-archived').addEventListener('click',()=>{changeLibrary(true);void refresh();});
$('op-list-more').addEventListener('click',()=>void refresh(true));
$('op-library-search').addEventListener('submit',e=>{e.preventDefault();searchLibrary($('op-library-query').value);});
$('op-library-clear').addEventListener('click',()=>{searchLibrary('');$('op-library-query').focus();});
$('op-planner-remove').addEventListener('click',()=>{
 plannerEvidence=null;plannerIntake=null;plannerSavedLookup=null;renderPlannerMatches();renderPlannerEvidence();changed();fields.get('keyword').focus();
});
$('op-planner-saved-find').addEventListener('click',()=>void findSavedPlannerReports());
$('op-discovery-remove').addEventListener('click',()=>{discoveryEvidence=null;discoveryDraftSource=null;closeDiscoveryUpdate();renderDiscoveryEvidence();changed();fields.get('keyword').focus();});
$('op-discovery-saved-find').addEventListener('click',()=>void findSavedDiscoveryWorkspaces());
$('op-retail-add').addEventListener('click',()=>addRetail());
$('op-supplier-request').addEventListener('click',()=>{
 SupplierRequest.open({product:fields.get('keyword').value.trim()||fields.get('title').value,
  specification:fields.get('variantSpec').value,zip:costFields.get('zip').value});
});
$('op-supplier-add').addEventListener('click',()=>{
 addSupplierQuote({variantSpec:fields.get('variantSpec').value,zip:costFields.get('zip').value});
 changed();
});
$('op-bulk-add').addEventListener('click',()=>{
 if($('op-bulk').children.length>=5){status('Tối đa 5 bậc giá sỉ.');return;}
 addBulk();changed();
});
$('op-observation-add').addEventListener('click',()=>{
 if($('op-observations').children.length>=10){status('Tối đa 10 nguồn cho một hồ sơ.');return;}
 addObservation();changed();
});
form.addEventListener('input',e=>{
 const field=e.target.dataset.field;
 if(field==='keyword'&&plannerEvidence)renderPlannerEvidence();
 if(field==='keyword'&&discoveryEvidence)renderDiscoveryEvidence();
 if(quoteFields.has(field)||directCostFields.has(e.target.dataset.cost))costFields.get('confirmed').checked=false;
 if(Core.scopeKeys.includes(field)&&fields.get('observed').value!==''){
  confirmMeasure.checked=false;
  for(const k of testedFields)fields.get(k).value='';
  changed();status('Nguồn, cấu hình hoặc tiêu chí đã đổi. Mẫu cũ được giữ trong lịch sử, không dùng để đánh giá bản đang sửa.');
 }else{
  if(testedFields.includes(field))confirmMeasure.checked=false;
  changed();
 }
});
window.addEventListener('beforeunload',e=>{if((dirty&&keptVersion!==version)||sampleReason.value.trim()){e.preventDefault();e.returnValue='';}});
$('op-reload').addEventListener('click',()=>{if(current?.revision)open(current.id);});
form.addEventListener('submit',async e=>{
 e.preventDefault();if(busy||!current||current.archivedAt)return;
 let data;try{data=Core.profile(values(),today());}catch(err){status(notices[err.message]??'Hồ sơ chưa hợp lệ.');return;}
 const {id,revision}=current, savedHistory=current.history??[];
 const discoverySource=discoveryDraftSource&&discoveryDraftSource!==current.discoverySource?discoveryDraftSource:undefined;
 const ticket=version;lock(true);
 try{
  const saved=await req('/'+id,'PUT',{revision,data,recordMeasurement:confirmMeasure.checked,discoverySource});
  if(ticket!==version)return;
  if(keptEditor===id)clearKeptDraft();
  changeLibrary(false);
  fill({...saved,history:[{revision:saved.revision,updatedAt:saved.updatedAt,assessment:saved.assessment},...savedHistory].slice(0,12)});
  status('Đã lưu bản '+saved.revision+' · '+labels[saved.assessment.state]+'.'+
   (discoverySource&&!saved.discoverySource?' Chưa xác minh được liên kết phiên Discovery nguồn.':''));
  if($('op-sample-decision').open)void loadSampleDecision();
  await refresh();
 }catch(err){status(notices[err.message]??'Chưa lưu được. Bản đang nhập vẫn còn.',['revision_conflict','case_archived'].includes(err.message)&&revision>0);}
 finally{lock(false);}
});
$('op-export').addEventListener('click',()=>{
 if(!current)return;
 let data;try{data=Core.profile(values(),today());}catch(err){status(notices[err.message]??'Chưa xuất được.');return;}
 const a=Core.review(data,today(),confirmMeasure.checked?Core.bindMeasurement(data):current.sampleBasis);
 const documentData={date:today(),market:'US',state:labels[a.state],revision:dirty||!current.revision?null:current.revision,archivedAt:current.archivedAt??null,
  title:data.title,segment:data.segment,problem:data.problem,alternative:data.alternative,gap:data.gap,hypothesis:data.hypothesis,
  plannerEvidence:data.plannerEvidence,plannerHistory:current.plannerHistory??[],discoveryEvidence:data.discoveryEvidence,
  discoveryHistory:current.discoveryHistory??[],
  retailComparisons:data.retailComparisons,supplierQuotes:data.supplierQuotes.map(({proof,...quote})=>quote),
  test:{metric:data.metric,unit:data.unit,direction:data.direction,target:data.target,protocol:data.protocol,observed:data.observed,resultDate:data.resultDate},
  testedScope:a.tested,
  next:[...new Set([...a.stop,...a.reviewBar,...a.next,...a.notes])].map(k=>items[k]),economics:a.economics,
  offer:a.offer,offerCosts:{...data.offerCosts,proof:undefined},pricingSource:data.quoteUrl,
  sourceReferences:data.observations.map(o=>({kind:o.kind,date:o.date,url:o.url})),statusNote:data.pauseNote,
  note:'Tóm tắt công việc nội bộ, không xác nhận sức mua hoặc tự phát hành.'};
 const href=URL.createObjectURL(new Blob([JSON.stringify(documentData,null,2)+'\n'],{type:'application/json;charset=utf-8'}));
 const link=el('a');link.href=href;link.download='onelab-opportunity-review.json';document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(href),1000);
});
async function init(){
 renderKeptDraft();
 const fromDiscovery=location.hash==='#discovery';
 if(location.hash==='#discovery-update'){
  try{
   const raw=sessionStorage.getItem(Core.discoveryHandoffKey);
   sessionStorage.removeItem(Core.discoveryHandoffKey);
   const {id,evidence,source}=Core.readDiscoveryUpdate(JSON.parse(raw),today());
   history.replaceState(null,'',location.pathname+location.search+'#case='+id);
   await readCase(id,evidence,source);
  }catch{
   history.replaceState(null,'',location.pathname+location.search);
   status(notices.invalid_discovery_evidence);
   await refresh();
  }
  return;
 }
 if(location.hash==='#op-sample-decision'){
  const panel=$('op-sample-decision');
  panel.open=true;
  panel.focus();
 }
 if(fromDiscovery||location.hash==='#planner-idea'){openSourcedDraft(fromDiscovery);await refresh();return;}
 let h;
 const fromCatalog=location.hash==='#catalog';
 if(fromCatalog||location.hash==='#radar')try{
  const store='onelab.opportunity-handoff.v1';h=JSON.parse(sessionStorage.getItem(store)||'null');sessionStorage.removeItem(store);
  history.replaceState(null,'',location.pathname);
 }catch{/* start empty */}
 if(h&&typeof h==='object')fresh(h,false,fromCatalog);
 const fragment=new URLSearchParams(location.hash.slice(1)),id=fragment.get('case');
 if(Core.validId(id)){
  await readCase(id);
  const revision=fragment.get('discoveryRevision');
  if(current?.id===id&&/^[1-9]\d{0,15}$/.test(revision??'')){
   const source=fragment.get('discoverySource');
   const historical=current.discoveryHistory?.find(item=>String(item.revision)===revision&&(!source||item.discoverySource?.id===source));
   const currentSource=fragment.get('discovery')==='current'&&source===current.discoverySource?.id;
   const link=new URLSearchParams({case:id,discoveryRevision:revision});
   if(source)link.set('discoverySource',source);
   if(fragment.get('discovery')==='current')link.set('discovery','current');
   history.replaceState(null,'',location.pathname+location.search+'#'+link);
   if(historical){
    $('op-discovery-history').open=true;
    const heading=$('op-discovery-revision-'+revision).querySelector('h4');
    heading.tabIndex=-1;heading.focus();
   }else if(currentSource){
    $(discoveryEvidence?'op-discovery-heading':'op-discovery-draft-source-link').focus();
   }else{
    status('Không còn tìm thấy bản Discovery được liên kết. Đang hiển thị hồ sơ mới nhất.');
   }
  }
 }
 else await refresh();
}
void init();
})();

/* User-controlled local handoff; no Google session, upload, or persisted folder access. */
((root)=>{
'use strict';
const fName=/^(?:keyword[ _-]+(?:stats?|planner|historical|ideas?)|(?:số liệu thống kê từ khoá|số liệu thống kê từ khóa|thống kê từ khoá|thống kê từ khóa|từ khoá|từ khóa))(?=\b|[ _.-])/iu;
const boundedSize=1200000, maxTerms=60;
const normalize=s=>String(s??'').normalize('NFC').trim().toLowerCase().replace(/\s+/g,' ');
function terms(s){
 const unique=new Set();
 for(const p of String(s??'').slice(0,6000).split(/[\n,;]+/)){
  const k=normalize(p).replace(/’/g,"'");
  if(/^[a-z][a-z0-9 '-]{1,79}$/.test(k)&&!/(?:\d[ '-]?){8}|\b(?:password|secret|token|apikey)\b/i.test(k))unique.add(k);
  if(unique.size===maxTerms)break;
 }
 return [...unique];
}
function isCandidate(name){
 return typeof name==='string'&&name.length<=180&&/\.(csv|tsv)$/i.test(name)&&fName.test(name.normalize('NFC'));
}
function matchRows(report,batch){
 const map=new Map((report?.rows??[]).filter(r=>r?.keyword).map(r=>[normalize(r.keyword),r]));
 return batch.map(keyword=>{
  const row=map.get(keyword);
  if(!row)return {keyword,status:'unmatched'};
  if(row.volumeRange)return {keyword,status:'range',range:row.volumeRange};
  if(row.volume===0)return {keyword,status:'zero',volume:0};
  if(Number.isFinite(row.volume)&&row.volume>0)return {keyword,status:'value',volume:row.volume};
  return {keyword,status:'missing'};
 });
}
function scope(confirmed,start,end,today){
 const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 return confirmed&&day(start)&&day(end)&&day(today)&&start<=end&&end<=today?'confirmed_by_user':'unknown';
}
async function folderEntries(handle){
 const rows=new Map();let visited=0;
 for await(const entry of handle.values()){
  if(++visited>60)throw Error('Thư mục có quá nhiều mục. Hãy chọn một thư mục riêng, trống cho báo cáo.');
  if(entry.kind!=='file'||!isCandidate(entry.name))continue;
  const file=await entry.getFile().catch(()=>null);
  if(file)rows.set(entry.name,{file,signature:file.size+':'+file.lastModified});
 }
 return rows;
}
if(typeof module!=='undefined'){module.exports={terms,isCandidate,matchRows,scope,folderEntries};return;}
const $=id=>document.getElementById(id),panel=$('planner-inbox');if(!panel)return;
const input=$('planner-batch'),state=$('planner-inbox-status'),list=$('planner-batch-result'),fmt=new Intl.NumberFormat('vi-VN');
const useReport=$('planner-batch-discover'),useVariant=$('planner-batch-variant'),useVariants=$('planner-batch-variants');
let watch=null, active=null, displayed=null,ticket=0;
const normalStatus=m=>{state.textContent=m;};
function currentReport(){
 const runAt=new Date().toISOString().slice(0,10),startDate=$('planner-batch-from').value,endDate=$('planner-batch-to').value;
 return {provider:'planner_csv',platform:'google',market:'US',runAt,startDate,endDate,
  scope:scope($('planner-batch-us').checked,startDate,endDate,runAt),values:matchRows(displayed,terms(input.value))};
}
function csvRows(values){
 return values.filter(item=>item.status!=='unmatched').map(item=>({keyword:item.keyword,
  volume:Number.isSafeInteger(item.volume)?item.volume:null,...(item.range?{volumeRange:item.range}:{})}));
}
function variantBatch(write=false){
 if(!displayed)return [];
 const {values,...report}=currentReport();
 const rows=csvRows(values);
 if(report.scope!=='confirmed_by_user'||!rows.length)return [];
 return root.OneLabDiscovery.variantPlannerCsvBatch({...report,rows},write);
}
function updateBatchReview(){
 let plan=[];
 try{plan=variantBatch();}catch(e){normalStatus(e.message);}
 const labels={apply:'Sẽ lưu dòng khớp',same:'Đã có cùng báo cáo',older:'Giữ kỳ mới hơn đã lưu',
  missing:'Lượt này chưa có số, giữ số đã lưu',unmatched:'Tệp chưa có đúng cụm'};
 $('planner-batch-variants-review').hidden=useVariants.hidden=!plan.length;
 useVariants.disabled=!plan.some(row=>row.status==='apply');
 $('planner-batch-variants-rows').replaceChildren(...plan.map(({name,status})=>{
  const item=document.createElement('li');item.textContent=name+' · '+labels[status];return item;
 }));
}
function cell(tr,tag,t){const e=document.createElement(tag);e.textContent=t;tr.append(e);return e;}
function updateVariantButton(){
 const variant=root.OneLabDiscovery.selectedVariant();
 useVariant.hidden=!variant||!displayed;
 if(useVariant.hidden){useVariant.disabled=true;return;}
 const {scope,values}=currentReport();
 useVariant.disabled=scope!=='confirmed_by_user'||!values.some(item=>item.status!=='unmatched'&&
  root.OpportunityCore.sameKeyword(item.keyword,variant.name));
}
function render(){
 list.replaceChildren();$('planner-batch-handoff').hidden=!displayed;updateVariantButton();updateBatchReview();if(!displayed)return;
 const {startDate,endDate,scope:reportScope,values}=currentReport();
 const verified=reportScope==='confirmed_by_user';
 useReport.disabled=!verified||!values.some(item=>item.status!=='unmatched');
 const p=document.createElement('p');
 p.textContent=verified?'US · chỉ Google · '+startDate+' đến '+endDate+' (theo xác nhận của anh).':
  'Chưa xác nhận phạm vi Mỹ và kỳ báo cáo. Chỉ xem trước, không dùng để xếp hạng sản phẩm.';
 const table=document.createElement('table'),head=document.createElement('thead'),body=document.createElement('tbody'),tr=document.createElement('tr');
 cell(tr,'th','Cụm từ').scope='col';cell(tr,'th','Lượt tìm trung bình / tháng').scope='col';head.append(tr);
 for(const item of values){
  const line=document.createElement('tr');cell(line,'th',item.keyword).scope='row';
  cell(line,'td',item.status==='unmatched'?'Không có đúng cụm trong tệp':item.status==='missing'?'Google không báo số':
   item.status==='range'?fmt.format(item.range.lower)+'–'+fmt.format(item.range.upper)+' (khoảng)':fmt.format(item.volume));
  body.append(line);
 }
 const foot=document.createElement('p');foot.textContent='Ghép đúng cụm, không cộng biến thể và không xem ô thiếu là 0. Đây là số lượt tìm ước tính, không phải số đơn.';
 if(values.some(item=>item.status==='value'&&!Number.isSafeInteger(item.volume)))
  foot.textContent+=' Shortlist giữ cụm từ nhưng không dùng giá trị lượt tìm lẻ.';
 table.append(head,body);list.append(p,table,foot);
}
useReport.addEventListener('click',()=>{
 if(!displayed||useReport.disabled)return;
 const {values,...report}=currentReport();
 const rows=csvRows(values);
 try{root.OneLabDiscovery.usePlannerCsv({...report,rows});}
 catch(e){normalStatus(e.message);}
});
useVariant.addEventListener('click',()=>{
 if(!displayed||useVariant.disabled)return;
 const variant=root.OneLabDiscovery.selectedVariant();
 if(!variant)return;
 const {values,...report}=currentReport();
 const exact=values.find(item=>item.status!=='unmatched'&&root.OpportunityCore.sameKeyword(item.keyword,variant.name));
 if(!exact)return;
 try{
  root.OneLabDiscovery.saveVariantPlanner(variant.id,{...report,rows:[{keyword:exact.keyword,
   volume:Number.isSafeInteger(exact.volume)?exact.volume:null,...(exact.range?{volumeRange:exact.range}:{})}]},report.runAt);
  normalStatus('Đã gắn đúng dòng CSV với biến thể.');
 }catch(e){normalStatus(e.message);}
});
useVariants.addEventListener('click',()=>{
 if(useVariants.disabled)return;
 try{
  const updated=variantBatch(true).filter(row=>row.status==='apply').length;
  normalStatus('Đã gắn CSV cho '+updated+' biến thể trong phiên. Lưu phiên để mở lại.');
 }catch(e){normalStatus(e.message);}
});
document.addEventListener('discovery-variant-change',()=>{updateVariantButton();updateBatchReview();});
function setBatch(values){
 stop();clearReport();input.value=terms(values.join('\n')).join('\n');panel.open=true;
 if(!input.value)normalStatus('Có thể tự nhập cụm từ tiếng Anh.');
}
root.OneLabPlannerInbox={setBatch};
function clearReport(){
 ticket++;displayed=null;$('planner-batch-us').checked=false;$('planner-batch-from').value='';$('planner-batch-to').value='';render();
}
function stop(message){
 if(watch){clearInterval(watch.timer);watch=null;}
 $('planner-watch-stop').hidden=true;
 if(message)normalStatus(message);
}
async function fromFile(file){
 if(!/\.(csv|tsv)$/i.test(file.name)||!file.size||file.size>boundedSize)throw Error('Chỉ nhận CSV/TSV dưới 1,2 MB.');
 return root.OneLabPlanner.imported(root.OneLabPlanner.csvText(await file.arrayBuffer()),'planner_csv',false,'google');
}
async function manual(file){
 if(!file)return;
 stop();clearReport();const n=ticket;
 try{const d=await fromFile(file);if(n!==ticket)return;displayed=d;render();normalStatus('Đã đọc báo cáo tại chỗ. Xác nhận thị trường và kỳ đo ở dưới.');}
 catch(e){if(n===ticket)normalStatus(e.message);}
}
$('planner-batch-copy').addEventListener('click',async()=>{
 const ks=terms(input.value);if(!ks.length){normalStatus('Nhập ít nhất một cụm tiếng Anh.');return;}
 try{await navigator.clipboard.writeText(ks.join('\n'));normalStatus('Đã sao chép '+ks.length+' cụm. Mở Keyword Planner, dán một lần.');}
 catch{input.focus();input.select();normalStatus('Đã chọn nội dung. Nhấn Ctrl+C để sao chép.');}
});
$('planner-batch-file').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';void manual(f);});
const drop=$('planner-batch-drop');
drop.addEventListener('dragover',e=>{if(e.dataTransfer?.types?.includes('Files'))e.preventDefault();});
drop.addEventListener('drop',e=>{e.preventDefault();if(e.dataTransfer?.files?.length!==1){normalStatus('Chọn đúng một tệp báo cáo.');return;}void manual(e.dataTransfer.files[0]);});
input.addEventListener('input',()=>{stop();clearReport();normalStatus('Danh sách đã đổi. Chọn báo cáo tương ứng.');});
for(const id of ['planner-batch-us','planner-batch-from','planner-batch-to'])$(id).addEventListener('input',render);
$('planner-watch-stop').addEventListener('click',()=>stop('Đã ngừng đọc thư mục.'));
async function scan(w){
 if(watch!==w||w.busy)return;
 if(Date.now()>=w.until){stop('Đã hết 10 phút theo dõi. Chọn tệp hoặc chọn lại thư mục.');return;}
 w.busy=true;
 try{
  const found=await folderEntries(w.handle);if(watch!==w)return;
  const good=[];
  for(const [key,{file,signature}] of found){
   if(w.base.get(key)===signature||w.read.get(key)===signature)continue;
   if(w.read.size>=10&&!w.read.has(key)){stop('Có quá nhiều báo cáo mới. Chọn đúng một tệp để tránh đọc nhầm.');return;}
   w.read.set(key,signature);
   try{const report=await fromFile(file);if(watch!==w)return;
    if(matchRows(report,w.batch).some(x=>x.status!=='unmatched'))good.push(report);
   }catch{/* Unrelated, incomplete or irregular; a changed signature can retry. */}
  }
  if(good.length>1){stop('Có nhiều báo cáo phù hợp. Chọn đúng một tệp bên dưới.');return;}
  if(good.length===1){displayed=good[0];stop('Đã nhận báo cáo mới từ thư mục. Xác nhận thị trường và kỳ đo ở dưới.');render();}
 }catch(e){if(watch===w)stop(e?.message||'Không đọc được thư mục đã chọn.');}
 finally{w.busy=false;}
}
const pick=$('planner-watch');
pick.disabled=typeof root.showDirectoryPicker!=='function'||root.top!==root.self;
if(pick.disabled)normalStatus('Theo dõi thư mục cần mở trang OneLab riêng trong Chrome hoặc Edge hỗ trợ. Vẫn có thể chọn hoặc thả tệp ở đây.');
pick.addEventListener('click',async()=>{
 const batch=terms(input.value);
 if(!batch.length){normalStatus('Hãy nhập từ khóa trước khi chọn thư mục.');return;}
 if(active)return;
 stop();clearReport();const n=ticket;active=true;pick.disabled=true;
 try{
  const handle=await root.showDirectoryPicker({mode:'read'});
  if(n!==ticket)return;
  const base=await folderEntries(handle);
  if(n!==ticket)return;
  const w={handle,batch,base:new Map([...base].map(([key,row])=>[key,row.signature])),read:new Map(),until:Date.now()+600000,busy:false};
  watch=w;w.timer=setInterval(()=>void scan(w),3500);
  $('planner-watch-stop').hidden=false;
  normalStatus('Đang đợi tệp mới trong thư mục đã chọn (tối đa 10 phút). Hãy lưu báo cáo từ Google Ads vào đó.');
 }catch(e){if(n===ticket)normalStatus(e.name==='AbortError'?'Chưa cấp quyền thư mục. Có thể thả hoặc chọn tệp.':e.message);}
 finally{active=false;pick.disabled=false;}
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&watch)void scan(watch);});
root.addEventListener('pagehide',()=>stop());
})(globalThis);

/* OneLab Discovery workflow. All live requests are explicit and bounded. */
(function(root){
'use strict';
const SETUPS=[
 {id:'dataforseo_ideas',label:'DataForSEO · Google US',job:'Lấy ý tưởng liên quan và xu hướng/volume khi có.',paid:true},
 {id:'keywordtool',label:'KeywordTool.io · Amazon US',job:'Gợi ý từ nền tảng mua sắm; không đo đơn Amazon.',paid:true}
];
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
const LIMIT_ROWS=40;
const clean=(s,n=160)=>typeof s==='string'?s.replace(/\s+/g,' ').trim().slice(0,n):'';
const keyText=s=>clean(s,300).toLowerCase();
function validSeed(value){
 const s=String(value??'').replace(/\s+/g,' ').trim();
 if(!/^[A-Za-z0-9][A-Za-z0-9 '-]{1,79}$/.test(s)||!/[a-z]/i.test(s)||s.split(' ').length>10||
    /(?:gh[pousr]_|github_pat_|shpat_|ya29\.|sk-[a-z0-9]{12,}|(?:\D*\d){9})/i.test(s))return '';
 return s;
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
function hostReport(raw,job){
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
 for(const report of reports){
  const allowedRows=(report.rows??[]).filter(x=>keys.has(keyText(x.keyword)));
  for(const x of allowedRows.slice(0,20)){
   const keyword=clean(x.keyword,150);
   if(!keyword)continue;
   const note=report.market+' · '+clean(report.platform||'không ghi nền tảng',50)+' · '+
    (report.provider==='keywordio_observation'?'Gợi ý quan sát, không có số volume.':'Gợi ý/ước tính từ nguồn; không phải đơn bán.');
   rows.push({keyword,provider:report.provider,runAt:report.runAt??runAt,note,market:report.market,platform:report.platform??null,
     ...(Number.isFinite(x.volume)&&x.volume>=0?{volume:x.volume}:{})});
   if(rows.length===100)break;
  }
  if(rows.length===100)break;
 }
 return {schema:'onelab-keywords/v1',runAt,rows};
}
if(typeof module!=='undefined'){module.exports={validSeed,buildPlan,hostReport,listingRows,marketingPayload};return;}
const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cur=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const state={flags:{},topic:'',reports:[],manual:[],runLog:[],mode:'',output:null,chosen:null,plan:[],busy:false,ebay:null,ebayTimer:null};
const display=code=>ERROR[code]||'Không đọc được nguồn. Dữ liệu từ các nguồn khác vẫn giữ nguyên.';
function alert(s){$('notice').textContent=s||'';}
async function request(path,data,timeout=48000){
 const controller=new AbortController();
 const limit=setTimeout(()=>controller.abort(),timeout);
 try{
  const res=await fetch(path,{method:data?'POST':'GET',credentials:'same-origin',cache:'no-store',signal:controller.signal,
   ...(data?{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
  let json;try{json=await res.json();}catch{throw Error('Máy chủ không trả JSON.');}
  if(!res.ok)throw Error(display(json?.error));return json;
 }catch(e){if(e.name==='AbortError')throw Error(ERROR.provider_timeout);throw e;}
 finally{clearTimeout(limit);}
}
function providersUI(){
 $('providers').innerHTML=[...SETUPS,{id:'ebay_browse',label:'eBay US · listing',job:'Đối chiếu sản phẩm đang được chào bán, không phải giao dịch đã bán.'}]
 .map(x=>'<div class="provider-line"><strong>'+esc(x.label)+' · '+(state.flags[x.id]?'đã cấu hình':'chưa kết nối')+'</strong>'+esc(x.job)+'</div>').join('');
}
async function checkProviders(){
 try{const x=await request('./api/research/capabilities',null,10000);for(const id of [...SETUPS.map(x=>x.id),'ebay_browse'])state.flags[id]=x[id]===true;}
 catch{alert('Chưa xác minh được nguồn trực tiếp. Có thể thử hồ sơ craft US mà không gọi API.');}
 providersUI();
}
function checkedJobs(){
 return state.plan.filter(x=>x.enabled&&$('policy-'+x.id)?.checked);
}
function planButtons(){
 $('run').disabled=state.busy||!$('approve').checked||!checkedJobs().length;
}
function resetPlan(){
 $('approve').checked=false;$('request-plan').hidden=true;state.plan=[];
 planButtons();
}
function prepare(){
 const seed=validSeed($('seed').value);
 if(!seed){alert('Nhập 2–80 ký tự tiếng Anh, tối đa 10 từ, không đưa thông tin cá nhân hay khóa truy cập.');return;}
 state.plan=buildPlan(seed,state.flags);
 $('plan-rows').innerHTML=state.plan.map(x=>'<div class="disc-plan-row"><label class="check"><input type="checkbox" id="policy-'+x.id+'" '+(x.enabled?'checked':'disabled')+'><span><b>'+esc(x.label)+'</b> · '+(x.enabled?'1 lượt trả phí/credit':'chưa kết nối')+'<br>'+esc(x.job)+' Từ khóa: '+esc(seed)+'</span></label></div>').join('');
 for(const j of state.plan)$('policy-'+j.id).addEventListener('change',()=>{$('approve').checked=false;planButtons();});
 $('request-plan').hidden=false;$('approve').checked=false;planButtons();
 alert(checkedJobs().length?'Kiểm tra các lượt gọi và khoản phí của nhà cung cấp trước khi xác nhận.':'Chưa có nguồn trực tiếp để chạy. Hồ sơ ví dụ không yêu cầu khóa.');
}
function calc(){
 const engine=root.DiscoveryEngine;
 if(!engine?.discover){alert('Không tải được bộ sàng lọc sản phẩm.');return;}
 state.output=engine.discover({topic:state.topic,market:'US',asOf:new Date().toISOString().slice(0,10),
  reports:state.reports,listings:[],manual:state.manual});
 render();
}
function chosen(){return state.output?.candidates.find(x=>x.id===state.chosen);}
function chips(values){return (Array.isArray(values)?values:[]).slice(0,7).map(x=>'<li>'+esc(x)+'</li>').join('');}
function render(){
 const out=state.output;
 if(!out)return;
 $('results').hidden=false;
 $('results-meta').textContent=(state.mode==='sample'?'Hồ sơ quan sát thử · không có volume/đơn':'Lượt tra cứu · chưa xác nhận sản phẩm thắng')+' · '+state.topic+' · '+out.candidates.length+' ứng viên';
 $('runs').innerHTML=state.runLog.length?'<details><summary>Trạng thái lượt gọi nguồn</summary><ul>'+state.runLog.map(x=>'<li>'+esc(x.label)+' · '+esc(x.result)+'</li>').join('')+'</ul></details>':'';
 $('warnings').innerHTML=out.warnings?.length?'<ul>'+chips(out.warnings)+'</ul>':'';
 const html=out.candidates.slice(0,24).map(c=>'<article class="disc-card"><span class="tag '+(c.observed?'green':'amber')+'">'+esc(c.stageLabel)+'</span><h3>'+esc(c.name)+'</h3>'+
  '<p class="quiet">Ưu tiên nghiên cứu: '+esc(c.score)+'/100 · không phải xác suất bán được.</p><ul>'+chips(c.why)+'</ul>'+
  '<details><summary>Cần thêm bằng chứng gì?</summary><ul>'+chips(c.missing)+'</ul>'+
  '<ul>'+((c.breakdown??[]).slice(0,9)).map(b=>'<li>'+esc(b.label)+': '+esc(b.points)+'/'+esc(b.max)+' · '+esc(b.why)+'</li>').join('')+'</ul></details>'+
  '<p><b>Bước tiếp:</b> '+esc(c.next)+'</p><button type="button" class="'+(c.id===state.chosen?'primary':'soft')+'" data-candidate="'+esc(c.id)+'">'+(c.id===state.chosen?'Đang kiểm chứng':'Chọn để kiểm chứng')+'</button></article>');
 $('candidates').innerHTML=html.length?'<div class="disc-cards">'+html.join('')+'</div>':'<p>Chưa đủ bằng chứng để đề xuất sản phẩm. Hãy thử một seed về vấn đề cụ thể hơn.</p>';
 $('rejected').innerHTML=out.rejected?.length?'<details><summary>Những cụm không dùng để suy ra sản phẩm</summary><ul>'+out.rejected.slice(0,12).map(x=>'<li>'+esc(x.text)+' · '+esc(x.reason)+'</li>').join('')+'</ul></details>':'';
 $('save').disabled=!out.candidates.length;
 const c=chosen();$('evidence').hidden=!c;
 if(c){
  $('picked').textContent=c.name+' · '+c.stageLabel;
  const payload=marketingPayload(c,state.reports);
  $('marketing').disabled=!payload.rows.length||state.busy;
  $('lookup').disabled=!state.flags.ebay_browse||state.busy||!validSeed(c.name);
  const list=state.ebay;
  const ls=list&&list.candidateId===c.id&&list.expires>Date.now()?list.rows:[];
  $('listing').innerHTML=ls.length?'<h3>Listing tham khảo trên eBay</h3><p class="quiet">Đọc lúc '+esc(list.runAt)+' UTC. Không dùng listing này để xếp hạng, không lưu vào hồ sơ.</p><div class="disc-listing">'+ls.map(x=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(safeURL(x.url))+'">'+esc(x.title)+' · '+esc(cur.format(x.price))+'</a>').join('')+'</div>':'<p class="quiet">Chưa có tham khảo eBay cho ứng viên này. Nếu nguồn chưa kết nối, nút tra cứu bị tắt.</p>';
  $('manual-panel').hidden=state.mode==='sample';
  $('manual-count').textContent=state.manual.filter(x=>x.candidateId===c.id).length+' bằng chứng do người dùng ghi, không phải xác thực API.';
 }else $('manual-panel').hidden=true;
}
function resetRun(topic,mode){
 clearTimeout(state.ebayTimer);state.ebay=null;state.topic=topic;state.mode=mode;state.reports=[];state.manual=[];state.runLog=[];state.chosen=null;state.output=null;
 $('results').hidden=true;$('evidence').hidden=true;$('manual-panel').hidden=true;
}
function busy(value){
 state.busy=value;
 $('plan').disabled=value;$('example').disabled=value;$('seed').disabled=value;
 planButtons();if(state.output)render();
}
async function run(){
 const jobs=checkedJobs();
 if(!jobs.length||!$('approve').checked||state.busy)return;
 if(state.reports.length&&!confirm('Lượt mới thay nội dung phiên hiện tại. Nếu cần giữ, tải hồ sơ JSON trước. Tiếp tục?'))return;
 $('approve').checked=false;
 const topic=jobs[0].query.keyword;resetRun(topic,'live');busy(true);
 alert('Đang chạy '+jobs.length+' lượt đã xác nhận. Không tự gọi thêm nguồn.');
 try{
  await Promise.all(jobs.map(async j=>{
   try{
    const data=await request('./api/research/query',{...j.query,acknowledgePaid:true});
    const report=hostReport(data,j);state.reports.push(report);
    const cost=Number.isFinite(report.costUsd)?' · '+cur.format(report.costUsd):'';
    state.runLog.push({label:j.label,result:report.rows.length+' dòng'+cost});
   }catch(e){state.runLog.push({label:j.label,result:e.message});}
  }));
  state.reports.sort((a,b)=>jobs.findIndex(x=>x.id===a.provider)-jobs.findIndex(x=>x.id===b.provider));
  calc();
  alert(state.reports.length?'Đã sàng lọc từ dữ liệu nhận được. Nguồn lỗi không được thay bằng số mẫu.':'Không nguồn nào trả được dữ liệu. Mở trạng thái lượt gọi xem chi tiết.');
 }catch(e){alert(e.message);}
 finally{busy(false);}
}
async function example(){
 if(state.busy)return;
 if(state.reports.length&&!confirm('Ví dụ sẽ thay nội dung phiên hiện tại. Nếu cần giữ, tải hồ sơ JSON trước. Tiếp tục?'))return;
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
function transfer(){
 const c=chosen();if(!c)return;
 const data=marketingPayload(c,state.reports);
 if(!data.rows.length){alert('Chưa có keyword quan sát đủ cụ thể để chuyển sang góc bán.');return;}
 try{sessionStorage.setItem('onelab.keyword-handoff.v1',JSON.stringify(data));location.assign('./marketing-lab.html#keyword-handoff');}
 catch{alert('Trình duyệt chặn chuyển dữ liệu trong tab. Tải hồ sơ JSON hoặc chọn keyword trong Keyword Lab.');}
}
function download(){
 if(!state.output)return;
 const payload={schema:'onelab-discovery/v1',mode:state.mode,market:'US',topic:state.topic,selected:state.chosen,
  note:'Priority for research, not a winner prediction. Owner evidence is self-attested.',
  reports:state.reports,result:state.output,manual:state.manual};
 const u=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)+'\n'],{type:'application/json'}));
 const a=document.createElement('a');a.href=u;a.download='onelab-product-discovery.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
function manual(ev){
 ev.preventDefault();const c=chosen();if(!c||state.busy)return;
 const f=new FormData(ev.currentTarget),str=k=>String(f.get(k)??'').trim(),
  n=k=>str(k)===''?NaN:Number(str(k)),checked=k=>f.has(k);
 if(!checked('verified')){alert('Chỉ ghi số liệu đã tự đối chiếu.');return;}
 const kind=str('kind'),date=str('date'),source=str('source');
 if(!source||/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}|shpat_|github_pat_|Bearer\s+\S+/i.test(source)){
  alert('Dùng nguồn công khai hoặc mã tham khảo nội bộ, không đưa tên/email khách hay khóa truy cập.');return;
 }
 const row={candidateId:c.id,kind,date,source,verified:true,market:'US'};
 if(kind==='sold')Object.assign(row,{units:n('units'),startDate:str('startDate')});
 if(kind==='quote')Object.assign(row,{landed:n('landed'),price:n('price'),fees:n('fees'),reserve:n('reserve'),buffer:n('buffer'),validUntil:str('validUntil'),samplePassed:checked('samplePassed')});
 if(kind==='organic')Object.assign(row,{orders:n('orders'),refunds:n('refunds'),days:n('days'),creatives:n('creatives'),delivered:n('delivered'),contribution:n('contribution'),unresolved:n('unresolved'),startDate:str('startDate'),paidOrganic:checked('paidOrganic')});
 if(!date||!['sold','quote','organic'].includes(kind)||Object.values(row).some(x=>typeof x==='number'&&!Number.isFinite(x))||
    (kind==='sold'&&(!row.startDate||!/^https:\/\//i.test(source)))||
    (kind==='organic'&&!row.startDate)||(kind==='quote'&&!row.validUntil)){
  alert('Điền đủ kỳ ngày, các con số và nguồn phù hợp trước khi lưu.');return;
 }
 if(state.manual.length>=100){alert('Giới hạn 100 bằng chứng mỗi phiên.');return;}
 state.manual.push(row);calc();alert('Đã ghi bằng chứng tự khai. Thiếu tiêu chí thì trạng thái không được nâng.');
}
$('seed').addEventListener('input',resetPlan);
$('plan').addEventListener('click',prepare);
$('approve').addEventListener('change',planButtons);
$('run').addEventListener('click',run);
$('example').addEventListener('click',example);
$('lookup').addEventListener('click',lookup);
$('marketing').addEventListener('click',transfer);
$('save').addEventListener('click',download);
$('manual-form').addEventListener('submit',manual);
$('manual-kind').addEventListener('change',e=>{
 for(const section of document.querySelectorAll('[data-proof]'))section.hidden=!section.dataset.proof.split(' ').includes(e.target.value);
});
$('candidates').addEventListener('click',e=>{
 const id=e.target.closest('[data-candidate]')?.dataset.candidate;
 if(!id||state.busy)return;
 state.chosen=id;render();$('evidence').scrollIntoView({block:'nearest'});
});
const seed=validSeed(new URLSearchParams(location.hash.slice(1)).get('seed'));
if(seed)$('seed').value=seed;
function discardExpired(){if(state.ebay&&state.ebay.expires<=Date.now()){state.ebay=null;render();}}
window.addEventListener('pageshow',discardExpired);
document.addEventListener('visibilitychange',discardExpired);
checkProviders();
})(globalThis);

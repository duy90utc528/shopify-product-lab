'use strict';
(()=>{
const {uid,day,money,urlOK,check,statusList,sources,scoreNames,weights,criteria,costNames,metricCols,numeric,mediumList,fields,draftProduct,rank,calc,aggregate,gate,overdue,slug,utm,csv,metricKey,validateMetric,importMetrics,upsert,validateState,shopOrders,demoState}=Lab;
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}),usd=x=>x===null?'—':fmt.format(x),pct=x=>x===null?'—':(x*100).toFixed(1)+'%',date=s=>s?s.split('-').reverse().slice(0,2).join('/'):'—';
const paths={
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
const pages={home:'Tổng quan',search:'Tìm sản phẩm',box:'Nguồn hàng',store:'Cửa hàng',video:'Nội dung',chart:'Đo lường',truck:'Giao & hoàn',wallet:'Lợi nhuận',data:'Dữ liệu'};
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

const {inspect,workflow,shortlist,economics,mergePilot,workspaceWriter}=Lab;
const emptyState=()=>({schema:'onelab/v1',demo:false,products:[],active:''});
let state=emptyState(),page='home',filter='all',timer,mode='loading',writer=null,dirtyLocal=false,loadingPilot=false;
const active=()=>state.products.find(p=>p.id===state.active);
const getPage=()=>Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'home';
page=getPage();
const notice=(s)=>{const el=$('#toast');el.textContent=s;el.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('show'),4200)};
const titleSync=()=>{
 if(state.demo)return 'Mẫu · không đồng bộ';
 if(mode!=='cloud')return 'Chỉ trong phiên này';
 const {revision,busy,error}=writer.status();
 return error?'Chưa đồng bộ':busy?'Đang lưu…':revision?'Đã lưu · v'+revision:'Đã kết nối';
};
async function api(url,method='GET',payload){
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),13000);
 try{
  const res=await fetch(url,{method,credentials:'same-origin',cache:'no-store',signal:controller.signal,...(payload?{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})});
  if(!res.ok)throw Object.assign(new Error('HTTP '+res.status),{status:res.status});
  return await res.json();
 }finally{clearTimeout(timeout)}
}
function syncUI(){
 const status=$('#sync');
 if(status)status.textContent=titleSync();
 const info=$('#issues');if(!info)return;
 const err=writer?.status().error,code=err?.status;
 const message=state.demo?'Chế độ minh họa. Không phải số liệu kinh doanh. Thay đổi mẫu chỉ trong phiên này.':
 mode!=='cloud'?'Không tải được máy chủ. Thay đổi chỉ ở tab này; tải JSON để giữ lại.':
 code===409?'Có bản mới ở tab hoặc thiết bị khác. Đã dừng ghi, không ghi đè. Tải JSON của tab này trước khi mở bản máy chủ.':
 code===422?'Máy chủ từ chối dữ liệu. Kiểm tra định dạng, URL, mã ẩn danh và thông tin nhạy cảm rồi thử lại.':
 err?'Chưa lưu được lên máy chủ. Bản sửa vẫn ở tab này. Tải JSON trước khi rời trang.':'';
 info.hidden=!message;
 info.innerHTML=message?`<p>${esc(message)}</p><div class="tools">${state.products.length?btn('backup','Tải JSON','soft','','download'):''}${err&&code!==409?btn('retry','Thử lưu lại','primary'):''}${!state.demo?btn('reload','Mở lại máy chủ','soft'):btn('pilot','Nạp hồ sơ ứng viên US','soft')}</div>`:'';
}
function hasPending(){return dirtyLocal||!!writer?.status().dirty}
window.addEventListener('beforeunload',e=>{if(hasPending()){e.preventDefault();e.returnValue=''}});
const loadWorkspace=s=>validateState(s,new Date(Date.now()+14*3600000).toISOString().slice(0,10));
async function init(){
 try{
  const dto=await api('./api/workspace');
  check(Number.isSafeInteger(dto.revision)&&dto.revision>=0&&
   (dto.state===null?dto.revision===0:dto.revision>0&&dto.state?.demo===false));
  if(dto.state)state=loadWorkspace(dto.state);
  mode='cloud';
  writer=workspaceWriter(dto.revision,body=>api('./api/workspace','PUT',body),syncUI);
 }catch{mode='temporary'}
 render();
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

const upload=target=>{const file=$('#file');file.accept=target==='metrics'?'.csv':'.json';file.value='';file.dataset.target=target;file.click()};
function download(file,text,mime='text/plain'){
 const u=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
const saveCSV=(name,rows)=>download(name+'.csv',csv(rows),'text/csv');
const navLink=k=>`<button class="nav ${page===k?'on':''}" type="button" data-action="nav" data-id="${k}" ${page===k?'aria-current="page"':''}>${icon(k)}${pages[k]}</button>`;
function closeMenu(){document.body.classList.remove('menu');$('#scrim').hidden=true}
function navigate(k){closeMenu();page=k;filter='all';if(location.hash!=='#'+k)history.pushState({},'','#'+k);render();window.scrollTo(0,0);$('#content').focus({preventScroll:true})}
window.addEventListener('popstate',()=>{page=getPage();filter='all';render()});

const brand=`<div class="brand"><i><b></b><b></b><b></b></i>OneLab</div>`;
const trends=`<a href="./research-trends.html" target="_blank" rel="noopener">Phân tích CSV Google Trends ${icon('up')}</a>`;
function welcome(){
 return `<section class="launch">
 <article>
 <div class="overline">HỒ SƠ THỊ TRƯỜNG  /  MỸ  ·  12.2026</div>
 <h1>Chọn một sản phẩm<br>để thử bán.</h1>
 <p>So sánh ba ứng viên bằng nguồn công khai. Ưu tiên kiểm chứng bộ đôi charm thêu: người mua có chọn một bộ cho hai người thay vì hai kit rời?</p>
 <div class="tools">${btn('pilot','Nạp hồ sơ ứng viên US','primary','','go')}${btn('start','Tự thêm SKU','ghost','','plus')}</div>
 <small>Hồ sơ nghiên cứu. Chưa xác nhận doanh số hoặc giá vốn.</small><div class="tools"><a class="ghost btn" href="./discovery.html">Tìm sản phẩm từ một ngách</a><a class="ghost btn" href="./keyword-lab.html">Keyword Lab</a><a class="ghost btn" href="./marketing-lab.html">Góc bán &amp; trang sản phẩm</a></div></article>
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
 <div class="row"><h2>Ba giả thuyết để kiểm chứng</h2>${trends}</div>
 <div class="columns starter">${[
  ['Kit thêu hai charm','Thử nhu cầu mua theo cặp. Đối chiếu giao dịch và chi phí từng bộ.'],
  ['Kit vá denim','Quay thử một vết rách thật. Đối chiếu bộ vá với vật tư mua rời.'],
  ['Giá đỡ mahjong','Kiểm kích thước dùng được với từng bộ quân và giá giao đến Mỹ.']
 ].map(([name,desc],i)=>`<article class="card"><small>0${i+1}</small><h2>${name}</h2><p>${desc}</p></article>`).join('')}</div>
 <div class="row"><p>Đã có dữ liệu? Không tự nhập dữ liệu trình duyệt cũ.</p><div class="tools">${btn('restore','Nhập JSON','soft')}${btn('raw','Tải bản V1','text')}${btn('demo','Xem bản mô phỏng','text')}</div></div>`;
}
function render(){
 if(mode==='loading')return;
 const p=active();
 document.title=(p?pages[page]:'Bắt đầu')+' · OneLab';
 document.body.classList.toggle('welcome',!p);
 const status=`<strong id="sync" aria-live="polite">${titleSync()}</strong>`;
 if(!p){
  $('#sidebar').innerHTML='';
  $('#top').innerHTML=brand+`<div class="tools">${status}${badge('US · USD','market')}</div>`;
  $('#content').innerHTML=welcome();syncUI();return;
 }
 $('#sidebar').innerHTML=brand+`<nav>${navLink('home')}<small>SẢN PHẨM</small>${['search','box','store'].map(navLink).join('')}<small>VẬN HÀNH</small>${['video','chart','truck','wallet'].map(navLink).join('')}</nav>
 <div class="space"></div>${navLink('data')}<div class="connection">${status}<br><span>Shopify · nhập thủ công</span></div>`;
 $('#top').innerHTML=`<div class="tools">${btn('menu','Menu','mobile')}<div class="picker"><span>SKU</span><select aria-label="Chọn sản phẩm" id="current">${state.products.map(x=>`<option value="${esc(x.id)}" ${p.id===x.id?'selected':''}>${state.nominee===x.id?'★ ':''}${esc(x.name)}</option>`).join('')}</select></div></div>
 <div class="tools">${badge('US · USD','market')}${state.demo?badge('Mẫu','amber'):''}${state.demo?btn('start','Bắt đầu','primary'):btn('new','Thêm SKU','primary','','plus')}</div>`;
 const nominated=state.products.find(x=>x.id===state.nominee);
 const focus=nominated&&p!==nominated?`<div class="row hint"><span>Đang xem ${esc(p.sku)}. Ưu tiên bán: <b>${esc(nominated.sku)}</b>.</span>${btn('focus','Về SKU ưu tiên','text',nominated.id,'go')}</div>`:'';
 $('#content').innerHTML=focus+({home,search,box,store,video,chart,truck,wallet,data}[page])(p);
 syncUI();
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
 const next=f.next;
 return `<div class="action-panel"><div><div class="overline">${next?'BƯỚC TIẾP THEO':'ĐÃ QUA 10 MỐC'} · ${esc(p.sku)}</div>
 <h2>${esc(next?.name||'Đánh giá ngân sách thử nhỏ')}</h2><p>${esc(next?.why||'Không tự chi ngân sách. Rà soát trần CAC và rủi ro trước khi quyết định.')}</p></div>
 ${next===f.stages[1]?decision(p):goto(next?.page||'wallet','Tiếp tục','primary')}</div>`;
}

function trend(p){
 const days=Array.from({length:7},(_,i)=>day(i-6));
 const points=days.map(d=>p.metrics.filter(r=>r.date===d)).map(x=>x.length?aggregate(x):null);
 if(!points.some(Boolean))return empty('Chưa có báo cáo 7 ngày gần nhất.')+goto('chart','Thêm số liệu');
 const max=Math.max(1,...points.map(x=>x?.net||0));const ceil=Math.ceil(max/4/5)*20;
 const xs=i=>46+i*77,ys=x=>174-x.net/ceil*150;
 const paths=[];let block=[];
 points.forEach((r,i)=>{if(r)block.push([xs(i),ys(r)]);if(!r||i===6){if(block.length)paths.push(block);block=[]}});
 return `<svg role="img" class="graph" viewBox="0 0 540 211" aria-label="Doanh thu thuần theo ngày, từ ${days[0]}: ${points.map(x=>x?usd(x.net):'thiếu').join(', ')}"><defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#29ae88" stop-opacity=".30"/><stop offset="100%" stop-color="#29ae88" stop-opacity=".01"/></linearGradient></defs>
 ${[0,1,2,3,4].map(i=>`<path d="M46 ${174-37.5*i}H520" stroke="#e4ebe8" stroke-dasharray="4 4"/><text x="0" y="${178-37.5*i}">$${ceil/4*i}</text>`).join('')}
 ${paths.map(path=>`<path d="M${path[0][0]} 174 L${path.join(' L')} L${path.at(-1)[0]} 174 Z" fill="url(#fade)"/><path d="M${path.join(' L')}" fill="none" stroke="#14765f" stroke-width="3" stroke-linejoin="round"/>`).join('')}
 ${days.map((d,i)=>`<text x="${xs(i)}" text-anchor="middle" y="201">${date(d)}</text>${points[i]?`<circle cx="${xs(i)}" cy="${ys(points[i])}" r="4.5" fill="#fff" stroke="#14765f" stroke-width="2.5"><title>${date(d)} · ${usd(points[i].net)}</title></circle>`:''}`).join('')}</svg>`;
}

function gateBody(p){
 const f=workflow(state,p),g=f.g;
 const rules=[...g.rules,['Chỉ một SKU ưu tiên, đã sàng lọc và kiểm mẫu',f.ready],['Trang bán thật, đủ 12 clip và đối soát UTM',f.stages.slice(5,8).every(s=>s.ok)],['Đơn giao có thu tiền, đã đối soát',f.stages[8].ok]];
 const n=rules.filter(r=>r[1]).length;
 return `<div class="row"><b>${n}/${rules.length} điều kiện</b>${badge(state.demo?'Mẫu · không chạy ads':f.pass?'Có thể thử nhỏ':'Chưa chạy ads',f.pass?'green':'amber')}</div>${bar(n/rules.length*100)}<div class="conditions">${rules.map(([s,b])=>`<div class="${b?'ok':''}"><i>${b?icon('check'):''}</i>${esc(s)}</div>`).join('')}</div>`;
}
function home(p){
 const a=aggregate(p.metrics),f=workflow(state,p);
 const pending=p.orders.filter(r=>[0,1,2,4,7].includes(statusList.indexOf(r.status))).length;
 return lead(p.name,p.id===state.nominee?'SKU ưu tiên · '+p.sku:'Ứng viên · '+p.sku,decision(p))+
 actionPanel(p,f)+
 `<div class="kpis">${kpi('Doanh thu thuần',p.metrics.length?usd(a.net):'—',p.metrics.length?a.orders+' đơn đã thu':'Chưa ghi số liệu')}${kpi('Lãi đóng góp',p.metrics.length?usd(a.profit):'—','Sau chi phí nội dung và ads',a.profit<0?'loss':'')}${kpi('Đơn / phiên',pct(a.cvr),a.sessions+' phiên vào cửa hàng')}${kpi('Đơn cần theo dõi',pending,p.orders.filter(overdue).length+' đơn trễ hẹn')}</div>
 <div class="split"><div class="stack">${stageList(p,f)}
 ${card('Doanh thu thuần',trend(p),badge('7 ngày gần nhất'))}
 </div><div class="stack">${card('Điều kiện thử quảng cáo',gateBody(p)+goto('wallet','Xem cách tính','text'))}
 </div></div>
 ${card('Hiệu quả theo nguồn',byGroup(p.metrics,r=>r.medium),goto('chart','Chi tiết','text'))}`;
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
function sampleForm(p){
 const q=p.quotes.find(q=>q.id===p.selected);check(q,'Chọn báo giá trước khi thử mẫu.');
 const old=p.sample;
 form('Kiểm mẫu · '+q.name,field('date','Ngày nhận và kiểm tra',old?.date||day(),'date',`required max="${day()}"`)+
 select('outcome','Kết quả',old?.result==='pass'?'Đạt':'Không đạt',['Không đạt','Đạt'])+
 field('note','Thời gian giao thực tế, chất lượng, đủ linh kiện, lỗi cần xử lý',old?.note||'','area','required',true),d=>{
  check(d.date<=day()&&d.note,'Cần ghi nhận kết quả thử thực tế, không ở tương lai.');
  change(()=>{p.sample={date:d.date,note:d.note,result:d.outcome==='Đạt'?'pass':'fail',quote:q.id};p.checks[0]=p.sample.result==='pass';p.checks[2]=p.checks[3]=p.checks[4]=false});
 });
}
function sampling(p,q){
 const source=p.evidence.filter(e=>e.source==='Nguồn hàng');
 const sample=p.sample;
 const brief=`<div class="line">${source.map(e=>row(ext(e.url,new URL(e.url).hostname),`<p>${esc(e.note)}</p>`)).join('')}</div>
 <p>So sánh cùng cấu hình, số lượng, điểm nhận và điều kiện thuế. Không coi giá website là báo giá đã xác nhận.</p>`;
 const best=p.quotes.filter(x=>x.unit>0&&x.days>0).sort((a,b)=>a.unit+a.ship+a.duty-b.unit-b.ship-b.duty);
 const compare=best.length>=2?row('Giao đến Mỹ thấp nhất',esc(best[0].name)+' · '+usd(best[0].unit+best[0].ship+best[0].duty))+row('Chênh so với mức kế tiếp',usd(best[1].unit+best[1].ship+best[1].duty-best[0].unit-best[0].ship-best[0].duty)):'';
 return `<div class="split">${card('Đầu mối & yêu cầu báo giá',brief+compare,btn('rfq','Tạo bản hỏi giá','soft','','copy'))}
 ${card('Mẫu thực tế',q?`<p>${esc(q.name)} · hẹn giao ${q.days} ngày</p>`+(sample?badge(sample.result==='pass'?'Đạt':sample.result==='fail'?'Không đạt':'Đang chờ',sample.result==='pass'?'green':'redtag')+' · '+esc(sample.date)+'<p>'+esc(sample.note)+'</p>':empty('Chưa có biên bản thử mẫu.'))+tip('Đổi hoặc sửa báo giá đã chọn sẽ xóa kết quả mẫu và mở lại các bước cần kiểm tra.'):empty('Áp dụng báo giá trước khi ghi kết quả thử.'),q?btn('sample','Ghi kết quả','primary'):'')}</div>`;
}
function priceLab(p){
 const c=economics(p.costs);
 const costs=p.costs;
 const scenarios=[0,0.1,0.2].map(r=>{const now=calc({...costs,unit:costs.unit*(1+r),ship:costs.ship*(1+r),duty:costs.duty*(1+r)});return [r?'Tăng '+Math.round(r*100)+'%':'Hiện tại',usd(now.cost),usd(now.cm),badge(usd(now.stress),now.stress>0?'green':'redtag')]});
 return card('Thử sức chịu chi phí',row('Giá niêm yết tối thiểu để giữ mức lãi mong muốn',usd(c.minPrice))+row('Trần giá nhập + ship + thuế và gói',usd(c.maxLanded))+
 (costs.unit&&costs.price?table(['Giá vốn đến tay','Biến phí','Lãi trước ads','Dư địa CAC'],scenarios):empty('Thêm giá bán và giá nhập để so 3 kịch bản.'))+
 tip('Ước tính với phí và dự phòng đã nhập, chưa chi ads. Giá tối thiểu đã bù giảm giá, mức giữ và phần tăng thêm. Kiểm tra mọi phí 0 USD trước khi dùng kết quả.'));
}

function researchStudio(p){
 const seed=encodeURIComponent(p.query||'');
 return card('Từ keyword đến trang bán','<p>Tra cứu nguồn đã kết nối hoặc đọc báo cáo gốc. Chọn bằng chứng để tạo góc bán và cấu trúc trang sản phẩm.</p><div class="tools"><a href="./discovery.html#seed='+seed+'">Tìm sản phẩm từ ngách</a><a href="./keyword-lab.html#seed='+seed+'">Keyword Lab</a><a href="./marketing-lab.html">Góc bán &amp; trang sản phẩm</a></div>');
}
function search(p){
 const q=encodeURIComponent(p.query||p.name),links=[['Google Trends','https://trends.google.com/trends/explore?date=today%203-m&geo=US&q='+q],['Giao dịch eBay US','https://www.ebay.com/sch/i.html?LH_Sold=1&LH_Complete=1&_nkw='+q],['YouTube','https://www.youtube.com/results?search_query='+q],['TikTok','https://www.tiktok.com/search?q='+q],['Meta Ad Library','https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&q='+q+'&search_type=keyword_unordered'],['Reddit','https://www.reddit.com/search/?q='+q]];
 return lead('Sàng lọc sản phẩm','Chọn một SKU để kiểm chứng. Xem hồ sơ khác không đổi SKU ưu tiên.',decision(p))+
 researchStudio(p)+researchTable(p)+
 `<div class="row"><h2>${esc(p.name)}</h2><div class="tools">${trends}${btn('evidence','Ghi bằng chứng','primary','','plus')}</div></div>
<div class="split"><div class="stack">${card('Tìm bằng chứng',`<form id="find" class="tools"><input aria-label="Từ khóa" name="query" value="${esc(p.query||p.name)}" placeholder="Từ khóa sản phẩm hoặc vấn đề" required maxlength="180"><button class="primary">Cập nhật link</button></form><div class="links">${links.map(([k,h])=>ext(h,k)).join('')}</div><p>Tìm thủ công. Công cụ Google Trends chỉ phân tích CSV đã xuất, không tự quét thị trường và không đo doanh số. So 4 tuần gần nhất với 4 tuần trước, kiểm tra mùa vụ. Lượt xem không chứng minh doanh số.</p>`)}
 ${card('Nhật ký bằng chứng',p.evidence.length?p.evidence.map(e=>row(ext(e.url,e.source)+' · '+esc(e.date)+'<p>'+esc(e.note)+'</p>',controls(e.id,'evidence','deleteEvidence'))).join(''):empty('Lưu ngày, URL và nhận định cho mỗi tín hiệu.'),btn('evidence','Ghi nguồn','soft','','plus'))}</div>
 <div class="stack">${evidenceReview(p)}${card('Điểm giả thuyết',`<div class="big">${rank(p)} <small>/ 100</small></div>${scoreNames.map((name,i)=>`<div class="row"><span>${name} · ${weights[i]}%</span><b>${p.scores[i]}/5</b></div>${bar(p.scores[i]*20)}`).join('')}${tip('Bạn tự chấm 0–5; 0 là chưa có bằng chứng. Điểm cao không bảo đảm bán được.')}`)}
 ${card('Định vị','<b>Khách hàng</b><p>'+esc(p.buyer||'Chưa ghi')+'</p><b>Điểm khác biệt</b><p>'+esc(p.difference||'Chưa ghi')+'</p>'+goto('box'))}</div></div>`;
}
const checks=(p,from,to)=>criteria.slice(from,to).map((x,i)=>`<label class="check"><input type="checkbox" data-check="${from+i}" ${p.checks[from+i]?'checked':''}><span>${esc(x)}</span></label>`).join('');
function box(p){
 const q=p.quotes.find(q=>q.id===p.selected);
 return lead('Nguồn hàng','Báo giá tính cho một đơn chuẩn giao đến Mỹ, bằng USD.',btn('quote','Thêm báo giá','primary','','plus'))+
 card('So sánh chi phí',p.quotes.length?table(['Nhà cung cấp','Giá nhập','Vận chuyển','Thuế + gói','Tổng','Số ngày','', ''],p.quotes.map(x=>['<b>'+esc(x.name)+'</b><p>'+esc(x.note)+'</p>',usd(x.unit),usd(x.ship),usd(x.duty),'<b>'+usd(x.ship+x.unit+x.duty)+'</b>',x.days,q===x?badge('Đang áp dụng','green'):btn('choose','Áp dụng','soft',x.id),controls(x.id,'quote','deleteQuote')])):empty('Thêm ít nhất hai báo giá để so sánh.'))+
 sampling(p,q)+card('Kiểm chứng trước khi bán',checks(p,1,3)+tip('Chọn nhà cung cấp để cập nhật giá nhập, vận chuyển, thuế và đóng gói trong bảng lợi nhuận. Chi phí lịch sử không đổi.'),goto('wallet','Tính lợi nhuận'));
}
const listingText=p=>[p.offer.title||p.name,p.offer.copy,p.offer.policy].filter(Boolean).join('\n\n');
function store(p){
 const f=workflow(state,p);
 return lead('Cửa hàng','Soạn nội dung cho một trang sản phẩm. Không tự đăng lên Shopify.',btn('offer','Sửa bản nháp','primary','','edit'))+
 (f.canExport?tip('Đủ dữ kiện xuất CSV nháp. Không tự đăng hoặc bật bán.'):tip(f.ready?'Điền tiêu đề, mô tả và chính sách thật, thay mọi ghi chú “Draft only” trước khi xuất CSV.':'CSV nháp đang khóa. Cần SKU ưu tiên hoàn tất 5 bước đầu: bằng chứng, đề cử, báo giá, kiểm mẫu và lợi nhuận.')+goto('home','Xem lộ trình'))+
 `<div class="split"><div class="stack">${card('Trang sản phẩm',`<div class="preview"><small>${esc(p.sku)} · US</small><h2>${esc(p.offer.title||p.name)}</h2><strong>${p.costs.price?usd(p.costs.price-p.costs.discount):'Chưa đặt giá'}</strong><p>${esc(p.offer.copy||'Viết nỗi đau, cách dùng và bằng chứng từ mẫu thật.')}</p><p>${esc(p.offer.policy||'Thêm chính sách vận chuyển, trả hàng và hoàn tiền.')}</p></div><div class="tools">${btn('copyListing','Sao chép nội dung','soft','','copy')}${btn('listingCSV','CSV bản nháp','soft','','download')}</div>${tip('Tệp sản phẩm chỉ tạo bản nháp. Soát giá, tồn kho, ảnh, vận chuyển, thuế và trạng thái trong Shopify trước khi đăng.')}`)}
 </div><div class="stack">${card('Đường dẫn & ưu đãi',row('Mã ưu đãi',esc(p.offer.code))+row('URL',ext(p.offer.url,'Mở trang')||'Chưa có')+goto('video','Lập kế hoạch nội dung'))}${card('Kiểm tra mở bán',checks(p,3,5)+ext('https://admin.shopify.com/','Mở Shopify Admin'))}</div></div>`;
}
function video(p){
 return lead('Thử nghiệm nội dung','3 góc bán × 2 câu mở đầu × 2 lần quay · cùng giá, ưu đãi và trang đích.',btn('angles','Đặt 3 góc','soft','','edit')+btn('postCSV','Xuất lịch','primary','','download'))+
 tip('Ghi ngày, nội dung và link riêng cho đủ 12 clip. Dùng clip thật để chứng minh. Link bio dùng chung không thể quy đơn về từng clip: chọn unknown. Sao chép link chỉ tạo UTM, không đăng video.')+
 `<div class="columns">${p.angles.map((angle,i)=>card('0'+(i+1)+' / '+angle,p.posts.slice(i*4,i*4+4).map(v=>`<article class="post"><div class="row"><b>${esc(v.id)}</b>${badge(v.status,v.status==='Đã đăng'?'green':'')}</div>
 <h3>${esc(v.hook||'Chưa viết câu mở đầu')}</h3><p>${esc(v.demo||'Thêm cảnh demo hoặc CTA')}</p>
 <div class="row"><small>${esc(v.channel)} · ${esc(date(v.date))}</small>${ext(v.link,'Video')}</div>
 <div class="tools">${btn('post','Sửa','text',v.id,'edit')}${btn('utm','Link UTM','text',v.id,'copy')}</div></article>`).join(''))).join('')}</div>`;
}
function byGroup(rows,key){
 const groups=[...new Set(rows.map(key))];
 return groups.length?table(['Nhóm','Phiên','Đơn','Doanh thu thuần','Lãi đóng góp','Lãi / 100 phiên'],groups.map(k=>{const a=aggregate(rows.filter(r=>key(r)===k));return [esc(k),a.sessions,a.orders,usd(a.net),usd(a.profit),usd(a.p100)]})):empty('Chưa có số liệu cho nhóm này.');
}
function chart(p){
 const rows=p.metrics.filter(r=>filter==='all'||r.medium===filter),a=aggregate(rows);
 const diag=!a.sessions?'Chưa có phiên. Kiểm tra link và nguồn truy cập.':!a.cart&&!a.orders?'Đã có phiên nhưng chưa thêm giỏ. Kiểm tra giá, demo và trang bán.':a.checkout&&!a.orders?'Kiểm tra phí ship, thời gian giao và thanh toán.':a.profit<0?'Lãi đóng góp âm. Xem lại biến phí và chi phí nội dung.':'Đọc lãi trên 100 phiên và đối chiếu các đơn đã hoàn trước khi so sánh.';
 return lead('Đo lường','Tổng hợp theo ngày, kênh, nguồn và clip. Đối soát theo cùng kỳ.',btn('metricsCSV','Xuất CSV','soft','','download')+btn('importMetrics','Nhập CSV','soft')+btn('metric','Ghi số liệu','primary','','plus'))+
 `<div class="tools filter">${['all',...mediumList].map((k,i)=>btn('filter',['Tất cả','Organic','Paid','Chưa rõ nguồn'][i],filter===k?'primary':'',k)).join('')}</div>
 <div class="kpis">${kpi('Phiên',rows.length?a.sessions:'—',a.cart+' phiên thêm giỏ')}${kpi('Đã thu',rows.length?a.orders:'—',a.checkout+' phiên checkout')}${kpi('Lãi / 100 phiên',usd(a.p100),rows.length?usd(a.profit)+' đóng góp':'Chưa có báo cáo')}${kpi('Khách mới',rows.length?a.customers:'—',a.refundOrders+' đơn hoàn toàn bộ')}</div>`+
 card('Theo góc bán',byGroup(rows,r=>r.creative==='unknown'?'Chưa rõ':p.angles[Number(r.creative[1])-1])+tip(diag)+checks(p,5,6))+
 card('Nhật ký số liệu',rows.length?table(['Ngày','Kênh','Nguồn','Clip','Phiên','Đơn','Lãi',''],[...rows].sort((a,b)=>b.date.localeCompare(a.date)).map(r=>[esc(r.date),esc(r.channel),esc(r.medium),esc(r.creative),r.sessions,r.orders,usd(aggregate([r]).profit),controls(metricKey(r),'metric','deleteMetric')])):empty('Chưa có dòng nào. Nhập tay hoặc dùng mẫu CSV.'),btn('sampleCSV','Tải CSV mẫu','text'))+
 tip('Mỗi ngày × kênh × loại × clip chỉ một dòng. Nhập lại cùng khóa sẽ thay thế, không cộng. Không nhập tổng kênh nếu đã ghi chi tiết trùng phiên. Chi phí gồm cả mẫu và sản xuất nội dung được phân bổ một lần.');
}
function truck(p){
 const orders=p.orders,delivered=orders.filter(o=>o.status==='Đã giao').length;
 return lead('Giao & hoàn','Theo dõi công việc bằng mã ẩn danh. Không nhập tên, địa chỉ, số điện thoại của khách.',btn('snapshot','Nhập Shopify JSON','soft')+btn('order','Thêm đơn','primary','','plus'))+
 `<div class="kpis">${kpi('Đơn đã ghi',orders.length,'Không cộng vào Đo lường')}${kpi('Đang giao',orders.filter(o=>o.status==='Đang giao').length,delivered+' đơn đã giao')}${kpi('Quá hạn',orders.filter(overdue).length,'Theo ngày hẹn')}${kpi('Tiền hoàn',usd(orders.reduce((s,o)=>s+o.refunded,0)),orders.filter(o=>o.status==='Yêu cầu trả').length+' yêu cầu chờ')}</div>`+
 card('Sổ vận hành',orders.length?table(['Mã / SL','Ngày tạo','Ngày hẹn','Tình trạng','Đã thu','Đã hoàn',''],[...orders].sort((a,b)=>Number(overdue(b))-Number(overdue(a))||b.date.localeCompare(a.date)).map(o=>['<b>'+esc(o.ref)+'</b> × '+o.qty+'<p>'+esc(o.note)+'</p>',esc(o.date),esc(o.due||'—'),badge(o.status,overdue(o)?'redtag':o.status==='Đã giao'?'green':'')+(overdue(o)?'<p>Trễ hẹn</p>':'')+(o.sync?'<p>'+esc(o.sync)+'</p>':''),usd(o.paid),usd(o.refunded),controls(o.ref,'order','deleteOrder')])):empty('Chưa có đơn. Ghi tay hoặc nhập ảnh chụp dữ liệu từ bộ chuyển đổi Shopify.'),btn('orderCSV','Xuất CSV','text','','download'))+
 card('Đối soát',checks(p,6,7)+tip('Sổ vận hành tách khỏi số liệu marketing. Tiền thu có thể bao gồm thuế và phí vận chuyển. FULFILLED chỉ có nghĩa đã hoàn tất xử lý, không xác nhận khách nhận được hàng. Đổi trạng thái thủ công sau khi kiểm tra tracking. Thao tác ở đây không giao hàng hay chuyển tiền thật.'));
}
function wallet(p){
 const c=calc(p.costs),g=gate(p),hasCosts=p.costs.unit>0&&p.costs.price>0;
 const paidRows=p.metrics.filter(r=>r.medium==='paid'),paid=aggregate(paidRows);
 return lead('Lợi nhuận & quảng cáo','Kịch bản cho một đơn chuẩn. USD, không tính thuế bán hàng thu hộ.',btn('costs','Sửa chi phí','primary','','edit'))+
 `<div class="kpis">${kpi('Thu / đơn',usd(p.costs.price?c.revenue:null),'Sau giảm giá + ship thu')}${kpi('Biến phí / đơn',usd(p.costs.unit?c.cost:null),'Gồm dự phòng hoàn')}${kpi('Lãi trước ads',usd(hasCosts?c.cm:null),hasCosts?pct(c.margin)+' trên doanh thu':'Cần giá bán và giá nhập')}${kpi('CAC mục tiêu',usd(hasCosts?c.goal:null),'Sau dự phòng xấu: '+usd(hasCosts?c.stress:null),hasCosts&&c.stress<=0?'loss':'')}</div>
 <div class="split"><div class="stack">${priceLab(p)}${card('Cấu phần theo đơn',Object.entries(costNames).map(([key,label])=>row(esc(label),'<b>'+(key==='rate'?p.costs.rate+'%':usd(p.costs[key]))+'</b>')).join(''))}</div>
 <div class="stack">${card('Điều kiện thử nhỏ',gateBody(p)+row('Trần CAC thận trọng',workflow(state,p).pass?usd(g.cap):'Chưa đạt')+tip('Mốc gợi ý, không bảo đảm thắng. Lấy mức thấp hơn giữa dự phóng và lãi organic/đơn, trừ mức muốn giữ và chi phí tăng. Không tự chạy ads.'))}
 ${card('Kiểm tra paid',!paidRows.length?empty('Chưa nhập báo cáo quảng cáo.'):row('Chi quảng cáo',usd(paid.spend))+row('Khách mới',paid.customers)+row('CAC đã đo',usd(paid.cac))+row('Đóng góp sau ads',usd(paid.profit))+tip('Chỉ xem xét tăng khi nhiều ngày có CAC dưới trần, đóng góp dương và giao hàng ổn. Lãi đóng góp chưa trừ chi phí cố định và thuế thu nhập.'))}</div></div>`;
}
function data(p){
 return lead('Dữ liệu & sao lưu','Dữ liệu thật đồng bộ khi máy chủ kết nối. Bản mô phỏng chỉ trong phiên tạm.')+
 card('Không gian làm việc',`<p>${state.products.length} SKU · ${state.demo?'Dữ liệu giả lập. Dùng “Bắt đầu” để tạo không gian sạch.':'Đang dùng dữ liệu của bạn.'}</p>
 <div class="tools">${btn('backup','Sao lưu toàn bộ JSON','primary','','download')}${btn('restore','Khôi phục JSON','soft')}${state.demo?btn('start','Bắt đầu','soft'):''}${btn('raw','Tải bản V1','soft')}${writer?btn('history','Lịch sử đồng bộ','soft'):''}</div>
 ${tip('Sao lưu trước khi nhập hoặc thay thế. Không tự nạp dữ liệu V1. Không lưu mật khẩu, mã API, đường dẫn bí mật hay thông tin khách hàng. Mở một tab duy nhất để tránh xung đột.')}`)+
 card('Nhập báo cáo marketing',`<p>Xuất dữ liệu tổng hợp từ Shopify, chuẩn hóa theo mẫu rồi nhập cho SKU <b>${esc(p.sku)}</b>. Không nhập trực tiếp tệp khách hàng hay tệp đơn hàng gốc.</p>
 <div class="tools">${btn('sampleCSV','Tải CSV mẫu','soft')}${btn('importMetrics','Nhập CSV tổng hợp','soft')}${btn('snapshot','Nhập Shopify JSON','soft')}</div>
 ${tip('CSV: UTF-8, dấu phẩy, thập phân dấu chấm. Ngày theo YYYY-MM-DD. shopify-ops/v1: bộ chuyển đổi chỉ đọc trong thư mục integrations của mã nguồn. Chưa kết nối trực tiếp Shopify.')}`)+
 card('Về OneLab','<p>Quản lý một sản phẩm mỗi lần. Các SKU được tách riêng. Dữ liệu mẫu không phải kết quả kinh doanh. Các link tìm kiếm mở dịch vụ bên ngoài và chỉ chuyển từ khóa bạn chọn.</p>'+ext('https://help.shopify.com/en/manual/promoting-marketing/create-marketing/campaigns/understanding-campaigns','Hướng dẫn Shopify Campaigns'));
}
const modal=$('#modal');
function form(title,body,submit,caption='Lưu'){
 modal.innerHTML=`<form id="editor"><div class="row head"><h2>${esc(title)}</h2>${btn('close','Đóng','text')}</div><div class="formgrid">${body}</div><p id="err" role="alert"></p><div class="tools foot">${btn('close','Hủy','')}${submit?'<button class="primary">'+esc(caption)+'</button>':''}</div></form>`;
 if(!modal.open)modal.showModal();modal.scrollTop=0;
 $('#editor').onsubmit=e=>{
  e.preventDefault();const d=Object.fromEntries(new FormData(e.target));Object.keys(d).forEach(k=>d[k]=d[k].trim());
  try{submit?.(d);modal.close()}catch(e){$('#err').textContent=e.message}
 };
}
const confirmDo=(title,msg,fn,label='Xác nhận')=>form(title,'<p class="wide">'+esc(msg)+'</p>',fn,label);
function manageProduct(p,start=false){
 const blank=!p;if(!p)p=draftProduct();
 const base=field('name','Tên sản phẩm',p.name,'text','required maxlength="100"')+field('sku','SKU',p.sku,'text','required pattern="[A-Za-z0-9_\\-]{1,48}"')+field('query','Từ khóa tiếng Anh',p.query,'text','',true)+field('buyer','Khách hàng / bối cảnh',p.buyer,'text','',true)+field('difference','Điểm khác biệt',p.difference,'area','',true);
 const scores=scoreNames.map((n,i)=>select('s'+i,n+' · '+weights[i]+'%',String(p.scores[i]),['0','1','2','3','4','5'])).join('');
 form(start?'Bắt đầu với dữ liệu thật':blank?'Thêm sản phẩm':'Đánh giá sản phẩm',(start?'<p class="wide">Tạo không gian mới, không sao chép số liệu mẫu. Sao lưu trước nếu bạn cần giữ thay đổi trên bản mẫu.</p>':'')+base+(blank?'':'<p class="wide">Tự chấm theo bằng chứng: 0 chưa biết, 5 mạnh nhất.</p>'+scores),d=>{
  check(d.name&&/^[A-Za-z0-9_-]{1,48}$/.test(d.sku),'Tên bắt buộc. SKU gồm chữ Latin, số, _ hoặc -.');
  check(start||!state.products.some(x=>x.id!==p.id&&x.sku.toLowerCase()===d.sku.toLowerCase()),'SKU đã tồn tại.');
  if(!blank&&(p.orders.length||p.metrics.length))check(p.sku===d.sku,'SKU đã có dữ liệu. Thêm ứng viên mới để đổi mã.');
  change(()=>{for(const k of ['name','sku','query','buyer','difference'])p[k]=d[k];
   if(!blank)p.scores=weights.map((_,i)=>+d['s'+i]);
   if(start){state={schema:'onelab/v1',demo:false,active:p.id,products:[p]}}
   else if(blank){state.products.push(p);state.active=p.id}
  },'Đã lưu sản phẩm','search')
 });
}
function metricForm(p,id){
 const old=p.metrics.find(r=>metricKey(r)===id),r=old||{date:day(),channel:'tiktok',medium:'organic',creative:'unknown'};
 form(old?'Sửa số liệu':'Ghi số liệu',field('date','Ngày',r.date,'date','required')+field('channel','Kênh',r.channel,'text','required')+select('medium','Nguồn',r.medium,mediumList)+select('creative','Mã clip',r.creative,['unknown',...p.posts.map(v=>v.id)])+
 '<p class="wide">Đơn và phiên theo ngày gốc. Doanh thu sau giảm giá, gồm ship thu, trước hoàn và không gồm thuế thu hộ. Biến phí là tổng chi phí thực tế của cả dòng, không tính trùng hoàn, nội dung hay ads.</p>'+
 numeric.map((k,i)=>number(k,fields[k]+(i>=6?' ($)':''),r[k]??0,i>=6?'.01':'1')).join(''),d=>{
  const x={...d,channel:slug(d.channel)};numeric.forEach(k=>x[k]=Number(x[k]));validateMetric(x,p);
  check(!p.metrics.some(t=>t!==old&&metricKey(t)===metricKey(x)),'Khóa đã có, hãy sửa dòng hiện tại.');
  change(()=>{if(old)p.metrics[p.metrics.indexOf(old)]=x;else p.metrics.push(x);p.checks[5]=false},'Đã ghi số liệu','chart')
 });
}
function orderForm(p,id){
 const old=p.orders.find(t=>t.ref===id),o=old||{ref:'',qty:1,date:day(),due:'',paid:0,refunded:0,status:statusList[0],note:''};
 form(old?'Cập nhật đơn':'Ghi đơn',field('ref','Mã ẩn danh',o.ref,'text',old?'readonly':'required')+number('qty','Số lượng',o.qty,'1')+field('date','Ngày tạo',o.date,'date','required')+field('due','Hẹn giao',o.due,'date')+number('paid','Đã thu ($)',o.paid)+number('refunded','Đã hoàn ($)',o.refunded)+select('status','Tình trạng',o.status,statusList,true)+field('note','Ghi chú nội bộ, không nhập thông tin khách',o.note,'area','',true),d=>{
  check(/^[A-Za-z0-9_#-]{1,50}$/.test(d.ref)&&!p.orders.some(t=>t!==old&&t.ref===d.ref),'Mã đơn phải khác nhau, chỉ dùng chữ Latin, số, #, _ hoặc -.');
  check(+d.qty>0&&+d.paid>=+d.refunded&&d.date<=day()&&(!d.due||d.due>=d.date),'Kiểm tra số lượng, tiền đã thu/hoàn và ngày hẹn.');
  const x={...o,...d,qty:+d.qty,paid:+d.paid,refunded:+d.refunded};
  change(()=>{p.orders=upsert(p.orders,[x],t=>t.ref);p.checks[6]=false})
 });
}
const applyQuote=(p,q)=>{p.selected=q?.id||'';Object.assign(p.costs,{unit:q?.unit||0,ship:q?.ship||0,duty:q?.duty||0});delete p.sample;p.checks.fill(false,0,5)};
function quoteForm(p,id){
 const q=p.quotes.find(x=>x.id===id)||{id:uid(),name:'',unit:0,ship:0,duty:0,days:0,note:''};
 form('Báo giá',field('name','Nhà cung cấp',q.name,'text','required',true)+number('unit','Giá nhập ($)',q.unit)+number('ship','Ship ($)',q.ship)+number('duty','Thuế nhập + gói ($)',q.duty)+number('days','Số ngày giao',q.days,1)+field('note','Điều kiện đổi trả / nguồn báo giá',q.note,'area','',true),d=>{
  check(d.name&&+d.days>0&&+d.unit>0,'Cần tên, giá nhập và thời gian giao hợp lệ.');
  const x={id:q.id,name:d.name,note:d.note,unit:+d.unit,ship:+d.ship,duty:+d.duty,days:+d.days};
  change(()=>{p.quotes=upsert(p.quotes,[x],q=>q.id);if(p.selected===x.id)applyQuote(p,x)})
 });
}
function costForm(p){
 form('Chi phí / đơn chuẩn',Object.entries(costNames).map(([k,n])=>number(k,n,p.costs[k],'.01',p.selected&&['unit','ship','duty'].includes(k)?'readonly':'')).join('')+'<p class="wide">Nếu đã chọn báo giá, sửa giá nhập, ship và thuế trong Nguồn hàng. Nhập mức phí gộp hiệu dụng của cổng thanh toán và Shopify; tính riêng phần phí khác nếu có.</p>',d=>{
  check(+d.rate<=100&&+d.discount<=+d.price,'Kiểm tra phí (%) và giảm giá.');
  change(()=>{Object.keys(costNames).forEach(k=>p.costs[k]=Number(d[k]));p.checks[4]=false})
 });
}
function offerForm(p){
 const o=p.offer;
 form('Bản nháp Shopify',field('title','Tiêu đề',o.title||p.name,'text','required',true)+field('copy','Mô tả sản phẩm',o.copy,'area','',true)+field('policy','Cam kết giao / hoàn',o.policy,'area','',true)+field('url','URL trang sản phẩm',o.url,'url','placeholder="https://..."',true)+field('code','Mã ưu đãi dùng cho UTM',o.code,'text','required',true),d=>{
  check((!d.url||urlOK(d.url))&&slug(d.code),'Kiểm tra URL và mã ưu đãi.');
  change(()=>{p.offer=d;p.checks[3]=p.checks[4]=false})
 });
}
function postForm(p,id){
 const v=p.posts.find(v=>v.id===id);
 form('Clip '+id,field('channel','Kênh',v.channel,'text','required')+field('date','Ngày đăng',v.date,'date')+field('hook','Câu mở đầu',v.hook,'text','',true)+field('demo','Cảnh minh chứng / CTA',v.demo,'area','',true)+select('status','Trạng thái',v.status,['Ý tưởng','Đã quay','Đã dựng','Đã đăng'],true)+field('link','Link bài đã đăng',v.link,'url','',true),d=>{
  check(slug(d.channel)&&(!d.link||urlOK(d.link)),'Kiểm tra kênh và URL.');
  change(()=>{Object.assign(v,d);p.checks[5]=false});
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
function handle(action,id){
 const p=active(),v=p?.posts.find(v=>v.id===id);
 const del={deleteQuote:['quotes','id'],deleteEvidence:['evidence','id'],deleteMetric:['metrics','key'],deleteOrder:['orders','ref']}[action];
 if(del){const [arr,k]=del;return confirmDo('Xóa dòng?','Xóa khỏi SKU này. Nếu xóa báo giá đang áp dụng, kết quả mẫu và xác nhận kiểm tra sẽ được đặt lại.',()=>change(()=>{p[arr]=p[arr].filter(x=>(k==='key'?metricKey(x):x[k])!==id);if(arr==='quotes'&&id===p.selected)applyQuote(p,null);if(arr==='metrics')p.checks[5]=false;if(arr==='orders')p.checks[6]=false}),'Xóa')}
 switch(action){
 case 'pilot':return pilot();
 case 'demo':if(!p){state=demoState();navigate('home')}return;
 case 'history':return historyDialog();
 case 'retry':return writer?.retry();
 case 'reload':if(!hasPending())return location.reload();
  return confirmDo('Mở bản máy chủ?','Bạn sẽ mất các thay đổi chưa lưu trong tab này. Tải JSON trước nếu cần giữ lại.',()=>{dirtyLocal=false;writer=null;location.reload()},'Bỏ bản tạm và tải lại');
 case 'focus':return change(()=>state.active=id,'Đã về SKU ưu tiên','home');
 case 'nominate':{
  const remove=state.nominee===p.id;
  return confirmDo(remove?'Bỏ ưu tiên '+p.sku+'?':'Ưu tiên '+p.sku+'?',remove?'Giữ toàn bộ dữ liệu. Khóa CSV nháp và liên kết paid cho đến khi chọn lại.':'Chỉ SKU này đi tiếp đến bước xuất bản nháp. Các ứng viên khác vẫn được giữ. Không xác nhận sản phẩm thắng và không tự bật bán.',()=>change(()=>state.nominee=remove?'':p.id,'Đã cập nhật SKU ưu tiên','home'),remove?'Bỏ ưu tiên':'Ưu tiên thử');
 }
 case 'sample':return sampleForm(p);
 case 'rfq':return form('Bản hỏi giá · không tự gửi',field('rfq','Soát lại cấu hình và điều kiện trước khi dùng',`Hello, could you quote the following product for a small US pilot?\n\nProduct: ${p.query||p.name} (our reference: ${p.sku})\nSpecification: [insert exact contents, sizes and packaging]\n\n1. Please quote a sample and 1, 10 and 50 units, itemized in USD. State MOQ and availability.\n2. Separate unit cost, packaging, duties, tracking and shipping for one parcel to a US ZIP code [insert].\n3. Include processing time, typical and maximum transit times, shipment origin and tracking carrier.\n4. Describe your quality checks and terms for damage, incorrect items, missing parcels and returns.\n5. Can you support individual fulfillment? Please confirm sample contents, content rights and applicable compliance documents.\n\nThank you.`,'area','rows="12"',true));
 case 'close':return modal.close();
 case 'menu':document.body.classList.add('menu');$('#scrim').hidden=false;return;
 case 'nav':return navigate(id);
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
 case 'choose':return confirmDo('Áp dụng báo giá?','Cập nhật giá nhập, ship, thuế và xóa xác nhận kiểm mẫu cũ. Dữ liệu lịch sử vẫn giữ nguyên.',()=>change(()=>applyQuote(p,p.quotes.find(q=>q.id===id))));
 case 'costs':return costForm(p);
 case 'offer':return offerForm(p);
 case 'copyListing':return copy(listingText(p));
 case 'listingCSV':{
  check(workflow(state,p).canExport,'Kiểm tra 5 bước đầu, tiêu đề, nội dung và chính sách thực ở Tổng quan và Cửa hàng.');
  const html=esc(p.offer.copy+'\n\n'+p.offer.policy).replace(/\n/g,'<br>');
  return saveCSV(p.sku+'-draft',[['Title','URL handle','Description','Option1 name','Option1 value','SKU','Price','Published on online store','Status'],[p.offer.title,slug(p.sku).replace(/_/g,'-'),html,'Title','Default Title',p.sku,(p.costs.price-p.costs.discount).toFixed(2),'false','draft']]);
 }
 case 'angles':return form('Ba góc bán',p.angles.map((s,i)=>field('a'+i,'Góc '+(i+1),s,'text','required',true)).join('')+'<p class="wide">Đổi tên cập nhật cả báo cáo lịch sử. Dùng SKU mới cho giả thuyết khác.</p>',d=>{check(Object.values(d).every(x=>x&&x.length<=150),'Mỗi góc cần 1–150 ký tự.');change(()=>p.angles=Object.values(d))});
 case 'post':return postForm(p,id);
 case 'postCSV':return saveCSV(p.sku+'-content',[['id','angle','date','channel','hook','demo','status','post_url','organic_url'],...p.posts.map((v,i)=>[v.id,p.angles[Math.floor(i/4)],v.date,v.channel,v.hook,v.demo,v.status,v.link,utm(p,v)])]);
 case 'utm':{
  check(utm(p,v),'Điền URL trang sản phẩm trong Cửa hàng trước.');
  return form('UTM · '+id,field('organic','Organic',utm(p,v),'area','readonly',true)+btn('copyUtm','Sao chép organic','soft',id,'copy')+(workflow(state,p).pass?field('paid','Paid',utm(p,v,true),'area','readonly',true):'<p class="wide">Link paid chỉ hiện khi SKU ưu tiên vượt đủ 10 mốc.</p>'));
 }
 case 'copyUtm':return copy(utm(p,v));
 case 'metric':return metricForm(p,id);
 case 'order':return orderForm(p,id);
 case 'metricsCSV':return saveCSV(p.sku+'-metrics',[metricCols,...p.metrics.filter(r=>filter==='all'||r.medium===filter).map(r=>metricCols.map(k=>r[k]))]);
 case 'sampleCSV':return saveCSV('onelab-template',[metricCols,[day(),'tiktok','organic','unknown',0,0,0,0,0,0,0,0,0,0,0]]);
 case 'orderCSV':{const cols=['ref','date','qty','due','status','paid','refunded','note','sync'];return saveCSV(p.sku+'-orders',[cols,...p.orders.map(o=>cols.map(k=>o[k]))])}
 case 'importMetrics':return upload('metrics');
 case 'snapshot':return upload('snapshot');
 case 'restore':return upload('backup');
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
 try{handle(b.dataset.action,b.dataset.id)}catch(err){notice(err.message)}
});
document.addEventListener('change',e=>{
 const b=e.target;
 try{
  if(b.id==='current')change(()=>state.active=b.value,'Đã chuyển SKU');
  if(b.hasAttribute('data-check'))change(()=>active().checks[+b.dataset.check]=b.checked);
 }catch(err){render();notice(err.message)}
});
$('#content').addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='find'){const q=e.target.query.value.trim();try{change(()=>active().query=q,'Đã cập nhật link tìm kiếm')}catch(err){notice(err.message)}}});
$('#file').onchange=async e=>{
 const file=e.target.files[0],t=e.target.dataset.target,p=active();if(!file)return;
 try{
  check(file.size>0&&file.size<=5*1024*1024,'Cần tệp 1 byte đến 5 MB.');
  const text=await file.text();
  if(t==='backup'){
   const restored=loadWorkspace(JSON.parse(text));
   check(!restored.demo||state.demo||!p,'Không thay không gian thật bằng bản mô phỏng.');
   const target=restored.demo?'Chỉ xem mẫu trong phiên này.':writer?'Ghi vào không gian máy chủ.':'Chỉ dùng tạm ở tab này.';
   return confirmDo('Nhập '+restored.products.length+' SKU?',target+' Thay toàn bộ dữ liệu hiện tại. Hãy sao lưu trước, chỉ nhập bản tin cậy không chứa thông tin khách.',()=>change(()=>state=restored,'Đã nhập JSON','home'),'Khôi phục');
  }
  const isMetrics=t==='metrics',snap=isMetrics?null:JSON.parse(text);
  if(!isMetrics)check(Boolean(snap.demo)===state.demo,'Không trộn tệp mẫu với dữ liệu thật. Chọn đúng không gian.');
  const rows=isMetrics?importMetrics(text,p):shopOrders(snap,p),key=isMetrics?metricKey:o=>o.ref,prop=isMetrics?'metrics':'orders';
  const old=new Set(p[prop].map(key)),count=rows.filter(r=>old.has(key(r))).length;
  confirmDo('Nhập '+rows.length+' dòng cho '+p.sku+'?',count+' dòng trùng khóa sẽ được cập nhật. '+(isMetrics?'Dùng cùng kỳ và tránh cộng trùng tổng kênh.':'Chỉ nhập đơn đúng SKU, không cộng vào Đo lường.'),()=>change(()=>{check(p===active(),'SKU đã thay đổi, hãy chọn lại tệp.');p[prop]=upsert(p[prop],rows,key);p.checks[isMetrics?5:6]=false},'Đã nhập dữ liệu',isMetrics?'chart':'truck'),'Nhập dữ liệu');
 }catch(err){notice(err instanceof SyntaxError?'JSON không hợp lệ.':err.message)}
};
$('#scrim').onclick=closeMenu;document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
init();
})();


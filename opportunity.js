(() => {
'use strict';
const Core=globalThis.OpportunityCore,$=id=>document.getElementById(id),form=$('op-form');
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
 observation_note_required:'Nguồn đã đọc cần có ghi chú anh đã xác nhận gì.',pause_reason_required:'Ghi lý do trước khi tạm dừng.',
 sign_in_required:'Cần mở bản riêng đã đăng nhập để lưu.',storage_unavailable:'Chưa kết nối kho dữ liệu. Bản đang nhập vẫn còn ở màn hình này.',
 case_limit:'Đã đủ 30 hồ sơ trong bản pilot.',not_found:'Không tìm thấy hồ sơ trong tài khoản này.',
 revision_conflict:'Hồ sơ đã đổi ở tab khác. Bản đang nhập vẫn còn; có thể xuất tóm tắt trước khi mở lại bản đã lưu.',
 request_too_large:'Hồ sơ quá dài.'
};
const money=new Intl.NumberFormat('vi-VN',{style:'currency',currency:'USD',maximumFractionDigits:2});
const dec=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1});
const kindLabels={signal:'Tín hiệu thô',pain:'Vướng mắc đã đọc nguồn',context:'Thông tin bổ sung',counter:'Bằng chứng ngược chưa xử lý',counterResolved:'Bằng chứng ngược đã xử lý (ghi lý do)'};
const today=()=>new Date().toISOString().slice(0,10);
let current=null, cases=[], dirty=false,busy=false, version=0;
const status=(message,canReload=false)=>{$('op-status').textContent=message;$('op-reload').hidden=!canReload;};
function el(tag,text='',cls=''){
 const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node;
}
function renderList(){
 $('op-list').replaceChildren(...cases.map(c=>{
  const w=el('div');w.setAttribute('role','listitem');
  const b=el('button',c.title+' · '+(labels[c.state]??'Chưa rõ'),'soft op-list-button');
  b.type='button';b.setAttribute('aria-current',String(c.id===current?.id));b.addEventListener('click',()=>open(c.id));w.append(b);return w;
 }));
 if(!cases.length)$('op-list').append(el('p','Chưa có hồ sơ đã lưu.','op-muted'));
}
function renderDecision(d){
 const title=$('op-gate-title');
 title.className='op-gate--'+d.state;title.textContent=labels[d.state];
 $('op-gate-sub').textContent=d.state==='organic'?'Đủ điều kiện đầu vào để thử nhỏ. Chưa xác nhận đơn hàng.':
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
 const ref=Core.reference(value.url);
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
function numeric(node,err='invalid_offer_cost'){
 if(node.validity.badInput)throw Error(err);
 return node.value===''?null:node.valueAsNumber;
}
function values(){
 const data=Core.defaults();
 data.landed=current?.data?.landed??null;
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
  return min===null&&unitPrice===null?[]:[{min,unitPrice}];
 });
 data.observations=[...$('op-observations').children].flatMap(box=>{
  const row=Object.fromEntries([...box.querySelectorAll('[data-key]')].map(n=>[n.dataset.key,n.value]));
  return row.url||row.note?[row]:[];
 });
 return data;
}
function fill(record){
 current=record;dirty=false;version++;confirmMeasure.checked=false;
 const data=record.data;
 for(const [key,node] of fields)node.value=data[key]??'';
 const cost=data.offerCosts??Core.costDefaults();
 for(const [key,node] of costFields)if(key==='confirmed')node.checked=cost[key];else node.value=cost[key]??'';
 $('op-bulk').replaceChildren();cost.tiers.forEach(addBulk);
 $('op-measurement').open=data.observed!==null;
 $('op-observations').replaceChildren();data.observations.forEach(addObservation);
 const recent=record.history??[];
 $('op-history').replaceChildren(...(recent.length?recent.map(x=>{
  const line=labels[x.assessment.state]??'Chưa rõ';
  const reasons=[...x.assessment.stop,...x.assessment.reviewBar,...x.assessment.next,...x.assessment.notes].slice(0,2);
  return el('li','Bản '+x.revision+' · '+x.updatedAt.slice(0,10)+' · '+line+(reasons.length?' · '+reasons.map(k=>items[k]).join(' '):'')+(x.assessment.tested?' · Mẫu '+x.assessment.tested.sku+' · '+x.assessment.tested.observed+' '+x.assessment.tested.unit:''));
 }):[el('li','Chưa có bản đã lưu.')]));
 form.hidden=false;$('op-empty').hidden=true;
 renderDecision(record.assessment??Core.review(data,today(),record.sampleBasis));renderList();
}
function changed(){
 dirty=true;version++;status('Có thay đổi chưa lưu.');
 try{const d=values();if(!d.title)d.title='Bản đang sửa';const clean=Core.profile(d,today());renderDecision(Core.review(clean,today(),confirmMeasure.checked?Core.bindMeasurement(clean):current?.sampleBasis));}catch(e){renderDecision(Core.review(Core.defaults(),today()));$('op-money').textContent=notices[e.message]??'Chưa thể đánh giá bản đang nhập.';}
}
function allowed(){return !busy&&(!dirty||window.confirm('Bỏ các thay đổi chưa lưu ở hồ sơ này?'));}
function lock(value){busy=value;form.inert=value;form.setAttribute('aria-busy',String(value));$('op-new').disabled=value;$('op-cadia').disabled=value;}
async function req(path,method='GET',body){
 const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),12000);
 try{
  const r=await fetch('./api/opportunities'+path,{method,credentials:'same-origin',cache:'no-store',signal:ac.signal,
   ...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(data.error??'storage_unavailable');
  return data;
 }catch(e){if(e?.name==='AbortError')throw Error('storage_unavailable');throw e;}finally{clearTimeout(timer);}
}
async function refresh(){
 try{cases=(await req('')).cases;renderList();}catch(e){$('op-list').replaceChildren(el('p',notices[e.message]??'Chưa đọc được danh sách.'));}
}
async function readCase(id){
 lock(true);
 try{fill(await req('/'+id));status('Đã mở bản đã lưu.');}
 catch(e){status(notices[e.message]??'Chưa tải được hồ sơ.');}
 finally{lock(false);}
}
function open(id){ if(allowed())void readCase(id); }
function safeMarketListing(ref){
 if(!ref)return '';
 const u=new URL(ref);
 if(['www.walmart.com','business.walmart.com'].includes(u.hostname)&&/^\/ip\/\d{4,16}$/.test(u.pathname))return 'Walmart US';
 if(u.hostname==='www.target.com'&&/^\/p\/[a-z0-9-]+\/A-\d{5,14}$/i.test(u.pathname))return 'Target';
 if(u.hostname==='www.homedepot.com'&&/^\/p\/[a-z0-9-]+\/\d{7,14}$/i.test(u.pathname))return 'Home Depot';
 return '';
}
function fresh(handoff,example=false){
 if(!allowed())return;
 const d=example?Core.cadiaExample():Core.defaults();
 if(handoff){
  if(typeof handoff.title==='string'&&handoff.title.length<=100)d.title=handoff.title;
  if(typeof handoff.keyword==='string'&&handoff.keyword.length<=80)d.keyword=handoff.keyword;
  const ref=Core.reference(handoff.alternative?.url);
  const market=safeMarketListing(ref);
  if(market){
   d.alternative=market+' · tham khảo đang chào bán';
   d.alternativeUrl=ref;d.alternativeDate=today();
  }
  const data=Array.isArray(handoff.links)?handoff.links.slice(0,3):[];
  const seen=new Set();
  for(const link of data){
   const url=Core.reference(link);if(!url||seen.has(url)||!/^https:\/\/(?:lifehacks|diy)\.stackexchange\.com\/questions\/\d+$/.test(url))continue;
   seen.add(url);d.observations.push({kind:'signal',date:today(),url,note:'Tín hiệu từ Radar, chưa đọc xác nhận.'});
  }
 }
 fill({id:crypto.randomUUID(),revision:0,data:d});
 if(handoff||example)dirty=true;
 status(example?'Đã mở hồ sơ thật chưa lưu. Chưa có giá giao từng đơn hay mẫu đã thử.':handoff?'Đã chuyển gợi ý thô. Đọc nguồn trước khi nâng nhãn.':'Hồ sơ mới chưa lưu.');fields.get('title').focus();
}
$('op-new').addEventListener('click',()=>fresh());
$('op-cadia').addEventListener('click',()=>fresh(null,true));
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
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
$('op-reload').addEventListener('click',()=>{if(current?.revision)open(current.id);});
form.addEventListener('submit',async e=>{
 e.preventDefault();if(busy||!current)return;
 let data;try{data=Core.profile(values(),today());}catch(err){status(notices[err.message]??'Hồ sơ chưa hợp lệ.');return;}
 const {id,revision}=current, savedHistory=current.history??[];
 const ticket=version;lock(true);
 try{
  const saved=await req('/'+id,'PUT',{revision,data,recordMeasurement:confirmMeasure.checked});
  if(ticket!==version)return;
  fill({...saved,history:[{revision:saved.revision,updatedAt:saved.updatedAt,assessment:saved.assessment},...savedHistory].slice(0,12)});
  status('Đã lưu bản '+saved.revision+' · '+labels[saved.assessment.state]+'.');
  await refresh();
 }catch(err){status(notices[err.message]??'Chưa lưu được. Bản đang nhập vẫn còn.',err.message==='revision_conflict'&&revision>0);}
 finally{lock(false);}
});
$('op-export').addEventListener('click',()=>{
 if(!current)return;
 let data;try{data=Core.profile(values(),today());}catch(err){status(notices[err.message]??'Chưa xuất được.');return;}
 const a=Core.review(data,today(),confirmMeasure.checked?Core.bindMeasurement(data):current.sampleBasis);
 const documentData={date:today(),market:'US',state:labels[a.state],revision:dirty||!current.revision?null:current.revision,
  title:data.title,segment:data.segment,problem:data.problem,alternative:data.alternative,gap:data.gap,hypothesis:data.hypothesis,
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
 let h;
 if(location.hash==='#radar')try{
  const store='onelab.opportunity-handoff.v1';h=JSON.parse(sessionStorage.getItem(store)||'null');sessionStorage.removeItem(store);
  history.replaceState(null,'',location.pathname);
 }catch{/* start empty */}
 if(h&&typeof h==='object')fresh(h);
 await refresh();
}
void init();
})();

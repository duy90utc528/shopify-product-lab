/* OneLab. USD. Pure calculations and bounded file parsers, shared by browser + tests. */
(function(scope){
'use strict';
const uid=()=>globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)+Date.now().toString(36);
const day=(n=0)=>{const d=new Date(); d.setDate(d.getDate()+n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const money=x=>Math.round((x+Number.EPSILON)*100)/100;
const num=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e9;
const urlOK=s=>{try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password}catch{return false}};
const check=(condition,message='Dữ liệu không hợp lệ')=>{if(!condition)throw new Error(message)};
const statusList=['Đã thu tiền','Đang đóng gói','Đang giao','Đã giao','Yêu cầu trả','Đã hoàn','Đã hủy','Chờ xử lý'];
const sources=['Nhu cầu','Giao dịch','Phản hồi','Cạnh tranh','Nguồn hàng'];
const scoreNames=['Nhu cầu mới','Biên lãi','Demo thật','Khác biệt','Giao & đổi trả'];
const weights=[30,25,20,15,10];
const criteria=['Đã thử mẫu và xác nhận chất lượng','Có báo giá đến Mỹ, tracking và quy trình đổi trả','Đã kiểm tra an toàn, nhãn hiệu và quyền dùng hình ảnh','Đã đăng đúng SKU, mô tả và chính sách giao/đổi trả','Đã thử checkout, phí và khả năng nhận tiền','Đã đối chiếu UTM và số liệu đơn hàng','Đã đối chiếu các đơn đã giao, lỗi và chi phí hoàn'];
const costNames={price:'Giá bán',discount:'Giảm giá',shippingIn:'Ship khách trả',unit:'Giá nhập',ship:'Ship đến khách',duty:'Thuế nhập + đóng gói',rate:'Phí theo doanh thu (%)',flat:'Phí cố định / đơn',reserve:'Dự phòng hoàn / đơn',other:'Biến phí khác / đơn',buffer:'Chi phí tăng thêm / đơn',keep:'Mức muốn giữ / đơn'};
const metricCols=['date','channel','medium','creative','sessions','cart','checkout','orders','customers','refundOrders','revenue','refunds','cost','content','spend'];
const numeric=metricCols.slice(4);
const mediumList=['organic','paid','unknown'];
const fields={sessions:'Phiên',cart:'Phiên thêm giỏ',checkout:'Phiên checkout',orders:'Đơn đã thu',customers:'Khách mới',refundOrders:'Đơn hoàn toàn bộ',revenue:'Doanh thu',refunds:'Tiền hoàn',cost:'Tổng biến phí',content:'Chi phí nội dung',spend:'Tiền quảng cáo'};
const draftProduct=(name='',sku='')=>({id:uid(),name,sku,query:'',buyer:'',difference:'',scores:[0,0,0,0,0],evidence:[],quotes:[],selected:'',checks:criteria.map(()=>false),costs:Object.fromEntries(Object.keys(costNames).map(k=>[k,0])),offer:{title:'',copy:'',policy:'',url:'',code:'o1'},angles:['Nỗi đau cụ thể','Demo đối chứng','Gỡ rào cản'],posts:Array.from({length:12},(_,i)=>({id:'a'+(Math.floor(i/4)+1)+'h'+(Math.floor(i/2)%2+1)+'v'+(i%2+1),channel:'tiktok',date:'',hook:'',demo:'',status:'Ý tưởng',link:''})),metrics:[],orders:[]});
const rank=p=>money(p.scores.reduce((s,n,i)=>s+weights[i]*n/5,0));
const calc=c=>{const revenue=money(c.price-c.discount+c.shippingIn),cost=money(c.unit+c.ship+c.duty+c.flat+Math.max(0,revenue)*c.rate/100+c.reserve+c.other),cm=money(revenue-cost),goal=money(cm-c.keep),stress=money(goal-c.buffer);return {revenue,cost,cm,goal,stress,margin:revenue>0?cm/revenue:null}};
function aggregate(rows){
 const a=Object.fromEntries(numeric.map(k=>[k,money(rows.reduce((s,r)=>s+r[k],0))]));
 a.net=money(a.revenue-a.refunds);a.profit=money(a.net-a.cost-a.content-a.spend);a.cac=a.customers?money(a.spend/a.customers):null;a.p100=a.sessions?money(a.profit*100/a.sessions):null;a.cvr=a.sessions?a.orders/a.sessions:null;return a;
}
function gate(p){
 const rows=p.metrics.filter(r=>r.medium==='organic'),a=aggregate(rows),c=calc(p.costs),sales=rows.filter(r=>r.orders>r.refundOrders);
 const days=new Set(sales.map(r=>r.date)).size, clips=new Set(sales.filter(r=>p.posts.some(v=>v.id===r.creative)).map(r=>r.creative)).size;
 const delivered=p.orders.filter(r=>r.status==='Đã giao').length;
 const issues=p.orders.some(r=>r.status==='Yêu cầu trả'||overdue(r));
 const perOrder=a.orders?money((a.profit/a.orders)-p.costs.keep-p.costs.buffer):null;
 const cap=perOrder===null?null:Math.min(c.stress,perOrder);
 const rules=[
 ['Ít nhất 10 đơn organic sau hoàn toàn bộ',a.orders-a.refundOrders>=10],
 ['Đơn phát sinh từ 3 ngày và 2 clip có nguồn riêng',days>=3&&clips>=2],
 ['Đã giao ít nhất 3 đơn, không trễ hoặc tồn yêu cầu trả',delivered>=3&&!issues],
 ['Mẫu, cửa hàng và đối soát đã kiểm tra',p.checks.every(Boolean)&&!!p.quotes.find(q=>q.id===p.selected)&&urlOK(p.offer.url)],
 ['Có giá vốn, mức giữ lại, dự phòng và kịch bản xấu',p.costs.unit>0&&p.costs.keep>0&&p.costs.reserve>0&&p.costs.buffer>0&&a.cost>0],
 ['Trần CAC sau kịch bản xấu vẫn dương',cap!==null&&cap>0]
 ];
 return {rules,pass:rules.every(r=>r[1]),cap,days,clips,delivered,a};
}
function overdue(o){return !!o.due&&o.due<day()&&[0,1,2,7].includes(statusList.indexOf(o.status))}
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[Đđ]/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
function utm(p,v,paid=false){
 if(!urlOK(p.offer.url))return '';
 const u=new URL(p.offer.url);const tags={utm_source:slug(v.channel),utm_medium:paid?'paid_social':'organic_social',utm_campaign:'us_'+slug(p.sku)+'_'+slug(p.offer.code),utm_content:v.id};
 for(const [k,x] of Object.entries(tags))u.searchParams.set(k,x);return u.href;
}
const csv=rows=>'\uFEFF'+rows.map(r=>r.map(v=>{let s=String(v??'');if(/^[\s]*[=+@\-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}).join(',')).join('\r\n');
function parseCSV(text){
 const rows=[];let row=[],cell='',quoted=false,ended=false;
 text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else{quoted=false;ended=true}}else cell+=c;continue}
  if(c===','||c==='\n'||c==='\r'){
    row.push(cell);cell='';ended=false;
    if(c!==','){if(row.some(x=>x.trim()))rows.push(row);row=[];if(c==='\r'&&text[i+1]==='\n')i++}
  }else if(!cell&&!ended&&c==='"')quoted=true;
  else{check(!ended&&c!=='"','CSV có dấu nháy sai');cell+=c}
 }
 check(!quoted,'CSV chưa đóng dấu nháy');row.push(cell);if(row.some(x=>x.trim()))rows.push(row);
 return rows;
}
const metricKey=r=>[r.date,r.channel,r.medium,r.creative].join('|');
function validateMetric(r,p,today=day()){
 check(validDate(r.date)&&r.date<=today,'Ngày báo cáo phải hợp lệ, không ở tương lai');
 check(/^[a-z0-9_]{1,48}$/.test(r.channel)&&mediumList.includes(r.medium),'Kênh hoặc loại traffic không hợp lệ');
 check(r.creative==='unknown'||p.posts.some(v=>v.id===r.creative),'Mã clip không có trong kế hoạch');
 check(numeric.every(k=>num(r[k]))&&numeric.slice(0,6).every(k=>Number.isInteger(r[k])),'Cần số không âm; số lượt/đơn phải nguyên');
 check(r.cart<=r.sessions&&r.checkout<=r.sessions&&r.customers<=r.orders&&r.refundOrders<=r.orders,'Kiểm tra số phiên, khách mới hoặc số đơn hoàn');
 check(r.medium!=='organic'||r.spend===0,'Traffic organic không có chi quảng cáo');
 check(r.refunds<=r.revenue&&(!r.orders||r.revenue>0),'Đối chiếu hoàn theo ngày gốc của đơn và doanh thu');
}
function importMetrics(text,p){
 const [header,...rows]=parseCSV(text);
 check(header?.join(',')===metricCols.join(',')&&rows.length&&rows.length<=5000,'Dùng đúng mẫu CSV của OneLab (1–5000 dòng)');
 const seen=new Set();
 return rows.map((row,i)=>{
  try{
   check(row.length===header.length,'Sai số cột');const data={};
   header.forEach((k,j)=>{let s=row[j].trim();if(numeric.includes(k)){check(/^\d+(?:\.\d{1,2})?$/.test(s),'Kiểm tra '+k);data[k]=Number(s)}else data[k]=s});
   validateMetric(data,p);const key=metricKey(data);check(!seen.has(key),'Trùng ngày/kênh/loại/clip');seen.add(key);return data;
  }catch(e){throw new Error('Dòng '+(i+2)+': '+e.message)}
 });
}
function upsert(oldRows,rows,key){
 const map=new Map(oldRows.map(r=>[key(r),r]));rows.forEach(r=>map.set(key(r),r));return [...map.values()];
}
function checkText(s,max=5000){return typeof s==='string'&&s.length<=max}
const texts=(obj,fields)=>fields.every(k=>checkText(obj[k]));
function validateState(s,today=day()){
 check(s?.schema==='onelab/v1'&&typeof s.demo==='boolean'&&Array.isArray(s.products)&&s.products.length>0&&s.products.length<=250,'Định dạng sao lưu không hỗ trợ');
 check(s.products.some(p=>p.id===s.active)&&new Set(s.products.map(p=>p.id)).size===s.products.length&&new Set(s.products.map(p=>p.sku.toLowerCase())).size===s.products.length,'Trùng SKU hoặc thiếu sản phẩm đang chọn');
 check(s.nominee===undefined||s.nominee===''||s.products.some(p=>p.id===s.nominee),'SKU ưu tiên không tồn tại');
 for(const p of s.products){
  check(['scores','checks','angles','evidence','quotes','posts','orders','metrics'].every(k=>Array.isArray(p[k])),'Thiếu danh sách dữ liệu');
  for(const rows of [p.evidence,p.quotes])check(rows.every(r=>checkText(r.id,80)&&r.id.trim())&&new Set(rows.map(r=>r.id)).size===rows.length,'Mã dòng rỗng hoặc trùng');
  if(p.sample!==undefined){
   const v=p.sample;
   check(v&&texts(v,['date','result','note','quote'])&&['pass','fail','pending'].includes(v.result)&&(!v.date||validDate(v.date))&&
    (v.result==='pending'||(v.date&&v.note.trim()&&v.quote===p.selected&&v.quote&&p.quotes.some(q=>q.id===v.quote))),'Mẫu phải có ngày, ghi chú và đúng báo giá đã chọn');
  }
  check(texts(p,['id','name','sku','query','buyer','difference','selected'])&&p.name.trim()&&/^[A-Za-z0-9_-]{1,48}$/.test(p.sku)&&/^[A-Za-z0-9_-]{1,80}$/.test(p.id));
  check(p.scores.length===weights.length&&p.scores.every(x=>Number.isInteger(x)&&x>=0&&x<=5)&&p.checks.length===criteria.length&&p.checks.every(x=>typeof x==='boolean'));
  check(p.angles.length===3&&p.angles.every(x=>checkText(x,150)));
  check(Object.keys(costNames).every(k=>num(p.costs[k]))&&p.costs.rate<=100&&p.costs.discount<=p.costs.price);
  check(texts(p.offer,['title','copy','policy','url','code'])&&(!p.offer.url||urlOK(p.offer.url)));
  check(p.evidence.every(e=>texts(e,['id','source','date','url','note'])&&sources.includes(e.source)&&validDate(e.date)&&urlOK(e.url)));
  check(p.quotes.every(q=>texts(q,['id','name','note'])&&['unit','ship','duty','days'].every(k=>num(q[k])))&&(!p.selected||p.quotes.some(q=>q.id===p.selected)));
  const def=draftProduct();check(p.posts.length===12&&p.posts.every((v,i)=>v.id===def.posts[i].id&&texts(v,['date','channel','hook','demo','status','link'])&&(!v.link||urlOK(v.link))&&(!v.date||validDate(v.date))));
  check(p.orders.every(o=>texts(o,['ref','date','due','status','note'])&&statusList.includes(o.status)&&validDate(o.date)&&(!o.due||validDate(o.due))&&num(o.paid)&&num(o.refunded)&&Number.isInteger(o.qty)&&o.qty>0));
  check(new Set(p.orders.map(r=>r.ref)).size===p.orders.length);
  p.metrics.forEach(r=>validateMetric(r,p,today));check(new Set(p.metrics.map(metricKey)).size===p.metrics.length);
 }
 return s;
}
function shopOrders(s,p){
 check(s?.schema==='shopify-ops/v1'&&s.currency==='USD'&&Array.isArray(s.orders)&&s.orders.length<=5000,'Cần ảnh chụp shopify-ops/v1 bằng USD');
 const rows=s.orders.filter(r=>r.sku===p.sku).map(r=>{
  check(/^S-[0-9a-f]{16}$/.test(r.ref)&&validDate(r.date)&&Number.isInteger(r.qty)&&r.qty>0&&num(r.paid)&&num(r.refunded)&&typeof r.cancelled==='boolean'&&['financialStatus','fulfillmentStatus','returnStatus'].every(k=>/^[A-Z_]{1,50}$/.test(r[k])),'Đơn không đúng định dạng');
  const old=p.orders.find(o=>o.ref===r.ref);
  const hard=r.financialStatus==='REFUNDED'?5:r.cancelled?6:['IN_PROGRESS','INSPECTION_COMPLETE','RETURNED','RETURN_REQUESTED'].includes(r.returnStatus)?4:null;
  const auto=['FULFILLED'].includes(r.fulfillmentStatus)?2:['IN_PROGRESS','PARTIALLY_FULFILLED'].includes(r.fulfillmentStatus)?1:r.financialStatus==='PAID'?0:7;
  const keep=old&&(['Đã giao','Đã hoàn','Đã hủy','Yêu cầu trả'].includes(old.status)||[0,1,2].includes(auto)&&statusList.indexOf(old.status)<=2&&statusList.indexOf(old.status)>auto);
  return {ref:r.ref,date:r.date,qty:r.qty,paid:r.paid,refunded:r.refunded,due:old?.due||'',note:old?.note||'',status:hard!==null?statusList[hard]:keep?old.status:statusList[auto],sync:[r.financialStatus,r.fulfillmentStatus,r.returnStatus].join(' · ')};
 });
 check(rows.length>0,'Không tìm thấy SKU khớp chính xác: '+p.sku);
 check(new Set(rows.map(r=>r.ref)).size===rows.length,'Có mã đơn trùng lặp');return rows;
}
function demoState(){
 const p=draftProduct('Bộ thêu charm mini','DEMO-01');
 p.query='beginner needlepoint kit';p.buyer='Người lớn mới học thêu tại Mỹ';p.difference='Chỉ phân màu sẵn, đủ móc và mặt lưng, có video từng bước.';p.scores=[4,4,5,4,3];
 p.evidence=[{id:uid(),source:'Nhu cầu',date:day(-12),url:'https://www.etsy.com/seller-handbook/article/1473931456647',note:'Kiểm tra xu hướng bộ thêu cho người mới. Chưa xác nhận doanh số SKU.'}];
 p.quotes=[{id:'q1',name:'Xưởng A · mẫu',unit:8,ship:5,duty:1,days:8,note:'Báo giá giả lập'},{id:'q2',name:'Xưởng B · mẫu',unit:9,ship:6,duty:1.2,days:5,note:'Báo giá giả lập'}];p.selected='q1';
 p.checks=[true,true,true,true,true,false,false];
 Object.assign(p.costs,{price:39,unit:8,ship:5,duty:1,rate:4,flat:.44,reserve:2,buffer:5,keep:7});
 p.offer={title:'Your first bag charm, stitch by stitch',copy:'A beginner-friendly craft kit with sorted thread, clasp, backing and a step-by-step guide.',policy:'Replace this example with verified delivery and return terms.',url:'https://example.com/products/charm',code:'o1'};
 p.angles=['Không biết chọn chỉ','Từ mũi đầu đến móc túi','Người mới có làm được?'];
 p.posts.forEach((v,i)=>{v.date=day(i-6);v.status=i<7?'Đã đăng':i<9?'Đã quay':'Ý tưởng';v.hook=['Which thread goes where?','I have never stitched before.','One stitch to a finished charm.','What is actually in the kit?','How do I attach the clasp?','Is this really for beginners?'][Math.floor(i/2)];v.demo=['Quay tay chọn từng bó chỉ theo màu.','Cận cảnh đường thêu, lắp mặt lưng và móc.','Quay người mới làm thật, giữ cả đoạn khó.'][Math.floor(i/4)]});
 p.metrics=[32,47,40,63,58,94,82].map((sessions,i)=>{const orders=[0,1,0,2,1,2,2][i];return {date:day(i-6),channel:'tiktok',medium:'organic',creative:p.posts[i].id,sessions,cart:Math.round(sessions/9),checkout:Math.round(sessions/16),orders,customers:orders,refundOrders:0,revenue:39*orders,refunds:0,cost:18*orders,content:3,spend:0}});
 p.orders=p.metrics.flatMap((r,i)=>Array.from({length:r.orders},(_,j)=>({ref:'M-'+(100+i*2+j),date:r.date,due:day(i),qty:1,paid:39,refunded:0,status:statusList[i<4?3:i<6?2:1],note:'Đơn minh họa'})));
 return {schema:'onelab/v1',demo:true,active:p.id,products:[p]};
}
// Operational gates are deliberately independent of self-reported scores.
// Evidence is grouped by host/provider; this is not proof a source is independent.
function inspect(p){
 const entries=p.evidence.filter(e=>e.note.trim()&&e.date<=day()&&urlOK(e.url));
 const hosts=new Set(entries.map(e=>new URL(e.url).hostname.toLowerCase().replace(/^(www|m)\./,'')));
 const signals=sources.map(k=>({name:k,count:entries.filter(e=>e.source===k).length}));
 const checks=[
  ['Nêu rõ khách hàng và khác biệt',!!(p.buyer.trim()&&p.difference.trim())],
  ['Có tín hiệu nhu cầu',signals[0].count>0],
  ['Có giao dịch SKU tương tự, không chỉ giá đăng',signals[1].count>0],
  ['Có phản hồi từ người dùng',signals[2].count>0],
  ['Có đối thủ để so sánh',signals[3].count>0],
  ['Có từ 3 tên miền nguồn khác nhau',hosts.size>=3]
 ];
 const gaps=checks.filter(r=>!r[1]).map(r=>r[0]);
 return {hosts:hosts.size,signals,checks,gaps,pass:!gaps.length,covered:checks.length-gaps.length};
}
function shortlist(items){
 return items.map(p=>({p,review:inspect(p),score:rank(p)}))
  .sort((a,b)=>b.review.covered-a.review.covered||b.score-a.score||a.p.sku.localeCompare(b.p.sku));
}
function mergePilot(old,pilot){
 validateState(pilot);check(!pilot.demo&&pilot.products.every(p=>!p.metrics.length&&!p.orders.length),'Hồ sơ không phải bản nghiên cứu');
 if(!old.products.length||old.demo)return validateState(pilot);
 const additions=pilot.products.filter(p=>!old.products.some(x=>p.id===x.id||p.sku.toLowerCase()===x.sku.toLowerCase()));
 check(additions.length,'Các ứng viên này đã có trong danh sách. Không ghi đè.');
 return validateState({...old,products:[...old.products,...additions]});
}
function economics(c){
 const base=calc(c);
 const netFactor=1-c.rate/100;
 const required=c.unit+c.ship+c.duty+c.flat+c.reserve+c.other+c.keep+c.buffer;
 const minPrice=netFactor>0&&c.unit>0?money(Math.max(0,Math.ceil((required/netFactor+c.discount-c.shippingIn-1e-8)*100)/100)):null;
 const maxLanded=c.price>0?money(base.revenue*netFactor-c.flat-c.reserve-c.other-c.keep-c.buffer):null;
 return {...base,minPrice,maxLanded};
}
function workflow(state,p){
 const focus=p.id===state.nominee,review=inspect(p),g=gate(p);
 const offers=p.quotes.filter(q=>q.unit>0&&q.name.trim()&&q.days>=1);
 const count=new Set(offers.map(q=>q.name.trim().toLowerCase())).size;
 const selected=offers.find(q=>q.id===p.selected);
 const goodQuote=!!selected&&['unit','ship','duty'].every(k=>selected[k]===p.costs[k]);
 const sample=p.sample?.quote===p.selected&&p.selected?p.sample:null;
 const tested=sample?.result==='pass'&&!!sample.note.trim()&&!!sample.date&&sample.date<=day()&&p.checks[0];
 const costs=p.costs;
 const priced=costs.price>costs.discount&&costs.reserve>0&&costs.keep>0&&costs.buffer>0&&costs.unit>0&&(costs.flat>0||costs.rate>0);
 const profit=calc(costs).stress>0;
 const offer=p.offer;
 const copy=!!(offer.title.trim()&&offer.copy.trim()&&offer.policy.trim()&&slug(offer.code))&&!/draft only|do not publish/i.test(offer.policy);
 const launched=copy&&urlOK(offer.url)&&p.checks[3]&&p.checks[4];
 const published=p.posts.filter(v=>v.status==='Đã đăng'&&v.date&&v.date<=day()&&v.hook.trim()&&v.demo.trim()&&urlOK(v.link));
 const videos=new Set(published.map(v=>v.link)).size;
 const organic=p.metrics.filter(r=>r.medium==='organic');
 const matched=organic.filter(r=>r.orders>r.refundOrders&&r.sessions>0&&published.some(v=>v.id===r.creative&&slug(v.channel)===r.channel&&v.date<=r.date));
 const tracked=new Set(matched.map(r=>r.creative)).size;
 const measured=tracked>=2&&new Set(matched.map(r=>r.date)).size>=3&&organic.every(r=>!r.orders||r.cost>0)&&p.checks[5];
 const delivery=p.orders.filter(o=>o.status==='Đã giao'&&o.paid>o.refunded&&o.date<=day()).length;
 const issues=p.orders.filter(o=>overdue(o)||o.status==='Yêu cầu trả');
 const ready=focus&&review.pass&&goodQuote&&count>=2&&tested&&p.checks[1]&&p.checks[2]&&priced&&profit;
 const stages=[
  ['Sàng lọc','search',review.pass,review.gaps.length?'Cần kiểm chứng: '+review.gaps[0]:'Đã ghi đủ 6 tiêu chí nghiên cứu'],
  ['Chốt một SKU','search',focus,focus?'Đang ưu tiên '+p.sku:'Chọn một giả thuyết để thử, không phải tuyên bố thắng'],
  ['So báo giá','box',count>=2&&goodQuote&&p.checks[1],count<2?'Cần 2 nhà cung cấp khác nhau, có giá và thời gian giao':!goodQuote?'Áp dụng một báo giá cho SKU':'Đối chiếu giao hàng, tracking và đổi trả'],
  ['Kiểm mẫu','box',!!(tested&&p.checks[2]),sample?.result==='fail'?'Mẫu không đạt. Dừng, đổi nguồn hoặc thử lại.':tested?'Xác nhận an toàn và quyền sử dụng':'Thử mẫu thật và ghi kết quả cho báo giá đã chọn'],
  ['Lợi nhuận','wallet',priced&&profit,!priced?'Nhập giá, phí thanh toán, dự phòng hoàn, mức giữ và chi phí tăng':profit?'Còn lãi sau kịch bản xấu':'Kịch bản xấu không còn dư địa. Đàm phán lại hoặc dừng.'],
  ['Trang Shopify','store',launched,!copy?'Thay nội dung nháp bằng thông tin và chính sách đã xác minh':'Xác nhận URL thật, trang bán, checkout và nhận tiền'],
  ['Thử organic','video',videos===12,videos+'/12 clip có nội dung, ngày đăng và URL riêng'],
  ['Đo lường','chart',measured,tracked+' clip có đơn. Cần 2 clip, 3 ngày, phiên, chi phí và đối soát UTM.'],
  ['Giao & hoàn','truck',delivery>=3&&!issues.length&&p.checks[6],issues.length?issues.length+' đơn trễ hoặc có yêu cầu trả cần xử lý':delivery+'/3 đơn giao có thu tiền. Xác nhận đối soát.'],
  ['Xét thử ads','wallet',g.pass&&!state.demo,g.rules.find(r=>!r[1])?.[0]||'Chỉ cân nhắc thử nhỏ; không bảo đảm có lãi']
 ].map(([name,page,ok,why])=>({name,page,ok,why}));
 stages[9].ok=stages.every(s=>s.ok);
 const first=stages.find(s=>!s.ok);
 const next=issues.length?stages[8]:first;
 return {review,stages,next,ready,pass:!first&&!state.demo,canExport:ready&&copy&&!state.demo,videos,count,tracked,g};
}

// Independent optimistic-concurrency queue: at most one request in flight,
// snapshots coalesce; a failed write never advances the revision.
function workspaceWriter(revision,send,onChange){
 let pending=null,busy=false,error=null;
 const status=()=>({revision,busy,dirty:!!pending,error});
 const update=()=>onChange(status());
 async function flush(){
  if(busy||!pending||error)return;
  busy=true;update();
  try{
   while(pending){
    const current=pending;
    const result=await send({revision,state:current});
    check(result?.revision===revision+1,'Máy chủ trả phiên bản không hợp lệ');
    revision=result.revision;if(pending===current)pending=null;
   }
  }catch(e){error=e}
  finally{busy=false;update()}
 }
 return {status,queue(snapshot){check(!snapshot.demo,'Không lưu mẫu lên máy chủ');pending=JSON.parse(JSON.stringify(snapshot));return flush()},
  retry(){check(error?.status!==409,'Tải bản hiện tại và mở lại bản máy chủ trước.');error=null;return flush()}};
}

const api={inspect,shortlist,economics,workflow,mergePilot,workspaceWriter,uid,day,validDate,money,num,urlOK,check,statusList,sources,scoreNames,weights,criteria,costNames,metricCols,numeric,mediumList,fields,draftProduct,rank,calc,aggregate,gate,overdue,slug,utm,csv,parseCSV,metricKey,validateMetric,importMetrics,upsert,validateState,shopOrders,demoState};
if(typeof module!=='undefined')module.exports=api;else scope.Lab=api;
})(globalThis);

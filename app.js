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
const storageKey='onelab.local.v1';let memoryOnly=false,raw=null,state,page='home',filter='all',timer,readOnly=false;
try{raw=localStorage.getItem(storageKey);if(raw){state=validateState(JSON.parse(raw))}}catch{if(raw)readOnly=true;else memoryOnly=true}
state=state||demoState();
const active=()=>state.products.find(p=>p.id===state.active);
const getPage=()=>Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'home';
page=getPage();
const notice=(s)=>{const el=$('#toast');el.textContent=s;el.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('show'),4200)};
function save(){
 validateState(state);
 if(!memoryOnly){
  check(!readOnly,'Bản cũ không hợp lệ. Xuất dữ liệu cũ rồi khôi phục qua mục Dữ liệu.');
  check(localStorage.getItem(storageKey)===raw,'Dữ liệu đã đổi ở tab khác. Tải lại trang trước khi sửa.');
  const json=JSON.stringify(state);localStorage.setItem(storageKey,json);raw=json;
 }
}
function change(fn,message='Đã lưu',next=''){
 const previous=JSON.stringify(state);
 try{fn();save()}catch(e){state=JSON.parse(previous);throw e}
 if(next)navigate(next);else render();
 notice(memoryOnly?'Chỉ lưu tạm. Hãy sao lưu JSON trước khi đóng.':message);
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
function render(){
 const p=active();document.title=pages[page]+' · OneLab';
 $('#sidebar').innerHTML=`<div class="brand"><i><b></b><b></b><b></b></i>OneLab</div>
 <nav>${navLink('home')}<small>SẢN PHẨM</small>${['search','box','store'].map(navLink).join('')}<small>VẬN HÀNH</small>${['video','chart','truck','wallet'].map(navLink).join('')}</nav>
 <div class="space"></div>${navLink('data')}<div class="connection"><i></i> ${memoryOnly?'Chỉ lưu tạm':'Lưu tại trình duyệt'}<br><span>Shopify · nhập thủ công</span></div>`;
 $('#top').innerHTML=`<div class="tools">${btn('menu','Menu','mobile')}<div class="picker"><span>SKU</span><select aria-label="Chọn sản phẩm" id="current">${state.products.map(x=>`<option value="${esc(x.id)}" ${p.id===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></div></div>
 <div class="tools">${badge('US · USD','market')}${state.demo?badge('Dữ liệu mẫu','amber'):''}${state.demo?btn('start','Bắt đầu','primary'):btn('new','Thêm SKU','primary','','plus')}</div>`;
 $('#content').innerHTML=(memoryOnly||readOnly?tip(memoryOnly?'Không truy cập được bộ nhớ trình duyệt. Dữ liệu chỉ lưu tạm; xuất JSON trước khi đóng.':'Không đọc được bản cũ. Tự lưu đã tắt để tránh ghi đè. Xem mục Dữ liệu.'):'')+({home,search,box,store,video,chart,truck,wallet,data}[page])(p);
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
 const g=gate(p);
 return `<div class="row"><b>${g.rules.filter(r=>r[1]).length}/6 điều kiện</b>${badge(state.demo?'Mẫu · không chạy ads':g.pass?'Có thể thử nhỏ':'Chưa chạy ads',!state.demo&&g.pass?'green':'amber')}</div>${bar(g.rules.filter(r=>r[1]).length/6*100)}<div class="conditions">${g.rules.map(([s,b])=>`<div class="${b?'ok':''}"><i>${b?icon('check'):''}</i>${esc(s)}</div>`).join('')}</div>`;
}
function home(p){
 const a=aggregate(p.metrics),g=gate(p),done=p.posts.filter(v=>v.status==='Đã đăng').length;
 const next=[
 [!p.evidence.length,'search','Đính kèm bằng chứng nhu cầu'],
 [!p.selected||p.checks.slice(0,3).some(x=>!x),'box','Kiểm tra mẫu & nguồn hàng'],
 [!p.costs.price||!p.costs.keep,'wallet','Tính trần thu hút khách mới'],
 [!p.offer.url||p.checks.slice(3,5).some(x=>!x),'store','Chuẩn bị trang bán và checkout'],
 [p.orders.some(overdue),'truck','Kiểm tra các đơn trễ hẹn'],
 [!done,'video','Lên kế hoạch video đầu tiên'],
 [!p.metrics.length,'chart','Nhập kết quả organic'],
 [done<12,'video','Hoàn tất vòng thử nội dung'],
 [!p.checks[6],'truck','Đối soát giao hàng và hoàn tiền'],
 [true,'wallet',!state.demo&&g.pass?'Kiểm tra giới hạn thử ads':'Đọc điều kiện trước khi thử ads']
 ].find(r=>r[0]);
 const pending=p.orders.filter(r=>[0,1,2,4,7].includes(statusList.indexOf(r.status))).length;
 return lead('Tổng quan',p.name+'  ·  '+p.sku+'  /  Tất cả kỳ đã nhập',btn('metric','Nhập số liệu','primary','','plus'))+
 `<div class="kpis">${kpi('Doanh thu thuần',p.metrics.length?usd(a.net):'—',p.metrics.length?a.orders+' đơn đã thu':'Chưa ghi số liệu')}${kpi('Lãi đóng góp',p.metrics.length?usd(a.profit):'—','Sau chi phí nội dung và ads',a.profit<0?'loss':'')}${kpi('Đơn / phiên',pct(a.cvr),a.sessions+' phiên vào cửa hàng')}${kpi('Đơn cần theo dõi',pending,p.orders.filter(overdue).length+' đơn trễ hẹn')}</div>
 <div class="split"><div class="stack">
 ${card('Doanh thu thuần',trend(p),badge('7 ngày gần nhất'))}
 ${card('Công việc tiếp theo',`<div class="row next"><div><h3>${esc(next[2])}</h3><p>${done}/12 video đã đăng · ${p.checks.filter(Boolean).length}/7 bước đã xác nhận</p></div>${goto(next[1],'Tiếp tục','primary')}</div>`)}
 </div><div class="stack">
 ${card('Điều kiện thử quảng cáo',gateBody(p)+goto('wallet','Xem cách tính','text'))}
 </div></div>
 ${card('Hiệu quả theo nguồn',byGroup(p.metrics,r=>r.medium),goto('chart','Chi tiết','text'))}`;
}
function search(p){
 const q=encodeURIComponent(p.query||p.name),links=[['Google Trends','https://trends.google.com/trends/explore?date=today%203-m&geo=US&q='+q],['Giao dịch eBay US','https://www.ebay.com/sch/i.html?LH_Sold=1&LH_Complete=1&_nkw='+q],['YouTube','https://www.youtube.com/results?search_query='+q],['TikTok','https://www.tiktok.com/search?q='+q],['Meta Ad Library','https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&q='+q+'&search_type=keyword_unordered'],['Reddit','https://www.reddit.com/search/?q='+q]];
 return lead('Tìm sản phẩm','Khám phá toàn cầu. Kiểm chứng giá, nhu cầu và khả năng giao tại Mỹ.',btn('new','Thêm ứng viên','primary','','plus'))+
 card('Bảng xếp hạng',table(['Ứng viên','SKU','Điểm / 100','Bằng chứng',''],[...state.products].sort((a,b)=>rank(b)-rank(a)).map(x=>['<b>'+esc(x.name)+'</b>',esc(x.sku),rank(x),x.evidence.length,x===p?badge('Đang chọn','green'):btn('switch','Chọn','text',x.id)])),btn('product','Sửa & chấm điểm','soft',p.id,'edit'))+
 `<div class="split"><div class="stack">${card('Tìm bằng chứng',`<form id="find" class="tools"><input aria-label="Từ khóa" name="query" value="${esc(p.query||p.name)}" placeholder="Từ khóa sản phẩm hoặc vấn đề" required maxlength="180"><button class="primary">Cập nhật link</button></form><div class="links">${links.map(([k,h])=>ext(h,k)).join('')}</div><p>Tìm thủ công trên nguồn gốc. So 4 tuần gần nhất với 4 tuần trước, kiểm tra mùa vụ. Lượt xem không chứng minh doanh số.</p>`)}
 ${card('Nhật ký bằng chứng',p.evidence.length?p.evidence.map(e=>row(ext(e.url,e.source)+' · '+esc(e.date)+'<p>'+esc(e.note)+'</p>',controls(e.id,'evidence','deleteEvidence'))).join(''):empty('Lưu ngày, URL và nhận định cho mỗi tín hiệu.'),btn('evidence','Ghi nguồn','soft','','plus'))}</div>
 <div class="stack">${card('Điểm giả thuyết',`<div class="big">${rank(p)} <small>/ 100</small></div>${scoreNames.map((name,i)=>`<div class="row"><span>${name} · ${weights[i]}%</span><b>${p.scores[i]}/5</b></div>${bar(p.scores[i]*20)}`).join('')}${tip('Bạn tự chấm 0–5; 0 là chưa có bằng chứng. Điểm cao không bảo đảm bán được.')}`)}
 ${card('Định vị','<b>Khách hàng</b><p>'+esc(p.buyer||'Chưa ghi')+'</p><b>Điểm khác biệt</b><p>'+esc(p.difference||'Chưa ghi')+'</p>'+goto('box'))}</div></div>`;
}
const checks=(p,from,to)=>criteria.slice(from,to).map((x,i)=>`<label class="check"><input type="checkbox" data-check="${from+i}" ${p.checks[from+i]?'checked':''}><span>${esc(x)}</span></label>`).join('');
function box(p){
 const q=p.quotes.find(q=>q.id===p.selected);
 return lead('Nguồn hàng','Báo giá tính cho một đơn chuẩn giao đến Mỹ, bằng USD.',btn('quote','Thêm báo giá','primary','','plus'))+
 card('So sánh chi phí',p.quotes.length?table(['Nhà cung cấp','Giá nhập','Vận chuyển','Thuế + gói','Tổng','Số ngày','', ''],p.quotes.map(x=>['<b>'+esc(x.name)+'</b><p>'+esc(x.note)+'</p>',usd(x.unit),usd(x.ship),usd(x.duty),'<b>'+usd(x.ship+x.unit+x.duty)+'</b>',x.days,q===x?badge('Đang áp dụng','green'):btn('choose','Áp dụng','soft',x.id),controls(x.id,'quote','deleteQuote')])):empty('Thêm ít nhất hai báo giá để so sánh.'))+
 card('Kiểm chứng trước khi bán',checks(p,0,3)+tip('Chọn nhà cung cấp để cập nhật giá nhập, vận chuyển, thuế và đóng gói trong bảng lợi nhuận. Chi phí lịch sử không đổi.'),goto('wallet','Tính lợi nhuận'));
}
const listingText=p=>[p.offer.title||p.name,p.offer.copy,p.offer.policy].filter(Boolean).join('\n\n');
function store(p){
 return lead('Cửa hàng','Soạn nội dung cho một trang sản phẩm. Không tự đăng lên Shopify.',btn('offer','Sửa bản nháp','primary','','edit'))+
 `<div class="split"><div class="stack">${card('Trang sản phẩm',`<div class="preview"><small>${esc(p.sku)} · US</small><h2>${esc(p.offer.title||p.name)}</h2><strong>${p.costs.price?usd(p.costs.price-p.costs.discount):'Chưa đặt giá'}</strong><p>${esc(p.offer.copy||'Viết nỗi đau, cách dùng và bằng chứng từ mẫu thật.')}</p><p>${esc(p.offer.policy||'Thêm chính sách vận chuyển, trả hàng và hoàn tiền.')}</p></div><div class="tools">${btn('copyListing','Sao chép nội dung','soft','','copy')}${btn('listingCSV','CSV bản nháp','soft','','download')}</div>${tip('Tệp sản phẩm chỉ tạo bản nháp. Soát giá, tồn kho, ảnh, vận chuyển, thuế và trạng thái trong Shopify trước khi đăng.')}`)}
 </div><div class="stack">${card('Đường dẫn & ưu đãi',row('Mã ưu đãi',esc(p.offer.code))+row('URL',ext(p.offer.url,'Mở trang')||'Chưa có')+goto('video','Lập kế hoạch nội dung'))}${card('Kiểm tra mở bán',checks(p,3,5)+ext('https://admin.shopify.com/','Mở Shopify Admin'))}</div></div>`;
}
function video(p){
 return lead('Thử nghiệm nội dung','3 góc bán × 2 câu mở đầu × 2 lần quay · cùng giá, ưu đãi và trang đích.',btn('angles','Đặt 3 góc','soft','','edit')+btn('postCSV','Xuất lịch','primary','','download'))+
 tip('Dùng clip thật để chứng minh. Link bio dùng chung không thể quy đơn về từng clip: chọn unknown. Sao chép link chỉ tạo UTM, không đăng video.')+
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
 <div class="kpis">${kpi('Phiên',rows.length?a.sessions:'—',a.cart+' phiên thêm giỏ')}${kpi('Đã thu',rows.length?a.orders:'—',a.checkout+' phiên checkout')}${kpi('Lãi / 100 phiên',usd(a.p100),usd(a.profit)+' đóng góp')}${kpi('Khách mới',rows.length?a.customers:'—',a.refundOrders+' đơn hoàn toàn bộ')}</div>`+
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
 const c=calc(p.costs),g=gate(p),paid=aggregate(p.metrics.filter(r=>r.medium==='paid'));
 return lead('Lợi nhuận & quảng cáo','Kịch bản cho một đơn chuẩn. USD, không tính thuế bán hàng thu hộ.',btn('costs','Sửa chi phí','primary','','edit'))+
 `<div class="kpis">${kpi('Thu / đơn',usd(c.revenue),'Sau giảm giá + ship thu')}${kpi('Biến phí / đơn',usd(c.cost),'Gồm dự phòng hoàn')}${kpi('Lãi trước ads',usd(c.cm),pct(c.margin)+' trên doanh thu')}${kpi('CAC mục tiêu',usd(c.goal),'Sau dự phòng xấu: '+usd(c.stress),c.stress<=0?'loss':'')}</div>
 <div class="split"><div class="stack">${card('Cấu phần theo đơn',Object.entries(costNames).map(([key,label])=>row(esc(label),'<b>'+(key==='rate'?p.costs.rate+'%':usd(p.costs[key]))+'</b>')).join(''))}</div>
 <div class="stack">${card('Điều kiện thử nhỏ',gateBody(p)+row('Trần CAC thận trọng',usd(g.cap))+tip('Mốc gợi ý, không bảo đảm thắng. Lấy mức thấp hơn giữa dự phóng và lãi organic/đơn, trừ mức muốn giữ và chi phí tăng. Không tự chạy ads.'))}
 ${card('Kiểm tra paid',row('Chi quảng cáo',usd(paid.spend))+row('Khách mới',paid.customers)+row('CAC đã đo',usd(paid.cac))+row('Đóng góp sau ads',usd(paid.profit))+tip('Chỉ xem xét tăng khi nhiều ngày có CAC dưới trần, đóng góp dương và giao hàng ổn. Lãi đóng góp chưa trừ chi phí cố định và thuế thu nhập.'))}</div></div>`;
}
function data(p){
 return lead('Dữ liệu & sao lưu','Dữ liệu chỉ nằm trên trình duyệt và thiết bị đang dùng.')+
 card('Không gian làm việc',`<p>${state.products.length} SKU · ${state.demo?'Dữ liệu giả lập. Dùng “Bắt đầu” để tạo không gian sạch.':'Đang dùng dữ liệu của bạn.'}</p>
 <div class="tools">${btn('backup','Sao lưu toàn bộ JSON','primary','','download')}${btn('restore','Khôi phục JSON','soft')}${state.demo?btn('start','Bắt đầu','soft'):''}${readOnly?btn('raw','Tải bản cũ','soft'):''}</div>
 ${tip('Sao lưu trước khi đổi trình duyệt hoặc xóa dữ liệu. Không lưu mật khẩu, mã API, đường dẫn bí mật hay thông tin khách hàng. Mở một tab duy nhất để tránh xung đột.')}`)+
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
const applyQuote=(p,q)=>{p.selected=q?.id||'';Object.assign(p.costs,{unit:q?.unit||0,ship:q?.ship||0,duty:q?.duty||0});p.checks[0]=p.checks[1]=false};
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
  change(()=>Object.assign(v,d));
 });
}
async function copy(text){
 try{await navigator.clipboard.writeText(text);notice('Đã sao chép')}catch{form('Sao chép thủ công',field('text','Nội dung',text,'area','readonly',true));modal.querySelector('textarea').select()}
}
function handle(action,id){
 const p=active(),v=p.posts.find(v=>v.id===id);
 const del={deleteQuote:['quotes','id'],deleteEvidence:['evidence','id'],deleteMetric:['metrics','key'],deleteOrder:['orders','ref']}[action];
 if(del){const [arr,k]=del;return confirmDo('Xóa dòng?','Chỉ xóa khỏi dữ liệu cục bộ của SKU này.',()=>change(()=>{p[arr]=p[arr].filter(x=>(k==='key'?metricKey(x):x[k])!==id);if(arr==='quotes'&&id===p.selected)applyQuote(p,null);if(arr==='metrics')p.checks[5]=false;if(arr==='orders')p.checks[6]=false}),'Xóa')}
 switch(action){
 case 'close':return modal.close();
 case 'menu':document.body.classList.add('menu');$('#scrim').hidden=false;return;
 case 'nav':return navigate(id);
 case 'filter':filter=id;return render();
 case 'switch':return change(()=>state.active=id,'Đã chuyển SKU','search');
 case 'new':return manageProduct(null);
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
  check(p.costs.price-p.costs.discount>0&&p.offer.copy&&p.offer.title&&!state.demo,'Dùng dữ liệu thật và điền đủ giá, tiêu đề, mô tả trước khi xuất bản nháp.');
  const html=esc(p.offer.copy+'\n\n'+p.offer.policy).replace(/\n/g,'<br>');
  return saveCSV(p.sku+'-draft',[['Title','URL handle','Description','Option1 name','Option1 value','SKU','Price','Published on online store','Status'],[p.offer.title,slug(p.sku).replace(/_/g,'-'),html,'Title','Default Title',p.sku,(p.costs.price-p.costs.discount).toFixed(2),'false','draft']]);
 }
 case 'angles':return form('Ba góc bán',p.angles.map((s,i)=>field('a'+i,'Góc '+(i+1),s,'text','required',true)).join('')+'<p class="wide">Đổi tên cập nhật cả báo cáo lịch sử. Dùng SKU mới cho giả thuyết khác.</p>',d=>{check(Object.values(d).every(x=>x&&x.length<=150),'Mỗi góc cần 1–150 ký tự.');change(()=>p.angles=Object.values(d))});
 case 'post':return postForm(p,id);
 case 'postCSV':return saveCSV(p.sku+'-content',[['id','angle','date','channel','hook','demo','status','post_url','organic_url'],...p.posts.map((v,i)=>[v.id,p.angles[Math.floor(i/4)],v.date,v.channel,v.hook,v.demo,v.status,v.link,utm(p,v)])]);
 case 'utm':{
  check(utm(p,v),'Điền URL trang sản phẩm trong Cửa hàng trước.');
  return form('UTM · '+id,field('organic','Organic',utm(p,v),'area','readonly',true)+btn('copyUtm','Sao chép organic','soft',id,'copy')+(gate(p).pass&&!state.demo?field('paid','Paid',utm(p,v,true),'area','readonly',true):'<p class="wide">Link paid chỉ hiện khi dữ liệu thật qua 6 điều kiện.</p>'));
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
 case 'raw':return download('onelab-old.json',raw,'application/json');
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
   const restored=validateState(JSON.parse(text));
   return confirmDo('Thay toàn bộ dữ liệu?',restored.products.length+' SKU · '+(restored.demo?'Mẫu':'Dữ liệu thật')+'. Chỉ dùng bản sao lưu tin cậy. Tải bản hiện tại trước khi tiếp tục.',()=>{const was=readOnly;readOnly=false;try{change(()=>state=restored,'Đã khôi phục','home')}catch(e){readOnly=was;throw e}},'Khôi phục');
  }
  const isMetrics=t==='metrics',snap=isMetrics?null:JSON.parse(text);
  if(!isMetrics)check(Boolean(snap.demo)===state.demo,'Không trộn tệp mẫu với dữ liệu thật. Chọn đúng không gian.');
  const rows=isMetrics?importMetrics(text,p):shopOrders(snap,p),key=isMetrics?metricKey:o=>o.ref,prop=isMetrics?'metrics':'orders';
  const old=new Set(p[prop].map(key)),count=rows.filter(r=>old.has(key(r))).length;
  confirmDo('Nhập '+rows.length+' dòng cho '+p.sku+'?',count+' dòng trùng khóa sẽ được cập nhật. '+(isMetrics?'Dùng cùng kỳ và tránh cộng trùng tổng kênh.':'Chỉ nhập đơn đúng SKU, không cộng vào Đo lường.'),()=>change(()=>{check(p===active(),'SKU đã thay đổi, hãy chọn lại tệp.');p[prop]=upsert(p[prop],rows,key);p.checks[isMetrics?5:6]=false},'Đã nhập dữ liệu',isMetrics?'chart':'truck'),'Nhập dữ liệu');
 }catch(err){notice(err instanceof SyntaxError?'JSON không hợp lệ.':err.message)}
};
$('#scrim').onclick=closeMenu;document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
render();
})();


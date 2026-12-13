/* Optional seed-less view from FastMoss; no storage, export, auto-fetch or scoring. */
(function(root){
'use strict';
const ELIGIBLE=['new','top'];
const number=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0?x:null;
function radarRows(data,feed,now=Date.now()){
 const expires=Date.parse(data?.expiresAt);
 if(data?.provider!=='fastmoss_radar'||data.feed!==feed||!ELIGIBLE.includes(feed)||data.market!=='US'||
    data.windowDays!==(feed==='new'?3:1)||typeof data.date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(data.date)||
    !Number.isFinite(expires)||expires<=now||!Array.isArray(data.rows)||data.rows.length>10)
   throw Error('Bảng không hợp lệ hoặc đã hết hạn.');
 return {...data,expires:Math.min(expires,now+30*60*1000),rows:data.rows.filter(x=>x&&typeof x.id==='string'&&/^\d{5,32}$/.test(x.id)&&typeof x.title==='string'&&x.title.trim()&&x.title.length<=480)
  .map(x=>({id:x.id,title:x.title,category:typeof x.category==='string'?x.category.slice(0,100):'',units:number(x.units),gmv:number(x.gmv),price:number(x.price)}))};
}
function buildRadarBody(feed,category,confirmed){
 if(!ELIGIBLE.includes(feed)||confirmed!==true)throw Error('Cần xác nhận dùng hạn mức cho đúng bảng.');
 const id=String(category??'').trim();
 if(id&&(!/^\d{1,10}$/.test(id)||Number(id)<1||Number(id)>1e10))throw Error('Mã danh mục phải là số nguyên dương.');
 return {feed,...(id?{categoryId:Number(id)}:{}),acknowledgePaid:true};
}
if(typeof module!=='undefined'){module.exports={radarRows,buildRadarBody};return;}
const $=id=>document.getElementById(id),status=t=>{$('radar-status').textContent=t;};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dollars=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const units=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
let enabled=false,pending=false,current=null,timer;
const buttons=()=>{$('radar-go').disabled=!enabled||pending||!$('radar-consent').checked;};
const controls=['radar-feed','radar-category'];
for(const id of controls)$(id).addEventListener(id==='radar-category'?'input':'change',()=>{$('radar-consent').checked=false;buttons();});
$('radar-consent').addEventListener('change',buttons);
function clearReport(message){
 clearTimeout(timer);current=null;$('radar-result').replaceChildren();$('radar-result').hidden=true;
 if(message)status(message);
}
function show(report){
 clearReport();current=report;
 const fmt=(n,fn)=>n===null?'—':fn.format(n);
 const results=$('radar-result');results.hidden=false;
 results.innerHTML='<h3>'+ (report.feed==='new'?'Mới niêm yết · kỳ 3 ngày':'Bán nhiều · kỳ 1 ngày') +'</h3><p class="quiet">FastMoss báo cáo · TikTok Shop US · ngày đối chiếu '+esc(report.date)+'. Chỉ trang đầu. Không suy lãi, không cộng hai bảng.</p>'+
  (report.rows.length?'<div class="scroll"><table><thead><tr><th>Sản phẩm theo nguồn</th><th>SL báo cáo</th><th>GMV nếu rõ USD</th><th>Giá hiển thị</th><th></th></tr></thead><tbody>'+
   report.rows.map((x,i)=>'<tr><td><strong>'+esc(x.title)+'</strong><div class="quiet">'+esc(x.category)+' · ID '+esc(x.id)+'</div></td><td>'+fmt(x.units,units)+'</td><td>'+fmt(x.gmv,dollars)+'</td><td>'+fmt(x.price,dollars)+'</td><td><button type="button" class="soft radar-pick" data-radar-row="'+i+'">Dò loại sản phẩm</button></td></tr>').join('')+
   '</tbody></table></div>':'<p>Nguồn không trả sản phẩm phù hợp với bảng này.</p>');
 timer=setTimeout(()=>clearReport('Bảng đã hết hạn xem.'),Math.max(0,report.expires-Date.now()));
}
function expire(){if(current&&current.expires<=Date.now())clearReport('Bảng đã hết hạn xem.');}
window.addEventListener('pageshow',expire);
document.addEventListener('visibilitychange',expire);
$('radar-result').addEventListener('click',e=>{
 const id=e.target.closest('[data-radar-row]')?.dataset.radarRow;
 if(id===undefined||!current)return;
 expire();if(!current)return;
 const x=current.rows[Number(id)];
 const match=x&&root.DiscoveryEngine?.entity(x.title);
 const seed=$('seed');
 seed.value=match?.kind==='product'?match.name.slice(0,80):'';
 seed.dispatchEvent(new Event('input',{bubbles:true}));
 seed.scrollIntoView({block:'center'});seed.focus({preventScroll:true});
 status(seed.value?'Đã gợi ý loại hàng. Sửa thành cụm không chứa thương hiệu rồi chuẩn bị lượt tra cứu, không gọi nguồn tự động.':
  'Tên listing chưa tách được loại hàng rõ. Nhập lại tên loại sản phẩm chung, không sao chép tên shop, thương hiệu hoặc mẫu mã.');
});
function error(code){
 return ({provider_not_configured:'Chưa cấu hình nguồn dữ liệu.',provider_quota:'Nguồn báo hết quota.',rate_limited:'Tạm dừng do giới hạn nội bộ.',provider_timeout:'Nguồn hết thời gian chờ; không tự gọi lại.',paid_confirmation_required:'Cần xác nhận dùng hạn mức.',provider_auth_failed:'Nguồn từ chối khóa API.',provider_invalid_response:'Phản hồi không khớp tài liệu nguồn.'})[code]??'Không đọc được bảng; không dùng dữ liệu mẫu thay dữ liệu thật.';
}
$('radar-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!enabled||pending)return;
 let body;
 try{body=buildRadarBody($('radar-feed').value,$('radar-category').value,$('radar-consent').checked);}
 catch(err){status(err.message);return;}
 pending=true;$('radar-consent').checked=false;buttons();clearReport();status('Đang đọc một bảng FastMoss. Không gọi thêm hoặc thử lại tự động.');
 const controller=new AbortController(),limit=setTimeout(()=>controller.abort(),26000);
 try{
  const r=await fetch('./api/research/radar',{method:'POST',credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  let x;
  try{x=await r.json();}catch{throw Error(error());}
  if(!r.ok)throw Error(error(x?.error));
  const view=radarRows(x,body.feed);show(view);status('Đã đọc '+view.rows.length+' mục trong phiên này. Chưa xác nhận sản phẩm thắng.');
 }catch(err){status(err.name==='AbortError'?error('provider_timeout'):err.message);}
 finally{clearTimeout(limit);pending=false;buttons();}
});
fetch('./api/research/capabilities',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null)
 .then(x=>{enabled=x?.fastmoss_radar===true;status(enabled?'FastMoss đã cấu hình. Chỉ trừ hạn mức khi bạn bật xác nhận và chạy.':'FastMoss chưa kết nối. Không có bảng mẫu gắn nhãn dữ liệu thật.');buttons();})
 .catch(()=>status('Chưa kiểm tra được kết nối FastMoss.'));
})(globalThis);

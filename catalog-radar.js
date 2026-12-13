/* Private discovery. No automatic scans, export, remote scripts or storage. */
(() => {
'use strict';
const SCOPE='home_storage';
const SOURCE='https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt';
const $=id=>document.getElementById(id);
const element=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
const dollars=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const state={enabled:false,catalogBusy:false,listingBusy:false,listingTimer:null,listingExpiry:0};
const fail=(s)=>{throw Error(s);};
const errors={rate_limited:'Vừa đọc nguồn hoặc đã hết hạn mức hôm nay. Hãy thử lại sau.',
 provider_not_configured:'Chưa có cấu hình eBay Browse production được duyệt.',
 provider_auth_failed:'Nguồn từ chối quyền truy cập.',
 provider_timeout:'Nguồn hết thời gian chờ, không thử lại tự động.',
 provider_invalid_response:'Nguồn trả dữ liệu không đúng định dạng. Không dùng dữ liệu giả thay thế.'};
async function read(path){
 const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),26000);
 try {
  const res=await fetch('./api/research/'+path,{method:'POST',credentials:'same-origin',cache:'no-store',signal:ac.signal,
   headers:{'content-type':'application/json'},body:JSON.stringify({scope:SCOPE})});
  const data=await res.json();
  if(!res.ok)fail(errors[data?.error]??'Chưa đọc được nguồn thật.');
  return data;
 } finally {clearTimeout(timer);}
}
function renderCatalog(d){
 const now=Date.parse(d?.runAt);
 if(d?.scope!==SCOPE||d.kind!=='category_only'||d.provider!=='google_taxonomy'||d.locale!=='en-US'||d.market!=='US'||
    d.source!==SOURCE||!Number.isFinite(now)||!/^\d{4}-\d\d-\d\d$/.test(d.version)||
    !Array.isArray(d.rows)||d.rows.length<1||d.rows.length>6)fail('Không xác minh được danh mục Google.');
 const cards=d.rows.map(x=>{
  if(!x||typeof x.id!=='string'||!/^\d{1,10}$/.test(x.id)||typeof x.seed!=='string'||!/^[a-z][a-z -]{1,79}$/.test(x.seed)||
    typeof x.name!=='string'||!x.name.trim()||x.name.length>100||typeof x.path!=='string'||x.path.length>240)
    fail('Một nhóm không khớp dữ liệu danh mục.');
  const card=element('article',null,'card');
  const go=element('button','Dùng cụm này để tra nhu cầu','soft');
  go.type='button';go.addEventListener('click',()=>{
   const seed=$('seed');seed.value=x.seed;seed.dispatchEvent(new Event('input',{bubbles:true}));
   seed.scrollIntoView({block:'center'});seed.focus({preventScroll:true});
  });
  card.append(element('strong',x.name),element('p',x.seed),element('p','Nhóm Google '+x.id+' · Chưa có dữ liệu nhu cầu','quiet'),go);
  return card;
 });
 const status=$('catalog-status'),link=element('a','Google Merchant Center');
 link.href=SOURCE;link.target='_blank';link.rel='noopener noreferrer';
 status.replaceChildren(document.createTextNode(cards.length+' nhóm, chưa xếp hạng. Nguồn: '),link,
   document.createTextNode(' en-US · phiên bản '+d.version+' · đọc '+new Date(now).toISOString()+'. Không phải mặt hàng đang bán, volume hay doanh số.'));
 $('catalog-results').replaceChildren(...cards);$('catalog-results').hidden=false;
}
function clearListings(note){
 clearTimeout(state.listingTimer);state.listingExpiry=0;
 $('category-results').replaceChildren();$('category-results').hidden=true;
 if(note)$('category-status').textContent=note;
}
function listingLink(url){
 try{
  const x=new URL(url);
  if(x.origin==='https://www.ebay.com'&&!x.username&&!x.password&&!x.hash&&/^\/itm\/\d{9,16}$/.test(x.pathname)&&
      (!x.search||/^\?var=\d{9,16}$/.test(x.search)))return x.href;
 }catch{}
 return null;
}
function renderListings(d){
 const expiry=Date.parse(d?.expiresAt),now=Date.parse(d?.runAt),clock=Date.now();
 if(d?.provider!=='ebay_browse'||d.kind!=='active_listings'||d.market!=='US'||d.scope!==SCOPE||d.sort!=='newlyListed'||
   !Number.isFinite(expiry)||!Number.isFinite(now)||expiry<=clock||expiry-now!==1800000||
   !Array.isArray(d.rows)||d.rows.length>12)fail('Không xác minh được danh mục eBay.');
 const list=element('ul');
 for(const row of d.rows){
  const url=listingLink(row?.url);
  if(!url||row.currency!=='USD'||typeof row.title!=='string'||!row.title.trim()||row.title.length>160||
    !Number.isFinite(row.price)||row.price<=0)continue;
  const li=element('li'),a=element('a',row.title);
  a.href=url;a.target='_blank';a.rel='noopener noreferrer';
  li.append(a,document.createTextNode(' · '+dollars.format(row.price)));list.append(li);
 }
 const n=list.childElementCount;
 $('category-status').textContent='eBay Mỹ · '+new Date(now).toISOString()+' · '+n+
  ' tin trong mẫu đầu tiên. Đây là giá chào, chưa gồm ship/thuế và không phải số đã bán.';
 $('category-results').replaceChildren(n?list:element('p','Không có tin đủ điều kiện để hiển thị.'));
 $('category-results').hidden=false;
 state.listingExpiry=Math.min(expiry,clock+1800000);
 state.listingTimer=setTimeout(()=>clearListings('Kết quả đã hết hạn. Bấm để lấy lại nếu cần.'),state.listingExpiry-clock);
}
function expire(){if(state.listingExpiry&&state.listingExpiry<=Date.now())clearListings('Kết quả đã hết hạn.');}
window.addEventListener('pageshow',expire);document.addEventListener('visibilitychange',expire);
$('catalog-go').addEventListener('click',async()=>{
 if(state.catalogBusy)return;
 state.catalogBusy=true;$('catalog-go').disabled=true;
 $('catalog-results').hidden=true;$('catalog-results').replaceChildren();$('catalog-status').textContent='Đang đọc danh mục Google…';
 try{renderCatalog(await read('catalog'));}
 catch(e){$('catalog-status').textContent=e.name==='AbortError'?errors.provider_timeout:'Không đọc được danh mục: '+e.message;}
 finally{state.catalogBusy=false;$('catalog-go').disabled=false;}
});
$('category-go').addEventListener('click',async()=>{
 if(!state.enabled||state.listingBusy)return;
 state.listingBusy=true;$('category-go').disabled=true;clearListings('Đang đọc đúng một trang tin eBay Mỹ…');
 try{renderListings(await read('category-listings'));}
 catch(e){clearListings(e.name==='AbortError'?errors.provider_timeout:e.message);}
 finally{state.listingBusy=false;$('category-go').disabled=!state.enabled;}
});
fetch('./api/research/capabilities',{credentials:'same-origin',cache:'no-store'}).then(async res=>{
 if(!res.ok)throw Error('capabilities');
 const config=await res.json();state.enabled=config?.ebay_browse===true;
 $('category-go').disabled=!state.enabled;
 $('category-status').textContent=state.enabled?'Đã cấu hình eBay Browse. Chưa đọc nguồn cho đến khi anh bấm.':
 'Đọc tự động cần quyền production được eBay duyệt. Không cần gói săn hàng; trong lúc đó có thể mở danh mục bằng liên kết ở trên.';
}).catch(()=>{$('category-status').textContent='Không xác minh được cấu hình eBay.';});
})();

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
const listingFeeds=['product_videos','creators'];
const listingId=value=>typeof value==='string'&&/^\d{5,32}$/.test(value);
function listingCreatorOverlap(videos,creators){
 const ids=new Set(creators.filter(row=>listingId(row.id)).map(row=>row.id));
 const known=new Set(videos.filter(row=>row.url&&!row.needsReview&&listingId(row.creatorId)).map(row=>row.creatorId));
 return [...known].filter(id=>ids.has(id)).length;
}
if(typeof module!=='undefined'){module.exports={radarRows,buildRadarBody,listingCreatorOverlap};return;}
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
   report.rows.map((x,i)=>'<tr><td><strong>'+esc(x.title)+'</strong><div class="quiet">'+esc(x.category)+' · ID '+esc(x.id)+'</div></td><td>'+fmt(x.units,units)+'</td><td>'+fmt(x.gmv,dollars)+'</td><td>'+fmt(x.price,dollars)+'</td><td><button type="button" class="soft radar-pick" data-radar-row="'+i+'">Dò loại sản phẩm</button><button type="button" class="soft" data-radar-social-row="'+i+'">Xem video hoặc creator</button></td></tr>').join('')+
   '</tbody></table></div>':'<p>Nguồn không trả sản phẩm phù hợp với bảng này.</p>');
 timer=setTimeout(()=>clearReport('Bảng đã hết hạn xem.'),Math.max(0,report.expires-Date.now()));
}
function expire(){if(current&&current.expires<=Date.now())clearReport('Bảng đã hết hạn xem.');}
window.addEventListener('pageshow',expire);
document.addEventListener('visibilitychange',expire);
$('radar-result').addEventListener('click',e=>{
 const socialRow=e.target.closest('[data-radar-social-row]')?.dataset.radarSocialRow;
 if(socialRow!==undefined){
  expire();const item=current?.rows[Number(socialRow)];if(!item)return;
  prepareSocialLookup('product_videos',item.id);
  return;
 }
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
let socialPending=false,socialTimer,listingTimer,preparedVideoReview=null,videoReview=null;
const listingLookups=new Map();
const listingButtons={product_videos:$('radar-listing-videos'),creators:$('radar-listing-creators')};
const usesKeyword=feed=>['videos','products'].includes(feed);
const notifySocialState=()=>document.dispatchEvent(new Event('onelab-fastmoss-state'));
function activeListing(){
 const feed=$('radar-social-feed').value,id=$('radar-social-input').value.trim();
 return listingFeeds.includes(feed)&&listingId(id)?id:'';
}
function renderListingLookups(){
 const now=Date.now();
 let nextExpiry=Infinity;
 for(const [id,reports] of listingLookups){
  for(const [feed,report] of reports){
   const expires=Date.parse(report.expiresAt);
   if(expires<=now)reports.delete(feed);
   else nextExpiry=Math.min(nextExpiry,expires);
  }
  if(!reports.size)listingLookups.delete(id);
 }
 clearTimeout(listingTimer);
 if(Number.isFinite(nextExpiry))listingTimer=setTimeout(renderListingLookups,nextExpiry-now);
 const id=activeListing(),reports=listingLookups.get(id);
 const videos=reports?.get('product_videos'),creators=reports?.get('creators');
 $('radar-listing-session').hidden=!reports;
 $('radar-listing-title').textContent=reports?'Kết quả đã tra · listing '+id:'';
 $('radar-listing-summary').textContent=reports?[
  videos?videos.rows.length+' video trong trang đã đọc':'Chưa có kết quả video trong phiên',
  creators?creators.rows.length+' creator trong trang đã đọc':'Chưa có kết quả creator trong phiên',
  videos?.rows.length&&creators?.rows.length?
   listingCreatorOverlap(videos.rows,creators.rows)+' mã creator khớp giữa hai trang FastMoss':''
 ].filter(Boolean).join(' · '):'';
 for(const [feed,button] of Object.entries(listingButtons)){
  button.hidden=!reports?.has(feed);
  button.disabled=socialPending;
 }
}
function rememberListing(data){
 if(!listingFeeds.includes(data.feed))return;
 const reports=listingLookups.get(data.productId)??new Map();
 const expiresAt=new Date(Math.min(Date.parse(data.expiresAt),Date.parse(data.runAt)+30*60000)).toISOString();
 reports.set(data.feed,{...data,expiresAt});
 listingLookups.delete(data.productId);
 listingLookups.set(data.productId,reports);
 if(listingLookups.size>6)listingLookups.delete(listingLookups.keys().next().value);
}
function syncSocialForm(){
 const feed=$('radar-social-feed').value;
 $('radar-social-input-label').textContent=usesKeyword(feed)?'Từ khóa':'Mã listing TikTok Shop US';
 $('radar-social-cost').textContent='Tôi đồng ý dùng 1 lượt FastMoss, khoảng '+(feed==='creators'?'$0,02':'$0,01')+' theo bảng giá công khai.';
 $('radar-social-confirm').checked=false;
 renderListingLookups();
}
function prepareSocialLookup(feed,value,review=null){
 if(!enabled||socialPending)return;
 const panel=$('radar-social'),input=$('radar-social-input');
 $('radar-social-feed').value=feed;input.value=value;
 preparedVideoReview=review;
 syncSocialForm();
 panel.closest('.disc-radar').open=true;panel.open=true;
 input.focus();
}
root.OneLabFastMoss={
 get available(){return enabled;},
 get pending(){return socialPending;},
 prepareVideoSearch(value,review){
  const keyword=root.DiscoverySession.validSeed(value);
  if(keyword)prepareSocialLookup('videos',keyword,{keyword,open:review});
 }
};
syncSocialForm();
window.addEventListener('pageshow',renderListingLookups);
document.addEventListener('visibilitychange',renderListingLookups);
for(const id of ['radar-social-feed','radar-social-input'])$(id).addEventListener(id==='radar-social-feed'?'change':'input',syncSocialForm);
const recordButton=$('radar-social-record');
recordButton.addEventListener('click',()=>{
 if(!videoReview||socialPending)return;
 if(!videoReview.open(videoReview.keyword)){
  $('radar-social-status').textContent='Phiên hoặc ứng viên ban đầu đã thay đổi. Chọn lại ứng viên trong Discovery để ghi bằng chứng.';
 }
});
for(const [feed,button] of Object.entries(listingButtons))button.addEventListener('click',()=>{
 if(socialPending)return;
 renderListingLookups();
 const report=listingLookups.get(activeListing())?.get(feed);
 if(!report)return;
 showSocialReport(report,null);
 $('radar-social-status').textContent='Đang xem lượt tra đã có trong phiên.';
});
$('radar-social-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!enabled||socialPending||!$('radar-social-confirm').checked)return;
 const feed=$('radar-social-feed').value,input=$('radar-social-input').value.trim(),search=usesKeyword(feed);
 const review=feed==='videos'&&preparedVideoReview?.keyword===input.replace(/ +/g,' ')?preparedVideoReview:null;
 const message=$('radar-social-status'),scope=$('radar-social-scope');
 if(search?!root.DiscoverySession.validSeed(input):!listingId(input)){
  message.textContent=search?'Nhập từ khóa tiếng Anh.':'Nhập mã listing TikTok Shop US.';return;
 }
 socialPending=true;syncSocialForm();$('radar-social-go').disabled=true;recordButton.disabled=true;
 notifySocialState();
 message.textContent='Đang đọc một trang FastMoss.';
 try{
  const res=await fetch('./api/research/radar',{method:'POST',credentials:'same-origin',cache:'no-store',
   headers:{'content-type':'application/json'},signal:AbortSignal.timeout(26000),
   body:JSON.stringify({feed,[search?'keyword':'productId']:input,acknowledgePaid:true})});
  const data=await res.json();
  if(!res.ok)throw Error(root.Lab.researchRetryMessage(data)||error(data?.error));
  const requestValue=search?data?.keyword:data?.productId;
  const expires=Date.parse(data?.expiresAt),readAt=Date.parse(data?.runAt);
  if(data?.provider!=='fastmoss_radar'||data.market!=='US'||data.feed!==feed||
     requestValue!==input.replace(/ +/g,' ')||!Array.isArray(data.rows)||data.rows.length>10||
     !Number.isFinite(readAt)||!(expires>readAt&&expires>Date.now())){
   throw Error(error('provider_invalid_response'));
  }
  showSocialReport(data,review);
  rememberListing(data);
  message.textContent=(data.rows.length?data.rows.length+' mục từ FastMoss.':'FastMoss không trả mục phù hợp.')+
   (data.skipped>0?' Đã bỏ '+data.skipped+' mục trùng hoặc không khớp.':'');
 }catch(err){
  message.textContent=(err.name==='TimeoutError'?error('provider_timeout'):err.message)+
   (!scope.hidden?' Kết quả lần tra trước vẫn hiển thị bên dưới.':'');
 }
 finally{socialPending=false;$('radar-social-go').disabled=false;recordButton.disabled=false;renderListingLookups();notifySocialState();}
});
function showSocialReport(data,review){
  const {feed}=data,search=usesKeyword(feed),input=search?data.keyword:data.productId;
  const message=$('radar-social-status'),scope=$('radar-social-scope'),results=$('radar-social-results');
  results.replaceChildren(...data.rows.map(row=>{
   const li=document.createElement('li'),head=document.createElement('strong');
   head.textContent=row.creator||row.title||'Video '+row.id;li.append(head);
   if(feed==='products'){
    if(typeof row.id!=='string'||!/^\d{5,32}$/.test(row.id))return li;
    li.append(document.createTextNode((row.shop?' · '+row.shop:'')+' · ID '+row.id));
    const url=root.OpportunityCore.tiktokShopProductLink(row.url,row.id);
    if(url){
     const link=document.createElement('a');
     link.href=url;link.textContent='Mở listing trên TikTok Shop';link.target='_blank';link.rel='noopener noreferrer';
     li.append(document.createTextNode(' · '),link);
    }
    const tools=document.createElement('div');tools.className='tools';
    for(const [next,label] of [['product_videos','Chuẩn bị tra video'],['creators','Chuẩn bị tra creator']]){
     const button=document.createElement('button');
     button.type='button';button.className='soft';button.textContent=label;
     button.addEventListener('click',()=>prepareSocialLookup(next,row.id));
     tools.append(button);
    }
    li.append(tools);
    return li;
   }
   const link=root.DiscoverySession.socialLink(row.url);
   if(link?.network==='TikTok'){
    const a=document.createElement('a');a.href=link.source;a.textContent='Mở TikTok';a.rel='noopener noreferrer';a.target='_blank';
    li.append(document.createTextNode(' · '),a);
   }
   const facts=[row.region?'Vùng theo FastMoss '+row.region:'Chưa biết vùng',
    feed!=='creators'?(row.published?'Đăng '+row.published.slice(0,10):'Chưa biết ngày đăng'):'',row.needsReview?'ID và link cần đối chiếu':'',
    row.ad===true?'Quảng cáo theo FastMoss':row.ad===false?'FastMoss không gắn cờ quảng cáo':'',
    row.views!=null?units.format(row.views)+' lượt xem':null,row.comments!=null?units.format(row.comments)+' bình luận':null];
   const note=document.createElement('p');note.className='quiet';note.textContent=facts.filter(Boolean).join(' · ');li.append(note);
   if(search&&link?.network==='TikTok'&&Array.isArray(row.productIds)){
    for(const id of row.productIds.filter(id=>typeof id==='string'&&/^\d{5,32}$/.test(id)).slice(0,10)){
     const listing=root.OpportunityCore.tiktokShopProductLink(row.productLinks?.[id],id);
     if(listing){
      const source=document.createElement('a');
      source.href=listing;source.textContent='Mở listing '+id+' trên TikTok Shop';
      source.target='_blank';source.rel='noopener noreferrer';
      li.append(document.createTextNode(' · '),source);
     }
     const button=document.createElement('button');
     button.type='button';button.className='text';button.textContent='Chuẩn bị tra listing '+id;
     button.addEventListener('click',()=>prepareSocialLookup('product_videos',id));
     li.append(button);
    }
   }
   return li;
  }));
  videoReview=review&&results.querySelector('a')?review:null;
  recordButton.hidden=!videoReview;
  const subject=search?(feed==='products'?'Listing':'Video')+' cho “'+input+'”':(feed==='creators'?'Creator':'Video')+' của listing '+input;
  const period=feed==='products'?'Trang đầu · tối đa 10 listing':
   data.windowDays?data.windowDays+' ngày theo yêu cầu tra':'Chưa có kỳ dữ liệu';
  const coverage=data.creatorCoverage;
  const creators=feed!=='creators'&&coverage&&coverage.videoLinks>0?
   coverage.distinct+' creator khác nhau trong '+coverage.videoLinks+' video khớp link theo FastMoss'+
   (coverage.missing?' · '+coverage.missing+' video chưa rõ creator':''):'';
  scope.textContent=[subject,'FastMoss · TikTok Shop US','Đọc '+data.runAt.slice(0,10)+' UTC',period,creators].filter(Boolean).join(' · ');
  scope.hidden=false;
  clearTimeout(socialTimer);
  socialTimer=setTimeout(()=>{
   results.replaceChildren();scope.hidden=true;
   videoReview=null;recordButton.hidden=true;
   if(!socialPending)message.textContent='Kết quả tham chiếu đã hết hạn.';
  },Math.min(30*60000,Math.max(0,Date.parse(data.expiresAt)-Date.now())));
}
function error(code){
 return ({provider_not_configured:'Chưa cấu hình nguồn dữ liệu.',provider_quota:'Nguồn báo hết quota.',rate_limited:'Tạm dừng do giới hạn nội bộ.',provider_timeout:'Nguồn hết thời gian chờ; không tự gọi lại.',paid_confirmation_required:'Cần xác nhận dùng hạn mức.',provider_auth_failed:'Nguồn từ chối khóa API.',provider_invalid_response:'Phản hồi không khớp tài liệu nguồn.'})[code]??'Không đọc được bảng; không dùng dữ liệu mẫu thay dữ liệu thật.';
}
$('radar-quota').addEventListener('click',async()=>{
 const button=$('radar-quota'),message=$('radar-quota-status');
 if(!enabled||button.disabled)return;
 button.disabled=true;message.textContent='Đang đọc hạn mức FastMoss.';
 try{
  const res=await fetch('./api/research/radar',{method:'POST',credentials:'same-origin',
   headers:{'content-type':'application/json'},signal:AbortSignal.timeout(26000),body:JSON.stringify({feed:'quota'})});
  const data=await res.json();
  if(!res.ok)throw Error(root.Lab.researchRetryMessage(data)||error(data?.error));
  const time=new Date(data.runAt);
  if(data.provider!=='fastmoss_radar'||data.feed!=='quota'||!Number.isFinite(time.valueOf())||!data.remaining)
   throw Error(error('provider_invalid_response'));
  const labels={products:'Tìm listing',videos:'Tìm video',product_videos:'Video theo listing',creators:'Creator theo listing'};
  const remaining=Object.entries(labels).map(([feed,label])=>{
   const count=data.remaining[feed];
   return label+' '+(Number.isSafeInteger(count)&&count>=0?units.format(count)+' lượt':'chưa có số liệu');
  });
  message.textContent='Hạn mức FastMoss lúc '+time.toISOString().slice(11,19)+' UTC · '+remaining.join(' · ');
 }catch(err){message.textContent=err.name==='TimeoutError'?error('provider_timeout'):err.message;}
 finally{button.disabled=false;}
});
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
  if(!r.ok)throw Error(root.Lab.researchRetryMessage(x)||error(x?.error));
  const view=radarRows(x,body.feed);show(view);status('Đã đọc '+view.rows.length+' mục trong phiên này. Chưa xác nhận sản phẩm thắng.');
 }catch(err){status(err.name==='AbortError'?error('provider_timeout'):err.message);}
 finally{clearTimeout(limit);pending=false;buttons();}
});
fetch('./api/research/capabilities',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null)
 .then(x=>{enabled=x?.fastmoss_radar===true;$('radar-social').hidden=!enabled;status(enabled?'FastMoss đã cấu hình. Chỉ trừ hạn mức khi bạn bật xác nhận và chạy.':'FastMoss chưa kết nối. Không có bảng mẫu gắn nhãn dữ liệu thật.');buttons();notifySocialState();})
 .catch(()=>status('Chưa kiểm tra được kết nối FastMoss.'));
})(globalThis);

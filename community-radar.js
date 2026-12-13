/* Public discussion themes only. No raw posts, identities or local retention. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const el=(tag,t,cls)=>{const x=document.createElement(tag);if(t)x.textContent=t;if(cls)x.className=cls;return x;};
const sourcesById={lifehacks:{name:'Lifehacks',url:'https://lifehacks.stackexchange.com/'},diy:{name:'Home Improvement',url:'https://diy.stackexchange.com/'}};
const status=$('community-status'),target=$('community-results'),run=$('community-go');
const evidenceKeys=['experienceCue','purchaseCue','sparePart','repair','unverified'];
const exclusionKeys=['unsafe','promotion','promotionReview','unmatched'];
const evidenceLabels={experienceCue:'Kể vướng mắc',purchaseCue:'Hỏi mua sản phẩm',sparePart:'Hỏi mua linh kiện',repair:'Hỏi sửa',unverified:'Chưa rõ'};
const validCounts=(obj,keys,max)=>keys.every(k=>Number.isInteger(obj?.[k])&&obj[k]>=0&&obj[k]<=max);
function render(d){
 const stamp=Date.parse(d?.runAt);
 if(d?.provider!=='lifehacks_community'||d.kind!=='discussion_sample'||d.geography!=='unknown'||d.scope!=='home_storage'||
    !Number.isFinite(stamp)||!Number.isInteger(d.sampled)||d.sampled<0||d.sampled>50||!Array.isArray(d.rows)||d.rows.length>8||
    !Array.isArray(d.coverage)||d.coverage.length!==2||!Number.isInteger(d.duplicates)||d.duplicates<0||d.duplicates>d.sampled||!validCounts(d.excluded,exclusionKeys,d.sampled))
   throw Error('Kết quả nguồn không đúng định dạng.');
 const labels=[];
 const visited=new Set();
 for(const c of d.coverage){
  if(!c||!Object.hasOwn(sourcesById,c.site)||visited.has(c.site)||!['ok','unavailable','skipped'].includes(c.status)||
     !Number.isInteger(c.sampled)||c.sampled<0||c.sampled>25||!Number.isInteger(c.received)||c.received<c.sampled||c.received>25||
     c.limitReached!==(c.received===25)||(c.status!=='ok'&&c.received>0))throw Error('Độ phủ nguồn không hợp lệ.');
  visited.add(c.site);
  labels.push(sourcesById[c.site].name+': '+(c.status==='ok'?c.sampled+' câu hợp lệ / '+c.received+(c.limitReached?' (chạm giới hạn trang)':''):c.status==='skipped'?'chưa đọc do hạn mức hoặc chờ quá lâu':'nguồn không trả dữ liệu'));
 }
 if(d.coverage.reduce((n,y)=>n+y.sampled,0)!==d.sampled)throw Error('Tổng mẫu không hợp lệ.');
 const cards=d.rows.map(row=>{
  if(typeof row.name!=='string'||row.name.length>180||typeof row.idea!=='string'||row.idea.length>220||
    typeof row.seed!=='string'||!/^[a-z][a-z -]{1,79}$/.test(row.seed)||!Number.isInteger(row.count)||
    row.count<1||row.count>d.sampled||!Array.isArray(row.examples)||row.examples.length>3||
    !Array.isArray(row.sources)||!row.sources.length||row.sources.length>2||new Set(row.sources).size!==row.sources.length||
    !row.sources.every(site=>Object.hasOwn(sourcesById,site))||!['cross_community_recent','repeated_in_sample','single_observation'].includes(row.signal)||
    !['recent90','prior90','older'].every(k=>Number.isInteger(row.age?.[k])&&row.age[k]>=0)||
    row.age.recent90+row.age.prior90+row.age.older!==row.count||!validCounts(row.evidence,evidenceKeys,row.count)||
    evidenceKeys.reduce((n,k)=>n+row.evidence[k],0)<row.count||
    evidenceKeys.slice(0,-1).some(k=>row.evidence[k]>row.count-row.evidence.unverified))throw Error('Nhóm vấn đề không hợp lệ.');
  const card=el('article',null,'card');
  const sources=el('ul');
  for(const ex of row.examples){
   if(!Object.hasOwn(sourcesById,ex?.site)||typeof ex?.questionId!=='string'||!/^\d+$/.test(ex.questionId)||!/^\d{4}-\d\d-\d\d$/.test(ex.createdAt)||!Array.isArray(ex.tags)||!ex.tags.length||ex.tags.length>3||new Set(ex.tags).size!==ex.tags.length||
     !ex.tags.every(k=>Object.hasOwn(evidenceLabels,k))||(ex.tags.includes('unverified')&&ex.tags.length!==1))continue;
   const li=el('li'),a=el('a',sourcesById[ex.site].name+' · '+ex.createdAt+' · '+ex.tags.map(k=>evidenceLabels[k]).join(', '));
   a.href=sourcesById[ex.site].url+'questions/'+ex.questionId;a.target='_blank';a.rel='noopener noreferrer';li.append(a);sources.append(li);
  }
  const button=el('button','Dò giải pháp sản phẩm','soft');button.type='button';
  button.addEventListener('click',()=>{
   const seed=$('seed');seed.value=row.seed;seed.dispatchEvent(new Event('input',{bubbles:true}));
   seed.scrollIntoView({block:'center'});seed.focus({preventScroll:true});
   status.textContent='Đã điền cụm giả thuyết. Chưa gửi từ khóa hoặc gọi nguồn khác.';
  });
   const crosscheck=el('button','Đối chiếu với Google','soft');crosscheck.type='button';
  crosscheck.addEventListener('click',()=>globalThis.OneLabDemand.select(row));
  const dossier=el('button','Tạo hồ sơ cơ hội','soft');dossier.type='button';
  dossier.addEventListener('click',()=>{
   const links=[...sources.querySelectorAll('a')].map(a=>a.href);
   try{sessionStorage.setItem('onelab.opportunity-handoff.v1',JSON.stringify({title:row.name,keyword:row.seed,links}));location.assign('./opportunity.html#radar');}
   catch{status.textContent='Không chuyển được trên trình duyệt này. Mở Hồ sơ cơ hội để tạo thủ công.';}
  });
  card.append(el('strong',row.name),
    el('p',row.count+' gợi ý thô sau lọc trùng · '+row.sources.length+' cộng đồng','quiet'),
    el('p','90 ngày qua: '+row.age.recent90+' · 90 ngày trước đó: '+row.age.prior90+' · Cũ hơn: '+row.age.older,'quiet'),
    el('p',evidenceKeys.map(k=>evidenceLabels[k]+': '+row.evidence[k]).join(' · ')+' (một bài có thể có nhiều nhãn)','quiet'),
    el('p',row.signal==='cross_community_recent'?'Ưu tiên duyệt · nhiều bài có dấu hiệu gặp vấn đề gần đây ở hai cộng đồng':
     row.signal==='repeated_in_sample'?'Có lặp trong mẫu · có thể đối chiếu với Google':'Một câu cũng có thể dùng để tìm ý tưởng'),
    el('p',row.idea),sources,button,crosscheck,dossier);
  return card;
 });
 if(d.rows.reduce((n,r)=>n+r.count,0)+d.duplicates+exclusionKeys.reduce((n,k)=>n+d.excluded[k],0)!==d.sampled)throw Error('Tổng phân loại không khớp mẫu.');
 status.textContent=labels.join(' · ')+' · Bỏ '+d.duplicates+' bản trùng/gần trùng · '+d.excluded.promotion+' dấu hiệu quảng bá · '+d.excluded.promotionReview+' bài quảng bá chưa rõ · '+new Date(stamp).toISOString()+
   '. Phân loại theo tiêu đề, chưa xác minh. Mẫu sắp theo hoạt động, không đo tăng trưởng. Không biết địa lý/người mua; không phải volume hay doanh số.';
 target.replaceChildren(...(cards.length?cards:[el('p','Chưa có câu đủ khớp nhóm vấn đề. Không có dữ liệu để kết luận.')]));
 target.hidden=false;
}
const messages={rate_limited:'Hãy chờ ít nhất một phút hoặc kiểm tra hạn mức trong ngày.',
 provider_quota:'Nguồn đã giới hạn lượt đọc. Không tự gọi lại.',provider_timeout:'Nguồn hết thời gian chờ.',
 provider_invalid_response:'Phản hồi nguồn không đúng định dạng.'};
run.addEventListener('click',async()=>{
 if(run.disabled)return;run.disabled=true;target.hidden=true;target.replaceChildren();
 status.textContent='Đang đọc tối đa 50 câu hỏi từ hai cộng đồng…';
 const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),22000);
 try{
  const r=await fetch('./api/research/community-issues',{method:'POST',headers:{'content-type':'application/json'},
    credentials:'same-origin',cache:'no-store',signal:ac.signal,body:JSON.stringify({scope:'home_storage'})});
  const d=await r.json();if(!r.ok)throw Error(messages[d?.error]??'Chưa đọc được nguồn.');
  render(d);
 }catch(e){status.textContent='Chưa có kết quả: '+(e.name==='AbortError'?messages.provider_timeout:e.message);}
 finally{clearTimeout(timer);run.disabled=false;}
});
})();

/* Public discussion themes only. No raw posts, identities or local retention. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const el=(tag,t,cls)=>{const x=document.createElement(tag);if(t)x.textContent=t;if(cls)x.className=cls;return x;};
const status=$('community-status'),target=$('community-results'),run=$('community-go');
function render(d){
 const stamp=Date.parse(d?.runAt);
 if(d?.provider!=='lifehacks_community'||d.kind!=='discussion_sample'||d.geography!=='unknown'||d.scope!=='home_storage'||
    !Number.isFinite(stamp)||!Number.isInteger(d.sampled)||d.sampled<0||d.sampled>25||!Array.isArray(d.rows)||d.rows.length>6)
   throw Error('Kết quả nguồn không đúng định dạng.');
 const cards=d.rows.map(row=>{
  if(typeof row.name!=='string'||row.name.length>180||typeof row.idea!=='string'||row.idea.length>220||
    typeof row.seed!=='string'||!/^[a-z][a-z -]{1,79}$/.test(row.seed)||!Number.isInteger(row.count)||
    row.count<1||row.count>d.sampled||!Array.isArray(row.examples)||row.examples.length>3)throw Error('Nhóm vấn đề không hợp lệ.');
  const card=el('article',null,'card');
  const sources=el('ul');
  for(const ex of row.examples){
   if(typeof ex?.questionId!=='string'||!/^\d+$/.test(ex.questionId)||!/^\d{4}-\d\d-\d\d$/.test(ex.createdAt))continue;
   const li=el('li'),a=el('a','Câu hỏi gốc · '+ex.createdAt);
   a.href='https://lifehacks.stackexchange.com/questions/'+ex.questionId;a.target='_blank';a.rel='noopener noreferrer';li.append(a);sources.append(li);
  }
  const button=el('button','Dò giải pháp sản phẩm','soft');button.type='button';
  button.addEventListener('click',()=>{
   const seed=$('seed');seed.value=row.seed;seed.dispatchEvent(new Event('input',{bubbles:true}));
   seed.scrollIntoView({block:'center'});seed.focus({preventScroll:true});
   status.textContent='Đã điền cụm giả thuyết. Chưa gửi từ khóa hoặc gọi nguồn khác.';
  });
  card.append(el('strong',row.name),
    el('p',row.count>=2?row.count+' câu trong mẫu có cùng chủ đề':'Chỉ có 1 câu trong mẫu','quiet'),
    el('p',row.idea),sources,button);
  return card;
 });
 if(d.rows.reduce((n,r)=>n+r.count,0)>d.sampled)throw Error('Số câu vượt quá mẫu.');
 status.textContent=d.sampled+' câu hỏi được xem · '+new Date(stamp).toISOString()+
   ' · Sắp theo hoạt động, có thể gồm câu cũ. Không biết địa lý/người mua; không phải volume hay doanh số.';
 target.replaceChildren(...(cards.length?cards:[el('p','Chưa có câu đủ khớp nhóm vấn đề. Không có dữ liệu để kết luận.')]));
 target.hidden=false;
}
const messages={rate_limited:'Hãy chờ ít nhất một phút hoặc kiểm tra hạn mức trong ngày.',
 provider_quota:'Nguồn đã giới hạn lượt đọc. Không tự gọi lại.',provider_timeout:'Nguồn hết thời gian chờ.',
 provider_invalid_response:'Phản hồi nguồn không đúng định dạng.'};
run.addEventListener('click',async()=>{
 if(run.disabled)return;run.disabled=true;target.hidden=true;target.replaceChildren();
 status.textContent='Đang đọc tối đa 25 câu hỏi công khai…';
 const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),15000);
 try{
  const r=await fetch('./api/research/community-issues',{method:'POST',headers:{'content-type':'application/json'},
    credentials:'same-origin',cache:'no-store',signal:ac.signal,body:JSON.stringify({scope:'home_storage'})});
  const d=await r.json();if(!r.ok)throw Error(messages[d?.error]??'Chưa đọc được nguồn.');
  render(d);
 }catch(e){status.textContent='Chưa có kết quả: '+(e.name==='AbortError'?messages.provider_timeout:e.message);}
 finally{clearTimeout(timer);run.disabled=false;}
});
})();

'use strict';
const $=id=>document.getElementById(id);
let data,selected,view='need';
const label={editorial:'Đề xuất biên tập',resource:'Tài liệu',catalog:'Danh mục',community:'Cộng đồng',profile:'Hồ sơ tác giả',blocked:'Loại',unknown:'Chưa rõ',
free:'Nhận đề xuất miễn phí có điều kiện',conditional:'Cần đối chiếu phí hoặc điều kiện',recheck:'Cần kiểm tra lại',A:'Hỏi mua hoặc tìm đúng sách',B:'Hỏi giải pháp phù hợp',C:'Chỉ gần chủ đề',X:'Loại trừ'};
function el(tag,content,cls){
  const elem=document.createElement(tag);
  if(content!=null)elem.textContent=content;
  if(cls)elem.className=cls;
  return elem;
}
function link(name,href){
  const u=new URL(href);
  if(u.protocol!=='https:'||u.username||u.password)throw Error('invalid_link');
  const a=el('a',name); a.href=u.href; a.rel='noopener noreferrer'; a.target='_blank'; return a;
}
const period=()=>Number($('range').value);
const current=()=>data.books.find(b=>b.id===selected);
const active=r=>r.confirmed&&r.age>=0&&r.age<period();
const button=(name,on,fn)=>{const b=el('button',name);b.setAttribute('aria-pressed',String(on));b.onclick=fn;return b};
function paint(){
  const b=current(),s=data.stats,rows=data.evidence.filter(active);
  $('stamp').textContent='Kết thúc '+data.end+'  ·  '+s.books+' tựa  /  '+s.editions+' phiên bản';
  $('caption').textContent='Phí nộp đề xuất có thể bằng 0. Từng cuốn vẫn cần được chấp nhận. Chưa đo lượt nhấp hay doanh số trong khảo sát này.';
  $('summary').replaceChildren();
  const count=grade=>new Set(rows.filter(x=>x.intent===grade).map(x=>x.origin)).size;
  for(const [n,name] of [[s.reviewed,'Bài đã đọc · mọi kỳ'],[count('A'),'Bài hỏi đúng loại sách · '+period()+' ngày'],[count('B'),'Bài hỏi giải pháp · '+period()+' ngày'],[s.freeEditorial,'Kênh biên tập nhận đề xuất 0 USD']]){
    const card=el('div',null,'card');card.append(el('strong',n),el('span',name));$('summary').append(card);
  }
  $('pick').replaceChildren(el('div','Chọn đầu sách','kicker'));
  for(const item of data.books){
    const count=item.counts[period()];
    const bt=button(item.title,b.id===item.id,()=>{selected=item.id;reset();paint()});
    bt.append(el('small',count.A+' hỏi sách · '+count.B+' hỏi giải pháp'));
    $('pick').append(bt);
  }
  const f=$('focus');
  f.replaceChildren(el('h2',b.title),el('p','Người mua dự kiến · '+b.buyer+'  /  Người đọc · '+b.reader,'sub'),el('p','Tình huống · '+b.occasion));
  for(const ed of b.formats){
    f.append(el('p',ed.format+' · '+ed.market+(ed.price?' · '+ed.price+' '+ed.currency+' theo hồ sơ':'')+' — '+(ed.blockers.join('. ')||'Cần duyệt từng vị trí.'),'warn'));
  }
  f.append(el('p',b.next,'note'),el('p','Ưu tiên kiểm tra · '+(b.priority.map(id=>data.channels.find(c=>c.id===id).name).join(' · ')||'Chưa chọn')));
  const local=rows.filter(r=>r.book_id===b.id);
  const outlets=new Set(local.map(r=>r.source)).size;
  f.append(el('p',b.queries+' truy vấn · '+b.reviewed+' bài đã đọc · '+outlets+' tên miền có tín hiệu A/B trong kỳ · '+local.filter(r=>r.spend).length+' bài đề cập ý định chi tiền. Chưa xác nhận giao dịch.','sub'));
  $('foot').textContent=s.queries+' truy vấn · '+s.links+' URL khác nhau · '+s.failed+' truy vấn lỗi. Bộ đọc tự động đọc được '+s.pagesRead+'/'+s.pages+' URL quy định và biểu mẫu. Đã đối chiếu '+s.reviewedChannels+'/'+s.channels+' mục kênh. Số bài theo kỳ là lũy kế. Một bài có thể liên quan nhiều tựa. Không tự liên hệ người hỏi.';
  if(s.priorHosts!=null)$('foot').textContent+=' Có '+s.matchedChannels+' kênh trùng tên miền với '+s.priorHosts+' tên miền có link trực tiếp ở đợt quét ASIN.';
  results();
}
function reset(){
  document.querySelectorAll('[data-view]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.view===view)));
  $('find').value='';
  const filters={need:[['all','Mọi bài đã duyệt'],['active','A và B trong kỳ'],['reject','C và X'],['past','Ngoài kỳ hoặc thiếu ngày']],
    route:[['fit','Kênh có thể phù hợp'],['free','Biên tập miễn phí phù hợp'],['priority','Ưu tiên kiểm tra'],['all','Toàn bộ danh sách'],['hold','Loại hoặc chưa rõ']],
    search:[['all','Mọi truy vấn'],['empty','Không có kết quả'],['error','Lỗi']]};
  $('filter').replaceChildren(...filters[view].map(([v,t])=>new Option(t,v)));
}
function results(){
  if(!data)return;
  const b=current(),q=$('find').value.trim().toLowerCase(),f=$('filter').value,box=$('results');
  box.replaceChildren();
  const include=item=>JSON.stringify(item).toLowerCase().includes(q);
  const badge=(t,good)=>el('span',t,good?'tag':'tag muted');
  if(view==='need'){
    const list=data.evidence.filter(r=>r.book_id===b.id && include(r)).sort((x,y)=>Number(active(y))-Number(active(x)) || y.published.localeCompare(x.published));
    for(const r of list){
      const past=r.age==null||r.age>=period();
      if(f==='active'&&!active(r)||f==='reject'&&!['C','X'].includes(r.intent)||f==='past'&&!past)continue;
      const a=el('article');
      a.append(badge(r.intent+' · '+label[r.intent],active(r)),el('small','  '+(r.published||'Thiếu ngày')+(past?' · Ngoài kỳ':'')+' · '+r.buyer),
        el('p',r.note),el('p',r.why,'sub'),link('Bài gốc ↗',r.url),el('small','Thị trường · '+r.market+(r.spend?' · Có ý định chi tiền':'')));
      box.append(a);
    }
  }else if(view==='route'){
    const list=data.channels.filter(include).sort((x,y)=>Number(b.priority.includes(y.id))-Number(b.priority.includes(x.id)));
    for(const c of list){
      const match=b.formats.filter(e=>e.candidates.includes(c.id)).map(e=>e.format),top=b.priority.includes(c.id);
      if(f==='fit'&&!match.length||f==='priority'&&!top||f==='free'&&!b.editorial.includes(c.id)||f==='hold'&&!['blocked','unknown','recheck'].includes(c.state))continue;
      const a=el('article');
      a.append(el('h3',c.name+' · '+c.id),badge(label[c.kind],top),el('small','  '+(label[c.state]||c.state)+' · '+(match.join(', ')||'Chưa khớp phiên bản')),
        el('p',c.note),link('Điều kiện ↗',c.rule));
      if(c.url!==c.rule)a.append(link('Xem trang tiếp nhận ↗',c.url));
      if(c.backlinks)a.append(el('p','Đã thấy link đến '+c.backlinks+' ASIN từ cùng tên miền. Cần kiểm tra người quản lý từng trang.'));
      a.append(el('small',(c.checked?'Đối chiếu '+c.checked:'Chưa đối chiếu')+' · Máy đọc '+(c.collection==='read'?'thành công':c.collection)));
      box.append(a);
    }
  }else{
    for(const r of data.queries.filter(r=>r.book_id===b.id&&include(r))){
      if(f==='empty'&&(r.urls.length||r.state!=='ok')||f==='error'&&r.state!=='error')continue;
      const a=el('article');
      a.append(el('small',r.provider+' · '+(r.days?r.days+' ngày được yêu cầu':'Không giới hạn ngày')+' · '+r.urls.length+' URL · '+r.state),el('p',r.query));
      if(r.urls.length){
        const details=el('details');
        details.append(el('summary','Nguồn chưa phân loại'));
        r.urls.forEach(u=>details.append(link(new URL(u).hostname+' ↗',u),el('br')));
        a.append(details);
      }
      box.append(a);
    }
  }
  if(!box.childElementCount)box.append(el('article','Chưa có kết quả cho bộ lọc này.'));
}
function start(d){
  if(d.schema!=='onelab-sop-v1'||!d.books?.length) throw Error('wrong_file');
  data=d;selected=d.books[0].id;
  $('intro').hidden=true;$('dashboard').hidden=false;$('error').textContent='';
  reset();paint();
}
$('open').onclick=()=>$('upload').click();
$('upload').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';
  if(!f)return;
  try{if(f.size>15000000)throw Error('size');start(JSON.parse(await f.text()))}
  catch{data=null;$('dashboard').hidden=true;$('intro').hidden=false;$('error').textContent='Chọn đúng tệp onelab-sop.json tối đa 15 MB.'}
};
document.querySelectorAll('[data-view]').forEach(x=>x.onclick=()=>{view=x.dataset.view;reset();results()});
$('range').onchange=()=>{if(data)paint()};
$('find').oninput=results;$('filter').onchange=results;
const snapshot=JSON.parse($('snapshot').textContent);
if(snapshot)start(snapshot);

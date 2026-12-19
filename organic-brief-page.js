/* Organic Brief page controller. All rendering uses textContent; nothing is sent anywhere except the local Planner library read. */
(function(root){
'use strict';
const Brief=root.OneLabOrganicBrief,Trends=root.OneLabTrends;
if(!Brief||!Trends||!document.getElementById('ob-build'))return;
const $=id=>document.getElementById(id);
const HANDOFF='onelab.organic-brief.handoff.v1';
const LIBRARY='onelab.organic-brief.library.v1';
const LIMIT=20;
let current=null,trends=null,rising=[];

const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;};
const status=msg=>{$('ob-status').textContent=msg;};
function download(name,text,type){
 const url=URL.createObjectURL(new Blob([text],{type}));
 const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function copy(text,label){
 try{await navigator.clipboard.writeText(text);status('Đã sao chép '+label+'.');}
 catch{status('Trình duyệt chặn sao chép. Chọn nội dung và nhấn Ctrl+C.');}
}

function trendsUrl(q,{gprop='',date='today 12-m'}={}){
 const u=new URL('https://trends.google.com/trends/explore');
 u.searchParams.set('date',date);u.searchParams.set('geo','US');u.searchParams.set('hl','en');
 if(gprop)u.searchParams.set('gprop',gprop);
 if(q)u.searchParams.set('q',q);
 return u.href;
}
function updateLinks(){
 const q=$('ob-primary').value.trim().toLowerCase();
 $('ob-trends-web').href=trendsUrl(q);
 $('ob-trends-shopping').href=trendsUrl(q,{gprop:'froogle'});
 $('ob-trends-rising').href=trendsUrl(q,{gprop:'froogle',date:'today 3-m'});
 $('ob-trends-youtube').href=trendsUrl(q,{gprop:'youtube'});
}

function renderTrends(){
 const out=$('ob-trends-result');
 if(!trends){out.replaceChildren();return;}
 const box=node('div','','ob-verdict '+trends.verdict);
 const head=node('p');
 head.append(node('strong','Đà 4 tuần: '+trends.label),
  document.createTextNode(' · '+({shopping:'Google Shopping',web:'Web Search',youtube:'YouTube Search'}[trends.property])+' · cụm “'+trends.term+'”'));
 box.append(head);
 const nums=[];
 if(trends.vsPrior!==null)nums.push('4 tuần gần nhất so với 4 tuần trước: '+(trends.vsPrior>0?'+':'')+trends.vsPrior+'%');
 if(trends.vsYear!==null)nums.push('so với trung bình 12 tháng: '+(trends.vsYear>0?'+':'')+trends.vsYear+'%');
 if(trends.period)nums.push('kỳ '+trends.period.prior[0]+' → '+trends.period.recent[1]);
 if(nums.length)box.append(node('p',nums.join(' · '),'quiet'));
 const ul=node('ul');trends.reasons.forEach(r=>ul.append(node('li',r)));box.append(ul);
 box.append(node('p','Google Trends là chỉ số tương đối 0–100, không phải lượt tìm hay doanh số. Dùng cùng volume Keyword Planner.','quiet'));
 out.replaceChildren(box);
}
function pickTrendTerm(result){
 const want=$('ob-primary').value.trim().toLowerCase();
 const label=t=>t.label.replace(/\s*:\s*\((?:United States|US)\)\s*$|\s+\((?:United States|US)\)\s*$/i,'').trim().toLowerCase();
 return result.terms.find(t=>label(t)===want)||result.terms[0];
}
$('ob-trends-file').addEventListener('change',async e=>{
 const f=e.target.files[0];trends=null;renderTrends();
 if(!f)return;
 try{
  if(f.size>500000)throw Error('CSV vượt 500 KB.');
  const result=Trends.analyze(await f.text());
  const term=pickTrendTerm(result);
  const m=Trends.momentum(result,term);
  trends={...m,term:term.label.replace(/\s*:\s*\((?:United States|US)\)\s*$/i,'').trim().toLowerCase(),property:$('ob-trends-property').value};
  renderTrends();
  status('Đã đọc CSV Google Trends'+(result.terms.length>1?' ('+result.terms.length+' cụm, dùng “'+trends.term+'”)':'')+'.');
 }catch(err){$('ob-trends-result').replaceChildren(node('p','Google Trends: '+err.message));}
});
$('ob-trends-property').addEventListener('change',()=>{if(trends){trends.property=$('ob-trends-property').value;renderTrends();}});

function renderRising(){
 const list=$('ob-rising-list');
 list.replaceChildren(...rising.map((r,i)=>{
  const li=node('li'),label=node('label'),box=document.createElement('input');
  box.type='checkbox';box.checked=r.use!==false;box.dataset.index=String(i);
  box.addEventListener('change',()=>{rising[i].use=box.checked;});
  label.append(box,node('span',r.query+' · '+(r.breakout?'Breakout':'+'+r.pct+'%')));
  li.append(label);return li;
 }));
}
async function readRising(text){
 try{
  const r=Trends.relatedQueries(text);
  rising=r.rising.map(x=>({...x,use:true}));
  renderRising();
  $('ob-rising-status').textContent=rising.length?'Đọc được '+rising.length+' cụm Rising'+(r.top.length?' và '+r.top.length+' cụm TOP (TOP không đưa vào hook).':'.'):'Không có cụm Rising trong nội dung này.';
 }catch(err){$('ob-rising-status').textContent=err.message;}
}
$('ob-rising-file').addEventListener('change',async e=>{const f=e.target.files[0];if(f&&f.size<=200000)await readRising(await f.text());});
$('ob-rising-read').addEventListener('click',()=>readRising($('ob-rising-text').value));

function collect(){
 return {
  product:$('ob-product').value,primaryKeyword:$('ob-primary').value,primaryVolume:$('ob-primary-volume').value,
  keywords:Brief.parseKeywordLines($('ob-keywords').value),
  plannerPeriod:collect.plannerPeriod||null,readOn:collect.readOn||null,
  audience:$('ob-audience').value,pains:$('ob-pains').value,demo:$('ob-demo').value,oldWay:$('ob-old').value,
  price:$('ob-price').value,compareAt:$('ob-compare').value,storeUrl:$('ob-store').value,
  trends,rising:rising.filter(r=>r.use!==false)
 };
}
function fill(input){
 $('ob-product').value=input.product||'';
 $('ob-primary').value=input.primaryKeyword||'';
 const primary=(input.keywords||[]).find(k=>k.keyword===input.primaryKeyword);
 $('ob-primary-volume').value=primary?.volume??input.primaryVolume??'';
 $('ob-keywords').value=(input.keywords||[]).filter(k=>k.keyword!==input.primaryKeyword)
  .map(k=>k.keyword+(k.volume!==null&&k.volume!==undefined?', '+k.volume:'')).join('\n');
 $('ob-audience').value=input.audience||'';
 $('ob-pains').value=(Array.isArray(input.pains)?input.pains:[]).join('\n');
 $('ob-demo').value=input.demo||'';$('ob-old').value=input.oldWay||'';
 $('ob-price').value=input.price??'';$('ob-compare').value=input.compareAt??'';
 $('ob-store').value=input.storeUrl||'';
 collect.plannerPeriod=input.plannerPeriod||null;collect.readOn=input.readOn||null;
 trends=input.trends||null;
 if(trends?.property)$('ob-trends-property').value=trends.property;
 rising=(input.rising||[]).map(r=>({...r,use:true}));
 renderTrends();renderRising();updateLinks();
}

function field(dl,label,value,copyable=true){
 dl.append(node('dt',label));
 const dd=node('dd'),span=node('span',value??'—');
 dd.append(span);
 if(copyable&&value){const b=node('button','Chép','soft');b.type='button';b.addEventListener('click',()=>copy(value,label.toLowerCase()));dd.append(b);}
 dl.append(dd);
}
function render(b){
 current=b;
 $('ob-output').hidden=false;$('ob-save').disabled=false;
 const tag=$('ob-readiness');
 tag.textContent=Brief.READINESS[b.readiness];
 tag.className='tag'+(b.readiness==='ready'?' green':b.readiness==='review'?' amber':'');
 $('ob-warnings').replaceChildren(...b.warnings.map(w=>node('li',w.message,w.level)));
 $('ob-keyword-rows').replaceChildren(...b.keywordMap.map(r=>{
  const tr=node('tr');
  [r.keyword,r.volume===null?'—':new Intl.NumberFormat('vi-VN').format(r.volume),r.tierLabel,r.intentLabel,r.use].forEach(v=>tr.append(node('td',v)));
  return tr;
 }));
 const s=$('ob-shopify');s.replaceChildren();
 field(s,'Handle',b.shopify.handle);
 field(s,'SEO title ('+b.shopify.seoTitleLength+'/60)',b.shopify.seoTitle);
 field(s,'Meta description ('+b.shopify.metaLength+'/155)',b.shopify.metaDescription);
 field(s,'H1',b.shopify.h1);
 field(s,'URL',b.shopify.url||'Chưa có domain');
 field(s,'Alt ảnh',b.shopify.altTexts.join(' | '));
 field(s,'Tags',b.shopify.tags.join(', '));
 const body=$('ob-shopify-body');body.replaceChildren();
 b.shopify.sections.forEach(x=>{body.append(node('h4',x.h2),node('p',x.body));});
 body.append(node('h4','FAQ'));
 const faq=node('ul');b.shopify.faq.forEach(f=>{const li=node('li');li.append(node('strong',f.q+' '),document.createTextNode(f.a));faq.append(li);});
 body.append(faq);
 const bl=$('ob-blog');bl.replaceChildren();
 field(bl,'Từ khóa',b.blog.keyword);field(bl,'Tiêu đề',b.blog.title);field(bl,'Slug',b.blog.slug);
 field(bl,'Meta description',b.blog.metaDescription);field(bl,'Độ dài',b.blog.words+' từ',false);
 field(bl,'Liên kết nội bộ','“'+b.blog.internalLink.anchor+'” → '+b.blog.internalLink.href);
 $('ob-blog-outline').replaceChildren(...b.blog.outline.map(h=>node('li',h)));
 $('ob-blog-secondary').textContent=b.blog.secondary.length?'Từ khóa phụ: '+b.blog.secondary.join(', '):'';
 $('ob-clips').replaceChildren(...b.clips.map(c=>{
  const box=node('article','','ob-clip');
  box.append(node('h4',c.code+' · '+c.angleName),node('p','Hook: “'+c.hook+'”'));
  const beats=node('ul');c.beats.forEach(x=>beats.append(node('li',x.at+' · '+x.shot+' · chữ trên màn hình: '+x.onScreen)));box.append(beats);
  c.channels.forEach(ch=>{
   const row=node('div','','ob-channel');
   row.append(node('strong',ch.label));
   row.append(node('p','Caption: '+ch.caption));
   row.append(node('p','CTA: '+ch.cta+' · Vị trí link: '+ch.placement,'quiet'));
   if(ch.link){
    const p=node('p'),a=node('a',ch.link);a.href=ch.link;a.target='_blank';a.rel='noopener noreferrer';
    const btn=node('button','Chép link','soft');btn.type='button';btn.addEventListener('click',()=>copy(ch.link,'link '+ch.label));
    p.append(a,document.createTextNode(' '),btn);row.append(p);
   }else row.append(node('p','Chưa có domain cửa hàng nên chưa tạo link UTM.','quiet'));
   box.append(row);
  });
  return box;
 }));
 const yt=$('ob-youtube');yt.replaceChildren();
 field(yt,'Tiêu đề',b.youtubeLong.title);field(yt,'Chương',b.youtubeLong.chapters.join('\n'));field(yt,'Mô tả',b.youtubeLong.description);
}

function buildNow(){
 try{
  const b=Brief.build(collect());
  render(b);
  status('Đã lập brief lúc '+new Date(b.generatedAt).toLocaleString('vi-VN')+'. Ô [Điền: …] cần dữ kiện thật trước khi đăng.');
  $('ob-output').scrollIntoView({block:'start'});
 }catch(err){status(err.message);}
}
$('ob-build').addEventListener('click',buildNow);
$('ob-primary').addEventListener('input',updateLinks);

const base=()=>current?current.shopify.handle||'organic-brief':'organic-brief';
$('ob-copy-md').addEventListener('click',()=>current&&copy(Brief.toMarkdown(current),'Markdown'));
$('ob-dl-md').addEventListener('click',()=>current&&download(base()+'-brief.md',Brief.toMarkdown(current),'text/markdown;charset=utf-8'));
$('ob-dl-json').addEventListener('click',()=>current&&download(base()+'-brief.json',Brief.exportJson(current),'application/json'));
$('ob-dl-shopify').addEventListener('click',()=>current&&download(base()+'-shopify-draft.csv','\uFEFF'+Brief.shopifyCsv(current),'text/csv;charset=utf-8'));
$('ob-dl-utm').addEventListener('click',()=>current&&download(base()+'-utm-links.csv','\uFEFF'+Brief.utmCsv(current),'text/csv;charset=utf-8'));

function readLibrary(){
 try{const list=JSON.parse(localStorage.getItem(LIBRARY)||'[]');return Array.isArray(list)?list.slice(0,LIMIT):[];}catch{return [];}
}
function drawLibrary(){
 const list=readLibrary(),sel=$('ob-saved');
 sel.replaceChildren(node('option','Brief đã lưu ('+list.length+'/'+LIMIT+')'),...list.map((e,i)=>{
  const o=node('option',e.label+' · '+e.savedAt.slice(0,10));o.value=String(i);return o;
 }));
 sel.firstChild.value='';
 $('ob-open').disabled=$('ob-delete').disabled=true;
}
$('ob-saved').addEventListener('change',()=>{$('ob-open').disabled=$('ob-delete').disabled=$('ob-saved').value==='';});
$('ob-save').addEventListener('click',()=>{
 if(!current)return;
 const list=readLibrary().filter(e=>e.key!==current.shopify.handle);
 if(list.length>=LIMIT){status('Đã đủ '+LIMIT+' brief. Xóa bớt trước khi lưu.');return;}
 list.unshift({key:current.shopify.handle,label:current.input.primaryKeyword,savedAt:new Date().toISOString(),json:Brief.exportJson(current)});
 try{localStorage.setItem(LIBRARY,JSON.stringify(list));status('Đã lưu brief “'+current.input.primaryKeyword+'” trong trình duyệt này.');}
 catch{status('Trình duyệt không lưu được brief.');}
 drawLibrary();
});
$('ob-open').addEventListener('click',()=>{
 const e=readLibrary()[Number($('ob-saved').value)];
 if(!e)return;
 try{const b=Brief.importJson(e.json);fill(b.input);render(b);status('Đã mở brief đã lưu.');}catch(err){status(err.message);}
});
$('ob-delete').addEventListener('click',()=>{
 const i=Number($('ob-saved').value),list=readLibrary();
 if(!list[i])return;
 list.splice(i,1);localStorage.setItem(LIBRARY,JSON.stringify(list));drawLibrary();status('Đã xóa brief khỏi trình duyệt.');
});
$('ob-import').addEventListener('change',async e=>{
 const f=e.target.files[0];if(!f)return;
 try{if(f.size>300000)throw Error('Tệp JSON quá lớn.');const b=Brief.importJson(await f.text());fill(b.input);render(b);status('Đã nhập brief từ JSON.');}
 catch(err){status(err.message);}
 e.target.value='';
});

let libraryReports=[];
$('ob-library-refresh').addEventListener('click',async()=>{
 const st=$('ob-library-status');st.textContent='Đang đọc thư viện…';
 try{
  const r=await fetch('./api/planner-reports',{credentials:'same-origin',cache:'no-store'});
  if(!r.ok)throw Error(r.status===401?'Mở OneLab bằng phiên local trước.':'Không đọc được thư viện.');
  libraryReports=(await r.json()).reports||[];
  $('ob-library-select').replaceChildren(node('option',libraryReports.length?'Chọn báo cáo':'Thư viện trống'),...libraryReports.map((x,i)=>{
   const o=node('option',x.keyword+' · '+(x.readOn||x.savedAt?.slice(0,10)||'')+' · '+(x.keywords?.length||0)+' cụm');o.value=String(i);return o;
  }));
  $('ob-library-select').firstChild.value='';
  st.textContent='Có '+libraryReports.length+' báo cáo đã lưu.';
 }catch(err){st.textContent=err.message;}
});
$('ob-library-select').addEventListener('change',()=>{$('ob-library-use').disabled=$('ob-library-select').value==='';});
$('ob-library-use').addEventListener('click',async()=>{
 const meta=libraryReports[Number($('ob-library-select').value)],st=$('ob-library-status');
 if(!meta)return;
 try{
  const r=await fetch('./api/planner-reports/'+encodeURIComponent(meta.id),{credentials:'same-origin',cache:'no-store'});
  if(!r.ok)throw Error('Không mở được báo cáo.');
  const snap=await r.json(),report=snap?.capture?.report;
  if(!report||!Array.isArray(report.rows))throw Error('Báo cáo không đúng định dạng.');
  const rows=report.rows.map(x=>({keyword:String(x.keyword||'').toLowerCase(),volume:Number.isSafeInteger(x.monthlyVolume)?x.monthlyVolume:null}));
  if(!$('ob-primary').value.trim())$('ob-primary').value=String(report.keyword||'').toLowerCase();
  const primary=$('ob-primary').value.trim().toLowerCase();
  const hit=rows.find(x=>x.keyword===primary);
  if(hit&&hit.volume!==null)$('ob-primary-volume').value=hit.volume;
  const existing=Brief.parseKeywordLines($('ob-keywords').value);
  const merged=new Map(existing.map(x=>[x.keyword,x]));
  rows.filter(x=>x.keyword!==primary).forEach(x=>merged.set(x.keyword,x));
  $('ob-keywords').value=[...merged.values()].map(x=>x.keyword+(x.volume!==null?', '+x.volume:'')).join('\n');
  collect.plannerPeriod=Array.isArray(report.period)?report.period:null;collect.readOn=snap.capture.readOn||null;
  updateLinks();
  st.textContent='Đã nạp '+rows.length+' cụm từ báo cáo “'+report.keyword+'”'+(report.period?' (kỳ '+report.period.join(' → ')+')':'')+'.';
 }catch(err){st.textContent=err.message;}
});

// Handoff from Discovery (written into this tab's sessionStorage by the opener).
try{
 const raw=sessionStorage.getItem(HANDOFF);
 if(raw){
  sessionStorage.removeItem(HANDOFF);
  const data=JSON.parse(raw);
  fill(data);
  const note=$('ob-handoff');
  note.hidden=false;
  note.textContent='Đã nhận từ Discovery: “'+(data.primaryKeyword||'')+'”, '+(data.keywords?.length||0)+' cụm Keyword Planner'+
   (data.trends?', đà Google Trends “'+data.trends.label+'”':'')+(data.rising?.length?', '+data.rising.length+' cụm Rising':'')+'. Bổ sung nỗi đau và cảnh demo rồi bấm Lập Organic Brief.';
  if(data.product&&data.pains?.length&&data.demo)buildNow();
 }
}catch{status('Không đọc được dữ kiện chuyển từ Discovery.');}
updateLinks();drawLibrary();
})(globalThis);

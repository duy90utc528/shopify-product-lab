/* Match one keyword across two Google reports. Neither report measures sales. */
((root)=>{
'use strict';
const DAY=86400000, clean=x=>typeof x==='string'?x.trim().replace(/\s+/g,' ').toLowerCase():'';
const term=x=>{const q=clean(x);return /^[a-z][a-z0-9 '’-]{1,79}$/.test(q)&&!/(?:\d[ '-]?){8}|\b(?:apikey|password|secret|token)\b/.test(q)?q:'';};
const trendsTerm=label=>clean(label.replace(/\s*:\s*\((?:United States|US)\)\s*$|\s+\((?:United States|US)\)\s*$/i,''));
function compare(query,trends,planner,settings={},today=new Date().toISOString().slice(0,10)){
 const q=term(query);
 if(!q)throw Error('Chọn một cụm từ tiếng Anh hợp lệ. Không đưa dữ liệu cá nhân.');
 const t=trends?.terms.filter(x=>trendsTerm(x.label)===q)??[];
 const p=planner?.rows.find(x=>clean(x.keyword)===q);
 const trendStatus=!trends?'missing':!trends.us||!settings.web?'scope':t.length!==1?'no_match':trends.stale?'stale':
   t[0].lowBaseline||t[0].spike?'thin':'usable';
 const validDate=value=>{
  const n=Date.parse(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===value?n:NaN;
 };
 const now=validDate(today),start=validDate(planner?.startDate),end=validDate(planner?.endDate);
 const plannerStatus=!planner?'missing':!p?'no_match':planner.market!=='US'?'scope':
   !(Number.isFinite(start)&&Number.isFinite(end)&&end>=start&&end<=now)?'period':now-end>90*DAY?'stale':
   p.volume===null&&!p.volumeRange?'no_value':p.volume===0||(p.volumeRange&&p.volumeRange.lower===0)?'thin':'usable';
 const direction=trendStatus!=='usable'?null:t[0].recent[0]>t[0].prior[1]?'up':
   t[0].recent[1]<t[0].prior[0]?'down':'no_clear_change';
 const conclusion=trendStatus==='usable'&&plannerStatus==='usable'?
   (direction==='up'?'research':'check_context'):'insufficient';
 return {term:q,trendStatus,plannerStatus,trend:t.length===1?t[0]:null,period:trends?.period??null,
   planner:p??null,plannerPeriod:planner?.startDate&&planner?.endDate?[planner.startDate,planner.endDate]:null,direction,conclusion};
}
if(typeof module!=='undefined'){module.exports={compare};return;}
const $=id=>document.getElementById(id),out=$('demand-result');
const trendFile=$('demand-trends'),plannerFile=$('demand-planner'),input=$('demand-term'),run=$('demand-run');
let revision=0,directRun=0,active=null;
const go=$('demand-direct'),directOut=$('demand-direct-result');
const statuses={missing:'Chưa có tệp.',no_match:'Không thấy đúng cụm từ trong tệp.',scope:'Chưa xác nhận đúng thị trường và loại tìm kiếm.',
 stale:'Báo cáo đã cũ, nên xuất lại.',period:'Chưa có kỳ đo hợp lệ.',no_value:'Từ khóa không có ước tính.',thin:'Dữ liệu quá mỏng hoặc tập trung vào một điểm.',usable:'Có số liệu để đối chiếu.'};
function lines(text){out.replaceChildren(...text.map(value=>{const p=document.createElement('p');p.textContent=value;return p;}));}
function reset(){
 revision++;out.replaceChildren();run.disabled=false;
 directRun++;active?.abort();active=null;go.disabled=false;directOut.replaceChildren();
 const q=term(input.value);
 const url=new URL('https://trends.google.com/trends/explore');
 url.searchParams.set('geo','US');url.searchParams.set('date','today 12-m');url.searchParams.set('hl','en');
 if(q)url.searchParams.set('q',q);
 $('demand-trends-link').href=url.href;
}
const hTerm=$('discussion-history-term'),hGo=$('discussion-history-go'),hOut=$('discussion-history-result');
const termHints={
 'cable storage pouch organizer':'store cables','cable storage organizer':'store cables',
 'hanging closet shelf organizer':'closet storage','small closet organizer':'closet storage',
 'small bathroom towel rack':'towel rack','small bathroom towel organizer':'towel rack'
};
let historyRev=0,historyActive=null;
function clearHistory(){
 historyRev++;historyActive?.abort();historyActive=null;hOut.replaceChildren();hGo.disabled=false;
}
const historyHosts={lifehacks:['Lifehacks','https://lifehacks.stackexchange.com/questions/'],
 diy:['Home Improvement','https://diy.stackexchange.com/questions/']};
function historyNode(tag,text){
 const el=document.createElement(tag);el.textContent=text;return el;
}
function showHistory(d,k){
 if(d?.kind!=='discussion_equal_windows'||d.market!==null||d.keyword!==k||!Array.isArray(d.windows)||d.windows.length!==2||
    !['available_pages','partial','capped'].includes(d.state))throw Error('Không xác minh được báo cáo.');
 const note=historyNode('p',d.state==='partial'?'Một phần nguồn không đọc được. Không so sánh hai kỳ.':
   d.state==='capped'?'Có nguồn chạm giới hạn một trang. Các số dưới đây chỉ là số thấy trong mẫu.':
   'Đã đọc một trang trên mỗi nguồn và mỗi kỳ. Số thấp hoặc bằng 0 không chứng minh rằng vấn đề không tồn tại.');
 hOut.replaceChildren(note);
 for(const w of d.windows){
  const article=document.createElement('article');
  article.append(historyNode('strong',w.start+' đến '+w.end+' (UTC)'),
    historyNode('p',w.observed+' câu trong mẫu sau lọc · '+w.firsthand+' dấu hiệu vướng mắc · '+w.shopping+
      ' dấu hiệu hỏi mua · '+w.maintenance+' sửa/linh kiện · '+w.unverified+' chưa rõ. Một câu có thể mang nhiều nhãn.'));
  const details=historyNode('p',w.coverage.map(x=>(historyHosts[x.site]?.[0]??'Nguồn')+
   ': '+(x.status==='ok'?x.received+' câu được trả'+(x.limitReached?' (chạm giới hạn)':''):'không có phản hồi')).join(' · '));
  details.className='quiet';article.append(details);
  const ul=document.createElement('ul');
  for(const link of w.links){
   if(!Object.hasOwn(historyHosts,link.site)||!/^\d{1,14}$/.test(link.id))continue;
   const li=document.createElement('li'),a=historyNode('a',historyHosts[link.site][0]+' · '+link.date);
   a.href=historyHosts[link.site][1]+link.id;a.rel='noopener noreferrer';a.target='_blank';li.append(a);ul.append(li);
  }
  if(ul.childElementCount)article.append(ul);hOut.append(article);
 }
}
hTerm.addEventListener('input',clearHistory);
hGo.addEventListener('click',async()=>{
 const k=clean(hTerm.value);
 if(!/^[a-z][a-z0-9 -]{2,47}$/.test(k)||k.split(' ').length>7||!term(k)){
  hOut.replaceChildren(historyNode('p','Nhập cụm từ tiếng Anh ngắn. Không nhập thông tin nhận dạng.'));return;
 }
 const current=++historyRev,c=new AbortController();historyActive=c;hGo.disabled=true;
 hOut.replaceChildren(historyNode('p','Đang đọc hai kỳ 90 ngày…'));
 const timer=setTimeout(()=>c.abort(),23000);
 try{
  const r=await fetch('./api/research/discussion-history',{method:'POST',credentials:'same-origin',cache:'no-store',signal:c.signal,
    headers:{'content-type':'application/json'},body:JSON.stringify({keyword:k})});
  const d=await r.json();
  if(current!==historyRev)return;
  if(!r.ok)throw Error(d.error==='rate_limited'?'Hạn mức dùng chung với Radar: chờ ít nhất một phút rồi thử lại.':
    d.error==='provider_quota'?'Nguồn đã giới hạn lượt đọc. Không tự thử lại.':'Nguồn chưa trả dữ liệu.');
  showHistory(d,k);
 }catch(e){
  if(current===historyRev)hOut.replaceChildren(historyNode('p',e.name==='AbortError'?'Đã hết thời gian chờ; chưa có kết quả.':e.message));
 }finally{clearTimeout(timer);if(current===historyRev){hGo.disabled=false;historyActive=null;}}
});
root.OneLabDemand={select(row){
 const panel=$('demand-crosscheck');
 input.value=row.seed;
 hTerm.value=Object.hasOwn(termHints,row.seed)?termHints[row.seed]:'';
 clearHistory();
 $('demand-context').textContent=row.name+' · '+row.count+' gợi ý thô trong mẫu. Có thể thử cụm từ khác; số gợi ý vẫn thuộc chủ đề gốc.';
 for(const id of ['demand-trends','demand-planner','demand-start','demand-end'])$(id).value='';
 $('demand-web').checked=false;$('demand-us').checked=false;
 reset();panel.open=true;panel.scrollIntoView({block:'start'});input.focus({preventScroll:true});
}};
const lookupErrors={
 provider_not_configured:'chưa có quyền/cấu hình Google Ads API cho OneLab',
 provider_auth_failed:'Google từ chối quyền truy cập',
 provider_quota:'Google giới hạn lượt đọc. App không tự thử lại',
 rate_limited:'vừa tra hoặc hết hạn mức nội bộ',
 provider_timeout:'Google chưa trả dữ liệu trong thời gian chờ',
 provider_invalid_response:'phản hồi không xác minh được',
 provider_unavailable:'chưa truy cập được nguồn',
 storage_unavailable:'chưa truy cập được bộ lưu hạn mức'
};
async function readGoogle(provider,q,signal){
 const r=await fetch('./api/research/query',{method:'POST',credentials:'same-origin',cache:'no-store',signal,
   headers:{'content-type':'application/json'},body:JSON.stringify({provider,keyword:q})});
 const d=await r.json();
 if(!r.ok)throw Error(lookupErrors[d.error]??'chưa nhận được dữ liệu');
 if(d?.market!=='US'||d.keyword!==q)throw Error('không xác minh được thị trường và từ khóa');
 return d;
}
function directLines(text){directOut.replaceChildren(...text.map(value=>{const p=document.createElement('p');p.textContent=value;return p;}));}
const fmt=new Intl.NumberFormat('vi-VN');
go.addEventListener('click',async()=>{
 const q=term(input.value).replace(/’/g,"'");
 if(!q){directLines(['Nhập một cụm từ tiếng Anh. Không đưa tên, email hoặc thông tin cá nhân.']);return;}
 const ticket=++directRun,c=new AbortController();active=c;go.disabled=true;
 const timeout=setTimeout(()=>c.abort(),19000);directLines(['Đang kiểm nguồn Google Mỹ…']);
 try{
  const [tr,ad]=await Promise.allSettled(['google_trending','google_planner'].map(p=>readGoogle(p,q,c.signal)));
  if(ticket!==directRun)return;
  const errors=x=>x.reason?.name==='AbortError'?'quá thời gian chờ':x.reason?.message??'không có dữ liệu';
  const list=[];
  if(tr.status==='rejected')list.push('Trending Now US: '+errors(tr)+'.');
  else {
   const t=tr.value;
   if(t.kind!=='google_trending_now_rss'||!['exact_title_match','not_in_snapshot'].includes(t.status)||!Number.isSafeInteger(t.topicsChecked)||!Number.isFinite(Date.parse(t.fetchedAt)))
     list.push('Trending Now US: không xác minh được phản hồi.');
   else list.push('Trending Now US: '+(t.status==='exact_title_match'?'Có cụm trùng chính xác trên bảng ngắn hạn.':'Không thấy cụm trùng trên bảng ngắn hạn; không có nghĩa là không ai tìm.')+
    ' '+fmt.format(t.topicsChecked)+' chủ đề tại lần đọc '+t.fetchedAt.slice(0,16).replace('T',' ')+' UTC.');
  }
  if(ad.status==='rejected')list.push('Keyword Planner US: '+errors(ad)+'.');
  else {
   const d=ad.value;
   if(d.kind!=='google_ads_historical'||!['reported','not_reported'].includes(d.status)||!Array.isArray(d.months))
     list.push('Keyword Planner US: không xác minh được phản hồi.');
   else if(d.status==='not_reported')list.push('Keyword Planner US: không có số được báo cáo cho cụm này. Không quy về 0.');
   else {
    list.push('Keyword Planner US: '+(d.averageMonthly===null?'không có trung bình':fmt.format(d.averageMonthly)+' lượt tìm trung bình/tháng')+
     ', có thể gồm biến thể gần.'+(d.match==='close_variant'?' Google gộp cụm này vào một biến thể.':''));
    if(d.months.length)list.push('Theo tháng: '+d.months.map(m=>m.month+' '+(m.searches===null?'không báo cáo':fmt.format(m.searches))).join(' · ')+'.');
   }
  }
  list.push('Đây không phải số người mua, doanh số hay nhãn winning.');
  directLines(list);
 }finally{clearTimeout(timeout);if(ticket===directRun){go.disabled=false;active=null;}}
});
for(const id of ['demand-term','demand-trends','demand-planner','demand-web','demand-us','demand-start','demand-end'])$(id).addEventListener('input',reset);
run.addEventListener('click',async()=>{
 const ticket=++revision;run.disabled=true;
 const tf=trendFile.files[0],pf=plannerFile.files[0],q=input.value;
 const options={web:$('demand-web').checked,us:$('demand-us').checked,startDate:$('demand-start').value,endDate:$('demand-end').value};
 const problems=[];let t,p;
 try{
  if(!term(q)){lines(['Chọn một cụm từ tiếng Anh hợp lệ.']);return;}
  if(tf)try{
   if(tf.size>500000)throw Error('CSV vượt 500 KB.');
   t=root.OneLabTrends.analyze(await tf.text());
  }catch(e){problems.push('Google Trends: '+e.message);}
  if(pf)try{
   if(pf.size>1200000)throw Error('Tệp vượt 1,2 MB.');
   p=root.OneLabPlanner.imported(root.OneLabPlanner.csvText(await pf.arrayBuffer()),'planner_csv',options.us,'google');
   // Keep the valid report visible even if the user has not confirmed its period.
   p.startDate=options.startDate;p.endDate=options.endDate;
  }catch(e){problems.push('Keyword Planner: '+e.message);}
  if(ticket!==revision)return;
  const r=compare(q,t,p,options),num=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1});
  const range=([a,b])=>a===b?num.format(a):num.format(a)+'–'+num.format(b);
  const direction={up:'Tăng trong hai cửa sổ đã đọc.',down:'Giảm trong hai cửa sổ đã đọc.',no_clear_change:'Chưa thấy khác biệt rõ.'};
  const volume=r.planner?.volumeRange?range([r.planner.volumeRange.lower,r.planner.volumeRange.upper]):
   r.planner?.volume!=null?num.format(r.planner.volume):null;
  lines([
   ...problems,
   'Google Trends: '+statuses[r.trendStatus]+(r.trend?' Chỉ số 4 tuần trước → 4 tuần mới: '+range(r.trend.prior)+' → '+range(r.trend.recent)+' ('+r.period.prior[0]+' đến '+r.period.recent[1]+').':'')+(r.direction?' '+direction[r.direction]:''),
   'Keyword Planner: '+statuses[r.plannerStatus]+(volume!==null?' Ước tính '+volume+' lượt tìm mỗi tháng, gồm biến thể gần.':'')+(r.plannerPeriod?' Kỳ báo cáo: '+r.plannerPeriod.join(' → ')+'.':''),
   r.conclusion==='research'?'Có lý do để nghiên cứu tiếp: xem kết quả tìm kiếm, đối thủ và nguồn hàng.':
    r.conclusion==='check_context'?'Đã có hai góc nhìn của Google. Kiểm tra mùa vụ hoặc thử một cách diễn đạt khác trước khi chọn hàng.':
     'Chưa đủ căn cứ từ Google. Giữ ý tưởng, kiểm tra tệp hoặc thử từ khóa sát vấn đề hơn.',
   'Hai báo cáo cùng thuộc Google, khác thước đo và kỳ đo. Không cộng thành một điểm, không suy ra khách mua hay doanh số.'
  ]);
 }finally{if(ticket===revision)run.disabled=false;}
});
reset();
})(globalThis);

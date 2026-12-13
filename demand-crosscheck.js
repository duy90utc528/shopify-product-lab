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
let revision=0;
const statuses={missing:'Chưa có tệp.',no_match:'Không thấy đúng cụm từ trong tệp.',scope:'Chưa xác nhận đúng thị trường và loại tìm kiếm.',
 stale:'Báo cáo đã cũ, nên xuất lại.',period:'Chưa có kỳ đo hợp lệ.',no_value:'Từ khóa không có ước tính.',thin:'Dữ liệu quá mỏng hoặc tập trung vào một điểm.',usable:'Có số liệu để đối chiếu.'};
function lines(text){out.replaceChildren(...text.map(value=>{const p=document.createElement('p');p.textContent=value;return p;}));}
function reset(){
 revision++;out.replaceChildren();run.disabled=false;
 const q=term(input.value);
 const url=new URL('https://trends.google.com/trends/explore');
 url.searchParams.set('geo','US');url.searchParams.set('date','today 12-m');url.searchParams.set('hl','en');
 if(q)url.searchParams.set('q',q);
 $('demand-trends-link').href=url.href;
}
root.OneLabDemand={select(row){
 const panel=$('demand-crosscheck');
 input.value=row.seed;
 $('demand-context').textContent=row.name+' · '+row.count+' gợi ý thô trong mẫu. Có thể thử cụm từ khác; số gợi ý vẫn thuộc chủ đề gốc.';
 for(const id of ['demand-trends','demand-planner','demand-start','demand-end'])$(id).value='';
 $('demand-web').checked=false;$('demand-us').checked=false;
 reset();panel.open=true;panel.scrollIntoView({block:'start'});input.focus({preventScroll:true});
}};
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

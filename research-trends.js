/* Weekly Google Trends CSV reader. No network requests or sales inference. */
(function(root){
'use strict';
const DAY=86400000;
const iso=/^\d{4}-\d{2}-\d{2}$/;
const stamp=s=>{
 const n=Date.parse(s+'T00:00:00Z');
 if(!iso.test(s)||!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==s)throw Error('Có ngày không hợp lệ: '+s);
 return n;
};
const cell=x=>{
 if(x==='<1')return [0,1];
 if(!/^(?:100|[1-9]?\d)$/.test(x))throw Error('Chỉ chấp nhận chỉ số 0–100 hoặc <1; kiểm tra định dạng CSV.');
 const n=Number(x);return [n,n];
};
const average=(rows,i)=>[0,1].map(k=>rows.reduce((t,r)=>t+r.values[i][k],0)/rows.length);
const day=n=>new Date(n).toISOString().slice(0,10);
function analyze(text,today=new Date().toISOString().slice(0,10)){
 if(typeof text!=='string'||text.length>500000)throw Error('CSV vượt giới hạn 500 KB.');
 const csv=typeof module!=='undefined'?require('./core.js').parseCSV:root.Lab.parseCSV;
 const entries=csv(text);
 const h=entries.findIndex(r=>/^week$/i.test(r[0]?.trim()));
 if(h<0)throw Error('Cần CSV Interest over time theo tuần, có cột Week. Chọn 12 tháng và xuất tiếng Anh.');
 const header=entries[h].slice(1).map(x=>x.trim());
 if(!header.length||header.length>10||header.some(x=>!x||x.length>200)||new Set(header).size!==header.length)throw Error('Không nhận diện được từ khóa.');
 const now=stamp(today);
 const rows=entries.slice(h+1).map(r=>{
  if(r.length!==header.length+1)throw Error('Số cột không khớp tiêu đề.');
  const date=stamp(r[0].trim());
  if(date>now)throw Error('CSV chứa tuần trong tương lai.');
  return {date,values:r.slice(1).map(x=>cell(x.trim()))};
 });
 if(rows.length>550)throw Error('Không nhận tệp trên 550 tuần.');
 for(let i=1;i<rows.length;i++)if(rows[i].date-rows[i-1].date!==7*DAY)throw Error('Các mốc phải liên tục theo tuần, không trùng hoặc thiếu.');
 const complete=rows.filter(r=>r.date+7*DAY<=now);
 if(complete.length<8)throw Error('Cần ít nhất 8 tuần đã kết thúc. Chọn khoảng thời gian dài hơn.');
 const recent=complete.slice(-4),prior=complete.slice(-8,-4),last=recent.at(-1).date;
 const us=header.every(x=>/\((?:United States|US)\)\s*$/i.test(x));
 return {
  us,stale:now-last>21*DAY,ignored:rows.length-complete.length,
  period:{recent:[day(recent[0].date),day(last+6*DAY)],prior:[day(prior[0].date),day(prior.at(-1).date+6*DAY)]},
  terms:header.map((label,i)=>{
   const a=average(recent,i),b=average(prior,i);
   const change=b[0]>0?[(a[0]/b[1]-1)*100,(a[1]/b[0]-1)*100]:null;
   const peak=Math.max(...recent.map(r=>r.values[i][0]));
   const sum=a[1]*4;
   return {label,recent:a,prior:b,change,lowBaseline:b[0]<5,spike:sum>0&&peak/sum>=.45};
  })
 };
}
const nice=n=>new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1}).format(n);
const range=(p,suffix='')=>p[0]===p[1]?nice(p[0])+suffix:nice(p[0])+' đến '+nice(p[1])+suffix;
function memo(r){
 return [
  'Google Trends · '+(r.us?'US ghi ở tiêu đề CSV':'chưa xác nhận US')+' · chỉ số tương đối, không phải doanh số',
  '4 tuần mới: '+r.period.recent.join(' → ')+'; 4 tuần trước: '+r.period.prior.join(' → ')+'.',
  ...(r.stale?['Dữ liệu có thể đã cũ; cần xuất lại.']:[]),
  ...r.terms.map(t=>t.label+': '+range(t.prior)+' → '+range(t.recent)+(t.change?'; thay đổi '+range(t.change,'%'):'; không tính % vì nền có thể bằng 0')+(t.lowBaseline?'; nền thấp':'')+(t.spike?'; tập trung vào một tuần':'')+'.')
 ].join('\n');
}
function browser(){
 const file=document.getElementById('trend-file'),out=document.getElementById('trend-result'),msg=document.getElementById('trend-msg'),copy=document.getElementById('trend-copy'),save=document.getElementById('trend-save');
 file.addEventListener('change',async()=>{
  const selected=file.files[0];out.value='';copy.disabled=true;save.disabled=true;msg.textContent='';
  if(!selected)return;
  try{
   if(selected.size>500000)throw Error('CSV vượt giới hạn 500 KB.');
   const result=analyze(await selected.text());
   out.value=memo(result);
   msg.textContent=(result.ignored?'Đã bỏ '+result.ignored+' tuần chưa kết thúc. ':'')+(!result.us?'Không nhận được nhãn US. Xác nhận lại trước khi dùng số liệu cho Mỹ.':'Đã đọc CSV gắn nhãn US.');
   copy.disabled=false;save.disabled=false;
  }catch(e){msg.textContent=e.message;}
 });
 copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(out.value);msg.textContent='Đã sao chép ghi chú.'}catch{out.focus();out.select();msg.textContent='Đã chọn ghi chú. Nhấn Ctrl+C để sao chép.'}});
 save.addEventListener('click',()=>{
  const url=URL.createObjectURL(new Blob([out.value],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='trends-evidence.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
}
if(typeof module!=='undefined')module.exports={analyze,memo};else { root.OneLabTrends=Object.freeze({analyze,memo}); if(document.getElementById('trend-file'))browser(); }
})(globalThis);

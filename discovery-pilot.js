(function(root){
'use strict';
const scenarios={
 niche:'Ngách chưa có keyword',
 keyword:'Có sẵn một keyword',
 clip:'Clip dễ nhầm biến thể',
 followup:'Ngách bổ sung sau khi sửa'
};
const methods={before:'Cách cũ',after:'OneLab nâng cấp'};
const requiredCases=['niche','keyword','clip'];
const fields={seconds:[1,604800],screened:[0,10000],usable:[0,10000],duplicate:[0,10000],incorrect:[0,10000],cost:[0,10000]};
const storageKey='onelab-discovery-pilot/v1';
const caseInputText=value=>typeof value==='string'?value.trim().replace(/\s+/g,' '):'';

function readMeasurement(value){
 if(!value||!Object.hasOwn(scenarios,value.scenario)||!Object.hasOwn(methods,value.method))return null;
 const record={scenario:value.scenario,method:value.method};
 const caseInput=caseInputText(value.caseInput);
 if(caseInput.length>250)return null;
 if(caseInput)record.caseInput=caseInput;
 for(const [field,[min,max]] of Object.entries(fields)){
  const number=value[field];
  if(!Number.isFinite(number)||number<min||number>max||(field!=='cost'&&!Number.isInteger(number)))return null;
  record[field]=number;
 }
 return record.usable+record.duplicate+record.incorrect<=record.screened?record:null;
}
function median(values){return values.toSorted((a,b)=>a-b)[1];}
function evaluatePilot(records){
 const before=requiredCases.map(scenario=>records.find(row=>row.scenario===scenario&&row.method==='before'));
 const after=requiredCases.map(scenario=>records.find(row=>row.scenario===scenario&&row.method==='after'));
 const missingInputs=[],mismatches=[];
 let pairs=0;
 for(const [index,scenario] of requiredCases.entries()){
  if(!before[index]||!after[index])continue;
  const previous=caseInputText(before[index].caseInput);
  const current=caseInputText(after[index].caseInput);
  if(!previous||!current)missingInputs.push(scenario);
  else if(previous!==current)mismatches.push(scenario);
  else pairs++;
 }
 if(pairs<requiredCases.length)return {pairs,...(missingInputs.length?{missingInputs}:{}),...(mismatches.length?{mismatches}:{})};
 const beforeMedian=median(before.map(row=>row.seconds));
 const afterMedian=median(after.map(row=>row.seconds));
 const usable=after.filter(row=>row.usable>0).length;
 return {pairs,beforeMedian,afterMedian,usable,reduction:1-afterMedian/beforeMedian,
  met:usable>=2&&afterMedian*4<=beforeMedian*3};
}
function measurementCsv(records){
 const hasInput=records.some(row=>row.caseInput);
 const header=['scenario','method','seconds','screened','usable','duplicate','incorrect','cost_usd',...(hasInput?['case_input']:[])];
 const csvText=value=>'"'+(/^[=+@-]/.test(value)?"'":'')+value.replace(/"/g,'""')+'"';
 return [header,...records.map(row=>[row.scenario,row.method,row.seconds,row.screened,row.usable,row.duplicate,row.incorrect,row.cost,
  ...(hasInput?[csvText(row.caseInput??'')]:[])])]
  .map(row=>row.join(',')).join('\r\n')+'\r\n';
}
if(typeof module==='object'&&module.exports){module.exports={readMeasurement,evaluatePilot,measurementCsv};return;}

const $=id=>root.document.getElementById('disc-pilot-'+id);
const form=$('form'),input=form.elements;
const submit=form.querySelector('button[type=submit]');
let state={records:[],timer:null};
let localWritable=true;
const rowMatches=row=>row.scenario===input.scenario.value&&row.method===input.method.value;
const pct=new Intl.NumberFormat('vi-VN',{style:'percent',maximumFractionDigits:1});

function readLocal(){
 if(!localWritable)return;
 try{
  const stored=JSON.parse(root.localStorage.getItem(storageKey)??'{}')??{};
  const records=Array.isArray(stored.records)?stored.records.map(readMeasurement).filter(Boolean):[];
  const draft=stored.timer;
  const timer=draft&&Object.hasOwn(scenarios,draft.scenario)&&Object.hasOwn(methods,draft.method)&&
   Number.isFinite(draft.startedAt)&&(!Object.hasOwn(draft,'seconds')||Number.isInteger(draft.seconds)&&
    draft.seconds>=fields.seconds[0]&&draft.seconds<=fields.seconds[1])?draft:null;
  state={records,timer};
 }catch{$('status').textContent='Chưa đọc được số đo đã lưu trong trình duyệt.';}
}
function saveLocal(next,message){
 state=next;
 try{root.localStorage.setItem(storageKey,JSON.stringify(next));localWritable=true;$('status').textContent=message;}
 catch{localWritable=false;$('status').textContent='Trình duyệt chưa lưu được. Tải CSV trước khi đóng tab.';}
}
function render(){
 const running=Boolean(state.timer&&!state.timer.seconds);
 input.scenario.disabled=input.method.disabled=input.caseInput.disabled=submit.disabled=running;
 $('start').disabled=running;
 $('stop').disabled=!running;
 $('export').disabled=!state.records.length;
 const result=evaluatePilot(state.records);
 $('result').textContent=result.pairs<requiredCases.length?
  'Đã có '+result.pairs+'/3 cặp số đo cho các tình huống chính.'+
   (result.missingInputs?' Bổ sung đầu vào chung cho '+result.missingInputs.map(key=>scenarios[key]).join(', ')+'.':'')+
   (result.mismatches?' Đầu vào hai lượt khác nhau ở '+result.mismatches.map(key=>scenarios[key]).join(', ')+'.':''):
  'Trung vị '+result.beforeMedian+' giây (cũ), '+result.afterMedian+' giây (mới). '+
  (result.reduction<0?'Tăng ':'Giảm ')+pct.format(Math.abs(result.reduction))+'. '+
  result.usable+'/3 ca có ứng viên kiểm tiếp. '+(result.met?'Đạt':'Chưa đạt')+' mốc tìm sản phẩm.';
 const list=$('records');
 list.hidden=!state.records.length;
 list.replaceChildren(...state.records.map(row=>{
  const item=root.document.createElement('li');
  const invalid=row.duplicate+row.incorrect;
  item.textContent=scenarios[row.scenario]+(row.caseInput?' · '+row.caseInput:'')+' · '+methods[row.method]+' · '+row.seconds+' giây · '+row.usable+'/'+row.screened+
   ' đủ bằng chứng · '+row.duplicate+' trùng · '+row.incorrect+' sai'+
   (row.screened?' ('+pct.format(invalid/row.screened)+' trùng hoặc sai)':'')+' · '+row.cost+' USD';
  return item;
 }));
}
function loadForm(){
 const row=state.records.find(rowMatches);
 const peer=state.records.find(item=>item.scenario===input.scenario.value&&item.method!==input.method.value);
 const timerInput=state.timer&&rowMatches(state.timer)?state.timer.caseInput:undefined;
 input.caseInput.value=timerInput??row?.caseInput??peer?.caseInput??'';
 for(const field of Object.keys(fields))input[field].value=row?.[field]??'';
 if(state.timer?.seconds&&rowMatches(state.timer))input.seconds.value=state.timer.seconds;
}

readLocal();
if(state.timer){
 input.scenario.value=state.timer.scenario;
 input.method.value=state.timer.method;
 $('status').textContent=state.timer.seconds?'Đã dừng bấm giờ. Điền kết quả rồi lưu số đo.':'Đang bấm giờ cho lượt đã chọn.';
}
loadForm();
render();
input.scenario.addEventListener('change',loadForm);
input.method.addEventListener('change',loadForm);
root.addEventListener('storage',event=>{
 if(event.key!==storageKey||!localWritable)return;
 readLocal();
 if(state.timer&&!state.timer.seconds&&!rowMatches(state.timer)){
  input.scenario.value=state.timer.scenario;
  input.method.value=state.timer.method;
  loadForm();
 }
 if(state.timer&&!state.timer.seconds&&rowMatches(state.timer))input.caseInput.value=state.timer.caseInput??'';
 if(state.timer?.seconds&&rowMatches(state.timer))input.seconds.value=state.timer.seconds;
 render();
});
$('start').addEventListener('click',()=>{
 readLocal();
 if(state.timer&&!state.timer.seconds)return;
 if(!input.caseInput.reportValidity())return;
 const timer={scenario:input.scenario.value,method:input.method.value,caseInput:caseInputText(input.caseInput.value),startedAt:Date.now()};
 saveLocal({...state,timer},'Đang bấm giờ cho lượt đã chọn.');
 render();
});
$('stop').addEventListener('click',()=>{
 readLocal();
 const timer=state.timer;
 if(!timer||timer.seconds)return;
 const elapsed=Math.ceil((Date.now()-timer.startedAt)/1000);
 if(elapsed>fields.seconds[1]||elapsed<0){
  saveLocal({...state,timer:null},'Thời gian nằm ngoài phạm vi. Nhập số giây đã đo vào biểu mẫu.');
 }else{
  const seconds=Math.max(1,elapsed);
  input.seconds.value=seconds;
  saveLocal({...state,timer:{...timer,seconds}},'Đã dừng bấm giờ. Điền kết quả rồi lưu số đo.');
 }
 render();
});
form.addEventListener('submit',event=>{
 event.preventDefault();
 readLocal();
 const raw={scenario:input.scenario.value,method:input.method.value,caseInput:input.caseInput.value};
 for(const field of Object.keys(fields))raw[field]=input[field].valueAsNumber;
 const record=readMeasurement(raw);
 if(state.timer&&!state.timer.seconds)return;
 if(!record?.caseInput){
  $('status').textContent='Kiểm tra số đo. Tổng ba nhóm đủ bằng chứng, trùng và sai không được vượt số ứng viên đã xem.';
  return;
 }
 const records=state.records.filter(row=>!rowMatches(row)).concat(record);
 saveLocal({records,timer:state.timer&&rowMatches(state.timer)?null:state.timer},'Đã lưu số đo trong trình duyệt.');
 render();
});
$('export').addEventListener('click',()=>{
 const url=URL.createObjectURL(new Blob([measurementCsv(state.records)],{type:'text/csv;charset=utf-8'}));
 const link=root.document.createElement('a');
 link.href=url;
 link.download='onelab-do-pilot-discovery.csv';
 root.document.body.append(link);
 link.click();
 link.remove();
 root.setTimeout(()=>URL.revokeObjectURL(url),1000);
});
})(globalThis);

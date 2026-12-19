/* OneLab. USD. Pure calculations and bounded file parsers, shared by browser + tests. */
(function(scope){
'use strict';
const uid=()=>globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)+Date.now().toString(36);
const day=(n=0)=>{const d=new Date(); d.setDate(d.getDate()+n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const money=x=>Math.round((x+Number.EPSILON)*100)/100;
const num=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e9;
const urlOK=s=>{try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password}catch{return false}};
const check=(condition,message='Dữ liệu không hợp lệ')=>{if(!condition)throw new Error(message)};
const plannerFileGuide=Object.freeze({
 missing:'Lưu tệp planner-capture.txt trong thư mục dữ liệu OneLab hoặc chạy npm run install-planner -- "<đường dẫn tệp cURL>" trong thư mục OneLab.',
 unreadable:'OneLab chưa đọc được tệp phiên. Kiểm tra đường dẫn và quyền đọc tệp.',
 capture_format:'Chưa đọc được request đầy đủ. Trong Network, chọn Copy as cURL (cmd hoặc bash) cho request Batch.',
 response_body:'Nội dung vừa nhập là Response. Chọn Copy as cURL trên request Batch trong Network.',
 cookie_export:'Bản xuất cookie thiếu mã xác thực XSRF và nội dung request. Chọn Copy as cURL trên request Batch trong Network.',
 multiple_requests:'Tệp đang chứa nhiều lệnh cURL. Giữ một request Batch đã trả gợi ý từ khóa.',
 wrong_endpoint:'Chọn request Batch phát sinh khi bấm tìm trong Discover new keywords.',
 wrong_scope:'Tra lại một từ khóa với phạm vi Hoa Kỳ, tiếng Anh và Google Search rồi chép request Batch mới.',
 unsupported_request:'Chưa nhận diện được request. Tra đúng một từ khóa trong Keyword Planner rồi chép request Batch vừa phát sinh.',
 loaded:'Tệp đã đọc nhưng cấu hình chưa sẵn sàng. Kiểm tra trạng thái nguồn và tệp phiên.'
});
function plannerVerificationTime(headers){
 const at=headers.get('x-onelab-planner-checked-at');
 if(typeof at!=='string'||at.length!==24||!Number.isFinite(Date.parse(at))||new Date(at).toISOString()!==at)return '';
 return at.slice(11,19)+' UTC ngày '+at.slice(0,10);
}
function plannerLookupWait(redraw){
 let until=0, problem=null, timer;
 const remaining=()=>Math.max(0,until-performance.now());
 function tick(){
  const duration=remaining();
  redraw();
  if(duration)timer=setTimeout(tick,problem.limit==='cooldown'?Math.min(duration,1000):duration);
 }
 return {
  active:()=>remaining()>0,
  message(){
   const seconds=Math.ceil(remaining()/1000);
   if(!seconds)return '';
   if(problem.limit!=='cooldown')return researchRetryMessage(problem);
   return 'Có thể tra lại sau '+seconds+' giây.';
  },
  update(headers,body){
   const limit=headers.get('x-onelab-planner-retry-limit');
   const next=limit?{error:'rate_limited',limit,retryAt:headers.get('x-onelab-planner-retry-at'),
    retryAfterSeconds:Number(headers.get('x-onelab-planner-retry-after'))}:body;
   if(!researchRetryMessage(next))return;
   const deadline=performance.now()+next.retryAfterSeconds*1000;
   if(deadline<=until)return;
   until=deadline;problem=next;
   clearTimeout(timer);tick();
  }
 };
}
function researchRetryMessage(problem){
 if(problem?.error!=='rate_limited')return '';
 const {limit,retryAfterSeconds,retryAt}=problem;
 if(!Number.isSafeInteger(retryAfterSeconds)||retryAfterSeconds<1||retryAfterSeconds>172800)return '';
 if(limit==='cooldown')return 'OneLab vừa thực hiện một lượt đọc. Chờ khoảng '+retryAfterSeconds+' giây rồi thử lại.';
 if(!['daily','upstream'].includes(limit)||typeof retryAt!=='string'||retryAt.length!==24||!Number.isFinite(Date.parse(retryAt))||
    new Date(retryAt).toISOString()!==retryAt)return '';
 if(limit==='upstream')return (problem.provider==='fastmoss_radar'?'FastMoss':'Google')+' yêu cầu chờ. Có thể thử lại từ '+retryAt.slice(11,19)+' UTC ngày '+retryAt.slice(0,10)+'.';
 return 'Nguồn này đã hết lượt trong ngày theo hạn mức OneLab. Thử lại từ '+retryAt.slice(11,19)+' UTC ngày '+retryAt.slice(0,10)+'.';
}
const statusList=['Đã thu tiền','Đang đóng gói','Đang giao','Đã giao','Yêu cầu trả','Đã hoàn','Đã hủy','Chờ xử lý'];
const leadSource='Đầu mối từ hồ sơ';
const sources=['Nhu cầu','Giao dịch','Phản hồi','Cạnh tranh','Nguồn hàng',leadSource];
const scoreNames=['Nhu cầu mới','Biên lãi','Demo thật','Khác biệt','Giao & đổi trả'];
const weights=[30,25,20,15,10];
const criteria=['Đã thử mẫu và xác nhận chất lượng','Có báo giá đến Mỹ, tracking và quy trình đổi trả','Đã kiểm tra an toàn, nhãn hiệu và quyền dùng hình ảnh','Đã đăng đúng SKU, mô tả và chính sách giao/đổi trả','Đã đối chiếu phí thanh toán và khả năng nhận tiền','Đã đối chiếu UTM và số liệu đơn hàng','Đã đối chiếu các đơn đã giao, lỗi và chi phí hoàn'];
const costNames={price:'Giá bán',discount:'Giảm giá',shippingIn:'Ship khách trả',unit:'Giá nhập',ship:'Ship đến khách',duty:'Thuế nhập + đóng gói',rate:'Phí theo doanh thu (%)',flat:'Phí cố định / đơn',reserve:'Dự phòng hoàn / đơn',other:'Biến phí khác / đơn',buffer:'Chi phí tăng thêm / đơn',keep:'Mức muốn giữ / đơn'};
const metricCols=['date','channel','medium','creative','sessions','cart','checkout','orders','customers','refundOrders','revenue','refunds','cost','content','spend'];
const numeric=metricCols.slice(4);
const mediumList=['organic','paid','unknown'];
const fields={sessions:'Phiên',cart:'Phiên thêm giỏ',checkout:'Phiên checkout',orders:'Đơn đã thu',customers:'Khách mới',refundOrders:'Đơn hoàn toàn bộ',revenue:'Doanh thu',refunds:'Tiền hoàn',cost:'Tổng biến phí',content:'Chi phí nội dung',spend:'Tiền quảng cáo'};
const defaultAngles=['Nỗi đau cụ thể','Demo đối chứng','Gỡ rào cản'];
const creativeIds=Array.from({length:12},(_,i)=>'a'+(Math.floor(i/4)+1)+'h'+(Math.floor(i/2)%2+1)+'v'+(i%2+1));
const draftProduct=(name='',sku='')=>({id:uid(),name,sku,query:'',buyer:'',difference:'',scores:[0,0,0,0,0],evidence:[],quotes:[],selected:'',checks:criteria.map(()=>false),costs:Object.fromEntries(Object.keys(costNames).map(k=>[k,0])),offer:{title:'',copy:'',policy:'',url:'',code:'o1'},angles:[...defaultAngles],posts:creativeIds.map(id=>({id,channel:'tiktok',date:'',hook:'',demo:'',status:'Ý tưởng',link:''})),metrics:[],orders:[]});
const opportunityId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
const opportunitySource=ref=>!!ref&&typeof ref==='object'&&Object.keys(ref).length===2&&
 Object.hasOwn(ref,'id')&&opportunityId(ref.id)&&Object.hasOwn(ref,'revision')&&Number.isSafeInteger(ref.revision)&&ref.revision>0;
const opportunityModel=()=>typeof require==='function'?require('./opportunity-core.js'):OpportunityCore;
const discoverySkuHistoryLimit=6;
function opportunityPlannerUpdate(p,record,today=new Date().toISOString().slice(0,10)){
 const previous=p.opportunityPlanner??null,source=p.opportunity;
 check(source&&record?.id===source.id&&record.data?.market==='US','Hồ sơ gốc khác SKU đang xem.');
 check(Number.isSafeInteger(record.revision)&&record.revision>=(previous?.revision??source.revision),'Hồ sơ gốc cũ hơn ghi nhận đã lưu.');
 check(!record.archivedAt,'Khôi phục hồ sơ đã lưu trữ trước khi cập nhật ghi nhận.');
 const evidence=opportunityModel().plannerEvidence(record.data.plannerEvidence??null,today);
 const comparable=previous?.evidence&&evidence?opportunityModel().comparePlannerEvidence(previous.evidence,evidence):null;
 check(comparable!=='older','Ngày đọc của ghi nhận mới cũ hơn bản trên SKU.');
 const changed=comparable!=='same'&&!!(evidence||previous?.evidence);
 return {previous,next:{revision:record.revision,evidence},changed};
}
function opportunityDiscoveryUpdate(p,record,today=new Date().toISOString().slice(0,10)){
 const previous=p.opportunityDiscovery??null,source=p.opportunity;
 check(source&&record?.id===source.id&&record.data?.market==='US','Hồ sơ gốc khác SKU đang xem.');
 check(Number.isSafeInteger(record.revision)&&record.revision>=(previous?.revision??source.revision),'Hồ sơ gốc cũ hơn ghi nhận đã lưu.');
 check(!record.archivedAt,'Khôi phục hồ sơ đã lưu trữ trước khi cập nhật ghi nhận.');
 const model=opportunityModel(),evidence=model.discoveryEvidence(record.data.discoveryEvidence??null,today);
 const comparable=previous?.evidence&&evidence?model.compareDiscoveryEvidence(previous.evidence,evidence):null;
 check(comparable!=='older','Báo cáo Discovery trong hồ sơ gốc có lượt đọc cũ hơn bản trên SKU.');
 const changed=comparable!=='same'&&!!(evidence||previous?.evidence);
 check(!changed||!previous||record.revision>previous.revision,'Dữ kiện Discovery khác trong cùng một bản hồ sơ. Mở lại phần đối chiếu.');
 const old=previous?.history??[];
 const history=changed&&previous?.evidence?[
  {revision:previous.revision,evidence:previous.evidence,replacedOn:today},...old
 ].slice(0,discoverySkuHistoryLimit):old;
 return {previous,next:{revision:record.revision,evidence,...(history.length?{history}:{})},changed};
}
const latestRetailFirst=(a,b)=>b.date.localeCompare(a.date)||a.url.localeCompare(b.url);
function opportunityRetailUpdate(p,record,today=new Date().toISOString().slice(0,10)){
 const previous=p.opportunityRetail??null,source=p.opportunity;
 check(source&&record?.id===source.id&&record.data?.market==='US','Hồ sơ gốc khác SKU đang xem.');
 check(Number.isSafeInteger(record.revision)&&record.revision>=(previous?.revision??source.revision),'Hồ sơ gốc cũ hơn ghi nhận đã lưu.');
 check(!record.archivedAt,'Khôi phục hồ sơ đã lưu trữ trước khi cập nhật giá chào bán.');
 const model=opportunityModel(),rows=model.retailComparisons(record.data.retailComparisons??[],today).sort(latestRetailFirst);
 const changed=model.retailComparisonSignature(previous?.rows??[])!==model.retailComparisonSignature(rows);
 return {previous,next:{revision:record.revision,rows},changed};
}
function productFromOpportunity(record,ref){
 check(opportunitySource(ref)&&record?.id===ref.id&&record.data?.market==='US','Hồ sơ cơ hội chưa hợp lệ.');
 check(record.revision===ref.revision,'Hồ sơ đã sang phiên bản khác. Mở lại hồ sơ để lấy bản mới.');
 check(!record.archivedAt,'Khôi phục hồ sơ đã lưu trữ trước khi tạo SKU.');
 const d=record.data,p=draftProduct(d.title);
 Object.assign(p,{id:'op-'+ref.id,query:d.keyword,buyer:d.segment,difference:d.hypothesis,opportunity:{...ref}});
 const planner=opportunityPlannerUpdate(p,record);
 if(planner.changed)p.opportunityPlanner=planner.next;
 const discovery=opportunityDiscoveryUpdate(p,record);
 if(discovery.changed)p.opportunityDiscovery=discovery.next;
 const retail=opportunityRetailUpdate(p,record);
 if(retail.changed)p.opportunityRetail=retail.next;
 const types={signal:'Tín hiệu',pain:'Vấn đề ghi nhận',context:'Bối cảnh',counter:'Dữ kiện phản biện',counterResolved:'Đối chiếu phản biện'};
 const items=d.observations.map(o=>({...o,note:[types[o.kind],o.note].filter(Boolean).join(' · ')}));
 if(d.alternativeUrl&&d.alternativeDate&&!items.some(o=>o.url===d.alternativeUrl)){
  items.push({url:d.alternativeUrl,date:d.alternativeDate,note:['Giải pháp hiện tại',d.alternative,d.gap].filter(Boolean).join(' · ')});
 }
 p.evidence=items.map(({url,date,note},i)=>({id:'op-source-'+(i+1),source:leadSource,url,date,note}));
 return p;
}
const rank=p=>money(p.scores.reduce((s,n,i)=>s+weights[i]*n/5,0));
const calc=c=>{const revenue=money(c.price-c.discount+c.shippingIn),cost=money(c.unit+c.ship+c.duty+c.flat+Math.max(0,revenue)*c.rate/100+c.reserve+c.other),cm=money(revenue-cost),goal=money(cm-c.keep),stress=money(goal-c.buffer);return {revenue,cost,cm,goal,stress,margin:revenue>0?cm/revenue:null}};
function aggregate(rows){
 const a=Object.fromEntries(numeric.map(k=>[k,money(rows.reduce((s,r)=>s+r[k],0))]));
 a.net=money(a.revenue-a.refunds);a.profit=money(a.net-a.cost-a.content-a.spend);a.cac=a.customers?money(a.spend/a.customers):null;a.p100=a.sessions?money(a.profit*100/a.sessions):null;a.cvr=a.sessions?a.orders/a.sessions:null;return a;
}
const metricScope=r=>[r.date,r.channel,r.medium].join('|');
const opportunityQuoteId='opportunity-quote';
const linkedQuoteId=revision=>opportunityQuoteId+'-'+revision;
const comparisonQuoteId=(revision,slot)=>linkedQuoteId(revision)+'-comparison-'+slot;
const isComparisonQuoteId=id=>/^opportunity-quote-[1-9]\d*-comparison-[1-3]$/.test(id);
const isLinkedQuoteId=id=>id===opportunityQuoteId||/^opportunity-quote-[1-9]\d*$/.test(id)||isComparisonQuoteId(id);
const quoteScopeFields=['kind','zip','variant','quotedOn','moq','sourceRevision','supplierSku','sourceUrl'];
const quoteKinds=['','single','sample','bulk'];
const quoteTextKey=s=>s.trim().normalize('NFC').replace(/\s+/g,' ').toLowerCase();
function retailPriceChanges(rows){
 const previous=new Map(),ordered=[...rows].sort(latestRetailFirst).reverse();
 return ordered.map(row=>{
  const url=new URL(row.url);
  const key=JSON.stringify([url.hostname,url.pathname.split('/').at(-1).toLowerCase(),quoteTextKey(row.variant),row.pack]);
  const earlier=previous.get(key);
  previous.set(key,row);
  const paired=earlier&&earlier.priceUsd!==null&&row.priceUsd!==null;
  return {row,previousOn:paired?earlier.date:null,changeUsd:paired?money(row.priceUsd-earlier.priceUsd):null};
 }).reverse();
}
const sampleFields=['date','note','result','quote'];
const sampleRecordFields=[...sampleFields,'sourceRevision','inspection'];
const sampleHistoryText=[...sampleFields,'supplier','variant','supplierSku'];
const sampleHistoryFields=[...sampleHistoryText,'sourceRevision','inspection'];
const sampleHistoryLimit=12;
const sampleCriteria={variant:'Đúng biến thể và kích thước',quality:'Chất lượng, vận hành và an toàn quan sát được',
 contents:'Đủ linh kiện và phụ kiện',packaging:'Đóng gói bảo vệ mẫu',demo:'Có thể quay demo cách dùng thực tế'};
function sampleInspectionResult(inspection){
 const keys=Object.keys(sampleCriteria);
 if(!inspection||typeof inspection!=='object'||Array.isArray(inspection)||Object.keys(inspection).length!==keys.length||
  !keys.every(key=>Object.hasOwn(inspection,key)&&['pass','fail','unchecked'].includes(inspection[key])))return null;
 if(keys.some(key=>inspection[key]==='fail'))return 'fail';
 return keys.every(key=>inspection[key]==='pass')?'pass':null;
}
const validSampleInspection=sample=>sample.inspection===undefined||sampleInspectionResult(sample.inspection)===sample.result;
const validSampleSource=(p,sample)=>sample.sourceRevision===undefined||!!(p.opportunity&&sample.result!=='pending'&&
 isLinkedQuoteId(sample.quote)&&Number.isSafeInteger(sample.sourceRevision)&&sample.sourceRevision>=p.opportunity.revision);
function keepSampleRecord(p,quote){
 const sample=p.sample;
 if(!sample||sample.result==='pending'||sample.quote!==quote?.id)return;
 const {date,note,result,sourceRevision,inspection}=sample;
 const record={date,note,result,quote:quote.id,supplier:quote.name,variant:quote.variant??'',supplierSku:quote.supplierSku??'',
  ...(sourceRevision===undefined?{}:{sourceRevision}),...(inspection===undefined?{}:{inspection:{...inspection}})};
 p.sampleHistory=[record,...(p.sampleHistory??[])].slice(0,sampleHistoryLimit);
}
function recordSample(p,{date,note,result,sourceRevision,inspection},today=day()){
 const quote=p.quotes.find(q=>q.id===p.selected);
 check(quote&&validDate(date)&&date<=today&&checkText(note,5000)&&note.trim()&&['pass','fail'].includes(result),
  'Cần báo giá đã áp dụng, ngày kiểm mẫu và ghi nhận thực tế.');
 const old=p.sample;
 const next={date,note:note.trim(),result,quote:quote.id,...(sourceRevision===undefined?{}:{sourceRevision})};
 if(inspection!==undefined){
  check(sampleInspectionResult(inspection)===result,'Kết quả không khớp với các mục kiểm mẫu.');
  next.inspection={...inspection};
 }
 check(validSampleSource(p,next),'Nguồn kiểm mẫu từ hồ sơ cơ hội không hợp lệ.');
 if(old&&sampleFields.every(k=>old[k]===next[k])&&(inspection===undefined||sameValue(old.inspection,next.inspection))){
  if(sourceRevision!==undefined&&old.sourceRevision===undefined)p.sample={...old,sourceRevision};
  return;
 }
 keepSampleRecord(p,quote);
 p.sample=next;
 p.checks[0]=result==='pass';
 p.checks[2]=p.checks[3]=p.checks[4]=false;
}
function incomingOpportunitySample(p,record,today=day()){
 const source=p.opportunity,ref={id:record?.id,revision:record?.revision},data=record?.data;
 check(source&&opportunitySource(ref)&&source.id===ref.id&&ref.revision>=source.revision&&data?.market==='US',
  'Hồ sơ gốc khác phiên bản đã liên kết.');
 check(!record.archivedAt,'Khôi phục hồ sơ gốc trước khi chép kết quả mẫu.');
 const quote=p.quotes.find(q=>q.id===p.selected);
 check(quote?.sourceRevision&&quote.kind==='single'&&isLinkedQuoteId(quote.id)&&ref.revision>=quote.sourceRevision,
  'Áp dụng báo giá giao một đơn đã chép từ hồ sơ trước khi đối chiếu mẫu.');
 const basis=record.sampleBasis;
 check(opportunityModel().measurementMatches(data,basis)&&validDate(basis.date)&&basis.date<=today,
  'Hồ sơ gốc chưa có kết quả mẫu khớp với phép thử đã xác nhận.');
 const [supplier,sku,variant]=basis.scope;
 check(quote.supplierSku===sku&&quoteTextKey(quote.name)===quoteTextKey(supplier)&&quoteTextKey(quote.variant??'')===quoteTextKey(variant),
  'Báo giá đang áp dụng khác nhà cung cấp, mã biến thể hoặc cấu hình đã thử.');
 const passes=data.direction==='atMost'?basis.observed<=data.target:basis.observed>=data.target;
 const measurement=[data.metric,basis.observed+' '+data.unit,(data.direction==='atMost'?'Ngưỡng tối đa ':'Ngưỡng tối thiểu ')+data.target+' '+data.unit].join(' · ');
 const sample={date:basis.date,note:[measurement,'Cách thử · '+data.protocol,basis.note].join('\n'),result:passes?'pass':'fail',sourceRevision:ref.revision};
 const current=p.sample?.result!=='pending'?p.sample:null;
 check(!current||current.date<=sample.date,'SKU đang giữ kết quả kiểm mẫu mới hơn hồ sơ.');
 check(!current?.sourceRevision||current.date!==sample.date||current.note!==sample.note||current.result!==sample.result,
  'SKU đã giữ kết quả mẫu này.');
 return {sample,measurement,protocol:data.protocol,observation:basis.note};
}
function quoteKeepsSample(previous,quote){
 return !!(previous&&quote&&(previous.id===quote.id||previous.sourceRevision&&quote.sourceRevision&&quote.supplierSku?.trim())&&quote.variant?.trim()&&
  quoteTextKey(previous.variant??'')===quoteTextKey(quote.variant)&&quoteTextKey(previous.name)===quoteTextKey(quote.name)&&
  (previous.supplierSku??'')===(quote.supplierSku??''));
}
function applyQuote(p,quote){
 const previous=p.quotes.find(q=>q.id===p.selected);
 const sameSample=quoteKeepsSample(previous,quote);
 const costs={unit:quote?.unit??0,ship:quote?.ship??0,duty:quote?.duty??0};
 const priceChanged=Object.keys(costs).some(key=>costs[key]!==p.costs[key]);
 p.selected=quote?.id??'';
 Object.assign(p.costs,costs);
 if(!sameSample){
  keepSampleRecord(p,previous);
  delete p.sample;
  p.checks.fill(false,0,5);
  return;
 }
 if(p.sample?.quote===previous.id&&previous.id!==quote.id)p.sample={...p.sample,quote:quote.id};
 if(['days','zip','kind','moq','note','sourceUrl'].some(key=>previous[key]!==quote[key]))
  p.checks[1]=p.checks[3]=p.checks[4]=false;
 if(priceChanged)p.checks[4]=false;
}
const quoteDayMs=86400000,quoteValidityDays=30,quoteRenewalDays=7;
const quoteLastDay=quotedOn=>Date.parse(quotedOn)+quoteValidityDays*quoteDayMs;
function quoteStatus(q,today){
 if(q.kind==='sample'||q.kind==='bulk')return q.kind;
 if(q.kind==='single'&&q.moq>1)return 'bulk';
 if(q.kind!=='single'||q.moq!==1||!q.name.trim()||!q.note.trim()||!q.variant?.trim()||!/^\d{5}$/.test(q.zip)||
    !validDate(q.quotedOn)||q.quotedOn>today||q.unit<=0||!Number.isInteger(q.days)||q.days<1)return 'incomplete';
 return Date.parse(today)>quoteLastDay(q.quotedOn)?'expired':'ready';
}
function quoteRenewal(row,today=day()){
 if(row?.status!=='ready'&&row?.status!=='expired')return null;
 const last=quoteLastDay(row.quote.quotedOn);
 const daysLeft=(last-Date.parse(today))/quoteDayMs;
 return daysLeft<=quoteRenewalDays?{daysLeft,through:new Date(last).toISOString().slice(0,10)}:null;
}
function quoteFromOpportunity(record,today=day()){
 const d=record?.data,cost=d?.offerCosts;
 if(!opportunitySource({id:record?.id,revision:record?.revision})||record.archivedAt||d?.market!=='US'||
    record.assessment?.offer?.state!=='ready'||cost?.confirmed!==true||
    ![cost.unitPrice,cost.orderShip,cost.importCost].every(num)||
    !checkText(d.quoteLabel,160)||!checkText(d.supplierSku,90)||!d.supplierSku.trim()||
    !checkText(d.variantSpec,220)||!checkText(cost.proof,260))return null;
 const q={id:linkedQuoteId(record.revision),name:d.quoteLabel,note:cost.proof,kind:'single',zip:cost.zip,variant:d.variantSpec,quotedOn:d.quoteDate,
  moq:1,unit:cost.unitPrice,ship:cost.orderShip,duty:cost.importCost,days:d.days,
  sourceRevision:record.revision,supplierSku:d.supplierSku,...(urlOK(d.quoteUrl)?{sourceUrl:d.quoteUrl}:{})};
 return quoteStatus(q,today)==='ready'?q:null;
}
const quoteValues=({id,sourceRevision,...quote})=>quote;
const sameQuoteTerms=(a,b)=>sameValue(quoteValues(a),quoteValues(b));
function checkOpportunityQuoteSource(p,record){
 const ref={id:record?.id,revision:record?.revision};
 check(p.opportunity&&opportunitySource(ref)&&ref.id===p.opportunity.id&&ref.revision>=p.opportunity.revision,'Hồ sơ gốc khác phiên bản đã liên kết.');
 check(!record.archivedAt,'Khôi phục hồ sơ gốc trước khi chép báo giá.');
}
function incomingOpportunityQuote(p,record,today=day()){
 checkOpportunityQuoteSource(p,record);
 const quote=quoteFromOpportunity(record,today);
 check(quote,'Hồ sơ gốc chưa có báo giá giao một đơn còn hiệu lực.');
 const latest=p.quotes.reduce((last,row)=>!isComparisonQuoteId(row.id)&&row.sourceRevision>(last?.sourceRevision??0)?row:last,null);
 if(latest){
  check(quote.sourceRevision>latest.sourceRevision,'SKU đã có báo giá từ bản hồ sơ này hoặc một bản mới hơn.');
  check(!sameQuoteTerms(latest,quote),'Báo giá trong hồ sơ chưa thay đổi từ lần chép trước.');
 }
 return {quote,previous:p.quotes.find(q=>q.id===p.selected)??latest};
}
const supplierQuoteScope=q=>JSON.stringify([quoteTextKey(q.name),q.supplierSku??'',q.zip,quoteTextKey(q.variant??'')]);
function incomingOpportunityComparisons(p,record,today=day()){
 checkOpportunityQuoteSource(p,record);
 if(record.data?.market!=='US'||!record.data.supplierQuotes?.length)return [];
 const offers=[];
 const candidates=record.data.supplierQuotes.map((quote,index)=>({quote,slot:index+1})).filter(({quote})=>quote.quoteDate<=today);
 const comparisons=opportunityModel().compareSupplierQuotes({...record.data,supplierQuotes:candidates.map(({quote})=>quote)},today);
 comparisons.forEach(({quote:source,current,sameSupplier,sameVariant,sameZip},index)=>{
  if(current.state!=='ready'||sameSupplier||!sameVariant||!sameZip)return;
  const note=[source.proof,source.terms&&'Lỗi, đổi và hoàn · '+source.terms].filter(Boolean).join('\n');
  const quote={id:comparisonQuoteId(record.revision,candidates[index].slot),name:source.quoteLabel,supplierSku:source.supplierSku,
   sourceRevision:record.revision,kind:'single',zip:source.zip,variant:source.variantSpec,quotedOn:source.quoteDate,moq:1,
   unit:source.unitPrice,ship:source.orderShip,duty:source.importCost,days:source.days,note,
   ...(urlOK(source.quoteUrl)?{sourceUrl:source.quoteUrl}:{})};
  if(quoteStatus(quote,today)==='ready')offers.push(quote);
 });
 offers.sort((a,b)=>b.quotedOn.localeCompare(a.quotedOn));
 const scopes=new Set(),ids=new Set(p.quotes.map(row=>row.id));
 return offers.filter(offer=>{
  const scope=supplierQuoteScope(offer);
  if(scopes.has(scope))return false;
  scopes.add(scope);
  const latest=p.quotes.filter(row=>isLinkedQuoteId(row.id)&&supplierQuoteScope(row)===scope)
   .sort((a,b)=>b.sourceRevision-a.sourceRevision||(b.quotedOn??'').localeCompare(a.quotedOn??''))[0];
  return !ids.has(offer.id)&&(!latest||offer.sourceRevision>latest.sourceRevision&&offer.quotedOn>=(latest.quotedOn??'')&&
   !sameQuoteTerms(offer,latest));
 });
}
function compareQuotes(p,today=day()){
 const rows=p.quotes.map(quote=>({quote,status:quoteStatus(quote,today),total:money(quote.unit+quote.ship+quote.duty)}));
 const byScope=new Map();
 const latest=new Map();
 for(const row of rows){
  if(row.status!=='ready')continue;
  const {zip,variant}=row.quote,key=JSON.stringify([zip,quoteTextKey(variant)]);
  const group=byScope.get(key)??{zip,variant,rows:[]};
  group.rows.push(row);byScope.set(key,group);
  const scope=supplierQuoteScope(row.quote),{quotedOn,sourceRevision=0}=row.quote;
  const current=latest.get(scope);
  if(!current||quotedOn>current.quotedOn||quotedOn===current.quotedOn&&sourceRevision>current.sourceRevision)
   latest.set(scope,{quotedOn,sourceRevision});
 }
 const groups=[...byScope.values()];
 for(const group of groups){
  group.rows.sort((a,b)=>a.total-b.total||a.quote.days-b.quote.days||a.quote.name.localeCompare(b.quote.name));
  const distinct=new Set();
  group.offers=group.rows.filter(row=>{
   const {quotedOn,sourceRevision}=row.quote;
   const current=latest.get(supplierQuoteScope(row.quote));
   if(quotedOn<current.quotedOn||sourceRevision&&sourceRevision<current.sourceRevision){
    row.superseded=true;return false;
   }
   const supplier=quoteTextKey(row.quote.name);
   if(distinct.has(supplier))return false;
   distinct.add(supplier);return true;
  });
 }
 const selected=rows.find(row=>row.quote.id===p.selected);
 const comparison=groups.find(group=>group.rows.includes(selected));
 return {rows,groups,selected,count:comparison?.offers.length??0};
}
function reconcileMetrics(rows){
 const scopes=new Map();
 for(const row of rows){
  const key=metricScope(row);
  if(!scopes.has(key))scopes.set(key,{total:null,detail:[]});
  const group=scopes.get(key);
  if(row.creative==='total')group.total=row;
  else group.detail.push(row);
 }
 const primary=[],detail=[],rollups=[];
 for(const {total,detail:items} of scopes.values()){
  detail.push(...items);
  if(!total){primary.push(...items);continue;}
  primary.push(total);
  const reported=aggregate(items);
  const exceeded=numeric.filter(k=>reported[k]>money(total[k]));
  const unallocated=numeric.filter(k=>reported[k]<money(total[k]));
  rollups.push({total,reported,count:items.length,exceeded,unallocated});
 }
 return {primary,detail,rollups};
}
function compareMetricPeriods(current,previous,days){
 const summarize=report=>({
  days:new Set(report.primary.map(row=>row.date)).size,
  totals:report.primary.length?aggregate(report.primary):null,
  conflict:report.rollups.some(group=>group.exceeded.length)
 });
 const after=summarize(current),before=summarize(previous);
 const complete=days>0&&after.days===days&&before.days===days;
 if(!complete||after.conflict||before.conflict)return {after,before,complete,delta:null};
 const a=after.totals,b=before.totals;
 return {after,before,complete,delta:{
  net:money(a.net-b.net),profit:money(a.profit-b.profit),orders:a.orders-b.orders,
  cvr:a.cvr===null||b.cvr===null?null:a.cvr-b.cvr
 }};
}
function salesLedgerTotals(orders){
 if(!orders.length)return null;
 return {
  orders:orders.length,paidCount:orders.filter(row=>row.paid>0).length,
  collected:money(orders.reduce((sum,row)=>sum+row.paid,0)),
  refunded:money(orders.reduce((sum,row)=>sum+row.refunded,0))
 };
}
const isDeliveredWithPayment=order=>order.status==='Đã giao'&&order.paid>order.refunded&&order.shopifyCancelled!==true;
function reconcileSalesPeriod(metrics,orders,from,to){
 const inPeriod=row=>row.date>=from&&row.date<=to;
 const report=reconcileMetrics(metrics.filter(inPeriod)),ledger=orders.filter(inPeriod);
 const days=new Map();
 const entry=date=>{
  if(!days.has(date))days.set(date,{date,metrics:[],orders:[],conflict:false});
  return days.get(date);
 };
 for(const metric of report.primary)entry(metric.date).metrics.push(metric);
 for(const order of ledger)entry(order.date).orders.push(order);
 for(const group of report.rollups){
  if(group.exceeded.length)entry(group.total.date).conflict=true;
 }
 const dates=[...days.values()].sort((a,b)=>b.date.localeCompare(a.date)).map(({date,metrics,orders,conflict})=>{
  const marketing=metrics.length?aggregate(metrics):null,operations=salesLedgerTotals(orders);
  const reported=marketing?.orders??null,paid=operations?.paidCount??null;
  const difference=reported===null||paid===null?null:reported-paid;
  const issues=[];
  if(conflict)issues.push('rollup_conflict');
  if(reported===null)issues.push('missing_marketing');
  else if(paid===null)issues.push('missing_ledger');
  else if(difference!==0)issues.push('order_mismatch');
  return {date,reported,paid,conflict,difference,issues,marketing,operations};
 });
 const marketing=report.primary.length?aggregate(report.primary):null;
 return {dates,marketing,operations:salesLedgerTotals(ledger)};
}
function reconcileOrganicClips(product,from,to){
 const inPeriod=row=>row.date>=from&&row.date<=to;
 const organic=reconcileMetrics(product.metrics.filter(row=>row.medium==='organic'&&inPeriod(row)));
 const clips=new Map(),angles=new Map(),posts=new Map(product.posts.map(post=>[post.id,post]));
 const published=new Map(publishedClips(product,to).map(post=>[post.id,post]));
 const conflictedScopes=new Set(organic.rollups.filter(group=>group.exceeded.length).map(group=>metricScope(group.total)));
 const entry=(channel,creative)=>{
  const id=channel+'|'+creative;
  if(!clips.has(id))clips.set(id,{channel,creative,marketing:[],ledger:[]});
  return clips.get(id);
 };
 const angleEntry=(channel,creative)=>{
  const post=posts.get(creative);
  if(!post)return null;
  const original=post.repostOf??post.id,angleIndex=Number(original[1])-1;
  const key=channel+'|'+angleIndex;
  if(!angles.has(key))angles.set(key,{channel,angleIndex,marketing:[],ledger:[]});
  return angles.get(key);
 };
 let unknown=0,other=0,paid=0;
 for(const order of product.orders){
  if(!inPeriod(order)||order.paid<=0)continue;
  paid++;
  if(order.orderSource==='organic'){
   entry(order.organicChannel,order.organicClip).ledger.push(order);
   angleEntry(order.organicChannel,order.organicClip)?.ledger.push(order);
  }
  else if(order.orderSource==='other')other++;
  else unknown++;
 }
 let excludedAngleRows=0;
 for(const metric of organic.detail){
  entry(metric.channel,metric.creative).marketing.push(metric);
  if(metric.creative==='unknown')continue;
  if(conflictedScopes.has(metricScope(metric))||clipPublicationIssue(metric,published.get(metric.creative))){
   excludedAngleRows++;
   continue;
  }
  angleEntry(metric.channel,metric.creative)?.marketing.push(metric);
 }
 const orderConflict=organic.rollups.some(group=>group.exceeded.includes('orders'));
 const unallocated=orderConflict?null:organic.detail.filter(row=>row.creative==='unknown').reduce((sum,row)=>sum+row.orders,0)+
  organic.rollups.reduce((sum,group)=>sum+Math.max(0,group.total.orders-group.reported.orders),0);
 const summarize=(marketing,ledger)=>({
  marketing:marketing.length?aggregate(marketing):null,
  ledger:ledger.length?{...salesLedgerTotals(ledger),delivered:ledger.filter(isDeliveredWithPayment).length}:null
 });
 const rows=[...clips.values()].map(({channel,creative,marketing,ledger})=>({channel,creative,
  original:posts.get(creative)?.repostOf??creative,
  ...summarize(marketing,ledger)
 })).sort((a,b)=>a.channel.localeCompare(b.channel)||a.creative.localeCompare(b.creative));
 const angleRows=[...angles.values()].map(({channel,angleIndex,marketing,ledger})=>({channel,angleIndex,
  ...summarize(marketing,ledger)
 })).sort((a,b)=>a.channel.localeCompare(b.channel)||a.angleIndex-b.angleIndex);
 return {rows,angleRows,excludedAngleRows,paid,unknown,other,unallocated,conflicts:conflictedScopes.size,
  marketing:organic.primary.length?aggregate(organic.primary):null};
}
function salesPeriodCsv(sku,from,to,dates){
 const headers=['sku','period_start','period_end','order_date','marketing_orders','ledger_paid_orders','order_difference',
  'marketing_gross_usd','marketing_refunds_usd','marketing_net_usd','marketing_variable_cost_usd',
  'marketing_content_usd','marketing_ad_spend_usd','marketing_contribution_usd',
  'ledger_orders','ledger_collected_usd','ledger_refunded_usd','ledger_net_usd','issues'];
 const rows=dates.map(({date,reported,paid,difference,issues,marketing,operations})=>[
  sku,from,to,date,reported,paid,difference,marketing?.revenue,marketing?.refunds,marketing?.net,marketing?.cost,
  marketing?.content,marketing?.spend,marketing?.profit,operations?.orders,operations?.collected,operations?.refunded,
  operations?money(operations.collected-operations.refunded):null,issues.join('|')
 ]);
 return csv([headers,...rows]);
}
function organicPeriodCsv(product,from,to,report){
 const scope=[product.sku,from,to];
 const columns=['sku','period_start','period_end','row_type','channel','clip','original_clip','angle','angle_name',
  'marketing_sessions','marketing_orders','marketing_full_refunds','marketing_net_orders','marketing_contribution_usd',
  'marketing_contribution_per_100_sessions_usd','ledger_paid_orders','ledger_delivered_with_payment',
  'ledger_all_paid_orders','ledger_paid_unknown_source','ledger_paid_other_source','marketing_orders_without_clip',
  'marketing_conflicted_groups','marketing_rows_excluded_from_angles'];
 const metrics=({marketing,ledger})=>[marketing?.sessions,marketing?.orders,marketing?.refundOrders,
  marketing?marketing.orders-marketing.refundOrders:null,marketing?.profit,marketing?.p100,ledger?.paidCount,ledger?.delivered];
 const angle=index=>[index==null?'':'A'+(index+1),index==null?'':product.angles[index]];
 const summary=[...scope,'period','','','','','',...metrics({marketing:report.conflicts?null:report.marketing}),
  report.paid,report.unknown,report.other,report.marketing?report.unallocated:null,report.conflicts,report.excludedAngleRows];
 const clips=report.rows.map(row=>[...scope,'clip',row.channel,row.creative,row.original,
  ...angle(row.original==='unknown'?null:Number(row.original[1])-1),...metrics(row)]);
 const angles=report.angleRows.map(row=>[...scope,'angle',row.channel,'','',...angle(row.angleIndex),...metrics(row)]);
 return csv([columns,summary,...[...clips,...angles].map(row=>[...row,...Array(6).fill('')])]);
}
function organicPilotCsv({sku,from,to,today,demo,returnsClosed,pilot,organic}){
 const scope={sku,period_start:from,period_end:to,evaluated_on:today,workspace_type:demo?'demo':'live'};
 const summary={row_type:'period',decision:pilot.decision,returns_reviewed:Number(returnsClosed),
  sample_passed:Number(pilot.samplePassed),marketing_net_orders:pilot.retained,marketing_attributed_days:pilot.days,
  marketing_original_clips:pilot.clips,ledger_organic_delivered:pilot.hasLedger?pilot.delivered:null,
  ledger_organic_delivered_needs_clip_review:pilot.hasLedger?pilot.deliveryClipIssues:null,
  contribution_per_paid_order_usd:pilot.profitPerOrder===null?null:money(pilot.profitPerOrder),
  buffer_per_order_usd:pilot.buffer,ledger_open_issues:pilot.hasLedger?pilot.openIssues:null,
  ledger_pending_orders:pilot.hasLedger?pilot.pending:null,ledger_all_paid_orders:pilot.hasLedger?organic.paid:null,
  ledger_paid_unknown_source:pilot.hasLedger?organic.unknown:null,csv_rollup_conflict:Number(pilot.conflict),
  mixed_organic_offers:Number(pilot.mixedOffers),organic_clips_missing_offer:pilot.missingOfferClips,
  discrepancy_count:pilot.conflict?null:pilot.differences.length,
  refund_discrepancy_count:pilot.conflict?null:pilot.refundDifferences.length};
 const discrepancyFields=['order_date','channel','clip','csv_paid_orders','ledger_paid_orders',
  'csv_fully_refunded_orders','ledger_fully_refunded_orders','csv_refunds_usd','ledger_refunds_usd','refund_difference_usd',
  'organic_campaign','offer_price_usd','offer_url','delivery_clip_issue','affected_delivered_orders','csv_sessions'];
 const columns=[...Object.keys(scope),...Object.keys(summary),...discrepancyFields];
 const rows=[summary,...pilot.differences.map(row=>({row_type:'difference',order_date:row.date,channel:row.channel,
  clip:row.creative,csv_paid_orders:row.reported,ledger_paid_orders:row.paid,
  csv_fully_refunded_orders:row.reportedRefunded,ledger_fully_refunded_orders:row.fullyRefunded})),
  ...pilot.refundDifferences.map(row=>({row_type:'refund_difference',order_date:row.date,channel:row.channel,
   csv_refunds_usd:row.reported,ledger_refunds_usd:row.refunded,refund_difference_usd:row.difference})),
  ...pilot.offerRows.map(({date,channel,creative,offer,sessions,reported,paid})=>({row_type:'offer_clip',order_date:date,channel,
   clip:creative,csv_sessions:sessions,csv_paid_orders:reported,ledger_paid_orders:paid,organic_campaign:offer?.campaign,
   offer_price_usd:offer?.price,offer_url:offer?.url})),
  ...pilot.deliveryReviewRows.map(({date,channel,creative,reason,count})=>({row_type:'delivery_clip_review',
   order_date:date,channel,clip:creative,delivery_clip_issue:reason,affected_delivered_orders:count}))];
 return csv([columns,...rows.map(row=>columns.map(key=>row[key]??scope[key]??''))]);
}
const checkoutAmounts=['item','shipping','tax','total'];
const checkoutInput=['date','zip','result','note','observedSku','observedQuantity','observedCurrency',...checkoutAmounts];
const checkoutScopeKeys=['sku','productUrl','offerCode','quote','supplier','variant','supplierSku','deliveryDays','policy','expectedItem','expectedShipping','expectedZip'];
const checkoutFields=[...checkoutScopeKeys,...checkoutInput];
const checkoutHistoryLimit=12;
const checkoutRouteLimit=8;
const checkoutQuantity=1,checkoutCurrency='USD';
const adDecisionScope=p=>({sku:p.sku,productUrl:p.offer.url,offerCode:p.offer.code,quote:p.selected,price:money(p.costs.price-p.costs.discount)});
const adLimitFields=['budget','maxCac','lossLimit'];
const adScopeFields=['sku','productUrl','offerCode','quote','price'];
const sameAdScope=(a,b)=>adScopeFields.every(key=>a[key]===b[key]);
const continuesAdTrial=(record,scope,today)=>record?.status==='test'&&today<=record.until&&sameAdScope(record,scope);
const adDecisionFields=['status','date','note','starts','until',...adLimitFields,...adScopeFields];
const adTrialResultFields=['spend','customers','profit','lastReport'];
const adTrialHistoryFields=[...adDecisionFields,'closedOn','archivedOn','reason','closeNote','reportDays','conflict',...adTrialResultFields];
const adTrialHistoryLimit=12;
const adDecisionNote=value=>checkText(value,400)&&value.trim()&&
 !/[\w.+-]+@[a-z\d.-]+\.[a-z]{2,}|(?:^|[^\d])(?:\d[ .()\-]*){9,16}(?:$|[^\d])/i.test(value);
function validAdDecision(record,today){
 if(!record||!['organic','test','stop'].includes(record.status)||!validDate(record.date)||record.date>today||
    !adDecisionNote(record.note))return false;
 const base=['status','date','note'];
 if(record.status!=='test')return Object.keys(record).every(key=>base.includes(key));
 return Object.keys(record).every(key=>adDecisionFields.includes(key))&&validDate(record.until)&&record.until>=record.date&&
  (record.starts===undefined||(validDate(record.starts)&&record.starts<=record.date))&&
  adLimitFields.every(key=>checkoutMoney(record[key])&&record[key]>0)&&
  texts(record,['sku','productUrl','offerCode','quote'])&&/^[A-Za-z0-9_-]{1,48}$/.test(record.sku)&&
  urlOK(record.productUrl)&&record.offerCode.trim()&&record.quote.trim()&&checkoutMoney(record.price)&&record.price>0;
}
function adDecisionRecord(p,values,workflow,today=day()){
 const record={status:values.status,date:today,note:values.note};
 if(record.status==='test'){
  check(workflow.pass,'SKU chưa đủ điều kiện ghi quyết định thử quảng cáo.');
  const previous=p.adDecision,scope=adDecisionScope(p);
  const continuing=continuesAdTrial(previous,scope,today);
  Object.assign(record,scope,{starts:continuing?(previous.starts??previous.date):today,until:values.until},
   Object.fromEntries(adLimitFields.map(key=>[key,values[key]])));
 }
 check(validAdDecision(record,today),'Kiểm tra ghi chú, ngày kết thúc và các giới hạn USD.');
 check(record.status!=='test'||record.maxCac<=workflow.g.cap,'CAC tối đa vượt trần thận trọng của SKU.');
 return record;
}
function adTrialProgress(p,today=day()){
 const record=p.adDecision;
 if(record?.status!=='test')return null;
 const from=record.starts??record.date,to=today<record.until?today:record.until;
 const report=reconcileMetrics(p.metrics.filter(r=>r.medium==='paid'&&r.date>=from&&r.date<=to));
 const dates=[...new Set(report.primary.map(r=>r.date))].sort();
 const totals=dates.length?aggregate(report.primary):null;
 const conflict=report.rollups.some(group=>group.exceeded.length);
 const limits=[];
 if(totals){
  if(totals.spend>=record.budget)limits.push('budget');
  if(totals.cac!==null&&totals.cac>record.maxCac)limits.push('maxCac');
  if(totals.profit<=-record.lossLimit)limits.push('lossLimit');
 }
 return {from,to,dates,totals,conflict,limits};
}
function adDecisionUpdate(p,values,workflow,today=day()){
 const adDecision=adDecisionRecord(p,values,workflow,today),previous=p.adDecision;
 const continuing=adDecision.status==='test'&&continuesAdTrial(previous,adDecision,today);
 if(previous?.status!=='test'||continuing)return {adDecision};
 const progress=adTrialProgress(p,today),{dates,totals}=progress;
 const reason=adDecision.status==='test'?(previous.until<today?'expired':'scope'):adDecision.status;
 const trial={...previous,closedOn:progress.to,archivedOn:today,reason,closeNote:adDecision.note,reportDays:dates.length,conflict:progress.conflict,
  ...(totals?{spend:totals.spend,customers:totals.customers,profit:totals.profit,lastReport:dates.at(-1)}:{})};
 return {adDecision,adTrialHistory:[trial,...(p.adTrialHistory??[])].slice(0,adTrialHistoryLimit)};
}
function validAdTrialHistory(trial,today){
 if(!trial||!Object.keys(trial).every(key=>adTrialHistoryFields.includes(key))||trial.status!=='test')return false;
 const decision=Object.fromEntries(adDecisionFields.filter(key=>Object.hasOwn(trial,key)).map(key=>[key,trial[key]]));
 if(!validAdDecision(decision,today)||!validDate(trial.closedOn)||trial.closedOn<trial.date||trial.closedOn>trial.until||
    !validDate(trial.archivedOn)||trial.archivedOn<trial.closedOn||trial.archivedOn>today||
    !['organic','stop','expired','scope'].includes(trial.reason)||!adDecisionNote(trial.closeNote)||
    !Number.isSafeInteger(trial.reportDays)||trial.reportDays<0||typeof trial.conflict!=='boolean')return false;
 if(!trial.reportDays)return !trial.conflict&&adTrialResultFields.every(key=>!Object.hasOwn(trial,key));
 return Number.isFinite(trial.spend)&&trial.spend>=0&&Number.isSafeInteger(trial.customers)&&trial.customers>=0&&
  Number.isFinite(trial.profit)&&validDate(trial.lastReport)&&trial.lastReport>=(trial.starts??trial.date)&&trial.lastReport<=trial.closedOn;
}
function adDecisionStatus(p,workflow,today=day(),progress=adTrialProgress(p,today)){
 const record=p.adDecision;
 if(!record)return 'missing';
 if(record.status!=='test')return record.status;
 if(record.until<today)return 'expired';
 const scope=adDecisionScope(p);
 if(!sameAdScope(scope,record))return 'scope';
 if(progress.conflict)return 'dataConflict';
 if(progress.limits.length)return 'limit';
 if(!workflow.pass)return 'ineligible';
 if(record.maxCac>workflow.g.cap)return 'cap';
 return 'ready';
}
function checkoutScope(p){
 const quote=p.quotes.find(q=>q.id===p.selected);
 return {sku:p.sku,productUrl:p.offer.url,offerCode:p.offer.code,quote:p.selected,
  supplier:quote?.name??'',variant:quote?.variant??'',supplierSku:quote?.supplierSku??'',deliveryDays:quote?.days??0,policy:p.offer.policy,
  expectedItem:money(p.costs.price-p.costs.discount),expectedShipping:money(p.costs.shippingIn),expectedZip:quote?.zip??''};
}
const checkoutMoney=v=>num(v)&&Math.abs(v*100-Math.round(v*100))<1e-5;
function validCheckout(r,today){
 return !!r&&Object.keys(r).every(k=>checkoutFields.includes(k))&&texts(r,['sku','productUrl','offerCode','quote','supplier','variant','supplierSku','policy','date','zip','result','note'])&&
  /^[A-Za-z0-9_-]{1,48}$/.test(r.sku)&&urlOK(r.productUrl)&&r.productUrl.startsWith('https://')&&r.quote&&validDate(r.date)&&r.date<=today&&
  r.variant.trim()&&num(r.deliveryDays)&&r.deliveryDays>0&&(r.result==='fail'&&r.observedSku===undefined||typeof r.observedSku==='string'&&/^[A-Za-z0-9_-]{1,48}$/.test(r.observedSku))&&
  (r.observedQuantity===undefined||Number.isSafeInteger(r.observedQuantity)&&r.observedQuantity>0&&r.observedQuantity<=1e6)&&
  (r.observedCurrency===undefined||typeof r.observedCurrency==='string'&&/^[A-Z]{3}$/.test(r.observedCurrency))&&
  (r.result==='fail'||(r.observedQuantity===undefined)===(r.observedCurrency===undefined))&&
  /^\d{5}$/.test(r.zip)&&(r.expectedZip===undefined||typeof r.expectedZip==='string'&&/^\d{5}$/.test(r.expectedZip))&&r.note.trim()&&checkText(r.note,500)&&
  !/[\w.+-]+@[a-z\d.-]+\.[a-z]{2,}|(?:^|[^\d])(?:\d[ .()\-]*){9,16}(?:$|[^\d])/i.test(r.note)&&
  ['pass','fail'].includes(r.result)&&checkoutMoney(r.expectedItem)&&checkoutMoney(r.expectedShipping)&&
  checkoutAmounts.every(k=>r.result==='fail'&&r[k]===undefined||checkoutMoney(r[k]));
}
function checkoutRecord(p,values){
 return {...Object.fromEntries(checkoutInput.filter(k=>Object.hasOwn(values,k)).map(k=>[k,values[k]])),...checkoutScope(p)};
}
function recordCheckout(p,values,today=day()){
 const record=checkoutRecord(p,values);
 check(validCheckout(record,today),'Cần URL HTTPS, báo giá đang dùng, ZIP, ngày và ghi chú hợp lệ. Khi thanh toán thử thành công, điền đủ tiền hàng, phí giao, thuế và tổng.');
 const previous=p.checkoutReview,history=p.checkoutHistory??[];
 if(sameValue(previous,record))return 'duplicate';
 if(previous&&record.date<previous.date){
  if(history.some(entry=>sameValue(entry,record)))return 'duplicate';
  p.checkoutHistory=[record,...history].slice(0,checkoutHistoryLimit);
  return 'history';
 }
 if(previous)p.checkoutHistory=[previous,...history].slice(0,checkoutHistoryLimit);
 p.checkoutReview=record;
 return 'latest';
}
function checkoutReconciliation(review,expectedZip,comparableMoney,separateRoute=false){
 const computedTotal=checkoutAmounts.slice(0,3).every(k=>checkoutMoney(review[k]))?money(review.item+review.shipping+review.tax):null;
 const compared=[
  ['sku',review.sku,review.observedSku],['quantity',checkoutQuantity,review.observedQuantity],
  ['currency',checkoutCurrency,review.observedCurrency],['zip',expectedZip,review.zip],
  ['item',comparableMoney?review.expectedItem:null,review.item],['shipping',comparableMoney&&!separateRoute?review.expectedShipping:null,review.shipping],['total',computedTotal,review.total]
 ];
 const mismatches=compared.filter(([,expected,observed])=>expected!==null&&observed!==undefined&&observed!==''&&expected!==observed)
  .map(([key,expected,observed])=>({key,expected,observed}));
 return {computedTotal,mismatches};
}
function checkoutPreview(review,today,separateRoute){
 const sameOrder=review.observedQuantity===checkoutQuantity&&review.observedCurrency===checkoutCurrency;
 const {computedTotal,mismatches}=checkoutReconciliation(review,separateRoute?review.zip:review.expectedZip,sameOrder,separateRoute);
 const complete=(separateRoute?validCheckoutRoute(review,today):validCheckout(review,today))&&
  (review.result==='fail'||review.observedQuantity!==undefined&&review.observedCurrency!==undefined);
 const status=!complete?'incomplete':review.result==='fail'?'failed':mismatches.length||review.expectedItem<=0?'mismatch':'passed';
 return {status,computedTotal,mismatches};
}
const previewCheckout=(p,values,today=day())=>checkoutPreview(checkoutRecord(p,values),today,false);
const previewCheckoutRoute=(p,values,today=day())=>checkoutPreview(checkoutRecord(p,values),today,true);
const validCheckoutRoute=(review,today)=>validCheckout(review,today)&&/^\d{5}$/.test(review.expectedZip??'')&&review.zip!==review.expectedZip&&
 (review.result==='fail'||!!(review.observedCurrency&&review.observedQuantity));
function recordCheckoutRoute(p,values,today=day()){
 const record=checkoutRecord(p,values);
 check(validCheckoutRoute(record,today),'Nhập một ZIP khác ZIP của báo giá và điền đủ dữ kiện của lượt checkout thử.');
 const routes=p.checkoutRoutes??[],previous=routes.find(row=>row.zip===record.zip);
 check(!previous||record.date>=previous.date,'ZIP này đã có lượt thử mới hơn.');
 if(sameValue(previous,record))return;
 const next=[record,...routes.filter(row=>row.zip!==record.zip)].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,checkoutRouteLimit);
 check(next.includes(record),'Đã lưu đủ ZIP mới hơn. Dùng lượt thử gần đây hơn để cập nhật.');
 p.checkoutRoutes=next;
}
function checkoutScopeChanges(p,review){
 const tested={...review,expectedZip:review.expectedZip??review.zip},scope=checkoutScope(p);
 return checkoutScopeKeys.filter(k=>scope[k]!==tested[k]).map(k=>({key:k,previous:tested[k],current:scope[k]}));
}
function checkoutComparison(p,review=p.checkoutReview,today=day()){
 if(!validCheckout(review,today))return {status:'missing',trialStatus:'missing',scopeChanges:[],mismatches:[]};
 const scopeChanges=checkoutScopeChanges(p,review);
 const legacy=review.observedCurrency===undefined&&review.observedQuantity===undefined;
 const sameOrder=legacy||review.observedQuantity===checkoutQuantity&&review.observedCurrency===checkoutCurrency;
 const {mismatches}=checkoutReconciliation(review,review.expectedZip??review.zip,sameOrder);
 const trialStatus=review.result==='fail'?'failed':mismatches.length||review.expectedItem<=0?'mismatch':'passed';
 return {status:scopeChanges.length?'scope':trialStatus,trialStatus,scopeChanges,mismatches};
}
const checkoutStatus=(p,today=day())=>checkoutComparison(p,p.checkoutReview,today).status;
function checkoutRouteReadings(p,today=day()){
 const primary=checkoutStatus(p,today)==='passed'?p.checkoutReview:null;
 return (p.checkoutRoutes??[]).map(record=>{
  const preview=checkoutPreview(record,today,true),scopeChanges=checkoutScopeChanges(p,record);
  const status=scopeChanges.length?'scope':preview.status;
  return {record,status,mismatches:preview.mismatches,scopeChanges,shippingDelta:status==='passed'&&primary?money(record.shipping-primary.shipping):null};
 });
}
const checkoutGuidance={
 page:'Thêm URL HTTPS của trang sản phẩm dùng để thử.',
 supply:'Đối chiếu báo giá đang áp dụng, cấu hình, ZIP và cam kết giao hàng.',
 pricing:'Đối chiếu giá sau giảm và phí giao khách trả.',
 payment:'Xem lại cấu hình thanh toán thử và lỗi đã ghi.',
 listing:'Kiểm tra mã biến thể và để đúng một món trong giỏ.',
 currency:'Kiểm tra tiền tệ của checkout thị trường Mỹ. OneLab đối chiếu theo USD.',
 totals:'Kiểm tra tổng checkout với tiền hàng, phí giao và thuế đã ghi.',
 repeat:'Chạy một lượt checkout thử theo cấu hình hiện tại rồi ghi biên bản.'
};
function checkoutPlan(p,comparison=checkoutComparison(p)){
 const scope=checkoutScope(p);
 const prerequisites=[];
 if(!urlOK(scope.productUrl)||!scope.productUrl.startsWith('https://'))prerequisites.push('page');
 if(!scope.variant.trim()||!/^\d{5}$/.test(scope.expectedZip))prerequisites.push('supply');
 if(scope.expectedItem<=0)prerequisites.push('pricing');
 const canRecord=!prerequisites.some(key=>key==='page'||key==='supply');
 const apply=(checks,keys)=>checks.some(change=>keys.includes(change.key));
 const {scopeChanges,mismatches,status}=comparison;
 const next=[...prerequisites];
 if(status==='scope'){
  if(apply(scopeChanges,['sku','productUrl','offerCode','policy']))next.push('page');
  if(apply(scopeChanges,['quote','supplier','variant','supplierSku','deliveryDays','expectedZip']))next.push('supply');
  if(apply(scopeChanges,['expectedItem','expectedShipping']))next.push('pricing');
 }
 if(status==='failed')next.push('payment');
 if(status==='mismatch'){
  if(apply(mismatches,['sku','quantity']))next.push('listing');
  if(apply(mismatches,['currency']))next.push('currency');
  if(apply(mismatches,['zip']))next.push('supply');
  if(apply(mismatches,['item','shipping']))next.push('pricing');
  if(apply(mismatches,['total']))next.push('totals');
 }
 if(status!=='passed'&&!prerequisites.length)next.push('repeat');
 return {scope,canRecord,canCopy:!prerequisites.length,quantity:checkoutQuantity,currency:checkoutCurrency,
  tasks:[...new Set(next)].map(key=>({key,text:checkoutGuidance[key]}))};
}
function clipPublicationGaps(clip,today){
 return [!clip.hook.trim()?'hook':'',!clip.demo.trim()?'demo':'',
  !clip.date?'date':clip.date>today?'future':'',!urlOK(clip.link)?'link':''].filter(Boolean);
}
const publishedClips=(p,today)=>p.posts.filter(clip=>clip.status==='Đã đăng'&&!clipPublicationGaps(clip,today).length);
function contentSchedule(posts,today=day()){
 const links=new Map();
 for(const clip of posts){
  if(clip.status==='Đã đăng'&&urlOK(clip.link))links.set(clip.link,(links.get(clip.link)??0)+1);
 }
 return posts.map(clip=>{
  const posted=clip.status==='Đã đăng';
  const gaps=posted?clipPublicationGaps(clip,today):[];
  if(posted&&links.get(clip.link)>1)gaps.push('duplicate');
  const scheduled=!posted&&validDate(clip.date);
  return {clip,gaps,scheduled,due:scheduled&&clip.date<=today,ready:posted&&!gaps.length};
 });
}
function contentCalendar(product,now=new Date()){
 const scheduled=contentSchedule(product.posts).filter(row=>row.scheduled)
  .sort((a,b)=>a.clip.date.localeCompare(b.clip.date)||a.clip.id.localeCompare(b.clip.id));
 if(!scheduled.length)return '';
 const stamp=now.toISOString().replace(/[-:]|\.\d{3}/g,'');
 const encode=value=>String(value).replace(/[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f]/g,'')
  .replace(/[\\,;]/g,'\\$&').replace(/\r\n|\n|\r/g,'\\n');
 const events=scheduled.flatMap(({clip})=>[
  'BEGIN:VEVENT',
  'UID:'+encodeURIComponent(product.id)+'-'+encodeURIComponent(clip.id)+'@onelab.local',
  'DTSTAMP:'+stamp,
  'DTSTART;VALUE=DATE:'+clip.date.replaceAll('-',''),
  'SUMMARY:'+encode('Đăng clip '+clip.id+' · '+product.sku),
  'DESCRIPTION:'+encode(clip.channel+' · '+product.angles[Number(clip.id[1])-1]),
  'TRANSP:TRANSPARENT',
  'END:VEVENT'
 ]);
 const encoder=new TextEncoder();
 const fold=line=>{
  let current='',size=0;
  const parts=[];
  for(const char of line){
   const bytes=encoder.encode(char).length;
   if(size+bytes>75){parts.push(current);current=' ';size=1;}
   current+=char;size+=bytes;
  }
  return [...parts,current].join('\r\n');
 };
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//OneLab//Content Schedule//VI',...events,'END:VCALENDAR','']
  .map(fold).join('\r\n');
}
function clipPublicationIssue(row,post){
 if(!post)return 'publication';
 if(slug(post.channel)!==row.channel)return 'channel';
 return post.date>row.date?'date':null;
}
function organicAttribution(report,published,includeIssues=false){
 const posts=new Map(published.map(post=>[post.id,post]));
 const refunds=new Map(report.rollups.map(({total,reported})=>[metricScope(total),Math.max(0,total.refundOrders-reported.refundOrders)]));
 const eligibleByScope=new Map(),links=new Set(),days=new Set();
 const issues=[];
 let unresolved=0;
 for(const row of report.detail){
  const post=posts.get(row.creative),retained=row.orders-row.refundOrders;
  const reason=row.creative==='unknown'?'unknown':clipPublicationIssue(row,post)??
   (row.sessions<=0?'sessions':retained<=0?'refunded':null);
  if(reason){
   if(includeIssues&&row.orders>0)issues.push({row,reason});
   continue;
  }
  const key=metricScope(row),missing=refunds.get(key)??0;
  if(!eligibleByScope.has(key))eligibleByScope.set(key,{date:row.date,orders:0});
  eligibleByScope.get(key).orders+=retained;
  // A clip still counts if it could absorb every unattributed refund in its scope.
  if(retained>missing)links.add(post.repostOf?(posts.get(post.repostOf)?.link||post.repostOf):post.link);
  else if(includeIssues)issues.push({row,reason:'unallocated',missing});
 }
 for(const [key,{date,orders}] of eligibleByScope){
  const missing=refunds.get(key)??0;
  unresolved+=missing;
  if(orders>missing)days.add(date);
 }
 return {days:days.size,clips:links.size,unresolved,issues};
}
function organicClipIssues(product,metrics,today=day()){
 const report=reconcileMetrics(metrics.filter(row=>row.medium==='organic'));
 return organicAttribution(report,publishedClips(product,today),true).issues;
}
function organicDeliveries(orders,published,today,includeDetails=false){
 const posts=new Map(published.map(post=>[post.id,post]));
 const review=new Map();
 let delivered=0,unattributedDelivered=0,deliveryClipIssues=0;
 for(const order of orders){
  if(order.date>today||!isDeliveredWithPayment(order))continue;
  if(!order.orderSource)unattributedDelivered++;
  if(order.orderSource!=='organic')continue;
  const issue=clipPublicationIssue({date:order.date,channel:order.organicChannel},posts.get(order.organicClip));
  if(!issue){delivered++;continue;}
  deliveryClipIssues++;
  if(includeDetails){
   const {date,organicChannel:channel,organicClip:creative}=order;
   const key=[date,channel,creative,issue].join('|');
   if(!review.has(key))review.set(key,{date,channel,creative,reason:issue,count:0});
   review.get(key).count++;
  }
 }
 const deliveryReviewRows=[...review.values()].sort((a,b)=>b.date.localeCompare(a.date)||
  (a.channel??'').localeCompare(b.channel??'')||(a.creative??'').localeCompare(b.creative??''));
 return {delivered,unattributedDelivered,deliveryClipIssues,deliveryReviewRows};
}
function organicSalesDifferences(report,orders){
 const scopes=new Map(),clips=new Map();
 const scopeKey=(date,channel)=>date+'|'+channel;
 const scopeFor=(rows,date,channel,creative)=>{
  const key=scopeKey(date,channel)+(creative?'|'+creative:'');
  if(!rows.has(key))rows.set(key,{date,channel,...(creative?{creative}:{}),
   reported:null,reportedRefunded:null,paid:null,fullyRefunded:null});
  return rows.get(key);
 };
 const record=(scope,row)=>{
  scope.reported=(scope.reported??0)+row.orders;
  scope.reportedRefunded=(scope.reportedRefunded??0)+row.refundOrders;
 };
 const payment=(scope,order)=>{
  scope.paid=(scope.paid??0)+1;
  scope.fullyRefunded=(scope.fullyRefunded??0)+Number(order.refunded>=order.paid);
 };
 for(const row of report.primary){
  const scope=scopeFor(scopes,row.date,row.channel);
  record(scope,row);
  scope.reportedRefundUsd=(scope.reportedRefundUsd??0)+row.refunds;
 }
 for(const row of report.detail){
  if(row.creative!=='unknown')record(scopeFor(clips,row.date,row.channel,row.creative),row);
 }
 for(const order of orders){
  if(order.orderSource!=='organic'||!order.organicChannel||order.paid<=0)continue;
  const scope=scopeFor(scopes,order.date,order.organicChannel);
  payment(scope,order);
  scope.refundedUsd=(scope.refundedUsd??0)+order.refunded;
  if(order.organicClip)payment(scopeFor(clips,order.date,order.organicChannel,order.organicClip),order);
 }
 const general=[...scopes.values()].filter(scope=>(scope.reported??0)!==(scope.paid??0)||
  (scope.reportedRefunded??0)!==(scope.fullyRefunded??0));
 const unresolved=new Set(general.map(row=>scopeKey(row.date,row.channel)));
 // CSV may include orders without a clip, so known clip rows only set minimums.
 const specific=[...clips.values()].filter(row=>!unresolved.has(scopeKey(row.date,row.channel))&&
  row.reported!==null&&((row.reportedRefunded??0)>(row.fullyRefunded??0)||
  row.reported-(row.reportedRefunded??0)>(row.paid??0)-(row.fullyRefunded??0)));
 const byScope=(a,b)=>b.date.localeCompare(a.date)||a.channel.localeCompare(b.channel)||
  (a.creative??'').localeCompare(b.creative??'');
 const differences=[...general,...specific].map(({reportedRefundUsd,refundedUsd,...row})=>row).sort(byScope);
 const refundDifferences=[...scopes.values()].flatMap(({date,channel,reportedRefundUsd,refundedUsd})=>{
  const reported=reportedRefundUsd===undefined?null:money(reportedRefundUsd);
  const refunded=refundedUsd===undefined?null:money(refundedUsd);
  if((reported??0)===(refunded??0))return [];
  return [{date,channel,reported,refunded,difference:reported===null||refunded===null?null:money(reported-refunded)}];
 }).sort(byScope);
 return {differences,refundDifferences};
}
function organicOfferRows(report,orders,published){
 const clips=new Map(published.map(clip=>[clip.id,clip]));
 const rows=new Map();
 function scope(date,channel,creative){
  const clip=clips.get(creative);
  if(clipPublicationIssue({date,channel},clip))return null;
  const key=date+'|'+channel+'|'+creative;
  if(!rows.has(key))rows.set(key,{date,channel,creative,offer:clip.organicOffer??null,sessions:null,reported:null,paid:null});
  return rows.get(key);
 }
 for(const row of report.detail){
  if(!row.sessions&&!row.orders)continue;
  const entry=scope(row.date,row.channel,row.creative);
  if(!entry)continue;
  entry.sessions=(entry.sessions??0)+row.sessions;
  entry.reported=(entry.reported??0)+row.orders;
 }
 for(const order of orders){
  if(order.orderSource!=='organic'||order.paid<=0)continue;
  const entry=scope(order.date,order.organicChannel,order.organicClip);
  if(entry)entry.paid=(entry.paid??0)+1;
 }
 return [...rows.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.channel.localeCompare(b.channel)||a.creative.localeCompare(b.creative));
}
function organicPilotPeriod(product,from,to,today=day(),returnsClosed=false){
 const inPeriod=row=>row.date>=from&&row.date<=to;
 const orders=product.orders.filter(inPeriod);
 const report=reconcileMetrics(product.metrics.filter(row=>row.medium==='organic'&&inPeriod(row)));
 const published=publishedClips(product,to);
 const conflict=report.rollups.some(group=>group.exceeded.length);
 const {differences,refundDifferences}=conflict?{differences:[],refundDifferences:[]}:organicSalesDifferences(report,orders);
 const totals=report.primary.length&&!conflict?aggregate(report.primary):null;
 const signals=totals?organicAttribution(report,published):null;
 const {delivered,unattributedDelivered,deliveryClipIssues,deliveryReviewRows}=organicDeliveries(orders,published,today,true);
 const openIssues=orders.filter(row=>row.status==='Yêu cầu trả'||(row.due&&row.due<today&&deliveryOpen(row))||
  ((row.status==='Đã hủy'||row.shopifyCancelled===true)&&row.paid>row.refunded)).length;
 const retained=totals?totals.orders-totals.refundOrders:null;
 const profitPerOrder=totals?.orders?totals.profit/totals.orders:null;
 const buffer=product.costs.buffer>0?product.costs.buffer:null;
 const pending=orders.filter(row=>deliveryOpen(row)&&row.shopifyCancelled!==true).length;
 const sample=product.sample;
 const samplePassed=!!product.selected&&sample?.quote===product.selected&&sample.result==='pass'&&
  validDate(sample.date)&&sample.date<=today&&!!sample.note.trim()&&product.checks[0];
 const scopedOffers=organicOfferRows(report,orders,published);
 const offerKey=({url,campaign,price})=>JSON.stringify([url,campaign,price]);
 const offersByDay=new Map(),offerScopes=new Set();
 for(const {date,offer} of scopedOffers){
  if(!offer)continue;
  const key=offerKey(offer);
  if(!offersByDay.has(date))offersByDay.set(date,new Set());
  offersByDay.get(date).add(key);
  offerScopes.add(key);
 }
 const mixedOffers=offerScopes.size>1;
 const missingOfferClips=new Set(scopedOffers.filter(row=>!row.offer).map(row=>row.creative)).size;
 const mixedOfferDays=[...offersByDay].filter(([,scopes])=>scopes.size>1).map(([date])=>date);
 const offerRows=mixedOffers?scopedOffers:scopedOffers.filter(row=>!row.offer);
 let decision='needs_data';
 if(openIssues||(!differences.length&&profitPerOrder!==null&&profitPerOrder<=0))decision='stop';
 else if(returnsClosed&&samplePassed&&totals&&orders.length&&!pending&&!differences.length&&!mixedOffers&&!missingOfferClips&&buffer!==null&&
  (delivered>=3||!(unattributedDelivered||deliveryClipIssues))){
  decision=retained>=10&&signals.days>=3&&signals.clips>=2&&delivered>=3&&profitPerOrder>buffer?
   'thresholds_met':'below_thresholds';
 }
 return {retained,profitPerOrder,days:signals?.days??null,clips:signals?.clips??null,
  delivered,hasLedger:orders.length>0,openIssues,pending,conflict,differences,refundDifferences,buffer,samplePassed,mixedOffers,
  mixedOfferDays,missingOfferClips,offerRows,deliveryClipIssues,deliveryReviewRows,decision};
}
function gate(p,supply=compareQuotes(p),checkout=checkoutStatus(p),today=day()){
 const rows=p.metrics.filter(r=>r.medium==='organic'),report=reconcileMetrics(rows);
 const conflict=report.rollups.some(group=>group.exceeded.length);
 const a=aggregate(report.primary),c=calc(p.costs);
 const published=publishedClips(p,today);
 const {days,clips,unresolved}=organicAttribution(report,published);
 const {delivered,unattributedDelivered,deliveryClipIssues}=organicDeliveries(p.orders,published,today);
 const issues=p.orders.some(r=>r.status==='Yêu cầu trả'||overdue(r));
 const perOrder=a.orders?money((a.profit/a.orders)-p.costs.keep-p.costs.buffer):null;
 const cap=conflict||perOrder===null?null:Math.min(c.stress,perOrder);
 const rules=[
 ['Chi tiết organic không vượt số liệu tổng',!conflict],
 ['Ít nhất 10 đơn organic sau hoàn toàn bộ',a.orders-a.refundOrders>=10],
 ['Còn đơn gắn với clip đã đăng trên ít nhất 3 ngày và 2 clip',days>=3&&clips>=2],
 ['Có ít nhất 3 đơn organic đã giao còn tiền thu và đã đối chiếu clip, không tồn yêu cầu trả hoặc đơn trễ',delivered>=3&&!issues],
 ['Có hai nhà cung cấp cùng cấu hình và ZIP của báo giá đang áp dụng',supply.count>=2],
 ['Checkout thử đã đối chiếu đúng SKU, ZIP và số tiền',checkout==='passed'],
 ['Mẫu, cửa hàng và đối soát đã kiểm tra',p.checks.every(Boolean)&&!!p.quotes.find(q=>q.id===p.selected)&&urlOK(p.offer.url)],
 ['Có giá vốn, mức giữ lại, dự phòng và kịch bản xấu',p.costs.unit>0&&p.costs.keep>0&&p.costs.reserve>0&&p.costs.buffer>0&&a.cost>0],
 ['Trần CAC sau kịch bản xấu vẫn dương',cap!==null&&cap>0]
 ];
 return {rules,pass:rules.every(r=>r[1]),cap,days,clips,unresolved,delivered,unattributedDelivered,deliveryClipIssues,a,conflict};
}
const deliveryOpen=o=>[0,1,2,7].includes(statusList.indexOf(o.status));
function overdue(o){return !!o.due&&o.due<day()&&deliveryOpen(o)}
function deliveryQueue(orders,today=day(),through=day(2)){
 const counts={all:orders.length,attention:0,late:0,returns:0,upcoming:0,unscheduled:0};
 const orderPriority=['late','returns','upcoming','unscheduled','other'];
 const items=orders.map(order=>{
  let group='other';
  if(order.status==='Yêu cầu trả')group='returns';
  else if(deliveryOpen(order)){
   if(!order.due)group='unscheduled';
   else if(order.due<today)group='late';
   else if(order.due<=through)group='upcoming';
  }
  if(group!=='other')counts[group]++;
  return {order,group};
 });
 counts.attention=counts.late+counts.returns;
 items.sort((a,b)=>orderPriority.indexOf(a.group)-orderPriority.indexOf(b.group)||
  (['late','upcoming'].includes(a.group)?a.order.due.localeCompare(b.order.due):0)||
  b.order.date.localeCompare(a.order.date)||a.order.ref.localeCompare(b.order.ref));
 return {items,counts};
}
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[Đđ]/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
const validShopifyHandle=value=>typeof value==='string'&&value.length<=75&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const productDraftHandle=p=>p.offer.handle||slug(p.sku).replace(/_/g,'-');
const shopifyDraftOption={name:'Title',value:'Default Title'};
function shopifyDraftCsv({title,sku,handle,price,sections}){
 check(typeof title==='string'&&title.trim()&&title.length<=150&&!/^[\s]*[=+@-]|[\r\n]/.test(title),'Tên sản phẩm không hợp lệ để xuất CSV Shopify.');
 check(typeof sku==='string'&&/^[A-Za-z0-9_-]{1,48}$/.test(sku),'SKU chỉ dùng chữ Anh, số, gạch ngang hoặc gạch dưới.');
 check(validShopifyHandle(handle),'URL handle dùng chữ thường, số và dấu gạch ngang, tối đa 75 ký tự.');
 check(num(price)&&money(price)>0,'Giá sản phẩm cần lớn hơn 0 USD.');
 const html=value=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
 const description=sections.map(({heading,text,strong})=>{
  const content=html(text).replace(/\r\n?|\n/g,'<br>');
  return (heading?'<h2>'+html(heading)+'</h2>':'')+'<p>'+(strong?'<strong>'+content+'</strong>':content)+'</p>';
 }).join('');
 const rows=[['Title','URL handle','Description','Option1 name','Option1 value','SKU','Price','Published on online store','Status'],
  [title,handle,description,shopifyDraftOption.name,shopifyDraftOption.value,sku,money(price).toFixed(2),'false','draft']];
 const cell=value=>'"'+value.replace(/"/g,'""')+'"';
 return rows.map(row=>row.map(cell).join(',')).join('\n')+'\n';
}
const currentCampaign=p=>'us_'+slug(p.sku)+'_'+slug(p.offer.code);
const organicUtmFields=['utm_source','utm_medium','utm_campaign','utm_content'];
function organicOfferUrl(url){
 for(const key of organicUtmFields)url.searchParams.delete(key);
 return url.href;
}
function recordOrganicOffer(p,previous,clip){
 if(previous.organicOffer)return previous.organicOffer;
 if(clip.status!=='Đã đăng'||!urlOK(clip.link)||!validDate(clip.date)||!urlOK(p.offer.url)||
    previous.status==='Đã đăng'&&previous.link)return undefined;
 const price=money(p.costs.price-p.costs.discount);
 if(!num(price))return undefined;
 return {url:organicOfferUrl(new URL(p.offer.url)),campaign:currentCampaign(p),price};
}
function recoverOrganicOffer(p,clip,{trackedUrl,price,confirmed},today=day()){
 check(p.posts.includes(clip)&&clip.status==='Đã đăng'&&!clipPublicationGaps(clip,today).length&&!clip.organicOffer,
  'Chọn clip đã đăng còn thiếu điều kiện bán.');
 check(confirmed&&num(price)&&money(price)===price&&checkText(trackedUrl,2500)&&urlOK(trackedUrl),
  'Nhập link UTM gốc, giá USD và xác nhận đã đối chiếu tại thời điểm đăng.');
 const url=new URL(trackedUrl);
 const campaign=url.searchParams.get('utm_campaign');
 const expected={utm_source:slug(clip.channel),utm_medium:'organic_social',utm_campaign:campaign,utm_content:clip.id};
 check(campaign&&campaign.length<=200&&/^us_[a-z0-9_]+$/.test(campaign)&&campaign.startsWith('us_'+slug(p.sku)+'_')&&
  Object.entries(expected).every(([key,value])=>url.searchParams.getAll(key).length===1&&url.searchParams.get(key)===value),
  'Link UTM cần khớp đúng SKU, mã clip, kênh và nguồn organic.');
 const destination=organicOfferUrl(url);
 check(destination.length<=2048,'URL trang bán tối đa 2.048 ký tự.');
 return {url:destination,campaign,price,recoveredOn:today};
}
function utm(p,v,paid=false){
 const offer=paid?null:v.organicOffer,url=offer?.url??p.offer.url;
 if(!urlOK(url))return '';
 const u=new URL(url);const tags={utm_source:slug(v.channel),utm_medium:paid?'paid_social':'organic_social',
  utm_campaign:offer?.campaign??currentCampaign(p),utm_content:v.id};
 for(const [k,x] of Object.entries(tags))u.searchParams.set(k,x);return u.href;
}
const csv=rows=>'\uFEFF'+rows.map(row=>row.map(value=>{
 let text=String(value??'');
 if(!Number.isFinite(value)&&/^[\s]*[=+@\-]/.test(text))text="'"+text;
 return '"'+text.replace(/"/g,'""')+'"';
}).join(',')).join('\r\n');
function parseCSV(text,lineNumbers){
 const rows=[];let row=[],cell='',quoted=false,ended=false,line=1,rowStart=1;
 text=text.replace(/^\uFEFF/,'');
 const append=()=>{if(row.some(value=>value.trim())){rows.push(row);lineNumbers?.push(rowStart);}};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(c==='\r'||c==='\n'&&text[i-1]!=='\r')line++;
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else{quoted=false;ended=true}}else cell+=c;continue}
  if(c===','||c==='\n'||c==='\r'){
    row.push(cell);cell='';ended=false;
    if(c!==','){append();row=[];rowStart=line;if(c==='\r'&&text[i+1]==='\n')i++}
  }else if(!cell&&!ended&&c==='"')quoted=true;
  else{check(!ended&&c!=='"','CSV có dấu nháy sai');cell+=c}
 }
 check(!quoted,'CSV chưa đóng dấu nháy');row.push(cell);append();
 return rows;
}
function shopifyMarketSettings(header,selected,variant){
 const markets=new Map();
 header.forEach((column,index)=>{
  const match=column.trim().match(/^(included|price|compare[ -]at price)\s*\/\s*(.+)$/i);
  if(!match)return;
  const name=match[2].trim(),key=name.toLowerCase(),columnType=match[1].toLowerCase();
  if(!name)return;
  const market=markets.get(key)??{name,fields:{}};
  const field=columnType.startsWith('compare')?'compareAt':columnType;
  check(!Object.hasOwn(market.fields,field),'CSV có cột thị trường lặp lại.');
  market.fields[field]=index;
  markets.set(key,market);
 });
 const value=(row,index)=>row?.[index]?.trim()??'';
 return [...markets.values()].map(({name,fields})=>{
  const inclusions=[...new Set(selected.map(row=>value(row,fields.included)).filter(Boolean).map(text=>text.toLowerCase()))];
  return {name,included:inclusions.length>1?'Có nhiều giá trị':inclusions[0]??'',
   price:value(variant,fields.price),compareAt:value(variant,fields.compareAt)};
 }).filter(market=>market.included||market.price||market.compareAt);
}
function compareShopifyProductCsv(text,{title,sku,handle,price},baseUsd){
 const [header,...rows]=parseCSV(text);
 check(header,'Tệp CSV sản phẩm trống.');
 const columns=header.map(value=>value.trim().toLowerCase());
 const aliases={
  handle:['url handle','handle'],title:['title'],sku:['sku','variant sku'],
  price:['price','variant price'],status:['status'],published:['published on online store','published']
 };
 const columnIndex=(names,required)=>{
  const matches=columns.flatMap((name,index)=>names.includes(name)?[index]:[]);
  check(matches.length<=1&&(!required||matches.length===1),'CSV sản phẩm cần đúng một cột '+names[0]+'.');
  return matches[0];
 };
 const positions=Object.fromEntries(Object.entries(aliases).map(([key,names])=>[key,columnIndex(names,true)]));
 const options=[1,2,3].map(i=>({
  name:columnIndex(['option'+i+' name'],false),value:columnIndex(['option'+i+' value'],false),
  linkedTo:columnIndex(['option'+i+' linked to','option'+i+' linkedto'],false)
 }));
 const selected=[],otherHandles=new Set();
 for(const row of rows){
  const rowHandle=row[positions.handle]??'',rowSku=row[positions.sku]??'';
  if(rowHandle===handle)selected.push(row);
  else if(rowHandle&&rowSku===sku)otherHandles.add(rowHandle);
 }
 const variantColumns=[positions.sku,positions.price,...options.flatMap(option=>Object.values(option))];
 const variants=selected.filter(row=>variantColumns.some(index=>row[index]?.trim()));
 const [variant]=variants.length===1?variants:[];
 const values=options.map(({name,value,linkedTo})=>({
  name:variant?.[name]?.trim()??'',value:variant?.[value]?.trim()??'',linkedTo:variant?.[linkedTo]?.trim()??''
 }));
 const [firstOption,...extraOptions]=values;
 const hasOption=({name,value,linkedTo})=>!!(name||value||linkedTo);
 const defaultOption=firstOption.value===shopifyDraftOption.value&&
  (!firstOption.name||[shopifyDraftOption.name,shopifyDraftOption.value].includes(firstOption.name))&&
  !firstOption.linkedTo&&!extraOptions.some(hasOption);
 const observedOptions=values.filter(hasOption).map(({name,value,linkedTo})=>
  [name,value,linkedTo&&'Có liên kết metafield'].filter(Boolean).join(' · ')).join(' / ');
 const productValue=key=>{
  const values=[...new Set(selected.map(row=>row[positions[key]]).filter(Boolean))];
  return values.length>1?'Có nhiều giá trị':values[0]??'';
 };
 const observedPrice=variant?.[positions.price]??'';
 const expectedPrice=price>0?price.toFixed(2):'';
 const priceMatches=baseUsd&&!!expectedPrice&&/^\d+(?:\.\d{1,2})?$/.test(observedPrice)&&
  Number(observedPrice).toFixed(2)===expectedPrice;
 const observedTitle=productValue('title'),observedSku=variant?.[positions.sku]??'',
  status=productValue('status').trim().toLowerCase(),published=productValue('published').trim().toLowerCase();
 const fields=[
  {key:'title',expected:title,actual:observedTitle,match:observedTitle===title},
  {key:'variants',expected:1,actual:variants.length,match:variants.length===1},
  {key:'option',expected:shopifyDraftOption.value,actual:observedOptions,match:defaultOption},
  {key:'sku',expected:sku,actual:observedSku,match:observedSku===sku},
  {key:'price',expected:expectedPrice,actual:observedPrice,match:priceMatches},
  {key:'status',expected:'draft',actual:status,match:status==='draft'},
  {key:'published',expected:'false',actual:published,match:published==='false'}
 ];
 return {found:!!selected.length,fields,markets:shopifyMarketSettings(header,selected,variant),otherHandles:[...otherHandles],
  match:!!selected.length&&fields.every(field=>field.match)&&otherHandles.size===0};
}
const catalogFindings=['missing','title','variants','option','sku','price','status','published','duplicate','currency'];
const catalogBasisFields=['handle','sku','title','price'];
const catalogReviewFields=['date',...catalogBasisFields,'findings','marketPrices'];
const catalogBasis=p=>({handle:productDraftHandle(p),sku:p.sku,title:p.offer.title||p.name,price:money(p.costs.price-p.costs.discount)});
function catalogReviewFromComparison(basis,comparison,baseUsd,today=day()){
 const findings=comparison.found?comparison.fields.filter(field=>!field.match&&(field.key!=='price'||baseUsd)).map(field=>field.key):['missing'];
 if(comparison.otherHandles.length)findings.push('duplicate');
 if(!baseUsd&&comparison.found)findings.push('currency');
 return {date:today,...basis,findings,marketPrices:comparison.markets.some(market=>!!(market.price||market.compareAt))};
}
function validCatalogReview(review,today){
 return !!review&&Object.keys(review).length===catalogReviewFields.length&&catalogReviewFields.every(key=>Object.hasOwn(review,key))&&
  validDate(review.date)&&review.date<=today&&validShopifyHandle(review.handle)&&checkText(review.sku,48)&&/^[a-z0-9_-]{1,48}$/i.test(review.sku)&&
  checkText(review.title)&&!!review.title.trim()&&num(review.price)&&typeof review.marketPrices==='boolean'&&
  Array.isArray(review.findings)&&review.findings.length<=catalogFindings.length&&new Set(review.findings).size===review.findings.length&&
  review.findings.every(key=>catalogFindings.includes(key));
}
function catalogReviewMatches(p,review=p.catalogReview){
 const basis=catalogBasis(p);
 return !!review&&catalogBasisFields.every(key=>review[key]===basis[key]);
}
const creativePlanCols=['creative','angle','keyword','provider','hook_draft','shot_notes','proof_required','cta_draft','kpi','status'];
const creativeDraftStatus='INTERNAL • VERIFY BEFORE USE';
const creativeHandoffKey='onelab.creative-plan.v1';
const creativePlanLimit=512*1024;
const creativeBundleSchema='onelab-creative-plan/v1';
const creativeBundleLimit=6*creativePlanLimit+256;
function readCreativeBundle(text){
 check(typeof text==='string'&&text.length<=creativeBundleLimit,'Tệp kế hoạch vượt giới hạn.');
 const input=text.replace(/^\uFEFF/,'').trimStart();
 let csv=text,source;
 if(input.startsWith('{')){
  const envelope=JSON.parse(input);
  check(envelope&&typeof envelope==='object'&&!Array.isArray(envelope)&&
   Object.keys(envelope).every(key=>['schema','csv','source'].includes(key))&&
   (envelope.schema===undefined||envelope.schema===creativeBundleSchema),'Tệp JSON kế hoạch clip không đúng định dạng.');
  ({csv,source}=envelope);
  check(envelope.schema===creativeBundleSchema&&source===undefined||opportunitySource(source),'Nguồn hồ sơ của kế hoạch không hợp lệ.');
 }
 const provenance=source?{source}:{};
 return {plan:{...parseCreativePlan(csv),...provenance},bundle:{schema:creativeBundleSchema,csv,...provenance}};
}
function readCreativeHandoff(text){return readCreativeBundle(text).plan;}
const creativeSensitive=/(?:[\w.+-]@[a-z\d.-]{1,200}\.[a-z]{2,}|shp(?:at|ca|pa|ss|ua|ka)_|github_pat_|gh[pousr]_|sk-(?:proj-)?[a-z0-9_-]{16}|bearer\s+\S{8}|-----BEGIN [A-Z ]*PRIVATE KEY|(?:access[_-]?token|api[_-]?key|client[_-]?secret|password|signature|token|x-amz-credential)\s*[=:])/i;
function parseCreativePlan(text){
 check(typeof text==='string'&&text.length<=creativePlanLimit,'Tệp kế hoạch vượt 512 KB.');
 const [header,...rows]=parseCSV(text);
 check(header?.length===creativePlanCols.length&&creativePlanCols.every((name,i)=>header[i]===name)&&rows.length===creativeIds.length,
  'Dùng CSV kế hoạch 12 clip do Marketing Lab xuất.');
 const posts=new Map(),angles=new Map();
 let origin;
 for(const row of rows){
  const [id,angle,keyword,provider,hook,shot,proof,cta,kpi,status]=row.map(value=>value.replace(/^'(?=\s*[=+@-])/,'').trim());
  check(row.length===creativePlanCols.length&&creativeIds.includes(id)&&!posts.has(id)&&status===creativeDraftStatus,
   'Mỗi mã clip phải xuất hiện đúng một lần và ở trạng thái nháp.');
  check(row.every(value=>value.trim()&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)&&!creativeSensitive.test(value))&&
   angle.length<=150&&keyword.length<=300&&provider.length<=150&&hook.length<=4000,'Kiểm tra độ dài, nội dung và thông tin nhạy cảm trong kế hoạch.');
  const group=Number(id[1])-1;
  check(!angles.has(group)||angles.get(group)===angle,'Các clip cùng góc phải có cùng tên góc.');
  angles.set(group,angle);
  check(!origin||(origin.keyword===keyword&&origin.provider===provider),'Mỗi tệp kế hoạch cần cùng từ khóa và nguồn.');
  origin={keyword,provider};
  const demo=[shot,'Bằng chứng cần có · '+proof,'CTA nháp · '+cta,'Chỉ số theo dõi · '+kpi,
   'Truy vấn trong kế hoạch · '+keyword+' · '+provider].join('\n');
  check(demo.length<=4000,'Cảnh quay và ghi chú vượt 4.000 ký tự. Rút ngắn đầu vào ở Marketing Lab rồi thử lại.');
  posts.set(id,{id,hook,demo});
 }
 check(new Set([...angles.values()].map(angle=>angle.toLowerCase())).size===3,'Ba góc cần có tên riêng.');
 return {origin,angles:[0,1,2].map(i=>angles.get(i)),posts:creativeIds.map(id=>posts.get(id))};
}
function mergeCreativePlan(product,plan,selected){
 const measured=new Set(product.metrics.map(metric=>metric.creative));
 const started=clip=>clip.status!=='Ý tưởng'||clip.hook.trim()||clip.demo.trim()||clip.link||measured.has(clip.id);
 const sameName=(a,b)=>a.trim().toLowerCase()===b.trim().toLowerCase();
 const proposedAngles=product.angles.map((label,i)=>{
  if(label===plan.angles[i])return label;
  const inUse=label!==defaultAngles[i]||product.posts.slice(i*4,i*4+4).some(started)||
   product.angles.some((other,j)=>i!==j&&sameName(other,plan.angles[i]));
  return inUse?label:plan.angles[i];
 });
 const review=product.posts.map((clip,i)=>{
  const group=Math.floor(i/4),incoming=plan.posts[i];
  const sameAngle=proposedAngles[group]===plan.angles[group];
  const sameCopy=sameAngle&&clip.hook===incoming.hook&&clip.demo===incoming.demo;
  const canUpdate=plan.source&&clip.planSource?.id===plan.source.id&&clip.planSource.revision<plan.source.revision&&
   clip.status==='Ý tưởng'&&!clip.date&&!clip.link&&!measured.has(clip.id);
  const state=sameCopy?'present':!sameAngle?'angle':canUpdate?'update':started(clip)?'protected':'add';
  return {id:clip.id,angle:plan.angles[group],hook:incoming.hook,state,
   ...(state==='update'?{previous:{hook:clip.hook,demo:clip.demo,revision:clip.planSource.revision}}:{})};
 });
 const apply=review.map(row=>selected?['add','update'].includes(row.state)&&selected.has(row.id):row.state==='add');
 const angles=product.angles.map((label,index)=>apply.slice(index*4,index*4+4).some(Boolean)?proposedAngles[index]:label);
 const posts=product.posts.map((clip,i)=>{
  if(!apply[i])return clip;
  const {planSource,...empty}=clip;
  return {...empty,hook:plan.posts[i].hook,demo:plan.posts[i].demo,...(plan.source?{planSource:{...plan.source}}:{})};
 });
 return {angles,posts,review,added:review.filter((row,index)=>apply[index]&&row.state==='add').length,
  updated:review.filter((row,index)=>apply[index]&&row.state==='update').length};
}
const metricKey=r=>metricScope(r)+'|'+r.creative;
function validateMetric(r,p,today=day()){
 check(validDate(r.date)&&r.date<=today,'Ngày báo cáo phải hợp lệ, không ở tương lai');
 check(/^[a-z0-9_]{1,48}$/.test(r.channel)&&mediumList.includes(r.medium),'Kênh hoặc loại traffic không hợp lệ');
 check(['total','unknown'].includes(r.creative)||p.posts.some(v=>v.id===r.creative),'Mã clip không có trong kế hoạch');
 check(numeric.every(k=>num(r[k]))&&numeric.slice(0,6).every(k=>Number.isInteger(r[k])),'Cần số không âm; số lượt/đơn phải nguyên');
 check(r.cart<=r.sessions&&r.checkout<=r.sessions&&r.customers<=r.orders&&r.refundOrders<=r.orders,'Kiểm tra số phiên, khách mới hoặc số đơn hoàn');
 check(r.medium!=='organic'||r.spend===0,'Traffic organic không có chi quảng cáo');
 check(r.refunds<=r.revenue&&(!r.orders||r.revenue>0),'Đối chiếu hoàn theo ngày gốc của đơn và doanh thu');
}
function inspectMetricCSV(text,p){
 const lineNumbers=[],[header,...records]=parseCSV(text,lineNumbers);
 check(header?.join(',')===metricCols.join(',')&&records.length&&records.length<=5000,'Dùng đúng mẫu CSV của OneLab (1–5000 dòng)');
 const seen=new Set(),duplicates=new Set(),candidates=[],issues=[];
 records.forEach((row,index)=>{
  const line=lineNumbers[index+1];
  try{
   check(row.length===header.length,'Sai số cột');const data={};
   header.forEach((key,column)=>{data[key]=row[column].trim();});
   const key=metricKey(data);
   if(seen.has(key))duplicates.add(key);
   seen.add(key);
   for(const field of numeric){check(/^\d+(?:\.\d{1,2})?$/.test(data[field]),'Kiểm tra '+field);data[field]=Number(data[field]);}
   validateMetric(data,p);candidates.push({row:data,key,line});
  }catch(error){issues.push({line,message:error.message});}
 });
 const rows=[];
 for(const candidate of candidates){
  if(duplicates.has(candidate.key))issues.push({line:candidate.line,message:'Trùng ngày/kênh/loại/clip'});
  else rows.push(candidate.row);
 }
 return {rows,issues:issues.sort((a,b)=>a.line-b.line)};
}
function importMetrics(text,p){
 const {rows,issues}=inspectMetricCSV(text,p);
 if(issues.length)throw Error('Dòng '+issues[0].line+': '+issues[0].message);
 return rows;
}
function upsert(oldRows,rows,key){
 const map=new Map(oldRows.map(r=>[key(r),r]));rows.forEach(r=>map.set(key(r),r));return [...map.values()];
}
function previewMetricImport(existing,rows){
 const known=new Map(existing.map(row=>[metricKey(row),row]));
 const changes=[],inserted=[];let unchanged=0;
 for(const row of rows){
  const previous=known.get(metricKey(row));
  if(!previous){inserted.push(row);continue;}
  if(numeric.every(k=>previous[k]===row[k]))unchanged++;
  else changes.push({previous,row});
 }
 const next=upsert(existing,[...inserted,...changes.map(change=>change.row)],metricKey);
 const affected=new Set(rows.map(metricScope));
 return {changes,inserted,unchanged,next,rollups:reconcileMetrics(next).rollups.filter(group=>affected.has(metricScope(group.total)))};
}
function previewMetricAttribution(product,report,today=day()){
 const changedRows=[...report.inserted,...report.changes.map(({row})=>row)].filter(row=>row.medium==='organic');
 if(!changedRows.length)return [];
 const changed=new Set(changedRows.map(metricKey)),affected=new Set(changedRows.map(metricScope));
 const issues=rows=>new Map(organicClipIssues(product,rows.filter(row=>affected.has(metricScope(row))),today)
  .map(issue=>[metricKey(issue.row),issue]));
 const before=issues(product.metrics),after=issues(report.next);
 const results=[];
 for(const key of new Set([...after.keys(),...before.keys()])){
  const previous=before.get(key),current=after.get(key);
  if(previous&&current&&previous.reason===current.reason&&previous.missing===current.missing&&!changed.has(key))continue;
  results.push({status:current?(previous?'remaining':'new'):'resolved',issue:current??previous});
 }
 return results;
}
function checkText(s,max=5000){return typeof s==='string'&&s.length<=max}
const texts=(obj,fields)=>fields.every(k=>checkText(obj[k]));
const shopifySourceId=value=>typeof value==='string'&&/^SH-[a-f0-9]{24}$/.test(value);
function validateState(s,today=day()){
 check(s?.schema==='onelab/v1'&&typeof s.demo==='boolean'&&Array.isArray(s.products)&&s.products.length>0&&s.products.length<=250,'Định dạng sao lưu không hỗ trợ');
 check(s.products.some(p=>p.id===s.active)&&new Set(s.products.map(p=>p.id)).size===s.products.length&&new Set(s.products.map(p=>p.sku.toLowerCase())).size===s.products.length,'Trùng SKU hoặc thiếu sản phẩm đang chọn');
 check(s.nominee===undefined||s.nominee===''||s.products.some(p=>p.id===s.nominee),'SKU ưu tiên không tồn tại');
 for(const p of s.products){
  check(p.shopifySource===undefined||shopifySourceId(p.shopifySource),'Mã nguồn Shopify không hợp lệ.');
  if(p.opportunity!==undefined)check(opportunitySource(p.opportunity)&&p.id==='op-'+p.opportunity.id,'Liên kết hồ sơ cơ hội không hợp lệ');
  if(p.opportunityPlanner!==undefined){
   const saved=p.opportunityPlanner;
   check(p.opportunity&&saved&&Object.keys(saved).length===2&&Object.hasOwn(saved,'evidence')&&
    Number.isSafeInteger(saved.revision)&&saved.revision>=p.opportunity.revision,'Nguồn Keyword Planner không hợp lệ');
   opportunityModel().plannerEvidence(saved.evidence,today);
  }
  if(p.opportunityDiscovery!==undefined){
   const saved=p.opportunityDiscovery;
   check(p.opportunity&&saved&&Object.keys(saved).every(key=>['revision','evidence','history'].includes(key))&&Object.hasOwn(saved,'evidence')&&
    Number.isSafeInteger(saved.revision)&&saved.revision>=p.opportunity.revision,'Nguồn báo cáo Discovery không hợp lệ');
   const model=opportunityModel();
   model.discoveryEvidence(saved.evidence,today);
   if(saved.history!==undefined){
    check(Array.isArray(saved.history)&&saved.history.length<=discoverySkuHistoryLimit,'Lịch sử báo cáo Discovery không hợp lệ');
    let ceiling=saved.revision,latest=today;
    for(const item of saved.history){
     check(item&&Object.keys(item).length===3&&Number.isSafeInteger(item.revision)&&item.revision<ceiling&&item.revision>=p.opportunity.revision&&
      validDate(item.replacedOn)&&item.replacedOn<=latest&&item.evidence,'Lịch sử báo cáo Discovery không hợp lệ');
     model.discoveryEvidence(item.evidence,item.replacedOn);
     ceiling=item.revision;latest=item.replacedOn;
    }
   }
  }
  if(p.opportunityRetail!==undefined){
   const saved=p.opportunityRetail;
   check(p.opportunity&&saved&&Object.keys(saved).length===2&&Object.hasOwn(saved,'rows')&&
    Number.isSafeInteger(saved.revision)&&saved.revision>=p.opportunity.revision,'Nguồn giá chào bán không hợp lệ');
   opportunityModel().retailComparisons(saved.rows,today);
  }
  check(['scores','checks','angles','evidence','quotes','posts','orders','metrics'].every(k=>Array.isArray(p[k])),'Thiếu danh sách dữ liệu');
  for(const rows of [p.evidence,p.quotes])check(rows.every(r=>checkText(r.id,80)&&r.id.trim())&&new Set(rows.map(r=>r.id)).size===rows.length,'Mã dòng rỗng hoặc trùng');
  if(p.sample!==undefined){
   const v=p.sample;
   check(v&&texts(v,['date','result','note','quote'])&&['pass','fail','pending'].includes(v.result)&&(!v.date||validDate(v.date))&&
    (v.result==='pending'||(v.date&&v.note.trim()&&v.quote===p.selected&&v.quote&&p.quotes.some(q=>q.id===v.quote))),'Mẫu phải có ngày, ghi chú và đúng báo giá đã chọn');
   check(validSampleSource(p,v),'Nguồn kiểm mẫu từ hồ sơ cơ hội không hợp lệ.');
   check(validSampleInspection(v),'Kết quả không khớp với các mục kiểm mẫu.');
  }
  if(p.sampleHistory!==undefined)check(Array.isArray(p.sampleHistory)&&p.sampleHistory.length<=sampleHistoryLimit&&
   p.sampleHistory.every(v=>v&&texts(v,sampleHistoryText)&&Object.keys(v).every(key=>sampleHistoryFields.includes(key))&&validSampleSource(p,v)&&validSampleInspection(v)&&
    ['pass','fail'].includes(v.result)&&validDate(v.date)&&v.note.trim()&&checkText(v.quote,80)&&v.quote.trim()&&
    checkText(v.variant,220)&&checkText(v.supplierSku,90)),'Lịch sử mẫu không hợp lệ');
  if(p.checkoutReview!==undefined)check(validCheckout(p.checkoutReview,today),'Biên bản checkout không hợp lệ');
  if(p.catalogReview!==undefined)check(validCatalogReview(p.catalogReview,today),'Biên bản đối chiếu CSV Shopify không hợp lệ.');
  if(p.checkoutHistory!==undefined)check(Array.isArray(p.checkoutHistory)&&p.checkoutHistory.length<=checkoutHistoryLimit&&
   p.checkoutHistory.every(r=>validCheckout(r,today)&&(!p.checkoutReview||r.date<=p.checkoutReview.date)),'Lịch sử checkout không hợp lệ');
  if(p.checkoutRoutes!==undefined)check(Array.isArray(p.checkoutRoutes)&&p.checkoutRoutes.length<=checkoutRouteLimit&&
   p.checkoutRoutes.every(r=>validCheckoutRoute(r,today))&&new Set(p.checkoutRoutes.map(r=>r.zip)).size===p.checkoutRoutes.length,'Lượt checkout theo ZIP không hợp lệ');
  if(p.adDecision!==undefined)check(validAdDecision(p.adDecision,today),'Quyết định quảng cáo không hợp lệ');
  if(p.adTrialHistory!==undefined)check(Array.isArray(p.adTrialHistory)&&p.adTrialHistory.length<=adTrialHistoryLimit&&
   p.adTrialHistory.every(trial=>validAdTrialHistory(trial,today)),'Lịch sử thử quảng cáo không hợp lệ');
  check(texts(p,['id','name','sku','query','buyer','difference','selected'])&&p.name.trim()&&/^[A-Za-z0-9_-]{1,48}$/.test(p.sku)&&/^[A-Za-z0-9_-]{1,80}$/.test(p.id));
  check(p.scores.length===weights.length&&p.scores.every(x=>Number.isInteger(x)&&x>=0&&x<=5)&&p.checks.length===criteria.length&&p.checks.every(x=>typeof x==='boolean'));
  check(p.angles.length===3&&p.angles.every(x=>checkText(x,150)));
  check(Object.keys(costNames).every(k=>num(p.costs[k]))&&p.costs.rate<=100&&p.costs.discount<=p.costs.price);
  check(texts(p.offer,['title','copy','policy','url','code'])&&(!p.offer.url||urlOK(p.offer.url)));
  check(p.offer.handle===undefined||validShopifyHandle(p.offer.handle),'URL handle Shopify không hợp lệ');
  check(p.evidence.every(e=>texts(e,['id','source','date','url','note'])&&sources.includes(e.source)&&validDate(e.date)&&urlOK(e.url)));
  check(p.quotes.every(q=>texts(q,['id','name','note'])&&['unit','ship','duty','days'].every(k=>num(q[k])))&&(!p.selected||p.quotes.some(q=>q.id===p.selected)));
  check(p.quotes.every(q=>(q.kind===undefined||quoteKinds.includes(q.kind))&&
   (q.zip===undefined||q.zip===''||typeof q.zip==='string'&&/^\d{5}$/.test(q.zip))&&
   (q.variant===undefined||checkText(q.variant,220))&&
   (q.quotedOn===undefined||q.quotedOn===''||validDate(q.quotedOn)&&q.quotedOn<=today)&&
   (q.moq===undefined||Number.isSafeInteger(q.moq)&&q.moq>=1)),'Kiểm tra loại báo giá, ZIP, cấu hình, ngày và số lượng tối thiểu');
  check(p.quotes.every(q=>(!isLinkedQuoteId(q.id)&&q.sourceRevision===undefined||p.opportunity&&
    Number.isSafeInteger(q.sourceRevision)&&q.sourceRevision>=p.opportunity.revision&&
    (q.id===opportunityQuoteId||q.id===linkedQuoteId(q.sourceRevision)||isComparisonQuoteId(q.id)&&
     q.id===comparisonQuoteId(q.sourceRevision,q.id.at(-1))))&&
    (q.supplierSku===undefined||checkText(q.supplierSku,90))&&(q.sourceUrl===undefined||checkText(q.sourceUrl,350)&&urlOK(q.sourceUrl))),
   'Nguồn báo giá từ hồ sơ cơ hội không hợp lệ');
  const sourceRevisions=p.quotes.filter(q=>q.sourceRevision!==undefined&&!isComparisonQuoteId(q.id)).map(q=>q.sourceRevision);
  check(new Set(sourceRevisions).size===sourceRevisions.length,'Đã có báo giá từ bản hồ sơ này');
  check(p.posts.length===creativeIds.length&&p.posts.every((v,i)=>v.id===creativeIds[i]&&texts(v,['date','channel','hook','demo','status','link'])&&
   (!v.link||urlOK(v.link))&&(!v.date||validDate(v.date))&&(v.planSource===undefined||opportunitySource(v.planSource))&&
   (v.organicOffer===undefined||v.organicOffer&&Object.keys(v.organicOffer).every(key=>['url','campaign','price','recoveredOn'].includes(key))&&
    checkText(v.organicOffer.url,2048)&&urlOK(v.organicOffer.url)&&
    checkText(v.organicOffer.campaign,200)&&/^us_[a-z0-9_]+$/.test(v.organicOffer.campaign)&&num(v.organicOffer.price)&&
    (v.organicOffer.recoveredOn===undefined||validDate(v.organicOffer.recoveredOn)&&v.organicOffer.recoveredOn<=today))),
   'Kiểm tra clip và nguồn kế hoạch nội dung.');
  check(p.posts.every(clip=>clip.repostOf===undefined||p.posts.some(original=>original.id!==clip.id&&
   original.id===clip.repostOf&&original.repostOf===undefined)), 'Chọn clip gốc cho bản đăng lại.');
  check(p.orders.every(o=>texts(o,['ref','date','due','status','note'])&&statusList.includes(o.status)&&validDate(o.date)&&(!o.due||validDate(o.due))&&num(o.paid)&&num(o.refunded)&&Number.isInteger(o.qty)&&o.qty>0&&
   (o.shopifyAt===undefined||snapshotTime(o.shopifyAt))&&
   (o.shopifyCancelled===undefined||typeof o.shopifyCancelled==='boolean')&&
   (o.orderSource==='organic'?p.posts.some(clip=>clip.id===o.organicClip)&&typeof o.organicChannel==='string'&&/^[a-z0-9_]+$/.test(o.organicChannel):
    (o.orderSource===undefined||o.orderSource==='other')&&o.organicClip===undefined&&o.organicChannel===undefined)));
  check(new Set(p.orders.map(r=>r.ref)).size===p.orders.length);
  p.metrics.forEach(r=>validateMetric(r,p,today));check(new Set(p.metrics.map(metricKey)).size===p.metrics.length);
 }
 return s;
}
const snapshotTime=value=>typeof value==='string'&&value.length===24&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;
const shopifyClockTolerance=5*60*1000;
const shopOrderFields=['ref','date','qty','due','status','paid','refunded','note','sync','shopifyAt','shopifyCancelled','orderSource','organicChannel','organicClip'];
function orderReviewValue({shopifyAt,shopifyCancelled,...order}){return order;}
function previewShopOrders(s,p,now=Date.now()){
 check(s?.schema==='shopify-ops/v1'&&s.currency==='USD'&&Array.isArray(s.orders)&&s.orders.length<=5000,'Cần ảnh chụp shopify-ops/v1 bằng USD');
 check(s.sourceId===undefined||shopifySourceId(s.sourceId),'Mã nguồn Shopify trong tệp không hợp lệ.');
 check(!p.shopifySource||s.sourceId===undefined||s.sourceId===p.shopifySource,'Bản chụp thuộc cửa hàng hoặc khóa tạo mã đơn khác với sổ này.');
 const stamp=s.generatedAt;
 check(stamp===undefined||snapshotTime(stamp),'Ngày đọc bản chụp Shopify không hợp lệ');
 const lastAllowed=now+shopifyClockTolerance;
 check(s.demo===true||!stamp||Date.parse(stamp)<=lastAllowed,'Bản chụp Shopify có thời điểm đọc ở tương lai. Kiểm tra đồng hồ rồi xuất lại tệp.');
 const known=new Map(p.orders.map(o=>[o.ref,o])),seen=new Set();
 const rows=[],added=[],changed=[],refreshed=[],skipped=[],skippedDetails=[],clockCorrections=[];
 let unchanged=0;
 for(const r of s.orders){
  check(r&&typeof r==='object'&&typeof r.sku==='string','Đơn không đúng định dạng');
  if(r.sku!==p.sku)continue;
  check(/^S-[0-9a-f]{16}$/.test(r.ref)&&validDate(r.date)&&(!stamp||r.date<=stamp.slice(0,10))&&Number.isSafeInteger(r.qty)&&r.qty>0&&num(r.paid)&&num(r.refunded)&&typeof r.cancelled==='boolean'&&['financialStatus','fulfillmentStatus','returnStatus'].every(k=>typeof r[k]==='string'&&/^[A-Z_]{1,50}$/.test(r[k])),'Đơn không đúng định dạng');
  check(!seen.has(r.ref),'Có mã đơn trùng lặp');seen.add(r.ref);
  const old=known.get(r.ref);
  check(!p.shopifySource||s.sourceId||old?.sync,'Tệp cũ thiếu mã nguồn và có đơn chưa được nhận diện. Hãy xuất lại tệp Shopify.');
  const sync=[r.financialStatus,r.fulfillmentStatus,r.returnStatus].join(' · ');
  const correctClock=s.demo!==true&&stamp&&old?.shopifyAt&&Date.parse(old.shopifyAt)>lastAllowed;
  if(old?.shopifyAt&&(!stamp||stamp<=old.shopifyAt)&&!correctClock){
   rows.push(old);
   const matchesSource=old.sync===sync&&(old.shopifyCancelled??false)===r.cancelled&&
    ['date','qty','paid','refunded'].every(key=>old[key]===r[key]);
   if(stamp===old.shopifyAt&&matchesSource)unchanged++;
   else{
    skipped.push(r.ref);
    skippedDetails.push({ref:r.ref,storedAt:old.shopifyAt,incomingAt:stamp??null,
     reason:!stamp?'missing_timestamp':stamp<old.shopifyAt?'older_snapshot':'same_timestamp_conflict'});
   }
   continue;
  }
  if(correctClock)clockCorrections.push({ref:r.ref,storedAt:old.shopifyAt,incomingAt:stamp});
  const hard=r.financialStatus==='REFUNDED'?5:r.cancelled?6:['IN_PROGRESS','INSPECTION_COMPLETE','RETURNED','RETURN_REQUESTED'].includes(r.returnStatus)?4:null;
  const auto=r.fulfillmentStatus==='FULFILLED'?2:['IN_PROGRESS','PARTIALLY_FULFILLED'].includes(r.fulfillmentStatus)?1:r.financialStatus==='PAID'?0:7;
  const keep=old&&(['Đã giao','Đã hoàn','Đã hủy','Yêu cầu trả'].includes(old.status)||[0,1,2].includes(auto)&&statusList.indexOf(old.status)<=2&&statusList.indexOf(old.status)>auto);
  const sameSource=old?.sync===sync&&old.shopifyCancelled===r.cancelled;
  const status=sameSource?old.status:hard!==null?statusList[hard]:keep?old.status:statusList[auto];
  const row={ref:r.ref,date:r.date,qty:r.qty,paid:r.paid,refunded:r.refunded,due:old?.due||'',note:old?.note||'',status,sync,
   shopifyCancelled:r.cancelled,...(stamp?{shopifyAt:stamp}:{}),
   ...(old?.orderSource?{orderSource:old.orderSource}:{}),
   ...(old?.orderSource==='organic'?{organicChannel:old.organicChannel,organicClip:old.organicClip}:{})};
  rows.push(row);
  if(!old)added.push(row);
  else if(!sameValue(orderReviewValue(old),orderReviewValue(row)))changed.push({previous:old,row});
  else if(!sameValue(old,row))refreshed.push(row);
  else unchanged++;
 }
 check(rows.length>0,'Không tìm thấy SKU khớp chính xác: '+p.sku);
 const next=upsert(p.orders,[...added,...changed.map(({row})=>row),...refreshed],row=>row.ref);
 const linkingSource=!p.shopifySource?s.sourceId:undefined;
 const matchedSource=!!linkingSource&&rows.some(row=>known.get(row.ref)?.sync);
 const confirmSource=!!linkingSource&&!matchedSource&&p.orders.some(order=>order.sync);
 const blocked=new Set(skipped),clips=new Map(publishedClips(p,day()).map(clip=>[clip.id,clip])),
  utmByRef=new Map(s.orders.filter(row=>row.sku===p.sku&&row.organicUtm).map(row=>[row.ref,row.organicUtm]));
 const organicSuggestions=stamp&&s.sourceId?rows.flatMap(row=>{
  const utm=utmByRef.get(row.ref),clip=clips.get(utm?.clip);
  if(blocked.has(row.ref)||row.orderSource||row.shopifyCancelled||!clip||clip.date>row.date||
     utm.channel!==slug(clip.channel)||utm.campaign!==(clip.organicOffer?.campaign??currentCampaign(p)))return [];
  return [{ref:row.ref,organicClip:clip.id,organicChannel:utm.channel}];
 }):[];
 return {rows,added,changed,refreshed,skipped,skippedDetails,clockCorrections,unchanged,next,linkingSource,matchedSource,confirmSource,organicSuggestions};
}
function shopOrders(s,p){return previewShopOrders(s,p).rows;}
function linkManualShopOrder(orders,manualRef,shopifyRef){
 check(/^S-[0-9a-f]{16}$/.test(shopifyRef),'Dùng mã S- gồm 16 ký tự hex từ bản chụp Shopify.');
 const manual=orders.find(order=>order.ref===manualRef);
 check(manual&&!manual.sync&&!/^S-[0-9a-f]{16}$/.test(manual.ref),'Chỉ liên kết mã của đơn ghi tay chưa có mã Shopify.');
 const imported=orders.find(order=>order.ref===shopifyRef);
 let linked={...manual,ref:shopifyRef};
 if(imported){
  check(imported.sync&&manual.date===imported.date&&manual.qty===imported.qty,
   'Mã Shopify đã tồn tại nhưng ngày tạo hoặc số lượng khác. Đối chiếu trong Shopify trước.');
  check(!manual.due||!imported.due||manual.due===imported.due,'Hai dòng có ngày hẹn khác nhau. Kiểm tra lại trước khi liên kết.');
  check(!manual.note||!imported.note||manual.note===imported.note,'Hai dòng có ghi chú khác nhau. Đối chiếu ghi chú trước khi liên kết.');
  check(!manual.orderSource||!imported.orderSource||
   (manual.orderSource===imported.orderSource&&manual.organicClip===imported.organicClip&&manual.organicChannel===imported.organicChannel),
   'Hai dòng đã ghi nguồn khác nhau. Đối chiếu nguồn trước khi liên kết.');
  const manualDelivery=manual.status==='Đã giao'&&!imported.shopifyCancelled&&
   (imported.status==='Đang giao'||imported.status==='Đã giao')&&imported.paid>imported.refunded;
  linked={...imported,due:imported.due||manual.due,note:imported.note||manual.note,
   status:manualDelivery?'Đã giao':imported.status};
  if(!imported.orderSource&&manual.orderSource){
   linked.orderSource=manual.orderSource;
   if(manual.orderSource==='organic'){
    linked.organicChannel=manual.organicChannel;
    linked.organicClip=manual.organicClip;
   }
  }
 }
 return orders.filter(order=>order!==imported).map(order=>order===manual?linked:order);
}
function demoState(){
 const p=draftProduct('Bộ thêu charm mini','DEMO-01');
 p.query='beginner needlepoint kit';p.buyer='Người lớn mới học thêu tại Mỹ';p.difference='Chỉ phân màu sẵn, đủ móc và mặt lưng, có video từng bước.';p.scores=[4,4,5,4,3];
 p.evidence=[{id:uid(),source:'Nhu cầu',date:day(-12),url:'https://www.etsy.com/seller-handbook/article/1473931456647',note:'Kiểm tra xu hướng bộ thêu cho người mới. Chưa xác nhận doanh số SKU.'}];
 const demoScope={kind:'single',zip:'10001',variant:'Bộ thêu charm mini kèm chỉ, móc và mặt lưng',quotedOn:day(-2),moq:1,note:'Báo giá giao một đơn giả lập'};
 p.quotes=[{...demoScope,id:'q1',name:'Xưởng A',unit:8,ship:5,duty:1,days:8},{...demoScope,id:'q2',name:'Xưởng B',unit:9,ship:6,duty:1.2,days:5}];p.selected='q1';
 p.checks=[true,true,true,true,true,false,false];
 Object.assign(p.costs,{price:39,unit:8,ship:5,duty:1,rate:4,flat:.44,reserve:2,buffer:5,keep:7});
 p.offer={title:'Your first bag charm, stitch by stitch',copy:'A beginner-friendly craft kit with sorted thread, clasp, backing and a step-by-step guide.',policy:'Replace this example with verified delivery and return terms.',url:'https://example.com/products/charm',code:'o1'};
 recordCheckout(p,{date:day(-1),zip:'10001',result:'pass',note:'Kiểm tra giả lập',observedSku:p.sku,item:39,shipping:0,tax:0,total:39});
 p.angles=['Không biết chọn chỉ','Từ mũi đầu đến móc túi','Người mới có làm được?'];
 p.posts.forEach((v,i)=>{v.date=day(i-6);v.status=i<7?'Đã đăng':i<9?'Đã quay':'Ý tưởng';v.hook=['Which thread goes where?','I have never stitched before.','One stitch to a finished charm.','What is actually in the kit?','How do I attach the clasp?','Is this really for beginners?'][Math.floor(i/2)];v.demo=['Quay tay chọn từng bó chỉ theo màu.','Cận cảnh đường thêu, lắp mặt lưng và móc.','Quay người mới làm thật, giữ cả đoạn khó.'][Math.floor(i/4)]});
 p.metrics=[32,47,40,63,58,94,82].map((sessions,i)=>{const orders=[0,1,0,2,1,2,2][i];return {date:day(i-6),channel:'tiktok',medium:'organic',creative:p.posts[i].id,sessions,cart:Math.round(sessions/9),checkout:Math.round(sessions/16),orders,customers:orders,refundOrders:0,revenue:39*orders,refunds:0,cost:18*orders,content:3,spend:0}});
 p.orders=p.metrics.flatMap((r,i)=>Array.from({length:r.orders},(_,j)=>({ref:'M-'+(100+i*2+j),date:r.date,due:day(i),qty:1,paid:39,refunded:0,
  status:statusList[i<4?3:i<6?2:1],note:'Đơn minh họa',orderSource:'organic',organicChannel:r.channel,organicClip:r.creative})));
 return {schema:'onelab/v1',demo:true,active:p.id,products:[p]};
}
// Operational gates are deliberately independent of self-reported scores.
// Evidence is grouped by host/provider; this is not proof a source is independent.
function inspect(p){
 const entries=p.evidence.filter(e=>e.source!==leadSource&&e.note.trim()&&e.date<=day()&&urlOK(e.url));
 const hosts=new Set(entries.map(e=>new URL(e.url).hostname.toLowerCase().replace(/^(www|m)\./,'')));
 const signals=sources.filter(k=>k!==leadSource).map(k=>({name:k,count:entries.filter(e=>e.source===k).length}));
 const checks=[
  ['Nêu rõ khách hàng và khác biệt',!!(p.buyer.trim()&&p.difference.trim())],
  ['Có tín hiệu nhu cầu',signals[0].count>0],
  ['Có giao dịch SKU tương tự, không chỉ giá đăng',signals[1].count>0],
  ['Có phản hồi từ người dùng',signals[2].count>0],
  ['Có đối thủ để so sánh',signals[3].count>0],
  ['Có từ 3 tên miền nguồn khác nhau',hosts.size>=3]
 ];
 const gaps=checks.filter(r=>!r[1]).map(r=>r[0]);
 return {hosts:hosts.size,signals,checks,gaps,pass:!gaps.length,covered:checks.length-gaps.length};
}
function shortlist(items){
 return items.map(p=>({p,review:inspect(p),score:rank(p)}))
  .sort((a,b)=>b.review.covered-a.review.covered||b.score-a.score||a.p.sku.localeCompare(b.p.sku));
}
function mergePilot(old,pilot){
 validateState(pilot);check(!pilot.demo&&pilot.products.every(p=>!p.metrics.length&&!p.orders.length),'Hồ sơ không phải bản nghiên cứu');
 if(!old.products.length||old.demo)return validateState(pilot);
 const additions=pilot.products.filter(p=>!old.products.some(x=>p.id===x.id||p.sku.toLowerCase()===x.sku.toLowerCase()));
 check(additions.length,'Các ứng viên này đã có trong danh sách. Không ghi đè.');
 return validateState({...old,products:[...old.products,...additions]});
}
function previewWorkspaceBackup(current,backup){
 const byId=new Map(current.products.map(product=>[product.id,product]));
 const bySku=new Map(current.products.map(product=>[product.sku.toLowerCase(),product]));
 const incoming=new Set(backup.products.map(product=>product.id));
 const rows=backup.products.map(product=>{
  const existing=byId.get(product.id),sameSku=bySku.get(product.sku.toLowerCase());
  const overlaps=[...new Set([existing,sameSku].filter(Boolean))];
  const status=!overlaps.length?'add':sameValue(existing,product)?'same':'conflict';
  return {product,status,overlaps};
 });
 const removed=current.products.filter(product=>!incoming.has(product.id));
 return {rows,removed};
}
function economics(c){
 const base=calc(c);
 const netFactor=1-c.rate/100;
 const required=c.unit+c.ship+c.duty+c.flat+c.reserve+c.other+c.keep+c.buffer;
 const minPrice=netFactor>0&&c.unit>0?money(Math.ceil((Math.max(c.discount,required/netFactor+c.discount-c.shippingIn)-1e-8)*100)/100):null;
 const maxLanded=c.price>0?money(base.revenue*netFactor-c.flat-c.reserve-c.other-c.keep-c.buffer):null;
 return {...base,minPrice,maxLanded};
}
function costScenario(costs,{price,landed,reserve,cac,shippingIn=costs.shippingIn}){
 if(![price,reserve,cac,shippingIn].every(num)||price<=0||price<costs.discount||!Number.isFinite(landed)||landed<=0||landed>3e9)return null;
 const baseline=calc(costs);
 // The quoted landed cost includes the item, shipping and import costs once.
 const projected=economics({...costs,price,shippingIn,unit:landed,ship:0,duty:0,reserve,keep:costs.keep+cac});
 return {baseline,projected,afterCac:{baseline:money(baseline.cm-cac),projected:money(projected.cm-cac)},
  headroom:{baseline:money(baseline.stress-cac),projected:projected.stress}};
}
function workflow(state,p){
 const today=day(),comparison=checkoutComparison(p,p.checkoutReview,today),checkout=comparison.status;
 const supply=compareQuotes(p,today),focus=p.id===state.nominee,review=inspect(p),g=gate(p,supply,checkout,today);
 const {selected,count}=supply;
 const goodQuote=selected?.status==='ready'&&['unit','ship','duty'].every(k=>selected.quote[k]===p.costs[k]);
 const sample=p.sample?.quote===p.selected&&p.selected?p.sample:null;
 const tested=sample?.result==='pass'&&!!sample.note.trim()&&!!sample.date&&sample.date<=day()&&p.checks[0];
 const costs=p.costs;
 const priced=costs.price>costs.discount&&costs.reserve>0&&costs.keep>0&&costs.buffer>0&&costs.unit>0&&(costs.flat>0||costs.rate>0);
 const profit=calc(costs).stress>0;
 const offer=p.offer;
 const draftContent=[
  !offer.title.trim()&&'Điền tiêu đề sản phẩm.',
  !offer.copy.trim()&&'Điền mô tả sản phẩm.',
  (!offer.policy.trim()||/draft only|do not publish/i.test(offer.policy))&&'Ghi cam kết giao và hoàn hàng đã kiểm tra.',
  !slug(offer.code)&&'Đặt mã ưu đãi có chữ hoặc số.'
 ].filter(Boolean);
 const copy=draftContent.length===0;
 const launched=copy&&urlOK(offer.url)&&p.checks[3]&&p.checks[4]&&checkout==='passed';
 const videos=new Set(publishedClips(p,today).map(v=>v.link)).size;
 const organic=p.metrics.filter(r=>r.medium==='organic');
 const tracked=g.clips;
 const measured=!g.conflict&&tracked>=2&&g.days>=3&&organic.every(r=>!r.orders||r.cost>0)&&p.checks[5];
 const delivery=g.delivered;
 const delayed=p.orders.filter(overdue).length,returns=p.orders.filter(o=>o.status==='Yêu cầu trả').length;
 const issues=delayed+returns;
 const stages=[
  ['Sàng lọc','search',review.pass,review.gaps.length?'Cần kiểm chứng: '+review.gaps[0]:'Đã ghi đủ 6 tiêu chí nghiên cứu'],
  ['Chốt một SKU','search',focus,focus?'Đang ưu tiên '+p.sku:'Chọn một giả thuyết để thử, không phải tuyên bố thắng'],
  ['So báo giá','box',count>=2&&goodQuote&&p.checks[1],!selected?'Áp dụng một báo giá giao một đơn cho SKU':
   selected.status==='expired'?'Cập nhật báo giá đang áp dụng đã quá 30 ngày':selected.status!=='ready'?'Bổ sung báo giá giao một đơn, ZIP, cấu hình và điều kiện giao':
   count<2?'Cần 2 nhà cung cấp cho cùng cấu hình và ZIP':!goodQuote?'Áp dụng lại chi phí của báo giá cho SKU':'Đối chiếu giao hàng, tracking và đổi trả'],
  ['Kiểm mẫu','box',!!(tested&&p.checks[2]),sample?.result==='fail'?'Mẫu không đạt. Dừng, đổi nguồn hoặc thử lại.':tested?'Xác nhận an toàn và quyền sử dụng':'Thử mẫu thật và ghi kết quả cho báo giá đã chọn'],
  ['Lợi nhuận','wallet',priced&&profit,!priced?'Nhập giá, phí thanh toán, dự phòng hoàn, mức giữ và chi phí tăng':profit?'Còn lãi sau kịch bản xấu':'Kịch bản xấu không còn dư địa. Đàm phán lại hoặc dừng.'],
  ['Trang Shopify','store',launched,!copy?'Thay nội dung nháp bằng thông tin và chính sách đã xác minh':
   checkout!=='passed'?checkoutPlan(p,comparison).tasks[0]?.text:'Xác nhận trang bán, phí thanh toán và khả năng nhận tiền'],
  ['Thử organic','video',videos===12,videos+'/12 clip có nội dung, ngày đăng và URL riêng'],
  ['Đo lường','chart',measured,g.conflict?'Chi tiết organic vượt dòng tổng. Mở Đo lường để đối soát.':
   g.unresolved&&(tracked<2||g.days<3)?g.unresolved+' đơn hoàn toàn bộ chưa phân bổ trong nhóm có clip. Đối chiếu theo ngày, kênh và clip.':
   tracked+' clip có đơn trên '+g.days+' ngày. Cần 2 clip, 3 ngày, phiên, chi phí và đối soát UTM.'],
  ['Giao & hoàn','truck',delivery>=3&&!issues&&p.checks[6],issues?issues+' đơn trễ hoặc có yêu cầu trả cần xử lý':delivery+'/3 đơn organic đã giao, còn tiền thu và đã đối chiếu clip.'],
  ['Xét thử ads','wallet',g.pass&&!state.demo,g.rules.find(r=>!r[1])?.[0]||'Chỉ cân nhắc thử nhỏ; không bảo đảm có lãi']
 ].map(([name,page,ok,why])=>({name,page,ok,why}));
 const draftBlockers=stages.slice(0,5).filter(stage=>!stage.ok);
 const ready=draftBlockers.length===0;
 if(draftContent.length)draftBlockers.push({name:'Nội dung sản phẩm',page:'store',why:draftContent.join(' ')});
 if(state.demo)draftBlockers.push({name:'Workspace mẫu',page:'home',why:'Tạo SKU của anh để xuất bản nháp.'});
 stages[9].ok=stages.every(s=>s.ok);
 const first=stages.find(s=>!s.ok);
 const next=issues?stages[8]:first;
 const quoteAlert=state.demo?null:quoteRenewal(selected,today);
 return {review,stages,next,ready,draftBlockers,pass:!first&&!state.demo,canExport:draftBlockers.length===0,videos,count,tracked,delayed,returns,g,quoteAlert};
}

function workspaceTask(state,product,f=workflow(state,product)){
 const delivery=f.delayed+f.returns>0;
 const today=day();
 const progress=!state.demo&&product.adDecision?.status==='test'?adTrialProgress(product,today):null;
 const status=progress?adDecisionStatus(product,f,today,progress):null;
 const adAlert=status&&status!=='ready'?{status,limits:progress.conflict?[]:progress.limits}:null;
 const adAction=adAlert?{name:'Quyết định quảng cáo',page:'wallet',anchor:'ad-decision'}:null;
 const quoteAlert=f.quoteAlert;
 const quoteAction=quoteAlert?{name:'Nguồn hàng',page:'box',anchor:'quote-applied',
  why:'Ngày cuối dùng báo giá '+quoteAlert.through+'. Kiểm tra giá giao mới cho đúng cấu hình và ZIP.'}:null;
 const urgent=delivery||f.g.conflict||!!adAlert||!!quoteAlert;
 const metricsAction=f.g.conflict?{name:'Đối soát số liệu',page:'chart',anchor:'metric-rollups',why:f.stages[7].why}:null;
 const next=delivery?{...f.next,anchor:'order-result-count'}:
  adAlert?.limits.length?adAction:metricsAction??adAction??quoteAction??f.next;
 return {product,urgent,delivery,delayed:f.delayed,returns:f.returns,conflict:f.g.conflict,focus:product.id===state.nominee,adAlert,adAction,quoteAlert,quoteAction,
  next:next??{name:'Xem điều kiện thử quảng cáo',page:'wallet',why:'Đã ghi đủ dữ kiện để cân nhắc ngân sách thử nhỏ.'}};
}

function workspaceTasks(state){
 return state.products.map(product=>workspaceTask(state,product)).sort((a,b)=>
  Number(b.delivery)-Number(a.delivery)||Number(!!b.adAlert?.limits.length)-Number(!!a.adAlert?.limits.length)||
  Number(b.urgent)-Number(a.urgent)||Number(b.focus)-Number(a.focus));
}
const researchDatePast90=(date,today=day())=>!!date&&Date.parse(date)<Date.parse(today)-90*86400000;
function workspaceResearchDates(product,today=day()){
 const old=date=>researchDatePast90(date,today);
 const planner=product.opportunityPlanner?.evidence;
 const period=planner?.period?opportunityModel().plannerPeriodDates(planner.period).endDate:null;
 const rows=product.opportunityDiscovery?.evidence?.rows??[];
 const staleRows=rows.filter(row=>old(row.readOn)||old(row.period?.[1])).length;
 return {planner:!!planner&&(old(planner.readOn)||old(period)),discovery:staleRows,discoveryTotal:rows.length};
}

function sameValue(a,b){
 if(a===b)return true;
 if(a==null||b==null||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(key=>Object.hasOwn(b,key)&&sameValue(a[key],b[key]));
}
function mergeWorkspace(base,mine,remote,choices={}){
 const conflicts=[];
 function select(original,local,stored,label,kind){
  if(sameValue(local,stored)||sameValue(stored,original))return local;
  if(sameValue(local,original))return stored;
  const id='c'+conflicts.length;
  conflicts.push({id,label,kind,mine:local,remote:stored});
  return Object.hasOwn(choices,id)&&choices[id]==='mine'?local:stored;
 }
 function mergeRows(original,local,stored,key,label,kind){
  const byKey=rows=>new Map(rows.map(row=>[key(row),row]));
  const [first,left,right]=[original,local,stored].map(byKey);
  const keys=new Set([...right.keys(),...left.keys(),...first.keys()]);
  const rows=[];
  for(const id of keys){
   const row=select(first.get(id),left.get(id),right.get(id),label+' · '+id.split('|').join(' / '),kind);
   if(row)rows.push(row);
  }
  return rows;
 }
 const originals=new Map((base?.products??[]).map(product=>[product.id,product]));
 const localProducts=new Map(mine.products.map(product=>[product.id,product]));
 const storedProducts=new Map(remote.products.map(product=>[product.id,product]));
 const all=new Set([...storedProducts.keys(),...localProducts.keys(),...originals.keys()]);
 const products=[];
 for(const id of all){
  const previous=originals.get(id),local=localProducts.get(id),stored=storedProducts.get(id);
  const sku=(local??stored??previous).sku;
  if(!previous||!local||!stored||previous.sku!==local.sku||previous.sku!==stored.sku||
     sameValue(local,stored)||sameValue(previous,local)||sameValue(previous,stored)){
   const result=select(previous,local,stored,sku,'product');
   if(result)products.push(result);
   continue;
  }
  const result={id,sku};
  for(const [key,label] of [['name','Tên sản phẩm'],['query','Từ khóa'],['buyer','Khách hàng'],['difference','Điểm khác biệt'],['scores','Điểm giả thuyết']]){
   result[key]=select(previous[key],local[key],stored[key],sku+' · '+label,key==='scores'?'scores':'text');
  }
  result.evidence=mergeRows(previous.evidence,local.evidence,stored.evidence,row=>row.id,sku+' · Bằng chứng','evidence');
  // Quote, sample, costs, offer, clips and their release checks form one operational decision.
  const launch=p=>({quotes:p.quotes,selected:p.selected,sample:p.sample,sampleHistory:p.sampleHistory,checkoutReview:p.checkoutReview,checkoutHistory:p.checkoutHistory,costs:p.costs,offer:p.offer,
   angles:p.angles,posts:p.posts,checks:p.checks.slice(0,5)});
  Object.assign(result,select(launch(previous),launch(local),launch(stored),sku+' · Nguồn hàng, cửa hàng và nội dung','launch'));
  if(result.sample===undefined)delete result.sample;
  if(result.sampleHistory===undefined)delete result.sampleHistory;
  if(result.checkoutReview===undefined)delete result.checkoutReview;
  if(result.checkoutHistory===undefined)delete result.checkoutHistory;
  const routes=mergeRows(previous.checkoutRoutes??[],local.checkoutRoutes??[],stored.checkoutRoutes??[],row=>row.zip,sku+' · Checkout theo ZIP','checkoutRoute');
  if(routes.length)result.checkoutRoutes=routes.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,checkoutRouteLimit);
  const catalog=select(previous.catalogReview,local.catalogReview,stored.catalogReview,sku+' · Đối chiếu CSV Shopify','catalogReview');
  if(catalog!==undefined)result.catalogReview=catalog;
  const adRecord=p=>({adDecision:p.adDecision,adTrialHistory:p.adTrialHistory});
  const adState=select(adRecord(previous),adRecord(local),adRecord(stored),sku+' · Quyết định quảng cáo','adDecision');
  if(adState.adDecision!==undefined)result.adDecision=adState.adDecision;
  if(adState.adTrialHistory!==undefined)result.adTrialHistory=adState.adTrialHistory;
  result.opportunity=select(previous.opportunity,local.opportunity,stored.opportunity,sku+' · Hồ sơ cơ hội','opportunity');
  if(result.opportunity===undefined)delete result.opportunity;
  const planner=select(previous.opportunityPlanner,local.opportunityPlanner,stored.opportunityPlanner,sku+' · Keyword Planner','opportunityPlanner');
  if(planner!==undefined)result.opportunityPlanner=planner;
  const discovery=select(previous.opportunityDiscovery,local.opportunityDiscovery,stored.opportunityDiscovery,sku+' · Báo cáo Discovery','opportunityDiscovery');
  if(discovery!==undefined)result.opportunityDiscovery=discovery;
  const retail=select(previous.opportunityRetail,local.opportunityRetail,stored.opportunityRetail,sku+' · Giá chào bán US','opportunityRetail');
  if(retail!==undefined)result.opportunityRetail=retail;
  result.metrics=mergeRows(previous.metrics,local.metrics,stored.metrics,metricKey,sku+' · Số liệu','metric');
  if(local.shopifySource===stored.shopifySource){
   result.orders=mergeRows(previous.orders,local.orders,stored.orders,row=>row.ref,sku+' · Đơn','order');
   if(local.shopifySource)result.shopifySource=local.shopifySource;
  }else{
   const ledger=p=>({orders:p.orders,shopifySource:p.shopifySource});
   const saved=select(ledger(previous),ledger(local),ledger(stored),sku+' · Nguồn Shopify và sổ đơn','shopifyLedger');
   result.orders=saved.orders;
   if(saved.shopifySource)result.shopifySource=saved.shopifySource;
  }
  const matchesBy=(a,b,key)=>{
   const right=new Map(b.map(row=>[key(row),row]));
   return a.length===b.length&&a.every(row=>sameValue(row,right.get(key(row))));
  };
  const media=p=>({url:p.offer.url,code:p.offer.code,posts:p.posts});
  const confirmed=index=>local.checks[index]===previous.checks[index]?stored.checks[index]:local.checks[index];
  const checkedMetrics=confirmed(5)&&[local,stored].some(p=>p.checks[5]&&sameValue(media(result),media(p))&&matchesBy(result.metrics,p.metrics,metricKey));
  const checkedOrders=confirmed(6)&&[local,stored].some(p=>p.checks[6]&&matchesBy(result.orders.map(orderReviewValue),p.orders.map(orderReviewValue),row=>row.ref));
  result.checks=[...result.checks,checkedMetrics,checkedOrders];
  products.push(result);
 }
 const nominee=select(base?.nominee??'',mine.nominee??'',remote.nominee??'','SKU ưu tiên','nominee');
 const has=id=>products.some(p=>p.id===id);
 const active=[mine.active,remote.active].find(has)??products[0]?.id??'';
 const state={schema:'onelab/v1',demo:false,active,nominee:has(nominee)?nominee:'',products};
 const merged=new Map(products.map(product=>[product.id,product]));
 const changes=[...all].flatMap(id=>{
  const stored=storedProducts.get(id),result=merged.get(id);
  if(sameValue(stored,result))return [];
  return [{sku:(result??stored).sku,kind:!stored?'added':!result?'removed':'updated'}];
 });
 return {state,conflicts,changes,matchesRemote:sameValue(state,{...remote,nominee:remote.nominee??''})};
}

// Independent optimistic-concurrency queue: at most one request in flight,
// snapshots coalesce; a failed write never advances the revision.
function workspaceWriter(revision,send,onChange,initial=null){
 let pending=null,busy=false,error=null,baseline=structuredClone(initial);
 const waiters=[];
 const status=()=>({revision,busy,dirty:!!pending,error});
 const update=()=>onChange(status());
 async function flush(){
  if(busy||!pending||error)return;
  busy=true;update();
  try{
   while(pending){
    const current=pending;
    const result=await send({revision,state:current});
    check(result?.revision===revision+1,'Máy chủ trả phiên bản không hợp lệ');
    revision=result.revision;baseline=current;if(pending===current)pending=null;
   }
  }catch(e){error=e}
  finally{busy=false;update();for(const resolve of waiters.splice(0))resolve();}
 }
 return {status,baseline:()=>structuredClone(baseline),whenIdle:()=>busy?new Promise(resolve=>waiters.push(resolve)):Promise.resolve(),
  queue(snapshot){check(!snapshot.demo,'Không lưu mẫu lên máy chủ');pending=JSON.parse(JSON.stringify(snapshot));return flush()},
  retry(){check(![409,412].includes(error?.status),'Đọc lại workspace trước khi thử lưu.');error=null;return flush()}};
}

const api={plannerFileGuide,plannerVerificationTime,inspect,shortlist,economics,costScenario,workflow,workspaceTask,workspaceTasks,workspaceResearchDates,researchDatePast90,mergePilot,previewWorkspaceBackup,mergeWorkspace,workspaceWriter,uid,day,validDate,money,num,urlOK,check,researchRetryMessage,plannerLookupWait,statusList,sources,leadSource,scoreNames,weights,criteria,costNames,quoteScopeFields,compareQuotes,quoteRenewal,quoteFromOpportunity,incomingOpportunityQuote,incomingOpportunityComparisons,sameQuoteTerms,quoteKeepsSample,applyQuote,recordSample,incomingOpportunitySample,sampleCriteria,sampleInspectionResult,sampleRecordFields,sampleHistoryFields,checkoutFields,checkoutHistoryLimit,checkoutStatus,checkoutComparison,previewCheckout,previewCheckoutRoute,checkoutPlan,recordCheckout,recordCheckoutRoute,checkoutRouteReadings,checkoutRouteLimit,adDecisionFields,adDecisionStatus,adDecisionRecord,adDecisionUpdate,adTrialProgress,adTrialHistoryLimit,adTrialHistoryFields,metricCols,numeric,mediumList,fields,draftProduct,opportunitySource,productFromOpportunity,opportunityPlannerUpdate,opportunityDiscoveryUpdate,opportunityRetailUpdate,retailPriceChanges,rank,calc,aggregate,reconcileMetrics,organicClipIssues,compareMetricPeriods,reconcileSalesPeriod,reconcileOrganicClips,salesPeriodCsv,organicPeriodCsv,organicPilotCsv,organicPilotPeriod,gate,overdue,deliveryQueue,slug,validShopifyHandle,productDraftHandle,shopifyDraftCsv,compareShopifyProductCsv,catalogBasis,catalogReviewFields,catalogReviewFromComparison,catalogReviewMatches,recordOrganicOffer,recoverOrganicOffer,utm,csv,parseCSV,creativePlanCols,creativeDraftStatus,creativeHandoffKey,creativePlanLimit,creativeBundleLimit,parseCreativePlan,readCreativeHandoff,readCreativeBundle,mergeCreativePlan,contentSchedule,contentCalendar,metricKey,validateMetric,importMetrics,inspectMetricCSV,previewMetricImport,previewMetricAttribution,upsert,validateState,shopOrderFields,shopOrders,previewShopOrders,linkManualShopOrder,demoState};
if(typeof module!=='undefined')module.exports=api;else scope.Lab=api;
})(globalThis);

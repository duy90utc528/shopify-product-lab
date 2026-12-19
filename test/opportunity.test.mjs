import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorker} from '../server/worker.mjs';
import {localD1} from '../scripts/local-d1.mjs';
import Engine from '../opportunity-core.js';
import Lab from '../core.js';
const now='2026-12-13',recent='2026-12-01',observe=(kind,url='https://diy.stackexchange.com/questions/252441',note='Mô tả vấn đề gặp phải.')=>({kind,date:recent,url,note});
const draft=()=>({...Engine.defaults(),title:'Thanh treo khăn không làm cấn cửa'});
const hypothesis=()=>({...draft(),problem:'Móc hiện có làm khăn dồn lại.',segment:'Người dùng cửa mở quay',observations:[observe('pain')],
  alternative:'Móc thường',alternativeUrl:'https://www.target.com/p/-/A-87429151',alternativeDate:recent,gap:'Không trải khăn.',
  hypothesis:'Vẫn đóng được cửa khi khăn trải ngang.',metric:'Số lần cấn trong 30 lần đóng cửa',unit:'lần',target:0,direction:'atMost',planDate:recent,protocol:'Thử 30 chu kỳ trên cửa thử, có khăn ướt.'});
const offer=()=>({...Engine.costDefaults(),unitPrice:8,orderShip:5,importCost:1,zip:'02108',proof:'Phép thử giá giao giả lập cho một đơn',confirmed:true});
const ready=()=>({...hypothesis(),quoteLabel:'Nguồn A',supplierSku:'A-ONE-35',variantSpec:'Một thanh, cửa 35 mm',quoteDate:recent,days:8,price:35,offerCosts:offer(),fees:2,returns:3,handling:1,
  observed:0,resultDate:'2026-12-09',observedNote:'Mẫu không cấn khi thử 30 lần.'});

test('only a complete, recent quote for a linked case can prefill a Discovery draft',()=>{
 const data=ready(),discoverySource={id:'a'.repeat(64),candidateId:'towel-rack'};
 const record={data,discoverySource};
 assert.deepEqual(Engine.discoveryQuoteDraft(record,now),{
  source:'Nguồn A',date:recent,landed:14,price:35,fees:3,reserve:3,zip:'02108',supplierSku:'A-ONE-35'
 });
 assert.equal(Engine.discoveryQuoteDraft({data},now),null);
 assert.equal(Engine.discoveryQuoteDraft({...record,archivedAt:now},now),null);
 assert.equal(Engine.discoveryQuoteDraft(record,'2027-01-02'),null);
 assert.equal(Engine.discoveryQuoteDraft({...record,data:{...data,fees:null}},now).fees,null);
 assert.equal(Engine.discoveryQuoteDraft({...record,data:{...data,offerCosts:{...data.offerCosts,confirmed:false}}},now),null);
});

test('a supplier request separates a delivered unit from sample and bulk prices for the exact ZIP and variant',()=>{
 const scope={product:' Slim towel rack ',specification:'One 4 mm bracket',zip:'02108',reference:'LAB-04',
  supplierSku:'OTHER-SUPPLIER-SKU',targetPrice:350,quoteLabel:'Existing supplier'};
 const request=Engine.supplierQuoteRequest(scope);
 assert.match(request,/Product: Slim towel rack\nExact specification: One 4 mm bracket\nDestination: US ZIP 02108\nOur reference: LAB-04/);
 assert.match(request,/One unit shipped directly to a customer at this ZIP.*total delivered cost/);
 assert.match(request,/Quote one sample, 10 units and 50 units separately/);
 assert.doesNotMatch(request,/OTHER-SUPPLIER-SKU|350|Existing supplier/);
 for(const invalid of [{zip:'2108'},{zip:2108},{zip:'02108-1130'},{specification:' '}]){
  assert.equal(Engine.supplierQuoteRequest({...scope,...invalid}),'');
 }
 assert.doesNotMatch(Engine.supplierQuoteRequest({...scope,reference:''}),/Our reference/);
});

test('a raw signal works as an idea but cannot itself pass to sampling',()=>{
 const a=Engine.profile({...hypothesis(),observations:[observe('signal')]},now);
 const r=Engine.review(a,now);
 assert.equal(r.state,'research');assert.ok(r.next.includes('pain'));
 assert.equal(Engine.review(Engine.profile(hypothesis(),now),now).state,'sample');
});
test('catalog handoff preserves the public source and read date as a raw signal',()=>{
 const input={id:'8058',version:'2021-09-21',readOn:recent};
 const observation=Engine.catalogObservation(input,now);
 assert.equal(observation.kind,'signal');
 assert.equal(observation.date,recent);
 assert.match(observation.note,/8058.*2021-09-21/);
 assert.equal(observation.url,'https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt');
 assert.equal(Engine.catalogObservation({...input,readOn:'2026-12-14'},now),null);
 assert.equal(Engine.catalogObservation({...input,url:'https://other.example/'},now),null);
 const a=Engine.profile({...hypothesis(),observations:[observation]},now);
 assert.equal(Engine.review(a,now).state,'research');
});
const plannerReport=()=>({kind:'google_ads_web_ideas',market:'US',language:'en',network:'GOOGLE_SEARCH',
 keyword:'door towel rack',period:['2026-01','2026-11'],rows:[
  {keyword:'slim door towel rack',monthlyVolume:0,competitionCode:1},
  {keyword:'small over door rack',monthlyVolume:null,competitionCode:null}
 ]});
test('a selection handed off from Planner must contain unique phrases from its report',()=>{
 const report=plannerReport();
 assert.deepEqual(Engine.plannerHandoffSelection(report,undefined),[]);
 assert.deepEqual(Engine.plannerHandoffSelection(report,[' Small over door rack ','SLIM  DOOR TOWEL RACK']),
  ['small over door rack','slim door towel rack']);
 for(const invalid of [[],null,['unrelated term'],['slim door towel rack','SLIM DOOR TOWEL RACK'],[undefined]]){
  assert.throws(()=>Engine.plannerHandoffSelection(report,invalid),/invalid_planner_evidence/);
 }
});
test('Planner evidence preserves the selected phrase, estimation, period and capture date outside decision gates',()=>{
 const report=plannerReport();
 const ideas=Engine.plannerIdeas(report,report.keyword,now);
 assert.deepEqual(ideas[0],{kind:report.kind,market:'US',language:'en',network:'GOOGLE_SEARCH',
  query:'door towel rack',keyword:'slim door towel rack',period:['2026-01','2026-11'],readOn:now,monthlyVolume:0,competitionCode:1});
 assert.equal(ideas[1].monthlyVolume,null);
 const original=Engine.profile(draft(),now);
 const attached=Engine.profile({...original,plannerEvidence:ideas[0]},now);
 assert.deepEqual(attached.plannerEvidence,ideas[0]);
 assert.deepEqual(Engine.review(attached,now),Engine.review(original,now));
 const {plannerEvidence,offerCosts,...legacy}=original;
 assert.equal(Engine.profile(legacy,now).plannerEvidence,null);
 for(const change of [{market:'GB'},{kind:'google_ads_historical'},{period:['2026-10','2026-12']},{period:['2026-11','2026-01'],rows:[]}]){
  assert.throws(()=>Engine.plannerIdeas({...report,...change},report.keyword,now),/invalid_planner_evidence/);
 }
 for(const change of [{secret:'example'},{readOn:'2026-12-14'},{monthlyVolume:-1},{keyword:'person@example.com'},{query:'token=secret'}]){
  assert.throws(()=>Engine.profile({...attached,plannerEvidence:{...ideas[0],...change}},now),/invalid_planner_evidence/);
 }
});
test('Planner updates distinguish later readings, zero and missing volume without replacing a different keyword',()=>{
 const report=plannerReport(),[zero,other]=Engine.plannerIdeas(report,report.keyword,now);
 assert.equal(Engine.comparePlannerEvidence(null,zero),'new');
 assert.equal(Engine.comparePlannerEvidence(zero,{...zero,keyword:zero.keyword.toUpperCase()}),'same');
 assert.equal(Engine.comparePlannerEvidence(zero,{...zero,monthlyVolume:null}),'update');
 assert.equal(Engine.comparePlannerEvidence(zero,{...zero,readOn:'2026-12-02'}),'older');
 assert.equal(Engine.comparePlannerEvidence(zero,other),'different');
});
test('Planner reading comparison aligns only overlapping months and counts zero as a reported value',()=>{
 const report=plannerReport(),[a,other]=Engine.plannerIdeas(report,report.keyword,now);
 a.monthly=[{month:'2026-08',volume:9},{month:'2026-09',volume:0},{month:'2026-11',volume:null}];
 const b={...a,monthly:[{month:'2026-09',volume:4},{month:'2026-10',volume:10},{month:'2026-11',volume:15}]};
 assert.deepEqual(Engine.comparePlannerReadings(a,b),{
  status:'aligned',paired:1,rows:[
   {month:'2026-09',left:0,right:4},
   {month:'2026-10',left:null,right:10},
   {month:'2026-11',left:null,right:15}
  ]
 });
 assert.equal(Engine.comparePlannerReadings(a,{...b,monthly:[]}).status,'missing');
 assert.equal(Engine.comparePlannerReadings(a,{...b,monthly:[{month:'2026-04',volume:10}]}).status,'disjoint');
 assert.equal(Engine.comparePlannerReadings(a,{...other,monthly:b.monthly}).status,'different');
 assert.equal(Engine.comparePlannerReadings(a,{...b,market:'GB'}).status,'scope');
});
test('negative margin, failed sample and unhandled contrary evidence are never hidden by social signals',()=>{
 const a=Engine.profile(ready(),now);
 const basis=Engine.bindMeasurement(a);
 const r=Engine.review(a,now,basis);
 assert.deepEqual({state:r.state,net:r.economics.netUsd,passed:r.passed},{state:'organic',net:15,passed:true});
 assert.equal(Engine.review({...a,fees:17},now,basis).state,'stop');
 assert.equal(Engine.review({...a,observed:1},now,Engine.bindMeasurement({...a,observed:1})).state,'stop');
 assert.equal(Engine.review({...a,quoteDate:'2026-10-01'},now,basis).state,'sample');
 assert.equal(Engine.review({...a,days:15},now,basis).state,'sample');
 assert.equal(Engine.review({...a,handling:null},now,basis).state,'sample');
 assert.equal(Engine.review({...a,observations:[...a.observations,observe('counter','https://lifehacks.stackexchange.com/questions/17251')]},now,basis).state,'sample');
 assert.equal(Engine.review({...a,observations:[...a.observations,observe('counterResolved','https://lifehacks.stackexchange.com/questions/17251')]},now,basis).state,'organic');
 assert.equal(Engine.review({...a,status:'paused',pauseNote:'Không mua mẫu.'},now,basis).state,'stop');
});
test('normalizes references; rejects secret or personal data, future dates, nested surprise and duplicates',()=>{
 const a=ready();
 assert.equal(Engine.reference('https://diy.stackexchange.com/questions/252441/title'),'https://diy.stackexchange.com/questions/252441');
 for(const url of ['http://diy.stackexchange.com/questions/252441','https://127.0.0.1/path','https://example.com/auth?x=y','https://x.local/p','https://owner@example.com/path','javascript:alert(1)'])
  assert.equal(Engine.reference(url),null);
 assert.throws(()=>Engine.profile({...a,problem:'private@demo.com'},now),/invalid_text/);
 assert.throws(()=>Engine.profile({...a,extra:1},now),/invalid_case/);
 assert.throws(()=>Engine.profile({...a,days:3.4},now),/invalid_number/);
 assert.throws(()=>Engine.profile({...a,quoteDate:'2026-12-31'},now),/invalid_date/);
 assert.throws(()=>Engine.profile({...a,resultDate:'2026-11-30'},now),/invalid_date/);
 assert.throws(()=>Engine.profile({...a,observations:[observe('pain'),observe('counter','https://diy.stackexchange.com/questions/252441/title')]},now),/duplicate/);
});
test('tab drafts retain unfinished fields while rejecting unsafe notes and URLs',()=>{
 const observation={kind:'pain',note:'Need to locate the original discussion',date:'',url:''};
 const data={...Engine.defaults(),status:'paused',observations:[observation]};
 assert.deepEqual(Engine.draftProfile(data,now),data);
 assert.throws(()=>Engine.profile(data,now),/invalid_case/);
 assert.throws(()=>Engine.draftProfile({...data,observations:[{...observation,note:'private@demo.com'}]},now),/invalid_text/);
 assert.throws(()=>Engine.draftProfile({...data,observations:[{...observation,url:'https://example.com/path?key=private'}]},now),/invalid_link/);
 assert.throws(()=>Engine.draftProfile({...data,offerCosts:{...data.offerCosts,tiers:[null]}},now),/invalid_case/);
});
test('Facebook Watch links round-trip as observations with only the numeric video ID',()=>{
 const source='https://m.facebook.com/watch/?v=123456789';
 const row=Engine.discoverySocialObservation(source,now,'Video shows the pouch closing.',now);
 assert.equal(row.url,'https://www.facebook.com/watch?v=123456789');
 const data={...draft(),observations:[{...row,url:source}]};
 assert.equal(Engine.profile(data,now).observations[0].url,row.url);
 assert.deepEqual(Engine.draftProfile(data,now),data);
 assert.equal(Engine.discoverySocialObservation(source+'&token=secret',now,row.note,now),null);
 assert.equal(Engine.discoverySocialObservation(source.replace('m.facebook.com','facebook.com.example'),now,row.note,now),null);
 assert.equal(Engine.reference(source),null);
});
function setup(t){
 const db=localD1();t.after(()=>db.close());
 const base='https://private.example',worker=createWorker({},{}),path='/api/opportunities';
 let i=0;const gen=()=>('12345678-1234-4a11-8a22-'+String(++i).padStart(12,'0'));
 async function call(id='',opts={}){
  const {method='GET',body,user='owner',origin=base,query='',root=path}=opts;
  const headers=new Headers({'content-type':'application/json'});
  if(user)headers.set('oai-authenticated-user-id',user);
  if(origin)headers.set('origin',origin);
  const response=await worker.fetch(new Request(base+root+(id?'/'+id:'')+query,{method,headers,...(body?{body:JSON.stringify(body)}:{})}),{DB:db});
  return {status:response.status,data:await response.json()};
 }
 return {call,gen,db};
}
test('owner-only row access, origin guard and revision conflict with atomic decision history',async t=>{
 const {call,gen}=setup(t),id=gen();
 const push=(revision,data)=>call(id,{method:'PUT',body:{revision,data}});
 assert.equal((await call('',{user:null})).status,401);
 assert.equal((await call(id,{method:'PUT',origin:'https://other.example',body:{revision:0,data:draft()}})).status,403);
 assert.equal((await push(0,draft())).status,201);
 assert.equal((await call(id,{user:'other'})).status,404);
 assert.deepEqual((await call('',{user:'other'})).data.cases,[]);
 assert.equal((await call('not-a-uuid')).status,404);
 const writes=await Promise.all([push(1,{...draft(),title:'A'}),push(1,{...draft(),title:'B'})]);
 assert.deepEqual(writes.map(r=>r.status).sort(),[200,409]);
 const detail=(await call(id)).data;
 assert.equal(detail.revision,2);assert.deepEqual(detail.history.map(x=>x.revision),[2,1]);
 assert.ok(detail.history.every(x=>!('data' in x)));
 assert.deepEqual((await call()).data.cases.map(x=>x.id),[id]);
});
test('A case finds matching saved Planner reports for the same owner, original query, reading day, series and source',async t=>{
 const {call,gen}=setup(t),id=gen(),readOn='2026-12-09',report=plannerReport();
 report.captureOrigin=Engine.plannerBatchOrigin;
 report.rows[0].monthly=[{month:'2026-09',volume:0},{month:'2026-11',volume:null}];
 const evidence=Engine.plannerIdeas(report,report.keyword,readOn)[0];
 const data={...draft(),keyword:'A different working keyword',plannerEvidence:evidence};
 const created=await call(id,{method:'PUT',body:{revision:0,data}});
 assert.equal(created.status,201);
 const save=(raw,user='owner')=>call('',{root:'/api/planner-reports',user,method:'POST',body:{
  capture:Engine.plannerDiscoveryHandoff(raw,readOn,now),receivedAt:readOn+'T08:15:00.000Z'}});
 const first=await save(report);
 assert.equal(first.status,201);
 const otherIdeas={...report,rows:[report.rows[0],{keyword:'Secondary rack idea',monthlyVolume:30,competitionCode:null}]};
 const second=await save(otherIdeas);
 assert.equal(second.status,201);
 const twoReadings=await save({...report,rows:[{...report.rows[0],monthlyVolume:23},report.rows[0]]});
 assert.equal(twoReadings.status,201);
 for(const different of [
  {...report,keyword:'different original search'},
  {...report,rows:[{...report.rows[0],monthly:[{month:'2026-09',volume:null},{month:'2026-11',volume:0}]}]},
  {...report,rows:[{...report.rows[0],monthlyVolume:23}]},
  {...report,captureOrigin:undefined}
 ]){
  if(different.captureOrigin===undefined)delete different.captureOrigin;
  assert.equal((await save(different)).status,201);
 }
 assert.equal((await save(report,'other')).status,201);
 const target=id+'/planner-reports';
 assert.equal((await call(target,{user:'other'})).status,404);
 const matches=await call(target);
 assert.equal(matches.status,200);
 assert.equal(matches.data.revision,1);
 assert.deepEqual(matches.data.reports.map(row=>row.id).sort(),[first.data.id,second.data.id,twoReadings.data.id].sort());
 assert.equal(matches.data.reports.find(row=>row.id===twoReadings.data.id).index,1);
 assert.ok(matches.data.reports.every(row=>row.readOn===readOn&&row.captureOrigin===Engine.plannerBatchOrigin&&!row.snapshot));
 assert.equal((await call(target,{method:'PUT',body:{}})).status,405);
 assert.equal((await call(id,{method:'PUT',body:{revision:1,data:{...data,plannerEvidence:null}}})).status,200);
 assert.deepEqual((await call(target)).data,{revision:2,reports:[]});
});
test('Owner can retain and remove the exact Planner evidence in subsequent revisions',async t=>{
 const {call,gen}=setup(t),id=gen(),report=plannerReport();
 report.captureOrigin=Engine.plannerBatchOrigin;
 report.rows[0].monthly=[{month:'2026-09',volume:0},{month:'2026-11',volume:null}];
 const [plannerEvidence]=Engine.plannerIdeas(report,report.keyword,now);
 assert.deepEqual(plannerEvidence.monthly,report.rows[0].monthly);
 const send=(revision,data)=>call(id,{method:'PUT',body:{revision,data}});
 const created=await send(0,{...draft(),plannerEvidence});
 assert.equal(created.status,201);
 assert.deepEqual(created.data.plannerHistory,[]);
 assert.deepEqual((await call(id)).data.data.plannerEvidence,plannerEvidence);
 const edited=await send(1,{...created.data.data,keyword:'towel rack for renters'});
 assert.equal(edited.status,200);
 assert.deepEqual(edited.data.data.plannerEvidence,plannerEvidence);
 const product=Lab.productFromOpportunity(edited.data,{id,revision:2});
 assert.deepEqual(product.opportunityPlanner.evidence,plannerEvidence);
 assert.equal((await send(2,{...edited.data.data,plannerEvidence:{...plannerEvidence,captureOrigin:'live'}})).status,422);
 assert.deepEqual(edited.data.plannerHistory,[]);
 const [listed]=(await call()).data.cases;
 assert.equal(listed.keyword,'towel rack for renters');
 assert.equal(listed.plannerKeyword,plannerEvidence.keyword);
 assert.equal(listed.plannerEvidence,undefined);
 assert.deepEqual((await call('',{user:'other'})).data.cases,[]);
 const plannerList={query:'?include=planner'};
 assert.deepEqual((await call('',plannerList)).data.cases[0].plannerEvidence,plannerEvidence);
 assert.deepEqual((await call('',{...plannerList,user:'other'})).data.cases,[]);
 assert.equal((await call('',{query:'?view=archived&include=planner'})).status,404);
 for(const monthly of [[{month:'2026-12',volume:9}],[{month:'2026-10',volume:-1}], [...plannerEvidence.monthly,plannerEvidence.monthly[0]]]){
  const invalid=await send(2,{...edited.data.data,plannerEvidence:{...plannerEvidence,monthly}});
  assert.equal(invalid.status,422);
 }
 const next={...plannerEvidence,monthlyVolume:20};
 const updated=await send(2,{...edited.data.data,plannerEvidence:next});
 assert.equal(updated.status,200);
 assert.deepEqual(updated.data.plannerHistory,[{revision:2,replacedAt:updated.data.updatedAt,evidence:plannerEvidence}]);
 assert.equal((await send(2,{...edited.data.data,plannerEvidence:null})).status,409);
 const removed=await send(3,{...updated.data.data,plannerEvidence:null});
 assert.equal(removed.status,200);
 const saved=(await call(id)).data;
 assert.equal(saved.data.plannerEvidence,null);
 assert.equal((await call('',plannerList)).data.cases[0].plannerEvidence,null);
 assert.deepEqual(saved.plannerHistory.map(x=>x.revision),[3,2]);
 assert.deepEqual(saved.plannerHistory.map(x=>x.evidence),[next,plannerEvidence]);
 assert.equal((await call(id,{user:'other'})).status,404);
 assert.equal((await send(4,{...saved.data,plannerHistory:[]})).status,422);
 const archived=await call(id,{method:'PUT',body:{revision:4,archived:true}});
 assert.deepEqual(archived.data.plannerHistory,saved.plannerHistory);
 const restored=await call(id,{method:'PUT',body:{revision:5,archived:false}});
 assert.deepEqual(restored.data.plannerHistory,saved.plannerHistory);
 for(let revision=6;revision<=19;revision++){
  const written=await send(revision,{...saved.data,plannerEvidence:{...next,monthlyVolume:revision}});
  assert.equal(written.status,200);
 }
 const bounded=(await call(id)).data.plannerHistory;
 assert.equal(bounded.length,12);
 assert.deepEqual(bounded.map(x=>x.revision),Array.from({length:12},(_,i)=>19-i));
});
test('one owner decision records a sample candidate or none and goes stale when the exact case revision changes',async t=>{
 const {call,gen,db}=setup(t),first=gen(),second=gen(),draftId=gen(),endpoint='sample-decision';
 const saveCase=(id,data,revision=0,user='owner')=>call(id,{method:'PUT',user,body:{revision,data}});
 const choose=(revision,target,reason='So sánh và kiểm khe cửa.',opts={})=>call(endpoint,{method:'PUT',body:{revision,target,reason},...opts});
 assert.deepEqual((await call(endpoint)).data,{revision:0,decision:null,history:[]});
 assert.equal((await call(endpoint,{user:null})).status,401);
 assert.equal((await choose(0,null,'Ghi quyết định.',{origin:'https://other.example'})).status,403);
 assert.equal((await saveCase(first,hypothesis())).status,201);
 assert.equal((await saveCase(second,{...hypothesis(),title:'Ứng viên thứ hai'})).status,201);
 assert.equal((await saveCase(draftId,draft())).status,201);
 assert.equal((await choose(0,{id:draftId,revision:1})).data.error,'sample_target_ineligible');
 assert.equal((await choose(0,{id:first,revision:1},'person@example.com')).data.error,'invalid_sample_decision');
 assert.equal((await choose(0,{id:first,revision:1},'Ứng viên.',{user:'other'})).status,404);

 const writes=await Promise.all([choose(0,{id:first,revision:1}),choose(0,{id:second,revision:1})]);
 assert.deepEqual(writes.map(r=>r.status).sort(),[200,409]);
 const active=writes.find(r=>r.status===200).data,chosen=active.decision.target.id;
 assert.equal(active.revision,1);
 assert.equal(active.decision.status,'selected');
 assert.deepEqual((await call(endpoint,{user:'other'})).data,{revision:0,decision:null,history:[]});

 const changed=await saveCase(chosen,{...hypothesis(),title:'Cấu hình mới'},1);
 assert.equal(changed.status,200);
 const stale=(await call(endpoint)).data.decision;
 assert.equal(stale.status,'stale');
 assert.equal(stale.target.revision,1);
 assert.deepEqual(stale.current,{id:chosen,revision:2,title:'Cấu hình mới',archivedAt:null});
 assert.equal((await choose(1,{id:chosen,revision:1})).data.error,'sample_target_changed');
 const confirmed=await choose(1,{id:chosen,revision:2});
 assert.equal(confirmed.data.decision.target.title,'Cấu hình mới');
 assert.equal(confirmed.data.history[0].target.revision,1);
 assert.equal((await call(chosen,{method:'PUT',body:{revision:2,archived:true}})).status,200);
 const archived=(await call(endpoint)).data.decision;
 assert.equal(archived.status,'stale');
 assert.equal(archived.current.revision,3);
 assert.ok(archived.current.archivedAt);
 assert.equal((await choose(2,{id:chosen,revision:3})).data.error,'sample_target_changed');
 const none=await choose(2,null,'Cần nguồn hàng và kiểm thêm một phương án.');
 assert.equal(none.data.decision.status,'none');
 assert.equal(none.data.decision.target,null);
 assert.deepEqual(none.data.history.map(r=>r.revision),[2,1]);
 for(let rev=3;rev<15;rev++)assert.equal((await choose(rev,null,'Tiếp tục tìm ứng viên.')).status,200);
 assert.equal(db.prepare('SELECT COUNT(*) AS total FROM opportunity_sample_decisions').bind().first().total,12);
});
test('Owner retail comparisons preserve exact products, prices and dated observations without changing the assessment',async t=>{
 const {call,gen}=setup(t),id=gen();
 const send=(revision,data)=>call(id,{method:'PUT',body:{revision,data}});
 const {retailComparisons:empty,...legacy}=hypothesis();
 assert.deepEqual(empty,[]);
 const created=await send(0,legacy);
 assert.equal(created.status,201);
 assert.deepEqual((await call(id)).data.data.retailComparisons,[]);
 const researchQuery={query:'?include=research'};
 const retailDigest=async()=>(await call('',researchQuery)).data.cases[0].retailDigest;
 assert.equal(await retailDigest(),null);

 const first={url:'https://www.target.com/p/-/A-89910020',title:'Simplify shoe boxes',variant:'White drop-front',
  pack:12,priceUsd:26.99,date:recent,availability:'in_stock'};
 const second={...first,url:'https://www.target.com/p/-/A-90992216',title:'SONGMICS shoe boxes',variant:'Clear/white',
  priceUsd:null,availability:'unknown'};
 const targetSlug='https://www.target.com/p/simplify-set-of-12-drop-front-shoe-box-white/-/A-89910020';
 const retailComparisons=[{...first,url:targetSlug},second,{...first,date:'2026-12-02',priceUsd:0}];
 const saved=await send(1,{...legacy,retailComparisons});
 assert.equal(saved.status,200);
 assert.deepEqual(saved.data.assessment,created.data.assessment);
 assert.deepEqual((await call(id)).data.data.retailComparisons,[first,second,retailComparisons[2]]);
 assert.equal((await call(id,{user:'other'})).status,404);
 const reference=await retailDigest();
 assert.match(reference,/^[a-f0-9]{64}$/);
 assert.equal(reference,await Engine.retailComparisonDigest(saved.data.data.retailComparisons));
 assert.equal((await call('',researchQuery)).data.cases[0].retailComparisons,undefined);
 assert.equal((await call()).data.cases[0].retailDigest,undefined);
 assert.deepEqual((await call('',{...researchQuery,user:'other'})).data.cases,[]);

 const invalidRows=[
  [[first,{...first,url:targetSlug}],'duplicate_retail_comparison'],
  [[{...first,url:'https://www.target.com/c/shoe-storage'}],'invalid_retail_link'],
  [[{...first,url:first.url+'?tracking=1'}],'invalid_retail_link'],
  ...[{priceUsd:-1},{pack:1.5},{date:'9999-12-31'},{variant:'person@example.com'},{availability:'toString'},{availability:['unknown']}]
   .map(change=>[[{...first,...change}],'invalid_retail_comparison'])
 ];
 for(const [rows,error] of invalidRows){
  const result=await send(2,{...legacy,retailComparisons:rows});
  assert.equal(result.status,422);
  assert.equal(result.data.error,error);
 }
 assert.equal((await call(id)).data.revision,2);
 const amended={...legacy,title:'Revised shoe box title',retailComparisons:[...retailComparisons].reverse()};
 assert.equal((await send(2,amended)).status,200);
 assert.equal(await retailDigest(),reference);
 amended.retailComparisons[0]={...amended.retailComparisons[0],priceUsd:24};
 assert.equal((await send(3,amended)).status,200);
 assert.notEqual(await retailDigest(),reference);
 assert.equal((await send(4,{...amended,retailComparisons:[]})).status,200);
 assert.equal(await retailDigest(),null);
});
test('TikTok Shop US listings keep their exact product IDs and remain retail comparisons',async t=>{
 const {call,gen}=setup(t),id=gen();
 const url='https://shop.tiktok.com/us/pdp/chomchom-roller-pet-hair-remover-reusable-zero-power/1732066715342246712';
 const listing={url,title:'ChomChom Roller',variant:'Black · reusable roller with collection chamber',
  priceUsd:27.24,pack:1,date:recent,availability:'unknown'};
 const data={...Engine.defaults(),title:'Reusable pet hair roller'};
 const send=(revision,retailComparisons)=>call(id,{method:'PUT',body:{revision,data:{...data,retailComparisons}}});
 assert.deepEqual(Engine.retailReference(url),{url,merchant:'TikTok Shop US'});
 assert.equal(Engine.tiktokShopProductLink(url+'?tracking=1#preview','1732066715342246712'),url);
 assert.equal(Engine.retailReference(url.replace('/us/','/uk/')),null);
 assert.equal(Engine.retailReference('https://www.tiktok.com/@creator/video/7517469614079610142'),null);
 const saved=await send(0,[listing]);
 assert.equal(saved.status,201);
 assert.deepEqual((await call(id)).data.data.retailComparisons,[listing]);
 assert.deepEqual(saved.data.assessment,Engine.review(data,recent,null));
 const duplicate={...listing,url:'https://shop.tiktok.com/us/pdp/1732066715342246712'};
 assert.equal((await send(1,[listing,duplicate])).data.error,'duplicate_retail_comparison');
});
test('Supplier quotes round-trip without changing the primary quote and only compare confirmed rates for the same US delivery scope',async t=>{
 const {call,gen}=setup(t),id=gen();
 const data={...ready(),observed:null,observedNote:'',resultDate:''};
 delete data.supplierQuotes;
 const send=(revision,quotes)=>call(id,{method:'PUT',body:{revision,data:{...data,...(quotes?{supplierQuotes:quotes}:{})}}});
 const created=await send(0);
 assert.equal(created.status,201);
 assert.deepEqual(created.data.data.supplierQuotes,[]);
 const quote={quoteLabel:'Nguồn B',supplierSku:'B-35',variantSpec:'một thanh, cửa 35 mm',quoteUrl:'https://supplier.example/item/bracket',
  quoteDate:recent,zip:'02108',days:9,minOrder:1,unitPrice:5,orderShip:4.35,importCost:0,confirmed:true,
  proof:'Dự toán vận chuyển một đơn',terms:'Đổi khi lỗi trong thời hạn đã ghi trên báo giá'};
 const saved=await send(1,[quote]);
 assert.equal(saved.status,200);
 assert.deepEqual(saved.data.assessment,created.data.assessment);
 const read=(await call(id)).data.data;
 assert.deepEqual(read.supplierQuotes,[quote]);
 const [comparison]=Engine.compareSupplierQuotes(read,now);
 assert.equal(comparison.current.landedUsd,9.35);
 assert.equal(comparison.priceDifferenceUsd,-4.65);
 assert.equal(comparison.daysDifference,1);
 for(const change of [{zip:'10001'},{variantSpec:'Hai thanh'},{quoteLabel:data.quoteLabel},
  {minOrder:2},{minOrder:null},{confirmed:false},{quoteDate:'2026-10-01'},{importCost:null}]){
  const [different]=Engine.compareSupplierQuotes({...read,supplierQuotes:[{...quote,...change}]},now);
  assert.equal(different.comparable,false);
  assert.equal(different.priceDifferenceUsd,null);
 }
 for(const quotes of [[quote,quote],[{...quote,unitPrice:-1}],[{...quote,terms:'personal@example.org'}]])
  assert.equal((await send(2,quotes)).status,422);
 assert.equal((await call(id)).data.revision,2);
});
test('Discovery changes pair the same source and phrase without turning missing or shifted periods into volume deltas',()=>{
 const row={keyword:'small door towel rack',provider:'google_planner_web',platform:'google',readOn:recent,
  period:['2026-01-01','2026-11-30'],volume:0,monthly:[{month:'2026-11',volume:0}]};
 const before=Engine.discoveryEvidence({candidate:'Door towel rack',topic:'door storage',asOf:now,market:'US',focus:row.keyword,
  rows:[row,{...row,keyword:'towel rack with hooks',volume:null}, {...row,keyword:'slim towel rack'}]},now);
 const after=Engine.discoveryEvidence({...before,focus:'one hook towel rack',rows:[
  {...row,keyword:'Small door towel rack',volume:25},
  {...row,keyword:'towel rack with hooks',volume:0,period:['2026-02-01','2026-11-30']},
  {...row,keyword:'one hook towel rack',volume:null}
 ]},now);
 const diff=Engine.discoveryEvidenceChanges(before,after);
 assert.deepEqual(diff.counts,{added:1,removed:1,changed:2,unchanged:0});
 assert.equal(diff.focusChanged,true);
 assert.deepEqual(diff.changes.map(change=>[change.type,change.volumeDelta]),[['changed',25],['changed',null],['removed',null],['added',null]]);
 const shifted=Engine.discoveryEvidenceChanges(before,{...before,rows:[{...row,volume:10,period:['2026-02-01','2026-11-30']},...before.rows.slice(1)]});
 assert.equal(shifted.changes[0].volumeDelta,null);
 assert.equal(Engine.discoveryEvidenceChanges(before,{...before,topic:'wood shelves'}),null);
});
test('Owner revisions keep Discovery source and period bound to the observed keyword',async t=>{
 const {call,gen}=setup(t),id=gen();
 const source={candidate:'Door towel rack',topic:'narrow door storage',asOf:now,market:'US',focus:'small door towel rack',
  rows:[{keyword:'small door towel rack',provider:'google_planner_web',platform:'google',readOn:recent,
   period:['2026-01-01','2026-11-30'],volume:0,monthly:[{month:'2026-10',volume:0},{month:'2026-11',volume:null}]}]};
 const data=Engine.discoveryDraft({evidence:source,reference:null},now);
 const savedSource={id:'a'.repeat(64),candidateId:'door-towel-rack'};
 assert.deepEqual(Engine.readDiscoveryDraftHandoff({evidence:source,reference:null,source:savedSource},now),{draft:data,source:savedSource});
 assert.throws(()=>Engine.readDiscoveryDraftHandoff({evidence:source,reference:null,source:{...savedSource,candidateId:'../rack'}},now),/invalid_discovery_evidence/);
 const send=(revision,data)=>call(id,{method:'PUT',body:{revision,data}});
 for(const patch of [{market:'GB'},{score:100},{focus:'unrelated'},{asOf:'2026-11-14'},
  {rows:[{...source.rows[0],platform:'amazon'}]},{rows:[{...source.rows[0],provider:['google_planner_web']}]},
  {rows:[{...source.rows[0],volume:30,period:null}]}]){
  assert.equal((await send(0,{...data,discoveryEvidence:{...source,...patch}})).status,422);
 }
 const created=await send(0,data);
 assert.equal(created.status,201);
 assert.deepEqual(created.data.data.discoveryEvidence,source);
 const researchQuery={query:'?include=research'};
 const reference=(await call('',researchQuery)).data.cases[0];
 assert.match(reference.discoveryDigest,/^[a-f0-9]{64}$/);
 assert.equal(reference.discoveryDigest,await Engine.discoveryEvidenceDigest(source));
 assert.equal(reference.discoveryEvidence,undefined);
 assert.equal((await call()).data.cases[0].discoveryDigest,undefined);
 assert.deepEqual((await call('',{...researchQuery,user:'other'})).data.cases,[]);
 assert.equal(created.data.assessment.state,'research');
 const edited=await send(1,{...created.data.data,keyword:'towel storage for apartments'});
 assert.equal(edited.status,200);
 assert.equal((await call('',researchQuery)).data.cases[0].discoveryDigest,reference.discoveryDigest);
 const loaded=(await call(id)).data.data;
 assert.equal(loaded.keyword,'towel storage for apartments');
 assert.deepEqual(loaded.discoveryEvidence,source);
 const changedMonths={...source,rows:[{...source.rows[0],monthly:[{month:'2026-10',volume:4},{month:'2026-11',volume:null}]}]};
 assert.equal(Engine.compareDiscoveryEvidence(source,changedMonths),'update');
 assert.notEqual(await Engine.discoveryEvidenceDigest(source),await Engine.discoveryEvidenceDigest(changedMonths));
 for(const patch of [{monthly:[{month:'2026-12',volume:0}]},{monthly:[...source.rows[0].monthly,source.rows[0].monthly[1]]},
  {period:['2026-01-02','2026-11-30']},{provider:'dataforseo_ideas'}]){
  assert.equal((await send(2,{...loaded,discoveryEvidence:{...source,rows:[{...source.rows[0],...patch}]}})).status,422);
 }
 const refreshed={...source,rows:[{...source.rows[0],volume:24}]};
 assert.deepEqual(Engine.readDiscoveryUpdate({id,evidence:refreshed},now),{id,evidence:refreshed});
 assert.deepEqual(Engine.readDiscoveryUpdate({id,evidence:refreshed,source:savedSource},now),{id,evidence:refreshed,source:savedSource});
 assert.equal(Engine.compareDiscoveryEvidence(source,refreshed),'update');
 assert.equal(Engine.compareDiscoveryEvidence(source,{...source,asOf:'2026-12-14'}),'same');
 assert.equal(Engine.compareDiscoveryEvidence(refreshed,{...source,topic:'hostel bathroom storage'}),'different');
 assert.equal(Engine.compareDiscoveryEvidence(refreshed,{...source,asOf:'2026-12-14',rows:[{...source.rows[0],readOn:'2026-12-10'}]}),'update');
 const older={...source,asOf:'2026-12-14',rows:[{...source.rows[0],readOn:'2026-11-30'}]};
 assert.equal(Engine.compareDiscoveryEvidence(refreshed,older),'older');
 const secondary={...source.rows[0],provider:'keywordtool',platform:'amazon',readOn:'2026-12-12',period:null,volume:null};
 const multi={...refreshed,rows:[...refreshed.rows,secondary]};
 assert.equal(Engine.compareDiscoveryEvidence(multi,{...multi,rows:multi.rows.slice().reverse()}),'same');
 const mixed={...multi,rows:[{...refreshed.rows[0],readOn:now},{...secondary,readOn:'2026-12-11'}]};
 assert.equal(Engine.compareDiscoveryEvidence(multi,mixed),'older');
 const changed=await send(2,{...loaded,discoveryEvidence:refreshed});
 assert.equal(changed.status,200);
 assert.equal((await send(2,{...loaded,discoveryEvidence:source})).status,409);
 assert.deepEqual(changed.data.discoveryHistory,[{revision:2,replacedAt:changed.data.updatedAt,evidence:source}]);
 assert.equal(changed.data.data.keyword,loaded.keyword);
 assert.deepEqual(changed.data.assessment,edited.data.assessment);
 assert.equal(await send(3,{...changed.data.data,discoveryEvidence:null}).then(r=>r.status),200);
 const record=(await call(id)).data;
 assert.equal(record.data.discoveryEvidence,null);
 assert.equal((await call('',researchQuery)).data.cases[0].discoveryDigest,null);
 assert.deepEqual(record.discoveryHistory.map(entry=>entry.evidence),[refreshed,source]);
 assert.equal(record.data.discoveryHistory,undefined);
 let revision=record.revision;
 for(let volume=30;volume<38;volume++){
  const result=await send(revision,{...loaded,discoveryEvidence:{...source,rows:[{...source.rows[0],volume}]}});
  assert.equal(result.status,200);
  revision=result.data.revision;
 }
 const archive=await call(id,{method:'PUT',body:{revision,archived:true}});
 assert.equal(archive.status,200);
 assert.deepEqual(archive.data.discoveryHistory.map(entry=>entry.evidence.rows[0].volume),[36,35,34,33,32,31]);
 assert.deepEqual((await call(id)).data.discoveryHistory,archive.data.discoveryHistory);
});
test('owner list cap and history retention do not write stale or oversized data',async t=>{
 const {call,gen,db}=setup(t);const id=gen();
 assert.equal((await call(id,{method:'PUT',body:{revision:0,data:{...draft(),problem:'x'.repeat(33000)}}})).status,413);
 for(let revision=0;revision<45;revision++){
  assert.equal((await call(id,{method:'PUT',body:{revision,data:draft()}})).status,revision?200:201);
 }
 assert.equal((await call(id)).data.history.length,12);
 assert.equal((await db.prepare('SELECT count(*) AS n FROM opportunity_reviews WHERE case_id=?').bind(id).first()).n,40);
 for(let i=1;i<30;i++)assert.equal((await call(gen(),{method:'PUT',body:{revision:0,data:draft()}})).status,201);
 assert.equal((await call(gen(),{method:'PUT',body:{revision:0,data:draft()}})).data.error,'case_limit');
 assert.equal((await call()).data.cases.length,30);
});

test('Archiving records a revision and retains evidence, permits owner readback and blocks edits until restored',async t=>{
 const {call,gen,db}=setup(t),id=gen();
 const initial=await call(id,{method:'PUT',body:{revision:0,data:ready(),recordMeasurement:true}});
 assert.equal(initial.status,201);
 const archive=(revision,archived,opts={})=>call(id,{method:'PUT',body:{revision,archived},...opts});
 const original=db.prepare('SELECT snapshot FROM opportunity_cases WHERE case_id=?').bind(id).first().snapshot;
 assert.equal((await archive(1,true,{user:'other'})).status,404);
 assert.equal((await archive(1,true,{origin:null})).status,403);
 assert.equal((await archive(0,true)).status,422);
 assert.equal((await call(id,{method:'PUT',body:{revision:1,archived:true,data:ready()}})).status,422);
 const done=await archive(1,true);
 assert.equal(done.status,200);
 assert.equal(done.data.revision,2);
 assert.ok(done.data.archivedAt);
 assert.deepEqual(done.data.sampleBasis,initial.data.sampleBasis);
 assert.equal(db.prepare('SELECT snapshot FROM opportunity_cases WHERE case_id=?').bind(id).first().snapshot,original);
 assert.deepEqual((await call()).data.cases,[]);
 assert.equal((await call('',{query:'?view=archived'})).data.cases[0].id,id);
 assert.deepEqual((await call('',{query:'?view=archived',user:'other'})).data.cases,[]);
 assert.equal((await call(id,{method:'PUT',body:{revision:2,data:draft()}})).data.error,'case_archived');
 assert.equal((await archive(1,false)).data.error,'revision_conflict');
 assert.equal((await archive(2,true)).data.revision,2);
 const open=await call(id);
 assert.deepEqual(open.data.history.map(v=>v.action),['archive','save']);
 assert.deepEqual(open.data.data,initial.data.data);
 const restored=await archive(2,false);
 assert.equal(restored.status,200);
 assert.equal(restored.data.archivedAt,null);
 assert.equal(restored.data.revision,3);
 assert.equal((await call()).data.cases[0].id,id);
 assert.deepEqual((await call('',{query:'?view=archived'})).data.cases,[]);
 assert.deepEqual((await call(id)).data.history.map(v=>v.action),['restore','archive','save']);
});

test('Archived lists paginate tied timestamps and do not consume the concurrent active-case allowance',async t=>{
 const {call,gen,db}=setup(t),stored=[];
 const save=id=>call(id,{method:'PUT',body:{revision:0,data:draft()}});
 const move=(id,archived,revision)=>call(id,{method:'PUT',body:{revision,archived}});
 for(let i=0;i<32;i++){
  const id=gen();stored.push(id);
  assert.equal((await save(id)).status,201);
  assert.equal((await move(id,true,1)).status,200);
 }
 db.prepare('UPDATE opportunity_cases SET archived_at=?').bind('2026-12-13T12:00:00.000Z').run();
 const query='?view=archived';
 const first=(await call('',{query})).data;
 assert.equal(first.cases.length,30);
 assert.ok(first.next);
 const second=(await call('',{query:query+'&before='+encodeURIComponent(first.next)})).data;
 assert.deepEqual([...first.cases,...second.cases].map(row=>row.id),[...stored].reverse());
 assert.equal(second.next,null);
 assert.equal((await call('',{query:query+'&before=broken'})).data.error,'invalid_cursor');
 for(let i=0;i<29;i++)assert.equal((await save(gen())).status,201);
 const attempts=await Promise.all(stored.slice(0,2).map(id=>move(id,false,2)));
 assert.deepEqual(attempts.map(r=>r.status).sort(),[200,409]);
 assert.equal(attempts.find(r=>r.status===409).data.error,'case_limit');
 assert.equal((await call()).data.cases.length,30);
});
test('Library search spans Vietnamese titles and Planner terms through archive cursors',async t=>{
 const {call,gen,db}=setup(t),stamp='2026-12-13T12:00:00.000Z';
 const digest=async user=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(user))).toString('hex');
 const owner=await digest('owner'),other=await digest('other');
 const report=plannerReport(),[plannerEvidence]=Engine.plannerIdeas(report,report.keyword,now);
 const data={...draft(),title:'Kệ góc cho căn hộ',keyword:'storage for renters',plannerEvidence};
 const add=(key,archived,record)=>{
  const id=gen();
  db.prepare(`INSERT INTO opportunity_cases(owner_key,case_id,revision,snapshot,decision_state,write_id,updated_at,archived_at)
   VALUES (?,?,1,?,'research',?,?,?)`).bind(key,id,JSON.stringify(record),id,stamp,archived?stamp:null).run();
  return id;
 };
 const archived=add(owner,true,data);
 for(let i=0;i<95;i++)add(owner,true,draft());
 const active=add(owner,false,data);
 const privateMatch=add(other,true,data);
 const q=encodeURIComponent('Ke   GOC slim');
 const current=(await call('',{query:'?q='+q})).data;
 assert.deepEqual(current.cases.map(c=>c.id),[active]);
 assert.equal(current.cases[0].plannerKeyword,plannerEvidence.keyword);
 const archivedQuery='?view=archived&q='+q;
 const first=(await call('',{query:archivedQuery})).data;
 assert.deepEqual(first.cases,[]);
 assert.ok(first.next);
 const older=(await call('',{query:archivedQuery+'&before='+encodeURIComponent(first.next)})).data;
 assert.deepEqual(older.cases.map(c=>c.id),[archived]);
 assert.equal(older.next,null);
 assert.equal(older.cases[0].keyword,'storage for renters');
 const privateView=(await call('',{query:archivedQuery,user:'other'})).data;
 assert.deepEqual(privateView.cases.map(c=>c.id),[privateMatch]);
 const matches=Array.from({length:32},()=>add(owner,true,{...data,title:'Tủ gỗ đối chiếu'})).reverse();
 const denseQuery='?view=archived&q=tu%20go';
 const dense=(await call('',{query:denseQuery})).data;
 assert.deepEqual(dense.cases.map(c=>c.id),matches.slice(0,30));
 const rest=(await call('',{query:denseQuery+'&before='+encodeURIComponent(dense.next)})).data;
 assert.deepEqual(rest.cases.map(c=>c.id),matches.slice(30));
 assert.equal((await call('',{query:'?q=example%40test.example'})).data.error,'invalid_case_search');
 assert.equal((await call('',{query:'?q=one&q=two'})).status,404);
 assert.equal((await call('',{query:'?q=one&before=invalid'})).status,404);
});

test('Discovery finds original candidate provenance across edits, owners, and archive pages',async t=>{
 const {call,gen,db}=setup(t),id=gen(),stamp='2026-12-13T12:00:00.000Z';
 const evidence={candidate:'Door towel rack',topic:'towels in small bathrooms',market:'US',asOf:recent,focus:'door towel rack',
  rows:[{keyword:'door towel rack',provider:'keywordtool',platform:'amazon',readOn:recent,period:null,volume:null}]};
 const data={...draft(),title:'Khăn cho phòng tắm hẹp',keyword:'renter storage',discoveryEvidence:evidence};
 assert.equal((await call(id,{method:'PUT',body:{revision:0,data}})).status,201);
 const query='?candidate=Door%20towel%20rack';
 const [match]=(await call('',{query})).data.cases;
 assert.equal(match.id,id);
 assert.equal(match.discoveryTopic,evidence.topic);
 assert.equal(match.keyword,'renter storage');
 assert.equal(match.discoveryEvidence,undefined);
 assert.deepEqual((await call('',{query,user:'other'})).data.cases,[]);
 assert.deepEqual((await call('',{query:'?candidate=door%20towel'})).data.cases,[]);
 assert.equal((await call('',{query:query+'&q=renter'})).status,404);
 assert.equal((await call('',{query:'?view=all'})).status,404);
 assert.equal((await call('',{query:'?candidate=token%3Dprivate'})).status,422);
 assert.equal((await call(id,{method:'PUT',body:{revision:1,archived:true}})).status,200);
 assert.deepEqual((await call('',{query})).data.cases,[]);
 const {owner_key:owner}=db.prepare('SELECT owner_key FROM opportunity_cases WHERE case_id=?').bind(id).first();
 for(let i=0;i<35;i++){
  const key=gen();
  const record={...data,discoveryEvidence:{...evidence,candidate:i<31?'door towel rack':'door towel rack kit'}};
  db.prepare(`INSERT INTO opportunity_cases(owner_key,case_id,revision,snapshot,decision_state,write_id,updated_at,archived_at)
    VALUES(?,?,1,?,'research',?,?,?)`).bind(owner,key,JSON.stringify(record),key,stamp,stamp).run();
 }
 const archived=query+'&view=archived';
 const first=(await call('',{query:archived})).data;
 const another=gen();
 assert.equal((await call(another,{method:'PUT',body:{revision:0,data}})).status,201);
 const combined=(await call('',{query:query+'&view=all'})).data;
 assert.deepEqual(combined.cases.map(row=>row.id),[another,...first.cases.map(row=>row.id)]);
 assert.equal(combined.next,first.next);
 assert.equal(first.cases.length,30);
 assert.ok(first.cases.every(row=>row.discoveryTopic===evidence.topic&&row.archivedAt));
 const second=(await call('',{query:archived+'&before='+encodeURIComponent(first.next)})).data;
 assert.equal(second.cases.length,2);
 assert.equal(second.next,null);
 const ids=first.cases.concat(second.cases).map(row=>row.id);
 assert.equal(new Set(ids).size,32);
 assert.ok(ids.includes(id));
 assert.deepEqual((await call('',{query:archived,user:'other'})).data.cases,[]);
});

test('sample binds to the quoted supplier, SKU, spec and hypothesis but not a price-only update',()=>{
 const a=Engine.profile(ready(),now),basis=Engine.bindMeasurement(a);
 assert.equal(Engine.review(a,now).state,'sample');
 assert.equal(Engine.review({...a,offerCosts:{...a.offerCosts,orderShip:7}},now,basis).state,'organic');
 for(const changed of [{quoteLabel:'Nguồn B'},{supplierSku:'A-TWO-35'},{variantSpec:'Hai thanh, cửa 35 mm'},{hypothesis:'Khăn khô nhanh hơn móc treo'}]){
  const modified={...a,...changed};
  const held=Engine.review(modified,now,basis);
  assert.equal(held.state,'sample');assert.equal(held.passed,null);assert.equal(held.tested.sku,'A-ONE-35');
  assert.ok(held.next.includes('sampleScope'));
  assert.equal(Engine.review(modified,now,Engine.bindMeasurement(modified)).state,'organic');
 }
});
test('server requires explicit sample confirmation and does not reassign a saved result to a new claim',async t=>{
 const {call,gen}=setup(t),id=gen();
 const send=(revision,data,recordMeasurement)=>call(id,{method:'PUT',body:{revision,data,...(recordMeasurement==null?{}:{recordMeasurement})}});
 const a=ready();
 const no=await send(0,a);assert.equal(no.status,422);assert.equal(no.data.error,'measurement_confirmation_required');
 const incomplete=await send(0,{...a,supplierSku:''},true);assert.equal(incomplete.data.error,'measurement_scope_required');
 const own=await send(0,a,true);assert.equal(own.status,201);assert.equal(own.data.assessment.state,'organic');
 const price=await send(1,{...a,offerCosts:{...a.offerCosts,orderShip:7}});assert.equal(price.data.assessment.state,'organic');
 const newSku={...a,supplierSku:'B-TWO',variantSpec:'Hai thanh, bắt khác'};
 const changed=await send(2,newSku);
 assert.equal(changed.status,200);assert.equal(changed.data.assessment.state,'sample');assert.equal(changed.data.assessment.passed,null);
 assert.equal(changed.data.assessment.tested.sku,'A-ONE-35');
 const tested=await send(3,newSku,true);assert.equal(tested.data.assessment.state,'organic');
 const stored=(await call(id)).data;assert.equal(stored.assessment.tested.sku,'B-TWO');
 assert.equal(stored.history.find(e=>e.revision===1).assessment.tested.sku,'A-ONE-35');
});

test('legacy unbound organic decisions are demoted in current views, without rewriting data or history',async t=>{
 const {call,gen,db}=setup(t),id=gen();
 const owner=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('owner'))))
  .map(x=>x.toString(16).padStart(2,'0')).join('');
 const data=ready();delete data.supplierSku;delete data.variantSpec;
 const body=JSON.stringify(data);
 await db.prepare(`INSERT INTO opportunity_cases(owner_key,case_id,revision,snapshot,decision_state,write_id,updated_at)
  VALUES(?,?,1,?,'organic','legacy','2026-12-13T00:00:00Z')`).bind(owner,id,body).run();
 const list=(await call()).data.cases;
 assert.equal(list[0].state,'sample');
 const view=(await call(id)).data;
 assert.equal(view.data.observed,0);assert.equal(view.sampleBasis,null);assert.equal(view.assessment.state,'sample');
 assert.ok(view.assessment.next.includes('sampleScope'));
 assert.equal((await db.prepare('SELECT snapshot FROM opportunity_cases WHERE case_id=?').bind(id).first()).snapshot,body);
});

test('Cadia live listing cannot promote three wholesale tiers or the one-set sample to order costs',()=>{
 const d=Engine.profile(Engine.cadiaExample(),now),r=Engine.review(d,now);
 assert.equal(d.offerCosts.samplePrice,15);
 assert.deepEqual(d.offerCosts.tiers,[{min:100,unitPrice:5.9},{min:5000,unitPrice:5},{min:20000,unitPrice:3.9}]);
 assert.equal(r.offer.bulkMinimumUsd,590);
 assert.equal(r.offer.sampleTotalUsd,null);assert.equal(r.offer.landedUsd,null);assert.equal(r.economics,null);
 assert.equal(r.state,'sample');assert.ok(r.notes.includes('counter'));
 const optimistic=Engine.profile({...d,price:21.9,landed:3.9,quoteDate:recent,days:5,handling:0,fees:0,returns:0},now);
 assert.equal(Engine.review(optimistic,now).economics,null);
});
test('one-order landed requires all charges, evidence, confirmation and a US ZIP; expiration removes projection',()=>{
 const d=Engine.profile(ready(),now);
 const r=Engine.review(d,now,Engine.bindMeasurement(d));
 assert.equal(r.offer.landedUsd,14);assert.equal(r.offer.quoteZip,'02108');assert.equal(r.economics.netUsd,15);
 for(const [change,gap] of [[{orderShip:null},'offerBreakdown'],[{importCost:null},'offerBreakdown'],[{zip:''},'offerZip'],[{proof:''},'offerSource'],[{confirmed:false},'offerConfirm']]){
  const partial=Engine.profile({...d,offerCosts:{...d.offerCosts,...change}},now),result=Engine.review(partial,now,Engine.bindMeasurement(partial));
  assert.equal(result.economics,null);assert.equal(result.state,'sample');assert.ok(result.offer.gaps.includes(gap));
 }
 const zeroAllowed=Engine.profile({...d,offerCosts:{...d.offerCosts,importCost:0}},now);
 assert.equal(Engine.review(zeroAllowed,now).offer.landedUsd,13);
 const stale=Engine.review(d,'2027-01-02',Engine.bindMeasurement(d));
 assert.equal(stale.offer.state,'expired');assert.equal(stale.economics,null);assert.ok(stale.next.includes('staleQuote'));
});
test('cost schema accepts bounded tiers and rejects duplicated quantities, private references and malformed ZIP',()=>{
 const a=ready();
 for(const c of [{zip:'CA'},{zip:'12345-1234'},{proof:'call hello@example.com'},{orderShip:-1},{orderShip:1.234}])
  assert.throws(()=>Engine.profile({...a,offerCosts:{...a.offerCosts,...c}},now),/invalid_offer_cost/);
 for(const tiers of [[{min:1,unitPrice:2}],[{min:10,unitPrice:0}],[{min:10,unitPrice:1},{min:10,unitPrice:2}],[{min:10,unitPrice:1,currency:'USD'}]])
  assert.throws(()=>Engine.profile({...a,offerCosts:{...a.offerCosts,tiers}},now),/invalid_bulk_tier/);
 const {offerCosts:oldCosts,...legacy}=a;
 const imported=Engine.profile({...legacy,landed:14},now);
 assert.equal(Engine.review(imported,now,Engine.bindMeasurement(imported)).offer.legacyLandedUsd,14);
 assert.equal(Engine.review(imported,now,Engine.bindMeasurement(imported)).economics,null);
});
test('private API persists the real Cadia case and repeats the hold on readback without claiming the sample or margin',async t=>{
 const {call,gen}=setup(t),id=gen();
 const saved=await call(id,{method:'PUT',body:{revision:0,data:Engine.cadiaExample()}});
 assert.equal(saved.status,201);
 assert.equal(saved.data.assessment.offer.bulkMinimumUsd,590);
 const loaded=(await call(id)).data;
 assert.equal(loaded.data.offerCosts.samplePrice,15);
 assert.equal(loaded.assessment.economics,null);assert.equal(loaded.assessment.passed,null);
 assert.equal(loaded.history[0].assessment.offer.state,'missing');
 assert.ok(!JSON.stringify(loaded.history).includes('Nhà cung cấp'));
 assert.equal((await call()).data.cases[0].state,'sample');
});

'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const D=require('../discovery-engine.js');
const sample=require('../discovery-sample.json');
const asOf='2026-12-13',topic='pet hair on sofa';
const history=(series=[20,20,20,31,32,33])=>series.map((volume,i)=>({month:'2026-'+String(i+6).padStart(2,'0'),volume}));
const report=(rows,extra={})=>({provider:'dataforseo_ideas',runAt:asOf,market:'US',platform:'google',rows,...extra});
const key={keyword:'buy a reusable pet hair roller',monthly:history(),volume:80,cpc:1000};
const run=(options={})=>D.discover({topic,market:'US',asOf,reports:[report([key])],...options});
const common={candidateId:'pet-hair-roller',source:'QA-123',date:asOf,market:'US',verified:true};
const sold={...common,kind:'sold',source:'https://example.org/completed/abc',units:4,startDate:'2026-12-04'};
const quote={...common,kind:'quote',price:39,landed:15,fees:2,reserve:3,buffer:4,samplePassed:true,validUntil:'2027-01-01'};
const organic={...common,kind:'organic',orders:12,refunds:2,creatives:2,days:3,delivered:4,unresolved:0,contribution:61,paidOrganic:true,startDate:'2026-12-04'};
const candidate=manual=>run({manual}).candidates[0];
test('A quote preview shows the highest landed cost with at least one cent of margin',()=>{
 const assumptions={price:12.99,fees:1.20,reserve:1,buffer:0.8};
 assert.deepEqual(D.quoteEconomics(assumptions),{margin:null,costed:false,maxLanded:9.98});
 assert.deepEqual(D.quoteEconomics({...assumptions,landed:9.98}),{margin:0.01,costed:true,maxLanded:9.98});
 assert.deepEqual(D.quoteEconomics({...assumptions,landed:9.99}),{margin:0,costed:false,maxLanded:9.98});
 assert.deepEqual(D.quoteEconomics({...assumptions,reserve:0,landed:9.99}),{margin:1,costed:false,maxLanded:null});
 assert.deepEqual(D.quoteEconomics({...assumptions,price:3}),{margin:null,costed:false,maxLanded:0});
 assert.equal(D.quoteEconomics({...assumptions,fees:undefined}),null);
});
test('Social observations survive workspace restore and do not imply sales or readiness',()=>{
 const Session=require('../discovery-session.js');
 const row={...common,kind:'social',source:'https://www.tiktok.com/@demo/video/123456789?tracking=example',
  buyerSignal:'Người xem hỏi chỗ mua con lăn cho ghế vải.',demoIdea:'Quay một đường lăn trên ghế trước và sau.'};
 const base=candidate([]);
 const restored=Session.workspaceData({schema:'onelab-discovery/v1',mode:'live',market:'US',topic,selected:null,reports:[report([key])],manual:[row]});
 const reading=candidate(restored.manual);
 assert.equal(reading.signals.social.source,'https://www.tiktok.com/@demo/video/123456789');
 assert.equal(reading.signals.social.demoIdea,row.demoIdea);
 assert.equal(reading.score,base.score);
 assert.equal(reading.stage,base.stage);
 assert.equal(reading.signals.organicOrders,null);
 assert.equal(candidate([{...row,demoIdea:''}]).signals.social,undefined);
});
test('Social provenance survives restore and closed posts remain outside the shortlist',()=>{
 const Session=require('../discovery-session.js');
 const row={...common,kind:'social',source:'https://www.youtube.com/watch?v=abcdefghijk',
  buyerSignal:'Asked about delivery',demoIdea:'Show one pass on a sofa',geography:'US',publishedOn:'2026-12-09',
  searchQuery:'pet hair on fabric sofa',geographyBasis:'The post discusses US delivery',signalType:'purchase',independent:true};
 const restore=manual=>Session.normalizeWorkspace({schema:'onelab-discovery/v1',mode:'live',market:'US',topic,
  selected:null,reports:[report([key])],manual:[manual]}).manual[0];
 assert.deepEqual(restore(row),row);
 for(const status of ['deleted','restricted','unavailable']){
  const closed=restore({...row,availability:status});
  assert.equal(closed.availability,status);
  assert.equal(D.manualCheck(closed,asOf),D.socialAvailabilityIssue(status));
  assert.equal(candidate([closed]).signals.socialReview,undefined);
 }
 const foreign=restore({...row,geography:'outside_us',geographyBasis:'The public post is about shipping in Ireland'});
 assert.equal(foreign.geography,'outside_us');
 assert.match(D.manualCheck(foreign,asOf),/ngoài Mỹ/);
 assert.equal(candidate([foreign]).signals.socialReview,undefined);
 assert.throws(()=>restore({...row,publishedOn:'2026-12-14'}));
 assert.throws(()=>restore({...row,searchQuery:'person@example.org'}));
 assert.throws(()=>restore({...row,geographyBasis:'Contact @person'}));
});
test('Social shortlist counts independent evidence, collapses reposts and leaves the sales gate unchanged',()=>{
 const social={...common,kind:'social',source:'https://www.youtube.com/watch?v=abcdefghijk',
  relatedSources:['https://www.instagram.com/reel/sample'],signalType:'purchase',independent:true,
  buyerSignal:'Asked where to purchase',demoIdea:'Show one pass on a sofa'};
 const repost={...social,source:social.relatedSources[0],relatedSources:[]};
 const problem={...social,source:'https://www.tiktok.com/@another/video/123456789',relatedSources:[],signalType:'problem'};
 const demonstration={...social,source:'https://www.youtube.com/watch?v=lmnopqrstuv',relatedSources:[],signalType:'demo',independent:false};
 const first=candidate([social,repost]);
 assert.deepEqual(first.signals.socialReview,{observed:1,independent:1,purchaseSignals:1,independentDemos:0,level:1,label:'Có đầu mối'});
 assert.deepEqual(first.signals.sampleGaps,[
  'Đối chiếu ít nhất hai nguồn độc lập về cùng dạng hàng.',
  'Ghi cảnh demo đúng dạng hàng có thể quay lại bằng mẫu.',
  'Xin báo giá giao đến khách tại Mỹ còn hiệu lực.'
 ]);
 assert.equal(candidate([social,problem,{...demonstration,availability:'unavailable'},quote]).signals.socialReview.level,2);
 const missingBuyer=candidate([problem,{...demonstration,independent:true},quote]);
 assert.deepEqual(missingBuyer.signals.sampleGaps,['Ghi một dấu hiệu hỏi mua hoặc cùng vấn đề được nhắc ở hai nguồn.']);
 const ready=candidate([social,problem,demonstration,quote]);
 assert.deepEqual(ready.signals.socialReview,{observed:3,independent:2,purchaseSignals:1,independentDemos:0,level:3,label:'Đáng thử mẫu'});
 assert.deepEqual(ready.signals.sampleGaps,[]);
 assert.equal(ready.stage,candidate([quote]).stage);
 assert.equal(ready.score,candidate([quote]).score);
 const negative=candidate([social,problem,demonstration,{...quote,price:1}]);
 assert.equal(negative.signals.socialReview.level,2);
 assert.deepEqual(negative.signals.sampleGaps,['Giá hiện tại chưa còn phần dư sau phí và dự phòng.']);
 const expired=candidate([social,problem,demonstration,{...quote,validUntil:'2026-12-12'}]);
 assert.deepEqual(expired.signals.sampleGaps,['Xin báo giá giao đến khách tại Mỹ còn hiệu lực.']);
 const incident=candidate([social,problem,demonstration,quote,{...organic,unresolved:1}]);
 assert.deepEqual(incident.signals.sampleGaps,['Đối chiếu lãi thực tế hoặc xử lý sự cố đang tồn.']);
});
test('Repost groups keep notes, combine tags and count once regardless of the order of imported links',()=>{
 const Session=require('../discovery-session.js'),socialGroup='clip-0123456789abcdef0123456789abcdef';
 const base={...common,kind:'social',independent:true,buyerSignal:'Review of a real issue',demoIdea:'Check the sample against the clip'};
 const first={...base,source:'https://www.tiktok.com/@one/video/111111111',signalType:'problem',socialGroup};
 const second={...base,source:'https://www.youtube.com/watch?v=abcdefghijk',signalType:'purchase',socialGroup,
  buyerSignal:'Someone asked where to buy'};
 const third={...base,source:'https://www.instagram.com/reel/Third',signalType:'problem'};
 const bridge={...base,source:'https://www.reddit.com/comments/abc123',signalType:'demo',
  relatedSources:[second.source,third.source]};
 const snapshot=Session.normalizeWorkspace({schema:'onelab-discovery/v1',mode:'live',topic,market:'US',
  selected:common.candidateId,reports:[report([key])],manual:[first,second,third]});
 assert.equal(snapshot.manual[1].buyerSignal,second.buyerSignal);
 assert.equal(snapshot.manual[1].socialGroup,socialGroup);
 assert.equal(candidate(snapshot.manual).signals.socialReview.level,2);
 assert.equal(candidate(snapshot.manual).signals.socialReview.independent,2);
 for(const rows of [[first,second,third,bridge],[third,bridge,first,second]]){
  assert.deepEqual(candidate(rows).signals.socialReview,{observed:1,independent:1,purchaseSignals:1,independentDemos:1,level:1,label:'Có đầu mối'});
 }
 for(const inactive of [{availability:'deleted'},{availability:'restricted'},{geography:'outside_us'},
  {date:'2026-08-01'}]){
  const archive={...bridge,...inactive};
  const reviewed=candidate([first,second,third,archive,quote]);
  assert.equal(reviewed.signals.socialReview.independent,1);
  assert.equal(reviewed.signals.socialReview.level,1);
  const independent={...first,socialGroup:undefined,source:'https://www.tiktok.com/@three/video/333333333'};
  const result=candidate([second,third,independent,archive,quote]);
  assert.equal(result.signals.socialReview.level,2);
  assert.equal(result.signals.sampleDemo,undefined);
 }
 const separated={...second,independent:false};delete separated.socialGroup;
 assert.equal(candidate([first,separated]).signals.socialReview.observed,2);
 assert.equal(candidate([first,separated]).signals.socialReview.independent,1);
});
test('Several TikTok clips by one account remain separate notes but count as one independent source',()=>{
 const social={...common,kind:'social',source:'https://www.tiktok.com/@reviewer/video/123456789',
  signalType:'purchase',independent:true,buyerSignal:'Where can I order this?',demoIdea:'Try it on a fabric sofa'};
 const demo={...social,source:'https://m.tiktok.com/@Reviewer/video/987654321',signalType:'demo'};
 const replay={...social,source:'https://www.tiktok.com/@renamed/video/123456789'};
 const distinct={...social,source:'https://www.tiktok.com/@different/video/1122334455',signalType:'problem'};
 const sameAccount=candidate([social,demo,replay,quote]);
 assert.deepEqual(sameAccount.signals.socialReview,{observed:2,independent:1,purchaseSignals:1,independentDemos:1,level:1,
  creatorOverlap:1,label:'Có đầu mối'});
 assert.match(sameAccount.signals.sampleGaps[0],/cùng tài khoản TikTok/);
 assert.equal(sameAccount.signals.sampleDemo,undefined);
 const ready=candidate([distinct,replay,demo,social,quote]);
 assert.equal(ready.signals.socialReview.independent,2);
 assert.equal(ready.signals.socialReview.level,3);
 assert.equal(ready.signals.sampleDemo.source,demo.source);
 assert.equal(ready.signals.sampleCorroboration.source,distinct.source);
 const repeating=candidate([{...social,signalType:'problem'},
  {...demo,source:'https://www.instagram.com/reel/sample'},distinct,quote]);
 assert.equal(repeating.signals.socialReview.level,3);
 assert.equal(repeating.signals.sampleCorroboration.source,distinct.source);
});
test('Saved legacy links to the same post cannot add an independent source through URL aliases',()=>{
 const {normalizeWorkspace}=require('../discovery-session.js');
 const social={...common,kind:'social',independent:true,buyerSignal:'One person asked where to buy',
  demoIdea:'Show the item on a fabric sofa'};
 const sources=[
  ['https://www.facebook.com/watch?v=123456789','https://www.facebook.com/example/videos/123456789'],
  ['https://www.facebook.com/groups/petcare/posts/123456789/','https://m.facebook.com/groups/456/permalink/123456789/?tracking=1'],
  ['https://www.instagram.com/reel/abc123','https://www.instagram.com/p/abc123'],
  ['https://www.reddit.com/comments/abc123','https://old.reddit.com/r/cats/comments/abc123/test_title/xyz789/?context=3']
 ];
 for(const [purchaseUrl,demoUrl] of sources){
  const snapshot=normalizeWorkspace({schema:'onelab-discovery/v1',mode:'live',topic,market:'US',
   selected:common.candidateId,reports:[report([key])],manual:[
    {...social,source:purchaseUrl,signalType:'purchase'},
    {...social,source:demoUrl,signalType:'demo'},quote
   ]});
  assert.equal(snapshot.manual.length,3);
  if(purchaseUrl.includes('reddit.com'))assert.equal(snapshot.manual[1].source,'https://www.reddit.com/comments/abc123/_/xyz789');
  const result=candidate(snapshot.manual);
  assert.deepEqual(result.signals.socialReview,{observed:1,independent:1,purchaseSignals:1,independentDemos:1,
   level:1,label:'Có đầu mối'});
  assert.equal(result.signals.sampleDemo,undefined);
 }
});
test('A shared URL stays unverified until the reviewer records the destination post',()=>{
 const {socialShareLink}=require('../discovery-session.js');
 const source='https://vm.tiktok.com/Example123/';
 assert.deepEqual(socialShareLink(source+'?tracking=1#video'),{
  network:'TikTok',source,key:'share:vm.tiktok.com/Example123'
 });
 assert.equal(socialShareLink('https://vm.tiktok.com.example.org/Example123'),null);
 assert.equal(socialShareLink('https://payload@vm.tiktok.com/Example123'),null);
 const social={...common,kind:'social',source,signalType:'demo',independent:true,
  buyerSignal:'Demo shows the roller picking up fur',demoIdea:'Test the same motion on fabric'};
 assert.match(D.manualCheck(social,asOf),/đường dẫn đầy đủ/);
 assert.equal(candidate([social,quote]).signals.sampleDemo,undefined);
});
test('Sample shortlist keeps the three strongest eligible variants and their demo links',()=>{
 const variants=['travel case','compact case','side-loading case','zippered case','mesh pouch'].map((name,index)=>({
  id:'social-variant-'+String(index+1).padStart(32,'0'),name,parentId:common.candidateId
 }));
 const lead={provider:'social_lead',platform:'social',market:'US',topic,runAt:asOf,variants,includeTopic:false};
 const manual=variants.flatMap(({id:candidateId},index)=>{
  const social={...common,candidateId,kind:'social',buyerSignal:'Customer asks about price',demoIdea:'Show the item closing'};
  return [
   {...social,source:'https://www.youtube.com/watch?v=abcdefghijk',signalType:'purchase',independent:true},
   {...social,source:'https://www.tiktok.com/@another/video/123456789',signalType:'problem',independent:true},
   {...social,source:'https://www.instagram.com/reel/sample',signalType:'demo',independent:index===3},
   {...quote,candidateId,samplePassed:false,validUntil:index===4?'2026-12-12':quote.validUntil}
  ];
 });
 const result=run({reports:[report([key]),lead],manual});
 assert.deepEqual(result.sampleShortlist,[3,0,1].map(index=>variants[index].id));
 const selected=result.candidates.find(row=>row.id===variants[3].id);
 assert.deepEqual(selected.signals.sampleDemo,{source:'https://www.instagram.com/reel/sample',idea:'Show the item closing',date:asOf});
 assert.deepEqual(selected.signals.sampleLead,{source:'https://www.youtube.com/watch?v=abcdefghijk',note:'Customer asks about price',date:asOf});
 assert.deepEqual(selected.signals.sampleSupply,{source:quote.source,link:null,landed:15,price:39,validUntil:quote.validUntil});
 assert.equal(selected.signals.socialReview.purchaseSignals,1);
 assert.equal(selected.signals.socialReview.independentDemos,1);
 assert.equal(selected.signals.organicOrders,null);
 assert.equal(result.candidates.find(row=>row.id===variants[4].id).signals.socialReview.level,2);
});
test('Manually split variants keep their own evidence without inheriting search metrics',()=>{
 const Session=require('../discovery-session.js');
 const id='social-variant-00000000000000000000000000000001';
 const second='social-variant-00000000000000000000000000000002';
 const manual={...common,candidateId:id,kind:'social',source:'https://www.youtube.com/watch?v=abcdefghijk',
  relatedSources:['https://www.instagram.com/reel/sample'],buyerSignal:'Clip shows how the shell opens',demoIdea:'Check the hinge on the sample'};
 const variants=[{id,name:'small hard shell pet hair roller',parentId:'pet-hair-roller'},
  {id:second,name:'fabric cover pet hair roller',parentId:'pet-hair-roller'}];
 const lead={provider:'social_lead',platform:'social',market:'US',topic,runAt:asOf,rows:[],includeTopic:false,variants};
 const input={schema:'onelab-discovery/v1',mode:'live',market:'US',topic,selected:id,reports:[report([key]),lead],manual:[manual]};
 const normalized=Session.normalizeWorkspace(input);
 const restored=Session.normalizeWorkspace(JSON.parse(JSON.stringify(normalized)));
 const result=D.discover({...restored,asOf});
 assert.equal(result.candidates.length,3);
 const parent=result.candidates.find(row=>row.id==='pet-hair-roller'),split=result.candidates.find(row=>row.id===id);
 assert.equal(parent.signals.volume,80);
 assert.equal(parent.signals.social,undefined);
 assert.equal(split.variantOf,parent.id);
 assert.equal(split.signals.social.source,manual.source);
 assert.equal(split.signals.volume,null);
 assert.deepEqual(split.keywordRows,[]);
 assert.deepEqual(restored.manual[0].relatedSources,manual.relatedSources);
 assert.throws(()=>Session.normalizeWorkspace({...input,reports:[report([key]),{...lead,variants:[variants[0],{...variants[1],id}]}]}),/định dạng/);
});
test('A variant Planner snapshot keeps one exact row, including zero, only on that variant',()=>{
 const Session=require('../discovery-session.js');
 const id='social-variant-00000000000000000000000000000003',name='small hard shell pet hair roller';
 const scope={kind:'google_ads_web_ideas',market:'US',language:'en',network:'GOOGLE_SEARCH',keyword:name,period:['2026-05','2026-11']};
 const suggestion={keyword:'pet hair roller refill',monthlyVolume:600,competitionCode:null};
 const exact={keyword:name,monthlyVolume:0,competitionCode:2};
 const raw={...scope,rows:[suggestion,exact]};
 const planner=Session.variantPlannerReport(raw,name,asOf);
 assert.deepEqual(planner.rows,[exact]);
 assert.throws(()=>Session.variantPlannerReport({...raw,rows:[suggestion]},name,asOf),/trùng từ khóa/);
 assert.throws(()=>Session.variantPlannerReport({...raw,rows:[exact,exact]},name,asOf),/trùng từ khóa/);
 const lead={provider:'social_lead',platform:'social',market:'US',topic,runAt:asOf,rows:[],includeTopic:false,
  variants:[{id,name,parentId:'pet-hair-roller',planner}]};
 const input={schema:'onelab-discovery/v1',mode:'live',market:'US',topic,selected:id,reports:[report([key]),lead],manual:[]};
 const restored=Session.normalizeWorkspace(JSON.parse(JSON.stringify(input)));
 const candidates=D.discover({...restored,asOf}).candidates;
 const result=candidates.find(row=>row.id===id),parent=candidates.find(row=>row.id==='pet-hair-roller');
 assert.equal(candidates.length,2);
 assert.equal(parent.signals.volume,80);
 assert.equal(result.signals.volume,0);
 assert.equal(result.keywordRows[0].endDate,'2026-11-30');
 const destination=Session.opportunityPayload(result,topic,asOf).evidence;
 assert.equal(destination.focus,name);
 assert.equal(destination.rows[0].volume,0);
 const marketing=require('../discovery.js').marketingPayload(result,restored.reports,asOf);
 assert.deepEqual(marketing.rows.map(row=>[row.keyword,row.volume]),[[name,0]]);
 const stale=D.discover({...restored,asOf:'2027-04-01'}).candidates.find(row=>row.id===id);
 assert.equal(stale.signals.volume,null);
 const renamed={...lead,variants:[{...lead.variants[0],name:'soft shell pet hair roller'}]};
 const different=D.discover({...restored,reports:[report([key]),renamed],asOf}).candidates.find(row=>row.id===id);
 assert.equal(different.signals.volume,null);
 assert.deepEqual(different.keywordRows,[]);
 const csv=Session.variantPlannerReport({provider:'planner_csv',market:'US',platform:'google',scope:'confirmed_by_user',
  runAt:asOf,startDate:'2026-06-01',endDate:'2026-11-30',rows:[{keyword:name,volume:null,volumeRange:{lower:10,upper:100}}]},name,asOf);
 const withCsv=Session.normalizeWorkspace({...input,reports:[report([key]),{...lead,variants:[{...lead.variants[0],planner:csv}]}]});
 const ranged=D.discover({...withCsv,asOf}).candidates.find(row=>row.id===id);
 assert.equal(ranged.signals.volume,null);
 assert.deepEqual(ranged.keywordRows[0].volumeRange,{lower:10,upper:100});
 assert.deepEqual(Session.opportunityPayload(ranged,topic,asOf).evidence.rows[0].volumeRange,{lower:10,upper:100});
});
test('A CSV applies only exact variants and preserves a known reading when a newer row has no estimate',()=>{
 const Session=require('../discovery-session.js');
 const names=['hard shell roller case','mini roller case','soft roller pouch','reusable pet hair scraper'];
 const csv={provider:'planner_csv',platform:'google',market:'US',scope:'confirmed_by_user',runAt:asOf,
  startDate:'2026-06-01',endDate:'2026-11-30',rows:[
   {keyword:names[0],volume:null},{keyword:names[1],volume:0},
   {keyword:names[2],volume:null,volumeRange:{lower:10,upper:100}},
   {keyword:'other roller accessory',volume:300}
  ]};
 const previous=Session.variantPlannerReport({...csv,rows:[{keyword:names[0],volume:53}]},names[0],asOf);
 const variants=names.map((name,index)=>({id:String(index),name,...(index===0?{planner:previous}:{})}));
 const result=Session.variantPlannerCsvPlan(csv,topic,variants);
 assert.deepEqual(result.map(row=>row.status),['missing','apply','apply','unmatched']);
 assert.deepEqual(result[1].planner.rows,[{keyword:names[1],volume:0}]);
 assert.deepEqual(result[2].planner.rows,[{keyword:names[2],volume:null,volumeRange:{lower:10,upper:100}}]);
 const lateImport={...csv,endDate:'2026-10-31',rows:[{keyword:names[0],volume:70}]};
 assert.equal(Session.variantPlannerCsvPlan(lateImport,topic,variants)[0].status,'older');
 const zero={...csv,rows:[{keyword:names[0],volume:0}]};
 assert.equal(Session.variantPlannerCsvPlan(zero,topic,variants)[0].status,'apply');
});
test('Cable tray discovery keeps mounting methods and distinct constructions separate',()=>{
 const topic='under desk cable tray';
 const groups={
  'clamp-on-cable-tray':['clamp-on under desk cable tray','steel clamp mount desk cable management tray','cable tray with clamp'],
  'screw-mount-cable-tray':['screw mount under desk cable tray','screw-in cable management tray'],
  'self-adhesive-cable-tray':['self adhesive cable tray under desk','stick-on cable tray'],
  'extendable-clamp-on-cable-tray':['adjustable extendable clamp-on cable tray'],
  'fabric-clamp-on-cable-tray':['fabric clamp on under desk cable tray']
 };
 const source=report(Object.values(groups).flat().map(keyword=>({keyword,volume:1})),{keyword:topic});
 const output=D.discover({topic,asOf,reports:[source]});
 assert.deepEqual(output.candidates.map(item=>[item.id,item.keywords.length]).sort(),
  Object.entries(groups).map(([id,terms])=>[id,terms.length]).sort());
 assert.equal(D.entity('how to fit a clamp on cable tray',topic).kind,'problem');
 assert.equal(D.entity('clamp on or screw mount cable tray',topic).kind,'ambiguous');
 assert.equal(D.entity('clamp-on cable tray with screw mount',topic).kind,'problem');
 assert.equal(D.entity('clamp-on under desk cable tray',topic,1).kind,'problem');
});
test('Observed keyword.io seed separates three tangible kit variants, not questions or retailer names',()=>{
 const x=D.discover({reports:[sample],market:'US',asOf,topic:sample.topic});
 assert.deepEqual(x.candidates.map(c=>c.id).sort(),['needlepoint-bag-charm-kit','needlepoint-bookmark-kit','needlepoint-keychain-kit','needlepoint-kit']);
 assert.ok(x.candidates.every(c=>c.stage==='hypothesis'&&!c.observed&&c.signals.volume===null&&c.signals.soldUnits===null));
 assert.deepEqual(x.rejected.map(x=>x.kind).sort(),['brand','problem','problem']);
 assert.equal(D.entity('Beginner Needle Point Key Chains Kits').id,'needlepoint-keychain-kit');
 assert.equal(D.entity('Beginner bag charm needlepoint kit with instructions').id,'needlepoint-bag-charm-kit');
 assert.equal(D.entity('needlepoint bookmark').id,'needlepoint-bookmark');
});
test('Broad topic narrows to distinct physical entities with plural aliases and bounded noise handling',()=>{
 assert.equal(D.entity('best cat fur rollers for couch',topic).id,'pet-hair-roller');
 assert.equal(D.entity('dog hair removal tool',topic).id,'pet-hair-remover');
 assert.equal(D.entity('compression packing cubes for travel','carry on luggage').id,'compression-packing-cube');
 assert.equal(D.entity('organizers for drawers','storage').id,'drawer-organizer');
 assert.equal(D.entity('bathroom towel bars','slim towel rack').id,'towel-bar');
 for(const [text,kind] of [['pet hair on couch','problem'],['how to remove dog hair from sofa','problem'],['dog hair remover free pattern PDF','noise'],['ChomChom pet hair roller','brand'],['kitchen spice rack','unrelated'],['pet hair roller vs scraper','ambiguous']])assert.equal(D.entity(text,topic).kind,kind);
 assert.equal(run({reports:[]}).candidates.length,0);
});
test('Demand requires six complete consecutive months, not current partial month or a one-month spike',()=>{
 const rising=D.trend([...history().reverse(),{month:'2026-12',volume:0}],asOf);
 assert.equal(rising.status,'rising');assert.equal(rising.before,20);assert.equal(rising.after,32);assert.equal(rising.span,'2026-06 → 2026-11');
 assert.deepEqual(rising.window,history());
 assert.equal(D.trend(history([0,0,0,50,55,60]),asOf).status,'low-base');
 assert.equal(D.trend(history([10,12,10,10,10,100]),asOf).status,'spike');
 assert.equal(D.trend(history([30,30,30,20,20,20]),asOf).status,'declining');
 assert.equal(D.trend(history().slice(1),asOf).status,'gaps');
 assert.equal(D.trend(history().slice(0,5),asOf).status,'stale');
 const duplicate=D.trend([...history(),history()[0]],asOf);
 assert.equal(duplicate.status,'duplicate');
 assert.deepEqual(duplicate.window[0],{month:'2026-06',volume:null,duplicate:true});
 assert.equal(D.trend(history([10,10,10,10,null,10]),asOf).status,'gaps');
});
test('Source, date and geography must match. Incomplete windows never join across different searches',()=>{
 for(const r of [report([key],{market:'UK'}),report([key],{market:'unknown'}),report([key],{runAt:'2026-12-15'}),report([key],{runAt:'2025-12-31'}),report([key],{startDate:'2026-11-01'}),report([{...key,market:'UK'}])])assert.equal(run({reports:[r]}).candidates.length,0);
 const split=run({reports:[report([{...key,monthly:history().slice(0,3)},{...key,keyword:'pet hair roller',monthly:history().slice(3)}])]});
 assert.equal(split.candidates[0].signals.emerging,false);
 assert.equal(run({reports:[report([key],{runAt:'2026-11-10'})]}).candidates[0].signals.emerging,false);
 const variant=report([{...key,keyword:'pet hair roller',monthly:history([100,100,100,40,50,30])}]);
 const conflict=run({reports:[report([key]),variant]}).candidates[0];
 assert.equal(conflict.signals.trend.status,'conflict');
 assert.deepEqual(conflict.signals.trendReadings.map(r=>[r.keyword,r.status,r.before,r.after]),[
  [key.keyword,'rising',20,32],[variant.rows[0].keyword,'declining',100,40]
 ]);
 assert.equal(conflict.breakdown[0].points,12);
 assert.match(conflict.breakdown[0].why,/Có ước tính lượt tìm dương/);
});
test('Correlated keyword and ad signals are capped, repeated rows cannot fabricate purchases',()=>{
 const a=run().candidates[0],b=run({reports:[report([key,key]),report([key]),report([key],{provider:'keywordtool',platform:'amazon'})]}).candidates[0];
 assert.equal(a.score,25);assert.equal(b.score,a.score);assert.equal(b.signals.volume,80);assert.equal(b.keywords.length,1);
 assert.equal(a.stage,'investigate');assert.equal(b.signals.soldUnits,null);
 const sug=run({reports:[report([key],{provider:'keywordio_observation'})]}).candidates[0];
 assert.equal(sug.signals.volume,null);assert.equal(sug.signals.emerging,false);
 assert.equal(run({reports:[report([{...key,monthly:[],volume:0}])]}).candidates[0].signals.volume,0);
});
test('Planner average volume stays separate from verified monthly points and sales',()=>{
 const source={...report([{...key,monthly:[],monthlyVolume:80}],{provider:'google_planner_web',kind:'google_ads_web_ideas',
  keyword:topic,language:'en',network:'GOOGLE_SEARCH',startDate:'2026-01-01',endDate:'2026-11-30'})};
 const c=run({reports:[source]}).candidates[0];
 assert.equal(c.signals.volume,80);
 assert.equal(c.signals.emerging,false);
 assert.equal(c.signals.soldUnits,null);
 assert.equal(c.breakdown[0].points,12);
 assert.equal(c.stage,'hypothesis');
 assert.equal(c.keywordRows[0].monthly.length,0);
 const withMonths=(monthly,scope={})=>({...source,...scope,rows:[{...source.rows[0],monthly}]});
 const found=run({reports:[withMonths(key.monthly,{captureOrigin:'batch_response'})]}).candidates[0];
 assert.equal(found.signals.trend.status,'rising');
 assert.equal(found.signals.trend.captureOrigin,'batch_response');
 assert.equal(found.signals.soldUnits,null);
 assert.equal(found.stage,'investigate');
 const gaps=run({reports:[withMonths(history([20,0,null,31,32,33]))]}).candidates[0];
 assert.equal(gaps.signals.trend.status,'gaps');
 assert.deepEqual(gaps.signals.trend.window.slice(1,3),[{month:'2026-07',volume:0},{month:'2026-08',volume:null}]);
 assert.equal(gaps.keywordRows[0].monthly[1].volume,0);
 assert.equal(gaps.signals.emerging,false);
 for(const input of [
  withMonths([...key.monthly,key.monthly[0]]),
  withMonths([...key.monthly,{month:'2026-12',volume:30}]),
  withMonths(key.monthly,{startDate:'2026-06-02'}),
  withMonths(key.monthly,{endDate:'2026-06-30'})
 ]){
  const idea=run({reports:[input]}).candidates[0];
  assert.equal(idea.signals.emerging,false);
  assert.deepEqual(idea.keywordRows[0].monthly,[]);
 }
 const different=report([{...key,monthly:history([35,35,35,20,20,20])}]);
 assert.equal(run({reports:[withMonths(key.monthly),different]}).candidates[0].signals.trend.status,'conflict');
 for(const patch of [{startDate:undefined,endDate:undefined},{endDate:'2026-06-30'}]){
  const idea=run({reports:[{...source,...patch}]}).candidates[0];
  assert.equal(idea.signals.volume,null);
  assert.equal(idea.stage,'hypothesis');
 }
 assert.deepEqual(run({reports:[{...source,network:'SEARCH_PARTNERS'}]}).candidates,[]);
});
test('eBay Browse data is never ranked or exported; other authorized active listings are not sales',()=>{
 const listing={title:'pet hair roller',provider:'authorized',market:'US',authorized:true,url:'https://example.org/items/1',observedAt:asOf,currency:'USD',price:18};
 const x=run({listings:[listing,{...listing,url:listing.url+'?ref=x'},{...listing,provider:'ebay_browse'},{...listing,url:'https://www.ebay.com/itm/123'},{...listing,title:'dog hair scraper',candidateId:'pet-hair-roller'}]});
 const c=x.candidates[0];assert.equal(c.observed,true);assert.equal(c.signals.activeListings,1);assert.equal(c.signals.soldUnits,null);assert.equal(c.score,30);
 assert.doesNotMatch(JSON.stringify(x),/ebay\.com|ebay_browse/i);
 assert.equal(run({listings:[{...listing,authorized:false}]}).candidates[0].observed,false);
});
test('Self-attested gated progression never equates external units with own organic orders',()=>{
 assert.equal(candidate([sold]).stage,'sample');
 assert.equal(candidate([sold,{...quote,samplePassed:false}]).stage,'sample');
 assert.equal(candidate([sold,quote]).stage,'organic');
 assert.equal(candidate([sold,quote]).signals.margin,15);
 const pass=candidate([sold,quote,organic]);
 assert.equal(pass.stage,'validated');assert.match(pass.stageLabel,/tự khai/);
 assert.equal(pass.signals.organicOrders,10);assert.equal(pass.signals.soldUnits,4);
 assert.equal(pass.score,100);assert.equal(pass.breakdown.reduce((n,b)=>n+b.points,0),pass.score);
 assert.equal(candidate([organic,organic]).signals.organicOrders,10);
 assert.equal(candidate([sold,quote,organic,{...organic,contribution:-1}]).stage,'hold');
});
test('Attestation fails closed for market mismatches, expired quotes, bad profitability and delivery risk',()=>{
 for(const patch of [{verified:false},{units:0},{market:'CA'},{source:'javascript:alert(1)'},{startDate:'2026-12-14'}])assert.notEqual(candidate([{...sold,...patch},quote,organic]).stage,'validated');
 for(const patch of [{fees:0},{price:15},{reserve:0},{buffer:0},{samplePassed:false},{validUntil:'2026-12-12'}])assert.notEqual(candidate([sold,{...quote,...patch},organic]).stage,'validated');
 for(const patch of [{paidOrganic:false},{unresolved:1},{delivered:2},{days:2},{creatives:1},{refunds:3},{refunds:13},{contribution:48},{startDate:'2026-12-13'},{orders:10.1}])assert.notEqual(candidate([sold,quote,{...organic,...patch}]).stage,'validated');
});
test('An expired replacement cannot revive the older quote for the same source and ZIP',()=>{
 const previous={...quote,date:'2026-12-09',quoteZip:'02108'};
 const replacement={...previous,date:'2026-12-10',validUntil:'2026-12-12'};
 assert.equal(candidate([sold,previous,organic]).stage,'validated');
 assert.equal(candidate([sold,previous,replacement,organic]).stage,'sample');
 assert.equal(candidate([sold,previous,{...replacement,quoteZip:'95829'},organic]).stage,'validated');
 assert.equal(candidate([sold,previous,{...replacement,source:'Another supplier'},organic]).stage,'validated');
});


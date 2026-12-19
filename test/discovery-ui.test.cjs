'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const {validSeed,rejectionGroups,buildPlan,hostReport,plannerReport,plannerCsvReport,listingRows,marketingPayload,opportunityPayload,socialSearchLinks,readWorkspace,
 discoveryTabSnapshot,readDiscoveryTabHistory,updateDiscoveryTabHistory,readPlannerUndo,shortlistPlanner}=require('../discovery.js');
const {discover}=require('../discovery-engine.js');
const Opportunity=require('../opportunity-core.js');
const {compareWorkspaceResults}=require('../discovery-session.js');
test('sample shortlist reads only the exact Google Ads keyword and preserves ranges and zero',()=>{
 const exact={keyword:'reusable lint brush',provider:'google_planner_web',platform:'google',runAt:'2026-12-15',volume:0};
 const related={...exact,keyword:'lint brush',volume:5000};
 const range={...exact,provider:'planner_csv',runAt:'2026-12-16',volume:null,volumeRange:[10,100]};
 assert.equal(shortlistPlanner([related,exact],'Reusable Lint Brush'),exact);
 assert.equal(shortlistPlanner([exact,related,range],'reusable lint brush'),range);
 assert.equal(shortlistPlanner([related],'reusable lint brush'),undefined);
});
test('the social toolbar reuses one eligible local Discovery tab without guessing among tabs',async()=>{
 const script=readFileSync(join(__dirname,'../extensions/onelab-social/capture.mjs'),'utf8');
 const page='http://127.0.0.1:4174/discovery.html';
 const source={id:1,windowId:3,url:'https://www.youtube.com/watch?v=abcdefghijk&tracking=1'};
 const target=page+'#'+new URLSearchParams({social:'https://www.youtube.com/watch?v=abcdefghijk'});
 const receiver={id:2,url:page};
 const historical={id:3,url:page+'#workspace=a&asOf=2026-12-16'};
 const discarded={id:4,url:page,discarded:true};
 for(const [tabs,expected] of [
  [[receiver,historical,discarded],['update',2,{url:target,active:true}]],
  [[{...receiver,url:target}],['update',2,{active:true}]],
  [[receiver,{...receiver,id:5}],['create',{windowId:3,url:target}]],
  [[historical,discarded,{id:6,url:page.replace('4174','4175')}],['create',{windowId:3,url:target}]]
 ]){
  const actions=[];
  const chrome={action:{onClicked:{addListener(){}},async setBadgeText(){},async setTitle(){}},tabs:{
   async query(options){assert.equal(options.windowId,3);return tabs;},
   async update(...args){actions.push(['update',...args]);},
   async create(...args){actions.push(['create',...args]);}
  }};
  await runInNewContext(script+'\nopenSocialTab(source)',{chrome,source,URL,URLSearchParams});
  assert.deepEqual(JSON.parse(JSON.stringify(actions)),[expected]);
 }
});
test('manual social search scopes the exact variant keyword to separate public site indexes',()=>{
 const links=socialSearchLinks('small  hard shell cable organizer pouch');
 assert.equal(links.length,8);
 assert.deepEqual(links.slice(0,2).map(({url})=>[new URL(url).origin,[...new URL(url).searchParams.values()][0]]),
  [['https://www.tiktok.com','small hard shell cable organizer pouch'],['https://www.youtube.com','small hard shell cable organizer pouch']]);
 assert.deepEqual(links.slice(2).map(({url})=>{
  const search=new URL(url);
  assert.equal(search.origin,'https://www.google.com');
  return search.searchParams.get('q');
 }),['tiktok.com','youtube.com/watch','reddit.com/r/','instagram.com/reel/','facebook.com/reel/','facebook.com/groups/']
  .map(site=>'site:'+site+' small hard shell cable organizer pouch'));
 assert.deepEqual(socialSearchLinks('buyer@example.test'),[]);
});
test('Saved cable tray workspaces reopen with the candidate rules used when their evidence was recorded',()=>{
 const topic='clamp on under desk cable tray',asOf='2026-12-16';
 const legacy='social-clamp-on-under-desk-cable-tray',current='clamp-on-cable-tray';
 const report={provider:'social_lead',platform:'social',market:'US',topic,runAt:asOf,rows:[]};
 const observation={kind:'social',market:'US',verified:true,date:asOf,
  source:'https://www.reddit.com/comments/15eaml3',buyerSignal:'The desk edge is too thick for the clamp.',
  demoIdea:'Measure the edge including the rim.',signalType:'problem',independent:true};
 const base={schema:'onelab-discovery/v1',mode:'live',market:'US',topic,reports:[report]};
 for(const [id,version] of [[legacy,undefined],[current,2]]){
  const raw={...base,selected:id,manual:[{...observation,candidateId:id}],...(version?{candidateRules:version}:{})};
  const opened=readWorkspace(JSON.stringify(raw),discover,asOf);
  assert.equal(opened.chosen,id);
  assert.equal(opened.output.candidates[0].signals.social.source,observation.source);
  assert.equal(JSON.parse(discoveryTabSnapshot(opened)).candidateRules,version);
 }
});
test('Planner undo restores only when the saved replacement exactly matches the reopened report',()=>{
 const topic='towel bar',report=(runAt,volume)=>plannerReport({kind:'google_ads_web_ideas',platform:'google',market:'US',language:'en',
  network:'GOOGLE_SEARCH',keyword:topic,period:['2026-10','2026-10'],rows:[{keyword:topic,monthlyVolume:volume,competitionCode:null}]},topic,runAt);
 const previous=report('2026-12-01',0),replaced=report('2026-12-02',10);
 const record={previous,replaced,index:0,chosen:null,chosenAfter:'towel-bar',compared:[],comparedAfter:[]};
 const saved=JSON.stringify(record),workspace={mode:'live',topic,reports:[structuredClone(replaced)]};
 const restored=readPlannerUndo(saved,workspace);
 assert.deepEqual(restored,record);
 assert.equal(restored.replaced,workspace.reports[0]);
 assert.equal(readPlannerUndo(saved,{...workspace,reports:[report('2026-12-02',15)]}),null);
 assert.equal(readPlannerUndo(JSON.stringify({...record,compared:['towel-bar','towel-bar']}),workspace),null);
});
test('comparing Discovery saves identifies added, removed and changed evidence within the same niche',()=>{
 const candidate=(id,volume)=>({id,name:id,score:12,stage:'review',keywordRows:[{keyword:id,volume}]});
 const workspace=(candidates,runAt)=>({topic:'Shelf organizer',mode:'live',output:{candidates},manual:[],reports:[{provider:'google_planner_web',runAt,rows:[]}]});
 const before=workspace([candidate('stays',0),candidate('changes',0),candidate('leaves',2)],'2026-12-01');
 const after=workspace([candidate('stays',0),candidate('changes',null),candidate('appears',2)],'2026-12-02');
 const diff=compareWorkspaceResults(before,after);
 assert.deepEqual(diff.counts,{added:1,removed:1,changed:1,unchanged:1});
 assert.deepEqual(diff.candidates.map(({name,type})=>[name,type]),[['changes','changed'],['leaves','removed'],['appears','added']]);
 assert.equal(diff.candidates[0].readings[0].before.volume,0);
 assert.equal(diff.candidates[0].readings[0].after.volume,null);
 assert.equal(diff.sources[0].changed,true);
 assert.equal(compareWorkspaceResults(before,{...before,topic:'shelf organizer'}).sources[0].changed,false);
 const sameScore=(why)=>({...candidate('stays',0),breakdown:[{key:'market',label:'Giao dịch',points:20,max:20,why}]});
 const notes=compareWorkspaceResults(workspace([sameScore('First reading')],'2026-12-02'),workspace([sameScore('Second reading')],'2026-12-02'));
 assert.equal(notes.counts.changed,1);
 assert.equal(notes.candidates[0].criteria[0].after.why,'Second reading');
 assert.deepEqual(notes.candidates[0].readings,[]);
 assert.throws(()=>compareWorkspaceResults(before,{...after,topic:'towel rack'}),/different_discovery_topic/);
});
test('comparing Discovery saves exposes social edits and their shortlist impact at the same score',()=>{
 const topic='cable storage pouch organizer',id='cable-storage-pouch-organizer',date='2026-12-16';
 const post={candidateId:id,kind:'social',market:'US',verified:true,date,independent:true,
  source:'https://www.youtube.com/watch?v=abcdefghijk',buyerSignal:'Asked for the price',demoIdea:'Test the zipper',signalType:'purchase'};
 const reports=[{provider:'social_lead',platform:'social',market:'US',topic,runAt:date,rows:[]}];
 const workspace=manual=>({topic,mode:'live',reports,manual,output:discover({topic,reports,manual,asOf:date})});
 const before=workspace([post]);
 const after=workspace([{...post,availability:'restricted',buyerSignal:'Asked about price and shipping'}]);
 const diff=compareWorkspaceResults(before,after);
 assert.equal(diff.counts.changed,1);
 const [row]=diff.candidates;
 assert.equal(row.before.score,row.after.score);
 assert.equal(row.social[0].after.availability,'restricted');
 assert.equal(row.social[0].before.buyerSignal,post.buyerSignal);
 assert.equal(row.socialReview.before.independent,1);
 assert.equal(row.socialReview.after,null);
 assert.equal(compareWorkspaceResults(after,after).counts.unchanged,1);
});
test('builds exactly one auditable call per configured discovery source from one seed',()=>{
 assert.equal(validSeed(' buyer@example.com '),'');
 assert.equal(validSeed('pet hair on sofa'),'pet hair on sofa');
 const plan=buildPlan('pet hair on sofa',{google_planner_web:true,dataforseo_ideas:true,keywordtool:false});
 assert.equal(plan.length,3);assert.equal(plan.filter(x=>x.enabled).length,2);
 assert.deepEqual(plan.map(x=>x.query),[
  {provider:'google_planner_web',keyword:'pet hair on sofa'},
  {provider:'dataforseo_ideas',keyword:'pet hair on sofa'},
  {provider:'keywordtool',keyword:'pet hair on sofa',platform:'amazon',suggestionKind:'suggestions'}
 ]);
 assert.deepEqual(plan.map(x=>x.paid),[false,true,true]);
});
test('rejects differently scoped response instead of putting it into a US marketplace search',()=>{
 const job={id:'keywordtool'};
 assert.throws(()=>hostReport({provider:'keywordtool',platform:'google',rows:[]},job),/khớp/);
 const x=hostReport({provider:'keywordtool',platform:'amazon',rows:[{keyword:'reusable pet hair roller'}]},job);
 assert.equal(x.market,'US');assert.equal(x.rows.length,1);
});
test('Discovery groups rejected phrases and only offers valid new searches from keyword reports',()=>{
 const asOf='2026-12-14',topic='pet hair on sofa';
 const rows=[{keyword:topic},{keyword:'how to remove pet hair'},{keyword:'Kitchen spice rack'},
  {keyword:'pet hair roller vs scraper'},{keyword:'ChomChom pet hair roller'},{keyword:'personal@example.test'}];
 const out=discover({topic,asOf,market:'US',reports:[
  {provider:'dataforseo_ideas',market:'US',platform:'google',runAt:asOf,rows},
  {provider:'keywordtool',market:'US',platform:'amazon',runAt:asOf,rows:[{keyword:'HOW TO REMOVE PET HAIR'}]}
 ]});
 assert.deepEqual(out.candidates,[]);
 const groups=rejectionGroups(out.rejected,topic);
 assert.deepEqual(groups.map(group=>group.kind),['problem','unrelated','ambiguous','brand','noise']);
 assert.equal(groups[0].rows[0].seed,'');
 assert.equal(groups[0].rows[1].seed,'how to remove pet hair');
 assert.deepEqual(groups[0].rows[1].sources.map(source=>source.provider),['dataforseo_ideas','keywordtool']);
 assert.equal(groups[1].rows[0].seed,'Kitchen spice rack');
 assert.ok(groups.slice(2).every(group=>group.rows.every(row=>!row.seed)));
 assert.doesNotMatch(JSON.stringify(out),/personal@example\.test/);
});
test('eBay references never become keyword data and only allow eBay item URLs in USD',()=>{
 const x=listingRows({provider:'ebay_browse',rows:[
  {itemId:'one',title:'Kit',price:36,url:'https://www.ebay.com/itm/123',currency:'USD'},
  {itemId:'two',title:'Untrusted',price:8,url:'https://example.com',currency:'USD'},
  {itemId:'three',title:'GBP',price:8,url:'https://www.ebay.com/itm/456',currency:'GBP'}
 ]},'2026-12-13');
 assert.equal(x.length,1);assert.equal(x[0].price,36);
 const out=marketingPayload({keywords:['reusable pet hair roller']},[
  {provider:'keywordtool',market:'US',platform:'amazon',rows:[{keyword:'reusable pet hair roller',volume:null},{keyword:'furniture wipes',volume:50}]}
 ]);
 assert.equal(out.rows.length,1);assert.equal(Object.hasOwn(out.rows[0],'volume'),false);
 assert.doesNotMatch(JSON.stringify(out),/ebay/);
});

function snapshot(){
 const topic='pet hair on sofa',runAt='2026-12-13T10:00:00.000Z',selected='pet hair roller';
 const reports=[{provider:'dataforseo_ideas',market:'US',platform:'google',runAt,keyword:topic,rows:[
  {keyword:'reusable pet hair roller',volume:0,monthly:[{month:'2026-11',volume:null}]}
 ]}];
 const g=discover({topic,market:'US',asOf:'2026-12-14',reports});
 assert.equal(g.candidates[0].name,selected);
 const id=g.candidates[0].id;
 const manual=[{candidateId:id,market:'US',kind:'sold',date:'2026-12-13',startDate:'2026-12-05',units:3,
  source:'https://market.example/sold/roller?tracking=discard',verified:true}];
 return {schema:'onelab-discovery/v1',mode:'live',market:'US',topic,reports,manual,selected:id,
  result:{candidates:[{id,score:1000,stage:'validated'}]},listings:[{url:'https://www.ebay.com/itm/123'}]};
}

function plannerSource(){
 return {kind:'google_ads_web_ideas',market:'US',network:'GOOGLE_SEARCH',language:'en',keyword:'Pet hair on sofa',
  period:['2026-01','2026-09'],rows:[
   {keyword:'reusable pet hair roller',monthlyVolume:0,competitionCode:2},
   {keyword:'washable pet hair roller',monthlyVolume:240,competitionCode:3},
   {keyword:'pet hair scraper for couch',monthlyVolume:null,competitionCode:null}
  ]};
}

test('Keyword Planner is a scoped source that restores offline and transfers eligible volumes with their dates',()=>{
 const base=snapshot(),q=base.topic;
 const job=buildPlan(q,{google_planner_web:true})[0];
 const report=hostReport(plannerSource(),job,'2026-12-14');
 assert.deepEqual([report.provider,report.runAt,report.startDate,report.endDate],['google_planner_web','2026-12-14','2026-01-01','2026-09-30']);
 assert.equal(report.rows[2].monthlyVolume,null);
 const workspace={...base,reports:[...base.reports,report]};
 const fresh=readWorkspace(JSON.stringify(workspace),discover,'2026-12-14');
 const c=fresh.output.candidates.find(x=>x.id===fresh.chosen);
 assert.equal(c.signals.volume,240);
 assert.equal(c.signals.emerging,false);
 assert.equal(fresh.manual.length,1);
 const outbound=marketingPayload(c,fresh.reports).rows.filter(r=>r.provider===report.provider);
 assert.equal(outbound.length,2);
 assert.deepEqual(outbound.map(r=>r.volume),[0,240]);
 assert.ok(outbound.every(r=>r.market==='US'&&r.platform==='google'&&r.endDate==='2026-09-30'));
 const later=readWorkspace(JSON.stringify(workspace),discover,'2027-01-10');
 const stillFound=later.output.candidates.find(x=>x.id===later.chosen);
 assert.equal(later.reports[1].rows[1].monthlyVolume,240);
 assert.ok(marketingPayload(stillFound,later.reports).rows.filter(r=>r.provider===report.provider).every(r=>!Object.hasOwn(r,'volume')));
 for(const change of [{keyword:'travel bottle'},{language:'vi'},{network:'SEARCH_PARTNERS'},{period:['2026-02','2026-12']}]){
  assert.throws(()=>plannerReport({...plannerSource(),...change},q,'2026-12-14'));
 }
});
test('Discovery transfers only the selected candidate reports and opens any public sales source as a raw lead',()=>{
 const base=snapshot(),asOf='2026-12-14',raw=plannerSource();
 const monthly=[{month:'2026-08',volume:0},{month:'2026-09',volume:null}];
 raw.rows[0].monthly=monthly;
 const report=plannerReport({...raw,captureOrigin:Opportunity.plannerBatchOrigin},base.topic,asOf);
 const entry=readWorkspace(JSON.stringify({...base,reports:[...base.reports,report]}),discover,asOf);
 const c=entry.output.candidates.find(x=>x.id===entry.chosen);
 const payload=opportunityPayload(c,base.topic,asOf,{url:entry.manual[0].source,date:entry.manual[0].date});
 assert.equal(payload.evidence.candidate,'pet hair roller');
 assert.equal(payload.evidence.rows.length,3);
 assert.ok(payload.evidence.rows.every(r=>r.keyword.includes('roller')));
 assert.ok(payload.evidence.rows.some(r=>r.provider==='google_planner_web'&&r.volume===0));
 assert.deepEqual(payload.evidence.rows.find(r=>r.provider==='google_planner_web'&&r.volume===0).monthly,monthly);
 assert.ok(payload.evidence.rows.filter(r=>r.provider==='google_planner_web').every(r=>r.captureOrigin===Opportunity.plannerBatchOrigin));
 assert.ok(marketingPayload(c,entry.reports).rows.some(r=>r.provider==='google_planner_web'&&r.note.includes('Phạm vi do người nhập báo cáo Batch xác nhận')));
 const tab=discoveryTabSnapshot({...entry,chosen:c.id});
 assert.equal(readWorkspace(tab,discover,asOf).reports[1].captureOrigin,Opportunity.plannerBatchOrigin);
 assert.equal(Object.hasOwn(payload.evidence,'score'),false);
 const draft=Opportunity.discoveryDraft(payload,asOf);
 assert.equal(draft.keyword,payload.evidence.focus);
 assert.equal(draft.observations[0].kind,'signal');
 assert.equal(draft.observations[0].url,'https://market.example/sold/roller');
 assert.equal(draft.observed,null);
 assert.equal(draft.offerCosts.confirmed,false);
 assert.equal(Opportunity.review(draft,asOf).state,'research');
 const bad={...payload,reference:{...payload.reference,url:'https://market.example/sold/roller?token=hidden'}};
 assert.throws(()=>Opportunity.discoveryDraft(bad,asOf),/invalid_discovery_evidence/);
 const mismatched=payload.evidence.rows.map(r=>({...r,captureOrigin:Opportunity.plannerBatchOrigin}));
 assert.throws(()=>Opportunity.discoveryEvidence({...payload.evidence,rows:mismatched},asOf),/invalid_discovery_evidence/);
 const trendRow=c.keywordRows.find(r=>r.provider==='google_planner_web'&&r.monthly.length);
 const padding=Array.from({length:12},(_,index)=>({...c.keywordRows[0],keyword:'pet hair roller model '+index}));
 const extended={...c,signals:{trend:{keyword:trendRow.keyword,provider:trendRow.provider}},keywordRows:[...padding,trendRow]};
 const selected=opportunityPayload(extended,base.topic,asOf).evidence.rows;
 assert.equal(selected.length,Opportunity.discoveryRowLimit);
 assert.deepEqual(selected.at(-1).monthly,monthly);
});

test('scoped Planner CSV restores, preserves ranges and zero, and never treats old or unconfirmed volume as fresh',()=>{
 const {topic}=snapshot(),asOf='2026-12-14',volumeRange={lower:100,upper:1000};
 const input={provider:'planner_csv',market:'US',platform:'google',scope:'confirmed_by_user',runAt:asOf,startDate:'2026-01-01',endDate:'2026-11-30',rows:[
  {keyword:'washable pet hair roller',volume:null,volumeRange},
  {keyword:'reusable pet hair roller',volume:0},
  {keyword:'pet hair scraper for couch',volume:null}
 ]};
 const report=plannerCsvReport(input,topic);
 const workspace=JSON.stringify({...snapshot(),reports:[report],manual:[]});
 const session=readWorkspace(workspace,discover,asOf),candidate=session.output.candidates.find(row=>row.name==='pet hair roller');
 assert.equal(candidate.signals.volume,0);
 assert.deepEqual(candidate.keywordRows[1].volumeRange,volumeRange);
 const payload=opportunityPayload(candidate,topic,asOf);
 const evidence=Opportunity.discoveryDraft(payload,asOf).discoveryEvidence;
 assert.equal(evidence.rows[0].period[1],input.endDate);
 assert.deepEqual(evidence.rows[1].volumeRange,volumeRange);
 const rows=evidence.rows.map(row=>row.volumeRange?{...row,volumeRange:{...row.volumeRange,upper:500}}:row);
 assert.equal(Opportunity.compareDiscoveryEvidence(evidence,{...evidence,rows}),'update');
 assert.deepEqual(marketingPayload(candidate,session.reports).rows.find(row=>row.volumeRange).volumeRange,volumeRange);
 const late=readWorkspace(workspace,discover,'2027-03-01').output.candidates.find(row=>row.name===candidate.name);
 assert.ok(late.keywordRows.every(row=>row.volume===null&&!row.volumeRange));
 for(const altered of [{scope:'unknown'},{endDate:'2027-01-01'},{rows:[input.rows[0],input.rows[0]]},
  {rows:[{...input.rows[0],volume:42}]}])assert.throws(()=>plannerCsvReport({...input,...altered},topic));
 assert.equal(discover({topic,asOf,reports:[{...report,scope:'unknown'}]}).candidates.length,0);
});

test('a Discovery export restores the selected candidate and raw evidence, recomputes stages, and omits transient listings',()=>{
 const raw=snapshot();
 const restored=readWorkspace(JSON.stringify(raw),discover,'2026-12-14');
 assert.equal(restored.chosen,raw.selected);
 assert.equal(restored.output.candidates[0].signals.volume,0);
 assert.equal(restored.output.candidates[0].signals.soldUnits,3);
 assert.equal(restored.output.candidates[0].signals.activeListings,0);
 assert.equal(restored.manual[0].source,'https://market.example/sold/roller');
 assert.notEqual(restored.output.candidates[0].stage,'validated');
 const stale=readWorkspace(JSON.stringify(raw),discover,'2027-04-13');
 assert.equal(stale.chosen,null);
 assert.deepEqual(stale.output.candidates,[]);
 assert.equal(stale.reports.length,1);
 assert.equal(stale.manual.length,1);
});

test('Discovery tab saves normalized evidence without storing results, listing lookups, or provider metadata',()=>{
 const raw=snapshot(),report=plannerReport(plannerSource(),raw.topic,'2026-12-14');
 const text=discoveryTabSnapshot({...raw,chosen:raw.selected,
  reports:[{...raw.reports[0],privateMetadata:'do-not-save'},report],
  runLog:[{result:'do-not-save'}],ebay:{rows:raw.listings},approved:true});
 const saved=JSON.parse(text);
 assert.deepEqual(Object.keys(saved).sort(),['manual','market','mode','reports','schema','selected','topic']);
 assert.doesNotMatch(text,/do-not-save|tracking|ebay/);
 assert.equal(saved.reports[1].rows[0].monthlyVolume,0);
 const restored=readWorkspace(text,discover,'2026-12-14');
 assert.equal(restored.chosen,raw.selected);
 assert.equal(restored.output.candidates[0].signals.soldUnits,3);
 assert.equal(restored.output.candidates[0].signals.activeListings,0);
 assert.deepEqual(readWorkspace(text,discover,'2027-04-13').output.candidates,[]);
});

test('Discovery restores comparison choices in the order selected and drops candidates that expire',()=>{
 const raw=snapshot();
 raw.reports[0].rows.push({keyword:'pet hair scraper for couch',volume:19});
 const {output}=readWorkspace(JSON.stringify(raw),discover,'2026-12-14');
 const compared=output.candidates.map(c=>c.id).reverse();
 assert.equal(compared.length,2);
 const text=discoveryTabSnapshot({...raw,chosen:raw.selected,compared});
 assert.deepEqual(readWorkspace(text,discover,'2026-12-14').compared,compared);
 assert.deepEqual(readWorkspace(text,discover,'2027-04-13').compared,[]);
 assert.throws(()=>readWorkspace(JSON.stringify({...raw,compared:[compared[0],compared[0]]}),discover,'2026-12-14'));
});

test('Discovery tab history migrates a single snapshot and keeps recent niches within its limit',()=>{
 const raw=snapshot(),when='2026-12-14T12:00:00.000Z';
 let entries=readDiscoveryTabHistory(JSON.stringify(raw));
 assert.equal(entries[0].savedAt,null);
 assert.equal(entries[0].snapshot.selected,raw.selected);
 assert.equal(entries[0].snapshot.manual[0].source,'https://market.example/sold/roller');
 const fromTopic=topic=>({...raw,topic,chosen:raw.selected,reports:raw.reports.map(report=>({...report,keyword:topic}))});
 const initial=updateDiscoveryTabHistory(entries,fromTopic('cabinet storage'),when);
 entries=readDiscoveryTabHistory(initial.text);
 assert.deepEqual(entries.map(entry=>entry.snapshot.topic),['cabinet storage',raw.topic]);
 assert.equal(entries[1].savedAt,null);
 for(const topic of ['drawer storage','under sink storage','shoe storage','bathroom storage','closet storage']){
  const stored=updateDiscoveryTabHistory(entries,fromTopic(topic),when);
  entries=readDiscoveryTabHistory(stored.text);
 }
 assert.deepEqual(entries.map(entry=>entry.snapshot.topic),
  ['closet storage','bathroom storage','shoe storage','under sink storage','drawer storage']);
 const newest=updateDiscoveryTabHistory(entries,fromTopic('bathroom STORAGE'),when);
 assert.equal(newest.entries.length,5);
 assert.equal(newest.entries[0].snapshot.topic,'bathroom STORAGE');
 assert.equal(newest.pruned,0);
 assert.equal(updateDiscoveryTabHistory(newest.entries,fromTopic('bathroom STORAGE'),when).text,null);
 assert.doesNotMatch(newest.text,/ebay|tracking|validated/);
 const corrupt=JSON.parse(newest.text);
 corrupt.entries.push(corrupt.entries[0]);
 assert.throws(()=>readDiscoveryTabHistory(JSON.stringify(corrupt)));
});

test('a Discovery restore rejects mismatched sources and identification data, and observations cannot acquire metrics',()=>{
 const raw=snapshot();
 for(const patch of [{market:'GB'},{platform:'amazon'},{keyword:'another seed'}]){
  assert.throws(()=>readWorkspace(JSON.stringify({...raw,reports:[{...raw.reports[0],...patch}]}),discover,'2026-12-14'));
 }
 assert.throws(()=>readWorkspace(JSON.stringify({...raw,manual:[{...raw.manual[0],source:'https://user:secret@market.example/sold/roller'}]}),discover,'2026-12-14'));
 const sample=require('../discovery-sample.json');
 const report={...sample,rows:sample.rows.map(row=>({...row,volume:999}))};
 const restored=readWorkspace(JSON.stringify({...raw,topic:sample.topic,mode:'sample',reports:[report],manual:[]}),discover,'2026-12-14');
 assert.ok(restored.output.candidates.length>0);
 assert.ok(restored.output.candidates.every(c=>c.signals.volume===null));
 assert.ok(restored.reports[0].rows.every(row=>!Object.hasOwn(row,'volume')));
});

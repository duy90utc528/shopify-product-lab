'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {normalize,normalizePlanner,imported,importPlannerBatch,exportRows,keywordSession,readKeywordSession,plannerIdeaForRow,plannerDiscoveryForReport,metric,intent,csvText,monthlyShift,comparePlannerMonths,plannerComparisonCsv,summarizePlannerMonths}=require('../keyword-lab.js');
const Opportunity=require('../opportunity-core.js');
const {parseCSV}=require('../core.js');
const when='2026-12-13T05:00:03Z';
test('query intent is explicit and plain short generic keywords stay unclassified',()=>{
 assert.equal(intent('what is needlepoint'),'solve');assert.equal(intent('buy beginner needlepoint kit'),'buy');
 assert.equal(intent('needlepoint vs embroidery'),'compare');assert.equal(intent('needlepoint kit'),'unknown');
});
test('normalizes source-specific meanings, preserves legitimate zeros and nulls',()=>{
 const r=normalize({provider:'dataforseo_ideas',rows:[{keyword:'needlepoint kit',volume:0,cpc:null,competition:'LOW',monthly:[{month:'2026-11',volume:0}]}],runAt:when,costUsd:0},'dataforseo_ideas');
 assert.equal(r.market,'US');assert.equal(r.rows[0].volume,0);assert.equal(r.rows[0].cpc,null);assert.equal(r.rows[0].monthly[0].volume,0);
 assert.equal(r.costUsd,0);assert.equal(metric(-1),null);assert.throws(()=>normalize({provider:'gsc',rows:[]},'dataforseo_ideas'));
});
const plannerScope={market:'US',language:'en',network:'GOOGLE_SEARCH'};
const keyword='slim towel rack';
test('monthly comparison CSV preserves dates and provenance, typed differences, missing months and safe text',()=>{
 const keyword='=test formula',runAt='2026-12-14T11:00:00.000Z',startDate='2026-09-01',endDate='2026-11-30';
 const entry=(id,volumes)=>({
  report:{reportId:id,provider:'google_planner_web',market:'US',platform:'google',runAt,startDate,endDate,keyword:'towel rack',
   ...(id==='first'?{captureOrigin:Opportunity.plannerBatchOrigin}:{})},
  row:{keyword,plannerMatch:'suggestion',monthly:volumes.map((volume,i)=>({month:'2026-'+String(9+i).padStart(2,'0'),volume}))}
 });
 const a=entry('first',[4,0,null]),b=entry('second',[0,2,5]);
 const read=text=>{
  const [keys,...rows]=parseCSV(text);
  return rows.map(row=>Object.fromEntries(keys.map((key,i)=>[key,row[i]])));
 };
 const csv=plannerComparisonCsv(a,b),[september,october,november]=read(csv);
 assert.equal(csv[0],'\uFEFF');
 assert.deepEqual([september.month,september.estimated_searches_a,september.estimated_searches_b,september.difference_b_minus_a],
  ['2026-09','4','0','-4']);
 assert.equal(october.difference_b_minus_a,'2');
 assert.equal(november.estimated_searches_a,'');
 assert.equal(november.difference_b_minus_a,'');
 assert.deepEqual([november.keyword_a,november.query_a,november.read_date_utc_a,november.period_end_a,november.capture_origin_a,november.report_id_b],
  ["'=test formula",'towel rack','2026-12-14','2026-11-30','batch_response','second']);
 assert.equal(read(plannerComparisonCsv(a,{...b,row:{...b.row,keyword:'another towel rack'}}))[0].difference_b_minus_a,'');
 assert.equal(plannerComparisonCsv(a,{...b,row:{...b.row,monthly:[{month:'2026-08',volume:10}]}}),null);
});
test('the home Planner history reopens only bounded, validated reports with their original date and selection',()=>{
 const today='2026-12-13',receivedAt=today+'T08:00:00.000Z';
 const report={...plannerScope,kind:'google_ads_web_ideas',keyword,period:['2026-11','2026-11'],
  rows:[{keyword,monthlyVolume:0,competitionCode:null,monthly:[{month:'2026-11',volume:0}]}]};
 const capture=Opportunity.plannerDiscoveryHandoff(report,today,today);
 const reading={capture,receivedAt};
 const recent={reports:[reading,reading],selected:1};
 assert.deepEqual(Opportunity.readPlannerRecent(JSON.stringify(recent),today),recent);
 assert.equal(Opportunity.plannerHandoffKeyword(capture.report,keyword.toUpperCase()),keyword);
 assert.equal(Opportunity.plannerHandoffKeyword(capture.report),null);
 assert.throws(()=>Opportunity.plannerHandoffKeyword(capture.report,'another keyword'),/invalid_planner_evidence/);
 assert.throws(()=>Opportunity.readPlannerDiscoveryHandoff({...capture,focusKeyword:keyword},today),/invalid_planner_evidence/);
 for(const change of [{selected:2},{reports:Array(7).fill(reading)},
  {reports:[{...reading,receivedAt:'2026-12-12T08:00:00.000Z'}]},
  {reports:[{...reading,cookie:'outside-contract'}]}]){
  assert.throws(()=>Opportunity.readPlannerRecent(JSON.stringify({...recent,...change}),today),/invalid_planner_evidence/);
 }
});
test('home Planner compares the nearest earlier reading of the exact query with at least one paired month',()=>{
 const today='2026-12-13',make=(readOn,volume,query=keyword,month='2026-10')=>{
  const report={...plannerScope,kind:'google_ads_web_ideas',keyword:query,period:[month,month],
   rows:[{keyword:query,monthlyVolume:volume,competitionCode:null,monthly:[{month,volume}]}]};
  return {capture:Opportunity.plannerDiscoveryHandoff(report,readOn,today),receivedAt:readOn+'T08:00:00.000Z'};
 };
 const earlier=make('2026-12-09',0),later=make(today,30);
 const stack=[later,make('2026-12-12',3,'different product'),make('2026-12-11',null),
  make('2026-12-10',8,keyword,'2026-11'),earlier,make('2026-12-08',20)];
 assert.deepEqual(Opportunity.plannerRecentComparison(stack,0),{earlier,later});
 assert.deepEqual(Opportunity.readPlannerWorkbenchComparison({earlier,later},today),{earlier,later});
 assert.equal(Opportunity.plannerRecentComparison(stack,1),null);
 assert.throws(()=>Opportunity.readPlannerWorkbenchComparison({earlier:later,later:earlier},today),/invalid_planner_evidence/);
 assert.throws(()=>Opportunity.readPlannerWorkbenchComparison({earlier:stack[3],later},today),/invalid_planner_evidence/);
});
test('home Planner dates an imported Batch by its original reading, and requires two known times for same-day comparisons',()=>{
 const today='2026-12-14',readOn='2026-12-12',receivedAt=today+'T10:00:00.000Z';
 const report={...plannerScope,kind:'google_ads_web_ideas',keyword,period:['2026-11','2026-11'],
  rows:[{keyword,monthlyVolume:0,competitionCode:null,monthly:[{month:'2026-11',volume:0}]}]};
 const imported={capture:Opportunity.plannerDiscoveryHandoff({...report,captureOrigin:Opportunity.plannerBatchOrigin},readOn,today),receivedAt};
 const onSameDay={capture:Opportunity.plannerDiscoveryHandoff(report,readOn,today),receivedAt:readOn+'T08:00:00.000Z'};
 const current={capture:Opportunity.plannerDiscoveryHandoff(report,today,today),receivedAt:today+'T08:00:00.000Z'};
 assert.deepEqual(Opportunity.readPlannerRecent(JSON.stringify({reports:[imported],selected:0}),today).reports[0],imported);
 assert.deepEqual(Opportunity.readPlannerWorkbenchComparison({earlier:imported,later:current},today),{earlier:imported,later:current});
 assert.throws(()=>Opportunity.readPlannerWorkbenchComparison({earlier:onSameDay,later:imported},today),/invalid_planner_evidence/);
 assert.throws(()=>Opportunity.readPlannerWorkbench({...imported,receivedAt:'2026-12-11T10:00:00.000Z'},today),/invalid_planner_evidence/);
 assert.throws(()=>Opportunity.readPlannerWorkbench({...imported,receivedAt:'2026-12-15T10:00:00.000Z'},today),/invalid_planner_evidence/);
});
test('saved Planner comparison includes only shared terms with paired months and carries the selected term to Keyword Lab',()=>{
 const today='2026-12-14',query='closet organizer';
 const capture=(readOn,rows)=>Opportunity.plannerDiscoveryHandoff({kind:'google_ads_web_ideas',...plannerScope,keyword:query,
  captureOrigin:Opportunity.plannerBatchOrigin,period:['2026-09','2026-11'],rows},readOn,today);
 const row=(keyword,values)=>({keyword,monthlyVolume:null,competitionCode:null,
  monthly:values.map((volume,i)=>({month:'2026-'+String(9+i).padStart(2,'0'),volume}))});
 const old={capture:capture('2026-12-04',[row(query,[0,12,null]),row('Closet shelf baskets',[7,0,null]),row('small closets',[12,null,null])]),
  receivedAt:today+'T18:00:00.000Z'};
 const now={capture:capture(today,[row('closet shelf baskets',[10,15,5]),row(query,[4,null,0]),row('small closets',[null,8,null])]),
  receivedAt:today+'T08:00:00.000Z'};
 const {earlier,later,terms}=Opportunity.compareSavedPlannerReports(now,old,today);
 assert.deepEqual([earlier,later],[old,now]);
 assert.deepEqual(terms.map(({keyword,paired})=>[keyword,paired]),[[query,1],['closet shelf baskets',2]]);
 assert.deepEqual(terms[0].rows.map(point=>[point.left,point.right]),[[0,4],[12,null],[null,0]]);
 assert.deepEqual(terms[1].rows.map(point=>[point.left,point.right]),[[7,10],[0,15],[null,5]]);
 const shifted={...now,capture:{...now.capture,report:{...now.capture.report,period:['2026-08','2026-11'],rows:[
  {...row(query,[4,null,0]),monthly:[{month:'2026-08',volume:5},...row(query,[4,null,0]).monthly]}
 ]}}};
 const [expanded]=Opportunity.compareSavedPlannerReports(old,shifted,today).terms;
 assert.equal(expanded.paired,1);
 assert.equal(expanded.rows[0].month,'2026-09');
 assert.deepEqual(expanded.observed.map(({month,left,right})=>[month,left,right]),[
  ['2026-08',null,5],['2026-09',0,4],['2026-10',12,null],['2026-11',null,0]
 ]);
 const related={...now,capture:capture(today,[row('closet shelf baskets',[10,15,5])])};
 assert.deepEqual(Opportunity.compareSavedPlannerReports(old,related,today).terms,[terms[1]]);
 const handoff={earlier:old,later:related,keyword:'closet shelf baskets'};
 assert.deepEqual(Opportunity.readPlannerWorkbenchComparison(handoff,today),handoff);
 assert.throws(()=>Opportunity.readPlannerWorkbenchComparison({earlier:old,later:related},today),/invalid_planner_evidence/);
 assert.throws(()=>Opportunity.readPlannerWorkbenchComparison({...handoff,later:now,keyword:'small closets'},today),/invalid_planner_evidence/);
 assert.throws(()=>Opportunity.readPlannerWorkbenchComparison({...handoff,keyword:12},today),/invalid_planner_evidence/);
 const unrelated={...now,capture:capture(today,[row('wire closet basket',[4,null,0])])};
 const disjoint={...now,capture:capture(today,[row(query,[null,null,0])])};
 const sameDay={...now,capture:capture('2026-12-04',[row(query,[5,6,null])])};
 assert.throws(()=>Opportunity.compareSavedPlannerReports(old,unrelated,today),/planner_pair_series_required/);
 assert.throws(()=>Opportunity.compareSavedPlannerReports(old,disjoint,today),/planner_pair_no_overlap/);
 assert.throws(()=>Opportunity.compareSavedPlannerReports(old,sameDay,today),/planner_pair_order_required/);
});
test('a local Batch response requires scope and date and keeps zero, missing volume and original periods',()=>{
 const rows=[{'1':keyword,'1000':0,'1001':1,'1021':[0,null,12]},
  {'1':'door towel rack','1021':[null,2,null]},{'1':'private@example.test','1000':300}];
 const rpc={'1':{'3':{'1':0}}}, axis=[9,10,11].map(month=>({'2':{'1':2026,'2':month}}));
 const table={...rpc,'2':{'1':rows},'3':{'2':axis}};
 const chart={...rpc,'2':{'2':axis}};
 const captured=(t=table,c=chart)=>")]}'\n"+JSON.stringify({'2':[JSON.stringify(t),JSON.stringify(c)]});
 const day='2026-12-14',report=importPlannerBatch('\uFEFF'+captured(),keyword,day,true,day);
 assert.deepEqual(report.rows.map(r=>[r.keyword,r.volume,r.monthly.map(m=>m.volume)]),[
  [keyword,0,[0,null,12]],['door towel rack',null,[null,2,null]]
 ]);
 assert.deepEqual([report.startDate,report.endDate],['2026-09-01','2026-11-30']);
 assert.equal(report.runAt,'2026-12-14T00:00:00.000Z');
 const archived=keywordSession([report],[],{reportId:report.reportId,filter:'',intent:'',group:''},when);
 const [restored]=readKeywordSession(JSON.stringify(archived)).reports;
 assert.deepEqual(restored.limits,report.limits);
 assert.equal(restored.captureOrigin,Opportunity.plannerBatchOrigin);
 assert.equal(plannerIdeaForRow(restored,0,day).captureOrigin,Opportunity.plannerBatchOrigin);
 assert.equal(plannerDiscoveryForReport(restored,day).report.captureOrigin,Opportunity.plannerBatchOrigin);
 delete archived.reports[0].captureOrigin;
 archived.reports[0].limits=archived.reports[0].limits.map(note=>
  note.replace('Đọc từ Batch Response.','Đọc từ tệp Batch Response.'));
 const [legacy]=readKeywordSession(JSON.stringify(archived)).reports;
 assert.equal(legacy.captureOrigin,Opportunity.plannerBatchOrigin);
 assert.deepEqual(legacy.limits,report.limits);
 archived.reports[0].captureOrigin='live';
 assert.throws(()=>readKeywordSession(JSON.stringify(archived)),/sai định dạng/);
 assert.match(exportRows([{report,row:report.rows[0]}],when).rows[0].note,/Phạm vi do người nhập báo cáo Batch xác nhận/);
 assert.deepEqual(importPlannerBatch(captured(table,{...chart,'2':{'2':axis.slice(1)}}),keyword,day,true,day).rows.map(r=>r.monthly),[[],[]]);
 const transient={'1':{'3':{'1':14}}};
 assert.deepEqual(importPlannerBatch(captured(table,transient),keyword,day,true,day).rows[0].monthly,report.rows[0].monthly);
 assert.throws(()=>importPlannerBatch(captured(transient,chart),keyword,day,true,day),/tạm thời không khả dụng/);
 assert.throws(()=>importPlannerBatch(captured(),keyword,day,false,day),/xác nhận phạm vi/);
 assert.throws(()=>importPlannerBatch(captured(),keyword,'2026-11-30',true,day),/kỳ đo/);
 assert.throws(()=>importPlannerBatch("curl 'https://ads.google.com/'",keyword,day,true,day),/Response/);
 assert.throws(()=>importPlannerBatch(captured(table,{'1':{'3':{'1':1}}}),keyword,day,true,day),/không đọc được/);
 assert.throws(()=>importPlannerBatch(captured({'1':{'3':{'1':16}}},chart),keyword,day,true,day),/phiên Google bị từ chối/);
 assert.throws(()=>importPlannerBatch(captured()+'ắ'.repeat(200000),keyword,day,true,day),/512 KB/);
});
test('Planner month comparison aligns equal calendar months, keeps zero and leaves gaps visible',()=>{
 const left={report:{provider:'google_planner_web',market:'US',platform:'google',runAt:when},row:{monthly:[
  {month:'2026-08',volume:90},{month:'2026-09',volume:0},{month:'2026-11',volume:15}]}};
 const right={report:{...left.report,provider:'google_planner'},row:{monthly:[
  {month:'2026-09',volume:20},{month:'2026-10',volume:4},{month:'2026-11',volume:null},{month:'2026-12',volume:120}]}};
 assert.deepEqual(comparePlannerMonths(left,right),[
  {month:'2026-09',left:0,right:20},{month:'2026-10',left:null,right:4},{month:'2026-11',left:15,right:null}]);
 assert.deepEqual(comparePlannerMonths(left,{...right,report:{...right.report,market:'unknown'}}),[]);
 assert.deepEqual(comparePlannerMonths(left,{...right,report:{...right.report,provider:'gsc'}}),[]);
 assert.deepEqual(comparePlannerMonths(left,{...right,row:{monthly:[{month:'2026-04',volume:10}]}}),[]);
});
test('Planner averages use shared observations and shifts use the same six contiguous months',()=>{
 const rows=Array.from({length:6},(_,i)=>({month:'2026-0'+(i+1),left:i<3?10:30,right:i<3?20:10}));
 const summary=summarizePlannerMonths(rows);
 assert.equal(summary.paired,6);
 assert.deepEqual(summary.averages,{left:20,right:15});
 assert.deepEqual(summary.shifts,{left:{ratio:2,span:'2026-01 → 2026-06'},right:{ratio:-0.5,span:'2026-01 → 2026-06'}});
 const partial=rows.map((row,i)=>i===0?{...row,left:0}:i===5?{...row,right:null}:row);
 assert.deepEqual(summarizePlannerMonths(partial),{paired:5,averages:{left:16,right:16},shifts:{left:null,right:null}});
 const lowBase=summarizePlannerMonths(rows.map((row,i)=>i<3?{...row,right:0}:row));
 assert.equal(lowBase.shifts.right,null);
 assert.equal(lowBase.shifts.left.ratio,2);
 assert.deepEqual(summarizePlannerMonths(rows.slice(0,2)),{paired:2,averages:null,shifts:{left:null,right:null}});
 const discontinuous=rows.map((row,i)=>i===5?{...row,month:'2026-07'}:row);
 assert.deepEqual(summarizePlannerMonths(discontinuous).shifts,{left:null,right:null});
});
test('Keyword Planner Ideas preserve the reported period, suggestion relation and genuine zero',()=>{
 const raw={...plannerScope,kind:'google_ads_web_ideas',keyword,period:['2026-02','2026-11'],
  rows:[{keyword,monthlyVolume:0,competitionCode:2},{keyword:'door towel rack',monthlyVolume:null,competitionCode:null}]};
 const r=normalizePlanner(raw,'google_planner_web',keyword,when);
 assert.equal(r.startDate,'2026-02-01');
 assert.equal(r.endDate,'2026-11-30');
 assert.equal(r.platform,'google');
 assert.equal(r.rows[0].plannerMatch,'seed');
 assert.equal(r.rows[0].competition,'2');
 assert.equal(r.rows[1].plannerMatch,'suggestion');
 assert.equal(r.rows[0].monthly.length,0);
 const out=exportRows(r.rows.map(row=>({report:r,row})),when);
 assert.equal(out.rows[0].volume,0);
 assert.equal(out.rows[0].runAt,new Date(when).toISOString());
 assert.equal(out.rows[0].endDate,'2026-11-30');
 assert.match(out.rows[1].note,/Gợi ý liên quan/);
 assert.equal(Object.hasOwn(out.rows[1],'volume'),false);
 assert.equal(Object.hasOwn(out.rows[0],'cpc'),false);
 assert.throws(()=>normalizePlanner({...raw,keyword:'other term'},'google_planner_web',keyword,when),/sai từ khóa/);
 assert.throws(()=>normalizePlanner({...raw,market:'CA'},'google_planner_web',keyword,when),/phạm vi/);
});
test('Historical Planner uses completed months for comparisons without inventing an average reporting period',()=>{
 const monthData=[10,10,10,20,20,20,100].map((searches,i)=>({month:'2026-'+String(i+6).padStart(2,'0'),searches}));
 const raw={...plannerScope,kind:'google_ads_historical',keyword,runAt:when,status:'reported',match:'close_variant',
  averageMonthly:0,months:monthData};
 const r=normalizePlanner(raw,'google_planner',keyword);
 assert.equal(r.startDate,null);
 assert.equal(r.endDate,null);
 assert.equal(r.rows[0].plannerMatch,'close_variant');
 assert.equal(r.rows[0].volume,0);
 assert.equal(monthlyShift(r.rows[0].monthly,'2026-12').span,'2026-06 → 2026-11');
 assert.equal(monthlyShift(r.rows[0].monthly,'2027-02'),null);
 assert.match(exportRows([{report:r,row:r.rows[0]}],when).rows[0].note,/Gộp biến thể gần/);
 const missing=normalizePlanner({...raw,status:'not_reported',match:'none',averageMonthly:null,months:[]},'google_planner',keyword);
 assert.equal(missing.rows[0].volume,null);
 assert.equal(missing.rows[0].plannerMatch,'not_reported');
 assert.throws(()=>normalizePlanner({...raw,months:[...monthData,monthData[0]]},'google_planner',keyword),/sai dữ liệu/);
 assert.throws(()=>normalizePlanner({...raw,network:'SEARCH_PARTNERS'},'google_planner',keyword),/phạm vi/);
});
test('Planner CSV does not convert bid range to CPC or unknown volume to zero',()=>{
 const r=imported('Report title\nUS region\nKeyword,Currency,Avg. monthly searches,Competition,Top of page bid (low range)\nneedlepoint kit,USD,"1,300",HIGH,2.55\nneedlepoint charm,USD,100–1K,LOW,1.32\nNeedlepoint KIT,USD,9,LOW,3.99','planner_csv',true);
 assert.equal(r.market,'US');assert.equal(r.rows.length,2);assert.equal(r.rows[0].volume,1300);assert.equal(r.rows[0].cpc,null);assert.equal(r.rows[1].volume,null);
 assert.ok(r.limits.some(s=>s.includes('1 từ khóa trùng')));
});
test('Planner TSV with unquoted thousands commas parses; import geo is not inferred',()=>{
 const r=imported('Keyword\tCurrency\tAvg. monthly searches\nnail kit, basic\tUSD\t1,300\n','planner_csv',false);
 assert.equal(r.rows[0].volume,1300);assert.equal(r.rows[0].keyword,'nail kit, basic');assert.equal(r.market,'unknown');
});
test('Search Console CSV preserves fraction and exports website counts, not market volume',()=>{
 const r=imported('Top queries,Clicks,Impressions,CTR,Position\nhow to needlepoint,12,102,11.76%,4.3\nsecretperson@example.com,2,20,10%,2','gsc_csv',true);
 assert.equal(r.rows[0].ctr,.1176);assert.equal(r.rows.length,1);
 const out=exportRows([{report:r,row:r.rows[0]},{report:r,row:r.rows[0]}],when);
 assert.equal(out.schema,'onelab-keywords/v1');assert.equal(out.rows.length,1);assert.equal(out.rows[0].clicks,12);assert.equal(Object.hasOwn(out.rows[0],'volume'),false);
 assert.match(out.rows[0].note,/chỉ của website/);
});
test('YouTube rows never enter export and untrusted video IDs are dropped',()=>{
 const yt=normalize({provider:'youtube',rows:[{videoId:'yX18ApkFtFU',title:'A research video'},{videoId:'javascript:alert(1)',title:'none'}]},'youtube');
 assert.equal(yt.rows.length,1);assert.deepEqual(exportRows([{report:yt,row:yt.rows[0]}]).rows,[]);
});
test('unsupported encodings and inputs fail closed',()=>{
 assert.throws(()=>csvText(new Uint8Array([195,40]).buffer),/UTF/);
 assert.throws(()=>imported('Item,Avg. monthly searches\nhello,1','planner_csv'),/cột/);
});
test('Keyword Tool CSV locates the actual platform, unknown CPC currency stays unknown',()=>{
 const r=imported('Keyword,Search Volume,Trend,CPC,Competition\nneedlepoint bag charm kit,320,12,0.65,Low\nbeginner gift,0,3,,','keywordtool_csv',true,'amazon');
 assert.equal(r.market,'US');assert.equal(r.platform,'amazon');assert.equal(r.rows[0].volume,320);
 assert.equal(r.rows[0].currency,'');
 const v=exportRows([{report:r,row:r.rows[0]}],when).rows[0];
 assert.match(v.note,/Amazon/);assert.doesNotMatch(v.note,/USD/);
 assert.equal(r.rows[1].volume,0);
});
test('long-tail groups and trend comparisons do not fill missing months',()=>{
 const {cluster}=require('../keyword-lab.js');
 assert.equal(cluster('how to make a needlepoint bag charm'),'question');
 assert.equal(cluster('needlepoint kit for beginners'),'context');
 assert.equal(cluster('best needlepoint gift kit'),'compare');
 const rows=[10,10,10,20,20,20].map((volume,i)=>({month:'2026-'+String(i+3).padStart(2,'0'),volume}));
 assert.equal(monthlyShift(rows).ratio,1);
 assert.equal(monthlyShift(rows.map((x,i)=>i===2?{...x,volume:null}:x)),null);
 assert.equal(monthlyShift(rows.map((x,i)=>i===0?{...x,month:'2026-01'}:x)),null);
});
test('Keyword.io autocomplete lists keep demand unknown; terms and provenance survive handoff',()=>{
 const r=imported('Keyword,Search volume\nneedlepoint kit for friends,123\nNeedlepoint Kit for Friends,456\nhow to finish a bag charm,789','keywordio_csv',true,'youtube');
 assert.equal(r.rows.length,2);assert.equal(r.rows[0].volume,null);assert.equal(r.rows[0].cluster,'context');assert.equal(r.platform,'youtube');
 const e=exportRows([{report:r,row:r.rows[0]}],when).rows[0];assert.match(e.note,/YouTube.*gợi ý/);assert.equal(Object.hasOwn(e,'volume'),false);
 assert.equal(imported('beginner needlepoint kit\nneedlepoint bag charm','keywordio_csv').rows.length,2);
});
test('same keyword in different reports retains market and period in both selection orders',()=>{
 const make=(us,startDate,endDate,v)=>imported('Keyword,Avg. monthly searches\nbeginner needlepoint kit,'+v,'planner_csv',us,'',{startDate,endDate});
 const a=make(true,'2026-01-01','2026-06-30','320');
 const b=make(false,'2026-01-01','2026-06-30','90');
 const c=make(true,'2026-07-01','2026-11-30','100–1K');
 const one=report=>({report,row:report.rows[0]});
 for(const chosen of [[a,b,c,a],[c,b,a,b]]){
  const out=exportRows(chosen.map(one),when);
  assert.equal(out.rows.length,3);
  assert.equal(out.rows.find(x=>x.reportId===a.reportId).volume,320);
  assert.equal(out.rows.find(x=>x.reportId===b.reportId).market,'unknown');
  assert.equal(out.rows.find(x=>x.reportId===b.reportId).volume,90);
  const band=out.rows.find(x=>x.reportId===c.reportId);
  assert.equal(band.startDate,'2026-07-01');
  assert.equal(band.endDate,'2026-11-30');
  assert.deepEqual(band.volumeRange,{lower:100,upper:1000});
  assert.equal(Object.hasOwn(band,'volume'),false);
 }
 const missing=make(true,'','','—');
 assert.equal(missing.rows[0].volume,null);
 assert.equal(missing.rows[0].volumeRange,null);
 assert.throws(()=>make(true,'2026-02-29','2026-06-30','100'),/ngày/);
});
test('A keyword session restores report identity, unknown and ranged metrics, prior selections and the active view',()=>{
 const report=normalizePlanner({...plannerScope,kind:'google_ads_web_ideas',keyword,period:['2026-01','2026-11'],
  rows:[{keyword,monthlyVolume:0,competitionCode:1,monthly:[{month:'2026-10',volume:0},{month:'2026-11',volume:null}]},
   {keyword:'towel rail',monthlyVolume:null,competitionCode:null}]},'google_planner_web',keyword,when);
 const range=imported('Keyword,Avg. monthly searches\n'+keyword+',100–1K','planner_csv',true,'',{startDate:'2026-01-01',endDate:'2026-11-30'});
 const site=imported('Top queries,Clicks,Impressions,CTR,Position\n'+keyword+',2,18,11.11%,3.4','gsc_csv',true);
 const videos=normalize({provider:'youtube',rows:[{videoId:'yX18ApkFtFU',title:'A research video'}]},'youtube');
 const selected=[{reportId:range.reportId,index:0},{reportId:report.reportId,index:0},{reportId:site.reportId,index:0}];
 const view={reportId:range.reportId,filter:'slim towel',intent:'unknown',group:'seed'};
 const data=keywordSession([{...report,id:'local-only'},videos,range,site],selected,view,when);
 const opened=readKeywordSession('\uFEFF'+JSON.stringify(data));
 assert.deepEqual(opened,{reports:[report,range,site],selected,view});
 assert.deepEqual(opened.reports[0].rows[0].monthly,[{month:'2026-10',volume:0},{month:'2026-11',volume:null}]);
 const invalid=JSON.parse(JSON.stringify(data));invalid.reports[0].rows[0].monthly[1].month='2026-12';
 assert.throws(()=>readKeywordSession(JSON.stringify(invalid)),/sai định dạng/);
 assert.equal(opened.reports[0].rows[1].volume,null);
 assert.equal(opened.reports[1].rows[0].volumeRange.upper,1000);
 assert.equal(opened.reports[2].rows[0].clicks,2);
 const restoredPlanner=opened.reports[0];
 const today='2026-12-14';
 assert.deepEqual(plannerIdeaForRow(restoredPlanner,0,today),{...plannerScope,kind:'google_ads_web_ideas',query:keyword,keyword,
  readOn:'2026-12-13',period:['2026-01','2026-11'],monthlyVolume:0,competitionCode:1,
  monthly:[{month:'2026-10',volume:0},{month:'2026-11',volume:null}]});
 assert.deepEqual(plannerIdeaForRow(restoredPlanner,1,today),{...plannerScope,kind:'google_ads_web_ideas',query:keyword,keyword:'towel rail',
  readOn:'2026-12-13',period:['2026-01','2026-11'],monthlyVolume:null,competitionCode:null});
 assert.equal(plannerIdeaForRow({...restoredPlanner,endDate:'2026-11-15'},0,today),null);
 assert.equal(plannerIdeaForRow(restoredPlanner,0,'2026-12-12'),null);
 assert.equal(plannerIdeaForRow(opened.reports[1],0,today),null);
 const handoff=plannerDiscoveryForReport(restoredPlanner,today);
 assert.deepEqual(handoff,{readOn:'2026-12-13',report:{...plannerScope,kind:'google_ads_web_ideas',keyword,period:['2026-01','2026-11'],
  rows:[{keyword,monthlyVolume:0,competitionCode:1,monthly:[{month:'2026-10',volume:0},{month:'2026-11',volume:null}]},
   {keyword:'towel rail',monthlyVolume:null,competitionCode:null}]}});
 assert.deepEqual(Opportunity.readPlannerDiscoveryHandoff(handoff,today),handoff);
 assert.throws(()=>Opportunity.readPlannerDiscoveryHandoff(handoff,'2026-12-12'),/invalid_planner_evidence/);
 assert.throws(()=>Opportunity.readPlannerDiscoveryHandoff({...handoff,report:{...handoff.report,market:'CA'}},today),/invalid_planner_evidence/);
 assert.equal(plannerDiscoveryForReport(opened.reports[1],today),null);
 assert.equal(plannerDiscoveryForReport({...restoredPlanner,rows:'not an array'},today),null);
 assert.doesNotMatch(JSON.stringify(data),/yX18ApkFtFU|local-only/);
 const fallback=keywordSession([videos,report],[],{...view,reportId:videos.reportId},when);
 assert.deepEqual(fallback.view,{reportId:report.reportId,filter:'',intent:'',group:''});
 assert.throws(()=>keywordSession([videos],[],view,when),/Chưa có báo cáo từ khóa/);
});
test('Keyword Lab restores both comparison positions by stable report ID and keeps its open state',()=>{
 const idea=()=>normalizePlanner({...plannerScope,kind:'google_ads_web_ideas',keyword,period:['2026-10','2026-11'],
  rows:[{keyword,monthlyVolume:0,competitionCode:null,monthly:[{month:'2026-10',volume:0}]}]},'google_planner_web',keyword,when);
 const early=idea(),late=idea(),foreign=imported('Keyword,Avg. monthly searches\n'+keyword+',60','planner_csv',true);
 const ref=report=>({reportId:report.reportId,index:0});
 const selected=[ref(early),ref(late),ref(foreign)];
 const monthComparison={left:ref(late),right:ref(early),open:false};
 const view={reportId:early.reportId,filter:'',intent:'',group:'',monthComparison};
 const file=keywordSession([late,foreign,early],selected,view,when);
 assert.deepEqual(readKeywordSession(JSON.stringify(file)).view,view);
 for(const change of [{open:true},{left:ref(foreign)},{left:ref(early)},{right:{reportId:early.reportId,index:1}}]){
  const invalid=structuredClone(file);
  Object.assign(invalid.view.monthComparison,change);
  if(change.open)assert.equal(readKeywordSession(JSON.stringify(invalid)).view.monthComparison.open,true);
  else assert.throws(()=>readKeywordSession(JSON.stringify(invalid)),/sai định dạng/);
 }
 const unselected={...file,selected:[ref(early),ref(foreign)]};
 assert.throws(()=>readKeywordSession(JSON.stringify(unselected)),/sai định dạng/);
});
test('A keyword session rejects fabricated report scope, unsafe fields and invalid selection before restore',()=>{
 const report=imported('Keyword,Avg. monthly searches\n'+keyword+',100–1K','planner_csv',true);
 const view={reportId:report.reportId,filter:'',intent:'',group:''},s={reportId:report.reportId,index:0};
 const valid=keywordSession([report],[s],view,when);
 const change=[
  file=>{file.selected.push(s);},
  file=>{file.selected[0].index=4;},
  file=>{file.view.reportId='another-report';},
  file=>{file.reports[0].market='CA';},
  file=>{file.reports[0].privateKey='fake';},
  file=>{file.reports[0].rows[0].keyword='person@example.com';},
  file=>{file.reports[0].rows[0].volume=0;},
  file=>{file.reports.push(file.reports[0]);},
 ];
 for(const mutate of change){
  const file=structuredClone(valid);mutate(file);
  assert.throws(()=>readKeywordSession(JSON.stringify(file)),/sai định dạng/);
 }
 assert.throws(()=>readKeywordSession(JSON.stringify(exportRows([{report,row:report.rows[0]}],when))),/sai định dạng/);
});

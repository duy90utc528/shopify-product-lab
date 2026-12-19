'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require('../core');
const product=()=>L.demoState().products[0];
test('USD unit margin, desired CAC and adverse scenario are distinct',()=>{
 const p=product();
 assert.deepEqual(L.calc(p.costs),{revenue:39,cost:18,cm:21,goal:14,stress:9,margin:21/39});
 assert.equal(L.calc(L.draftProduct().costs).margin,null);
 assert.equal(L.calc({...p.costs,discount:12}).revenue,27);
});
test('No sessions or new buyers is unknown, not a zero rate',()=>{
 const a=L.aggregate([]);assert.equal(a.cac,null);assert.equal(a.p100,null);assert.equal(a.cvr,null);
 assert.equal(L.aggregate([{...product().metrics[1],refunds:10,spend:6}]).profit,2);
 assert.equal(L.aggregate(product().metrics).profit,147);
});
test('Comparing reporting periods distinguishes missed days from explicit zero and suppresses conflicted deltas',()=>{
 const template={...product().metrics[0],creative:'total',spend:0,content:0,refunds:0};
 const previous=[
  {...template,date:'2026-12-01',sessions:20,orders:2,revenue:30,cost:10},
  {...template,date:'2026-12-02',sessions:0,orders:0,revenue:0,cost:0}
 ];
 const current=[
  {...template,date:'2026-12-03',sessions:20,orders:4,revenue:50,refunds:5,cost:30},
  {...template,date:'2026-12-04',sessions:0,orders:0,revenue:0,cost:0}
 ];
 const compare=(after,before)=>L.compareMetricPeriods(L.reconcileMetrics(after),L.reconcileMetrics(before),2);
 const full=compare(current,previous);
 assert.equal(full.complete,true);
 assert.deepEqual(full.delta,{net:15,profit:-5,orders:2,cvr:.1});
 const partial=compare(current,previous.slice(0,1));
 assert.equal(partial.before.days,1);
 assert.equal(partial.before.totals.net,30);
 assert.equal(partial.delta,null);
 const conflict=compare(current,[...previous,{...previous[0],creative:'a1h1v1',sessions:21}]);
 assert.equal(conflict.before.conflict,true);
 assert.equal(conflict.delta,null);
 const zero=compare(current,previous.map(row=>({...row,sessions:0,orders:0,revenue:0,cost:0})));
 assert.deepEqual(zero.delta,{net:45,profit:15,orders:4,cvr:null});
});
test('Sales reconciliation keeps daily gaps, respects rollups and uses separate financial totals',()=>{
 const template=product().metrics[0];
 const metric=(date,creative,orders,revenue,refunds,cost)=>({...template,date,creative,orders,revenue,refunds,cost,content:2});
 const metrics=[
  metric('2026-12-05','total',2,60,15,20),metric('2026-12-05','a1h1v1',3,45,0,10),
  metric('2026-12-06','unknown',1,40,0,15),metric('2026-12-09','unknown',4,120,0,20)
 ];
 const orders=[
  {date:'2026-12-04',paid:40,refunded:0},
  {date:'2026-12-05',paid:35,refunded:35},{date:'2026-12-05',paid:0,refunded:0},
  {date:'2026-12-07',paid:0,refunded:0},{date:'2026-12-09',paid:99,refunded:0}
 ];
 const result=L.reconcileSalesPeriod(metrics,orders,'2026-12-04','2026-12-07');
 assert.deepEqual(result.dates.map(({date,reported,paid,conflict})=>({date,reported,paid,conflict})),[
  {date:'2026-12-07',reported:null,paid:0,conflict:false},
  {date:'2026-12-06',reported:1,paid:null,conflict:false},
  {date:'2026-12-05',reported:2,paid:1,conflict:true},
  {date:'2026-12-04',reported:null,paid:1,conflict:false}
 ]);
 assert.deepEqual(result.operations,{orders:4,paidCount:2,collected:75,refunded:35});
 assert.equal(result.marketing.orders,3);
 assert.equal(result.marketing.net,85);
 assert.equal(result.marketing.profit,46);
 const [columns,...rows]=L.parseCSV(L.salesPeriodCsv('-RACK','2026-12-04','2026-12-07',result.dates));
 const exported=rows.map(row=>Object.fromEntries(columns.map((key,i)=>[key,row[i]])));
 const [unpaid,missingLedger,conflicted]=exported;
 assert.equal(unpaid.sku,"'-RACK");
 assert.equal(unpaid.period_start,'2026-12-04');
 assert.equal(unpaid.period_end,'2026-12-07');
 assert.deepEqual([unpaid.marketing_orders,unpaid.ledger_paid_orders,unpaid.issues],['','0','missing_marketing']);
 assert.deepEqual([missingLedger.marketing_orders,missingLedger.ledger_paid_orders,missingLedger.order_difference,missingLedger.issues],
  ['1','','','missing_ledger']);
 assert.deepEqual([conflicted.marketing_orders,conflicted.ledger_paid_orders,conflicted.order_difference,conflicted.issues],
  ['2','1','1','rollup_conflict|order_mismatch']);
 assert.deepEqual([conflicted.marketing_gross_usd,conflicted.marketing_contribution_usd,conflicted.ledger_collected_usd,
  conflicted.ledger_refunded_usd,conflicted.ledger_net_usd],['60','23','35','35','0']);
 assert.deepEqual(L.reconcileSalesPeriod(metrics,orders,'2026-12-08','2026-12-08'),{dates:[],marketing:null,operations:null});
});
test('Organic clip reconciliation compares campaign and ledger separately and keeps unknown orders',()=>{
 const p=product(),date='2026-12-05';
 const [original,repost]=p.posts;
 repost.repostOf=original.id;
 const metric=(creative,orders)=>({...p.metrics[0],date,creative,orders,sessions:orders,cart:orders,checkout:orders,
  customers:0,refundOrders:0,revenue:39*orders,cost:0,content:0,spend:0});
 p.metrics=[metric('total',5),metric(original.id,2),metric(repost.id,1),metric('unknown',1)];
 const order={date,qty:1,paid:39,refunded:0,status:'Đã giao'};
 p.orders=[
  {...order,ref:'a',orderSource:'organic',organicChannel:'tiktok',organicClip:original.id},
  {...order,ref:'b',orderSource:'organic',organicChannel:'tiktok',organicClip:repost.id,refunded:39},
  {...order,ref:'c'},
  {...order,ref:'d',orderSource:'other'},
  {...order,ref:'e',paid:0},
  {...order,ref:'f',date:'2026-12-04'}
 ];
 const result=L.reconcileOrganicClips(p,date,date);
 assert.deepEqual([result.paid,result.unknown,result.other,result.unallocated,result.conflicts],[4,1,1,2,0]);
 const [first,second,unknown]=result.rows;
 assert.deepEqual([first.creative,first.marketing.orders,first.ledger.paidCount,first.ledger.delivered],[original.id,2,1,1]);
 assert.deepEqual([second.original,second.marketing.orders,second.ledger.paidCount,second.ledger.delivered],[original.id,1,1,0]);
 assert.equal(unknown.ledger,null);
 assert.equal(L.reconcileOrganicClips({...p,metrics:[...p.metrics,metric(p.posts[2].id,4)]},date,date).unallocated,null);
});
test('Organic angle comparison credits reposts to the original angle and excludes unsupported CSV detail',()=>{
 const p=product(),date='2026-12-05';
 const original=p.posts[0],repost=p.posts[4],comparison=p.posts[5];
 function publish(post,channel,postedOn){
  Object.assign(post,{channel,date:postedOn,hook:'Watch this',demo:'Show the sample',status:'Đã đăng',link:'https://example.com/'+post.id});
 }
 publish(original,'tiktok','2026-12-01');
 publish(repost,'instagram','2026-12-02');
 publish(comparison,'instagram','2026-12-02');
 repost.repostOf=original.id;
 const metric=(creative,channel,orders,refundOrders=0)=>({...p.metrics[0],date,creative,channel,medium:'organic',orders,refundOrders,
  sessions:orders*10,cart:orders,checkout:orders,customers:0,revenue:40*orders,refunds:40*refundOrders,cost:10*orders,content:0,spend:0});
 p.metrics=[metric(original.id,'tiktok',2),metric(repost.id,'instagram',3,1),metric(comparison.id,'instagram',1),
  metric(p.posts[6].id,'instagram',2),metric(comparison.id,'tiktok',1),metric('unknown','instagram',1)];
 p.orders=[{ref:'a',date,paid:40,refunded:0,status:'Đã giao',orderSource:'organic',organicChannel:'instagram',organicClip:repost.id}];
 const result=L.reconcileOrganicClips(p,date,date);
 assert.deepEqual(result.angleRows.map(row=>[row.channel,row.angleIndex,row.marketing.orders,row.marketing.refundOrders,row.marketing.p100,row.ledger?.delivered]),[
  ['instagram',0,3,1,166.67,1],['instagram',1,1,0,300,undefined],['tiktok',0,2,0,300,undefined]
 ]);
 assert.equal(result.excludedAngleRows,2);
 assert.equal(result.unallocated,1);
 const [header,...records]=L.parseCSV(L.organicPeriodCsv(p,date,date,result));
 const at=name=>header.indexOf(name);
 assert.ok(records.every(row=>row.length===header.length));
 const angleRow=records.find(row=>row[at('row_type')]==='angle'&&row[at('channel')]==='instagram'&&row[at('angle')]==='A1');
 assert.equal(angleRow[at('marketing_net_orders')],'2');
 assert.equal(angleRow[at('ledger_delivered_with_payment')],'1');
 const clipRow=records.find(row=>row[at('clip')]===repost.id);
 assert.equal(clipRow[at('original_clip')],original.id);
 assert.equal(records[0][at('marketing_rows_excluded_from_angles')],'2');
 const conflicted=L.reconcileOrganicClips({...p,metrics:[...p.metrics,metric('total','tiktok',1)]},date,date);
 assert.equal(conflicted.conflicts,1);
 assert.equal(conflicted.excludedAngleRows,3);
 assert.deepEqual(conflicted.angleRows.map(row=>row.channel),['instagram','instagram']);
 assert.ok(conflicted.rows.some(row=>row.channel==='tiktok'&&row.creative===original.id));
});
test('Importing the same Shopify order keeps its reviewed organic source and delivery status',()=>{
 const p=product(),clip=p.posts[0],date='2026-12-05';
 p.orders=[{ref:'S-0123456789abcdef',date,qty:1,due:'',status:'Đã giao',paid:39,refunded:0,note:'',
  orderSource:'organic',organicChannel:'reels',organicClip:clip.id}];
 const snapshot={schema:'shopify-ops/v1',currency:'USD',orders:[{ref:p.orders[0].ref,date,qty:1,sku:p.sku,paid:39,refunded:4,
  financialStatus:'PARTIALLY_REFUNDED',fulfillmentStatus:'FULFILLED',returnStatus:'NO_RETURN',cancelled:false}]};
 const first=L.previewShopOrders(snapshot,p),row=first.next[0];
 assert.equal(first.next.length,1);
 assert.deepEqual([row.orderSource,row.organicChannel,row.organicClip,row.status,row.refunded],['organic','reels',clip.id,'Đã giao',4]);
 assert.equal(L.previewShopOrders(snapshot,{...p,orders:first.next}).unchanged,1);
});
test('Shopify UTM preview suggests only a matching published organic clip without assigning orders',()=>{
 const p=product(),[clip]=p.posts;
 clip.link='https://example.org/posted';
 p.orders=[];
 const stamp=new Date().toISOString(),date=L.day(),ref='S-0123456789abcdef';
 const input={schema:'shopify-ops/v1',sourceId:'SH-'+'a'.repeat(24),currency:'USD',generatedAt:stamp,orders:[{
  ref,sku:p.sku,date,qty:1,paid:39,refunded:0,financialStatus:'PAID',fulfillmentStatus:'FULFILLED',returnStatus:'NO_RETURN',
  cancelled:false,organicUtm:{channel:'tiktok',clip:clip.id,campaign:'us_demo_01_o1'}
 }]};
 const first=L.previewShopOrders(input,p);
 assert.deepEqual(first.organicSuggestions,[{ref,organicChannel:'tiktok',organicClip:clip.id}]);
 assert.equal(first.next[0].orderSource,undefined);
 assert.notEqual(first.next[0].status,'Đã giao');
 p.orders=first.next;
 assert.equal(L.previewShopOrders(input,p).organicSuggestions.length,1);
 p.orders=[{...first.next[0],orderSource:'other'}];
 assert.equal(L.previewShopOrders(input,p).organicSuggestions.length,0);
 p.orders=[];
 p.offer.url='https://example.org/old?ref=kept';
 clip.organicOffer=L.recordOrganicOffer(p,{...clip,status:'Đã dựng',link:''},clip);
 assert.ok(clip.organicOffer);
 p.offer.url='https://example.org/new';
 p.offer.code='O2';
 assert.equal(L.recordOrganicOffer(p,clip,{...clip,link:'https://example.org/corrected'}),clip.organicOffer);
 assert.equal(new URL(L.utm(p,clip)).pathname,'/old');
 assert.equal(new URL(L.utm(p,clip,true)).pathname,'/new');
 assert.deepEqual(L.previewShopOrders(input,p).organicSuggestions,[{ref,organicChannel:'tiktok',organicClip:clip.id}]);
 input.orders[0].organicUtm.campaign='us_demo_01_o2';
 assert.equal(L.previewShopOrders(input,p).organicSuggestions.length,0);
 input.orders[0].organicUtm.campaign='us_another_sku_o1';
 assert.equal(L.previewShopOrders(input,p).organicSuggestions.length,0);
});
test('Recovering a historical offer requires the confirmed organic URL for the same clip, channel and SKU',()=>{
 const state=L.demoState(),p=state.products[0];
 const clip=p.posts.find(post=>post.status==='Đã đăng');
 clip.link='https://example.org/published-post';
 const today=L.day();
 const trackedUrl='https://example.org/old?variant=7&utm_source='+L.slug(clip.channel)+
  '&utm_medium=organic_social&utm_campaign=us_'+L.slug(p.sku)+'_o0&utm_content='+clip.id;
 const reading={trackedUrl,price:31.25,confirmed:true};
 assert.throws(()=>L.recoverOrganicOffer(p,clip,{...reading,confirmed:false},today),/xác nhận/);
 assert.throws(()=>L.recoverOrganicOffer(p,clip,{...reading,trackedUrl:trackedUrl.replace('organic_social','paid_social')},today),/UTM cần khớp/);
 assert.throws(()=>L.recoverOrganicOffer(p,clip,{...reading,trackedUrl:trackedUrl+'&utm_content='+clip.id},today),/UTM cần khớp/);
 assert.throws(()=>L.recoverOrganicOffer(p,clip,{...reading,trackedUrl:trackedUrl.replace(L.slug(p.sku),'other_sku')},today),/UTM cần khớp/);
 const recovered=L.recoverOrganicOffer(p,clip,reading,today);
 assert.deepEqual(recovered,{url:'https://example.org/old?variant=7',campaign:'us_'+L.slug(p.sku)+'_o0',price:31.25,recoveredOn:today});
 clip.organicOffer=recovered;
 assert.equal(L.utm(p,clip),trackedUrl);
 L.validateState(state);
 assert.throws(()=>L.recoverOrganicOffer(p,clip,reading,today),/còn thiếu/);
});
test('Confirmed Shopify link updates a manual order in place or merges two rows for the same order',()=>{
 const p=L.demoState().products[0],date=L.day(),ref='S-0123456789abcdef';
 const manual={ref:'MANUAL-1',date,qty:1,paid:20,refunded:0,status:'Đã giao',due:date,note:'Tracking checked',
  orderSource:'organic',organicChannel:'tiktok',organicClip:'a1h1v1'};
 const snapshot={schema:'shopify-ops/v1',currency:'USD',sourceId:'SH-'+'a'.repeat(24),generatedAt:new Date().toISOString(),
  orders:[{ref,sku:p.sku,date,qty:1,paid:21,refunded:2,cancelled:false,financialStatus:'PARTIALLY_REFUNDED',
   fulfillmentStatus:'FULFILLED',returnStatus:'NO_RETURN'}]};
 p.orders=L.linkManualShopOrder([manual],manual.ref,ref);
 const preview=L.previewShopOrders(snapshot,p);
 assert.equal(preview.added.length,0);
 assert.equal(preview.next.length,1);
 assert.equal(preview.next[0].paid,21);
 assert.equal(preview.next[0].organicClip,manual.organicClip);
 const imported=L.previewShopOrders(snapshot,{...p,orders:[]}).next[0];
 const merged=L.linkManualShopOrder([manual,imported],manual.ref,ref);
 assert.equal(merged.length,1);
 assert.deepEqual(merged[0],{...imported,due:date,note:manual.note,status:'Đã giao',
  orderSource:'organic',organicChannel:'tiktok',organicClip:'a1h1v1'});
 assert.equal(L.previewShopOrders(snapshot,{...p,orders:merged}).unchanged,1);
 assert.throws(()=>L.linkManualShopOrder([manual,{...imported,orderSource:'other'}],manual.ref,ref),/nguồn khác nhau/);
 assert.throws(()=>L.linkManualShopOrder([manual,{...imported,qty:2}],manual.ref,ref),/số lượng khác/);
});
test('Scores and creative IDs cover 3 x 2 x 2 isolated hypotheses',()=>{
 const p=product();assert.equal(L.rank(p),82);assert.equal(new Set(p.posts.map(v=>v.id)).size,12);
 p.offer.url='https://example.com/a?ref=try#b';const u=new URL(L.utm(p,p.posts[0]));
 assert.equal(u.searchParams.get('utm_content'),'a1h1v1');assert.equal(u.searchParams.get('ref'),'try');assert.equal(u.hash,'#b');
 assert.equal(new URL(L.utm(p,p.posts[1],true)).searchParams.get('utm_medium'),'paid_social');
 assert.equal(L.urlOK('javascript:alert(1)'),false);
});
test('Gate requires replicated sales, real checks and conservative economics',()=>{
 const p=product();p.checks.fill(true);
 p.posts.filter(post=>post.status==='Đã đăng').forEach(post=>post.link='https://example.org/'+post.id);
 assert.equal(L.gate(p).pass,false);
 const added={...p.metrics.at(-1),creative:'a3h1v2'};p.metrics.push(added);
 assert.equal(L.gate(p).pass,true);assert.equal(L.gate(p).cap,6.6);
 p.metrics=p.metrics.map(r=>({...r,creative:'unknown'}));assert.equal(L.gate(p).pass,false);
 p.metrics=product().metrics.concat(added);p.orders[0].status='Yêu cầu trả';assert.equal(L.gate(p).pass,false);
 p.orders=product().orders;p.costs.buffer=40;assert.equal(L.gate(p).pass,false);
});
test('Organic delivery gate requires reviewed attribution to a published clip and excludes cancelled or refunded orders',()=>{
 const p=product();p.checks.fill(true);
 p.posts.filter(post=>post.status==='Đã đăng').forEach(post=>post.link='https://example.org/'+post.id);
 p.metrics.push({...p.metrics.at(-1),creative:'a3h1v2'});
 assert.equal(L.gate(p).pass,true);
 const delivered=p.orders.filter(order=>order.status==='Đã giao');
 const [first,second,third]=delivered;
 let scenario=0;
 const invalid=parts=>({...first,ref:'EXCLUDED-'+(++scenario),...parts});
 p.orders=[second,third,invalid({orderSource:undefined}),invalid({orderSource:'other'}),
  invalid({organicClip:p.posts[8].id}),invalid({date:L.day(-30)}),invalid({date:L.day(1)}),
  invalid({refunded:first.paid}),invalid({shopifyCancelled:true}),invalid({organicChannel:'unmatched_channel'})];
 const gate=L.gate(p);
 assert.equal(gate.delivered,2);
 assert.equal(gate.unattributedDelivered,1);
 assert.equal(gate.deliveryClipIssues,3);
 assert.equal(gate.pass,false);
 p.orders.push({...first,refunded:1});
 assert.equal(L.gate(p).delivered,3);
 assert.equal(L.gate(p).pass,true);
});
test('Organic pilot counts retained sales, clip coverage and current delivery only for the selected dates',()=>{
 const p=product(),to=L.day(),from=L.day(-4);
 p.posts.filter(post=>post.status==='Đã đăng').forEach(post=>post.link='https://example.org/'+post.id);
 const organic=p.metrics.filter(row=>row.date>=from);
 const first=organic.find(row=>row.orders>0);
 p.metrics=[...p.metrics,{...first,date:L.day(-10),orders:100}];
 p.orders.push({...p.orders[0],date:L.day(-10),ref:'OLDER-RETURN',status:'Yêu cầu trả'});
 const out=L.organicPilotPeriod(p,from,to,to),totals=L.aggregate(organic);
 assert.equal(out.retained,totals.orders);
 assert.equal(out.profitPerOrder,totals.profit/totals.orders);
 assert.equal(out.days,organic.filter(row=>row.orders>0).length);
 assert.equal(out.delivered,2);
 assert.equal(out.openIssues,0);
 assert.equal(L.organicPilotPeriod(p,L.day(-30),L.day(-29),to).retained,null);
 p.metrics.push({...first,creative:'total',orders:0});
 const conflict=L.organicPilotPeriod(p,from,to,to);
 assert.equal(conflict.conflict,true);
 assert.equal(conflict.retained,null);
 assert.equal(conflict.profitPerOrder,null);
 assert.equal(conflict.delivered,2);
});
test('CSV round trip is lossless for valid rows and reimport does not duplicate totals',()=>{
 const p=product();const rows=p.metrics.map(r=>L.metricCols.map(k=>r[k]));
 const text=L.csv([L.metricCols,...rows]),reimport=L.importMetrics(text,p);
 assert.deepEqual(reimport,p.metrics);assert.deepEqual(L.upsert(p.metrics,reimport,L.metricKey),p.metrics);
 assert.throws(()=>L.importMetrics(L.csv([L.metricCols,rows[0],rows[0]]),p));
 assert.throws(()=>L.importMetrics(text.replace('tiktok','=1+1'),p));
 assert.throws(()=>L.importMetrics(text.replace('organic','fake'),p));
 assert.throws(()=>L.importMetrics(text.replace('a1h1v1','unknownid'),p));
 assert.equal(L.parseCSV(L.csv([['=42','a,b','line\nbreak','"']]))[0][0],"'=42");
});

test('metric CSV review identifies original lines and holds all rows with the same key',()=>{
 const product=L.draftProduct('Metric review','METRIC-01');
 const valid=['2026-12-01','tiktok','organic','total',20,3,2,1,1,0,30,0,0,0,0];
 const duplicate=[...valid];duplicate[1]='reels';
 const badDuplicate=[...duplicate];badDuplicate[4]='invalid';
 const [heading,good,bad,other,broken]=L.csv([L.metricCols,valid,badDuplicate,duplicate,['bad\nvalue']]).split('\r\n');
 const input=[heading,'',good,bad,other,broken].join('\r\n');
 const result=L.inspectMetricCSV(input,product);
 assert.deepEqual(result.rows.map(row=>row.channel),['tiktok']);
 assert.deepEqual(result.issues,[{line:4,message:'Kiểm tra sessions'},{line:5,message:'Trùng ngày/kênh/loại/clip'},{line:6,message:'Sai số cột'}]);
 assert.throws(()=>L.inspectMetricCSV(input+'\r\n"unclosed',product),/chưa đóng dấu nháy/);
});
test('Explicit totals count once per day/channel/source and preserve organic and paid breakdowns',()=>{
 const p=product(),clip=p.metrics[1],unknown={...clip,creative:'unknown',sessions:12,cart:0,checkout:0,content:0};
 const group=[clip,unknown],amounts=L.aggregate(group);
 const total={...clip,creative:'total',...Object.fromEntries(L.numeric.map(k=>[k,amounts[k]]))};
 const paid={...clip,creative:'total',medium:'paid',spend:6};
 const other={...clip,channel:'reels'};
 const rows=[...group,total,paid,other];
 const parsed=L.importMetrics(L.csv([L.metricCols,...rows.map(row=>L.metricCols.map(k=>row[k]))]),p);
 const report=L.reconcileMetrics(parsed);
 assert.deepEqual(report.primary,[total,paid,other]);
 assert.deepEqual(report.detail,[clip,unknown,other]);
 assert.deepEqual(report.rollups.map(group=>group.exceeded),[[],[]]);
 assert.deepEqual(report.rollups[0].unallocated,[]);
 assert.equal(report.rollups[1].count,0);
 assert.equal(L.aggregate(report.primary).profit,L.aggregate([...group,paid,other]).profit);
 assert.deepEqual(L.reconcileMetrics(group).primary,group,'legacy unattributed rows are preserved');
});
test('A conflicting organic total prevents a scaling decision and an identical import has no edits',()=>{
 const p=product();p.checks.fill(true);
 p.posts.filter(post=>post.status==='Đã đăng').forEach(post=>post.link='https://example.org/'+post.id);
 const detail={...p.metrics.at(-1),creative:'a3h1v2'};
 p.metrics.push(detail);
 const baseline=L.gate(p);assert.equal(baseline.pass,true);
 const grouped=L.aggregate([p.metrics.at(-2),detail]);
 const total={...detail,creative:'total',...Object.fromEntries(L.numeric.map(k=>[k,grouped[k]]))};
 const first=L.previewMetricImport(p.metrics,[p.metrics[0],total]);
 assert.equal(first.unchanged,1);assert.deepEqual(first.inserted,[total]);assert.equal(first.changes.length,0);
 p.metrics=first.next;
 assert.equal(L.gate(p).pass,true);assert.equal(L.gate(p).cap,baseline.cap);
 const same=L.previewMetricImport(p.metrics,[total]);
 assert.equal(same.unchanged,1);assert.equal(same.inserted.length+same.changes.length,0);
 const wrong={...total,sessions:total.sessions-1,revenue:total.revenue-0.01};
 const changed=L.previewMetricImport(p.metrics,[wrong]);
 assert.deepEqual(changed.changes,[{previous:total,row:wrong}]);
 assert.deepEqual(changed.rollups[0].exceeded,['sessions','revenue']);
 p.metrics=changed.next;
 assert.equal(L.gate(p).pass,false);assert.equal(L.gate(p).cap,null);
 assert.equal(L.gate(p).a.sessions,baseline.a.sessions-1);
 assert.equal(L.workflow({nominee:p.id,demo:false},p).stages[7].ok,false);
});
test('Refuse inconsistent order and organic ad counts, malformed or duplicated workspaces',()=>{
 const s=L.demoState(),p=s.products[0];
 assert.throws(()=>L.validateMetric({...p.metrics[0],customers:1},p));
 assert.throws(()=>L.validateMetric({...p.metrics[0],spend:1},p));
 assert.throws(()=>L.validateState({...s,products:[p,p]}));
 assert.throws(()=>L.validateState({...s,products:[{...p,offer:{...p.offer,url:'data:text/html,bad'}}]}));
 const empty=L.draftProduct('New','NEW-1');assert.doesNotThrow(()=>L.validateState({schema:'onelab/v1',products:[empty],demo:false,active:empty.id}));
});

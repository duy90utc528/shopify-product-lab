'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require('../core.js');
const seed=()=>structuredClone(require('../pilot-us-2026-12.json'));
test('Workspace backup preview separates new SKUs, shared copies and collisions by ID or code',()=>{
 const a=L.draftProduct('A','QA-A'),b=L.draftProduct('B','QA-B'),c=L.draftProduct('C','QA-C');
 const otherId=L.draftProduct('Imported C','qa-c');
 const added=L.draftProduct('New SKU','QA-NEW');
 const current={products:[a,b,c]};
 const backup={products:[structuredClone(a),{...b,sku:'QA-B-OLD'},otherId,added]};
 const review=L.previewWorkspaceBackup(current,backup);
 assert.deepEqual(review.rows.map(({status,overlaps})=>[status,overlaps.map(product=>product.sku)]),[
  ['same',['QA-A']],['conflict',['QA-B']],['conflict',['QA-C']],['add',[]]
 ]);
 assert.deepEqual(review.removed,[c]);
 assert.deepEqual(current.products,[a,b,c]);
});
test('Shopify product exports confirm the exact draft and report variant, currency and catalog conflicts',()=>{
 const expected={handle:'rack-4mm',title:'Bracket, "4 mm"',sku:'-QA_RACK',price:39};
 const header='Handle,Title,Published,Option1 Value,Variant SKU,Variant Price,Status,Image Src';
 const row='rack-4mm,"Bracket, ""4 mm""",FALSE,Default Title,-QA_RACK,39.00,DRAFT,';
 const image='rack-4mm,,,,,,,https://example.org/product.jpg';
 const read=(body,baseUsd=true)=>L.compareShopifyProductCsv('\uFEFF'+header+'\r\n'+body,expected,baseUsd);
 assert.equal(read(row+'\r\n'+image).match,true);
 assert.equal(read(row.replace('Default Title','Premium')).fields.find(r=>r.key==='option').match,false);
 assert.equal(read(row.replace('Default Title','')).match,false);
 assert.equal(read(row,false).fields.find(r=>r.key==='price').match,false);
 assert.equal(read(row.replace('-QA_RACK','-qa_rack')).fields.find(r=>r.key==='sku').match,false);
 const extra=read(row+'\r\nrack-4mm,,,Large,,49.00,,');
 assert.equal(extra.fields.find(r=>r.key==='variants').actual,2);
 assert.equal(extra.match,false);
 const duplicate=read(row+'\r\nother-rack,Other rack,TRUE,Default Title,-QA_RACK,42.00,active,');
 assert.deepEqual(duplicate.otherHandles,['other-rack']);
 assert.equal(duplicate.match,false);
 const missing=read(row.replace('rack-4mm','renamed-rack'));
 assert.equal(missing.found,false);
 assert.deepEqual(missing.otherHandles,['renamed-rack']);
 assert.throws(()=>L.compareShopifyProductCsv(header+',Price\n'+row,expected,true),/đúng một cột price/);
});
test('Shopify draft comparison keeps market prices separate and detects extra variant options',()=>{
 const expected={handle:'rack',title:'Wall rack',sku:'RACK',price:39};
 const header='URL handle,Title,Published on online store,SKU,Price,Status,Option1 name,Option1 value,Option2 name,Option2 value,Option1 Linked To';
 const markets=',Included / United States,Price / United States,Compare-at price / United States,Included / EU,Price / EU';
 const row='rack,Wall rack,false,RACK,39.00,draft,Title,Default Title,,,';
 const read=(columns,entry)=>L.compareShopifyProductCsv(columns+'\n'+entry,expected,true);
 const review=read(header+markets,row+',TRUE,41.25,49.00,FALSE,');
 assert.equal(review.match,true);
 assert.deepEqual(review.markets,[{name:'United States',included:'true',price:'41.25',compareAt:'49.00'},
  {name:'EU',included:'false',price:'',compareAt:''}]);
 assert.deepEqual(review.fields.find(field=>field.key==='price'),{key:'price',expected:'39.00',actual:'39.00',match:true});
 for(const option of ['Title,Default Title,Color,Gray,','Color,Default Title,,,','Title,Default Title,,,product.metafields.shopify.color']){
  const mismatched=read(header,'rack,Wall rack,false,RACK,39.00,draft,'+option);
  assert.equal(mismatched.fields.find(field=>field.key==='variants').actual,1);
  assert.equal(mismatched.fields.find(field=>field.key==='option').match,false);
  assert.equal(mismatched.match,false);
 }
 const withoutOptions=read(header.split(',').slice(0,6).join(','),'rack,Wall rack,false,RACK,39.00,draft');
 assert.equal(withoutOptions.fields.find(field=>field.key==='option').actual,'');
 assert.equal(withoutOptions.match,false);
});
function passing(){
 const s=seed(),p=s.products[0],demo=L.demoState().products[0];
 s.nominee=p.id;
 p.evidence.forEach(e=>e.date=L.day());
 p.evidence.push({source:'Giao dịch',date:L.day(),note:'test transaction',url:'https://example.org/sale',id:'sold'});
 p.quotes=demo.quotes;p.selected=demo.selected;
 p.sample={result:'pass',date:L.day(),quote:p.selected,note:'examined'};
 p.checks.fill(true);p.costs=demo.costs;
 p.offer.policy='Verified by test';p.offer.url='https://example.org/test';
 L.recordCheckout(p,{date:L.day(),zip:'10001',result:'pass',note:'Checked test order',observedSku:p.sku,item:39,shipping:0,tax:0,total:39});
 p.posts.forEach(v=>Object.assign(v,{status:'Đã đăng',date:L.day(-7),link:'https://example.org/'+v.id}));
 p.metrics=demo.metrics.concat({...demo.metrics.at(-1),creative:'a3h1v2'});
 p.orders=demo.orders;return L.validateState(s);
}
test('Checkout at another ZIP records delivery costs separately and compares only the current scope',()=>{
 const s=passing(),p=s.products[0],today=L.day(),primary=p.checkoutReview;
 const reading={date:today,zip:'02108',result:'pass',observedSku:p.sku,observedQuantity:1,observedCurrency:'USD',
  item:primary.expectedItem,shipping:4,tax:2,total:primary.expectedItem+6,note:'Second ZIP test'};
 assert.equal(L.previewCheckoutRoute(p,reading).status,'passed');
 assert.equal(L.previewCheckout(p,reading).status,'mismatch');
 assert.throws(()=>L.recordCheckoutRoute(p,{...reading,zip:primary.zip}),/ZIP khác/);
 L.recordCheckoutRoute(p,reading);
 assert.equal(p.checkoutReview,primary);
 assert.equal(L.checkoutStatus(p),'passed');
 assert.equal(L.checkoutRouteReadings(p)[0].shippingDelta,4-primary.shipping);
 L.recordCheckoutRoute(p,{...reading,zip:'90210',observedCurrency:'CAD'});
 assert.equal(L.checkoutRouteReadings(p)[0].status,'mismatch');
 assert.equal(L.checkoutRouteReadings(p)[0].shippingDelta,null);
 L.recordCheckoutRoute(p,{...reading,shipping:0,total:primary.expectedItem+2});
 assert.equal(p.checkoutRoutes.length,2);
 assert.equal(L.checkoutRouteReadings(p)[0].shippingDelta,0-primary.shipping);
 p.offer.code='new-terms';
 assert.equal(L.checkoutRouteReadings(p)[0].status,'scope');
 assert.equal(L.checkoutRouteReadings(p)[0].shippingDelta,null);
 L.validateState(s);
});
test('Saved Shopify CSV reviews retain only bounded findings and detect draft scope changes',()=>{
 const s=passing(),p=s.products[0],basis=L.catalogBasis(p);
 const header='Handle,Title,Published,Option1 Value,Variant SKU,Variant Price,Status,Price / United States';
 const row=[basis.handle,basis.title,'true','Default Title',basis.sku,'42.00','active','45.00'];
 const read=baseUsd=>L.compareShopifyProductCsv(L.csv([header.split(','),row]),basis,baseUsd);
 const saved=L.catalogReviewFromComparison(basis,read(true),true);
 assert.deepEqual(saved.findings,['price','status','published']);
 assert.deepEqual(L.catalogReviewFromComparison(basis,read(false),false).findings,['status','published','currency']);
 assert.equal(saved.marketPrices,true);
 assert.deepEqual(Object.keys(saved).sort(),[...L.catalogReviewFields].sort());
 p.catalogReview=saved;
 assert.equal(L.catalogReviewMatches(p),true);
 p.costs.price+=1;
 assert.equal(L.catalogReviewMatches(p),false);
 L.validateState(s);
 p.catalogReview.findings=['raw CSV data'];
 assert.throws(()=>L.validateState(s),/đối chiếu CSV Shopify/);
});
test('A linked SKU keeps a versioned Planner reading for reference without changing its research gates',()=>{
 const C=require('../opportunity-core.js'),ref={id:'b79f4386-d7a5-4d92-b41c-e3563220781c',revision:2};
 const iso=new Date();
 const months=[1,2].map(offset=>new Date(Date.UTC(iso.getUTCFullYear(),iso.getUTCMonth()-offset,1)).toISOString().slice(0,7)).reverse();
 const data={...C.defaults(),title:'Door rack',keyword:'door rack',plannerEvidence:{
  kind:'google_ads_web_ideas',market:'US',language:'en',network:'GOOGLE_SEARCH',query:'door storage',keyword:'door rack',
  readOn:L.day(-2),period:months,monthlyVolume:0,competitionCode:3,
  monthly:[{month:months[0],volume:0},{month:months[1],volume:null}]
 }};
 const record={...ref,data},p=L.productFromOpportunity(record,ref);
 p.sku='RACK-QA';
 const state={schema:'onelab/v1',demo:false,active:p.id,products:[p]};
 assert.deepEqual(p.opportunityPlanner,{revision:2,evidence:data.plannerEvidence});
 assert.deepEqual(L.inspect(p),L.inspect({...p,opportunityPlanner:undefined}));
 assert.equal(L.opportunityPlannerUpdate(p,{...record,revision:3}).changed,false);
 const newer={...record,revision:4,data:{...data,plannerEvidence:{...data.plannerEvidence,readOn:L.day(-1),monthlyVolume:15}}};
 const update=L.opportunityPlannerUpdate(p,newer);
 assert.equal(update.changed,true);
 assert.equal(update.next.revision,4);
 const mine=structuredClone(state),remote=structuredClone(state);
 mine.products[0].opportunityPlanner=update.next;
 remote.products[0].buyer='Different segment';
 const {state:combined,conflicts}=L.mergeWorkspace(state,mine,remote);
 assert.equal(conflicts.length,0);
 const joined=combined.products[0];
 assert.equal(joined.buyer,'Different segment');
 assert.equal(joined.opportunity.revision,2);
 assert.deepEqual(joined.opportunityPlanner,update.next);
 assert.doesNotThrow(()=>L.validateState(combined));
 assert.throws(()=>L.opportunityPlannerUpdate(joined,record),/cũ hơn/);
 assert.throws(()=>L.opportunityPlannerUpdate(joined,{...record,revision:5}),/Ngày đọc/);
 assert.throws(()=>L.opportunityPlannerUpdate(joined,{...newer,archivedAt:'archived'}),/Khôi phục/);
 const cleared=L.opportunityPlannerUpdate(joined,{...newer,revision:5,data:{...data,plannerEvidence:null}});
 assert.deepEqual(cleared.next,{revision:5,evidence:null});
 joined.opportunityPlanner={...update.next,evidence:{...update.next.evidence,extra:'invalid'}};
 assert.throws(()=>L.validateState(combined),/invalid_planner_evidence/);
});
test('A linked SKU preserves the Discovery report and refreshes it independently of other changes',()=>{
 const C=require('../opportunity-core.js'),ref={id:'b79f4386-d7a5-4d92-b41c-e3563220781c',revision:2};
 const asOf='2026-12-10',keyword='door rack';
 const discoveryEvidence={candidate:keyword,topic:'door storage',market:'US',asOf,focus:keyword,rows:[
  {keyword,provider:'google_planner_web',platform:'google',readOn:asOf,period:['2026-11-01','2026-11-30'],volume:0,
   monthly:[{month:'2026-11',volume:0}]}
 ]};
 const record={...ref,data:{...C.defaults(),title:'Door rack',keyword,discoveryEvidence}};
 const p=L.productFromOpportunity(record,ref);
 p.sku='RACK-DISC';
 const workspace={schema:'onelab/v1',demo:false,active:p.id,products:[p]};
 assert.deepEqual(p.opportunityDiscovery,{revision:2,evidence:discoveryEvidence});
 assert.deepEqual(L.inspect(p),L.inspect({...p,opportunityDiscovery:undefined}));
 const next=structuredClone(record);
 next.revision=3;
 next.data.discoveryEvidence.rows[0].monthly[0].volume=4;
 const update=L.opportunityDiscoveryUpdate(p,next,'2026-12-13');
 assert.equal(update.changed,true);
 const mine=structuredClone(workspace),remote=structuredClone(workspace);
 mine.products[0].opportunityDiscovery=update.next;
 remote.products[0].buyer='Narrow doors';
 const merged=L.mergeWorkspace(workspace,mine,remote);
 assert.deepEqual(merged.conflicts,[]);
 const sku=L.validateState(merged.state,'2026-12-13').products[0];
 assert.equal(sku.buyer,'Narrow doors');
 assert.equal(sku.opportunity.revision,2);
 assert.equal(sku.opportunityDiscovery.evidence.rows[0].monthly[0].volume,4);
 assert.deepEqual(sku.opportunityDiscovery.history,[{revision:2,evidence:discoveryEvidence,replacedOn:'2026-12-13'}]);
 const retry=L.opportunityDiscoveryUpdate(sku,next,'2026-12-13');
 assert.equal(retry.changed,false);
 assert.deepEqual(retry.next.history,sku.opportunityDiscovery.history);
 assert.throws(()=>L.opportunityDiscoveryUpdate(sku,record,'2026-12-13'),/cũ hơn/);
 const removed=L.opportunityDiscoveryUpdate(sku,{...next,revision:4,data:{...next.data,discoveryEvidence:null}},'2026-12-13');
 assert.equal(removed.next.evidence,null);
 assert.deepEqual(removed.next.history.map(entry=>entry.revision),[3,2]);
 sku.opportunityDiscovery=removed.next;
 for(let revision=5;revision<=12;revision++){
  const incoming=structuredClone(next);
  incoming.revision=revision;
  incoming.data.discoveryEvidence.rows[0].volume=revision;
  sku.opportunityDiscovery=L.opportunityDiscoveryUpdate(sku,incoming,'2026-12-13').next;
 }
 assert.deepEqual(sku.opportunityDiscovery.history.map(entry=>entry.revision),[11,10,9,8,7,6]);
 L.validateState(merged.state,'2026-12-13');
 sku.opportunityDiscovery.history[1].revision=11;
 assert.throws(()=>L.validateState(merged.state,'2026-12-13'),/Lịch sử báo cáo Discovery không hợp lệ/);
});
test('Shopify CSV preserves literal SKU values, escapes description HTML and requires an explicit valid handle',()=>{
 const p=L.draftProduct('Example bracket','-QA_RACK');
 const other=L.draftProduct('Another bracket','QA-RACK');
 assert.equal(L.productDraftHandle(p),'qa-rack');
 assert.equal(L.productDraftHandle(other),'qa-rack');
 p.offer.handle='bracket-four-mm';
 assert.equal(L.productDraftHandle(p),'bracket-four-mm');
 const draft={title:'Bracket, "4 mm"',sku:p.sku,handle:L.productDraftHandle(p),price:31.5,
  sections:[{text:'See <fixture>\r\nWith screws'},{text:'Example delivery and returns',heading:'Shipping & returns'}]};
 const csv=L.shopifyDraftCsv(draft),[header,row]=L.parseCSV(csv);
 assert.equal(csv.startsWith('\uFEFF'),false);
 assert.equal(csv.includes('\r'),false);
 assert.deepEqual(header,['Title','URL handle','Description','Option1 name','Option1 value','SKU','Price','Published on online store','Status']);
 assert.equal(row[0],draft.title);
 assert.match(row[2],/&lt;fixture&gt;<br>With screws/);
 assert.match(row[2],/Shipping &amp; returns/);
 assert.deepEqual(row.slice(3),['Title','Default Title','-QA_RACK','31.50','false','draft']);
 for(const invalid of [{handle:''},{handle:'ABC'},
  {handle:'x'.repeat(76)},{price:.001},{title:'=unsafe'},{sku:'@unsafe'}])
  assert.throws(()=>L.shopifyDraftCsv({...draft,...invalid}));
 const state={schema:'onelab/v1',demo:false,active:p.id,products:[p,other]};
 L.validateState(state);
 p.offer.handle='https://example.org/products/other';
 assert.throws(()=>L.validateState(state),/URL handle Shopify/);
});
test('Pilot distinguishes evidence from revenue and merge preserves selected SKU and existing work',()=>{
 const s=seed(),p=s.products[0];p.evidence.forEach(e=>e.date=L.day());
 assert.equal(L.inspect(p).covered,5);assert.equal(L.workflow(s,p).pass,false);
 assert.equal(L.shortlist(s.products)[0].p,p);
 assert.equal(L.workflow(s,p).canExport,false);
 s.nominee=p.id;p.name='existing';s.products.pop();
 const merged=L.mergePilot(s,seed());
 assert.equal(merged.products.length,3);assert.equal(merged.nominee,p.id);
 assert.equal(merged.products[0].name,'existing');
 assert.throws(()=>L.mergePilot(merged,seed()));
 assert.throws(()=>L.mergePilot(merged,L.demoState()));
});
test('An opportunity creates a stable candidate with raw references and no operational confirmations',()=>{
 const C=require('../opportunity-core.js');
 const ref={id:'b79f4386-d7a5-4d92-b41c-e3563220781c',revision:2};
 const today=L.day();
 const data={...C.defaults(),title:'Door towel rack',keyword:'slim towel rack',segment:'Renters',hypothesis:'Slim bracket',
  quoteLabel:'Supplier',price:35,observed:2,
  alternative:'Wall hooks',alternativeDate:today,alternativeUrl:'https://example.com/hooks',gap:'Cannot move after mounting',
  observations:[{kind:'pain',date:today,url:'https://example.org/doors',note:'Door will not close'},
   {kind:'counter',date:today,url:'https://example.net/doors',note:'A wide cover plate works too'}]};
 const record={...ref,data};
 assert.throws(()=>L.productFromOpportunity({...record,revision:3},ref),/phiên bản khác/);
 const p=L.productFromOpportunity(record,ref);p.sku='RACK-01';
 assert.equal(L.productFromOpportunity(record,ref).id,p.id);
 assert.deepEqual(p.opportunity,ref);
 assert.equal(p.difference,data.hypothesis);
 assert.equal(p.evidence.length,3);
 assert.ok(p.evidence.every(e=>e.source===L.leadSource));
 assert.equal(L.inspect(p).hosts,0);
 assert.equal(L.inspect(p).covered,1);
 assert.equal(p.costs.price,0);
 assert.equal(p.quotes.length,0);
 assert.equal(p.sample,undefined);
 assert.ok(p.checks.every(v=>!v));
 const state=L.validateState({schema:'onelab/v1',demo:false,active:p.id,products:[p]});
 const mine=structuredClone(state),remote=structuredClone(state);
 mine.products[0].buyer='Small bathrooms';remote.products[0].difference='Narrow bracket';
 const merged=L.mergeWorkspace(state,mine,remote);
 assert.deepEqual(merged.state.products[0].opportunity,ref);
 assert.equal(merged.state.products[0].evidence.length,3);
 assert.equal(L.workflow(state,p).canExport,false);
 p.evidence[0].source='Phản hồi';
 assert.equal(L.inspect(p).hosts,1);
 assert.equal(L.inspect(p).covered,2);
});
test('Retail observations move to a linked SKU as versioned research and compare only like-for-like listed prices',()=>{
 const C=require('../opportunity-core.js'),today='2026-12-14',ref={id:'b79f4386-d7a5-4d92-b41c-e3563220781c',revision:2};
 const listed={url:'https://www.target.com/p/roller/-/A-89910020',title:'Roller set',variant:'Two steel rollers',pack:2,
  priceUsd:24,date:'2026-12-08',availability:'in_stock'};
 const missing={...listed,date:'2026-12-09',priceUsd:null,availability:'unknown'};
 const change={...listed,date:'2026-12-10',priceUsd:20};
 const comparable={...listed,date:'2026-12-11',variant:'two steel rollers',priceUsd:19};
 const differentPack={...listed,date:'2026-12-12',pack:1,priceUsd:9};
 const differentVariant={...listed,date:'2026-12-13',variant:'Two plastic rollers',priceUsd:12};
 const data={...C.defaults(),title:'Pet hair roller',retailComparisons:[listed,missing,change,comparable,differentPack,differentVariant]};
 const record={...ref,data},p=L.productFromOpportunity(record,ref);p.sku='ROLLER-1';
 assert.equal(p.opportunityRetail.revision,2);
 assert.equal(p.opportunityRetail.rows[0].url,'https://www.target.com/p/-/A-89910020');
 assert.deepEqual(L.retailPriceChanges(p.opportunityRetail.rows).map(({changeUsd})=>changeUsd),[null,null,-1,null,null,null]);
 assert.deepEqual(L.inspect(p),L.inspect({...p,opportunityRetail:undefined}));
 assert.ok(!p.evidence.length&&!p.selected&&Object.values(p.costs).every(value=>value===0));
 assert.equal(L.opportunityRetailUpdate(p,{...record,revision:3,data:{...data,retailComparisons:[...data.retailComparisons].reverse()}},today).changed,false);
 const update=L.opportunityRetailUpdate(p,{...record,revision:3,data:{...data,retailComparisons:[comparable]}},today);
 assert.equal(update.changed,true);
 const base={schema:'onelab/v1',demo:false,active:p.id,products:[p]};
 const local=structuredClone(base),remote=structuredClone(base);
 local.products[0].opportunityRetail=update.next;
 remote.products[0].buyer='Apartment renters';
 const merged=L.mergeWorkspace(base,local,remote);
 assert.deepEqual(merged.conflicts,[]);
 assert.deepEqual(merged.state.products[0].opportunityRetail,update.next);
 assert.equal(merged.state.products[0].buyer,'Apartment renters');
 L.validateState(merged.state,today);
 assert.throws(()=>L.opportunityRetailUpdate(merged.state.products[0],record,today),/cũ hơn/);
 assert.throws(()=>L.opportunityRetailUpdate(p,{...record,archivedAt:today},today),/Khôi phục/);
 const cleared=L.opportunityRetailUpdate(merged.state.products[0],{...record,revision:4,data:{...data,retailComparisons:[]}},today);
 assert.deepEqual(cleared.next,{revision:4,rows:[]});
});
test('A complete opportunity quote can be carried as a separate supplier record',()=>{
 const C=require('../opportunity-core.js'),today=L.day();
 const ref={id:'b79f4386-d7a5-4d92-b41c-e3563220781c',revision:2};
 const data={...C.defaults(),title:'Towel rack',quoteLabel:'Studio',supplierSku:'RACK-ABC',variantSpec:'One 4 mm bracket',
  quoteDate:today,quoteUrl:'https://example.com/rack',days:7,
  offerCosts:{...C.costDefaults(),unitPrice:6.75,orderShip:4.50,importCost:0,zip:'10001',proof:'USD quote sheet',confirmed:true}};
 const record={...ref,data,assessment:C.review(data,today)};
 const p=L.productFromOpportunity(record,ref);p.sku='RACK-1';
 const quote=L.quoteFromOpportunity(record,today);
 assert.deepEqual(quote,{id:'opportunity-quote-2',name:'Studio',supplierSku:'RACK-ABC',sourceRevision:2,sourceUrl:data.quoteUrl,
  note:'USD quote sheet',kind:'single',zip:'10001',variant:'One 4 mm bracket',quotedOn:today,moq:1,
  unit:6.75,ship:4.50,duty:0,days:7});
 p.quotes.push(quote);
 assert.equal(L.compareQuotes(p).rows[0].status,'ready');
 assert.equal(p.selected,'');
 assert.ok(Object.values(p.costs).every(v=>v===0)&&p.checks.every(v=>!v));
 assert.equal(p.sample,undefined);
 const state={schema:'onelab/v1',demo:false,active:p.id,products:[p]};
 L.validateState(state);
 assert.throws(()=>L.validateState({...state,products:[{...p,quotes:[{...quote,sourceRevision:1}]}]}),/Nguồn báo giá/);
 assert.equal(L.quoteFromOpportunity({...record,archivedAt:today},today),null);
 assert.equal(L.quoteFromOpportunity({...record,data:{...data,quoteDate:L.day(-31)}},today),null);
 assert.equal(L.quoteFromOpportunity({...record,data:{...data,offerCosts:{...data.offerCosts,orderShip:null}}},today),null);
});
test('Eligible quotes from another supplier carry their scope alongside the primary quote without changing applied costs or sample',()=>{
 const C=require('../opportunity-core.js'),today=L.day(),ref={id:'b79f4386-d7a5-4d92-b41c-e3563220781c',revision:2};
 const quote={quoteLabel:'Second studio',supplierSku:'RACK-002',variantSpec:'One 4 mm bracket',quoteUrl:'https://example.com/rack2',
  quoteDate:today,zip:'10001',days:9,minOrder:1,unitPrice:5,orderShip:3.25,importCost:0,confirmed:true,
  proof:'Confirmed for one order',terms:'Replacement for defects'};
 const data={...C.defaults(),title:'Towel rack',quoteLabel:'Studio',supplierSku:'RACK-001',variantSpec:quote.variantSpec,
  quoteDate:today,days:7,offerCosts:{...C.costDefaults(),unitPrice:6.75,orderShip:4.50,importCost:0,zip:quote.zip,proof:'First quote',confirmed:true},
  supplierQuotes:[quote,{...quote,quoteLabel:'West studio',zip:'90210'},{...quote,quoteLabel:'Bulk studio',minOrder:2}]};
 const record={...ref,data,assessment:C.review(data,today)},p=L.productFromOpportunity(record,ref);
 p.sku='RACK-1';
 const primary=L.quoteFromOpportunity(record,today);
 p.quotes.push(primary);
 L.applyQuote(p,primary);L.recordSample(p,{date:today,note:'Tested the original bracket',result:'pass'},today);
 const result=L.incomingOpportunityComparisons(p,record,today);
 assert.equal(result.length,1);
 assert.equal(result[0].id,'opportunity-quote-2-comparison-1');
 assert.equal(result[0].sourceRevision,2);
 assert.equal(result[0].duty,0);
 assert.match(result[0].note,/Replacement for defects/);
 p.quotes.push(result[0]);
 assert.equal(p.selected,primary.id);
 assert.equal(p.costs.unit,6.75);
 assert.equal(p.sample.result,'pass');
 assert.equal(L.compareQuotes(p,today).count,2);
 assert.deepEqual(L.incomingOpportunityComparisons(p,record,today),[]);
 const revised={...record,revision:3,data:{...data,supplierQuotes:[{...quote,unitPrice:4.95}]}};
 const update=L.incomingOpportunityComparisons(p,revised,today);
 assert.equal(update[0].sourceRevision,3);
 p.quotes.push(update[0]);
 const state={schema:'onelab/v1',demo:false,active:p.id,products:[p]};
 L.validateState(state);
 assert.throws(()=>L.validateState({...state,products:[{...p,quotes:[primary,{...result[0],sourceRevision:3}]}]}),/Nguồn báo giá/);
 assert.equal(L.compareQuotes(p,today).groups[0].rows.find(row=>row.quote===result[0]).superseded,true);
 assert.throws(()=>L.incomingOpportunityQuote(p,{...record,revision:3},today),/chưa thay đổi/);
 L.applyQuote(p,update[0]);
 assert.equal(p.costs.unit,4.95);
 assert.equal(p.sample,undefined);
 assert.equal(p.sampleHistory[0].supplier,'Studio');
});
test('Source quote revisions coexist until applied and keep samples only for the same supplier and variant',()=>{
 const C=require('../opportunity-core.js'),today=L.day(),ref={id:'b79f4386-d7a5-4d92-b41c-e3563220781c',revision:2};
 const data={...C.defaults(),title:'Towel rack',quoteLabel:'Studio',supplierSku:'RACK-ABC',variantSpec:'One 4 mm bracket',
  quoteDate:today,days:7,offerCosts:{...C.costDefaults(),unitPrice:6,orderShip:4,importCost:0,zip:'10001',proof:'Quote sheet',confirmed:true}};
 const record=(revision,changes={})=>{
  const revisionData={...data,...changes};
  return {id:ref.id,revision,data:revisionData,assessment:C.review(revisionData,today)};
 };
 const p=L.productFromOpportunity(record(2),ref);p.sku='RACK-1';
 const original={...L.quoteFromOpportunity(record(2),today),id:'opportunity-quote'};
 p.quotes=[original,{...original,id:'other-studio',name:'Second studio',unit:7}];
 delete p.quotes[1].sourceRevision;
 L.applyQuote(p,original);
 L.recordSample(p,{date:today,note:'Fits a four-millimeter gap',result:'pass'},today);
 assert.throws(()=>L.incomingOpportunityQuote(p,record(2),today),/đã có báo giá/);
 assert.throws(()=>L.incomingOpportunityQuote(p,record(3,{title:'Changed only the case title'}),today),/chưa thay đổi/);
 const latest=record(3,{offerCosts:{...data.offerCosts,unitPrice:8}});
 const {quote,previous}=L.incomingOpportunityQuote(p,latest,today);
 assert.equal(previous.id,original.id);
 assert.equal(quote.sourceRevision,3);
 p.quotes.push(quote);
 assert.equal(p.selected,original.id);
 assert.equal(p.costs.unit,6);
 assert.deepEqual(L.compareQuotes(p,today).groups[0].offers.map(r=>r.quote.id),['other-studio',quote.id]);
 assert.equal(L.compareQuotes(p,today).count,2);
 const state={schema:'onelab/v1',demo:false,active:p.id,products:[p]};
 L.validateState(state);
 p.quotes.push({...original,id:'opportunity-quote-2'});
 assert.throws(()=>L.validateState(state),/Đã có báo giá từ bản/);
 p.quotes.pop();
 L.applyQuote(p,quote);
 assert.equal(p.costs.unit,8);
 assert.equal(p.sample.quote,quote.id);
 assert.equal(p.sample.result,'pass');
 const changed=L.incomingOpportunityQuote(p,record(4,{variantSpec:'One 6 mm bracket',supplierSku:'RACK-DEF'}),today).quote;
 p.quotes.push(changed);L.applyQuote(p,changed);
 assert.equal(p.sample,undefined);
 assert.equal(p.sampleHistory[0].variant,'One 4 mm bracket');
 assert.equal(p.sampleHistory[0].supplierSku,'RACK-ABC');
 L.validateState(state);
});
test('A confirmed opportunity sample can be recorded only against the matching applied supplier and variant',()=>{
 const C=require('../opportunity-core.js'),today=L.day(),ref={id:'b79f4386-d7a5-4d92-b41c-e3563220781c',revision:2};
 const data={...C.defaults(),title:'Towel rack',quoteLabel:'Studio',supplierSku:'RACK-ABC',variantSpec:'One 4 mm bracket',
  quoteDate:today,days:7,offerCosts:{...C.costDefaults(),unitPrice:6,orderShip:4,importCost:0,zip:'10001',proof:'Quote sheet',confirmed:true},
  hypothesis:'Close without obstruction',metric:'Blocked closures',unit:'closures',target:0,direction:'atMost',
  protocol:'Close the test door ten times with two towels',planDate:L.day(-3),observed:0,resultDate:L.day(-1),observedNote:'All ten closures cleared'};
 const sampleBasis=C.bindMeasurement(data);
 const record={...ref,data,sampleBasis,assessment:C.review(data,today,sampleBasis)};
 const p=L.productFromOpportunity(record,ref);p.sku='RACK-1';
 const quote=L.quoteFromOpportunity(record,today);p.quotes.push(quote);
 assert.throws(()=>L.incomingOpportunitySample(p,record,today),/Áp dụng báo giá/);
 L.applyQuote(p,quote);
 const before=JSON.stringify(p),preview=L.incomingOpportunitySample(p,record,today);
 assert.equal(JSON.stringify(p),before);
 assert.equal(preview.sample.result,'pass');
 assert.equal(preview.sample.sourceRevision,2);
 assert.match(preview.sample.note,/All ten closures cleared/);
 assert.match(preview.sample.note,/Ngưỡng tối đa 0 closures/);
 assert.throws(()=>L.incomingOpportunitySample(p,{...record,sampleBasis:null},today),/phép thử đã xác nhận/);
 assert.throws(()=>L.incomingOpportunitySample(p,{...record,data:{...data,observed:1}},today),/phép thử đã xác nhận/);
 assert.throws(()=>L.incomingOpportunitySample(p,{...record,archivedAt:today},today),/Khôi phục/);
 assert.throws(()=>L.incomingOpportunitySample({...p,quotes:[{...quote,supplierSku:'OTHER'}]},record,today),/khác nhà cung cấp/);
 assert.throws(()=>L.incomingOpportunitySample({...p,sample:{date:today,result:'pass'}},record,today),/mới hơn/);
 const failedData={...data,observed:1};
 assert.equal(L.incomingOpportunitySample(p,{...record,data:failedData,sampleBasis:C.bindMeasurement(failedData)},today).sample.result,'fail');
 L.recordSample(p,preview.sample,today);
 assert.equal(p.checks[0],true);
 assert.ok(p.checks.slice(1).every(value=>!value));
 assert.throws(()=>L.incomingOpportunitySample(p,record,today),/đã giữ kết quả/);
 const state={schema:'onelab/v1',demo:false,active:p.id,products:[p]};
 L.validateState(state);
 assert.throws(()=>L.validateState({...state,products:[{...p,sample:{...p.sample,sourceRevision:1}}]}),/Nguồn kiểm mẫu/);
 const nextData={...data,offerCosts:{...data.offerCosts,unitPrice:7}};
 const renewal={...record,revision:3,data:nextData,assessment:C.review(nextData,today,sampleBasis)};
 const refreshed=L.quoteFromOpportunity(renewal,today);p.quotes.push(refreshed);L.applyQuote(p,refreshed);
 assert.equal(p.sample.sourceRevision,2);
 const another={...refreshed,id:'manual-quote',name:'Other studio'};
 delete another.sourceRevision;p.quotes.push(another);L.applyQuote(p,another);
 assert.equal(p.sample,undefined);
 assert.equal(p.sampleHistory[0].sourceRevision,2);
 L.validateState(state);
});
test('Stage gates require a single tested SKU and real copy; ad links require delivery and attributable sales',()=>{
 const s=passing(),p=s.products[0];
 assert.equal(L.workflow(s,p).pass,true);
 assert.equal(L.workflow({...s,demo:true},p).pass,false);
 assert.equal(L.workflow({...s,nominee:''},p).canExport,false);
 assert.equal(L.workflow(s,{...p,offer:seed().products[0].offer}).canExport,false);
 assert.equal(L.workflow(s,{...p,sample:{...p.sample,result:'fail'}}).canExport,false);
 assert.equal(L.workflow(s,{...p,quotes:[p.quotes[0]]}).canExport,false);
 assert.equal(L.workflow(s,{...p,orders:[]}).pass,false);
 assert.equal(L.workflow(s,{...p,orders:[]}).canExport,true);
 p.posts[0].link=p.posts[1].link;assert.equal(L.workflow(s,p).pass,false);
 p.orders[0].status='Yêu cầu trả';assert.equal(L.workflow(s,p).next.page,'truck');
});
test('Shopify draft blockers identify each failed prerequisite without requiring launch or order history',()=>{
 const s=passing(),p=s.products[0];
 p.orders=[];
 delete p.checkoutReview;
 assert.deepEqual(L.workflow(s,p).draftBlockers,[]);
 const blocked=L.workflow({...s,nominee:''},{...p,sample:{...p.sample,result:'fail'},offer:{...p.offer,title:'',copy:''}});
 assert.deepEqual(blocked.draftBlockers.map(({name,page})=>[name,page]),[
  ['Chốt một SKU','search'],['Kiểm mẫu','box'],['Nội dung sản phẩm','store']
 ]);
 assert.match(blocked.draftBlockers[2].why,/tiêu đề.*mô tả/);
 assert.equal(blocked.canExport,false);
 assert.equal(L.workflow({...s,demo:true},p).draftBlockers[0].name,'Workspace mẫu');
});
test('Organic pilot decision waits for return closure, a passed sample and attributable deliveries',()=>{
 const workspace=passing(),p=workspace.products[0],today=L.day(),from=L.day(-13);
 p.metrics=p.metrics.map(row=>row.creative==='a1h1v2'?{...row,orders:3,revenue:117,cost:54}:row);
 p.orders=p.metrics.flatMap((row,i)=>Array.from({length:row.orders},(_,j)=>({
  ref:'PILOT-'+i+'-'+j,date:row.date,due:row.date,qty:1,paid:39,refunded:0,status:'Đã giao',note:'',
  orderSource:'organic',organicChannel:row.channel,organicClip:row.creative
 })));
 const review=(returnsClosed=true)=>L.organicPilotPeriod(p,from,today,today,returnsClosed);
 assert.equal(review(false).decision,'needs_data');
 assert.equal(review().decision,'needs_data');
 const offer={url:'https://example.org/shop',campaign:'us_pilot_o1',price:39};
 const posted=p.posts.filter(clip=>p.metrics.some(row=>row.creative===clip.id&&row.orders>0));
 const observed=p.posts.filter(clip=>p.metrics.some(row=>row.creative===clip.id&&(row.sessions>0||row.orders>0)));
 assert.equal(review().missingOfferClips,observed.length);
 for(const clip of observed)clip.organicOffer=offer;
 assert.equal(review().decision,'thresholds_met');
 posted[0].organicOffer=offer;
 posted[1].organicOffer={...offer,price:35};
 const mixed=review();
 assert.equal(mixed.mixedOffers,true);
 assert.equal(mixed.decision,'needs_data');
 assert.deepEqual([...new Set(mixed.offerRows.map(row=>row.offer?.price).filter(Number.isFinite))].sort(),[35,39]);
 const offerDate=L.day();
 const originalMetrics=p.metrics,originalOrders=p.orders;
 p.metrics=p.metrics.filter(row=>posted.slice(0,2).some(clip=>clip.id===row.creative)).map(row=>({...row,date:offerDate}));
 p.orders=[];
 assert.deepEqual(review().mixedOfferDays,[offerDate]);
 p.metrics=originalMetrics;
 p.orders=originalOrders;
 const [offerHeaders,...offerData]=L.parseCSV(L.organicPilotCsv({sku:p.sku,from,to:today,today,demo:false,
  returnsClosed:true,pilot:mixed,organic:L.reconcileOrganicClips(p,from,today)}));
 assert.equal(offerData[0][offerHeaders.indexOf('mixed_organic_offers')],'1');
 assert.ok(offerData.some(row=>row[offerHeaders.indexOf('row_type')]==='offer_clip'&&
  row[offerHeaders.indexOf('offer_price_usd')]==='35'));
 posted[1].organicOffer=offer;
 assert.equal(review().mixedOffers,false);
 assert.equal(review().decision,'thresholds_met');
 const firstMetric=p.metrics.find(row=>row.creative===posted[0].id);
 p.metrics=[...originalMetrics,{...firstMetric,date:today,sessions:8,orders:0,revenue:0,refundOrders:0,refunds:0}];
 delete posted[0].organicOffer;
 const missing=review();
 assert.equal(missing.missingOfferClips,1);
 assert.equal(missing.decision,'needs_data');
 assert.ok(missing.offerRows.some(row=>row.date===today&&row.sessions===8&&row.reported===0&&row.offer===null));
 posted[0].organicOffer=offer;
 const noSaleClip=p.posts.find(clip=>!observed.includes(clip));
 noSaleClip.organicOffer={...offer,price:35};
 p.metrics=[...originalMetrics,{...firstMetric,creative:noSaleClip.id,channel:L.slug(noSaleClip.channel),date:today,
  sessions:8,orders:0,revenue:0,refundOrders:0,refunds:0}];
 assert.equal(review().mixedOffers,true);
 assert.equal(review().decision,'needs_data');
 p.metrics=originalMetrics;
 const verifiedOrders=p.orders;
 const [first,...others]=verifiedOrders;
 p.orders=others;
 assert.equal(review().decision,'needs_data');
 assert.equal(review().differences.find(row=>row.date===first.date&&row.channel===first.organicChannel).paid,2);
 p.orders=[{...first,refunded:first.paid},...others];
 assert.equal(review().decision,'needs_data');
 assert.equal(review().differences.find(row=>row.date===first.date).fullyRefunded,1);
 p.orders=[{...first,organicChannel:'reels'},...others];
 assert.equal(review().decision,'needs_data');
 assert.equal(review().differences.length,2);
 const deliveryReview=review();
 assert.deepEqual(deliveryReview.deliveryReviewRows,[
  {date:first.date,channel:'reels',creative:first.organicClip,reason:'channel',count:1}
 ]);
 const [deliveryHeaders,...deliveryData]=L.parseCSV(L.organicPilotCsv({sku:p.sku,from,to:today,today,demo:false,
  returnsClosed:true,pilot:deliveryReview,organic:L.reconcileOrganicClips(p,from,today)}));
 const delivery=deliveryData.find(row=>row[deliveryHeaders.indexOf('row_type')]==='delivery_clip_review');
 assert.equal(delivery[deliveryHeaders.indexOf('delivery_clip_issue')],'channel');
 assert.equal(delivery[deliveryHeaders.indexOf('affected_delivered_orders')],'1');
 p.orders=[{...first,organicClip:'a1h1v1'},...others];
 assert.equal(review().decision,'needs_data');
 assert.deepEqual(review().differences.map(({creative,reported,paid})=>[creative,reported,paid]),[['a1h1v2',3,2]]);
 const [fields,summaryRow,issueRow]=L.parseCSV(L.organicPilotCsv({sku:p.sku,from,to:today,today,demo:false,
  returnsClosed:true,pilot:review(),organic:L.reconcileOrganicClips(p,from,today)}));
 const record=row=>Object.fromEntries(fields.map((field,index)=>[field,row[index]]));
 assert.equal(record(summaryRow).decision,'needs_data');
 assert.equal(record(summaryRow).returns_reviewed,'1');
 assert.equal(record(summaryRow).discrepancy_count,'1');
 assert.equal(record(issueRow).workspace_type,'live');
 assert.equal(record(issueRow).clip,'a1h1v2');
 assert.equal(record(issueRow).csv_paid_orders,'3');
 assert.equal(record(issueRow).ledger_paid_orders,'2');
 assert.equal(record(issueRow).decision,'');
 const trackedMetrics=p.metrics;
 const tracked=trackedMetrics.find(row=>row.date===first.date&&row.creative===first.organicClip);
 p.orders=[{...first,refunded:2.25},...others];
 p.metrics=trackedMetrics.map(row=>row===tracked?{...row,refunds:1}:row);
 const partial=review(false);
 assert.equal(partial.decision,'needs_data');
 assert.deepEqual(partial.differences,[]);
 assert.deepEqual(partial.refundDifferences,[
  {date:first.date,channel:first.organicChannel,reported:1,refunded:2.25,difference:-1.25}
 ]);
 const [,partialSummary,refundRow]=L.parseCSV(L.organicPilotCsv({sku:p.sku,from,to:today,today,demo:false,
  returnsClosed:false,pilot:partial,organic:L.reconcileOrganicClips(p,from,today)}));
 assert.equal(record(partialSummary).discrepancy_count,'0');
 assert.equal(record(partialSummary).refund_discrepancy_count,'1');
 assert.equal(record(refundRow).row_type,'refund_difference');
 assert.equal(record(refundRow).refund_difference_usd,'-1.25');
 p.metrics=trackedMetrics.map(row=>row===tracked?{...row,refunds:2.25}:row);
 assert.deepEqual(review(false).refundDifferences,[]);
 p.metrics=trackedMetrics.filter(row=>row!==tracked);
 assert.deepEqual(review(false).refundDifferences,[
  {date:first.date,channel:first.organicChannel,reported:null,refunded:2.25,difference:null}
 ]);
 p.orders=[{...first,organicClip:'a1h1v1'},...others];
 p.metrics=trackedMetrics.map(row=>row===tracked?{...row,orders:2,revenue:78,cost:36}:row)
  .concat({...tracked,creative:'unknown',orders:1,revenue:39,cost:18});
 assert.equal(review().decision,'thresholds_met');
 assert.equal(review().differences.length,0);
 p.metrics=trackedMetrics;
 p.orders=verifiedOrders;
 p.orders=verifiedOrders.map(({orderSource,organicClip,organicChannel,...order})=>order);
 assert.equal(review().decision,'needs_data');
 p.orders=verifiedOrders;
 p.checks[0]=false;
 assert.equal(review().decision,'needs_data');
 p.checks[0]=true;
 p.orders[0].status='Đang giao';
 p.orders[0].due=today;
 assert.equal(review().decision,'needs_data');
 p.orders[0].status='Yêu cầu trả';
 assert.equal(review().decision,'stop');
 p.orders[0].status='Đã hủy';
 assert.equal(review().decision,'stop');
 p.orders[0].status='Đã giao';
 p.costs.buffer=100;
 assert.equal(review().decision,'below_thresholds');
 p.metrics=p.metrics.map(row=>({...row,cost:row.revenue+10}));
 assert.equal(review().decision,'stop');
 p.orders=others;
 assert.equal(review().decision,'needs_data');
});
test('Reposted videos retain channel attribution but count as one independent clip',()=>{
 const workspace=passing(),p=workspace.products[0];
 const first=p.posts.find(clip=>clip.id==='a1h1v2'),second=p.posts.find(clip=>clip.id==='a2h1v1');
 const base=L.workflow(workspace,p).g;
 second.channel='reels';
 for(const row of p.metrics)if(row.creative===second.id)row.channel='reels';
 second.repostOf=first.id;
 const updated=L.workflow(workspace,p).g;
 assert.equal(updated.clips,base.clips-1);
 assert.equal(updated.a.orders,base.a.orders);
 assert.equal(updated.days,base.days);
 L.validateState(workspace);
 first.repostOf=second.id;
 assert.throws(()=>L.validateState(workspace),/Chọn clip gốc/);
});
test('Unassigned full refunds can invalidate a sale day even when the organic total stays above ten',()=>{
 const s=passing(),p=s.products[0];
 const metric=(date,creative,orders)=>({...p.metrics[0],date,creative,sessions:30,cart:0,checkout:0,orders,customers:orders,revenue:39*orders,cost:18*orders});
 const finalDate=L.day(-1);
 const clip=metric(finalDate,'a3h1v1',1),unattributed=metric(finalDate,'unknown',2);
 const total={...metric(finalDate,'total',3),sessions:60,content:6,refundOrders:1,refunds:39};
 p.metrics=[metric(L.day(-3),'a1h1v1',4),metric(L.day(-2),'a2h1v1',5),clip,unattributed,total];
 const totalWithoutRefund={...total,refundOrders:0,refunds:0};
 const beforeRefund={...p,metrics:p.metrics.map(row=>row===total?totalWithoutRefund:row)};
 const projected=options=>L.previewMetricAttribution(options.product,L.previewMetricImport(options.product.metrics,[options.total]))
  .map(({status,issue})=>[status,issue.row.creative,issue.reason,issue.missing]);
 assert.deepEqual(projected({product:beforeRefund,total}),[['new','a3h1v1','unallocated',1]]);
 assert.deepEqual(projected({product:p,total:totalWithoutRefund}),[['resolved','a3h1v1','unallocated',1]]);
 assert.deepEqual(projected({product:p,total}),[]);
 const conservative=L.workflow(s,p);
 assert.equal(conservative.g.conflict,false);
 assert.equal(conservative.g.a.orders-conservative.g.a.refundOrders,11);
 assert.deepEqual([conservative.g.days,conservative.g.clips,conservative.g.unresolved],[2,2,1]);
 assert.equal(conservative.stages[7].ok,false);
 assert.match(conservative.stages[7].why,/chưa phân bổ/);
 assert.equal(conservative.pass,false);
 assert.deepEqual(L.organicClipIssues(p,p.metrics).map(({row,reason,missing})=>[row.creative,reason,missing]),[
  ['a3h1v1','unallocated',1],['unknown','unknown',undefined]
 ]);
 Object.assign(unattributed,{refundOrders:1,refunds:39});
 const reconciled=L.workflow(s,p);
 assert.deepEqual([reconciled.g.days,reconciled.g.clips,reconciled.g.unresolved],[3,3,0]);
 assert.equal(reconciled.pass,true);
 p.posts.find(v=>v.id===clip.creative).channel='reels';
 assert.equal(L.workflow(s,p).g.days,2);
 assert.equal(L.organicClipIssues(p,[clip])[0].reason,'channel');
 p.posts.find(v=>v.id===clip.creative).channel='tiktok';
 const active=p.posts.find(v=>v.id===clip.creative);
 assert.equal(L.organicClipIssues(p,[{...clip,date:L.day(-10)}])[0].reason,'date');
 assert.equal(L.organicClipIssues(p,[{...clip,sessions:0}])[0].reason,'sessions');
 assert.equal(L.organicClipIssues(p,[{...clip,refundOrders:clip.orders}])[0].reason,'refunded');
 assert.deepEqual(L.organicClipIssues(p,[{...clip,medium:'paid'}]),[]);
 active.status='Ý tưởng';
 assert.equal(L.organicClipIssues(p,[clip])[0].reason,'publication');
 const delivered=p.orders.filter(o=>o.status==='Đã giao');
 delivered[0].refunded=delivered[0].paid;
 assert.equal(L.gate(p).delivered,delivered.length-1);
});
test('Paid links require a saved, in-scope decision with valid limits and expiry',()=>{
 const s=passing(),p=s.products[0],f=L.workflow(s,p);
 assert.equal(L.adDecisionStatus(p,f),'missing');
 const plan={status:'test',until:L.day(2),note:'Review the campaign daily',budget:50,maxCac:5,lossLimit:15};
 assert.throws(()=>L.adDecisionRecord(p,plan,{...f,pass:false}),/chưa đủ/);
 assert.throws(()=>L.adDecisionRecord(p,{...plan,maxCac:f.g.cap+.01},f),/vượt trần/);
 assert.throws(()=>L.adDecisionRecord(p,{...plan,lossLimit:0},f),/giới hạn/);
 assert.throws(()=>L.adDecisionRecord(p,{...plan,until:L.day(-1)},f),/ngày kết thúc/);
 p.adDecision=L.adDecisionRecord(p,plan,f);
 assert.equal(L.adDecisionStatus(p,f,L.day(2)),'ready');
 assert.equal(L.adDecisionStatus(p,f,L.day(3)),'expired');
 assert.equal(L.adDecisionStatus(p,{...f,pass:false}),'ineligible');
 assert.equal(L.adDecisionStatus(p,{...f,g:{...f.g,cap:4.99}}),'cap');
 assert.equal(L.adDecisionStatus({...p,offer:{...p.offer,url:'https://example.org/new'}},f),'scope');
 assert.equal(L.adDecisionStatus({...p,costs:{...p.costs,price:40}},f),'scope');
 assert.doesNotThrow(()=>L.validateState(s));
 const local=structuredClone(s),remote=structuredClone(s);
 local.products[0].adDecision=L.adDecisionRecord(local.products[0],{status:'stop',note:'Paused after reviewing results'},f);
 remote.products[0].buyer='Updated profile';
 const merged=L.mergeWorkspace(s,local,remote);
 assert.deepEqual(merged.conflicts,[]);
 assert.equal(merged.state.products[0].adDecision.status,'stop');
 assert.equal(merged.state.products[0].buyer,'Updated profile');
 remote.products[0].adDecision=L.adDecisionRecord(remote.products[0],{status:'organic',note:'Continue collecting organic data'},f);
 const conflict=L.mergeWorkspace(s,local,remote).conflicts.find(item=>item.kind==='adDecision');
 assert.ok(conflict);
 assert.equal(L.mergeWorkspace(s,local,remote,{[conflict.id]:'remote'}).state.products[0].adDecision.status,'organic');
});
test('Paid trial keeps its starting day and uses reconciled paid totals within the active period',()=>{
 const s=passing(),p=s.products[0],f=L.workflow(s,p),from=L.day(-2),today=L.day();
 const plan={status:'test',until:L.day(1),note:'Review spend daily',budget:30,maxCac:5,lossLimit:12};
 p.adDecision=L.adDecisionRecord(p,plan,f,from);
 delete p.adDecision.starts; // Saved before the starting day was stored separately.
 p.adDecision=L.adDecisionRecord(p,plan,f,today);
 assert.equal(p.adDecision.starts,from);
 const metric=(date,creative,spend,customers)=>({
  ...p.metrics[0],date,creative,medium:'paid',spend,customers,orders:customers,revenue:customers*39,cost:customers*18,content:0
 });
 const old=metric(L.day(-3),'total',100,2),total=metric(from,'total',10,2),part=metric(from,'a1h1v1',5,1);
 p.metrics.push(old,total,part,metric(L.day(1),'total',100,1),metric(L.day(2),'total',100,1));
 const clean=L.adTrialProgress(p,today);
 assert.deepEqual(clean.dates,[from]);
 assert.equal(clean.totals.spend,10);
 assert.equal(clean.totals.cac,5);
 assert.equal(clean.totals.profit,32);
 assert.equal(L.adDecisionStatus(p,f,today),'ready');
 part.spend=11;
 assert.equal(L.adDecisionStatus(p,f,today),'dataConflict');
 part.spend=5;
 p.metrics.push(metric(today,'total',20,0));
 const atBudget=L.adTrialProgress(p,today);
 assert.deepEqual(atBudget.limits,['budget','maxCac']);
 assert.equal(L.adDecisionStatus(p,f,today),'limit');
 p.adDecision={...p.adDecision,budget:100,lossLimit:12};
 p.metrics=p.metrics.filter(row=>row.medium!=='paid'||row.date<from||row.date>today);
 p.metrics.push(metric(today,'total',12,0));
 const loss=L.adTrialProgress(p,today);
 assert.equal(loss.totals.cac,null);
 assert.deepEqual(loss.limits,['lossLimit']);
 assert.equal(L.adTrialProgress(p,L.day(2)).to,L.day(1));
 assert.equal(L.adDecisionStatus(p,f,L.day(2)),'expired');
 assert.equal(L.adDecisionRecord(p,{...plan,until:L.day(4)},f,L.day(2)).starts,L.day(2));
});
test('Closing a trial preserves reconciled results and the closing decision as one workspace change',()=>{
 const s=passing(),p=s.products[0],f=L.workflow(s,p),end=L.day(-1);
 const plan={status:'test',until:end,note:'Original test plan',budget:30,maxCac:5,lossLimit:12};
 Object.assign(p,L.adDecisionUpdate(p,plan,f,L.day(-3)));
 const closingReport={...p.metrics[0],date:end,medium:'paid',creative:'total',orders:0,customers:0,spend:18,content:0};
 p.metrics.push(closingReport,{...closingReport,date:L.day(),spend:50});
 const amended=L.adDecisionUpdate(p,{...plan,budget:35},f,end);
 assert.equal(amended.adDecision.starts,L.day(-3));
 assert.equal(amended.adTrialHistory,undefined);
 const local=structuredClone(s),remote=structuredClone(s);
 const target=local.products[0];
 Object.assign(target,L.adDecisionUpdate(target,{status:'stop',note:'Stopped after the planned window'},f));
 const [archived]=target.adTrialHistory;
 assert.deepEqual([archived.closedOn,archived.archivedOn,archived.spend,archived.profit,archived.customers],[end,L.day(),18,-18,0]);
 assert.equal(archived.reason,'stop');
 assert.equal(archived.closeNote,'Stopped after the planned window');
 assert.equal(archived.budget,30);
 assert.equal(L.adDecisionUpdate(target,{status:'organic',note:'Use organic data first'},f).adTrialHistory,undefined);
 const replacement=L.adDecisionUpdate(p,{...plan,until:L.day(3)},f);
 assert.equal(replacement.adTrialHistory[0].reason,'expired');
 assert.equal(replacement.adDecision.starts,L.day());
 remote.products[0].metrics.find(row=>L.metricKey(row)===L.metricKey(closingReport)).spend=25;
 const merged=L.mergeWorkspace(s,local,remote);
 assert.deepEqual(merged.conflicts,[]);
 assert.equal(merged.state.products[0].adDecision.status,'stop');
 assert.equal(merged.state.products[0].adTrialHistory[0].spend,18);
 assert.equal(merged.state.products[0].metrics.find(row=>L.metricKey(row)===L.metricKey(closingReport)).spend,25);
 assert.doesNotThrow(()=>L.validateState(merged.state));
 merged.state.products[0].adTrialHistory[0].lastReport=L.day();
 assert.throws(()=>L.validateState(merged.state),/Lịch sử thử quảng cáo/);
 const withoutReport=structuredClone(p);
 withoutReport.metrics=withoutReport.metrics.filter(row=>row.medium!=='paid');
 const noData=L.adDecisionUpdate(withoutReport,{status:'stop',note:'No reports available'},f).adTrialHistory[0];
 assert.equal(noData.reportDays,0);
 assert.equal(noData.spend,undefined);
});
test('Checkout must match the current offer and keep payment-test amounts separate from payouts',()=>{
 const s=passing(),p=s.products[0];
 const check={date:L.day(),zip:'10001',result:'pass',note:'Test payment completed',observedSku:p.sku,item:39,shipping:0,tax:2.20,total:41.20};
 L.recordCheckout(p,check);
 assert.equal(L.checkoutStatus(p),'passed');
 assert.equal(L.workflow(s,p).stages[5].ok,true);
 p.checks[4]=false;
 assert.equal(L.workflow(s,p).stages[5].ok,false);
 p.checks[4]=true;
 for(const wrong of [{observedSku:'OTHER-SKU'},{shipping:5,total:46.20},{total:41.21}]){
  L.recordCheckout(p,{...check,...wrong});
  assert.equal(L.checkoutStatus(p),'mismatch');
  assert.equal(L.gate(p).pass,false);
 }
 L.recordCheckout(p,{date:check.date,zip:check.zip,note:'Payment was refused',result:'fail'});
 assert.equal(L.checkoutStatus(p),'failed');
 L.recordCheckout(p,check);
 p.costs.shippingIn=2;
 assert.equal(L.checkoutStatus(p),'scope');
 assert.equal(L.workflow(s,p).stages[5].ok,false);
 L.validateState(s);
 delete p.checkoutReview;
 assert.equal(L.checkoutStatus(p),'missing');
 assert.equal(L.workflow(s,p).canExport,true);
 assert.throws(()=>L.recordCheckout(p,{...check,note:'buyer@example.com'}),/biên bản|hợp lệ/);
});
test('Checkout explains changed scope and mismatched amounts while keeping the latest attempt and bounded history',()=>{
 const s=passing(),p=s.products[0];
 delete p.checkoutReview;
 const good={date:L.day(),zip:'10001',result:'pass',note:'Current payment test',observedSku:p.sku,item:39,shipping:0,tax:2,total:41};
 L.recordCheckout(p,{...good,zip:'90210',item:38,total:42});
 let result=L.checkoutComparison(p);
 assert.equal(result.status,'mismatch');
 assert.deepEqual(result.mismatches,[{key:'zip',expected:'10001',observed:'90210'},
  {key:'item',expected:39,observed:38},{key:'total',expected:40,observed:42}]);
 L.recordCheckout(p,good);
 assert.equal(L.recordCheckout(p,good),'duplicate');
 assert.equal(p.checkoutHistory.length,1);
 assert.equal(L.recordCheckout(p,{date:L.day(-1),zip:'10001',result:'fail',note:'Earlier payment failure'}),'history');
 assert.equal(p.checkoutReview.note,good.note);
 assert.equal(L.checkoutComparison(p,p.checkoutHistory[0]).trialStatus,'failed');
 assert.equal(L.checkoutStatus(p),'passed');
 const {expectedZip,...legacy}=p.checkoutReview;
 assert.equal(expectedZip,'10001');
 assert.equal(L.checkoutComparison(p,legacy).status,'passed');
 p.costs.price=42;
 p.quotes[0].zip='90210';
 result=L.checkoutComparison(p);
 assert.equal(result.status,'scope');
 assert.deepEqual(result.scopeChanges,[{key:'expectedItem',previous:39,current:42},{key:'expectedZip',previous:'10001',current:'90210'}]);
 for(let i=0;i<16;i++)L.recordCheckout(p,{...good,note:'Earlier trial '+i,date:L.day(-1),result:'fail'});
 assert.equal(p.checkoutHistory.length,L.checkoutHistoryLimit);
 L.validateState(s);
 p.checkoutHistory[0].note='private@example.com';
 assert.throws(()=>L.validateState(s),/Lịch sử checkout/);
});
test('Checkout quantity and currency drive the next task without changing an existing verified checkout',()=>{
 const s=passing(),p=s.products[0];
 assert.equal(L.checkoutStatus(p),'passed'); // Older records can lack both observations.
 const input={date:L.day(),zip:'10001',result:'pass',note:'Latest single-order attempt',observedSku:p.sku,item:39,shipping:0,tax:2,total:41};
 assert.throws(()=>L.recordCheckout(p,{...input,observedCurrency:'USD'}),/biên bản|hợp lệ/);
 L.recordCheckout(p,{...input,observedQuantity:2,observedCurrency:'CAD',item:38,shipping:2});
 assert.deepEqual(L.checkoutComparison(p).mismatches,[{key:'quantity',expected:1,observed:2},{key:'currency',expected:'USD',observed:'CAD'},
  {key:'total',expected:42,observed:41}]);
 let plan=L.checkoutPlan(p);
 assert.deepEqual(plan.tasks.map(t=>t.key),['listing','currency','totals','repeat']);
 assert.equal(plan.canCopy,true);
 assert.equal(L.workflow(s,p).next.why,plan.tasks[0].text);
 L.recordCheckout(p,{...input,observedQuantity:1,observedCurrency:'USD'});
 assert.equal(L.checkoutStatus(p),'passed');
 assert.deepEqual(L.checkoutPlan(p).tasks,[]);
 p.costs.price=40;
 p.quotes[0].zip='90210';
 plan=L.checkoutPlan(p);
 assert.deepEqual(plan.tasks.map(t=>t.key),['supply','pricing','repeat']);
 p.offer.url='';
 assert.equal(L.checkoutPlan(p).canCopy,false);
});
test('Checkout drafts reconcile available amounts and use the same scope as a saved attempt',()=>{
 const p=passing().products[0],before=structuredClone(p);
 const full={date:L.day(),zip:'10001',result:'pass',note:'Actual trial',observedSku:p.sku,
  observedQuantity:1,observedCurrency:'USD',item:38,shipping:0,tax:2,total:41};
 const partial=L.previewCheckout(p,{...full,note:'',observedCurrency:undefined});
 assert.deepEqual(partial,{status:'incomplete',computedTotal:40,mismatches:[{key:'total',expected:40,observed:41}]});
 const preview=L.previewCheckout(p,full);
 assert.deepEqual(preview,{status:'mismatch',computedTotal:40,
  mismatches:[{key:'item',expected:39,observed:38},{key:'total',expected:40,observed:41}]});
 const multi={...full,observedQuantity:2};
 assert.deepEqual(L.previewCheckout(p,multi).mismatches.map(row=>row.key),['quantity','total']);
 assert.equal(L.previewCheckout(p,{...full,item:39}).status,'passed');
 assert.equal(L.previewCheckout(p,{date:L.day(),zip:'10001',result:'fail',note:'Payment failed'}).status,'failed');
 assert.deepEqual(p,before);
 L.recordCheckout(p,full);
 assert.deepEqual(L.checkoutComparison(p).mismatches,preview.mismatches);
 L.recordCheckout(p,multi);
 assert.deepEqual(L.checkoutComparison(p).mismatches,L.previewCheckout(p,multi).mismatches);
});
test('Quote comparisons only pair current single-order quotes for the selected scope',()=>{
 const s=passing(),p=s.products[0], [first,second]=p.quotes;
 p.quotes=[first,{...second,zip:'90210'},{...second,id:'other-variant',variant:'Chỉ gồm móc'},
  {...second,id:'expired',quotedOn:L.day(-31),unit:1},{...second,id:'sample',kind:'sample',unit:1},
  {...second,id:'bulk',moq:2,unit:1},{...first,id:'same-supplier',name:'  XƯỞNG   A ',unit:1},
  {id:'legacy',name:'Legacy studio',note:'Old quote',unit:1,ship:0,duty:0,days:1}];
 L.validateState(s);
 const comparison=L.compareQuotes(p);
 assert.deepEqual(comparison.rows.map(row=>row.status),['ready','ready','ready','expired','sample','bulk','ready','incomplete']);
 assert.equal(comparison.count,1);
 assert.equal(L.workflow(s,p).canExport,false);
 assert.equal(L.gate(p).pass,false);
 p.quotes.push({...second,id:'matching',variant:first.variant.toUpperCase(),quotedOn:L.day(-30)});
 assert.equal(L.compareQuotes(p).count,2);
 assert.equal(L.workflow(s,p).canExport,true);
 assert.throws(()=>L.validateState({...s,products:s.products.map(row=>row===p?{...row,quotes:[{...first,zip:'9021'}]}:row)}),/ZIP/);
});
test('A newer dated quote supersedes a cheaper reading only for the same supplier, variant, SKU and ZIP',()=>{
 const original={id:'old',name:'Studio A',supplierSku:'A-01',variant:'4 mm rack',zip:'10001',kind:'single',
  moq:1,quotedOn:'2026-11-18',unit:6,ship:4,duty:0,days:5,note:'Confirmed for one rack'};
 const renewed={...original,id:'renewed',name:' studio  A ',quotedOn:'2026-12-14',unit:9};
 const quotes=[original,renewed,{...renewed,id:'other-supplier',name:'Studio B',unit:8},
  {...original,id:'other-zip',zip:'90210'},{...original,id:'other-sku',supplierSku:'A-02',unit:11},
  {...original,id:'other-variant',variant:'6 mm rack'},{...renewed,id:'same-day',unit:8.5}];
 const product={quotes,selected:original.id};
 const result=L.compareQuotes(product,'2026-12-15');
 assert.equal(result.selected.quote,original);
 assert.equal(result.selected.superseded,true);
 assert.deepEqual(result.groups[0].offers.map(({quote})=>quote.id),['other-supplier','same-day']);
 assert.equal(result.count,2);
 for(const id of ['other-zip','other-sku','other-variant'])assert.notEqual(result.rows.find(({quote})=>quote.id===id).superseded,true);
 assert.equal(L.compareQuotes({quotes:[original,{...renewed,kind:'sample'}],selected:original.id},'2026-12-15').selected.superseded,undefined);
});

test('Renewing prices retains the sample, while changing its scope or retesting keeps the previous findings',()=>{
 const s=passing(),p=s.products[0],original=p.quotes[0];
 const reviseQuote=changes=>{
  const next={...p.quotes[0],...changes};
  L.applyQuote(p,next);p.quotes[0]=next;
 };
 const first=p.sample;
 reviseQuote({unit:original.unit+1,quotedOn:L.day()});
 assert.deepEqual(p.sample,first);
 assert.deepEqual(p.checks.slice(0,5),[true,true,true,true,false]);
 assert.equal(p.costs.unit,original.unit+1);
 reviseQuote({days:10,zip:'90210'});
 assert.equal(p.sample,first);
 assert.deepEqual(p.checks.slice(0,5),[true,false,true,false,false]);
 L.recordSample(p,{...first,note:'Second measurement',result:'fail'});
 assert.equal(p.sample.result,'fail');
 assert.equal(p.sampleHistory[0].note,first.note);
 reviseQuote({variant:'Different kit contents'});
 assert.equal(p.sample,undefined);
 assert.ok(p.checks.slice(0,5).every(v=>!v));
 assert.deepEqual(p.sampleHistory.map(x=>[x.variant,x.result]),[[original.variant,'fail'],[original.variant,'pass']]);
 L.recordSample(p,{date:L.day(),note:'Third measurement',result:'pass'});
 L.applyQuote(p,null);p.quotes=[];
 L.validateState(s);
 assert.equal(p.sampleHistory[0].variant,'Different kit contents');
 assert.equal(p.sampleHistory[0].supplier,original.name);
});
test('structured inspections derive the outcome and travel with the original sample in history',()=>{
 const s=passing(),p=s.products[0];
 const date=L.day(),note='Checked the bracket, contents and carton.';
 const complete=Object.fromEntries(Object.keys(L.sampleCriteria).map(key=>[key,'pass']));
 const unchecked={...complete,demo:'unchecked'},failed={...unchecked,packaging:'fail'};
 assert.equal(L.sampleInspectionResult(unchecked),null);
 assert.equal(L.sampleInspectionResult(failed),'fail');
 assert.equal(L.sampleInspectionResult({...complete,extra:'unchecked'}),null);
 assert.throws(()=>L.recordSample(p,{date,note,result:'pass',inspection:failed}),/không khớp/);
 L.recordSample(p,{date,note,result:'fail',inspection:failed});
 assert.equal(p.checks[0],false);
 L.recordSample(p,{date,note,result:'pass',inspection:complete});
 const count=p.sampleHistory.length;
 L.recordSample(p,{date,note,result:'pass',inspection:{...complete}});
 assert.equal(p.sampleHistory.length,count);
 assert.deepEqual(p.sampleHistory[0].inspection,failed);
 assert.deepEqual(p.sample.inspection,complete);
 assert.equal(p.checks[0],true);
 L.validateState(s);
 p.sampleHistory[0].inspection={...complete};
 assert.throws(()=>L.validateState(s),/Lịch sử mẫu/);
});
test('Duplicate domains and mismatched samples cannot advance',()=>{
 const s=passing(),p=s.products[0];p.evidence.forEach((e,i)=>e.url='https://www.example.com/'+i);
 assert.equal(L.inspect(p).pass,false);
 assert.throws(()=>L.validateState({...s,nominee:'invalid'}));
 p.sample.quote='q2';assert.throws(()=>L.validateState(s));assert.equal(L.workflow(s,p).canExport,false);
});
test('Content schedule separates due drafts, duplicate links, incomplete posts and attributable clips',()=>{
 const today='2026-12-15',earlier='2026-12-14',future='2026-12-16';
 const posted={id:'good',status:'Đã đăng',date:today,hook:'Opening',demo:'Product test',link:'https://example.test/good'};
 const clips=[posted,{...posted,id:'duplicate-1',link:'https://example.test/shared'},
  {...posted,id:'duplicate-2',link:'https://example.test/shared'},
  {...posted,id:'incomplete',date:future,hook:'',demo:'',link:''},
  {...posted,id:'due',status:'Đã dựng',date:earlier,link:''},
  {...posted,id:'upcoming',status:'Ý tưởng',date:future,link:''}];
 const schedule=L.contentSchedule(clips,today);
 assert.deepEqual(schedule.map(({clip,gaps,due,ready})=>[clip.id,gaps,due,ready]),[
  ['good',[],false,true],['duplicate-1',['duplicate'],false,false],['duplicate-2',['duplicate'],false,false],
  ['incomplete',['hook','demo','future','link'],false,false],['due',[],true,false],['upcoming',[],false,false]
 ]);
});

test('Content calendar exports only dated drafts, preserves all-day dates and folds UTF-8 lines',()=>{
 const product=L.draftProduct('Calendar fixture','RACK-01');
 product.angles[0]='Thử thực tế; có, số liệu\\nhiều dòng\n'.repeat(4);
 Object.assign(product.posts[0],{date:'2026-12-17',hook:'Internal draft copy'});
 Object.assign(product.posts[1],{date:'2026-12-18',status:'Đã đăng'});
 const now=new Date('2026-12-16T23:56:00.500Z');
 const calendar=L.contentCalendar(product,now);
 const lines=calendar.split('\r\n');
 assert.equal(lines.filter(line=>line==='BEGIN:VEVENT').length,1);
 assert.ok(lines.every(line=>Buffer.byteLength(line,'utf8')<=75));
 const unfolded=calendar.replace(/\r\n /g,'');
 assert.match(unfolded,/DTSTAMP:20261216T235600Z\r\nDTSTART;VALUE=DATE:20261217/);
 assert.ok(unfolded.includes('Thử thực tế\\; có\\, số liệu\\\\nhiều dòng\\n'));
 assert.doesNotMatch(unfolded,/Internal draft copy|20261218|ATTENDEE|ORGANIZER/);
 const id=lines.find(line=>line.startsWith('UID:'));
 product.posts[0].date='2026-12-18';
 assert.ok(L.contentCalendar(product,now).split('\r\n').includes(id));
 product.posts[0].date='';
 assert.equal(L.contentCalendar(product,now),'');
});

test('Workspace flags current research by its reading date or measured period end after 90 days',()=>{
 const today='2026-12-13',atLimit=new Date(Date.parse(today)-90*86400000).toISOString().slice(0,10);
 const prior=new Date(Date.parse(today)-91*86400000).toISOString().slice(0,10);
 const discovery={evidence:{rows:[
  {readOn:atLimit,period:[prior,atLimit],monthlyVolume:0},
  {readOn:prior,period:null,monthlyVolume:null},
  {readOn:today,period:[prior,prior]},
  {readOn:today,period:null}
 ]},history:[{evidence:{rows:[{readOn:prior,period:null}]}}]};
 const dates=evidence=>L.workspaceResearchDates({opportunityDiscovery:discovery,opportunityPlanner:{evidence}},today);
 assert.deepEqual(dates({readOn:atLimit,period:['2026-09','2026-09']}),{planner:false,discovery:2,discoveryTotal:4});
 assert.deepEqual(dates({readOn:prior,period:['2026-09','2026-09']}),{planner:true,discovery:2,discoveryTotal:4});
 assert.deepEqual(dates({readOn:today,period:['2026-08','2026-08']}),{planner:true,discovery:2,discoveryTotal:4});
 assert.deepEqual(L.workspaceResearchDates({opportunityDiscovery:{history:discovery.history}},today),
  {planner:false,discovery:0,discoveryTotal:0});
});

test('Workspace puts order exceptions before metric discrepancies and the nominated SKU',()=>{
 const focused=L.draftProduct('Nominated','A'),metrics=L.draftProduct('Reconcile','B'),fulfillment=L.draftProduct('Resolve delivery','C');
 const today=L.day(),earlier=L.day(-1),s={products:[focused,metrics,fulfillment],nominee:focused.id,demo:false};
 fulfillment.orders=[{due:earlier,status:'Đang giao'},{due:earlier,status:'Yêu cầu trả'},
  {due:earlier,status:'Đã giao'},{due:today,status:'Đang giao'}];
 const row={...L.demoState().products[0].metrics[0],date:today};
 metrics.metrics=[{...row,creative:'total',sessions:10},{...row,sessions:20}];
 const tasks=L.workspaceTasks(s);
 assert.deepEqual(tasks.map(t=>t.product.sku),['C','B','A']);
 assert.deepEqual(tasks.map(t=>t.urgent),[true,true,false]);
 assert.deepEqual(tasks.map(t=>t.next.page),['truck','chart','search']);
 assert.deepEqual(tasks.map(t=>t.next.anchor),['order-result-count','metric-rollups',undefined]);
 assert.equal(tasks[0].delayed,1);
 assert.equal(tasks[0].returns,1);
 assert.equal(tasks[1].conflict,true);
 assert.equal(tasks[2].focus,true);
 assert.equal(s.nominee,focused.id);
 assert.equal(focused.orders.length,0);
});
test('Workspace surfaces paid limits and expired trials with a path to the saved decision',()=>{
 const s=passing(),p=s.products[0],f=L.workflow(s,p);
 const template={status:'test',until:L.day(2),budget:30,maxCac:5,lossLimit:15,note:'Review performance daily'};
 p.adDecision=L.adDecisionRecord(p,template,f);
 assert.equal(L.workspaceTask(s,p).adAlert,null);
 const expired={...structuredClone(p),id:'expired',sku:'EXPIRED'};
 expired.adDecision=L.adDecisionRecord(expired,{...template,until:L.day(-1)},f,L.day(-2));
 const resolved={...structuredClone(p),id:'stopped',sku:'STOPPED'};
 resolved.adDecision=L.adDecisionRecord(resolved,{status:'stop',note:'Review completed'},f);
 const delivery=L.draftProduct('Late parcel','PARCEL');
 delivery.orders=[{due:L.day(-1),status:'Đang giao'}];
 p.metrics.push({...p.metrics[0],date:L.day(),creative:'total',medium:'paid',spend:30});
 s.products=[resolved,p,expired,delivery];
 const tasks=L.workspaceTasks(s);
 assert.deepEqual(tasks.map(t=>t.product.id),[delivery.id,p.id,expired.id,resolved.id]);
 assert.deepEqual(tasks[1].adAlert,{status:'limit',limits:['budget','lossLimit']});
 assert.deepEqual(tasks[1].next,{name:'Quyết định quảng cáo',page:'wallet',anchor:'ad-decision'});
 assert.equal(tasks[2].adAlert.status,'expired');
 assert.equal(tasks[3].adAlert,null);
 p.orders[0].status='Yêu cầu trả';
 const both=L.workspaceTask(s,p);
 assert.equal(both.next.page,'truck');
 assert.equal(both.adAction.page,'wallet');
 assert.equal(L.workspaceTask({...s,demo:true},p).adAlert,null);
});
test('The board flags only the applied quote in its last week or after expiry',()=>{
 const s=passing(),p=s.products[0],selected=p.quotes.find(quote=>quote.id===p.selected);
 const unused=p.quotes.find(quote=>quote.id!==p.selected);
 unused.quotedOn=L.day(-45);
 selected.quotedOn=L.day(-22);
 assert.equal(L.workspaceTask(s,p).quoteAlert,null);
 for(const [age,daysLeft,through,status] of [[23,7,L.day(7),'ready'],[30,0,L.day(),'ready'],[31,-1,L.day(-1),'expired']]){
  selected.quotedOn=L.day(-age);
  const task=L.workspaceTask(s,p);
  assert.deepEqual(task.quoteAlert,{daysLeft,through});
  assert.equal(task.urgent,true);
  assert.equal(task.next,task.quoteAction);
  assert.equal(task.quoteAction.anchor,'quote-applied');
  assert.equal(L.compareQuotes(p).selected.status,status);
 }
 assert.equal(L.workspaceTask({...s,demo:true},p).quoteAlert,null);
 L.applyQuote(p,null);
 assert.equal(L.workspaceTask(s,p).quoteAlert,null);
});
test('Price floors use fees, reserves and adverse scenario; unknown costs stay unknown',()=>{
 const c=L.demoState().products[0].costs;
 const {minPrice,maxLanded}=L.economics(c);
 assert.equal(maxLanded,23);assert.equal(minPrice,29.63);
 assert.equal(L.economics(L.draftProduct().costs).minPrice,null);
 assert.equal(L.economics({...c,rate:100}).minPrice,null);
 assert.equal(L.economics({...c,discount:6,shippingIn:100}).minPrice,6);
});
test('Cost scenarios include CAC once, preserve the baseline and enforce the saved discount',()=>{
 const costs={price:40,discount:5,shippingIn:2,unit:10,ship:4,duty:1,rate:5,flat:1,reserve:2,other:1,keep:4,buffer:3};
 const assumptions={price:42,landed:18,reserve:3,cac:5};
 const report=L.costScenario(costs,assumptions);
 assert.deepEqual(report.baseline,L.calc(costs));
 assert.equal(report.projected.cost,24.95);
 assert.deepEqual(report.afterCac,{baseline:11.15,projected:9.05});
 assert.deepEqual(report.headroom,{baseline:4.15,projected:2.05});
 assert.equal(report.projected.minPrice,39.85);
 assert.equal(report.projected.maxLanded,20.05);
 assert.equal(costs.unit,10);
 assert.equal(costs.reserve,2);
 assert.equal(L.costScenario(costs,{...assumptions,price:4.99}),null);
 assert.equal(L.costScenario(costs,{...assumptions,landed:0}),null);
 assert.equal(L.costScenario(costs,{...assumptions,cac:null}),null);
 const zipScenario=L.costScenario(costs,{...assumptions,shippingIn:6.25});
 assert.deepEqual(zipScenario.baseline,report.baseline);
 assert.equal(zipScenario.projected.revenue,43.25);
 assert.equal(zipScenario.projected.cost,25.16);
 assert.equal(zipScenario.afterCac.projected,13.09);
 assert.equal(zipScenario.projected.minPrice,35.60);
 assert.equal(L.costScenario(costs,{...assumptions,shippingIn:0}).projected.revenue,37);
 assert.equal(L.costScenario(costs,{...assumptions,shippingIn:-1}),null);
 assert.equal(costs.shippingIn,2);
 assert.equal(L.costScenario({...costs,rate:100},assumptions).projected.minPrice,null);
});
test('Workspace serializes saves, coalesces intermediate snapshots and never uploads sample data',async()=>{
 const sent=[];
 let resume;
 const wait=new Promise(resolve=>{resume=resolve});
 const w=L.workspaceWriter(3,async ({revision,state})=>{sent.push([revision,state.x]);await wait;return {revision:revision+1}},()=>{});
 assert.throws(()=>w.queue({demo:true}));const data={x:1};
 const start=w.queue(data);data.x=2;w.queue(data);data.x=3;w.queue(data);
 let idleRevision;
 const idle=w.whenIdle().then(()=>{idleRevision=w.status().revision;});
 assert.equal(w.status().dirty,true);assert.equal(idleRevision,undefined);resume();await Promise.all([start,idle]);
 assert.deepEqual(sent,[[3,1],[4,3]]);assert.equal(w.status().dirty,false);
 assert.equal(w.status().revision,5);assert.equal(idleRevision,5);
 assert.deepEqual(w.baseline(),{x:3});
 w.baseline().x=4;
 assert.deepEqual(w.baseline(),{x:3});
});
test('Conflicts keep dirty state and prevent implicit overwrite; temporary errors retry explicitly',async()=>{
 let attempts=0;
 const w=L.workspaceWriter(2,async ()=>{attempts++;throw Object.assign(new Error(),{status:409})},()=>{},{x:0});
 await w.queue({x:1});w.queue({x:2});assert.throws(()=>w.retry());
 const reopened=L.workspaceWriter(1,async()=>{throw Object.assign(Error('instance changed'),{status:412})},()=>{});
 await reopened.queue({x:1});
 assert.throws(()=>reopened.retry());
 assert.equal(reopened.status().dirty,true);
 assert.equal(attempts,1);assert.equal(w.status().dirty,true);assert.equal(w.status().revision,2);assert.deepEqual(w.baseline(),{x:0});
 const z=L.workspaceWriter(2,async()=>{if(attempts++===1)throw new Error('offline');return {revision:3}},()=>{});
 await z.queue({x:1});assert.equal(z.status().dirty,true);await z.retry();assert.equal(z.status().dirty,false);
});
test('A stale workspace merges disjoint SKU edits and report rows without carrying an unchecked combined report forward',()=>{
 const base=passing(),mine=structuredClone(base),remote=structuredClone(base);
 const local=mine.products[0],stored=remote.products[0];
 local.buyer='Local buyer segment';stored.query='Remote keyword';
 mine.products[1].name='Local second SKU';remote.products[2].name='Remote third SKU';
 local.metrics[0].sessions+=1;stored.metrics[1].sessions+=2;
 local.orders[0].note='Local note';stored.orders[1].note='Remote note';
 const {state,conflicts}=L.mergeWorkspace(base,mine,remote);
 assert.deepEqual(conflicts,[]);
 assert.equal(state.products[0].buyer,local.buyer);assert.equal(state.products[0].query,stored.query);
 assert.equal(state.products[1].name,mine.products[1].name);assert.equal(state.products[2].name,remote.products[2].name);
 assert.equal(state.products[0].metrics[0].sessions,local.metrics[0].sessions);
 assert.equal(state.products[0].metrics[1].sessions,stored.metrics[1].sessions);
 assert.equal(state.products[0].orders[0].note,local.orders[0].note);
 assert.equal(state.products[0].orders[1].note,stored.orders[1].note);
 assert.deepEqual(state.products[0].checks.slice(5),[false,false]);
 assert.doesNotThrow(()=>L.validateState(state));
});
test('Conflicting values require a scoped choice and a new attribution link drops the related check',()=>{
 const base=passing(),mine=structuredClone(base),remote=structuredClone(base);
 const local=mine.products[0],stored=remote.products[0];
 local.metrics[0].sessions+=1;stored.metrics[0].sessions+=2;
 local.offer.code='new-local-offer';stored.buyer='Confirmed elsewhere';
 mine.nominee=mine.products[1].id;remote.nominee=remote.products[2].id;
 const preview=L.mergeWorkspace(base,mine,remote);
 const choices=Object.fromEntries(preview.conflicts.map(item=>[item.id,item.kind==='metric'?'remote':'mine']));
 assert.deepEqual(preview.conflicts.map(item=>item.kind),['metric','nominee']);
 const {state}=L.mergeWorkspace(base,mine,remote,choices);
 assert.equal(state.nominee,mine.nominee);
 assert.equal(state.products[0].offer.code,local.offer.code);
 assert.equal(state.products[0].buyer,stored.buyer);
 assert.equal(state.products[0].metrics[0].sessions,stored.metrics[0].sessions);
 assert.equal(state.products[0].checks[5],false);
});

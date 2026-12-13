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
 for(const [text,kind] of [['pet hair on couch','problem'],['how to remove dog hair from sofa','problem'],['dog hair remover free pattern PDF','noise'],['ChomChom pet hair roller','brand'],['kitchen spice rack','unrelated'],['pet hair roller vs scraper','ambiguous']])assert.equal(D.entity(text,topic).kind,kind);
 assert.equal(run({reports:[]}).candidates.length,0);
});
test('Demand requires six complete consecutive months, not current partial month or a one-month spike',()=>{
 const rising=D.trend([...history().reverse(),{month:'2026-12',volume:0}],asOf);
 assert.equal(rising.status,'rising');assert.equal(rising.before,20);assert.equal(rising.after,32);assert.equal(rising.span,'2026-06 → 2026-11');
 assert.equal(D.trend(history([0,0,0,50,55,60]),asOf).status,'low-base');
 assert.equal(D.trend(history([10,12,10,10,10,100]),asOf).status,'spike');
 assert.equal(D.trend(history([30,30,30,20,20,20]),asOf).status,'declining');
 assert.equal(D.trend(history().slice(1),asOf).status,'gaps');
 assert.equal(D.trend(history().slice(0,5),asOf).status,'stale');
 assert.equal(D.trend([...history(),history()[0]],asOf).status,'duplicate');
 assert.equal(D.trend(history([10,10,10,10,null,10]),asOf).status,'gaps');
});
test('Source, date and geography must match. Incomplete windows never join across different searches',()=>{
 for(const r of [report([key],{market:'UK'}),report([key],{market:'unknown'}),report([key],{runAt:'2026-12-15'}),report([key],{runAt:'2025-12-31'}),report([key],{startDate:'2026-11-01'}),report([{...key,market:'UK'}])])assert.equal(run({reports:[r]}).candidates.length,0);
 const split=run({reports:[report([{...key,monthly:history().slice(0,3)},{...key,keyword:'pet hair roller',monthly:history().slice(3)}])]});
 assert.equal(split.candidates[0].signals.emerging,false);
 assert.equal(run({reports:[report([key],{runAt:'2026-11-10'})]}).candidates[0].signals.emerging,false);
 const variant=report([{...key,keyword:'pet hair roller',monthly:history([100,100,100,40,50,30])}]);
 assert.equal(run({reports:[report([key]),variant]}).candidates[0].signals.trend.status,'conflict');
});
test('Correlated keyword and ad signals are capped, repeated rows cannot fabricate purchases',()=>{
 const a=run().candidates[0],b=run({reports:[report([key,key]),report([key]),report([key],{provider:'keywordtool',platform:'amazon'})]}).candidates[0];
 assert.equal(a.score,25);assert.equal(b.score,a.score);assert.equal(b.signals.volume,80);assert.equal(b.keywords.length,1);
 assert.equal(a.stage,'investigate');assert.equal(b.signals.soldUnits,null);
 const sug=run({reports:[report([key],{provider:'keywordio_observation'})]}).candidates[0];
 assert.equal(sug.signals.volume,null);assert.equal(sug.signals.emerging,false);
 assert.equal(run({reports:[report([{...key,monthly:[],volume:0}])]}).candidates[0].signals.volume,0);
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


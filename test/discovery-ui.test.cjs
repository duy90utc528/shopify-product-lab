'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validSeed,buildPlan,hostReport,listingRows,marketingPayload}=require('../discovery.js');
test('builds exactly one auditable call per configured discovery source from one seed',()=>{
 assert.equal(validSeed(' buyer@example.com '),'');
 assert.equal(validSeed('pet hair on sofa'),'pet hair on sofa');
 const plan=buildPlan('pet hair on sofa',{dataforseo_ideas:true,keywordtool:false});
 assert.equal(plan.length,2);assert.equal(plan.filter(x=>x.enabled).length,1);
 assert.deepEqual(plan.map(x=>x.query),[
  {provider:'dataforseo_ideas',keyword:'pet hair on sofa'},
  {provider:'keywordtool',keyword:'pet hair on sofa',platform:'amazon',suggestionKind:'suggestions'}
 ]);
 assert.ok(plan.every(x=>x.paid));
});
test('rejects differently scoped response instead of putting it into a US marketplace search',()=>{
 const job={id:'keywordtool'};
 assert.throws(()=>hostReport({provider:'keywordtool',platform:'google',rows:[]},job),/khớp/);
 const x=hostReport({provider:'keywordtool',platform:'amazon',rows:[{keyword:'reusable pet hair roller'}]},job);
 assert.equal(x.market,'US');assert.equal(x.rows.length,1);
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

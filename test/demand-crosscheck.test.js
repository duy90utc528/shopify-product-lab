const {test}=require('node:test');
const assert=require('node:assert/strict');
const {compare}=require('../demand-crosscheck.js');
const {analyze}=require('../research-trends.js');
const {imported}=require('../keyword-lab.js');
const seed='small bathroom towel organizer',today='2026-12-13';
function fixtures({geo='United States',pSeed=seed,tSeed=seed,volume='1K - 10K',us=true,endDate='2026-11-30',points=[20,20,20,20,40,40,40,40]}={}){
 const trendText='Category: All categories\n\nWeek,'+tSeed+': ('+geo+')\n'+points.map((n,i)=>new Date(Date.parse('2026-10-11')+i*7*86400000).toISOString().slice(0,10)+','+n).join('\n');
 return [analyze(trendText,today),imported('Keyword,Avg. monthly searches\n'+pSeed+','+volume+'\n','planner_csv',us,'google',{startDate:'2025-12-01',endDate})];
}
const run=(a,b,web=true)=>compare(seed,a,b,{web},today);
test('real parsers match the same seed; keep normalized interest and range separate',()=>{
 const r=run(...fixtures());
 assert.equal(r.conclusion,'research');assert.equal(r.direction,'up');
 assert.deepEqual(r.trend.recent,[40,40]);
 assert.deepEqual(r.planner.volumeRange,{lower:1000,upper:10000});
 assert.equal(r.planner.volume,null);
 assert.equal(run(...fixtures({points:[40,40,40,40,20,20,20,20]})).conclusion,'check_context');
});
test('wrong term, unconfirmed geography, network, unconfirmed period and stale periods do not qualify',()=>{
 assert.equal(run(...fixtures({pSeed:'towel rack'})).plannerStatus,'no_match');
 assert.equal(run(...fixtures({tSeed:'towel rack'})).trendStatus,'no_match');
 assert.equal(run(...fixtures({geo:'Canada'})).trendStatus,'scope');
 assert.equal(run(...fixtures({us:false})).plannerStatus,'scope');
 assert.equal(run(...fixtures(),false).trendStatus,'scope');
 assert.equal(run(...fixtures({endDate:'2026-06-01'})).plannerStatus,'stale');
 assert.equal(run(...fixtures({endDate:'2027-01-01'})).plannerStatus,'period');
});
test('explicit zero, low baseline, single spike and missing reports are not rejection or proof',()=>{
 assert.equal(run(...fixtures({volume:'0'})).plannerStatus,'thin');
 assert.equal(run(...fixtures({volume:''})).plannerStatus,'no_value');
 assert.equal(run(...fixtures({points:[0,0,1,0,10,10,10,10]})).trendStatus,'thin');
 assert.equal(run(...fixtures({points:[10,10,10,10,0,0,0,100]})).trendStatus,'thin');
 assert.equal(run(null,null).conclusion,'insufficient');
});

'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {analyze,memo}=require('../research-trends.js');
const lines=['2026-10-11','2026-10-18','2026-10-25','2026-11-01','2026-11-08','2026-11-15','2026-11-22','2026-11-29','2026-12-06'];
const make=(nums,dates=lines)=>'Category: All categories\n\nWeek,Kit: (United States)\n'+dates.map((x,i)=>x+','+nums[i]).join('\n');
test('uses equal completed windows, ignores unfinished week and flags US tag',()=>{
 const r=analyze(make([10,10,10,10,15,15,15,15,100]),'2026-12-11');
 assert.equal(r.ignored,1);assert.equal(r.us,true);
 assert.deepEqual(r.terms[0].change,[50,50]);
 assert.deepEqual(r.period.recent,['2026-11-08','2026-12-05']);
});
test('a likely zero denominator remains unknown instead of fabricated growth',()=>{
 const r=analyze(make(['<1',0,0,0,0,0,0,20,0]),'2026-12-11');
 assert.equal(r.terms[0].change,null);
 assert.equal(r.terms[0].spike,true);
 assert.match(memo(r),/không tính %/);
});
test('rejects missing dates, non-weekly inputs, bogus scores and insufficient history',()=>{
 assert.throws(()=>analyze(make([0,0,0,0,0,0,0,0],[...lines.slice(0,4),...lines.slice(5)]),'2026-12-11'),/liên tục/);
 assert.throws(()=>analyze('Day,Kit\n2026-12-06,7','2026-12-11'),/theo tuần/);
 assert.throws(()=>analyze(make(Array(9).fill(101)),'2026-12-11'),/0–100/);
 assert.throws(()=>analyze(make(Array(8).fill(1),lines.slice(1)),'2026-12-11'),/ít nhất 8/);
});

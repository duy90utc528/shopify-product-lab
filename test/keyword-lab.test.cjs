'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {normalize,imported,exportRows,metric,intent,csvText}=require('../keyword-lab.js');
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
 const {cluster,monthlyShift}=require('../keyword-lab.js');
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

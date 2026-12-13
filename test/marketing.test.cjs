'use strict';
const { test }=require('node:test');
const assert=require('node:assert/strict');
const M=require('../marketing-lab.js');
const Keyword=require('../keyword-lab.js');
const Lab=require('../core.js');
const when='2026-12-13T05:00:03Z';
function useCase(){
 const report=Keyword.imported('Top queries,Clicks,Impressions,CTR,Position\nbeginner needlepoint bag charm kit,0,27,0%,8.3\nbuy twin bag charm kit,2,40,5%,7\none kit vs two kits,1,30,3.3%,10','gsc_csv',true);
 const file=Keyword.exportRows(report.rows.map(row=>({report:{...report,runAt:when},row})),when);
 const brief={product:'Twin charm test kit',audience:'Two adult beginners in the US',phrase:'Which thread do I use first?',origin:'Synthetic QA notes',pain:'Choosing a thread',objection:'Do I need another needle?',alternative:'Two individual kits',mechanism:'Color-matched thread packets',proof:'Synthetic QA: two packets in sample',reference:'Synthetic internal video reference',offer:'Two kits for USD 34 (test)',shipping:'Test: US delivery 7 days',returns:'Test: 14 days unopened',answer:'Synthetic QA: two needles included.'};
 return {rows:M.parseRows(file),chosen:0,brief,locale:'en',edits:{},verified:true,approved:true};
}
test('Keyword Lab export → Marketing Lab preserves US source, run date, zero and unknown, separates intent',()=>{
 const s=useCase();
 assert.equal(s.rows[0].provider,'gsc_csv');assert.equal(s.rows[0].runAt,when);
 assert.equal(s.rows[0].clicks,0);assert.equal(s.rows[0].impressions,27);assert.equal(s.rows[0].volume,undefined);
 assert.match(s.rows[0].note,/US/);
 assert.deepEqual(M.sortRows(s.rows).map(x=>x.type),['buy','compare','learn']);
 assert.deepEqual(s.rows.map((r,chosen)=>M.plan({...s,chosen}).angle.id),['a1','a3','a2']);
 assert.equal(M.detect('how to fix a loose stitch','solve'),'learn');
 assert.equal(M.detect('stitch kit'),'unknown');
});
test('3 distinct hypotheses × 2 hooks × 2 takes use stable OneLab creative IDs and never imply sales',()=>{
 const s=useCase(),p=M.plan(s);
 assert.equal(p.angles.length,3);assert.equal(new Set(p.angles.map(a=>a.kpi)).size,3);
 for(const a of p.angles){
  assert.equal(a.hooks.length,2);assert.notEqual(...a.hooks);
  assert.ok(a.shot&&a.proof&&a.next&&a.cta);
  assert.ok(a.hypothesis.includes('Two adult beginners in the US'));
 }
 assert.match(p.angle.hooks[0],/Choosing a thread/);
 const table=Lab.parseCSV(M.experiments(p));
 assert.equal(table.length,13);assert.deepEqual(table.slice(1).map(r=>r[0]).sort(),Lab.draftProduct().posts.map(v=>v.id).sort());
 assert.ok(table.slice(1).every(r=>r.at(-1).includes('VERIFY')));
});
test('No claimed proof until independent evidence, pricing and copy are confirmed',()=>{
 const s=useCase();
 for(const item of [{...s,verified:false},{...s,approved:false},{...s,brief:{...s.brief,reference:''}},{...s,brief:{...s.brief,returns:''}}]){
  const p=M.plan(item);
  assert.ok(p.landing.every(x=>!x.open));
  assert.doesNotMatch(M.html(p)+M.markdown(p),/two packets in sample|USD 34/);
  assert.match(M.html(p),/review required/);
 }
 const complete=M.plan(s),out=M.html(complete);
 assert.ok(complete.landing.every(x=>x.open));assert.match(out,/two packets in sample/);
 assert.doesNotMatch(out,/internal video reference|Which thread do I use first|<script|<form|<a /i);
 assert.match(out,/<button disabled>/);assert.match(out,/noindex/);
 const noVoice=M.plan({...s,brief:{...s.brief,origin:''}});
 assert.equal(noVoice.angles[0].voice,'');assert.ok(noVoice.angles[0].missing.length);
});
test('Changing angle and language changes the brief, while edited text and sources round-trip with approvals reset',()=>{
 const s=useCase();
 const comparison=M.plan({...s,angleId:'a2'});
 assert.match(comparison.landing[0].value,/Two individual kits/);
 const vi=M.plan({...s,locale:'vi',angleId:'a3'});
 assert.match(vi.landing[0].value,/Trước khi đặt/);
 const old={...s,edits:{hero:'Custom heading'},angleId:'a2'};
 const encoded=M.bundle(old);
 const loaded=M.readBundle({...encoded,approved:true,verified:true});
 assert.deepEqual(loaded.rows,s.rows);
 assert.equal(loaded.edits.hero,'Custom heading');assert.equal(loaded.approved,false);assert.equal(loaded.verified,false);
 assert.ok(M.plan(loaded).landing.every(x=>!x.open));
 assert.throws(()=>M.readBundle({...encoded,chosen:999}));
 assert.throws(()=>M.readBundle({...encoded,angleId:'invalid'}));
});
test('Inert static HTML and CSV preserve untrusted text without executing markup or formulas',()=>{
 const s=useCase();s.rows[0].keyword=' =1+1';
 const p=M.plan({...s,edits:{hero:'<img src=x onerror=alert(1)>',cta:'</button><script>evil()</script>'}});
 assert.doesNotMatch(M.html(p),/<img|<script>/);assert.match(M.html(p),/&lt;script&gt;/);
 assert.match(Lab.parseCSV(M.experiments(p))[1][2],/^'/);
 assert.doesNotMatch(M.markdown(p),/<script>/);
});
test('Reject malformed imports, credentials, unsupported counts and oversized fields',()=>{
 const file={schema:'onelab-keywords/v1',rows:[{keyword:'charm',provider:'Manual'}]};
 for(const change of [{keyword:''},{keyword:'x'.repeat(301)},{provider:''},{note:'test@example.net'},{clicks:'abc'},{cpc:-1},{impressions:{}},{volume:Infinity}])assert.throws(()=>M.parseRows({...file,rows:[{...file.rows[0],...change}]}));
 assert.throws(()=>M.parseRows({schema:'foo',rows:[]}));
 assert.throws(()=>M.parseRows({...file,rows:Array(5001).fill(file.rows[0])}));
});

test('Search diagnosis treats website CTR and missing demand as different observations',()=>{
 const {rows}=useCase();
 assert.equal(M.diagnose(rows[0]).ctr,0);
 assert.equal(M.diagnose(rows[1]).ctr,0.05);
 assert.match(M.diagnose(rows[0]).action,/chưa có nhấp/);
 assert.equal(M.diagnose({...rows[1],impressions:0}).ctr,null);
 assert.equal(M.diagnose({...rows[1],provider:'planner_csv'}).ctr,null);
 assert.match(M.diagnose({provider:'planner_csv',volume:0}).action,/bằng 0/);
 assert.match(M.diagnose({provider:'manual'}).action,/Chưa đo/);
});
test('The chosen hypothesis changes the landing hierarchy, not just the headline',()=>{
 const s=useCase();
 for(const [angleId,second] of [['a1','story'],['a2','proof'],['a3','faq']]){
  const landing=M.plan({...s,angleId}).landing;
  assert.equal(landing[1].id,second);
  assert.equal(landing.at(-1).id,'cta');
  assert.equal(new Set(landing.map(x=>x.id)).size,7);
 }
});
test('Same-tab handoff is opt-in, validates first and clears only once, never replaces an open plan',()=>{
 const key='onelab.keyword-handoff.v1';
 const payload={schema:'onelab-keywords/v1',rows:[{keyword:'charm kit',provider:'test'}]};
 let raw=JSON.stringify(payload),accepted;
 const storage={getItem:k=>{assert.equal(k,key);return raw},removeItem:k=>{assert.equal(k,key);raw=null}};
 const accept=value=>{accepted=M.readBundle(value)};
 assert.equal(M.handoff('',storage,accept,true),false);
 assert.equal(M.handoff('#keyword-handoff',storage,accept,false),false);assert.ok(raw);assert.equal(accepted,undefined);
 assert.throws(()=>M.handoff('#keyword-handoff',storage,()=>{throw Error('rejected')},true));assert.ok(raw);
 assert.equal(M.handoff('#keyword-handoff',storage,accept,true),true);
 assert.equal(accepted.rows[0].keyword,'charm kit');assert.equal(raw,null);
 assert.throws(()=>M.handoff('#keyword-handoff',storage,accept,true));
 raw='{"schema":"wrong"}';assert.throws(()=>M.handoff('#keyword-handoff',storage,accept,true));assert.ok(raw);
});
test('same phrase keeps report provenance and range through Marketing Lab, including internal JSON restore',()=>{
 const a=Keyword.imported('Keyword,Avg. monthly searches\nbeginner needlepoint kit,0','planner_csv',true,'',{startDate:'2026-01-01',endDate:'2026-06-30'});
 const b=Keyword.imported('Keyword,Avg. monthly searches\nbeginner needlepoint kit,100–1K','planner_csv',false,'',{startDate:'2026-07-01',endDate:'2026-11-30'});
 const x=Keyword.exportRows([a,b].map(report=>({report,row:report.rows[0]})));
 const parsed=M.parseRows(x);
 assert.equal(parsed.length,2);assert.equal(parsed[0].volume,0);
 assert.equal(parsed[1].volume,undefined);assert.equal(parsed[1].market,'unknown');
 assert.equal(parsed[1].reportId,b.reportId);assert.equal(parsed[1].endDate,'2026-11-30');
 assert.deepEqual(parsed[1].volumeRange,{lower:100,upper:1000});
 const state={...useCase(),rows:parsed,chosen:1,angleId:'a1'};
 const restored=M.readBundle(M.bundle(state));
 assert.deepEqual(restored.rows,parsed);assert.equal(restored.approved,false);
});

test('shop-ready CSV is hardwired to one unpublished draft and omits internal proof IDs and CTA',()=>{
 const input={title:'Twin "charm", kit',sku:'KIT-01',handle:'twin-charm-kit',price:'34',confirmed:true};
 const s={...useCase(),edits:{hero:'<img src=x onerror=alert(1)>',cta:'Never export this call to action'}};
 const [headers,row]=Lab.parseCSV(M.shopifyDraft(s,input).csv);
 assert.deepEqual(headers,['Title','URL handle','Description','Option1 name','Option1 value','SKU','Price','Published on online store','Status']);
 assert.deepEqual(row.slice(3),['Title','Default Title','KIT-01','34.00','false','draft']);
 assert.equal(row[0],input.title);
 assert.match(row[2],/&lt;img/);
 assert.doesNotMatch(row[2],/<img|Never export|internal video reference|Synthetic QA notes/);
 assert.match(row[2],/US delivery/);
});

test('shop-ready CSV rejects unreviewed copy, invalid price and missing confirmation',()=>{
 const s=useCase(),input={title:'Twin charm kit',sku:'KIT-01',handle:'twin-charm-kit',price:'34',confirmed:true};
 for(const patch of [{verified:false},{approved:false},{edits:{proof:''}}])
  assert.throws(()=>M.shopifyDraft({...s,...patch},input),/duyệt đủ/);
 for(const patch of [{price:'0'},{price:'3.999'},{price:'1e2'},{handle:'https://shop.example'},{sku:'=formula'},{title:'@sum(1,2)'},{confirmed:false}])
  assert.throws(()=>M.shopifyDraft(s,{...input,...patch}));
});

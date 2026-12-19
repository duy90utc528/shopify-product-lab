'use strict';
const { test }=require('node:test');
const assert=require('node:assert/strict');
const M=require('../marketing-lab.js');
const Keyword=require('../keyword-lab.js');
const Lab=require('../core.js');
const Opportunity=require('../opportunity-core.js');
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
test('Social footage ideas stay in the draft clip plan and leave Shopify proof unverified',()=>{
 const demo={source:'https://www.youtube.com/watch?v=abcdefghijk',idea:'Put two cords in the pouch and close the zipper'};
 const row={keyword:'travel cable pouch',provider:'social_observation',socialDemo:demo};
 const rows=M.parseRows({schema:'onelab-keywords/v1',rows:[row]});
 const state={rows,chosen:0,brief:{},locale:'en',edits:{},verified:false,approved:false};
 const plan=M.plan(state);
 const clips=Lab.mergeCreativePlan(Lab.draftProduct('Cable pouch','POUCH-QA'),Lab.parseCreativePlan(M.experiments(plan))).posts;
 assert.deepEqual(M.readBundle(M.bundle(state)).rows[0].socialDemo,demo);
 for(const angle of ['a1','a2']){
  const angleClips=clips.filter(clip=>clip.id.startsWith(angle));
  assert.equal(angleClips.length,4);
  assert.ok(angleClips.every(clip=>clip.demo.includes(demo.idea)&&clip.demo.includes(demo.source)&&clip.status==='Ý tưởng'&&!clip.link));
 }
 assert.ok(clips.filter(clip=>clip.id.startsWith('a3')).every(clip=>!clip.demo.includes(demo.idea)&&!clip.demo.includes(demo.source)));
 assert.ok(plan.landing.every(section=>!section.open&&!section.value.includes(demo.idea)));
 assert.equal(M.parseRows({schema:'onelab-keywords/v1',rows:[{...row,provider:'youtube'}]})[0].socialDemo,undefined);
 const websiteDemo={...demo,source:'https://example.org/reviews/cable-pouch'};
 const websiteRows=M.parseRows({schema:'onelab-keywords/v1',rows:[{...row,socialDemo:websiteDemo}]});
 assert.deepEqual(M.readBundle(M.bundle({...state,rows:websiteRows})).rows[0].socialDemo,websiteDemo);
 assert.match(M.experiments(M.plan({...state,rows:websiteRows})),/Nguồn demo tham chiếu · https:\/\/example.org\/reviews\/cable-pouch/);
 for(const source of ['javascript:alert(1)','https://localhost/demo','https://10.0.0.1/demo','https://example.org/demo?token=secret']){
  assert.throws(()=>M.parseRows({schema:'onelab-keywords/v1',rows:[{...row,socialDemo:{...demo,source}}]}),/link bài công khai/);
 }
});
test('Marketing clip CSV restores by stable ID and previews only unused slots for the selected SKU',()=>{
 const source=useCase();
 const exported=M.experiments(M.plan(source));
 const plan=Lab.parseCreativePlan(exported);
 const ref={id:'b79f4386-d7a5-4d92-b41c-e3563220781c',revision:2};
 assert.deepEqual(Lab.readCreativeHandoff(exported),plan);
 assert.deepEqual(Lab.readCreativeHandoff(JSON.stringify({csv:exported,source:ref})),{...plan,source:ref});
 const portable=Lab.readCreativeBundle(JSON.stringify({csv:exported,source:ref}));
 assert.equal(portable.bundle.schema,'onelab-creative-plan/v1');
 assert.deepEqual(Lab.readCreativeBundle(JSON.stringify(portable.bundle)),portable);
 assert.deepEqual(Lab.readCreativeBundle(JSON.stringify(Lab.readCreativeBundle(exported).bundle)).plan,plan);
 assert.throws(()=>Lab.readCreativeBundle(JSON.stringify({...portable.bundle,schema:'unexpected'})),/định dạng/);
 assert.throws(()=>Lab.readCreativeBundle(JSON.stringify({...portable.bundle,token:'unexpected'})),/định dạng/);
 assert.throws(()=>Lab.readCreativeHandoff(JSON.stringify({csv:exported,source:{...ref,revision:0}})),/Nguồn hồ sơ/);
 assert.equal(plan.origin.keyword,source.rows[0].keyword);
 const p=Lab.draftProduct('First SKU','HOOK-01');
 assert.deepEqual(plan.posts.map(x=>x.id),p.posts.map(x=>x.id));
 assert.match(plan.posts[0].demo,/Quay liền cảnh.*\nBằng chứng cần có.*\nCTA nháp.*\nChỉ số theo dõi/);
 const first=Lab.mergeCreativePlan(p,plan);
 assert.equal(first.added,12);
 const partial=Lab.mergeCreativePlan(p,{...plan,source:ref},new Set(['a2h1v1']));
 assert.equal(partial.added,1);
 assert.deepEqual(partial.angles,[p.angles[0],plan.angles[1],p.angles[2]]);
 assert.equal(partial.posts[0],p.posts[0]);
 assert.deepEqual(partial.posts[4].planSource,ref);
 assert.equal(Lab.mergeCreativePlan({...p,angles:partial.angles,posts:partial.posts},plan).added,11);
 assert.ok(first.posts.every(clip=>clip.status==='Ý tưởng'&&!clip.date&&!clip.link));
 const sourced=Lab.mergeCreativePlan(p,{...plan,source:ref});
 assert.ok(sourced.posts.every(clip=>clip.planSource.id===ref.id&&clip.planSource.revision===ref.revision));
 const newer={...plan,source:{...ref,revision:ref.revision+1},posts:plan.posts.map(clip=>({...clip,hook:'Bản nháp mới · '+clip.id}))};
 const published={...sourced.posts[0],status:'Đã đăng',link:'https://example.org/published'};
 const scheduled={...sourced.posts[1],date:'2026-12-15'};
 const previous={...p,angles:sourced.angles,posts:[published,scheduled,...sourced.posts.slice(2)],metrics:[{creative:'a1h2v1'}]};
 const pending=Lab.mergeCreativePlan(previous,newer);
 assert.equal(pending.updated,0);
 assert.deepEqual(pending.review.slice(0,4).map(row=>row.state),['protected','protected','protected','update']);
 const applied=Lab.mergeCreativePlan(previous,newer,new Set(['a1h1v1','a1h1v2','a1h2v1','a1h2v2']));
 assert.equal(applied.updated,1);
 assert.deepEqual(applied.posts.slice(0,3),previous.posts.slice(0,3));
 assert.equal(applied.posts[3].planSource.revision,ref.revision+1);
 assert.ok(Lab.mergeCreativePlan({...p,angles:sourced.angles,posts:sourced.posts},plan).posts.every(clip=>clip.planSource));
 const dest={...p,offer:{...p.offer,url:'https://shop.example/products/kit'}};
 assert.deepEqual(first.posts.map(clip=>new URL(Lab.utm(dest,clip)).searchParams.get('utm_content')),plan.posts.map(clip=>clip.id));
 const retry=Lab.mergeCreativePlan({...p,angles:first.angles,posts:first.posts},plan);
 assert.equal(retry.added,0);
 assert.ok(retry.review.every(row=>row.state==='present'));

 // A measured clip locks its original angle, even if its copy is blank.
 p.metrics.push({creative:'a1h1v1'});
 p.angles[1]=plan.angles[1];
 p.posts[4]={...p.posts[4],hook:'Already filmed',status:'Đã đăng',date:'2026-12-12',link:'https://www.example.com/post'};
 p.posts[8].channel='youtube';p.posts[8].date='2026-12-15';
 const protectedPlan=Lab.mergeCreativePlan(p,plan);
 assert.equal(protectedPlan.added,7);
 assert.equal(protectedPlan.angles[0],p.angles[0]);
 assert.equal(protectedPlan.posts[0].hook,'');
 assert.equal(protectedPlan.posts[4],p.posts[4]);
 assert.equal(protectedPlan.posts[8].channel,'youtube');
 assert.equal(protectedPlan.posts[8].date,'2026-12-15');
 assert.equal(p.posts[8].hook,'');
 const reversed=Lab.parseCSV(exported);
 assert.deepEqual(Lab.parseCreativePlan(Lab.csv([reversed[0],...reversed.slice(1).reverse()])),plan);
});
test('Only complete clip plans with consistent provenance and draft status can be imported',()=>{
 const [header,...rows]=Lab.parseCSV(M.experiments(M.plan(useCase())));
 const change=(index,column,value)=>Lab.csv([header,...rows.map((row,i)=>i===index?row.map((v,j)=>j===column?value:v):row)]);
 assert.throws(()=>Lab.parseCreativePlan(Lab.csv([header,...rows.slice(1)])),/12 clip/);
 assert.throws(()=>Lab.parseCreativePlan(change(1,0,rows[0][0])),/một lần/);
 assert.throws(()=>Lab.parseCreativePlan(change(0,1,'another angle')),/cùng tên/);
 assert.throws(()=>Lab.parseCreativePlan(change(0,2,'another keyword')),/cùng từ khóa/);
 assert.throws(()=>Lab.parseCreativePlan(change(0,9,'published')),/nháp/);
 assert.throws(()=>Lab.parseCreativePlan(change(0,5,'Contact owner@example.com')),/nhạy cảm/);
 assert.throws(()=>Lab.parseCreativePlan(change(0,5,'x'.repeat(4001))),/4.000/);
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
test('An opportunity version seeds a draft and keeps a matching sample result as internal context',()=>{
 const id='00000000-0000-4000-8000-000000000132';
 const d={...Opportunity.defaults(),title:'Door towel rack',keyword:'towel rack for narrow doors',
  segment:'Renters with limited bathroom space',problem:'A wide hook stops the door closing.',alternative:'Wall hooks',
  hypothesis:'A slim bracket could clear the frame.',quoteLabel:'Internal supplier',supplierSku:'PRIVATE-SKU',variantSpec:'One bracket',
  metric:'Number of blocked closures',unit:'closures',protocol:'Close the door with two wet towels.',target:0,planDate:'2026-12-10',
  observed:0,resultDate:'2026-12-11',observedNote:'Internal video reference',price:34};
 const record={id,revision:2,data:d,updatedAt:when,sampleBasis:Opportunity.bindMeasurement(d),assessment:{state:'sample'}};
 const draft=M.fromOpportunity(record,id,2);
 assert.equal(draft.chosen,0);
 assert.equal(draft.brief.audience,d.segment);
 assert.equal(draft.brief.mechanism,d.hypothesis);
 assert.equal(draft.rows[0].market,'US');
 assert.equal(draft.rows[0].keyword,d.keyword);
 assert.equal(draft.rows[0].volume,undefined);
 assert.equal(draft.brief.proof,'');
 assert.equal(draft.brief.offer,'');
 assert.deepEqual(draft.sourceOpportunity.test.result,{observed:0,date:d.resultDate});
 const file=M.bundle({...draft,locale:'en',edits:{}});
 assert.deepEqual(M.readBundle(file).sourceOpportunity,draft.sourceOpportunity);
 assert.equal(M.readBundle(file).verified,false);
 const editablePlan=M.plan(draft);
 assert.ok(editablePlan.landing.every(x=>!x.open));
 assert.doesNotMatch(M.html(editablePlan)+M.experiments(editablePlan),/Internal video|Internal supplier|Close the door with two wet towels/);
 assert.doesNotMatch(JSON.stringify(file),/Internal video|Internal supplier|PRIVATE-SKU/);
 assert.throws(()=>M.fromOpportunity(record,id,1),/phiên bản khác/);
 const changed={...record,data:{...d,variantSpec:'Two brackets',keyword:''}};
 const current=M.fromOpportunity(changed,id,2);
 assert.equal(current.rows[0].keyword,d.title);
 assert.equal(current.sourceOpportunity.test.result,null);
});
test('Marketing keeps Discovery estimates on their source rows after the working keyword changes',()=>{
 const id='12345678-1234-4a11-8a22-000000000101',keyword='small door towel rack';
 const d={...Opportunity.defaults(),title:'Slim rack',keyword,discoveryEvidence:{
  candidate:'Door towel rack',topic:'narrow door storage',focus:keyword,asOf:'2026-12-11',market:'US',rows:[
   {keyword,provider:'google_planner_web',platform:'google',readOn:'2026-12-11',period:['2026-01-01','2026-11-30'],volume:0,captureOrigin:Opportunity.plannerBatchOrigin},
   {keyword,provider:'keywordtool',platform:'amazon',readOn:'2026-12-11',period:null,volume:null},
   {keyword,provider:'planner_csv',platform:'google',readOn:'2026-12-11',period:['2026-01-01','2026-11-30'],volume:null,volumeRange:{lower:100,upper:1000}}
  ]}};
 const record={id,revision:3,data:d,updatedAt:'2026-12-12T00:00:00.000Z',assessment:{state:'research'}};
 const ready=M.fromOpportunity(record,id,3);
 assert.equal(ready.rows[ready.chosen].keyword,keyword);
 assert.equal(ready.rows[0].volume,0);
 assert.equal(ready.rows[0].endDate,'2026-11-30');
 assert.match(ready.rows[0].note,/Phạm vi do người nhập báo cáo Batch xác nhận/);
 assert.doesNotMatch(ready.rows[1].note,/tệp Batch/);
 assert.equal(ready.rows[1].volume,undefined);
 const revised=M.fromOpportunity({...record,data:{...d,keyword:'towel rack for renters'}},id,3);
 assert.equal(revised.rows[revised.chosen].keyword,'towel rack for renters');
 assert.equal(revised.rows[0].volume,undefined);
 assert.equal(revised.rows[1].keyword,keyword);
 assert.equal(revised.rows[1].volume,0);
 assert.equal(revised.rows[3].volume,undefined);
 assert.deepEqual(revised.rows[3].volumeRange,{lower:100,upper:1000});
 assert.match(revised.rows[3].note,/Google US do người nhập xác nhận/);
});
test('A saved Keyword Planner series travels with the original phrase as internal context',()=>{
 const id='12345678-1234-4a11-8a22-000000000102';
 const plannerEvidence={kind:'google_ads_web_ideas',market:'US',language:'en',network:'GOOGLE_SEARCH',query:'door towel rack',
  keyword:'slim door towel rack',readOn:'2026-12-11',period:['2026-01','2026-11'],monthlyVolume:0,competitionCode:1,
  captureOrigin:Opportunity.plannerBatchOrigin,
  monthly:[{month:'2026-09',volume:0},{month:'2026-11',volume:null}]};
 const data={...Opportunity.defaults(),title:'Slim rack',keyword:plannerEvidence.keyword,plannerEvidence};
 const record={id,revision:3,data,updatedAt:'2026-12-12T00:00:00.000Z',assessment:{state:'research'}};
 const draft=M.fromOpportunity(record,id,3);
 assert.deepEqual(draft.sourceOpportunity.plannerEvidence,plannerEvidence);
 assert.equal(draft.rows[draft.chosen].volume,0);
 assert.equal(draft.rows[draft.chosen].endDate,'2026-11-30');
 assert.match(draft.rows[draft.chosen].note,/Phạm vi do người nhập báo cáo Batch xác nhận/);
 const edited=M.fromOpportunity({...record,data:{...data,keyword:'rack for renters'}},id,3);
 assert.equal(edited.rows[edited.chosen].volume,undefined);
 assert.equal(edited.rows[1].keyword,plannerEvidence.keyword);
 assert.deepEqual(M.readBundle(M.bundle({...draft,locale:'en',edits:{}})).sourceOpportunity.plannerEvidence,plannerEvidence);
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

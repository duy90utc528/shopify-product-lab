import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorker} from '../server/worker.mjs';
import {localD1} from '../scripts/local-d1.mjs';

const origin='https://private.example';
function setup(t,data){
 const DB=localD1(),worker=createWorker(null,{}),requests=[];
 t.after(()=>DB.close());
 let now=Date.parse('2026-12-13T11:50:00Z');
 t.mock.method(Date,'now',()=>now);
 t.mock.method(globalThis,'fetch',async(url,options)=>{requests.push({url,options});return typeof data==='function'?data(new URL(url)):Response.json(new URL(url).searchParams.get('site')==='lifehacks'?data:{items:[],quota_remaining:200});});
 async function call(body={scope:'home_storage'},signed=true){
  const r=await worker.fetch(new Request(origin+'/api/research/community-issues',{method:'POST',headers:{origin,
    'content-type':'application/json',...(signed?{'oai-authenticated-user-id':'owner'}:{})},body:JSON.stringify(body)}),{DB});
  assert.match(r.headers.get('cache-control'),/no-store/);
  return {status:r.status,body:await r.json()};
 }
 return {call,requests,advance:ms=>{now+=ms;}};
}
const post=(id,title)=>({question_id:id,title,creation_date:1700000000,last_activity_date:1750000000,
 owner:{display_name:'DO NOT EXPORT AUTHOR'},body:'DO NOT EXPORT BODY'});

test('public question themes: curated scope, dedup, no PII, no geographic inference',async t=>{
 const x=setup(t,{items:[post(11,'How to organize food containers better?'),post(12,'How to store food container lids?'),
  post(12,'Duplicate ID'),post(13,'How to organize food containers better?'),post(21,'How to dry wet towels in a small bathroom?'),
  post(22,'How to organize shoes? name@example.com'),post(31,'Unrelated item')],quota_remaining:200});
 assert.equal((await x.call(undefined,false)).status,401);
 assert.equal((await x.call({scope:'home_storage',user:'target'})).status,400);
 assert.equal(x.requests.length,0);
 const r=await x.call();
 assert.equal(r.status,200);
 const {rows,sampled,geography}=r.body;
 assert.equal(sampled,6);assert.equal(geography,'unknown');
 assert.deepEqual(rows.map(y=>[y.id,y.count,y.repeatInSample]),[['food-boxes',2,true],['bathroom',1,false]]);
 assert.deepEqual(rows[0].examples.map(y=>y.questionId),['11','12']);
 assert.doesNotMatch(JSON.stringify(r.body),/DO NOT EXPORT|example\.com|store food container lids/i);
 const url=new URL(x.requests[0].url);
 assert.equal(url.origin,'https://api.stackexchange.com');
 assert.deepEqual([...url.searchParams.keys()],['site','q','sort','order','pagesize','filter']);
 assert.equal(url.searchParams.get('site'),'lifehacks');
 assert.equal(url.searchParams.get('pagesize'),'25');
 assert.equal(x.requests[0].options.credentials,'omit');
 assert.equal((await x.call()).status,429);
});
test('one community source with no matching titles returns no hypotheses, no fabricated fallback',async t=>{
 const x=setup(t,{items:[post(1,'Plant tree')],quota_remaining:200});
 const r=await x.call();
 assert.equal(r.status,200);assert.deepEqual(r.body.rows,[]);
});
test('pet hair scope leads from two public sites to distinct sofa and clothing ideas',async t=>{
 const petPosts=[
  post(51,'My cat hair keeps getting stuck on my sofa'),
  post(52,'How do I stop hair loss in dogs?'),
  post(53,'How to remove cat hair from clothes in the washing machine?')
 ];
 const lifehacksPosts=[
  post(61,'My pet hair keeps sticking to fleece jackets'),
  post(62,'How to store a container lid?')
 ];
 const x=setup(t,url=>Response.json({items:url.searchParams.get('site')==='pets'?petPosts:lifehacksPosts}));
 assert.equal((await x.call({scope:'pets'})).status,400);
 const r=await x.call({scope:'pet_hair_cleanup'});
 assert.equal(r.status,200);
 assert.deepEqual(x.requests.map(({url})=>{
  const p=new URL(url).searchParams;
  return [p.get('site'),p.get('title')];
 }),[['pets','fur'],['lifehacks','hair']]);
 assert.equal(r.body.geography,'unknown');
 assert.equal(r.body.excluded.unmatched,2);
 assert.deepEqual(r.body.shortlist.map(row=>[row.id,row.mentions,row.sources[0].questionId]),
  [['fabric-fur-roller',1,'51'],['clothes-lint-brush',1,'61']]);
 assert.equal((await x.call({scope:'home_storage'})).status,429);
});
test('reposts across sources count once, recency uses creation, and partial coverage is visible',async t=>{
 const recent=Math.floor(Date.parse('2026-11-30T00:00:00Z')/1000);
 const make=(id,title,creation_date=recent)=>({...post(id,title),creation_date,last_activity_date:recent+86400});
 const x=setup(t,url=>Response.json(url.searchParams.get('site')==='lifehacks'?{items:[
  make(1,'How to organize food containers by lid size?'),
  make(2,'Need ideas to store kitchen food containers when the drawer is shallow')
 ]}:{items:[
  make(1,'How to organize food containers by lid size!'),
  make(2,'Can I stack food containers without losing the matching lids'),
  make(3,'How should I dry wet towels in the bathroom?',1700000000),
  make(4,'Can I stack food containers without losing the matching lids safely?')
 ]}));
 let r=await x.call();
 assert.equal(r.status,200);
 assert.equal(r.body.sampled,6);
 assert.equal(r.body.duplicates,2);
 assert.deepEqual(r.body.coverage.map(x=>x.sampled),[2,4]);
 assert.equal(r.body.rows[0].signal,'repeated_in_sample');
 assert.deepEqual(r.body.rows[0].age,{recent90:3,prior90:0,older:0});
 assert.deepEqual(r.body.rows[1].age,{recent90:0,prior90:0,older:1});
});
test('provider backoff prevents reading the second community and labels incomplete coverage',async t=>{
 const x=setup(t,()=>Response.json({items:[],backoff:190,quota_remaining:100}));
 const r=await x.call();
 assert.equal(r.status,200);
 assert.deepEqual(r.body.coverage.map(x=>x.status),['ok','skipped']);
 assert.equal(x.requests.length,1);
 x.advance(65000);
 assert.equal((await x.call()).status,429);
});
test('second community fetch error does not masquerade as a valid empty source',async t=>{
 const x=setup(t,url=>url.searchParams.get('site')==='diy'?new Response('down',{status:502}):Response.json({items:[]}));
 assert.deepEqual((await x.call()).body.coverage.map(x=>x.status),['ok','unavailable']);
});
test('upstream retry-after is shared and no automatic retry occurs',async t=>{
 const x=setup(t,()=>new Response('error',{status:429,headers:{'retry-after':'180'}}));
 assert.equal((await x.call()).status,429);
 x.advance(65000);
 assert.equal((await x.call()).body.error,'rate_limited');
 assert.equal(x.requests.length,1);
});

test('promotion and unsafe titles are excluded; purchase, repair, experience and unknown are distinct',async t=>{
 const x=setup(t,{items:[
  post(1,'Use my promo code to buy this kitchen food container lid organizer'),
  post(2,'Where can I buy a kitchen food container lid organizer?'),
  post(3,'How to repair a cracked food container lid?'),
  post(4,'My food container lids keep falling out of the drawer'),
  post(5,'How to store a stack of food container lids?'),
  post(6,'Where can I buy a food container organizer? test@private.example'),
  post(7,'How to rearrange plants?'),
  post(-8,'How to store a stack of food container lids?')
 ]});
 const {body}=await x.call();
 assert.deepEqual(body.excluded,{unsafe:1,promotion:1,promotionReview:0,unmatched:1});
 assert.equal(body.sampled,7);
 assert.equal(body.coverage[0].received,8);
 assert.deepEqual(body.rows[0].evidence,{experienceCue:1,purchaseCue:1,sparePart:0,repair:1,unverified:1});
 assert.equal(body.rows[0].count,4);
 assert.doesNotMatch(JSON.stringify(body),/private\.example|promo code|lids keep falling/i);
});

test('a priority signal needs three distinct recent experience cues over two communities',async t=>{
 const recent=Math.floor(Date.parse('2026-12-01')/1000);
 const q=(id,title,created=recent)=>({...post(id,title),creation_date:created,last_activity_date:recent});
 const life=[q(1,'My closet keeps getting too small for stroller storage'),q(2,'I can’t fit folded clothes in the closet with no room on top')];
 const diy=[q(3,'My wardrobe stack keeps falling and I need to buy a way to organize clothes'),q(4,'I can’t fit folded clothes in the closet with no room on top!')];
 const x=setup(t,url=>Response.json({items:url.searchParams.get('site')==='diy'?diy:life}));
 const r=await x.call();
 assert.equal(r.body.duplicates,1);
 const row=r.body.rows.find(y=>y.id==='closet');
 assert.equal(row.evidence.experienceCue,3);
 assert.equal(row.signal,'cross_community_recent');
});

test('a full source page is reported as reaching the cap, not as full coverage of the community',async t=>{
 const items=Array.from({length:25},(_,i)=>post(i+1,'Unmatched title number '+i));
 const x=setup(t,{items});
 const r=await x.call();
 assert.deepEqual(r.body.coverage.map(y=>[y.status,y.received,y.sampled,y.limitReached]),[['ok',25,25,true],['ok',0,0,false]]);
 assert.equal(r.body.excluded.unmatched,25);
});

test('commercial context, spare parts and simultaneous experience and purchase cues',async t=>{
 const x=setup(t,{items:[
  post(41,'Where can I buy a replacement bracket to fix my towel rack?'),
  post(42,'Where can I buy a storage rack for shoes? Not an affiliate link please'),
  post(43,'My closet rack keeps wobbling and I need to buy a better way to organize clothes'),
  post(44,'Storage rack for shoes limited time offer link in bio'),
  post(45,'We sell wobble free racks for shoe storage'),
  post(46,'Self-adhesive towel bars on tiles'),
  post(47,'Where can I buy a new towel rack with sturdy brackets?')
 ]});
 const {body}=await x.call();
 const find=id=>body.rows.find(row=>row.id===id);
 assert.deepEqual(body.excluded,{unsafe:0,promotion:1,promotionReview:1,unmatched:0});
 assert.equal(find('closet').count,1);
 assert.deepEqual(find('closet').examples[0].tags,['experienceCue','purchaseCue']);
 assert.deepEqual(find('shoe').examples[0].tags,['purchaseCue']);
 assert.equal(find('bathroom').count,3);
 assert.deepEqual(find('bathroom').evidence,{experienceCue:0,purchaseCue:1,sparePart:1,repair:1,unverified:1});
 const ex=id=>find('bathroom').examples.find(x=>x.questionId===id).tags;
 assert.deepEqual(ex('41'),['sparePart','repair']);
 assert.deepEqual(ex('46'),['unverified']);
 assert.deepEqual(ex('47'),['purchaseCue']);
});

test('solution shortlist keeps traceable forms and does not turn unrelated use cases into recommendations',async t=>{
 const x=setup(t,{items:[
  post(1,'What is the best way to store electronics (Raspberry, cables and co.)?'),
  post(2,'How to optimally organize and store clothes in closet?'),
  post(3,'What is an unobtrusive way to keep stuff stored on the fridge from falling off?'),
  post(4,'Should my overhead garage storage rack be installed parallel with the joists?'),
  post(5,'How to hang over-the-sink drying rack shelving from the inside wall? Rental-friendly suggestions needed'),
  post(6,'Where can I buy a replacement bracket to fix my towel rack?'),
  post(7,'Use my promo code for cord organizer cable storage'),
  post(8,'How to store cables neatly in a drawer?')
 ],quota_remaining:100});
 const {body}=await x.call();
 assert.equal(body.shortlistKind,'solution_hypotheses');
 assert.deepEqual(body.shortlist.map(y=>[y.id,y.mentions,y.statedSignals,y.recent]),[['cable-pouch',2,0,0],['closet-shelf',1,0,0]]);
 assert.ok(body.rows.some(r=>r.id==='fridge'));
 assert.ok(body.rows.some(r=>r.id==='shelf'));
 assert.ok(body.shortlist.every(r=>r.sources.every(ex=>ex.tags.includes('unverified'))));
 assert.equal(body.geography,'unknown');
 assert.doesNotMatch(JSON.stringify(body.shortlist),/Raspberry|towel rack|volume|sold/i);
 const {validShortlist}=await import('../community-radar.js').then(m=>m.default);
 assert.equal(validShortlist(body.shortlist,body.sampled),true);
 assert.equal(validShortlist([],0),true);
 const forged=structuredClone(body.shortlist);
 forged[0].sources[0].tags=['repair'];
 assert.equal(validShortlist(forged,body.sampled),false);
 const duplicated=structuredClone(body.shortlist);
 duplicated[1].sources[0]=duplicated[0].sources[0];
 assert.equal(validShortlist(duplicated,body.sampled),false);
});
test('market reference accepts exact retailer pages only; never treats browse/search as an item',async()=>{
 const {retailReference}=await import('../community-radar.js').then(m=>m.default);
 assert.deepEqual(retailReference('https://www.walmart.com/ip/tech-pouch/1677673146'),{url:'https://www.walmart.com/ip/1677673146',merchant:'Walmart'});
 assert.deepEqual(retailReference('https://www.target.com/p/-/A-83546644'),{url:'https://www.target.com/p/-/A-83546644',merchant:'Target'});
 for(const bad of ['https://www.walmart.com/search?q=case','https://www.target.com/c/clothing','https://www.walmart.com/ip/123456?variant=3','https://www.ebay.com/itm/123456789','https://www.walmart.com.attacker.example/ip/1677673146','http://www.walmart.com/ip/1677673146'])
  assert.equal(retailReference(bad),null);
});

test('discussion history samples equal UTC creation windows, separates title cues, and never claims geography',async t=>{
 const DB=localD1(),worker=createWorker(null,{}),calls=[];
 t.after(()=>DB.close());
 const now=Date.parse('2026-12-13T16:00:00Z');
 t.mock.method(Date,'now',()=>now);
 t.mock.method(globalThis,'fetch',async(url)=>{
  const u=new URL(url),p=u.searchParams,site=p.get('site');
  calls.push(u);
  const start=Number(p.get('fromdate')),created=start+10,last=start+20;
  const recent=start===Date.parse('2026-09-14')/1000;
  const make=(id,title,creation_date=created)=>({question_id:id,title,creation_date,last_activity_date:last,body:'not returned',owner:'not returned'});
  return Response.json({items:site==='diy'?(recent?[make(3,'How to fix a towel rack?'),make(4,'Towel rack my affiliate link'),make(5,'Towel rack outside window',start-1)]:[]):
   [make(recent?6:1,'My towel rack keeps falling every day'),make(recent?7:2,recent?'Where can I buy a towel rack?':'Where to put towel rack?')],quota_remaining:200});
 });
 async function req(body,owner=true){return worker.fetch(new Request(origin+'/api/research/discussion-history',{method:'POST',headers:{origin,
  'content-type':'application/json',...(owner?{'oai-authenticated-user-id':'owner'}:{})},body:JSON.stringify(body)}),{DB});}
 assert.equal((await req({keyword:'towel rack'},false)).status,401);
 assert.equal((await req({keyword:'towel rack',geo:'US'})).status,400);
 assert.equal(calls.length,0);
 const verified=await req({keyword:'towel rack'});assert.equal(verified.status,200);
 const d=await verified.json();
 assert.equal(calls.length,4);
 assert.ok(calls.every(x=>x.hostname==='api.stackexchange.com'&&x.searchParams.get('sort')==='creation'&&x.searchParams.get('title')==='towel rack'));
 for(const u of calls)assert.equal(Number(u.searchParams.get('todate'))-Number(u.searchParams.get('fromdate'))+1,90*86400);
 assert.equal(d.market,null);assert.equal(d.state,'available_pages');
 assert.equal(d.scope,'home_storage');
 assert.deepEqual(d.windows.map(x=>[x.start,x.end,x.observed,x.firsthand,x.shopping,x.maintenance,x.unverified,x.excluded,x.duplicates]),[
  ['2026-06-16','2026-09-13',2,1,0,0,1,0,0],
  ['2026-09-14','2026-12-12',2,0,1,1,0,1,1]
 ]);
 assert.doesNotMatch(JSON.stringify(d),/not returned|every day|affiliate link/);
 assert.equal((await req({keyword:'towel rack'})).status,429);
});

test('pet discussion history samples only Pets and Lifehacks in both windows',async t=>{
 const DB=localD1(),worker=createWorker(null,{});t.after(()=>DB.close());
 const calls=[];
 t.mock.method(globalThis,'fetch',async url=>{
  const params=new URL(url).searchParams;
  calls.push([params.get('site'),params.get('title')]);
  const date=Number(params.get('fromdate'))+100;
  return Response.json({items:params.get('site')==='pets'?[{
   question_id:90000+calls.length,title:'Cat hair on black cotton shirts',creation_date:date,last_activity_date:date
  }]:[]});
 });
 const query=body=>worker.fetch(new Request(origin+'/api/research/discussion-history',{
  method:'POST',headers:{origin,'content-type':'application/json','oai-authenticated-user-id':'owner'},body:JSON.stringify(body)
 }),{DB});
 assert.equal((await query({keyword:'cat hair',scope:'stackoverflow'})).status,400);
 assert.equal(calls.length,0);
 const response=await query({keyword:'cat hair',scope:'pet_hair_cleanup'});
 assert.equal(response.status,200);
 const result=await response.json();
 assert.equal(result.scope,'pet_hair_cleanup');
 assert.equal(result.market,null);
 assert.deepEqual(calls,[['pets','cat hair'],['lifehacks','cat hair'],['pets','cat hair'],['lifehacks','cat hair']]);
 assert.equal(result.windows[0].links[0].site,'pets');
});

test('time windows share the original Radar limit and preserve incomplete coverage',async t=>{
 const DB=localD1(),worker=createWorker(null,{});t.after(()=>DB.close());
 const calls=[];t.mock.method(globalThis,'fetch',async(url)=>{calls.push(url);return Response.json({items:[],backoff:91,quota_remaining:100});});
 async function req(path,data){
  return worker.fetch(new Request(origin+'/api/research/'+path,{method:'POST',headers:{origin,'content-type':'application/json','oai-authenticated-user-id':'owner'},body:JSON.stringify(data)}),{DB});
 }
 const r=await req('discussion-history',{keyword:'closet storage'});assert.equal(r.status,200);
 const d=await r.json();
 assert.equal(d.state,'partial');
 assert.deepEqual(d.windows.flatMap(w=>w.coverage.map(x=>x.status)),['ok','skipped','skipped','skipped']);
 assert.equal((await req('community-issues',{scope:'home_storage'})).status,429);
 assert.equal(calls.length,1);
});

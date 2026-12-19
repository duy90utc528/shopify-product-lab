import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorker } from '../server/worker.mjs';
import { localD1 } from '../scripts/local-d1.mjs';
const origin='https://private.example';
const source='https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt';
const stem='Home & Garden > Household Supplies > Storage & Organization > ';
const craft='Arts & Entertainment > Hobbies & Creative Arts > Arts & Crafts > Art & Craft Kits > ';
const pets='Animals & Pet Supplies > Pet Supplies > ';
const head='# Google_Product_Taxonomy_Version: 2021-09-21\n';
const fixture=head+'8058 - '+stem+'Household Drawer Organizer Inserts\n5631 - '+stem+'Household Storage Containers\n99 - ignored\n';
const plain=body=>new Response(body,{headers:{'content-type':'text/plain; charset=UTF-8'}});
function setup(t,handler){
 const DB=localD1(),worker=createWorker(null,{}),calls=[];
 const env={DB};
 t.after(()=>DB.close());
 let now=Date.parse('2026-12-13T09:30:00Z');
 t.mock.method(Date,'now',()=>now);
 t.mock.method(globalThis,'fetch',async(url,opts)=>{calls.push([url,opts]);return handler(url,opts);});
 async function call(path='catalog',body={scope:'home_storage'},options={}){
  const headers=new Headers({'oai-authenticated-user-id':'review-owner','oai-authenticated-user-email':'owner@example.invalid',origin,'content-type':'application/json'});
  for(const [key,v] of Object.entries(options))if(v===null)headers.delete(key);else headers.set(key,v);
  const r=await worker.fetch(new Request(origin+'/api/research/'+path,{method:'POST',headers,body:JSON.stringify(body)}),env);
  assert.match(r.headers.get('cache-control'),/no-store/);
  return {status:r.status,data:await r.json()};
 }
 return {call,env,calls,advance:x=>{now+=x;}};
}
test('public catalog requires no provider key, projects only approved categories and preserves taxonomy provenance',async t=>{
 const x=setup(t,()=>plain(fixture));
 assert.equal((await x.call('catalog',{scope:'invalid'})).status,400);
 assert.equal((await x.call('catalog',{scope:'home_storage',url:'https://other.invalid'})).status,400);
 assert.equal((await x.call('catalog',undefined,{'oai-authenticated-user-id':null})).status,401);
 assert.equal((await x.call('catalog',undefined,{origin:null})).status,403);
 assert.equal(x.calls.length,0);
 const r=await x.call();
 assert.equal(r.status,200);
 assert.equal(r.data.provider,'google_taxonomy');
 assert.equal(r.data.kind,'category_only');
 assert.equal(r.data.version,'2021-09-21');
 assert.equal(r.data.source,source);
 assert.deepEqual(r.data.rows.map(x=>x.seed),['drawer organizer insert','household storage container']);
 assert.equal(r.data.rows.some(x=>'sales' in x||'volume' in x),false);
 assert.equal(x.calls[0][0],source);
 assert.equal(x.calls[0][1].redirect,'error');
 assert.equal(x.calls[0][1].credentials,'omit');
 assert.equal((await x.call()).status,429);
 x.advance(4000);
 assert.deepEqual((await x.call()).data,r.data);
 assert.equal(x.calls.length,1);
});
test('HTML, schema mismatch, and oversized bytes cannot look like catalog results',async t=>{
 let value=new Response('<html>blocked</html>',{headers:{'content-type':'text/html'}});
 const x=setup(t,()=>value);
 for(const response of [value,plain(head+'8058 - A different path\n'),plain(fixture+'x'.repeat(1024*1024)),plain(fixture+'8058 - '+stem+'Household Drawer Organizer Inserts\n')]){
  value=response;
  assert.deepEqual(await x.call(),{status:502,data:{error:'provider_invalid_response'}});
  x.advance(4000);
 }
});
test('Approved industries share one taxonomy read and never mix category rows',async t=>{
 const body=fixture+'7096 - '+craft+'Needlecraft Kits\n6382 - '+craft+'Fabric Repair Kits\n6251 - '+pets+'Pet Carriers & Crates\n';
 const x=setup(t,()=>plain(body));
 assert.equal((await x.call('catalog',{scope:['craft_kits']})).status,400);
 assert.equal((await x.call('category-listings',{scope:'craft_kits'})).status,400);
 assert.equal((await x.call('community-issues',{scope:'pet_accessories'})).status,400);
 assert.equal(x.calls.length,0);
 const home=await x.call();
 assert.equal(home.data.expectedCount,6);
 assert.equal((await x.call('catalog',{scope:'craft_kits'})).status,429);
 x.advance(4000);
 const work=await x.call('catalog',{scope:'craft_kits'});
 assert.equal(work.status,200);
 assert.equal(work.data.scope,'craft_kits');
 assert.equal(work.data.expectedCount,4);
 assert.deepEqual(work.data.rows.map(r=>r.id),['7096','6382']);
 x.advance(4000);
 const pet=await x.call('catalog',{scope:'pet_accessories'});
 assert.equal(pet.status,200);
 assert.equal(pet.data.scope,'pet_accessories');
 assert.deepEqual(pet.data.rows.map(r=>r.id),['6251']);
 assert.equal(pet.data.runAt,home.data.runAt);
 assert.equal(x.calls.length,1);
});
test('A changed path in one industry does not pollute another industry',async t=>{
 const x=setup(t,()=>plain(fixture+'7096 - Only a mismatched path\n6251 - '+pets+'Pet Carriers & Crates\n'));
 assert.equal((await x.call()).status,200);
 x.advance(4000);
 assert.deepEqual(await x.call('catalog',{scope:'craft_kits'}),{status:502,data:{error:'provider_invalid_response'}});
 x.advance(4000);
 assert.equal((await x.call('catalog',{scope:'pet_accessories'})).status,200);
 assert.equal(x.calls.length,1);
});
test('eBay category scan requires account authorization; never sends a keyword or paid provider fallback',async t=>{
 const hits=setup(t,url=>{
  if(url.endsWith('/token'))return Response.json({access_token:'fixture-app-access-token',expires_in:7200,token_type:'Application Access Token'});
  return Response.json({total:0});
 });
 assert.equal((await hits.call('category-listings')).status,503);
 assert.equal(hits.calls.length,0);
 Object.assign(hits.env,{RESEARCH_OWNER_EMAIL:'owner@example.invalid',EBAY_CLIENT_ID:'fixture-app-1234',EBAY_CLIENT_SECRET:'fixture-secret-1234'});
 const report=await hits.call('category-listings');
 assert.equal(report.status,200);
 assert.equal(report.data.kind,'active_listings');
 assert.deepEqual(report.data.rows,[]);
 assert.equal(hits.calls.length,2);
 const url=new URL(hits.calls[1][0]);
 assert.equal(url.origin,'https://api.ebay.com');
 assert.equal(url.pathname,'/buy/browse/v1/item_summary/search');
 assert.deepEqual([...url.searchParams.keys()],['category_ids','sort','limit','filter']);
 assert.equal(url.searchParams.get('category_ids'),'43502');
 assert.equal(url.searchParams.get('sort'),'newlyListed');
 assert.equal(hits.calls[1][1].headers['x-ebay-c-marketplace-id'],'EBAY_US');
});

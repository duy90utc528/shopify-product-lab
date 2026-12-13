// Fixture traffic only. The provider key here is synthetic.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorker} from '../server/worker.mjs';
import {localD1} from '../scripts/local-d1.mjs';
import radar from '../radar.js';

const origin='https://private.example', owner='owner@example.invalid', key='fixture-fastmoss-not-real';
function setup(t, mock){
 const DB=localD1(), worker=createWorker(null,{}), env={DB,RESEARCH_OWNER_EMAIL:owner,FASTMOSS_API_KEY:key};
 const calls=[];let now=Date.parse('2026-12-13T02:04:05Z');
 t.after(()=>DB.close());
 t.mock.method(Date,'now',()=>now);
 t.mock.method(globalThis,'fetch',async (url,opt)=>{calls.push({url,...opt});return mock(url,opt)});
 async function hit(body,headersPatch={},path=body?'radar':'capabilities'){
  const headers=new Headers({'oai-authenticated-user-id':'owner','oai-authenticated-user-email':owner,'content-type':'application/json',origin,'sec-fetch-site':'same-origin'});
  for(const [k,v] of Object.entries(headersPatch))if(v===null)headers.delete(k);else headers.set(k,v);
  const res=await worker.fetch(new Request(origin+'/api/research/'+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined}),env);
  assert.match(res.headers.get('cache-control'),/no-store/);
  const raw=await res.text();
  assert.equal(raw.includes(key),false);assert.equal(raw.includes(owner),false);
  return {status:res.status,body:JSON.parse(raw)};
 }
 return {env,DB,calls,hit,advance:ms=>{now+=ms;}};
}
const newBody={feed:'new',acknowledgePaid:true};
const empty=()=>Response.json({code:0,data:{list:[]}});
const item=(x={})=>({product_id:'1732296548196717129',title:'Plain needlepoint bag charm kit',
 region:'US',real_price:'$16.24',currency:'USD',day3_units_sold:17,day3_gmv:219.5,units_sold:3,gmv:48.72,
 category:{l1:{name:'Crafts'}},seller:{name:'Not returned'},cover:'https://assets.example/cover.png',...x});

test('seed-free radar does not call vendor for status, absent key, other owner or missing consent',async t=>{
 const s=setup(t,empty);
 assert.equal((await s.hit(null)).body.fastmoss_radar,true);
 assert.equal((await s.hit(null,{'oai-authenticated-user-email':'other@example.invalid'})).body.fastmoss_radar,false);
 assert.equal((await s.hit(newBody,{'oai-authenticated-user-email':'other@example.invalid'})).status,503);
 assert.equal((await s.hit(newBody,{origin:'https://not-the-site.example'})).status,403);
 assert.equal((await s.hit({feed:'new'})).status,422);
 assert.equal((await s.hit({...newBody,url:'https://not-fastmoss.example'})).status,400);
 assert.equal((await s.hit({...newBody,keyword:'pretend'})).status,400);
 assert.equal((await s.hit(newBody,{},'query')).status,400);
 delete s.env.FASTMOSS_API_KEY;
 assert.equal((await s.hit(newBody)).status,503);
 assert.equal(s.calls.length,0);
});
test('fixed official newListed and topSelling calls have separate windows and capped records',async t=>{
 const s=setup(t,()=>Response.json({code:0,data:{list:[item(),item()]}}));
 const a=await s.hit({...newBody,categoryId:2});
 assert.equal(a.status,200);assert.equal(a.body.market,'US');assert.equal(a.body.feed,'new');assert.equal(a.body.windowDays,3);
 assert.equal(a.body.date,'2026-12-09');assert.equal(a.body.rows.length,1);
 assert.deepEqual(a.body.rows[0],{id:'1732296548196717129',title:'Plain needlepoint bag charm kit',category:'Crafts',units:17,gmv:219.5,price:16.24});
 assert.equal(s.calls[0].url,'https://openapi.fastmoss.com/product/v1/rank/newListed');
 assert.equal(s.calls[0].headers.authorization,'Bearer '+key);
 assert.equal(s.calls[0].redirect,'error');
 assert.deepEqual(JSON.parse(s.calls[0].body),{filter:{region:'US',date_info:{type:'day',value:'2026-12-09'},category_id:2},orderby:[{field:'day3_units_sold',order:'desc'}],page:1,pagesize:10});
 const limited=await s.hit({feed:'top',acknowledgePaid:true});
 assert.equal(limited.status,429);
 s.advance(7000);
 const b=await s.hit({feed:'top',acknowledgePaid:true});
 assert.equal(b.body.windowDays,1);assert.equal(b.body.rows[0].units,3);
 assert.equal(s.calls[1].url,'https://openapi.fastmoss.com/product/v1/rank/topSelling');
 assert.equal(JSON.parse(s.calls[1].body).orderby[0].field,'units_sold');
});
test('unknown prices stay unknown, exact zero is retained, price range is not treated as one price',async t=>{
 const s=setup(t,()=>Response.json({code:0,data:{list:[item({day3_units_sold:0,real_price:'$10–$20',currency:undefined})]}}));
 const a=await s.hit(newBody);
 assert.equal(a.body.rows[0].gmv,null);
 assert.equal(a.body.rows[0].price,null);assert.equal(a.body.rows[0].units,0);
});
test('other region, upstream errors and provider key echoes fail closed without repeated calls',async t=>{
 let body=Response.json({code:0,data:{list:[item({region:'VN'})]}});
 const s=setup(t,()=>body);
 assert.equal((await s.hit(newBody)).status,502);
 body=Response.json({code:0,data:{list:[item({title:key})]}});
 s.advance(7000);assert.equal((await s.hit(newBody)).status,502);
 body=Response.json({error:{message:key}}, {status:429});
 s.advance(7000);assert.equal((await s.hit(newBody)).status,429);
 assert.equal(s.calls.length,3);
});
test('UI builds no request until consent and rejects expired/wrong-term boards',()=>{
 assert.throws(()=>radar.buildRadarBody('new','2',false),/xác nhận/);
 assert.deepEqual(radar.buildRadarBody('new','2',true),{feed:'new',categoryId:2,acknowledgePaid:true});
 const now=Date.parse('2026-12-13T00:00:00Z');
 const x={provider:'fastmoss_radar',feed:'new',market:'US',date:'2026-12-09',windowDays:3,expiresAt:'2026-12-13T00:30:00Z',rows:[]};
 assert.deepEqual(radar.radarRows(x,'new',now).rows,[]);
 assert.throws(()=>radar.radarRows(x,'top',now),/không hợp lệ/);
 assert.throws(()=>radar.radarRows(x,'new',now+1800000),/hết hạn/);
});

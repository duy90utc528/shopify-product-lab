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

test('video and affiliate requests require consent, preserve large IDs and stay on the selected listing',async t=>{
 const s=setup(t,url=>{
  if(url.endsWith('/video/v1/search'))return new Response(`{"code":0,"data":{"list":[
   {"video_id":7517469614079610142,"uid":6764812635147207685,"desc":"A pouch","region":"US","video_url":"https://www.tiktok.com/@demo/video/7517469614079610143"},
   {"video_id":7517469614079610143,"desc":"Another pouch","region":"US","publish_time":1796534400,"video_url":"https://www.tiktok.com/@demo/video/7517469614079610143?tracking=1",
    "product_info":[{"product_id":1732296548196717129,"region":"US"},
                    {"product_id":"1732296548196717129","region":"US","detail_url":"https://shop.tiktok.com/view/product/1732296548196717129?region=US&tracking=upstream-only"},
                    {"product_id":"1111222233334444","region":"CA"},{"product_id":"1234567890"},
                    {"product_id":"3234567890","region":"US","detail_url":"https://shop.tiktok.com/us/pdp/demo/4234567890"},
                    {"product_id":"5234567890","region":"US","detail_url":"https://shop.tiktok.com/view/product/5234567890?region=US&region=CA"},
                    {"product_id":"6234567890","region":"US","detail_url":"https://shop.tiktok.com.other.example/us/pdp/6234567890"}]}
  ]}}`);
  if(url.endsWith('/videoList'))return Response.json({code:0,data:{list:[
   {product_id:item().product_id,video_id:'7517469614079610142',uid:'6764812635147207685',region:'US',create_time:1796534400000,
    video:{tiktok_url:'https://www.tiktok.com/@demo/video/7517469614079610142'}},
   {product_id:item().product_id,video_id:'7517469614079610144',region:'US',video:{create_time:1796534400,
    uid:'6764812635147207685',tiktok_url:'https://www.tiktok.com/@demo/video/7517469614079610144'}},
   {product_id:item().product_id,video_id:'7517469614079610145',uid:'6764812635147207686',region:'US',create_date:'2026-12-02',
    video:{uid:'6764812635147207687',tiktok_url:'https://www.tiktok.com/@another/video/7517469614079610145'}},
   {product_id:item().product_id,video_id:'7517469614079610146',region:'US',create_time:9999999999999,create_date:'2026-12-41'},
   {product_id:'1111222233334444',video_id:'7517469614079610143',region:'US'}
  ]}});
  return Response.json({code:0,data:{list:[
   {uid:'6764812635147207685',nickname:'Fixture Creator',region:'CA'},
   {uid:'6764812635147207686',nickname:'Other listing creator',product_id:'1111222233334444'}
  ]}});
 });
 const input={feed:'videos',keyword:'cable storage pouch organizer'};
 assert.equal((await s.hit(input)).status,422);
 assert.equal(s.calls.length,0);
 const videos=await s.hit({...input,acknowledgePaid:true});
 assert.equal(videos.status,200);
 assert.deepEqual(videos.body.rows.map(row=>row.id),['7517469614079610142','7517469614079610143']);
 assert.equal(videos.body.rows[0].creatorId,'6764812635147207685');
 assert.equal(videos.body.rows[0].url,null);
 assert.equal(videos.body.rows[0].needsReview,true);
 assert.deepEqual(videos.body.creatorCoverage,{distinct:0,missing:1,videoLinks:1});
 assert.equal(videos.body.rows[1].url,'https://www.tiktok.com/@demo/video/7517469614079610143');
 assert.equal(videos.body.rows[1].region,'US');
 assert.equal(videos.body.rows[1].published,new Date(1796534400000).toISOString());
 assert.deepEqual(videos.body.rows[1].productIds,[item().product_id,'3234567890','5234567890','6234567890']);
 assert.deepEqual(videos.body.rows[1].productLinks,{
  [item().product_id]:`https://shop.tiktok.com/view/product/${item().product_id}?region=US&local=en`
 });
 assert.equal(videos.body.windowDays,30);
 assert.equal(JSON.parse(s.calls[0].body).filter.region,'US');
 const related={feed:'product_videos',productId:item().product_id,acknowledgePaid:true};
 assert.equal((await s.hit(related)).status,429);
 s.advance(7000);
 const relatedResult=await s.hit(related);
 assert.equal(relatedResult.body.rows.length,4);
 assert.deepEqual(relatedResult.body.rows.map(row=>row.published),[
  new Date(1796534400000).toISOString(),new Date(1796534400000).toISOString(),'2026-12-02',null
 ]);
 assert.equal(relatedResult.body.skipped,1);
 assert.deepEqual(relatedResult.body.creatorCoverage,{distinct:1,missing:1,videoLinks:3});
 assert.deepEqual(relatedResult.body.rows.map(row=>row.creatorId),[
  '6764812635147207685','6764812635147207685',null,null
 ]);
 assert.equal(relatedResult.body.windowDays,30);
 assert.equal(JSON.parse(s.calls[1].body).filter.product_id,item().product_id);
 s.advance(7000);
 const creators=await s.hit({...related,feed:'creators'});
 assert.equal(creators.body.rows[0].region,'CA');
 assert.equal(creators.body.rows.length,1);
 assert.equal(creators.body.skipped,1);
 assert.equal(creators.body.windowDays,null);
 assert.equal(JSON.parse(s.calls[2].body).filter.product_id,item().product_id);
});

test('Account quota distinguishes zero from unknown and does not spend the Radar lookup allowance',async t=>{
 const s=setup(t,url=>url.endsWith('/account/quota')?Response.json({code:200,data:{endpoints:[
  {endpoint:'/product/v1/search',remaining:7},{endpoint:'/video/v1/search',remaining:0},
  {endpoint:'/product/v1/videoList',remaining:15},{endpoint:'/product/v1/videoList',remaining:16},
  {endpoint:'/api/unrelated',remaining:3}
 ]}}):empty());
 const query={feed:'quota'};
 assert.equal((await s.hit(query,{origin:'https://not-the-site.example'})).status,403);
 assert.equal((await s.hit(query,{'oai-authenticated-user-email':'other@example.invalid'})).status,503);
 assert.equal((await s.hit({...query,keyword:'unexpected'})).status,400);
 assert.equal(s.calls.length,0);
 const result=await s.hit(query);
 assert.equal(result.status,200);
 assert.deepEqual(result.body.remaining,{videos:0,products:7,product_videos:null,creators:null});
 assert.equal(JSON.stringify(result.body).includes('unrelated'),false);
 assert.equal(s.calls[0].url,'https://openapi.fastmoss.com/account/quota');
 assert.deepEqual(JSON.parse(s.calls[0].body),{});
 assert.equal((await s.hit(query)).status,429);
 assert.equal((await s.hit(newBody)).status,200);
 assert.equal(s.calls.length,2);
});

test('Listing creator overlap counts unique string IDs from verified video links',()=>{
 const valid={creatorId:'6764812635147207685',url:'https://www.tiktok.com/@sample/video/7517469614079610142'};
 const videos=[valid,{...valid},{...valid,needsReview:true,creatorId:'6764812635147207686'},
  {creatorId:'6764812635147207687',url:null},{...valid,creatorId:6764812635147207688}];
 const creators=['6764812635147207685','6764812635147207686','6764812635147207687','6764812635147207688'].map(id=>({id}));
 assert.equal(radar.listingCreatorOverlap(videos,creators),1);
});

test('Product search preserves distinct US listing IDs and requests only one confirmed page',async t=>{
 const first='1732066715342246712',second='1732066715342246713';
 const listing='https://shop.tiktok.com/us/pdp/cable-pouch/'+first;
 const s=setup(t,()=>new Response(`{"code":0,"data":{"list":[
  {"product_id":${first},"title":"Cable pouch","region":"US","tiktok_url":"${listing}?tracking=sample"},
  {"product_id":"${second}","title":"Cable pouch","region":"US","tiktok_url":"${listing}"},
  {"product_id":"${second}","title":"Cable pouch","region":"US"},
  {"product_id":"1732066715342246714","title":"Cable pouch","region":"GB"},
  {"product_id":"1732066715342246715","title":"Cable pouch","region":"US","off_shelves":1}
 ]}}`));
 const query={feed:'products',keyword:'cable pouch'};
 assert.equal((await s.hit(query)).status,422);
 assert.equal(s.calls.length,0);
 const result=await s.hit({...query,acknowledgePaid:true});
 assert.equal(result.status,200);
 assert.equal(result.body.keyword,'cable pouch');
 assert.deepEqual(result.body.rows,[
  {id:first,title:'Cable pouch',region:'US',url:listing},
  {id:second,title:'Cable pouch',region:'US',url:null}
 ]);
 assert.equal(result.body.skipped,3);
 assert.equal(s.calls.length,1);
 assert.match(s.calls[0].url,/\/product\/v1\/search$/);
 assert.deepEqual(JSON.parse(s.calls[0].body),{keywords:'cable pouch',filter:{region:'US',off_shelves:0},page:1,pagesize:10});
});

test('FastMoss quota and an endpoint outage surface separately without an automatic outbound retry',async t=>{
 const s=setup(t,url=>{
  if(url.endsWith('/creatorList'))return Response.json({message:'Quota exhausted'}, {status:429});
  if(url.endsWith('/videoList'))return Response.json({code:81}, {status:200});
  return empty();
 });
 const related={productId:item().product_id,acknowledgePaid:true};
 const quota=await s.hit({...related,feed:'creators'});
 assert.equal(quota.status,429);
 assert.equal(quota.body.error,'provider_quota');
 assert.equal(s.calls.length,1);
 s.advance(7000);
 const unavailable=await s.hit({...related,feed:'product_videos'});
 assert.equal(unavailable.status,502);
 assert.equal(unavailable.body.error,'provider_unavailable');
 assert.equal(s.calls.length,2);
 s.advance(7000);
 const available=await s.hit({feed:'videos',keyword:'cable organizer',acknowledgePaid:true});
 assert.equal(available.status,200);
 assert.deepEqual(available.body.rows,[]);
 assert.equal(s.calls.length,3);
});

test('FastMoss Retry-After pauses only its endpoint and does not spend another lookup on blocked attempts',async t=>{
 let first=true;
 const s=setup(t,url=>{
  if(url.endsWith('/creatorList')&&first){
   first=false;
   return new Response(null,{status:429,headers:{'Retry-After':'60'}});
  }
  return empty();
 });
 const creator={feed:'creators',productId:item().product_id,acknowledgePaid:true};
 const initial=await s.hit(creator);
 assert.equal(initial.status,429);
 assert.deepEqual(initial.body,{error:'rate_limited',provider:'fastmoss_radar',limit:'upstream',
  retryAt:'2026-12-13T02:05:05.000Z',retryAfterSeconds:60});
 s.advance(7000);
 assert.equal((await s.hit({...creator,productId:'1732296548196717130'})).body.retryAfterSeconds,53);
 assert.equal(s.calls.length,1);
 assert.equal((await s.hit({...creator,feed:'product_videos'})).status,200);
 assert.equal(s.calls.length,2);
 assert.equal((await s.DB.prepare('SELECT attempts FROM fastmoss_radar_limits WHERE bucket=?').bind('fastmoss_radar').first()).attempts,2);
 s.advance(53000);
 assert.equal((await s.hit(creator)).status,200);
 assert.equal(s.calls.length,3);
});

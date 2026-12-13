import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorker} from '../server/worker.mjs';
import {localD1} from '../scripts/local-d1.mjs';
import Engine from '../opportunity-core.js';
const now='2026-12-13',recent='2026-12-01',observe=(kind,url='https://diy.stackexchange.com/questions/252441',note='Mô tả vấn đề gặp phải.')=>({kind,date:recent,url,note});
const draft=()=>({...Engine.defaults(),title:'Thanh treo khăn không làm cấn cửa'});
const hypothesis=()=>({...draft(),problem:'Móc hiện có làm khăn dồn lại.',segment:'Người dùng cửa mở quay',observations:[observe('pain')],
  alternative:'Móc thường',alternativeUrl:'https://www.target.com/p/-/A-87429151',alternativeDate:recent,gap:'Không trải khăn.',
  hypothesis:'Vẫn đóng được cửa khi khăn trải ngang.',metric:'Số lần cấn trong 30 lần đóng cửa',unit:'lần',target:0,direction:'atMost',planDate:recent,protocol:'Thử 30 chu kỳ trên cửa thử, có khăn ướt.'});
const ready=()=>({...hypothesis(),quoteLabel:'Báo giá mẫu A, lô thường, giao Mỹ',quoteDate:recent,days:8,price:35,landed:14,fees:2,returns:3,handling:1,
  observed:0,resultDate:'2026-12-09',observedNote:'Mẫu không cấn khi thử 30 lần.'});

test('a raw signal works as an idea but cannot itself pass to sampling',()=>{
 const a=Engine.profile({...hypothesis(),observations:[observe('signal')]},now);
 const r=Engine.review(a,now);
 assert.equal(r.state,'research');assert.ok(r.next.includes('pain'));
 assert.equal(Engine.review(Engine.profile(hypothesis(),now),now).state,'sample');
});
test('negative margin, failed sample and unhandled contrary evidence are never hidden by social signals',()=>{
 const a=Engine.profile(ready(),now);
 const r=Engine.review(a,now);
 assert.deepEqual({state:r.state,net:r.economics.netUsd,passed:r.passed},{state:'organic',net:15,passed:true});
 assert.equal(Engine.review({...a,fees:17},now).state,'stop');
 assert.equal(Engine.review({...a,observed:1},now).state,'stop');
 assert.equal(Engine.review({...a,quoteDate:'2026-10-01'},now).state,'sample');
 assert.equal(Engine.review({...a,days:15},now).state,'sample');
 assert.equal(Engine.review({...a,handling:null},now).state,'sample');
 assert.equal(Engine.review({...a,observations:[...a.observations,observe('counter','https://lifehacks.stackexchange.com/questions/17251')]},now).state,'sample');
 assert.equal(Engine.review({...a,observations:[...a.observations,observe('counterResolved','https://lifehacks.stackexchange.com/questions/17251')]},now).state,'organic');
 assert.equal(Engine.review({...a,status:'paused',pauseNote:'Không mua mẫu.'},now).state,'stop');
});
test('normalizes references; rejects secret or personal data, future dates, nested surprise and duplicates',()=>{
 const a=ready();
 assert.equal(Engine.reference('https://diy.stackexchange.com/questions/252441/title'),'https://diy.stackexchange.com/questions/252441');
 for(const url of ['http://diy.stackexchange.com/questions/252441','https://127.0.0.1/path','https://example.com/auth?x=y','https://x.local/p','https://owner@example.com/path','javascript:alert(1)'])
  assert.equal(Engine.reference(url),null);
 assert.throws(()=>Engine.profile({...a,problem:'private@demo.com'},now),/invalid_text/);
 assert.throws(()=>Engine.profile({...a,extra:1},now),/invalid_case/);
 assert.throws(()=>Engine.profile({...a,days:3.4},now),/invalid_number/);
 assert.throws(()=>Engine.profile({...a,quoteDate:'2026-12-31'},now),/invalid_date/);
 assert.throws(()=>Engine.profile({...a,resultDate:'2026-11-30'},now),/invalid_date/);
 assert.throws(()=>Engine.profile({...a,observations:[observe('pain'),observe('counter','https://diy.stackexchange.com/questions/252441/title')]},now),/duplicate/);
});
function setup(t){
 const db=localD1();t.after(()=>db.close());
 const base='https://private.example',worker=createWorker({},{}),path='/api/opportunities';
 let i=0;const gen=()=>('12345678-1234-4a11-8a22-'+String(++i).padStart(12,'0'));
 async function call(id='',opts={}){
  const {method='GET',body,user='owner',origin=base}=opts;
  const headers=new Headers({'content-type':'application/json'});
  if(user)headers.set('oai-authenticated-user-id',user);
  if(origin)headers.set('origin',origin);
  const response=await worker.fetch(new Request(base+path+(id?'/'+id:''),{method,headers,...(body?{body:JSON.stringify(body)}:{})}),{DB:db});
  return {status:response.status,data:await response.json()};
 }
 return {call,gen,db};
}
test('owner-only row access, origin guard and revision conflict with atomic decision history',async t=>{
 const {call,gen}=setup(t),id=gen();
 const push=(revision,data)=>call(id,{method:'PUT',body:{revision,data}});
 assert.equal((await call('',{user:null})).status,401);
 assert.equal((await call(id,{method:'PUT',origin:'https://other.example',body:{revision:0,data:draft()}})).status,403);
 assert.equal((await push(0,draft())).status,201);
 assert.equal((await call(id,{user:'other'})).status,404);
 assert.deepEqual((await call('',{user:'other'})).data.cases,[]);
 assert.equal((await call('not-a-uuid')).status,404);
 const writes=await Promise.all([push(1,{...draft(),title:'A'}),push(1,{...draft(),title:'B'})]);
 assert.deepEqual(writes.map(r=>r.status).sort(),[200,409]);
 const detail=(await call(id)).data;
 assert.equal(detail.revision,2);assert.deepEqual(detail.history.map(x=>x.revision),[2,1]);
 assert.ok(detail.history.every(x=>!('data' in x)));
 assert.deepEqual((await call()).data.cases.map(x=>x.id),[id]);
});
test('owner list cap and history retention do not write stale or oversized data',async t=>{
 const {call,gen,db}=setup(t);const id=gen();
 assert.equal((await call(id,{method:'PUT',body:{revision:0,data:{...draft(),problem:'x'.repeat(33000)}}})).status,413);
 for(let revision=0;revision<45;revision++){
  assert.equal((await call(id,{method:'PUT',body:{revision,data:draft()}})).status,revision?200:201);
 }
 assert.equal((await call(id)).data.history.length,12);
 assert.equal((await db.prepare('SELECT count(*) AS n FROM opportunity_reviews WHERE case_id=?').bind(id).first()).n,40);
 for(let i=1;i<30;i++)assert.equal((await call(gen(),{method:'PUT',body:{revision:0,data:draft()}})).status,201);
 assert.equal((await call(gen(),{method:'PUT',body:{revision:0,data:draft()}})).data.error,'case_limit');
 assert.equal((await call()).data.cases.length,30);
});

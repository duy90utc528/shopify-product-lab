'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require('../core.js');
const seed=()=>structuredClone(require('../pilot-us-2026-12.json'));
function passing(){
 const s=seed(),p=s.products[0],demo=L.demoState().products[0];
 s.nominee=p.id;
 p.evidence.forEach(e=>e.date=L.day());
 p.evidence.push({source:'Giao dịch',date:L.day(),note:'test transaction',url:'https://example.org/sale',id:'sold'});
 p.quotes=demo.quotes;p.selected=demo.selected;
 p.sample={result:'pass',date:L.day(),quote:p.selected,note:'examined'};
 p.checks.fill(true);p.costs=demo.costs;
 p.offer.policy='Verified by test';p.offer.url='https://example.org/test';
 p.posts.forEach(v=>Object.assign(v,{status:'Đã đăng',date:L.day(-7),link:'https://example.org/'+v.id}));
 p.metrics=demo.metrics.concat({...demo.metrics.at(-1),creative:'a3h1v2'});
 p.orders=demo.orders;return L.validateState(s);
}
test('Pilot distinguishes evidence from revenue and merge preserves selected SKU and existing work',()=>{
 const s=seed(),p=s.products[0];p.evidence.forEach(e=>e.date=L.day());
 assert.equal(L.inspect(p).covered,5);assert.equal(L.workflow(s,p).pass,false);
 assert.equal(L.shortlist(s.products)[0].p,p);
 assert.equal(L.workflow(s,p).canExport,false);
 s.nominee=p.id;p.name='existing';s.products.pop();
 const merged=L.mergePilot(s,seed());
 assert.equal(merged.products.length,3);assert.equal(merged.nominee,p.id);
 assert.equal(merged.products[0].name,'existing');
 assert.throws(()=>L.mergePilot(merged,seed()));
 assert.throws(()=>L.mergePilot(merged,L.demoState()));
});
test('Stage gates require a single tested SKU and real copy; ad links require delivery and attributable sales',()=>{
 const s=passing(),p=s.products[0];
 assert.equal(L.workflow(s,p).pass,true);
 assert.equal(L.workflow({...s,demo:true},p).pass,false);
 assert.equal(L.workflow({...s,nominee:''},p).canExport,false);
 assert.equal(L.workflow(s,{...p,offer:seed().products[0].offer}).canExport,false);
 assert.equal(L.workflow(s,{...p,sample:{...p.sample,result:'fail'}}).canExport,false);
 assert.equal(L.workflow(s,{...p,quotes:[p.quotes[0]]}).canExport,false);
 assert.equal(L.workflow(s,{...p,orders:[]}).pass,false);
 assert.equal(L.workflow(s,{...p,orders:[]}).canExport,true);
 p.posts[0].link=p.posts[1].link;assert.equal(L.workflow(s,p).pass,false);
 p.orders[0].status='Yêu cầu trả';assert.equal(L.workflow(s,p).next.page,'truck');
});
test('Duplicate domains and mismatched samples cannot advance',()=>{
 const s=passing(),p=s.products[0];p.evidence.forEach((e,i)=>e.url='https://www.example.com/'+i);
 assert.equal(L.inspect(p).pass,false);
 assert.throws(()=>L.validateState({...s,nominee:'invalid'}));
 p.sample.quote='q2';assert.throws(()=>L.validateState(s));assert.equal(L.workflow(s,p).canExport,false);
});
test('Price floors use fees, reserves and adverse scenario; unknown costs stay unknown',()=>{
 const c=L.demoState().products[0].costs;
 const {minPrice,maxLanded}=L.economics(c);
 assert.equal(maxLanded,23);assert.equal(minPrice,29.63);
 assert.equal(L.economics(L.draftProduct().costs).minPrice,null);
 assert.equal(L.economics({...c,rate:100}).minPrice,null);
});
test('Workspace serializes saves, coalesces intermediate snapshots and never uploads sample data',async()=>{
 const sent=[];
 let resume;
 const wait=new Promise(resolve=>{resume=resolve});
 const w=L.workspaceWriter(3,async ({revision,state})=>{sent.push([revision,state.x]);await wait;return {revision:revision+1}},()=>{});
 assert.throws(()=>w.queue({demo:true}));const data={x:1};
 const start=w.queue(data);data.x=2;w.queue(data);data.x=3;w.queue(data);
 assert.equal(w.status().dirty,true);resume();await start;
 assert.deepEqual(sent,[[3,1],[4,3]]);assert.equal(w.status().dirty,false);
 assert.equal(w.status().revision,5);
});
test('Conflicts keep dirty state and prevent implicit overwrite; temporary errors retry explicitly',async()=>{
 let attempts=0;
 const w=L.workspaceWriter(2,async ()=>{attempts++;throw Object.assign(new Error(),{status:409})},()=>{});
 await w.queue({x:1});w.queue({x:2});assert.throws(()=>w.retry());
 assert.equal(attempts,1);assert.equal(w.status().dirty,true);assert.equal(w.status().revision,2);
 const z=L.workspaceWriter(2,async()=>{if(attempts++===1)throw new Error('offline');return {revision:3}},()=>{});
 await z.queue({x:1});assert.equal(z.status().dirty,true);await z.retry();assert.equal(z.status().dirty,false);
});

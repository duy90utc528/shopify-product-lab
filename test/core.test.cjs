'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require('../core');
const product=()=>L.demoState().products[0];
test('USD unit margin, desired CAC and adverse scenario are distinct',()=>{
 const p=product();
 assert.deepEqual(L.calc(p.costs),{revenue:39,cost:18,cm:21,goal:14,stress:9,margin:21/39});
 assert.equal(L.calc(L.draftProduct().costs).margin,null);
 assert.equal(L.calc({...p.costs,discount:12}).revenue,27);
});
test('No sessions or new buyers is unknown, not a zero rate',()=>{
 const a=L.aggregate([]);assert.equal(a.cac,null);assert.equal(a.p100,null);assert.equal(a.cvr,null);
 assert.equal(L.aggregate([{...product().metrics[1],refunds:10,spend:6}]).profit,2);
 assert.equal(L.aggregate(product().metrics).profit,147);
});
test('Scores and creative IDs cover 3 x 2 x 2 isolated hypotheses',()=>{
 const p=product();assert.equal(L.rank(p),82);assert.equal(new Set(p.posts.map(v=>v.id)).size,12);
 p.offer.url='https://example.com/a?ref=try#b';const u=new URL(L.utm(p,p.posts[0]));
 assert.equal(u.searchParams.get('utm_content'),'a1h1v1');assert.equal(u.searchParams.get('ref'),'try');assert.equal(u.hash,'#b');
 assert.equal(new URL(L.utm(p,p.posts[1],true)).searchParams.get('utm_medium'),'paid_social');
 assert.equal(L.urlOK('javascript:alert(1)'),false);
});
test('Gate requires replicated sales, real checks and conservative economics',()=>{
 const p=product();p.checks.fill(true);
 assert.equal(L.gate(p).pass,false);
 const added={...p.metrics.at(-1),creative:'a3h1v2'};p.metrics.push(added);
 assert.equal(L.gate(p).pass,true);assert.equal(L.gate(p).cap,6.6);
 p.metrics=p.metrics.map(r=>({...r,creative:'unknown'}));assert.equal(L.gate(p).pass,false);
 p.metrics=product().metrics.concat(added);p.orders[0].status='Yêu cầu trả';assert.equal(L.gate(p).pass,false);
 p.orders=product().orders;p.costs.buffer=40;assert.equal(L.gate(p).pass,false);
});
test('CSV round trip is lossless for valid rows and reimport does not duplicate totals',()=>{
 const p=product();const rows=p.metrics.map(r=>L.metricCols.map(k=>r[k]));
 const text=L.csv([L.metricCols,...rows]),reimport=L.importMetrics(text,p);
 assert.deepEqual(reimport,p.metrics);assert.deepEqual(L.upsert(p.metrics,reimport,L.metricKey),p.metrics);
 assert.throws(()=>L.importMetrics(L.csv([L.metricCols,rows[0],rows[0]]),p));
 assert.throws(()=>L.importMetrics(text.replace('tiktok','=1+1'),p));
 assert.throws(()=>L.importMetrics(text.replace('organic','fake'),p));
 assert.throws(()=>L.importMetrics(text.replace('a1h1v1','unknownid'),p));
 assert.equal(L.parseCSV(L.csv([['=42','a,b','line\nbreak','"']]))[0][0],"'=42");
});
test('Refuse inconsistent order and organic ad counts, malformed or duplicated workspaces',()=>{
 const s=L.demoState(),p=s.products[0];
 assert.throws(()=>L.validateMetric({...p.metrics[0],customers:1},p));
 assert.throws(()=>L.validateMetric({...p.metrics[0],spend:1},p));
 assert.throws(()=>L.validateState({...s,products:[p,p]}));
 assert.throws(()=>L.validateState({...s,products:[{...p,offer:{...p.offer,url:'data:text/html,bad'}}]}));
 const empty=L.draftProduct('New','NEW-1');assert.doesNotThrow(()=>L.validateState({schema:'onelab/v1',products:[empty],demo:false,active:empty.id}));
});

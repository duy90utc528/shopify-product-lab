'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {mkdtempSync,readFileSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const Lab=require('../core.js');
const adapter=path.resolve(__dirname,'../integrations/shopify-export.mjs');

test('Shopify adapter demo creates a snapshot the Product Lab can import', t=>{
  const dir=mkdtempSync(path.join(tmpdir(),'product-lab-ci-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'shopify-ops-example.json');
  execFileSync(process.execPath,[adapter,'--demo','--out',file],{stdio:'pipe'});
  const raw=JSON.parse(readFileSync(file,'utf8'));
  const product=Lab.draftProduct('Imported sample','DEMO-01');
  const imported=Lab.shopOrders(raw,product);
  assert.deepEqual(imported.map(o=>o.paid),[39,78]);
  assert.equal(imported.length,2);
  assert.equal(product.metrics.length,0,'orders are not attribution evidence');
  assert.equal(imported.some(o=>o.status==='Đã giao'),false,'paid/fulfilled does not prove delivery');
  product.orders=imported;
  const state={schema:'onelab/v1',demo:true,active:product.id,products:[product]};
  assert.equal(Lab.validateState(state),state);
  assert.deepEqual(Lab.upsert(imported, Lab.shopOrders(raw,product),o=>o.ref),imported);
});

test('A profitable sample without delivery/attribution cannot unlock paid testing',()=>{
  const state=Lab.demoState();
  const p=state.products[0];
  assert.equal(Lab.validateState(state),state);
  assert.ok(Lab.calc(p.costs).cm>0);
  assert.equal(Lab.gate(p).pass,false);
});

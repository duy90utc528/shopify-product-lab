'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const Lab=require('../core.js');
const file=path.join(__dirname,'..','pilot-us-2026-12.json');
const pilot=()=>JSON.parse(readFileSync(file,'utf8'));

test('US pilot is compatible with the app and nominates just its reviewed lead',()=>{
  const p=Lab.validateState(pilot());
  assert.equal(p.demo,false);
  assert.equal(p.products.length,3);
  const lead=p.products.find(x=>x.id===p.active);
  assert.equal(lead.sku,'US-CHARM-DUO-01');
  assert.equal(lead.posts.length,12);
  assert.equal(new Set(lead.posts.map(x=>x.hook)).size,6);
  assert.ok(lead.posts.every(x=>x.status==='Ý tưởng'&&!x.date&&!x.link));
  assert.ok(new Set(lead.evidence.map(e=>new URL(e.url).hostname)).size>=5);
});

test('research pilot contains neither merchant data nor authorization to launch or spend',()=>{
  const p=pilot();
  for(const sku of p.products){
    assert.deepEqual(sku.orders,[]);
    assert.deepEqual(sku.metrics,[]);
    assert.deepEqual(sku.quotes,[]);
    assert.ok(sku.checks.every(x=>x===false));
    assert.ok(!sku.offer.url);
    assert.ok(Object.values(sku.costs).every(x=>x===0));
    assert.equal(Lab.gate(sku).pass,false);
  }
});

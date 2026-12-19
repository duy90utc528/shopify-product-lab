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

test('Delivery queue separates overdue, returns, upcoming and unscheduled orders',()=>{
  const order=(ref,status,due='')=>({ref,status,due,date:'2026-12-01'});
  const orders=[
    order('LATER','Đang giao','2026-12-17'),order('SOON','Đang đóng gói','2026-12-16'),
    order('TODAY','Đã thu tiền','2026-12-14'),order('LATE','Đang giao','2026-12-13'),
    order('OLDER','Chờ xử lý','2026-12-11'),order('UNSCHEDULED','Đang giao'),
    order('RETURN','Yêu cầu trả','2026-12-12'),order('DELIVERED','Đã giao','2026-12-13'),
    order('CANCELLED','Đã hủy','2026-12-13'),order('REFUNDED','Đã hoàn')
  ];
  const {items,counts}=Lab.deliveryQueue(orders,'2026-12-14','2026-12-16');
  assert.deepEqual(counts,{all:10,attention:3,late:2,returns:1,upcoming:2,unscheduled:1});
  assert.deepEqual(items.slice(0,6).map(({order,group})=>[order.ref,group]),[
    ['OLDER','late'],['LATE','late'],['RETURN','returns'],['TODAY','upcoming'],['SOON','upcoming'],['UNSCHEDULED','unscheduled']
  ]);
  assert.equal(orders[0].ref,'LATER');
});

test('Shopify preview preserves manual delivery, skips older records and surfaces a new refund',()=>{
  const product=Lab.draftProduct('Rack','RACK-01');
  const row={ref:'S-0000000000000001',date:'2026-12-08',sku:product.sku,qty:1,paid:30,refunded:0,
    financialStatus:'PAID',fulfillmentStatus:'FULFILLED',returnStatus:'NO_RETURN',cancelled:false};
  const file=(generatedAt,orders=[row])=>({schema:'shopify-ops/v1',currency:'USD',generatedAt,orders});
  const first=file('2026-12-10T12:00:00.000Z');
  const initial=Lab.previewShopOrders(first,product);
  assert.equal(initial.added.length,1);
  assert.equal(initial.next[0].status,'Đang giao');
  product.orders=initial.next;
  Object.assign(product.orders[0],{status:'Đã giao',due:'2026-12-11',note:'Tracking verified'});
  assert.equal(Lab.previewShopOrders(first,product).unchanged,1);
  const refreshed=Lab.previewShopOrders(file('2026-12-11T12:00:00.000Z'),product);
  assert.equal(refreshed.refreshed.length,1);
  assert.equal(refreshed.changed.length,0);
  product.orders=refreshed.next;
  const stale=Lab.previewShopOrders(file(first.generatedAt,[{...row,financialStatus:'REFUNDED',refunded:30},
    {...row,ref:'S-0000000000000002'}]),product);
  assert.deepEqual(stale.skipped,[row.ref]);
  assert.deepEqual(stale.skippedDetails,[{ref:row.ref,reason:'older_snapshot',incomingAt:first.generatedAt,
    storedAt:product.orders[0].shopifyAt}]);
  assert.equal(stale.added.length,1);
  assert.equal(stale.next[0].status,'Đã giao');
  const missing=Lab.previewShopOrders(file(undefined),product);
  assert.equal(missing.skippedDetails[0].reason,'missing_timestamp');
  assert.equal(missing.skippedDetails[0].incomingAt,null);
  const conflict=Lab.previewShopOrders(file(product.orders[0].shopifyAt,[{...row,refunded:30,financialStatus:'REFUNDED'}]),product);
  assert.equal(conflict.unchanged,0);
  assert.equal(conflict.skippedDetails[0].reason,'same_timestamp_conflict');
  assert.equal(conflict.next[0].refunded,0);
  const newRefund=file('2026-12-12T12:00:00.000Z',[{...row,financialStatus:'REFUNDED',refunded:30}]);
  const updated=Lab.previewShopOrders(newRefund,product);
  assert.equal(updated.changed[0].row.status,'Đã hoàn');
  assert.equal(updated.changed[0].row.note,'Tracking verified');
  assert.equal(updated.changed[0].row.due,'2026-12-11');
  product.orders=updated.next;
  assert.throws(()=>Lab.previewShopOrders(file('2026-12-12T12:00:00.000Z',[row,row]),product),/trùng/);
  assert.throws(()=>Lab.previewShopOrders({...first,generatedAt:'unknown'},product),/thời điểm|ngày đọc/i);
  Lab.validateState({schema:'onelab/v1',demo:false,active:product.id,products:[product]});
});

test('Shopify source linking supports earlier files and prevents combining differently linked ledgers',()=>{
 const product=Lab.draftProduct('Rack','RACK-01');
 const row={ref:'S-0000000000000001',date:'2026-12-08',sku:product.sku,qty:1,paid:30,refunded:0,
  financialStatus:'PAID',fulfillmentStatus:'FULFILLED',returnStatus:'NO_RETURN',cancelled:false};
 const first='SH-'+'a'.repeat(24),second='SH-'+'b'.repeat(24);
 const file=(sourceId,orders=[row])=>({schema:'shopify-ops/v1',currency:'USD',generatedAt:'2026-12-10T12:00:00.000Z',sourceId,orders});
 const legacy=Lab.previewShopOrders(file(undefined),product).next;
 product.orders=legacy;
 const unrecognized={...row,ref:'S-0000000000000002'};
 assert.equal(Lab.previewShopOrders(file(first,[unrecognized]),product).confirmSource,true);
 const matched=Lab.previewShopOrders(file(first),product);
 assert.equal(matched.matchedSource,true);
 assert.equal(matched.confirmSource,false);
 product.shopifySource=first;
 assert.deepEqual(Lab.previewShopOrders(file(undefined),product).next,legacy);
 assert.throws(()=>Lab.previewShopOrders(file(undefined,[unrecognized]),product),/thiếu mã nguồn/);
 assert.throws(()=>Lab.previewShopOrders(file(second),product),/khác với sổ/);
 const state=p=>({schema:'onelab/v1',demo:false,active:p.id,products:[p]});
 const previous={...product};delete previous.shopifySource;
 const otherLedger={...product,shopifySource:second,orders:Lab.previewShopOrders(file(second,[unrecognized]),previous).next};
 const merged=Lab.mergeWorkspace(state(previous),state(product),state(otherLedger));
 assert.equal(merged.conflicts.find(row=>row.kind==='shopifyLedger').mine.shopifySource,first);
 assert.deepEqual(merged.state.products[0].orders,otherLedger.orders);
 assert.equal(merged.state.products[0].shopifySource,second);
});

test('Shopify snapshots reject a future clock and flag correction of an older saved future timestamp',()=>{
 const product=Lab.draftProduct('Rack','RACK-01');
 const row={ref:'S-0000000000000001',date:'2026-12-08',sku:product.sku,qty:1,paid:30,refunded:0,
  financialStatus:'PAID',fulfillmentStatus:'FULFILLED',returnStatus:'NO_RETURN',cancelled:false};
 const file=generatedAt=>({schema:'shopify-ops/v1',currency:'USD',generatedAt,orders:[row]});
 const now=Date.parse('2026-12-10T12:00:00.000Z');
 const future='2026-12-20T12:00:00.000Z',present='2026-12-10T11:00:00.000Z';
 assert.throws(()=>Lab.previewShopOrders(file(future),product,now),/ở tương lai/);
 assert.equal(Lab.previewShopOrders(file('2026-12-10T12:04:59.000Z'),product,now).added.length,1);
 product.orders=Lab.previewShopOrders(file(future),product,Date.parse(future)).next;
 const correction=Lab.previewShopOrders(file(present),product,now);
 assert.deepEqual(correction.clockCorrections,[{ref:row.ref,storedAt:future,incomingAt:present}]);
 assert.equal(correction.refreshed.length,1);
 assert.equal(correction.changed.length,0);
 assert.equal(correction.next[0].shopifyAt,present);
 assert.equal(product.orders[0].shopifyAt,future);
});

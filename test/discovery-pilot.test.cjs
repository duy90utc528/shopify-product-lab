'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readMeasurement,evaluatePilot,measurementCsv}=require('../discovery-pilot.js');

const row=(scenario,method,seconds,usable=1)=>({
 scenario,method,caseInput:scenario+' input',seconds,screened:usable,usable,duplicate:0,incorrect:0,cost:0
});

test('Pilot needs three paired cases, two usable candidates across cases and at least 25 percent median time saved',()=>{
 const records=[
  row('niche','before',100),row('niche','after',60),
  row('keyword','before',120),row('keyword','after',90),
  row('clip','before',200),row('clip','after',150,0),
  row('followup','after',500,0)
 ];
 assert.deepEqual(evaluatePilot(records.slice(0,5)),{pairs:2});
 assert.deepEqual(evaluatePilot(records),{
  pairs:3,beforeMedian:120,afterMedian:90,usable:2,reduction:0.25,met:true
 });
 assert.equal(evaluatePilot(records.map(record=>record.scenario==='keyword'&&record.method==='after'?
  {...record,seconds:91}:record)).met,false);
 assert.equal(evaluatePilot(records.map(record=>record.scenario==='niche'&&record.method==='after'?
  {...record,usable:0}:record)).met,false);
 const scoped=records.map(record=>({...record}));
 scoped[5].caseInput='Different clip';
 assert.deepEqual(evaluatePilot(scoped),{pairs:2,mismatches:['clip']});
 delete scoped[0].caseInput;
 scoped[1].caseInput='   ';
 delete scoped[2].caseInput;
 assert.deepEqual(evaluatePilot(scoped),{pairs:0,missingInputs:['niche','keyword'],mismatches:['clip']});
 scoped[0].caseInput='  niche    input ';
 scoped[1].caseInput='niche input';
 assert.deepEqual(evaluatePilot(scoped),{pairs:1,missingInputs:['keyword'],mismatches:['clip']});
});

test('Pilot records preserve genuine zeros and reject unmeasured counts or times',()=>{
 const record=row('clip','after',12,0);
 delete record.caseInput;
 assert.deepEqual(readMeasurement(record),record);
 assert.equal(readMeasurement({...record,seconds:0}),null);
 assert.equal(readMeasurement({...record,usable:NaN}),null);
 assert.equal(readMeasurement({...record,duplicate:0.5}),null);
 assert.equal(readMeasurement({...record,duplicate:1,incorrect:1,screened:1}),null);
 assert.equal(readMeasurement({...record,scenario:'arbitrary'}),null);
 assert.equal(measurementCsv([record]),
  'scenario,method,seconds,screened,usable,duplicate,incorrect,cost_usd\r\nclip,after,12,0,0,0,0,0\r\n');
 const withInput=readMeasurement({...record,caseInput:'  =Test("clip, one")  '});
 assert.equal(withInput.caseInput,'=Test("clip, one")');
 assert.match(measurementCsv([withInput]),/cost_usd,case_input\r\n.*,"'=Test\(""clip, one""\)"\r\n$/);
});

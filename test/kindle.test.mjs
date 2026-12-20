import { test } from 'node:test';
import assert from 'node:assert/strict';
import Kindle from '../kindle-core.js';
import pilot from '../kindle-pilot.js';
import { runCli } from '../scripts/onelab-cli.mjs';
import { createMcpDispatcher, MCP_TOOLS } from '../scripts/onelab-mcp.mjs';
import { createAutopilot } from '../scripts/autopilot.mjs';
import { localD1 } from '../scripts/local-d1.mjs';

const asin = 'B012345678';
const date = '2026-05-01';
const book = structuredClone(pilot.books[2]);
const route = { ...book.routes[0], access: 'ready' };
const attributed = { source:'attribution', reference:'club-A', asin, end:'2026-03-01', asOf:'2026-03-16', clicks:20, purchases:1 };
const example = report => ({ ...book, asin, routes: [{ ...route, report }] });
const experiment = report => Kindle.plan(example(report),date).experiments[0];
const rank = (...books) => Kindle.compare({ books }, date).ranking;

test('pilot has sourced ideas but no observed sales or confirmed placement', () => {
  const list = Kindle.compare(pilot).ranking;
  assert.equal(list.length,3);
  assert.equal(list[0].evidence.selfReported,true);
  assert.equal(list[0].evidence.pitches,2);
  assert.equal(list[2].priority,1);
  assert.ok(list.every(r => !r.evidence.ready && !r.kdp));
  assert.ok(pilot.books.every(b => Kindle.plan(b).experiments.every(e => e.purchases === null)));
});

test('cold start and unverified leads do not imply a permission or demand signal', () => {
  const bare = { topic:'kids & reading' };
  const plan = Kindle.plan(bare);
  assert.ok(plan.links.every(l => l.href.includes('kids%20%26%20reading')));
  assert.equal(plan.destination,null);
  assert.equal(rank(bare)[0].priority,0);
  assert.equal(rank({ ...book, routes:[{ ...route,access:'blocked' }] })[0].priority,1);
  assert.throws(() => rank({ ...book, routes:[{ ...route, channel:'ads' }] }));
  assert.throws(() => rank({ ...book, routes:[{ ...route, access:'research',report:attributed }] }));
});

test('same-price pilots sort by a conservative request rate and preserve input order for mixed prices',() => {
  const idea = (requests,priceUsd=4.99,clicks=1000) => ({...book,topic:'Pilot ' + requests,
    routes:[{ ...route,report:{source:'pilot',requests,priceUsd,clicks} }]});
  const result = rank(idea(1),idea(200));
  assert.equal(result[0].index,1);
  assert.equal(result[0].pilot.rate,0.2);
  assert.ok(result[0].pilot.lower < 0.2);
  assert.equal(rank(idea(1),idea(200,5.99))[0].index,0);
  assert.equal(rank(idea(1,4.99,1),idea(300))[0].index,1);
});

test('independent pilot and click results never count as sales', () => {
  const pilot = { source:'pilot', clicks:33, requests:3, priceUsd:3.99 };
  assert.equal(experiment(pilot).purchases,null);
  assert.equal(experiment(pilot).requestRate,3/33);
  assert.equal(experiment({ ...pilot, clicks:0, requests:0 }).requestRate,null);
  assert.throws(() => experiment({ ...pilot,priceUsd:0 }));
  assert.throws(() => experiment({ ...pilot,priceUsd:2.001 }));
  assert.throws(() => experiment({source:'pilot',clicks:10,requests:2}));
  assert.equal(experiment({source:'outbound',clicks:200}).status,'clicks_only');
  assert.throws(() => experiment({ ...pilot, requests:34 }));
  assert.throws(() => experiment({ source:'outbound', clicks:10, purchases:2 }));
  assert.throws(() => experiment({ source:'pilot', clicks:10 }));
  assert.equal(rank(book,example(pilot))[0].index,1);
  assert.ok(rank(example({ ...pilot, requests:0 }))[0].priority < rank(example(pilot))[0].priority);
});

test('an Amazon report is provisional through the fourteenth day, including a reported zero', () => {
  assert.equal(experiment({ ...attributed, asOf:'2026-03-15' }).status,'pending');
  assert.equal(experiment({ ...attributed, asOf:'2026-03-15' }).reviewOn,'2026-03-16');
  assert.equal(experiment(attributed).status,'reported');
  const { purchases, ...missing } = attributed;
  assert.equal(experiment(missing).purchases,null);
  assert.equal(experiment(missing).status,'missing');
  assert.equal(experiment({ ...attributed, purchases:0 }).purchases,0);
  assert.ok(rank(example(attributed))[0].priority > rank(example(missing))[0].priority);
  assert.equal(Kindle.plan(example(attributed),date).destination,'https://www.amazon.com/dp/' + asin);
});

test('cross-ASIN, reused ad groups, mixed sources and invalid periods fail closed', () => {
  for (const bad of [{ asin:'B987654321' }, { clicks:0 }, { requests:0 }, { source:'kdp' }, { purchases:-2 },
      { asOf:'2026-08-01' }, { asOf:'2026-02-28' }, { end:'2026-02-30' }, { reference:'https://test.invalid' }]) {
    assert.throws(() => experiment({ ...attributed, ...bad }));
  }
  const input = example(attributed);
  const duplicate = { ...route,report:{ ...attributed,reference:'CLUB-a ' } };
  assert.throws(() => rank({ ...input,routes:[...input.routes,duplicate] }),/Trùng/);
  assert.throws(() => rank(input,input),/ASIN/);
});

test('book-level KDP paid units stay separate, sorting only on matching periods', () => {
  const paid = (asin,paidUnits,start='2026-02-01') => ({
    topic:asin, asin, kdp:{asin,paidUnits,start,end:'2026-02-28'}
  });
  const first = paid(asin,2);
  const second = paid('B123456789',10);
  assert.equal(rank(first,second)[0].topic,second.topic);
  assert.equal(Kindle.plan(first,date).experiments.length,0);
  const mixed = Kindle.compare({books:[first,paid(second.topic,10,'2026-01-01')]},date);
  assert.match(mixed.note,/khác nhau/);
  assert.equal(mixed.ranking[0].index,0);
  assert.throws(() => rank({ ...first,asin:'B111111111' }),/ASIN/);
  assert.throws(() => rank(paid(asin,0,'2026-03-01')));
});

test('import rejects unsafe sources, extraneous fields, excessive sizes and invalid counts', () => {
  for (const url of ['javascript:alert(1)','https://user@bad.example/','https://bad.example/?token=test']) {
    assert.throws(() => Kindle.plan({ ...book,routes:[{ ...route,url }] }));
  }
  assert.throws(() => rank());
  assert.throws(() => rank(...Array(31).fill(book)));
  assert.throws(() => Kindle.plan({ topic:'A', keys:[] }));
  assert.throws(() => experiment({ ...attributed, clicks:'10' }));
});

test('offline CLI needs no workspace and yields the same Muse brief as the planner',async () => {
  const env = { open() { assert.fail('should not open SQLite'); } };
  const result = await runCli(['kindle','--examples','--pick','1','--format','markdown'], env);
  assert.equal(result.text,Kindle.plan(pilot.books[0]).instruction);
  assert.equal((await runCli(['kindle','--examples','--pick','9'],env)).exitCode,1);
  assert.equal((await runCli(['kindle','--topic','Travel'],env)).json.ok,true);
});

test('MCP distinguishes offline tools and a single quota-limited creator query',async t => {
  const db = localD1(':memory:');
  t.after(() => db.close());
  let calls = 0;
  const worker = { async fetch(req) {
    assert.equal(new URL(req.url).pathname,'/api/research/query');
    assert.deepEqual(await req.json(),{ provider:'youtube',keyword:'cozy fantasy' });
    if (calls++) return Response.json({error:'rate_limited'},{status:429});
    return Response.json({rows:[{ channel:'Channel A' }]});
  }};
  const dispatch = createMcpDispatcher(createAutopilot({db,worker,env:{}}));
  const call = async (name,args) => {
    const response = await dispatch({jsonrpc:'2.0',id:3,method:'tools/call',params:{name,arguments:args}});
    return JSON.parse(response.result.content[0].text);
  };
  assert.equal(MCP_TOOLS.filter(tool => tool.name.includes('kindle')).length,5);
  assert.equal((await call('compare_kindle_ideas',pilot)).ranking.length,3);
  assert.equal((await call('plan_kindle_distribution',book)).instruction, Kindle.plan(book).instruction);
  assert.equal((await call('plan_kindle_distribution',{})).ok,false);
  assert.equal(calls,0);
  assert.equal((await call('find_kindle_creators',{keyword:'cozy fantasy'})).leads.length,1);
  assert.equal((await call('find_kindle_creators',{keyword:'cozy fantasy'})).error,'rate_limited');
  assert.equal(calls,2);
});

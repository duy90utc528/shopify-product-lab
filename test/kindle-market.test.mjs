import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Market from '../kindle-market.js';
import sample from '../kindle-market-sample.js';
import Kindle from '../kindle-core.js';
import pilot from '../kindle-pilot.js';
import { lookup, findCreators, descriptionClues } from '../scripts/kindle-market.mjs';
import { runCli } from '../scripts/onelab-cli.mjs';
import { createMcpDispatcher } from '../scripts/onelab-mcp.mjs';

const today = '2026-12-20';
const asin = 'B000000001';
const source = 'https://example.com/1';
const row = { asin, source, date:today, title:'Fixture', niche:'Test', bsr:200, scope:'paid', price:4, ratings:20 };
const snapshot = { category:{ node_id:123, store:'kindle', name:'Category' }, captured_at:'2026-01-10T02:30:00Z',
  list_type:'best', items:[{ asin, title:'Story', rank:4, prev_rank:10, sales_rank:403, price:3.99, review_count:null,
    format:'Kindle Edition', est_monthly_units:91 }], locked:true };
const review = { asin, type:'complaint', channel:'Test', note:'A gap', theme:'Length', stars:2, checked:today, url:source };
const offline = { open:() => assert.fail('unexpected SQLite workspace') };

test('pasted details omit category ranks, unrelated prices and scope guesses, reject mixed editions', () => {
  const excerpt = 'ASIN ‏ : ‎ B000000001\nPublisher: Test Press\nPrint length: 318 pages\nPublication date: July 9, 2024\n' +
    'Kindle Price: $3.99 Paperback $24.99\n4.6 out of 5 stars 1,024 global ratings\nBest Sellers Rank: #4,123 in Kindle Store #10 in Fiction';
  assert.deepEqual(Market.draftListing(excerpt),{ asin,source:'https://www.amazon.com/dp/'+asin,publisher:'Test Press',
    pages:318,published:'2024-07-09',price:3.99,rating:4.6,ratings:1024,bsr:4123 });
  assert.deepEqual(Market.draftListing('Paperback $19.99 #1 Free in Kindle Store'),{bsr:1,scope:'free'});
  assert.throws(() => Market.draftListing('Paperback #1 in Books #1 in Mystery'));
  assert.throws(() => Market.draftListing(excerpt + ' ASIN: B000000002'));
});

test('selected sample keeps stale observations, unknown counts, seller and publisher prices separate', () => {
  const r = Market.analyze(sample,today);
  assert.equal(r.books.length,37);
  assert.equal(r.data.traces.length,9);
  assert.equal(r.segments.length,3);
  assert.ok(r.segments.every(s => s.current === 0 && s.medianPrice === null && s.archive[0].count === 12));
  assert.equal(r.books.find(b => b.asin === 'B07PFL8DJJ').listing.ratings,undefined);
  assert.equal(r.books.find(b => b.asin === 'B0CK72J9SS').listing,null);
  assert.ok(r.data.listings.filter(r => r.kind === 'archive').every(r => r.date === '2023-10' && !r.bsr));
  assert.deepEqual(Market.merge([r.data,r.data],today),r.data);
  for (const s of r.segments) {
    const idea = Market.trialBook(r,s.niche,pilot);
    assert.equal(idea.asin,undefined);
    assert.equal(Kindle.plan(idea,today).evidence.ready,0);
  }
});

test('BSR movement uses exact dates and correct sign, no interpolation or comparison to free ranks', () => {
  const listings = [row,...[1,3,7,30].map(n => ({ ...row, date:new Date(Date.parse(today)-n*86400000).toISOString().slice(0,10),
    bsr:row.bsr+n,price:6 })),{...row, date:'2026-12-06',scope:'free',price:0,bsr:1}];
  const { books:[b],segments:[s] } = Market.analyze({listings},today);
  assert.equal(b.paid.trend,'Lên hạng');
  for (const n of [1,3,7,30]) assert.equal(b.paid.changes[n].gain,n);
  assert.equal(b.paid.changes[14],null);
  assert.equal(b.paid.changes[1].priceCut,true);
  assert.equal(b.free.count,1);
  assert.equal(s.medianPaidBsr,200);
  assert.equal(Market.analyze({listings},'2026-12-28').segments[0].current,0);
  assert.equal(Market.analyze({listings:[...listings.slice(1),{ ...row,scope:'free',price:0 }]},today).segments[0].current,0);
  const conflict = Market.analyze({listings:[row,{...row,category:'Another',bsr:333}]},today);
  assert.deepEqual(conflict.books[0].paid.conflicts,[today]);
  assert.equal(conflict.segments[0].current,0);
});

test('KDPTop list fields, book-level reference and daily category ranks never substitute for each other', () => {
  const m = Market.merge([snapshot],today);
  assert.equal(m.limited,true);
  assert.equal(m.listings[0].rank,4);
  assert.equal(m.listings[0].bsr,403);
  assert.equal(m.listings[0].ratings,undefined);
  assert.equal(m.listings[0].estimatedUnits30,91);
  const detail = { ...snapshot.items[0], store:'kindle', last_seen_at:'2026-01-11T01:00:00+03:00', rankings:[
    {node_id:123,list_type:'best',daily:[{date:'2026-01-09',rank:10,price:5},{date:'2026-01-02',rank:15}]}] };
  const r = Market.analyze(detail,'2026-01-11');
  assert.equal(r.data.listings[0].date,'2026-01-10');
  assert.equal(r.data.listings[0].referenceBsr,403);
  assert.equal(r.books[0].paid.count,0);
  assert.equal(r.data.listings[1].rank,10);
  assert.equal(r.data.listings[1].bsr,undefined);
  assert.equal(r.books[0].categories[0].gain7,5);
  assert.equal(Market.analyze(m,'2026-01-11').books[0].paid.changes[1],null);
  assert.throws(() => Market.merge([{...snapshot,category:{...snapshot.category,store:'books'}}]));
  assert.throws(() => Market.merge([{...detail,last_seen_at:null}]));
  const free = Market.analyze({...snapshot,list_type:'free',items:[{...snapshot.items[0],price:0}]},'2026-01-11');
  assert.equal(free.books[0].free.latest.bsr,403);
  assert.equal(free.segments[0].current,0);
});

test('invalid imports are atomic and cannot leak secrets or mix editions and future dates', () => {
  for (const extra of [{price:-1},{bsr:0},{scope:'free'},{scope:undefined},{price:0},{format:'Paperback'},
    {marketplace:'UK'},{asin:'1641523433'},{date:'2026-02-30'},{date:'2026-12-21'},{source:'javascript:alert(1)'},
    {source:'https://user:pass@example.com/'},{source:'https://example.com/?api_key=bad'},{kind:'publisher'}]) {
    assert.throws(() => Market.analyze({listings:[{...row,...extra}]},today));
  }
  assert.throws(() => Market.merge([{listings:[row]},{listings:[{...row,bsr:201}]}],today),/Trùng/);
  assert.throws(() => Market.analyze({listings:[row],traces:[{...review,stars:5}]},today));
  assert.throws(() => Market.analyze({listings:[row],traces:[{...review,asin:'B000000002'}]},today));
  assert.equal(row.bsr,200);
});

test('opportunity checks combine separate books, evidence and economics without granting permission', () => {
  const listings = [1,2,3].flatMap(n => [today,'2026-12-13'].map(date => ({
    ...row, asin:'B00000000'+n, date, ratings:10*n, bsr:100*n
  })));
  const traces = [review,review,{...review,asin:'B000000002',url:'https://example.org/2'},
    {...review,type:'invitation',url:'https://example.com/invite'}];
  const plan = { niche:'Test',difference:'Unique',production:'Test',cost:100,net:3 };
  const r = Market.analyze({listings,traces,plans:[plan]},today);
  const [s] = r.segments;
  assert.equal(s.breakEven,34);
  assert.deepEqual(s.challengers,[asin]);
  assert.deepEqual(s.gaps,[{theme:'length',sources:2,titles:2}]);
  assert.deepEqual(s.missing,[]);
  const idea = Market.trialBook(r,'Test',pilot);
  assert.equal(idea.routes[0].access,'pitch');
  assert.equal(idea.signals.length,2);
  assert.equal(Kindle.plan(idea,today).evidence.ready,0);
  const stale = Market.analyze({listings,traces:traces.map(t => ({...t,checked:'2026-01-01',url:source})),plans:[{...plan,net:0}]},today);
  assert.equal(stale.segments[0].placements,0);
  assert.equal(stale.segments[0].breakEven,null);
  assert.equal(stale.segments[0].missing.length,3);
});

test('KDPTop uses a bounded authenticated call and sanitizes provider failures',async () => {
  let calls = 0;
  const request = async (url,opts) => {
    calls++;
    assert.equal(url,'https://kdptop.com/api/v1/lists/123/best?limit=30');
    assert.equal(opts.redirect,'error');
    assert.equal(opts.headers.Authorization,'Bearer fake');
    return Response.json(snapshot);
  };
  const result = await lookup({node:123},{key:'fake',request});
  assert.equal(result.listings[0].bsr,403);
  assert.equal(JSON.stringify(result).includes('fake'),false);
  await assert.rejects(lookup({node:123},{key:'',request}),/missing_KDPTOP/);
  await assert.rejects(lookup({node:'../secret'},{key:'fake',request}));
  await assert.rejects(lookup({asin,node:1},{key:'fake',request}));
  assert.equal(calls,1);
  await assert.rejects(lookup({asin},{key:'fake',request:async () => new Response('fake',{status:401})}),/kdptop_http_401/);
  await assert.rejects(lookup({asin},{key:'fake',request:async () => { throw Error('fake'); }}),/kdptop_unavailable/);
  await assert.rejects(lookup({asin},{key:'fake',request:async () => Response.json({asin:'B000000002'})}),/mismatch/);
});

test('YouTube ASIN enrichment reads public descriptions once and does not trust redirected or unrelated links',async () => {
  const id = 'AAAAAAAAAAA';
  const description = 'https://www.amazon.com/name/dp/B000000001?tag=x https://amazon.com/dp/B000000002/ https://amzn.to/test affiliate Kindle';
  assert.equal(descriptionClues('https://amazon.com.evil.com/dp/B000000001',asin).length,0);
  let calls = 0;
  const request = async (url,options) => {
    calls++;
    assert.equal(new URL(url).hostname,'youtube.googleapis.com');
    assert.ok(!url.includes('fake'));
    assert.equal(options.headers['x-goog-api-key'],'fake');
    return Response.json({items:[{id,snippet:{description}}]});
  };
  const ap = { findKindleCreators:async () => ({ok:true,leads:[{videoId:id,title:'Title',url:source,channel:'Channel'}]}) };
  const result = await findCreators(ap,'title',asin,{key:'fake',request});
  assert.equal(result.descriptionsChecked,1);
  assert.equal(result.traces[0].type,'lead');
  assert.match(result.traces[0].note,/đúng ASIN B000000001/);
  assert.match(result.traces[0].note,/khác B000000002/);
  assert.ok(!result.traces[0].note.includes('tag=x'));
  await findCreators(ap,'title',undefined,{key:'fake',request});
  assert.equal(calls,1);
  const failed = await findCreators(ap,'title',asin,{key:'fake',request:async () => {throw Error('fake');}});
  assert.equal(failed.descriptionsChecked,0);
  assert.equal(failed.traces.length,1);
  assert.equal(Market.merge([{listings:[row],traces:[review]},result]).traces.length,1);
});

test('CLI offline CSV with quoted titles, incremental merge, safe output and MCP round trip',async t => {
  const dir = mkdtempSync(join(tmpdir(),'kindle-lab-'));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const csv = join(dir,'data.csv'), saved = join(dir,'out.json');
  writeFileSync(csv,'asin,title,date,niche,source,bsr,scope,price,ku\nB000000001,"A, B",2026-01-01,Test,https://example.com/,500,paid,4.99,false\n');
  const args = ['kindle-market','--file',csv,'--out',saved,'--format','summary'];
  assert.equal((await runCli(args,offline)).exitCode,0);
  const data = JSON.parse(readFileSync(saved,'utf8'));
  assert.equal(data.listings[0].title,'A, B');
  assert.equal(data.listings[0].ku,false);
  assert.equal((await runCli(args,offline)).exitCode,1);
  const out = await runCli(['kindle-market','--file',saved,'--merge',csv,'--format','markdown','--focus',asin],offline);
  const dispatch = createMcpDispatcher({});
  const run = async args => JSON.parse((await dispatch({jsonrpc:'2.0',id:1,method:'tools/call',
    params:{name:'analyze_kindle_competitors',arguments:args}})).result.content[0].text);
  assert.equal((await run({data,focus:asin})).instruction,out.text);
  assert.equal((await run({examples:true})).asins.length,37);
  assert.equal((await run({examples:true,niche:'Cozy fantasy',format:'trial'})).topic,pilot.books[0].topic);
  const trial = await runCli(['kindle-market','--examples','--niche','Spanish short stories','--format','trial'],offline);
  assert.equal(trial.exitCode,0);
  assert.equal(trial.json.topic,pilot.books[1].topic);
  assert.equal(Kindle.plan(trial.json).evidence.ready,0);
  assert.equal((await run({data:{listings:[]}})).ok,false);
});

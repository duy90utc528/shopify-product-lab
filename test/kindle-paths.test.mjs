import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import Market from '../kindle-market.js';
import Paths from '../kindle-paths.js';
import Lab from '../core.js';
import sample from '../kindle-market-sample.js';
import {runCli} from '../scripts/onelab-cli.mjs';
import {createMcpDispatcher} from '../scripts/onelab-mcp.mjs';
import {findCreators} from '../scripts/kindle-market.mjs';

const today = '2026-12-20', asin = 'B078WRXYM7', other = 'B0CK72J9SS';
const amazon = 'https://www.amazon.com/dp/' + asin;
const page = 'https://books.example.org/read';
const r = {asin,source:page,target:amazon,checked:today,method:'club',proof:'href'};
const listings = sample.listings.filter(l => [asin,other].includes(l.asin));
const analyze = paths => Market.analyze({listings,paths},today).books.find(b => b.asin === asin).discovery;
const offline = {open:() => assert.fail('unexpected workspace')};

test('confirmed paths count distinct pages and hosts independently of clicks and sales',() => {
  const a = Market.analyze(sample,today);
  const b = a.books.find(b => b.asin === other);
  const p = b.discovery;
  assert.equal(p.direct,5);
  assert.equal(p.hosts.length,3);
  assert.equal(p.via,2);
  assert.equal(p.reader,1);
  assert.equal(p.internal,0);
  const s = a.books.find(b => b.asin === asin).discovery;
  assert.equal(s.direct,2);
  assert.deepEqual(s.hosts,['meetup.com']);
  assert.equal(s.paths.filter(e => e.status === 'short').length,3);
  assert.equal(a.books.find(b => b.asin === 'B0B3755RV9').discovery.direct,1);
  assert.equal(a.books.find(b => b.asin === 'B0091LQJS6').discovery.via,1);
  assert.equal(a.books.reduce((n,b) => n+b.discovery.direct,0),9);
  assert.equal(a.books.find(b => b.asin === 'B07PFL8DJJ').discovery.direct,0);
  assert.match(Market.brief(a,{asin:other}),/freshfiction\.com\/author\.php/);
  const idea = Market.trialBook(a,'Spanish short stories');
  assert.equal(idea.routes[0].access,'research');
  assert.equal(idea.asin,undefined);
  assert.deepEqual(Market.merge([a.data,a.data],today),a.data);
});

test('ASIN variants deduplicate, short links, storefronts, other editions and lookalikes are distinct',() => {
  const p = analyze([r,{...r,source:page+'?utm_source=test#ref',target:'https://amazon.com/title/gp/product/'+asin+'?tag=example'},
    ...['https://a.co/abc','https://www.amazon.com/shop/creator','https://www.amazon.com/dp/1641523433',
      'https://www.amazon.com.evil.org/dp/'+asin, 'https://www.amazon.co.uk/dp/'+asin].map(target => ({...r,target}))]);
  assert.equal(p.direct,1);
  assert.deepEqual(p.paths.map(e=>e.status),['direct','short','store','different','unknown','unknown']);
  assert.equal(Paths.canonical('https://www.amazon.com/Title/dp/'+asin+'/ref=x'),amazon);
  assert.notEqual(Paths.canonical(page+'?id=123'),Paths.canonical(page+'?id=124'));
  for(const target of ['javascript:alert(1)',page,'http://example.org/x','https://user:pass@example.org/x','https://example.org/?token=123']) {
    assert.throws(() => analyze([{...r,target}]));
  }
});

test('connects only witnessed same-ASIN chains, never inventing jumps or treating circles as conversions',() => {
  const via = page+'/list', start=page+'/post';
  const chain = [{...r,source:start,target:via},{...r,source:via,target:page}];
  const p = analyze([...chain,r]);
  assert.equal(p.via,2);
  assert.deepEqual(p.paths[0].via,[via,page,amazon]);
  assert.equal(analyze([...chain,{...r,target:start}]).via,0);
  assert.equal(analyze([...chain,{...r,asin:other,target:amazon.replace(asin,other)}]).via,0);
  assert.equal(analyze([...chain,{...r,proof:'report'}]).via,0);
  assert.equal(analyze([{...r,source:'https://www.amazon.com/s?k=book',method:'sponsored'}]).internal,1);
  assert.equal(analyze([{...r,source:'https://www.amazon.com/s?k=book',method:'search'}]).direct,0);
  assert.throws(() => analyze([{...r,method:'suggested'}]));
  assert.throws(() => analyze([{...r,proof:'reader'}]));
});

test('CSV export starts unconfirmed, upgrades once observed, and never overrides better evidence',() => {
  const text = 'Referring page URL,Target URL,Last seen\n' + page + ',' + amazon + ',2026-12-10 07:00:00';
  const csv = Market.parseFile(text,true,Lab.parseCSV);
  assert.equal(analyze(csv.paths).direct,0);
  assert.equal(analyze(csv.paths).paths[0].status,'report');
  for (const rows of [[r,...csv.paths],[...csv.paths,r]]) {
    assert.equal(analyze(rows).direct,1);
    assert.equal(analyze(rows).paths.length,1);
  }
  assert.throws(() => Market.parseFile('source,target\n'+page+','+amazon,true,Lab.parseCSV));
  assert.throws(() => analyze([{...r,checked:'2026-12-21'}]));
});

test('YouTube descriptions retain source URLs and normalized links without assigning partner rights',async () => {
  const videoId='01234567890';
  const source='https://www.youtube.com/watch?v='+videoId;
  const ap={findKindleCreators:async()=>({ok:true,leads:[{videoId,title:'Fixture',channel:'Example',url:source}]})};
  const request=async()=>Response.json({items:[{id:videoId,snippet:{
    description:amazon+'?tag=ref https://amzn.to/test https://amazon.com.evil.org/dp/'+asin
  }}]});
  const result=await findCreators(ap,'review',asin,{key:'test',request});
  assert.equal(result.paths.length,2);
  assert.equal(result.paths[0].source,source);
  assert.equal(result.paths[0].target,amazon);
  assert.equal(result.paths[0].proof,'description');
  assert.equal(result.traces[0].type,'lead');
});

test('saved HTML is read offline with labels, no scripts, local files, or hidden markup followed',async t => {
  const dir=mkdtempSync(join(tmpdir(),'kindle-html-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'test.html'),data=join(dir,'test.json'),out=join(dir,'merged.json');
  writeFileSync(file,'<a href="'+amazon+'?tag=ignored">buy</a><a href="https://amzn.to/ex">shop</a>'+
    '<template><a href="https://amzn.to/hide"></a></template><script>throw 1</script><a href="file:///secret">file</a>');
  writeFileSync(data,JSON.stringify({listings}));
  const options=['kindle-market','--file',data,'--focus',asin,'--inspect',page,'--html',file,'--method','review','--format','paths'];
  const noDate=await runCli(options,offline);
  assert.equal(noDate.exitCode,1);
  const result=await runCli([...options,'--checked',today,'--out',out],offline);
  assert.equal(result.exitCode,0,result.json?.error);
  assert.equal(result.json.foundOnPage,2);
  assert.equal(result.json.books[0].direct,1);
  const reload=await runCli(['kindle-market','--file',out,'--format','paths','--focus',asin],offline);
  assert.deepEqual(reload.json.books,result.json.books);
});

test('MCP exposes the same discovery view as offline CLI',async () => {
  const dispatch=createMcpDispatcher({});
  const message = await dispatch({jsonrpc:'2.0',id:1,method:'tools/call',
    params:{name:'analyze_kindle_competitors',arguments:{examples:true,format:'paths',focus:asin}}});
  const result=JSON.parse(message.result.content[0].text);
  const cli=await runCli(['kindle-market','--examples','--format','paths','--focus',asin],offline);
  assert.deepEqual(result,cli.json);
  assert.equal(result.books.length,1);
  assert.equal(result.books[0].direct,2);
});

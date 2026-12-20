import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { evaluate, compare, handoff, markdown } from '../scripts/kindle-field.mjs';
import { matchVideo } from '../scripts/kindle-youtube.mjs';
import Market from '../kindle-market.js';
import Kindle from '../kindle-core.js';
import sample from '../kindle-market-sample.js';

const read=file=>JSON.parse(readFileSync(file,'utf8'));
const day='2025-10-04';
const listings=['B000000001','B000000002'].map((asin,i)=>({
  asin,niche:'Practical books',title:i?'Learning to bake':'Learning to cook',author:'Alex Smith',
  kind:'archive',date:'2023-10',source:'https://books.example.org/catalog'
}));
const asin=listings[0].asin;
const hit=(n=0)=>({channel:'Food radio',owner:'apple:42',heading:listings[n].title,
  source:'https://podcasts.apple.com/us/podcast/id42?i='+(n+1),
  targets:[],headingHit:true,titleHit:true,authorHit:true,published:day});
const row=(n=0,h=hit(n))=>({provider:'apple',status:'ok',asin:listings[n].asin,
  query:'query',returned:1,hits:[h],checked:day});
const review={id:'podcast:food radio',owner:'apple:42',access:'research',url:'https://food.example.org/shows',
  checked:day,note:'Interview with author'};
const run=(runs,extra={})=>evaluate({listings,runs,review:[review],...extra});

test('require separate books, pages, recent content and a recent review of the right show and niche',()=>{
  const first=row(), second=row(1);
  const a=run([first,second]);
  assert.equal(a.totals.qualified,1);
  assert.equal(a.totals.withDirect,0);
  assert.equal(a.totals.free,0);
  assert.equal(a.totals.complete,0);
  assert.equal(a.segments[0].shortlist[0],review.id);
  assert.equal(run([first,first]).totals.repeat,0);
  assert.equal(run([first,row(1,hit())]).totals.repeat,0);
  assert.equal(run([first,second],{review:[]}).totals.qualified,0);
  for(const change of [{owner:'apple:77'},{niche:'Fiction'},{checked:'2025-08-01'},{access:'hold'}]) {
    assert.equal(run([first,second],{review:[{...review,...change}]}).totals.qualified,0);
  }
  assert.equal(run([first,second],{listings:[listings[0],{...listings[1],niche:'Other'}]}).totals.qualified,0);
  const older=[0,1].map(n=>row(n,{...hit(n),published:n?'2021-01-02':''}));
  assert.equal(run(older).totals.recentRepeat,0);
  const pitch={...review,access:'pitch',noFee:true};
  assert.throws(()=>run([first,second],{review:[pitch]}),/unconfirmed_free/);
  const open=run([first,second],{review:[{...pitch,accepting:true}]});
  assert.equal(open.totals.free,1);
  assert.equal(handoff(open,listings).ideas.books[0].routes[0].access,'pitch');
  const out=handoff(a,listings);
  assert.equal(out.ideas.books[0].routes.length,1);
  assert.equal(out.ideas.books[0].routes[0].access,'research');
  assert.equal(out.ideas.books[0].signals.length,0);
  assert.ok(out.market.paths.every(e=>!e.target && e.proof==='mention'));
  assert.match(markdown(a),/Food radio/);
});

test('discard weak matches, audiobook and summary listings and distinguish missing coverage from no results',()=>{
  const bad=[{authorHit:false},{headingHit:false},{channel:'Free Audiobooks'},{heading:'Business summary'}];
  const a=run([...bad.map(h=>row(0,{...hit(),...h})),{...row(1),status:'error',error:'http_429'}]);
  assert.equal(a.evidence.length,0);
  assert.equal(a.rejected.excludedFormat,2);
  assert.equal(a.rejected.weakMatch,2);
  assert.deepEqual(a.coverage.map(c=>c.checks),[['apple'],[]]);
  assert.equal(a.sources[0].issues[0].error,'http_429');
  assert.throws(()=>run([row(0,{...hit(),source:'https://elsewhere.example.org/1'})]),/invalid_show/);
  assert.throws(()=>run([row(0,{...hit(),asin:listings[1].asin})]),/asin_mismatch/);
  assert.throws(()=>run([row(0,{...hit(),published:'2035-01-01'})]));
});

test('HN results need source verification, collapse across queries, never turn old comments into leads',()=>{
  const hn={...row(0,{...hit(),source:'https://news.ycombinator.com/item?id=17',owner:'hn',
    channel:'Hacker News',targets:[asin],published:'2017-05-01'}),provider:'hn'};
  const runs=[hn,{...hn,provider:'hn-title'},row()];
  assert.equal(run(runs).totals.links,0);
  assert.equal(run(runs).sources.at(-1).issues.length,1);
  const verify=target=>run(runs,{verifications:{17:{status:'ok',targets:[target]}}});
  assert.equal(verify(listings[1].asin).totals.links,0);
  const a=verify(asin);
  assert.equal(a.totals.complete,1);
  assert.equal(a.totals.links,1);
  assert.equal(a.totals.linkHosts,1);
  const out=handoff(a,listings);
  assert.equal(out.selected.paths.length,1);
  assert.equal(out.ideas.books[0].routes.length,0);
  assert.equal(compare([],a.evidence).firstObserved.length,1);
  assert.equal(compare(a.evidence,[]).notObservedAgain.length,1);
  assert.deepEqual(compare(a.evidence,a.evidence),{firstObserved:[],notObservedAgain:[]});
});

test('a direct YouTube URL beats a loose title match, preserve the distinction between editions',()=>{
  const video=description=>({id:'yr5cF1C2dNc',snippet:{title:'Learning to cook by Alex Smith',
    channelTitle:'Recipes',channelId:'food',publishedAt:day,description}});
  const result=matchVideo(listings[0],video('https://www.amazon.com/dp/'+asin+'?tag=example'));
  assert.deepEqual(result.targets,[asin]);
  assert.equal(matchVideo(listings[1],video('')),null);
  const a=run([{...row(0,{...result,asin}),provider:'youtube',asin:undefined}]);
  assert.equal(a.totals.links,1);
  assert.equal(handoff(a,listings).selected.paths.length,0);
});

test('offline CLI writes compatible local dossiers and prevents reusing checkpoints for another cohort',t=>{
  const dir=mkdtempSync(join(tmpdir(),'kindle-field-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'in.json'),content=JSON.stringify({listings});
  writeFileSync(file,content);
  writeFileSync(join(dir,'cohort.sha256'),createHash('sha256').update(content).digest('hex'));
  mkdirSync(join(dir,'apple'));
  writeFileSync(join(dir,'apple',asin+'.json'),JSON.stringify(row()));
  const args=['scripts/kindle-field.mjs','--run',dir,'--input',file,'--save'];
  const output=JSON.parse(execFileSync(process.execPath,args,{encoding:'utf8'}));
  assert.equal(output.totals.withEvidence,1);
  assert.equal(read(join(dir,'onelab-field.json')).evidence.length,1);
  assert.equal(read(join(dir,'onelab-market.json')).paths.length,1);
  assert.equal(read(join(dir,'onelab-ideas.json')).books.length,1);
  writeFileSync(file,JSON.stringify({listings:[listings[1]]}));
  const error=spawnSync(process.execPath,args,{encoding:'utf8'});
  assert.notEqual(error.status,0);
  assert.match(error.stderr,/wrong_cohort/);
});

test('offline parsers check ASIN host and path, recheck HN, reject cross-site sitemaps, handle filtered slugs',()=>{
  const code=[
    'import sys',
    "sys.path.insert(0,'scripts')",
    'import kindle_collect as c, kindle_sites as s, kindle_verify as v',
    'book='+JSON.stringify(listings[0]),
    'asin=book["asin"]',
    'url="https://www.amazon.com/book/dp/"+asin+"?tag=example"',
    'assert c.target(url)==asin',
    'assert not c.target(url.replace(".com/",".com.example.org/"))',
    'assert not c.target("https://www.amazon.com/s?k="+asin)',
    'assert not c.target("https://www.amazon.com/dp/"+asin+"X")',
    'html="<a href=\\""+url+"\\">Read now</a>"',
    'assert v.verify({"text":html})==[asin]',
    'assert v.verify({"text":html,"deleted":True})==[]',
    'assert c.hn(book,{"objectID":"123","comment_text":html})["targets"]==[asin]',
    'episode=dict(kind="podcast-episode",trackViewUrl="https://podcasts.apple.com/id1",trackId=2,collectionId=1,trackName="Learning to Cook",description="by Alex Smith",collectionName="Food radio")',
    'assert c.apple(book,episode)["authorHit"]',
    'assert c.apple(book,dict(episode,trackViewUrl="https://example.org/")) is None',
    'assert s.suggest({"url":" learning to cook "},[dict(book,title="The Learning to Cook")])==["url"]',
    'try: s.safe_path("https://elsewhere.example.org/a","books.example.org")',
    'except ValueError: pass',
    'else: raise AssertionError()'
  ].join('\n');
  execFileSync(process.platform==='win32'?'python':'python3',['-B','-c',code]);
});

test('published cohort and reduced export match the reported direct evidence and prior-source check',()=>{
  const books=read('docs/kindle/pilot100.json');
  const subset=read('docs/kindle/field100.json');
  const report=Market.analyze(Market.merge([books,subset],'2026-12-20'),'2026-12-20');
  assert.equal(report.books.length,100);
  assert.deepEqual(report.segments.map(s=>report.books.filter(b=>b.niche===s.niche).length),[20,20,20,20,20]);
  assert.equal(new Set(subset.traces.map(t=>t.channel)).size,4);
  assert.ok(subset.traces.every(t=>t.type==='lead'));
  const direct=r=>r.books.flatMap(b=>b.discovery.paths.filter(e=>e.status==='direct'));
  const links=direct(report),prior=direct(Market.analyze(sample,'2026-12-20'));
  assert.equal(links.length,23);
  assert.equal(new Set(links.map(e=>e.asin)).size,13);
  assert.equal(new Set(links.map(e=>e.source)).size,22);
  assert.equal(new Set(links.map(e=>new URL(e.source).hostname)).size,4);
  assert.equal(prior.length,9);
  assert.equal(prior.filter(e=>links.some(t=>t.source===e.source && t.asin===e.asin)).length,1);
  const data=read('docs/kindle/field-demand.json');
  Kindle.compare(data);
  assert.ok(data.books[0].routes.every(r=>r.access==='research'));
});

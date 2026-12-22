import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {collectFree,forums,maxRequests,dayOf,rssItems,shift} from '../scripts/free-engine/sources.mjs';
import {extend,measure,discover} from '../scripts/free-engine/discover.mjs';
import {build} from '../scripts/free-engine/build.mjs';
import {markdown} from '../scripts/free-engine/report.mjs';

const now = Date.parse('2026-12-21T22:17:00Z'), day=dayOf(now);
const q=(id,age=1)=>({question_id:id,creation_date:Math.floor(now/1000)-age*86400,
  title:'How to remove a stain from my paint brush '+id+'?',tags:['painting'],owner:{display_name:'do not expose'}});
const feed = '<rss><channel><item><title>Painting mat $8.50 at Walmart</title><pubDate>'+new Date(now-1000).toUTCString()+
  '</pubDate><link>https://www.kickstarter.com/projects/team/paint-kit?ref=test</link></item></channel></rss>';
const sleep=async()=>{};
const response=(items=[],more=false)=>Response.json({items,has_more:more});
const sample = async url=>url.includes('api.stackexchange.com') ? response(new URL(url).searchParams.get('site')==='crafts' ?
  [q(1),q(2,2),q(2,2),q(3,8),q(4,9),q(5,10)] : []) : new Response(feed);

test('free builds only use fixed public feeds, close yesterday in Vietnam and never authorize spending',async()=>{
  const seen=[];
  const scan=await collectFree({now,sleep,get:async (url,opts)=>{seen.push([new URL(url),opts]);return sample(url);}});
  assert.equal(day,'2026-12-22');
  assert.equal(scan.requests,forums.length+5);
  assert.equal(scan.sources.crafts.count,5);
  for(const [url,o] of seen) {
    assert.ok(['api.stackexchange.com','trends.google.com','www.cpsc.gov','www.yankodesign.com','www.dealnews.com'].includes(url.hostname));
    assert.equal(url.protocol,'https:');
    assert.equal(o.redirect,'error');
    assert.equal(o.credentials,'omit');
    assert.doesNotMatch(JSON.stringify([url,o]),/token|api_key|Authorization|Bearer/i);
    if(url.hostname==='api.stackexchange.com') assert.equal(Number(url.searchParams.get('todate'))*1000,Date.parse('2026-12-21T16:59:59Z'));
  }
  const hist=extend(null,scan), report=discover(hist,scan);
  assert.equal(report.leads[0].windows[7].pct,-33.3);
  assert.match(report.leads[0].product.name,/rửa cọ/);
  assert.equal(report.leads[0].context.recalls,1);
  assert.equal(report.markets.walmart.priced,1);
  assert.equal(report.eligible,0);
  assert.deepEqual(report.campaigns,['team/paint-kit']);
  assert.doesNotMatch(JSON.stringify([hist,report,markdown(report)]),/do not expose|How to remove|ref=test/);
});

test('limited pages, missing dates and small samples suppress growth',async()=>{
  const scan=await collectFree({now,sleep,get:async url=>url.includes('api.stackexchange.com') ? response([q(1,20)],true) : new Response(feed)});
  assert.equal(scan.requests,maxRequests);
  assert.equal(scan.sources.diy.since,shift(day,-19));
  assert.equal(scan.sources.lifehacks.status,'budget');
  const dates=[1,2,8,9,10].map(n=>shift(day,-n));
  assert.equal(measure(day,dates,dates,7).pct,null);
  assert.equal(measure(day,Array.from({length:14},(_,i)=>shift(day,-i-1)),dates.slice(0,4),7).pct,null);
});

test('provider backoff stops all other forum calls while independent sources continue',async()=>{
  const scan=await collectFree({now,sleep,get:async url=>url.includes('api.stackexchange.com') ?
    Response.json({backoff:120,items:[q(10)],has_more:false}) : new Response(feed)});
  assert.equal(scan.sources.pets.status,'backoff');
  assert.equal(scan.requests,6);
  assert.equal(scan.resume,now+120000);
  assert.equal(scan.sources.trends.count,1);
  assert.throws(()=>rssItems('<!DOCTYPE rss>'+feed,'trends',now));
  assert.equal(rssItems(feed.replace('$8.50','$8.50 off'),'offers',now)[0].cents,undefined);
});

test('a second build is free, a missed day is recovered and outages preserve history',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'onelab-daily-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'history.json');
  await build(dir,{now,sleep,get:sample});
  const before=readFileSync(file,'utf8');
  assert.equal((await build(dir,{now,sleep,get:()=>assert.fail()})).requests,0);
  assert.equal(before,readFileSync(file,'utf8'));
  const later=now+2*86400000;
  const calls=[];
  await build(dir,{now:later,sleep,get:async url=>{
    if (url.includes('api.stackexchange.com')) {
      calls.push(new URL(url));
      return response();
    }
    return new Response(feed);
  }});
  assert.equal(Number(calls[0].searchParams.get('fromdate'))*1000,Date.parse('2026-12-19T17:00:00Z'));
  const hist=JSON.parse(readFileSync(file,'utf8'));
  assert.equal(Object.keys(hist.days.crafts).length,180);
  assert.equal(hist.stats.length,2);
  const err=console.error;
  try {
    console.error=()=>{};
    await assert.rejects(build(dir,{now:later+86400000,sleep,get:async()=>{throw Error('down');}}),/no_discussion/);
  } finally { console.error=err; }
  assert.deepEqual(JSON.parse(readFileSync(file,'utf8')),hist);
});

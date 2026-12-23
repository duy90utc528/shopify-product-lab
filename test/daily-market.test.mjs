import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dailyDiscovery, queryPlan, rss, trendingNow } from '../scripts/daily-market.mjs';
import { collectOnce, nextCheck } from '../scripts/collect-market.mjs';
import { localD1 } from '../scripts/local-d1.mjs';
import { createAutopilot } from '../scripts/autopilot.mjs';

const day = '2026-12-22';
const now = Date.parse(day + 'T02:00:00Z');
const tomorrow = now + 86400000;
const topic = 'crafting in rental apartments';
const rows = [
  { url: 'https://www.reddit.com/r/home/comments/abc/title?utm_source=feed', title: 'Any tips for small spaces?', text: 'I hate clamps because they scratch the walls.', date: day, usVerified: true },
  { url: 'https://reddit.com/comments/def', text: 'We refuse clamps. Anyone have a better idea?', date: day, usVerified: true }
];
const base = () => ({ day, topics: [{ topic, sources: { reddit: { rows: structuredClone(rows) } } }] });
const options = { now, today: day, sleep: async () => {} };
const xml = (date = now) => '<rss version="2.0"><channel><item><title>Clamps rental</title><pubDate>' +
 new Date(date).toUTCString() + '</pubDate></item></channel></rss>';
function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'market-daily-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('starts without a SKU, derives the next search and checks every diagram source only after a repeated problem', async () => {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    assert.equal(opts.redirect, 'error');
    if (url === rss) { assert.equal(opts.headers, undefined); return new Response(xml()); }
    assert.equal(url.origin, 'https://api.search.brave.com');
    assert.equal(opts.headers['X-Subscription-Token'], 'test-key');
    const q = url.searchParams.get('q');
    calls.push(q);
    if (q.startsWith('site:reddit.com')) assert.equal(url.searchParams.get('freshness'), 'pm');
    const results = q.startsWith('site:reddit.com') ? rows.map(r => ({ ...r, description: r.text })) : [];
    return Response.json({web: {results}});
  };
  const result = await dailyDiscovery({ ...options, topics: [topic], token: 'test-key', fetchImpl });
  const { study, daily } = result.reports[0];
  assert.equal(result.requests, 11);
  assert.ok(calls.slice(0,3).every(q => !q.includes('clamps')));
  assert.match(calls[3], /reddit.com.*clamps/);
  assert.ok(calls.slice(4).every(q => q.includes('clamps')));
  assert.deepEqual(calls.slice(4).map(q => q.split(' ')[0]), ['site:kickstarter.com','site:1688.com','site:taobao.com',
    'site:amazon.com','site:walmart.com','site:temu.com','site:shop.tiktok.com']);
  assert.equal(daily.alternative.avoid, 'clamps');
  assert.equal(daily.dated, 0);
  assert.deepEqual(daily.trend.matched, ['clamps rental']);
  assert.equal(study.trends.length, 0);
  assert.equal(study.problems[0].recentVerified, 0);
  assert.ok(!JSON.stringify(result).includes('test-key'));
});

test('three activities share a 26-query cap and payment or quota errors stop the whole batch', async () => {
  let n = 0;
  const run = code => dailyDiscovery({ ...options, token: 'test-key', fetchImpl: async url => {
    if (url === rss) return new Response('', {status:503});
    n++;
    if (code && n === 2) return new Response('', {status:code});
    return Response.json({web:{results:rows.map(r => ({ ...r, description:r.text }))}});
  } });
  const r = await run();
  assert.equal(n, 26);
  assert.equal(r.reports.filter(x => x.daily.marketDue).length, 2);
  assert.equal(r.reports[0].daily.trend.status, 'http_503');
  for (const code of [401,402,403,429]) {
    n = 0;
    const stopped = await run(code);
    assert.equal(n, 2);
    assert.equal(stopped.reports[2].daily.sources.tiktok.status, 'skipped');
  }
});

test('foreign hosts, old posts, copies, login walls and a positive statement cannot inflate an unmet need', async () => {
  const feed = base();
  const { sources } = feed.topics[0];
  const a = { ...rows[0], title: 'Same long question reposted to a second community' };
  sources.reddit.rows = [a, {...a,url:'https://reddit.com/comments/copy', text:'Slightly changed'},
    { ...rows[1], url: 'https://otherdomain.com/comments/def' },
    { ...rows[1], url:'https://reddit.com/comments/expired',date:'2026-09-23' },
    { ...rows[1], url:'https://reddit.com/comments/future', date:'2026-12-25' },
    { ...rows[1], url:'https://reddit.com/comments/new', text: 'Clamps are great.' },
    { ...rows[1], url:'https://reddit.com/comments/privacy',text:'Contact buyer@example.com' }];
  sources.facebook = { rows:[{url:'https://facebook.com/business/help',title:'I hate clamps'}] };
  sources.tiktok = { status:'restricted', rows:[] };
  sources.kickstarter = { rows: [{url:'https://kickstarter.com/projects/abc/product/faqs', title:'Clamps',date:day,usVerified:true}] };
  const { reports: [{daily,study}] } = await dailyDiscovery({...options,feed});
  assert.equal(daily.discussions,2);
  assert.equal(study.duplicates,1);
  assert.equal(study.discarded,5);
  assert.equal(daily.focus,null);
  assert.equal(daily.alternative,null);
  assert.equal(daily.sources.tiktok.status,'restricted');
  assert.equal(study.unmatched.find(r => r.source==='kickstarter').url,'https://kickstarter.com/projects/abc/product');
  assert.ok(study.unmatched.every(x => !x.usVerified));
  assert.ok(!JSON.stringify(study).includes('buyer@'));
});

test('same day rerun is free, next day history deduplicates, prior index cannot auto-promote a product', async t => {
  const directory=temp(t), feed=base();
  const first=await collectOnce({directory,now,feed});
  assert.equal(first.reports[0].newDiscussions,2);
  const again=await collectOnce({directory,now,token:'nothing',fetchImpl:()=>assert.fail('network repeat')});
  assert.equal(again.cached,true);
  assert.equal(again.requests,0);
  assert.deepEqual(again.reports,first.reports);
  feed.day='2026-12-23';
  feed.topics[0].sources.reddit.rows.push({url:'https://reddit.com/comments/daytwo',text:'How to avoid clamps when the landlord objects?'});
  const second=await collectOnce({directory,now:tomorrow,feed});
  assert.equal(second.reports[0].newDiscussions,1);
  assert.equal(second.reports[0].discussions,3);
  const db=localD1(join(directory,'workspace.sqlite'));
  t.after(()=>db.close());
  const ap=createAutopilot({db,worker:{},env:{},now:()=>tomorrow});
  const latest=ap.getLatest();
  assert.equal(latest.run.trigger,'daily');
  assert.equal(latest.run.sources.dailyIndex,undefined);
  assert.equal(latest.run.sources.discovery.daily.alternative.avoid,'clamps');
  assert.equal(latest.muse[0].action,'investigate');
  const ref={runId:latest.run.runId,problemId:latest.muse[0].problemId,keyword:'alternative adhesive'};
  const proposal=ap.proposeSolution(ref);
  assert.equal(proposal.candidates[0].marketGap.status,'pending');
  assert.equal(proposal.candidates[0].signals.review.complaints.length,0);
  assert.equal(ap.getLatest().run.sources.discovery.daily.discussions,3);
});

test('invalid feed, missing credentials, invalid activities, stale RSS, and blank results stay explicit', async t => {
  assert.throws(()=>queryPlan([topic,topic]), /invalid_daily/);
  assert.throws(()=>queryPlan(['abc@example.com']), /invalid_daily/);
  await assert.rejects(dailyDiscovery(options), /missing_search_key/);
  await assert.rejects(dailyDiscovery({...options,feed:{...base(),day:'2026-12-01'}}), /invalid_daily_feed/);
  const feed=base();
  feed.topics[0].sources.reddit.rows=[];
  const { reports:[report] }=await dailyDiscovery({...options,feed});
  assert.deepEqual(report.study.problems,[]);
  assert.equal(report.daily.sources.reddit.status,'empty');
  assert.equal(report.daily.sources.facebook.status,'not_scanned');
  const stale=await trendingNow(async()=>new Response(xml(now - 2*86400000)), now);
  assert.equal(stale.status,'stale_or_empty');
  assert.equal((await trendingNow(async()=>new Response('<!DOCTYPE rss>'+xml()),now)).status,'unavailable');
  assert.equal(nextCheck(now),Date.parse('2026-12-23T01:00:00Z'));
  const directory=temp(t);
  await assert.rejects(collectOnce({directory,now,feed:{...feed,day:'2026-12-01'}}), /feed_date_mismatch/);
  const preview=await collectOnce({directory,now,feed,preview:true});
  assert.equal(preview.preview,true);
  assert.equal((await collectOnce({directory,now,feed})).cached,false);
});

test('simultaneous runs cannot spend a second budget and failure does not leave an active lock', async t => {
  const directory=temp(t);
  const a = collectOnce({ ...options, directory, topics:[topic], token:'test', fetchImpl:async url =>
    url===rss ? new Response(xml()) : Response.json({web:{results:[]}}) });
  await assert.rejects(collectOnce({directory,now,feed:base()}), /daily_already_running/);
  assert.equal((await a).requests,3);
  const other=temp(t);
  await assert.rejects(collectOnce({directory:other,now,feed:{...base(),topics:[]}}),/invalid_daily_activities/);
  assert.equal((await collectOnce({directory:other,now,feed:base()})).cached,false);
});

test('search bridge handles public result pages, verified-origin flags, blocked and unparseable sources without inventing evidence', async () => {
  const page = 'Crafts (https://reddit.com/r/crafts/comments/word1/post/)\n【result】 [wordlim: 200] Source query: example; I hate clamps!\n[Monday December 21 2026] [+2 votes]\nLooking for alternatives.';
  const feed = { day, topics: [{topic, sources: {
    reddit: {pages:[page]}, facebook:{pages:['Blocked by robots.txt']}, tiktok:{pages:['unsupported response']},
    taobao:{pages:['Empty search results']},
    kickstarter:{pages:[' (https://www.kickstarter.com/projects/demo/storage-hacks/faqs)\n【other】 Source query: example; New concept']}
  }, followup: {pages:[page.replace('word1','word2').replace('I hate clamps!', 'I also refuse clamps.')]}}]};
  const {reports:[report]}=await dailyDiscovery({...options,feed});
  assert.equal(report.daily.alternative.avoid,'clamps');
  assert.equal(report.daily.dated,2);
  assert.equal(report.daily.sources.tiktok.status,'unavailable');
  assert.equal(report.daily.sources.facebook.status,'restricted');
  assert.equal(report.daily.sources.taobao.status,'empty');
  assert.equal(report.daily.sources.kickstarter.accepted,1);
  assert.ok(report.rows.every(r=>r.indexOnly && !r.usVerified));
});

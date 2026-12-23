import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { runInNewContext } from 'node:vm';
import { dailyDiscovery, rss } from '../scripts/daily-market.mjs';
import { collectOnce } from '../scripts/collect-market.mjs';
import { profile, marketEvidence, snippet } from '../scripts/market-evidence.mjs';
import { monthly, weekly, sampleHistory } from '../scripts/market-history.mjs';
import { connectMarket, trendsCsv, itemSearch } from '../scripts/market-connectors.mjs';
import { publicPages } from '../scripts/market-pages.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url),'utf8');
const feed = JSON.parse(read('examples/market-evidence.json'));
const day = feed.day, now = Date.parse(day);
const { topic, research } = feed.topics[0];
const plan = profile(research.profile), query = plan.query;
const keys = { ONEBOUND_KEY:'local-test-client', ONEBOUND_SECRET:'local-test-secret', SERPAPI_KEY:'local-test-trends' };
const analyze = (input, p=plan) => marketEvidence({ day, topic, leads:[], history:[], input, plan:p });
const on = delta => new Date(now - delta*86400000).toISOString().slice(0,10);
const trends = () => ({
  search_parameters: {geo:'US', data_type:'TIMESERIES', q:query},
  interest_over_time:{timeline_data:Array.from({length:13}, (_,i) => ({
    timestamp:String(now/1000 - (12-i)*604800),
    values:[{query, value:String([15,18,30,90][Math.floor(i/4)])}]
  }))}
});
const catalog = (cn = false) => ({items:{item:[{
  title:'狗狗手动洗脚杯', price:'12.50', promotion_price:'11.80',
  num_iid:cn ? '123456789' : 'opaque', item_id:cn ? undefined : 987654321,
  detail_url:cn ? 'https://detail.1688.com/offer/123456789.html' : 'https://item.taobao.com/item.htm?id=987654321&spm=mobile'
}]}});

test('public replay reads both series without mixing time, unit or channel', async () => {
  const result = await collectOnce({preview:true, feed, now, fetchImpl:() => assert.fail('offline')});
  const e = result.reports[0].evidence;
  assert.equal(e.requests,0);
  const [search, amazon] = e.series;
  assert.deepEqual([search.end,search.changePct,search.peakGapPct,search.ageDays],['2026-10',21.95,-54.55,51]);
  assert.deepEqual(search.threeMonths,{totals:[26200,11000,12400],changePct:12.73,accelerationPp:70.74});
  assert.deepEqual([amazon.end,amazon.changePct,amazon.threeMonths.changePct],['2026-07',-3.47,-6.82]);
  assert.equal(search.yoyPct,null);
  assert.equal(e.weekly,null);
  assert.deepEqual(e.suppliers.map(r=>r.onePcDomesticFen),[1050,1250,null]);
  assert.equal(e.suppliers[0].url,'https://detail.1688.com/offer/1048466218870.html');
  assert.equal(e.suppliers[2].url,null);
  assert.equal(e.suppliers[2].priceFen,1980);
  assert.equal(e.suppliers[2].promoFen,1780);
  assert.ok(e.suppliers.every(x=>x.landedUsCents===null));
  const c=e.competition;
  assert.equal(c.offers.length,5);
  assert.deepEqual(c.offers.map(r=>r.totalCents),[null,null,null,2452,1243]);
  assert.equal(c.offers[2].match,'other');
  assert.equal(c.offers[1].origin,'reported');
  assert.equal(c.coverage.tiktokShop.benchmarks,2);
  assert.deepEqual([c.lowestCents,c.landedLimitCents,c.decision],[1243,435,'unconfirmed']);
  assert.equal(e.skippedPages,0);
});

test('monthly arithmetic requires a completed, consecutive US series and a nonzero base', () => {
  const one = research.series[0];
  for (const changes of [{query:'wrong'}, {geo:'CA'}, {start:'2026-01'}, {values:[5,null]}, {values:[-2,10]}, {url:'javascript:alert(1)'}]) {
    assert.throws(()=>monthly({...one,...changes},query,day));
  }
  const values = [100,...Array(11).fill(0),120];
  const s = monthly({...one,values},query,day);
  assert.equal(s.yoyPct,20);
  assert.equal(s.changePct,null);
  assert.equal(s.threeMonths.accelerationPp,null);
  const text = 'Aug 2026 · 200 estimated searches Sep 2026 · 1,200 estimated searches';
  const pages = [text, text.replace('Sep','Oct')].map(text=>({url:one.url,text}));
  assert.deepEqual(publicPages(pages,query).series[0].values,[200,1200]);
  assert.equal(publicPages(pages,query).skipped,1);
  assert.equal(publicPages(pages,'another term').skipped,2);
});

test('weekly Trends ignores partial weeks and rejects wrong term, gaps or wrong market', () => {
  const csv = trendsCsv(trends(),query);
  const w = weekly(csv,query,day);
  assert.deepEqual([w.ignored,w.values.length,w.percent,w.accelerating],[1,12,67,true]);
  assert.throws(()=>weekly(csv,'other',day));
  assert.throws(()=>weekly(csv.replace('(US)','(UK)'),query,day));
  assert.throws(()=>weekly(csv.replace('2026-10-06','2026-10-07'),query,day));
  assert.throws(()=>trendsCsv({...trends(),search_parameters:{geo:'CA', q:query, data_type:'TIMESERIES'}},query));
  assert.equal(weekly(csv,query,'2027-05-04').accelerating,null);
});

test('a daily sample requires complete coverage and counts first sightings once per channel', () => {
  const rows = Array.from({length:84}, (_,i)=>({topic,day:on(i+1),sources:{reddit:{status:'ok'}},
    rows:[i,'same'].map(url=>({url:String(url),source:'reddit',kind:'discussion'}))}));
  const sample = sampleHistory(rows,topic,day);
  assert.deepEqual(sample.reddit.periods.totals,[29,28,28]);
  assert.equal(sample.facebook.periods,null);
  rows[83].sources.reddit.status='restricted';
  assert.deepEqual(sampleHistory(rows,topic,day).reddit.periods.totals,[null,28,28]);
  rows[1].sources.reddit.followup='unavailable';
  assert.equal(sampleHistory(rows,topic,day).reddit.periods,null);
});

test('automated screening only rejects an equivalent verified single unit with matching delivery evidence',async () => {
  const p = profile({...plan,sku:'A-Blue-M',destinations:[{zip:'10001',days:6,priceUsd:12.43}]});
  const offer = {...research.offers[0],zip:'10001',days:6,sku:p.sku,priceUsd:10,shippingUsd:2.43,inStock:true,verified:true};
  const judge = async overrides => (await analyze({offers:[{...offer,...overrides}]},p)).competition.decision;
  assert.equal(await judge({}),'undercut');
  assert.equal(await judge({days:7}),'review');
  assert.equal(await judge({shippingUsd:2.44}),'review');
  for (const v of [{days:0},{sku:'other'},{zip:'10002'},{units:2},{day:on(31)},{day:on(-1)},
      {inStock:false},{shippingUsd:undefined},{verified:false},{title:'dog paw cup bundle'},
      {currency:'CAD'},{geo:'AU'},{sourceUrl:'https://example.com/listing'},{sourceUrl:'not-a-source'}]) {
    assert.equal(await judge(v),'unconfirmed',JSON.stringify(v));
  }
  const offer2 = {...offer,units:2,shippingUsd:0};
  const c = (await analyze({offers:[offer2,offer2]},p)).competition;
  assert.equal(c.offers.length,1);
  assert.equal(c.offers[0].unitCents,500);
  assert.equal(c.lowestCents,null);
});

test('price hints do not become confirmations and unknown shipping never becomes free',async () => {
  const row = {kind:'competitor',title:'Pet paw cup',url:research.offers[0].url,text:'$3.50 $8.99 shipping'};
  const e = await marketEvidence({topic,day,history:[],leads:[row],plan});
  assert.equal(e.competition.offers[0].totalCents,1249);
  assert.equal(e.competition.offers[0].benchmark,false);
  assert.equal(snippet({...row,text:'From $8.00 with coupon'},day).priceUsd,null);
  assert.equal(snippet({...row,text:'$4.25'},day).shippingUsd,null);
  const bad = {...research.pages[2],text:'$1 with coupon'};
  assert.equal(publicPages([bad],query).skipped,1);
  assert.throws(()=>profile({query:'https://example.com'}));
  assert.throws(()=>profile({query, destinations:[{zip:'abc',priceUsd:9.99,days:3}]}));
});

test('both intermediary search APIs and Trends run only on opt-in after problem discovery', async () => {
  const calls = [];
  const fetchImpl = async (url,options) => {
    calls.push([url,options]);
    if (url === rss) return new Response('<rss><channel></channel></rss>');
    if (url.hostname === 'api.search.brave.com') return Response.json({web:{results:[1,2].map(i=>({
      title:'Do you have advice ' + i,url:'https://reddit.com/comments/test' + i,description:'I hate boots ' + i
    }))}});
    if (url.hostname === 'serpapi.com') return Response.json(trends());
    return Response.json(catalog(url.pathname.startsWith('/1688/')));
  };
  const options = {today:day,topics:[topic],token:'test',fetchImpl,sleep:async()=>{},profiles:{[topic]:plan}};
  const first = await dailyDiscovery(options);
  assert.equal(first.requests,11);
  assert.equal(first.reports[0].daily.evidence.suppliers.length,0);
  calls.length=0;
  const result = await dailyDiscovery({...options,keys});
  const {daily,study} = result.reports[0];
  assert.equal(result.requests,14);
  assert.ok(calls.slice(1,4).every(([u])=>!u.searchParams.get('q').includes(query)));
  const last = calls.slice(-3);
  assert.deepEqual(last.map(([u])=>u.origin+u.pathname),['https://serpapi.com/search.json',
    'https://api-gw.onebound.cn/1688/item_search/','https://api-gw.onebound.cn/tglobal/item_search/']);
  assert.ok(last.every(([,o])=>o.redirect==='error' && o.signal));
  assert.equal(last[1][0].searchParams.get('q'),plan.chinaQuery);
  assert.equal(last[0][0].searchParams.get('geo'),'US');
  assert.equal(daily.evidence.suppliers.length,2);
  assert.equal(daily.evidence.suppliers[1].url,'https://item.taobao.com/item.htm?id=987654321');
  assert.ok(daily.evidence.suppliers.every(r => r.priceFen===1250 && r.promoFen===1180 && r.moq===null));
  assert.equal(study.trends[0].accelerating,true);
  assert.doesNotMatch(JSON.stringify(result),/local-test-|spm=|opaque/);
});

test('missing keys, redaction, malicious links and one broken provider fail closed independently', async () => {
  assert.equal((await connectMarket(plan,day,{},()=>assert.fail())).requests,0);
  const data = catalog();
  data.items.item[0].detail_url = 'https://item.taobao.com.evil.example/item.htm?id=111111';
  assert.deepEqual(itemSearch(data,'taobao',day),[]);
  const r = await connectMarket(plan,day,keys,async url=>{
    if (url.hostname === 'serpapi.com') throw Error(url.href);
    if (url.pathname.startsWith('/1688/')) {
      const leaked = catalog(true);
      leaked.items.item[0].title=keys.ONEBOUND_SECRET;
      return Response.json(leaked);
    }
    return Response.json(catalog());
  });
  assert.deepEqual(r.status,{trends:'unavailable',ali1688:'unavailable',taobao:'ok'});
  assert.doesNotMatch(JSON.stringify(r),/local-test-/);
  await assert.rejects(collectOnce({feed,now,keys,preview:true}),/offline_only/);
});

test('SQLite cache retains evidence and omits untrusted page bodies', async t => {
  const directory=mkdtempSync(join(tmpdir(),'market-evidence-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const input=structuredClone(feed);
  input.topics[0].research.pages[0].text+=' stray body marker';
  const a=await collectOnce({feed:input,now,directory});
  const b=await collectOnce({feed:input,now,directory});
  assert.equal(b.cached,true);
  assert.deepEqual(b.reports[0].evidence,a.reports[0].evidence);
  assert.doesNotMatch(JSON.stringify(b),/stray body marker/);
});

test('Discovery renders the public sample and separate competition status via text nodes',async () => {
  const js=read('autopilot-ui.js');
  const node=(tag, text='')=>({tag,text,children:[],append(...items){this.children.push(...items);}});
  const view=runInNewContext(js.slice(js.indexOf('function dailyEvidencePanel('),js.indexOf('function displayStudy(')) +
    '\ndailyEvidencePanel(data)', {node, linkNode:(url,text)=>({url,text}),document:{createTextNode:t=>t},data:await analyze(research)});
  const rendered = JSON.stringify(view);
  assert.match(rendered,/12\.43/);
  assert.match(rendered,/10\.50/);
  assert.match(rendered,/Chưa đủ bằng chứng/);
  assert.equal(js.match(/function marketPanel\(/g).length,1);
});

'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Brief=require('../organic-brief.js');
const {analyze,momentum,relatedQueries}=require('../research-trends.js');

const base={
 product:'Reusable pet hair roller',
 primaryKeyword:'pet hair remover for couch',
 keywords:[
  {keyword:'pet hair remover for couch',volume:880,source:'google_planner_web'},
  {keyword:'how to remove dog hair from couch',volume:1300},
  {keyword:'best pet hair remover',volume:9900},
  {keyword:'does a lint roller work on dog hair',volume:90},
  {keyword:'reusable lint roller',volume:2400},
  {keyword:'pet hair remover roller',volume:null},
  {keyword:'buyer@example.com',volume:5}
 ],
 pains:['Dog hair sticks to my velvet couch and tape rollers run out in a day'],
 demo:'Roll 3 strokes on a velvet couch and open the chamber full of hair',
 oldWay:'sticky tape rollers',
 price:'29.95',
 storeUrl:'https://my-store.example.com/anything?x=1'
};

test('SEO fields respect Shopify limits, use the primary keyword and never echo personal data',()=>{
 const b=Brief.build(base,{now:new Date('2026-12-17T09:00:00Z')});
 assert.equal(b.shopify.handle,'pet-hair-remover-for-couch');
 assert.ok(b.shopify.seoTitle.length<=60);
 assert.match(b.shopify.seoTitle.toLowerCase(),/pet hair remover for couch/);
 assert.ok(b.shopify.metaDescription.length<=155);
 assert.equal(b.shopify.url,'https://my-store.example.com/products/pet-hair-remover-for-couch');
 assert.doesNotMatch(JSON.stringify(b),/buyer@example\.com/);
 assert.equal(b.keywordMap[0].keyword,'pet hair remover for couch');
 const byKw=Object.fromEntries(b.keywordMap.map(r=>[r.keyword,r]));
 assert.equal(byKw['how to remove dog hair from couch'].intent,'howto');
 assert.equal(byKw['best pet hair remover'].intent,'comparison');
 assert.equal(byKw['best pet hair remover'].tier,'broad');
 assert.equal(byKw['does a lint roller work on dog hair'].intent,'question');
 assert.equal(byKw['pet hair remover roller'].tier,'unknown');
 assert.match(b.shopify.faq[0].q,/^Does a lint roller work on dog hair\?$/);
 assert.match(b.shopify.faq[0].a,/^\[Điền:/);
});

test('blog targets the strongest how-to cluster and links back to the product page',()=>{
 const b=Brief.build(base);
 assert.equal(b.blog.keyword,'how to remove dog hair from couch');
 assert.equal(b.blog.slug,'how-to-remove-dog-hair-from-couch');
 assert.equal(b.blog.internalLink.href,'/products/pet-hair-remover-for-couch');
 assert.ok(b.blog.title.length<=65);
 assert.ok(b.blog.secondary.includes('does a lint roller work on dog hair'));
});

test('one video per hook, reposted on three channels with separate UTM sources and the same campaign',()=>{
 const b=Brief.build({...base,rising:[{query:'dog hair remover for car',breakout:true}]});
 assert.deepEqual(b.clips.map(c=>c.code),['a1h1v1','a1h2v1','a2h1v1','a2h2v1']);
 assert.match(b.clips[1].hook,/dog hair remover for car/);
 const links=b.clips[0].channels.map(c=>new URL(c.link));
 assert.deepEqual(links.map(u=>u.searchParams.get('utm_source')),['facebook','tiktok','youtube']);
 assert.ok(links.every(u=>u.searchParams.get('utm_medium')==='organic_social'&&u.searchParams.get('utm_campaign')==='pet-hair-remover-for-couch'&&u.searchParams.get('utm_content')==='a1h1v1'));
 assert.match(b.clips[0].channels[2].caption,/#shorts$/);
 const utm=Brief.utmCsv(b).trim().split('\r\n');
 assert.equal(utm.length,1+4*3);
});

test('gates block missing pain/demo and flag cooling trends, broad keywords and thin prices',()=>{
 const b=Brief.build({product:'Desk cable tray',primaryKeyword:'cable management',keywords:[{keyword:'cable management',volume:60500}],
  price:12,trends:{verdict:'cooling',label:'Đang nguội',term:'cable management',pastPeak:true,us:true,reasons:[]}});
 const codes=b.warnings.map(w=>w.code);
 for(const c of ['no_pain','no_demo','broad_competition','trends_cooling','low_price','no_store_url'])assert.ok(codes.includes(c),c);
 assert.equal(b.readiness,'needs_work');
 assert.ok(b.clips.every(c=>c.channels.every(ch=>ch.link===null)));
 assert.throws(()=>Brief.build({product:'x',primaryKeyword:'password123'}),/tiếng Anh/);
});

test('Shopify CSV is a draft, escapes HTML and guards spreadsheet formulas; JSON round-trips',()=>{
 const b=Brief.build({...base,pains:['=HYPERLINK("x") <script>alert(1)</script> hair everywhere']});
 const csv=Brief.shopifyCsv(b);
 assert.match(csv,/,FALSE,Title,Default Title,29\.95,/);
 assert.match(csv,/,draft\r\n$/);
 assert.doesNotMatch(csv,/<script>/);
 assert.match(csv,/&lt;script&gt;/);
 const again=Brief.importJson(Brief.exportJson(b));
 assert.equal(again.shopify.seoTitle,b.shopify.seoTitle);
 assert.deepEqual(Brief.parseKeywordLines('pet hair remover, 1,300\nlint roller\t880\nbad@x.com 5'),
  [{keyword:'pet hair remover',volume:1300},{keyword:'lint roller',volume:880}]);
});

function weekly(values,end){
 const out=[];let t=Date.parse(end+'T00:00:00Z')-(values.length-1)*7*86400000;
 for(const v of values){out.push(new Date(t).toISOString().slice(0,10)+','+v);t+=7*86400000;}
 return 'Category: Shopping\n\nWeek,pet hair remover: (United States)\n'+out.join('\n');
}
test('Trends momentum separates alive, cooling, spike, low baseline and past-season peaks',()=>{
 const today='2026-12-17',end='2026-12-06';
 const verdict=values=>{const r=analyze(weekly(values,end),today);return momentum(r,r.terms[0]);};
 assert.equal(verdict([...Array(44).fill(40),40,40,40,40,55,60,62,64]).verdict,'alive');
 assert.equal(verdict([...Array(44).fill(50),60,60,60,60,40,38,36,35]).verdict,'cooling');
 assert.equal(verdict([...Array(44).fill(30),30,30,30,30,30,90,30,30]).verdict,'spike');
 assert.equal(verdict([...Array(44).fill(2),2,2,2,2,3,3,3,3]).verdict,'low_baseline');
 const season=verdict([...Array(30).fill(20),90,95,100,98,30,25,...Array(8).fill(20),22,21,22,21,22,21,22,21]);
 assert.equal(season.pastPeak,true);
 assert.equal(season.verdict,'cooling');
});

test('Related queries keep TOP and RISING apart and read Breakout and percentage values',()=>{
 const r=relatedQueries('Category: All categories\n\nTOP\npet hair remover roller,100\nlint roller,34\n\nRISING\ndog hair remover for car,Breakout\nchomchom roller,"+1,250%"\nlint brush,+90%\n');
 assert.deepEqual(r.top.map(x=>x.query),['pet hair remover roller','lint roller']);
 assert.deepEqual(r.rising.map(x=>[x.query,x.breakout,x.pct]),[['dog hair remover for car',true,null],['chomchom roller',false,1250],['lint brush',false,90]]);
 const pasted=relatedQueries('1\tcouch hair remover\t+300%\nvelvet couch hair  Breakout');
 assert.deepEqual(pasted.rising.map(x=>x.query),['velvet couch hair','couch hair remover']);
 assert.throws(()=>relatedQueries('nothing useful here'),/Không đọc được/);
});

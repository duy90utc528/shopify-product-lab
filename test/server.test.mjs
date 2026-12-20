import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import Lab from '../core.js';
import DiscoveryEngine from '../discovery-engine.js';
import DiscoverySession from '../discovery-session.js';
import Opportunity from '../opportunity-core.js';
import { compileWorker } from '../scripts/build-worker.mjs';
import { localD1 } from '../scripts/local-d1.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'https://private.example';
const compiled = compileWorker();
const worker = (await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'))).default;
const files = ['index.html', 'app.js', 'styles.css', 'core.js', 'workspace-instance.js', 'pilot-us-2026-12.json',
  'app-feedback.js','app-feedback-pilot.js','app-spec.js',
  'app-studio.html','app-studio.css','app-studio.js','app-studio-zip.js','app-studio-page.js','app-studio-sources.js',
  'app-intelligence.html','app-intelligence.css','app-intelligence.js','app-survey.js','app-intelligence-page.js','app-pilot.js',
  'kindle.html', 'kindle.css', 'kindle-core.js', 'kindle-pilot.js', 'kindle-page.js',
  'kindle-market.html', 'kindle-market.css', 'kindle-market.js', 'kindle-market-sample.js', 'kindle-market-page.js',
  'kindle-paths.js','kindle-sop.html','kindle-sop-page.js',
  'research-trends.html', 'research-trends.js', 'keyword-lab.html', 'keyword-lab.js', 'planner-response.js',
  'keyword-lab.css', 'marketing-lab.html', 'marketing-lab.js', 'marketing-lab.css', 'discovery.html', 'discovery.js', 'discovery.css', 'discovery-pilot.js',
  'discovery-engine.js', 'discovery-session.js', 'discovery-sample.json', 'radar.js', 'catalog-radar.js', 'community-radar.js', 'tiktok-shop-watch.js', 'product-radar.js', 'demand-crosscheck.js', 'planner-inbox.js','opportunity.html','opportunity.css','opportunity-core.js','opportunity.js','supplier-request.js','organic-brief.html','organic-brief.css','organic-brief.js','organic-brief-page.js','autopilot-core.js','autopilot-ui.js'];
const pilot = () => JSON.parse(readFileSync(join(root, 'pilot-us-2026-12.json'), 'utf8'));
function legacy() {
  const p = Lab.draftProduct('Giá đỡ', 'STAND-001');
  const state = { schema: 'onelab/v1', demo: false, active: p.id, products: [p] };
  p.orders = [{ ref: 'S-0000111122223333', date: '2025-03-02', due: '', qty: 1, paid: 12,
    refunded: 0, note: 'Gửi lại', status: 'Đang giao', sync: 'PAID · FULFILLED · NO_RETURN' }];
  p.metrics = [{ date: '2025-03-02', channel: 'reels', medium: 'organic', creative: 'unknown',
    sessions: 12, cart: 4, checkout: 3, orders: 1, customers: 1, refundOrders: 0,
    revenue: 12, refunds: 0, cost: 8, content: 1, spend: 0 }];
  return state;
}
function dbFor(t) {
  const db = localD1();
  t.after(() => db.close());
  return db;
}
function call(DB, { path = '/api/workspace', method = 'GET', user = 'alice', headers = {}, body } = {}) {
  const h = new Headers();
  if (user) h.set('oai-authenticated-user-id', user);
  if (method === 'PUT') {
    h.set('origin', origin);
    h.set('content-type', 'application/json; charset=utf-8');
  }
  for (const [k, v] of Object.entries(headers)) if (v === null) h.delete(k); else h.set(k, v);
  const request = new Request(origin + path, { method, headers: h, body });
  return worker.fetch(request, { DB });
}
const put = (db, revision, state, user = 'alice') =>
  call(db, { method: 'PUT', body: JSON.stringify({ revision, state }), user });
const history = async (db, user = 'alice') => (await (await call(db, { path: '/api/history', user })).json()).events;
const read = async (db, user = 'alice') => (await call(db, { user })).json();

test('CLI produces the same ESM worker, manifest and migration, never local code or stale output', t => {
  const stage = mkdtempSync(join(tmpdir(), 'onelab-bundle-'));
  t.after(() => rmSync(stage, { recursive: true, force: true }));
  for (const f of [...files, 'server', 'drizzle', 'scripts/build-worker.mjs']) {
    cpSync(join(root, f), join(stage, f), { recursive: true });
  }
  mkdirSync(join(stage, '.openai'));
  const manifest = join(stage, '.openai/hosting.json');
  const config = { project_id: 'fixture-private-id', d1: 'DB' };
  const run = () => execFileSync(process.execPath, ['scripts/build-worker.mjs'], { cwd: stage, stdio: 'pipe' });
  writeFileSync(manifest, JSON.stringify({ ...config, static: {} }));
  assert.throws(run, /no static setting/);
  writeFileSync(manifest, JSON.stringify(config));
  run();
  const built = file => readFileSync(join(stage, 'dist', file), 'utf8');
  assert.equal(built('server/index.js'), compiled);
  assert.doesNotMatch(compiled, /synthetic-local-preview|fixture-private-id|node:sqlite|localD1/);
  assert.deepEqual(JSON.parse(built('.openai/hosting.json')), config);
  assert.equal(built('.openai/drizzle/0000_workspace.sql'), readFileSync(join(root, 'drizzle/0000_workspace.sql'), 'utf8'));
  writeFileSync(join(stage, 'dist/.env'), 'dummy-file');
  assert.throws(run, /clean dist/);
});

test('only intended assets are served, without inline scripts, public caches or CORS', async () => {
  for (const file of files) {
    const r = await call(null, { path: '/' + file, user: null });
    assert.equal(r.status, 200);
    assert.equal(await r.text(), readFileSync(join(root, file), 'utf8'));
    assert.match(r.headers.get('cache-control'), /no-store/);
    const policy=r.headers.get('content-security-policy');
    assert.match(policy, /script-src 'self';/);
    assert.equal(policy.split('; ').find(directive=>directive.startsWith('frame-src ')),
      file==='discovery.html'?'frame-src https://www.tiktok.com/player/v1/':undefined);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.has('access-control-allow-origin'), false);
  }
  assert.equal((await call(null, { path: '/' })).status, 200);
  assert.equal(await (await call(null, { path: '/app.js', method: 'HEAD' })).text(), '');
  assert.equal((await call(null, { path: '/index.html', method: 'POST' })).status, 405);
  for (const path of ['/.openai/hosting.json', '/scripts/local-d1.mjs', '/drizzle/0000_workspace.sql', '/constructor', '/server/index.js', '/api/extra']) {
    assert.equal((await call(null, { path })).status, 404, path);
  }
});

test('workspace and history reject anonymous, mixed-origin and unintended methods before accessing D1', async () => {
  for (const path of ['/api/workspace', '/api/history']) {
    for (const user of [null, 'alice, bob', 'alice bob']) {
      const r = await call(null, { path, user, headers: { 'oai-authenticated-user-email': 'test@example.invalid' } });
      assert.equal(r.status, 401);
      assert.equal(r.headers.has('access-control-allow-origin'), false);
    }
    for (const method of ['POST', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']) {
      assert.equal((await call(null, { path, method })).status, 405);
    }
    assert.equal((await call(null, { path, headers: { 'sec-fetch-site': 'same-site' } })).status, 403);
    assert.equal((await call(null, { path, headers: { origin: 'https://other.example' } })).status, 403);
    assert.equal((await call(null, { path })).status, 503);
  }
  assert.equal((await call(null, { path: '/api/history', method: 'PUT' })).status, 405);
  for (const headers of [{ origin: null }, { origin: 'null' }, { origin: 'http://private.example' }, { 'sec-fetch-site': 'cross-site' }]) {
    assert.equal((await call(null, { method: 'PUT', headers })).status, 403);
  }
});

test('Planner reports are owner-only, survive another read, and deduplicate retries without keeping raw report fields', async t => {
  const db=dbFor(t),path='/api/planner-reports',keyword='small door towel rack',readOn='2026-11-13';
  const reading={capture:{readOn,report:{kind:'google_ads_web_ideas',market:'US',language:'en',network:'GOOGLE_SEARCH',keyword,
    captureOrigin:'batch_response',period:['2026-10','2026-10'],rows:[{keyword,monthlyVolume:0,competitionCode:null,
      monthly:[{month:'2026-10',volume:0}]},{keyword:'bathroom towel bar',monthlyVolume:8,competitionCode:null}]}},receivedAt:'2026-11-14T09:00:00.000Z'};
  const mutate=(target,method,body,user='alice',requestOrigin=origin)=>call(db,{path:target,method,user,
    headers:{origin:requestOrigin,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
  const list=async user=>(await (await call(db,{path,user})).json()).reports;
  assert.equal((await call(db,{path,user:null})).status,401);
  assert.equal((await mutate(path,'POST',reading,'alice',null)).status,403);
  assert.equal((await mutate(path,'POST',reading,'alice','https://other.example')).status,403);
  const [one,two]=await Promise.all([mutate(path,'POST',reading),mutate(path,'POST',reading)]);
  assert.deepEqual([one.status,two.status].sort(),[200,201]);
  const first=await one.json(),second=await two.json();
  assert.deepEqual(first,second);
  const entry=path+'/'+first.id;
  assert.deepEqual(await list('alice'),[{id:first.id,savedAt:first.savedAt,keyword,captureOrigin:'batch_response',readOn,
    receivedAt:reading.receivedAt,periodStart:'2026-10',periodEnd:'2026-10',keywords:[keyword,'bathroom towel bar']}]);
  assert.deepEqual(await list('bob'),[]);
  assert.equal((await call(db,{path:entry,user:'bob'})).status,404);
  assert.equal((await mutate(entry,'DELETE',null,'bob')).status,404);
  const retry=await mutate(path,'POST',{...reading,receivedAt:'2026-11-15T09:00:00.000Z',
    capture:{...reading.capture,report:{...reading.capture.report,unexpected:'discard this field'}}});
  assert.equal(retry.status,200);
  assert.deepEqual(await retry.json(),first);
  assert.deepEqual(await (await call(db,{path:entry})).json(),reading);
  assert.equal((await mutate(path,'POST',{...reading,unexpected:true})).status,422);
  assert.equal((await mutate(entry,'DELETE',null,'alice',null)).status,403);
  for(let n=0;n<39;n++){
    const report={...reading.capture.report,rows:[{...reading.capture.report.rows[0],monthlyVolume:n+1}]};
    assert.equal((await mutate(path,'POST',{...reading,capture:{readOn,report}})).status,201);
  }
  assert.equal((await list('alice')).length,40);
  assert.equal((await mutate(path,'POST',reading)).status,200);
  const extra={...reading,capture:{readOn,report:{...reading.capture.report,keyword:'new shelf'}}};
  assert.equal((await mutate(path,'POST',extra)).status,409);
  assert.equal((await mutate(entry,'DELETE')).status,200);
  assert.equal((await call(db,{path:entry})).status,404);
  assert.equal((await mutate(path,'POST',extra)).status,201);
});

test('Planner library JSON moves readings between owners and imports new rows atomically within the cap',async t=>{
  const db=dbFor(t),path='/api/planner-reports/transfer',readOn='2026-11-13';
  const reading=(n,captureOrigin)=>{
    const keyword='Towel rack '+n;
    return {capture:{readOn,report:{kind:'google_ads_web_ideas',market:'US',language:'en',network:'GOOGLE_SEARCH',
      keyword,period:['2026-10','2026-10'],rows:[{keyword,monthlyVolume:n,competitionCode:null,monthly:[{month:'2026-10',volume:n}]}],
      ...(captureOrigin?{captureOrigin}:{})}},receivedAt:(captureOrigin?'2026-11-14':readOn)+'T10:30:00.000Z'};
  };
  const bundle=reports=>({schema:'onelab-planner-library/v1',reports});
  const archive=async user=>(await (await call(db,{path,user})).json()).reports;
  const send=async (reports,user='alice',requestOrigin=origin)=>{
    const response=await call(db,{path,user,method:'POST',headers:{origin:requestOrigin,'content-type':'application/json'},
      body:JSON.stringify(bundle(reports))});
    return {status:response.status,body:await response.json()};
  };
  const first=[reading(0,'batch_response'),reading(1)];
  assert.equal((await call(db,{path,user:null})).status,401);
  assert.equal((await send(first,'alice',null)).status,403);
  assert.deepEqual(await send(first),{status:200,body:{added:2,duplicates:0}});
  const exported=await (await call(db,{path})).json();
  assert.equal(exported.schema,'onelab-planner-library/v1');
  assert.deepEqual(exported.reports.sort((a,b)=>a.receivedAt.localeCompare(b.receivedAt)),[...first].reverse());
  assert.deepEqual(await archive('bob'),[]);
  const repeated={...first[0],receivedAt:'2026-11-15T12:00:00.000Z'};
  assert.deepEqual(await send([...exported.reports,repeated],'bob'),{status:200,body:{added:2,duplicates:1}});
  const withInvalid=[reading(2),{...reading(3),receivedAt:'9999-12-31T10:00:00.000Z'}];
  assert.equal((await send(withInvalid,'bob')).status,422);
  assert.equal((await archive('bob')).length,2);
  const fill=Array.from({length:37},(_,index)=>reading(index+2));
  assert.equal((await send(fill,'bob')).body.added,37);
  const overflow=await send([reading(100),reading(101)],'bob');
  assert.deepEqual(overflow,{status:409,body:{error:'planner_library_full'}});
  assert.equal((await archive('bob')).length,39);
  const competitors=await Promise.all([send([reading(100)],'bob'),send([reading(101)],'bob')]);
  assert.deepEqual(competitors.map(response=>response.status).sort(),[200,409]);
  const kept=await archive('bob');
  assert.equal(kept.length,40);
  assert.equal(kept.filter(reading=>reading.capture.report.keyword==='Towel rack 100'||reading.capture.report.keyword==='Towel rack 101').length,1);
  assert.deepEqual(await send(first,'bob'),{status:200,body:{added:0,duplicates:2}});
  assert.equal((await archive('alice')).length,2);
});

test('Discovery sessions are private normalized snapshots, deduplicate saves, and honor the library cap', async t => {
  const db=dbFor(t),path='/api/discovery-workspaces',headers={origin,'content-type':'application/json'};
  const topic='kitchen cabinet storage',candidateId='kitchen-cabinet-shelf';
  const workspace={schema:'onelab-discovery/v1',mode:'live',topic,market:'US',selected:candidateId,compared:[candidateId],
    reports:[{provider:'dataforseo_ideas',platform:'google',market:'US',runAt:'2026-12-14',
      rows:[{keyword:'kitchen cabinet shelf',volume:0,tracking:'omit this field'}]}],
    manual:[{kind:'sold',source:'https://market.example/item/42?tracking=omit',market:'US',date:'2026-12-14',
      startDate:'2026-12-01',units:2,verified:true,candidateId}],
    listings:[{source:'https://www.ebay.com/itm/42'}],result:{score:100}};
  const save=(body,extra={})=>call(db,{path,method:'POST',headers,body:JSON.stringify(body),...extra});
  assert.equal((await call(db,{path,user:null})).status,401);
  assert.equal((await save(workspace,{headers:{...headers,origin:'https://other.example'}})).status,403);
  assert.equal((await save(workspace,{headers:{'content-type':'application/json'}})).status,403);
  assert.equal((await save({...workspace,reports:[{...workspace.reports[0],provider:'ebay_browse'}]})).status,422);
  assert.equal((await save({...workspace,manual:[{...workspace.manual[0],source:'private password=fixture-secret'}]})).status,422);
  const created=await save(workspace);
  assert.equal(created.status,201);
  const entry=await created.json(),itemPath=path+'/'+entry.id;
  const retry=await save(workspace);
  assert.equal(retry.status,200);
  assert.deepEqual(await retry.json(),entry);
  const list=await (await call(db,{path})).json();
  assert.deepEqual(list,{limit:20,workspaces:[{...entry,topic,mode:'live',reports:1,evidence:1,providers:['dataforseo_ideas']}]});
  const opened=await (await call(db,{path:itemPath})).json();
  assert.equal(opened.workspace.reports[0].rows[0].volume,0);
  assert.equal(opened.workspace.manual[0].source,'https://market.example/item/42');
  assert.deepEqual(opened.workspace.compared,[candidateId]);
  assert.doesNotMatch(JSON.stringify(opened),/tracking|ebay|score/);
  assert.equal((await call(db,{path:itemPath,user:'bob'})).status,404);
  assert.deepEqual((await (await call(db,{path,user:'bob'})).json()).workspaces,[]);
  assert.equal((await call(db,{path:itemPath,method:'DELETE',headers,user:'bob'})).status,404);
  const variants=await Promise.all(Array.from({length:20},(_,i)=>save({...workspace,topic:'storage niche '+i})));
  assert.equal(variants.filter(result=>result.status===201).length,19);
  assert.equal(variants.filter(result=>result.status===409).length,1);
  assert.equal((await save(workspace)).status,200);
  assert.equal((await call(db,{path:itemPath,method:'DELETE',headers})).status,200);
  assert.equal((await call(db,{path:itemPath})).status,404);
  assert.equal((await save(workspace)).status,201);
});

test('Discovery library transfers preserve snapshots and dates with owner scope and atomic capacity', async t => {
  const db=dbFor(t),path='/api/discovery-workspaces/transfer',headers={origin,'content-type':'application/json'};
  const entry=(topic,day='14')=>({savedAt:'2026-12-'+day+'T12:00:00.000Z',workspace:{
    schema:'onelab-discovery/v1',mode:'live',market:'US',topic,selected:'kitchen-cabinet-shelf',compared:['kitchen-cabinet-shelf'],
    reports:[{provider:'dataforseo_ideas',platform:'google',market:'US',runAt:'2026-12-12',rows:[{keyword:'kitchen cabinet shelf',volume:0}]}],
    manual:[{kind:'sold',candidateId:'kitchen-cabinet-shelf',source:'https://market.example/item/42',market:'US',
      date:'2026-12-12',startDate:'2026-12-01',units:2,verified:true}]
  }});
  const schema=DiscoverySession.librarySchema;
  const transfer=(workspaces,user='alice',options={})=>call(db,{path,user,headers,method:'POST',
    body:JSON.stringify({schema,workspaces}),...options});
  const read=async user=>(await (await call(db,{path,user})).json()).workspaces;
  const a=entry('kitchen cabinet storage'),b=entry('pantry storage','15');
  assert.equal((await call(db,{path,user:null})).status,401);
  assert.equal((await transfer([a],'alice',{headers:{...headers,origin:'https://other.example'}})).status,403);
  assert.deepEqual(await (await transfer([a,b,a])).json(),{added:2,duplicates:1});
  assert.deepEqual(await read('alice'),[b,a]);
  assert.deepEqual(await read('bob'),[]);
  assert.deepEqual(await (await transfer(await read('alice'),'bob')).json(),{added:2,duplicates:0});
  assert.deepEqual(await read('bob'),[b,a]);
  assert.deepEqual(await (await transfer(Array.from({length:17},(_,i)=>entry('storage idea '+i)),'bob')).json(),{added:17,duplicates:0});
  const prior=await read('bob');
  const c=entry('drawer storage'),d=entry('desk storage');
  assert.equal((await transfer([c,{...d,savedAt:'wrong date'}],'bob')).status,422);
  assert.equal((await transfer([c,d],'bob')).status,409);
  assert.deepEqual(await read('bob'),prior);
  assert.deepEqual(await (await transfer([a,c],'bob')).json(),{added:1,duplicates:1});
  assert.deepEqual(await (await transfer([a,b,c],'bob')).json(),{added:0,duplicates:3});
  assert.deepEqual(await read('alice'),[b,a]);
});

test('pilot library accepts declared variant IDs and still rejects phone numbers in social notes', async t => {
  const db=dbFor(t),path='/api/discovery-workspaces/transfer',headers={origin,'content-type':'application/json'};
  const bundle=JSON.parse(readFileSync(join(root,'docs','social-discovery-pilot.json'),'utf8'));
  const count=bundle.workspaces.length;
  const transfer=input=>call(db,{path,headers,method:'POST',body:JSON.stringify(input)});
  assert.deepEqual(await (await transfer(bundle)).json(),{added:count,duplicates:0});
  assert.deepEqual(await (await transfer(bundle)).json(),{added:0,duplicates:count});
  const manual=bundle.workspaces[0].workspace.manual[0];
  for(const field of ['searchQuery','geographyBasis']){
    const previous=manual[field];
    manual[field]='Private contact 202 555 0142';
    const response=await transfer(bundle);
    assert.equal(response.status,422);
    assert.deepEqual(await response.json(),{error:'sensitive_data'});
    manual[field]=previous;
  }
});

test('a social-only dossier links to the owner snapshot and the matching variant observation', async t => {
  const db=dbFor(t),path='/api/discovery-workspaces',headers={origin,'content-type':'application/json'};
  const bundle=JSON.parse(readFileSync(join(root,'docs','social-discovery-pilot.json'),'utf8'));
  const {workspace}=bundle.workspaces.at(-1);
  const [lead]=workspace.manual;
  lead.source='https://www.facebook.com/watch?v=123456789';
  const websiteDemo={...lead,source:'https://example.org/reviews/drain-cover/',date:'2025-12-16',
    signalType:'demo',availability:'available',independent:false};
  workspace.manual.push(websiteDemo);
  const candidate=workspace.reports[0].variants.find(variant=>variant.id===lead.candidateId);
  const stored=await call(db,{path,method:'POST',headers,body:JSON.stringify(workspace)});
  assert.equal(stored.status,201);
  const {id}=await stored.json();
  const source={id,candidateId:candidate.id},casePath='/api/opportunities/'+crypto.randomUUID();
  const observation={kind:'signal',url:lead.source,date:lead.date,note:lead.buyerSignal};
  const data={...Opportunity.defaults(),title:candidate.name,keyword:candidate.name,observations:[observation]};
  const save=(target,revision,value,discoverySource,user)=>call(db,{path:target,method:'PUT',user,
    body:JSON.stringify({revision,data:value,discoverySource})});
  const created=await save(casePath,0,data,source);
  assert.equal(created.status,201);
  assert.deepEqual((await created.json()).discoverySource,source);
  assert.deepEqual((await (await save(casePath,1,{...data,problem:'Check the opening and stopper.'})).json()).discoverySource,source);
  const usage=path+'/'+id+'?usage=1';
  assert.deepEqual(await (await call(db,{path:usage})).json(),{currentCases:1,historicalRevisions:0});
  assert.equal((await (await save(casePath,2,{...data,observations:[]})).json()).discoverySource,undefined);
  const demoObservation={kind:'context',url:'https://example.org/reviews/drain-cover',date:websiteDemo.date,note:websiteDemo.demoIdea};
  const carried=await save('/api/opportunities/'+crypto.randomUUID(),0,{...data,observations:[demoObservation]},source);
  assert.equal(carried.status,201);
  assert.deepEqual((await carried.json()).discoverySource,source);
  for(const [candidateSource,user,value] of [
    [source,'bob',data],
    [{...source,candidateId:workspace.manual[1].candidateId},'alice',data],
    [source,'alice',{...data,observations:[{...observation,date:'2026-12-15'}]}],
    [source,'alice',{...data,observations:[{...demoObservation,kind:'signal'}]}],
    [source,'alice',{...data,observations:[{...demoObservation,url:'https://example.org/reviews/other'}]}]
  ]){
    const rejected=await save('/api/opportunities/'+crypto.randomUUID(),0,value,candidateSource,user);
    assert.equal(rejected.status,201);
    assert.equal((await rejected.json()).discoverySource,undefined);
  }
});

test('a dossier finds only owner Discovery snapshots that reproduce its historical keyword evidence', async t => {
  const db=dbFor(t),path='/api/discovery-workspaces',headers={origin,'content-type':'application/json'};
  const topic='kitchen cabinet storage',keyword='kitchen cabinet shelf',asOf='2026-01-16';
  const row={keyword,monthlyVolume:0,competitionCode:null,monthly:[{month:'2025-12',volume:0}]};
  const report={provider:'google_planner_web',kind:'google_ads_web_ideas',platform:'google',market:'US',
    language:'en',network:'GOOGLE_SEARCH',keyword:topic,runAt:'2026-01-15',period:['2025-12','2025-12'],
    startDate:'2025-12-01',endDate:'2025-12-31',rows:[row]};
  const workspace={schema:'onelab-discovery/v1',mode:'live',market:'US',topic,manual:[],reports:[report]};
  const candidate=DiscoveryEngine.discover({...workspace,asOf}).candidates[0];
  const payload=DiscoverySession.opportunityPayload(candidate,topic,asOf);
  const id='be5dbc25-77de-472f-9a4f-503108e66277',casePath='/api/opportunities/'+id,lookup=casePath+'/discovery-workspaces';
  const created=await call(db,{path:casePath,method:'PUT',body:JSON.stringify({revision:0,data:Opportunity.discoveryDraft(payload,asOf)})});
  assert.equal(created.status,201);
  const linked=await created.json(),sku=Lab.productFromOpportunity(linked,{id,revision:1});
  sku.sku='RACK-DISC';
  const state={schema:'onelab/v1',demo:false,products:[sku],active:sku.id};
  assert.equal((await put(db,0,state)).status,200);
  const save=(value,user)=>call(db,{path,method:'POST',headers,user,body:JSON.stringify(value)});
  assert.equal((await save(workspace,'bob')).status,201);
  const newer={...workspace,reports:[{...report,rows:[{...row,monthly:[{month:'2025-12',volume:99}]}]}]};
  const newerSaved=await save(newer);
  assert.equal(newerSaved.status,201);
  const newSnapshot=await newerSaved.json();
  assert.deepEqual(await (await call(db,{path:lookup})).json(),{revision:1,workspaces:[]});
  const stored=await (await save(workspace)).json();
  assert.deepEqual(await (await call(db,{path:lookup})).json(),{revision:1,workspaces:[
    {...stored,mode:'live',candidateId:candidate.id,evidenceCount:0}
  ]});
  assert.equal((await call(db,{path:lookup,user:'bob'})).status,404);
  const binding={id:stored.id,candidateId:candidate.id};
  const amended=await call(db,{path:casePath,method:'PUT',body:JSON.stringify({revision:1,data:{...linked.data,problem:'Check the door clearance.'},discoverySource:binding})});
  assert.equal(amended.status,200);
  assert.deepEqual((await amended.json()).discoverySource,binding);
  assert.deepEqual((await (await call(db,{path:casePath})).json()).discoverySource,binding);
  const sourceUsage='/api/discovery-workspaces/'+stored.id+'?usage=1';
  const sourceDetails='/api/discovery-workspaces/'+stored.id+'?usage=details';
  assert.deepEqual(await (await call(db,{path:sourceUsage})).json(),{currentCases:1,historicalRevisions:0});
  assert.deepEqual(await (await call(db,{path:sourceUsage,user:'bob'})).json(),{currentCases:0,historicalRevisions:0});
  assert.deepEqual(await (await call(db,{path:sourceDetails})).json(),{currentCases:1,historicalRevisions:0,references:[
    {id,title:linked.data.title,archivedAt:null,revision:2,historical:false}
  ]});
  assert.deepEqual(await (await call(db,{path:sourceDetails,user:'bob'})).json(),{currentCases:0,historicalRevisions:0,references:[]});
  assert.equal((await call(db,{path:'/api/discovery-workspaces/'+newSnapshot.id+'?usage=1',user:'bob'})).status,404);
  assert.equal((await call(db,{path:sourceUsage,method:'DELETE',headers})).status,404);
  const secondCase='/api/opportunities/'+crypto.randomUUID();
  const bound=await call(db,{path:secondCase,method:'PUT',body:JSON.stringify({revision:0,data:linked.data,discoverySource:binding})});
  assert.deepEqual((await bound.json()).discoverySource,binding);
  const sameEvidence=await call(db,{path:secondCase,method:'PUT',body:JSON.stringify({revision:1,data:{...linked.data,problem:'Updated the written brief.'}})});
  assert.deepEqual((await sameEvidence.json()).discoverySource,binding);
  const changedDate=await call(db,{path:secondCase,method:'PUT',body:JSON.stringify({revision:2,data:{...linked.data,
    discoveryEvidence:{...linked.data.discoveryEvidence,asOf:'2026-01-17'}}})});
  assert.equal(changedDate.status,200);
  const movedDate=await changedDate.json();
  assert.equal(movedDate.discoverySource,undefined);
  assert.deepEqual(movedDate.discoveryHistory.map(({revision,evidence,discoverySource})=>({revision,asOf:evidence.asOf,discoverySource})),
    [{revision:2,asOf,discoverySource:binding}]);
  const projected=DiscoverySession.opportunityPayload(DiscoveryEngine.discover({...newer,asOf}).candidates[0],topic,asOf);
  const foreign=await call(db,{path:'/api/opportunities/'+crypto.randomUUID(),method:'PUT',user:'bob',
    body:JSON.stringify({revision:0,data:Opportunity.discoveryDraft(projected,asOf),discoverySource:{id:newSnapshot.id,candidateId:candidate.id}})});
  assert.equal(foreign.status,201);
  assert.equal((await foreign.json()).discoverySource,undefined);
  const replaced=await call(db,{path:casePath,method:'PUT',body:JSON.stringify({revision:2,data:Opportunity.discoveryDraft(projected,asOf)})});
  assert.equal(replaced.status,200);
  assert.deepEqual(await (await call(db,{path:lookup})).json(),{revision:3,workspaces:[
    {...newSnapshot,mode:'live',candidateId:candidate.id,evidenceCount:0}
  ]});
  const historicLookup=lookup+'?revision=2';
  assert.deepEqual(await (await call(db,{path:historicLookup})).json(),{revision:3,evidenceRevision:2,workspaces:[
    {...stored,mode:'live',candidateId:candidate.id,evidenceCount:0}
  ]});
  assert.equal((await call(db,{path:historicLookup,user:'bob'})).status,404);
  for(const query of ['revision=1','revision=4','revision=0','revision=01','revision=1&revision=2','revision=1&extra=1','skuRevision=1&revision=2']){
    assert.equal((await call(db,{path:lookup+'?'+query})).status,404);
  }
  const skuLookup=lookup+'?skuRevision=1',newRecord=await replaced.json();
  assert.equal(newRecord.discoverySource,undefined);
  assert.deepEqual(newRecord.discoveryHistory[0].discoverySource,binding);
  assert.deepEqual((await (await call(db,{path:casePath})).json()).discoveryHistory[0].discoverySource,binding);
  assert.deepEqual(await (await call(db,{path:sourceUsage})).json(),{currentCases:0,historicalRevisions:2});
  const affected=await (await call(db,{path:sourceDetails})).json();
  assert.equal(affected.references.length,2);
  assert.ok(affected.references.every(item=>item.historical===true&&item.revision===2));
  sku.opportunityDiscovery=Lab.opportunityDiscoveryUpdate(sku,newRecord).next;
  assert.equal((await put(db,1,state)).status,200);
  const otherSaved=await (await save({...workspace,selected:candidate.id})).json();
  assert.notEqual(otherSaved.id,stored.id);
  const otherMatch={...otherSaved,mode:'live',candidateId:candidate.id,evidenceCount:0};
  const expectedSkuSource={skuRevision:1,asOf,digest:await Opportunity.discoveryEvidenceDigest(payload.evidence),workspaces:[
    {...stored,mode:'live',candidateId:candidate.id,evidenceCount:0},otherMatch
  ]};
  assert.deepEqual(await (await call(db,{path:skuLookup})).json(),{...expectedSkuSource,verifiedSource:binding});
  assert.equal((await call(db,{path:skuLookup,user:'bob'})).status,404);
  assert.equal((await call(db,{path:lookup+'?skuRevision=2'})).status,404);
  assert.equal((await call(db,{path:'/api/discovery-workspaces/'+stored.id,method:'DELETE',headers})).status,200);
  assert.deepEqual(await (await call(db,{path:skuLookup})).json(),{...expectedSkuSource,workspaces:[otherMatch]});
  assert.equal((await call(db,{path:'/api/discovery-workspaces/'+otherSaved.id,method:'DELETE',headers})).status,200);
  assert.deepEqual(await (await call(db,{path:historicLookup})).json(),{revision:3,evidenceRevision:2,workspaces:[]});
  assert.deepEqual(await (await call(db,{path:skuLookup})).json(),{...expectedSkuSource,workspaces:[]});
  const {owner_key:owner}=db.prepare('SELECT owner_key FROM opportunity_cases WHERE case_id=?').bind(id).first();
  const insert=db.prepare(`INSERT INTO opportunity_cases(owner_key,case_id,revision,snapshot,decision_state,write_id,updated_at)
    VALUES(?,?,1,?,'research',?,?)`);
  for(let i=0;i<30;i++)await insert.bind(owner,crypto.randomUUID(),JSON.stringify(linked.data),crypto.randomUUID(),'2090-01-01T12:00:00.000Z').run();
  const boardPath='/api/opportunities?include=research';
  const board=await (await call(db,{path:boardPath})).json();
  assert.equal(board.cases.length,30);
  assert.ok(board.cases.every(item=>item.id!==id));
  assert.deepEqual(board.linkedCases.map(({id,discoveryDigest})=>({id,discoveryDigest})),[
    {id,discoveryDigest:await Opportunity.discoveryEvidenceDigest(projected.evidence)}
  ]);
  const archived=await call(db,{path:casePath,method:'PUT',body:JSON.stringify({revision:3,archived:true})});
  assert.equal(archived.status,200);
  const archivedBoard=await (await call(db,{path:boardPath})).json();
  assert.ok(archivedBoard.cases.every(item=>item.id!==id));
  assert.deepEqual(archivedBoard.linkedCases.map(({id,revision,archivedAt})=>({id,revision,archivedAt})),[
    {id,revision:4,archivedAt:(await archived.json()).archivedAt}
  ]);
  const otherBoard=await (await call(db,{path:boardPath,user:'bob'})).json();
  assert.deepEqual(otherBoard.linkedCases,[]);
});

test('V1 backup, V2 nominee/sample and pilot round-trip; identity, data and history stay isolated', async t => {
  const db = dbFor(t);
  assert.deepEqual(await read(db), { revision: 0, state: null });
  const state = legacy(), p = state.products[0];
  const result = await (await put(db, 0, state)).json();
  assert.equal(result.revision, 1);
  assert.ok(Number.isFinite(Date.parse(result.updatedAt)));
  assert.deepEqual(await read(db), { ...result, state });
  assert.deepEqual(await read(db, 'bob'), { revision: 0, state: null });
  assert.deepEqual(await history(db, 'bob'), []);
  const other = pilot();
  assert.equal((await put(db, 0, other, 'bob')).status, 200);
  assert.deepEqual((await read(db, 'bob')).state, other);
  state.nominee = p.id;
  p.quotes.push({ id: 'q1', name: 'Studio', unit: 1, ship: 2, duty: 0, days: 5, note: '' });
  p.selected = 'q1';
  p.sample = { quote: 'q1', result: 'pass', date: '2025-03-01', note: 'Đã kiểm' };
  const r = await (await put(db, 1, state)).json();
  assert.equal(r.revision, 2);
  assert.deepEqual(await read(db), { ...r, state });
  assert.deepEqual(await history(db), [{ ...r, productCount: 1 }, { ...result, productCount: 1 }]);
  assert.equal((await history(db, 'bob'))[0].productCount, other.products.length);
  const first = db.prepare('SELECT owner_key FROM workspaces LIMIT 1').bind().first();
  assert.match(first.owner_key, /^[a-f0-9]{64}$/);
});

test('Workspace persists an opportunity reference and rejects malformed provenance', async t => {
  const db = dbFor(t), state = legacy(), p = state.products[0];
  const id = 'b79f4386-d7a5-4d92-b41c-e3563220781c';
  p.opportunity = { id, revision: 1 };
  assert.equal((await put(db, 0, state)).status, 422);
  p.id = state.active = 'op-' + id;
  p.opportunity.notes = 'unexpected';
  assert.equal((await put(db, 0, state)).status, 422);
  delete p.opportunity.notes;
  const offer={url:'https://www.target.com/p/-/A-12345670',title:'Fixture roller pack',variant:'Two white rollers',pack:2,
    priceUsd:null,date:'2026-11-01',availability:'unknown'};
  p.opportunityRetail={revision:p.opportunity.revision,rows:[{...offer,url:'https://example.invalid/product'}]};
  assert.equal((await put(db,0,state)).status,422);
  p.opportunityRetail={revision:p.opportunity.revision,rows:[offer]};
  p.posts[0].planSource={id,revision:1,unexpected:'extra'};
  assert.equal((await put(db,0,state)).status,422);
  p.posts[0].planSource={id,revision:1};
  const originalOffer={url:'https://example.org/pilot',campaign:'us_demo_01_original',price:35};
  p.posts[0].organicOffer={...originalOffer,unexpected:'extra'};
  assert.equal((await put(db,0,state)).status,422);
  p.posts[0].organicOffer=originalOffer;
  assert.equal((await put(db, 0, state)).status, 200);
  assert.deepEqual((await read(db)).state, state);
  p.posts[0].organicOffer={...originalOffer,recoveredOn:'not-a-date'};
  assert.equal((await put(db, 1, state)).status, 422);
  p.posts[0].organicOffer.recoveredOn=new Date().toISOString().slice(0,10);
  assert.equal((await put(db, 1, state)).status, 200);
  assert.deepEqual((await read(db)).state, state);
});

test('simultaneous first writes and updates cannot silently overwrite one another or create phantom events', async t => {
  const db = dbFor(t);
  const a = legacy(), b = pilot();
  assert.deepEqual(await (await put(db, 7, a)).json(), { error: 'revision_conflict', revision: 0 });
  for (let n = 0; n < 2; n++) {
    const writes = await Promise.all([put(db, n, a), put(db, n, b)]);
    assert.deepEqual(writes.map(w => w.status).sort(), [200, 409]);
    const winner = writes.findIndex(w => w.status === 200);
    assert.deepEqual(await writes[1 - winner].json(), { error: 'revision_conflict', revision: n + 1 });
    assert.deepEqual((await read(db)).state, [a, b][winner]);
    assert.equal((await history(db)).length, n + 1);
  }
  assert.equal((await put(db, 0, a)).status, 409);
  assert.equal((await put(db, 40, a)).status, 409);
  assert.equal((await history(db)).length, 2);
});

test('failed audit rolls back data; details are not returned to browser', async t => {
  const db = dbFor(t);
  const before = legacy();
  assert.equal((await put(db, 0, before)).status, 200);
  db.prepare("CREATE TRIGGER test_failure BEFORE INSERT ON workspace_events BEGIN SELECT RAISE(ABORT, 'internal test failure'); END").bind().run();
  const r = await put(db, 1, pilot());
  assert.equal(r.status, 503);
  assert.deepEqual(await r.json(), { error: 'storage_unavailable' });
  assert.deepEqual((await read(db)).state, before);
  assert.equal((await history(db)).length, 1);
});

test('latest twenty audit rows shown, at most one hundred kept; no snapshots in events', async t => {
  const db = dbFor(t), state = legacy();
  for (let i = 0; i < 102; i++) assert.equal((await put(db, i, state)).status, 200);
  const events = await history(db);
  assert.equal(events.length, 20);
  assert.equal(events[0].revision, 102);
  assert.equal(events[19].revision, 83);
  assert.deepEqual(Object.keys(events[0]).sort(), ['productCount', 'revision', 'updatedAt']);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM workspace_events').bind().first().n, 100);
});

test('bad JSON, non-UTF8, oversize declared or streamed bytes, and wrong content types cannot write', async t => {
  const db = dbFor(t);
  const send = (body, headers) => call(db, { method: 'PUT', body, headers });
  for (const body of ['', '{', new Uint8Array([255, 250])]) assert.equal((await send(body)).status, 400);
  assert.equal((await send('{}', { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await send('{}', { 'content-length': '1800001' })).status, 413);
  assert.equal((await send('ạ'.repeat(600001))).status, 413);
  assert.deepEqual(await read(db), { revision: 0, state: null });
});

test('reject foreign keys, nested objects, demo state, malformed records, likely credentials and contact data', async t => {
  const db = dbFor(t);
  for (const revision of [-1, 2.5, '1', null, Number.MAX_SAFE_INTEGER])
    assert.equal((await put(db, revision, legacy())).status, 422);
  for (const mutate of [
    s => { s.demo = true; },
    s => { s.products = []; },
    s => { s.owner = 'bob'; },
    s => { s.nominee = 'missing'; },
    s => { s.products[0].orders[0].customer = 'unknown'; },
    s => { s.products[0].orders[0].note = '+1 (415) 555-1234'; },
    s => { s.products[0].orders[0].sync = {}; },
    s => { s.products[0].metrics[0].channel = ['tiktok']; },
    s => { s.products[0].metrics[0].spend = 20; },
    s => { s.products[0].angles[0] = 'contact@example.invalid'; },
    s => { s.products[0].buyer = 'shpat_' + 'x'.repeat(16); },
    s => { s.products[0].offer.url = 'https://example.invalid/?access_token=abc'; },
    s => { s.products[0].posts[0].link = 'javascript:bad'; },
    s => { s.products[0].costs = { ...s.products[0].costs, extra: true }; },
    s => { s.products[0].sample = { result: 'pass', quote: '', date: '', note: '' }; },
    s => { s.products[0].offer.title = 'z'.repeat(5001); }
  ]) {
    const state = legacy();
    mutate(state);
    const r = await put(db, 0, state);
    assert.equal(r.status, 422, mutate.toString());
  }
  const outer = { revision: 0, state: legacy(), user: 'bob' };
  assert.equal((await call(db, { method: 'PUT', body: JSON.stringify(outer) })).status, 422);
  assert.deepEqual(await read(db), { revision: 0, state: null });
  assert.deepEqual(await history(db), []);
});

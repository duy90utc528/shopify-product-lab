// The build supplies these two arguments from the same tracked sources as the browser.
// No embedded credentials or local identity fallback.
import { createResearch } from './research.mjs';
import { createOpportunity } from './opportunity.mjs';
import Opportunity from '../opportunity-core.js';
import DiscoverySession from '../discovery-session.js';
import DiscoveryEngine from '../discovery-engine.js';
export function createWorker(Lab, assets) {
  const LIMIT = 1_800_000; // D1 rows have a 2 MB maximum, including metadata.
  const utf8 = new TextEncoder();
  const security = {
    'cache-control': 'private, no-store',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'cross-origin-resource-policy': 'same-origin',
    'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'content-security-policy': [
      "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:", "font-src 'self'", "connect-src 'self'",
      "object-src 'none'", "base-uri 'none'", "form-action 'none'",
      "frame-ancestors 'self' https://chatgpt.com"
    ].join('; ')
  };
  const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
    status, headers: { ...security, 'content-type': 'application/json; charset=utf-8', ...extra }
  });
  const error = (status, code, extra) => json({ error: code }, status, extra);
  const unsupported = allow => error(405, 'method_not_allowed', { allow });

  async function ownerKey(id) {
    const bytes = await crypto.subtle.digest('SHA-256', utf8.encode(id));
    return [...new Uint8Array(bytes)].map(x => x.toString(16).padStart(2, '0')).join('');
  }

  // Reject unexpected fields, object-valued scalars, and common accidental
  // disclosures. Free text must still be de-identified before entry.
  const token = /(?:shp(?:at|ca|pa|ss|ua|ka)_|github_pat_|gh[pousr]_|sk-(?:proj-)?[a-z0-9_-]{16}|bearer\s+\S{8}|-----BEGIN [A-Z ]*PRIVATE KEY|(?:access[_-]?token|api[_-]?key|client[_-]?secret|password|signature|token|x-amz-credential)\s*[=:])/i;
  const email = /[\w.+-]@[a-z\d.-]{1,200}\.[a-z]{2,}/i;
  const phone = /(?:^|[^\d])(?:\+?\d[ .()\-]*){9,15}(?:$|[^\d])/;
  const record = (row, keys) =>
    row !== null && typeof row === 'object' && !Array.isArray(row) &&
    Object.keys(row).every(key => keys.includes(key));
  function scalar(value) {
    if (typeof value === 'string') {
      Lab.check(value.length <= 5000 && !value.includes('\0'));
      Lab.check(!token.test(value) && !email.test(value), 'sensitive_data');
    } else {
      Lab.check(Number.isFinite(value) || typeof value === 'boolean');
    }
  }
  function fields(row, keys, nested = []) {
    Lab.check(record(row, keys));
    for (const [key, value] of Object.entries(row)) if (!nested.includes(key)) scalar(value);
  }
  function validate(body) {
    Lab.check(record(body, ['revision', 'state']));
    const { state, revision } = body;
    Lab.check(Number.isSafeInteger(revision) && revision >= 0 && revision < Number.MAX_SAFE_INTEGER);
    fields(state, ['schema', 'demo', 'active', 'products', 'nominee'], ['products']);
    Lab.check(state.demo === false && Array.isArray(state.products) && state.products.length <= 250);
    const productFields = [...Object.keys(Lab.draftProduct()), 'sample', 'sampleHistory', 'checkoutReview', 'checkoutHistory', 'checkoutRoutes', 'catalogReview', 'adDecision', 'adTrialHistory', 'opportunity', 'opportunityPlanner', 'opportunityDiscovery', 'opportunityRetail', 'shopifySource'];
    const costs = Object.keys(Lab.costNames);
    const offer = ['title', 'copy', 'policy', 'url', 'code', 'handle'];
    const collections = {
      evidence: ['id', 'source', 'date', 'url', 'note'],
      quotes: ['id', 'name', 'unit', 'ship', 'duty', 'days', 'note', ...Lab.quoteScopeFields],
      posts: ['id', 'channel', 'date', 'hook', 'demo', 'status', 'link', 'planSource', 'repostOf', 'organicOffer'],
      metrics: Lab.metricCols,
      orders: Lab.shopOrderFields
    };
    const nested = ['scores', 'checks', 'angles', 'costs', 'offer', 'sample', 'sampleHistory', 'checkoutReview', 'checkoutHistory', 'checkoutRoutes', 'catalogReview', 'adDecision', 'adTrialHistory', 'opportunity', 'opportunityPlanner', 'opportunityDiscovery', 'opportunityRetail', ...Object.keys(collections)];
    for (const product of state.products) {
      fields(product, productFields, nested);
      fields(product.costs, costs);
      fields(product.offer, offer);
      if (product.sample !== undefined) fields(product.sample, Lab.sampleRecordFields, ['inspection']);
      if (product.checkoutReview !== undefined) fields(product.checkoutReview, Lab.checkoutFields);
      if (product.catalogReview !== undefined) fields(product.catalogReview, Lab.catalogReviewFields, ['findings']);
      if (product.adDecision !== undefined) fields(product.adDecision, Lab.adDecisionFields);
      if (product.adTrialHistory !== undefined) {
        Lab.check(Array.isArray(product.adTrialHistory) && product.adTrialHistory.length <= Lab.adTrialHistoryLimit);
        for (const trial of product.adTrialHistory) fields(trial, Lab.adTrialHistoryFields);
      }
      if (product.checkoutHistory !== undefined) {
        Lab.check(Array.isArray(product.checkoutHistory) && product.checkoutHistory.length <= Lab.checkoutHistoryLimit);
        for (const checkout of product.checkoutHistory) fields(checkout, Lab.checkoutFields);
      }
      if (product.checkoutRoutes !== undefined) {
        Lab.check(Array.isArray(product.checkoutRoutes) && product.checkoutRoutes.length <= Lab.checkoutRouteLimit);
        for (const checkout of product.checkoutRoutes) fields(checkout, Lab.checkoutFields);
      }
      if (product.sampleHistory !== undefined) {
        Lab.check(Array.isArray(product.sampleHistory) && product.sampleHistory.length <= 12);
        for (const sample of product.sampleHistory) fields(sample, Lab.sampleHistoryFields, ['inspection']);
      }
      if (product.opportunity !== undefined) fields(product.opportunity, ['id', 'revision']);
      if (product.opportunityPlanner !== undefined) fields(product.opportunityPlanner, ['revision', 'evidence'], ['evidence']);
      if (product.opportunityDiscovery !== undefined) fields(product.opportunityDiscovery, ['revision', 'evidence', 'history'], ['evidence', 'history']);
      if (product.opportunityRetail !== undefined) fields(product.opportunityRetail, ['revision', 'rows'], ['rows']);
      for (const key of ['scores', 'checks', 'angles']) {
        Lab.check(Array.isArray(product[key]) && product[key].length <= 50);
        product[key].forEach(scalar);
      }
      for (const [key, keys] of Object.entries(collections)) {
        Lab.check(Array.isArray(product[key]) && product[key].length <= 15000);
        for (const row of product[key]) {
          fields(row, keys, key === 'posts' ? ['planSource', 'organicOffer'] : []);
          if(key === 'posts' && row.organicOffer !== undefined)fields(row.organicOffer, ['url', 'campaign', 'price', 'recoveredOn']);
        }
      }
      for (const order of product.orders) {
        Lab.check(typeof order.ref === 'string' && /^[A-Za-z0-9_#-]{1,50}$/.test(order.ref));
        Lab.check(order.sync === undefined || (typeof order.sync === 'string' &&
          /^[A-Z_]{1,50} · [A-Z_]{1,50} · [A-Z_]{1,50}$/.test(order.sync)));
        Lab.check(typeof order.note === 'string' && !phone.test(order.note), 'sensitive_data');
      }
      for (const row of product.metrics) Lab.check(typeof row.channel === 'string');
    }
    // Browser dates are local. Do not reject today's valid entries at UTC midnight.
    const lastLocalDay = new Date(Date.now() + 14 * 3600_000).toISOString().slice(0, 10);
    Lab.validateState(state, lastLocalDay);
  }

  async function readJson(request, limit = LIMIT) {
    const large = () => error(413, limit === LIMIT ? 'workspace_too_large' : 'request_too_large');
    if (!/^application\/json(?:\s*;\s*charset\s*=\s*"?utf-8"?)?$/i.test(request.headers.get('content-type') || ''))
      return error(415, 'json_required');
    if (Number(request.headers.get('content-length')) > limit) return large();
    if (!request.body) return error(400, 'bad_json');
    const reader = request.body.getReader();
    try {
      const decoder = new TextDecoder('utf-8', { fatal: true });
      let total = 0, text = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > limit) {
          await reader.cancel().catch(() => {});
          return large();
        }
        text += decoder.decode(value, { stream: true });
      }
      return JSON.parse(text + decoder.decode());
    } catch {
      return error(400, 'bad_json');
    } finally {
      reader.releaseLock();
    }
  }

  async function write(request, db, owner) {
    const body = await readJson(request);
    if (body instanceof Response) return body;
    try { validate(body); }
    catch (e) { return error(422, e.message === 'sensitive_data' ? e.message : 'invalid_workspace'); }

    const { state, revision } = body;
    const snapshot = JSON.stringify(state);
    if (utf8.encode(snapshot).length > LIMIT) return error(413, 'workspace_too_large');
    const id = crypto.randomUUID(), updatedAt = new Date().toISOString();
    const save = revision === 0
      ? db.prepare(`INSERT INTO workspaces (owner_key, revision, snapshot, write_id, updated_at)
                    VALUES (?, 1, ?, ?, ?) ON CONFLICT(owner_key) DO NOTHING`)
          .bind(owner, snapshot, id, updatedAt)
      : db.prepare(`UPDATE workspaces SET revision=revision+1, snapshot=?, write_id=?, updated_at=?
                    WHERE owner_key=? AND revision=?`)
          .bind(snapshot, id, updatedAt, owner, revision);

    // One D1 transaction. The unique write_id makes stale writes no-ops for
    // BOTH audit statements, even when the losing writer guessed revision+1.
    const [result] = await db.batch([
      save,
      db.prepare(`INSERT INTO workspace_events (owner_key, revision, updated_at, product_count)
                  SELECT owner_key, revision, updated_at, ? FROM workspaces
                  WHERE owner_key=? AND write_id=?`).bind(state.products.length, owner, id),
      db.prepare(`DELETE FROM workspace_events WHERE owner_key=? AND revision <=
                  (SELECT revision-100 FROM workspaces WHERE owner_key=? AND write_id=?)`)
        .bind(owner, owner, id)
    ]);
    if (result.meta.changes === 1) return json({ revision: revision + 1, updatedAt });
    const current = await db.prepare('SELECT revision FROM workspaces WHERE owner_key=?').bind(owner).first();
    return json({ error: 'revision_conflict', revision: current?.revision ?? 0 }, 409);
  }

  const research = createResearch({ json, error, unsupported, readJson, token, email, phone, tiktokShopProductLink:Opportunity.tiktokShopProductLink });

  const opportunity = createOpportunity({Core:Opportunity,DiscoverySession,DiscoveryEngine,json,error,unsupported,readJson});

  async function plannerReportEntry(report){
    const snapshot=JSON.stringify(report);
    const id=await ownerKey(report.capture.report.captureOrigin?JSON.stringify(report.capture):snapshot);
    return {id,snapshot};
  }

  const plannerLibrary = {table:'planner_reports',key:'report_id',limit:Opportunity.plannerLibraryLimit};
  const discoveryLibrary = {table:'discovery_workspaces',key:'workspace_id',limit:DiscoverySession.LIBRARY_LIMIT};
  async function insertLibraryBundle(db,owner,entries,{table,key,limit}){
    const unique=new Map();
    for(const entry of entries)if(!unique.has(entry.id))unique.set(entry.id,entry);
    if(!unique.size)return {added:0,duplicates:0};
    const ids=JSON.stringify([...unique.keys()]);
    // Rows outside this import stay fixed during the batch, so capacity applies to the entire import.
    const insert=db.prepare(`INSERT INTO ${table} (owner_key,${key},snapshot,saved_at)
      SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM ${table}
        WHERE owner_key=? AND ${key} NOT IN (SELECT value FROM json_each(?))) + ? <= ?
      ON CONFLICT(owner_key,${key}) DO NOTHING`);
    const results=await db.batch([...unique.values()].map(({id,snapshot,savedAt})=>
      insert.bind(owner,id,snapshot,savedAt,owner,ids,unique.size,limit)));
    const added=results.reduce((count,result)=>count+result.meta.changes,0);
    if(!added){
      const {present}=await db.prepare(`SELECT COUNT(*) AS present FROM ${table}
        WHERE owner_key=? AND ${key} IN (SELECT value FROM json_each(?))`).bind(owner,ids).first();
      if(present!==unique.size)return null;
    }
    return {added,duplicates:entries.length-added};
  }

  async function transferPlannerReports(request,db,owner){
    const limit=Opportunity.plannerLibraryLimit;
    if(request.method==='GET'){
      const {results}=await db.prepare(`SELECT snapshot FROM planner_reports WHERE owner_key=?
        ORDER BY saved_at DESC,report_id LIMIT ?`).bind(owner,limit).all();
      return json({schema:Opportunity.plannerLibrarySchema,reports:results.map(row=>JSON.parse(row.snapshot))});
    }
    const body=await readJson(request,Opportunity.plannerLibraryBundleLimit);
    if(body instanceof Response)return body;
    const savedAt=new Date().toISOString();
    let reports;
    try{({reports}=Opportunity.readPlannerLibraryBundle(body,savedAt.slice(0,10)));}
    catch{return error(422,'invalid_planner_library');}
    const entries=await Promise.all(reports.map(async report=>({...await plannerReportEntry(report),savedAt})));
    const result=await insertLibraryBundle(db,owner,entries,plannerLibrary);
    return result?json(result):error(409,'planner_library_full');
  }

  async function plannerReports(request,db,owner,url){
    const path='/api/planner-reports', method=request.method, limit=Opportunity.plannerLibraryLimit;
    const reportId=url.pathname.slice(path.length+1);
    const collection=url.pathname===path;
    const transfer=reportId==='transfer';
    if(url.search||(!collection&&!transfer&&!/^[a-f0-9]{64}$/.test(reportId)))return error(404,'not_found');
    if(!['GET',collection||transfer?'POST':'DELETE'].includes(method))return unsupported(collection||transfer?'GET, POST':'GET, DELETE');
    if(method!=='GET'&&request.headers.get('origin')!==url.origin)return error(403,'origin_rejected');
    if(!db)return error(503,'storage_unavailable');
    if(transfer)return transferPlannerReports(request,db,owner);
    if(collection&&method==='GET'){
      const {results}=await db.prepare(`SELECT report_id AS id, saved_at AS savedAt,
        json_extract(snapshot, '$.capture.report.keyword') AS keyword,
        json_extract(snapshot, '$.capture.report.captureOrigin') AS captureOrigin,
        json_extract(snapshot, '$.capture.report.period[0]') AS periodStart,
        json_extract(snapshot, '$.capture.report.period[1]') AS periodEnd,
        json_extract(snapshot, '$.capture.readOn') AS readOn,
        json_extract(snapshot, '$.receivedAt') AS receivedAt,
        (SELECT json_group_array(json_extract(value,'$.keyword'))
          FROM json_each(snapshot,'$.capture.report.rows')) AS keywordsJson
        FROM planner_reports WHERE owner_key=? ORDER BY saved_at DESC, report_id LIMIT ?`).bind(owner,limit).all();
      return json({reports:results.map(({keywordsJson,...report})=>({...report,keywords:JSON.parse(keywordsJson)})),limit});
    }
    if(method==='POST'){
      const body=await readJson(request,32768);
      if(body instanceof Response)return body;
      const savedAt=new Date().toISOString();
      let report;
      try{report=Opportunity.readPlannerWorkbench(body,savedAt.slice(0,10));}
      catch{return error(422,'invalid_planner_evidence');}
      const {id,snapshot}=await plannerReportEntry(report);
      const inserted=await db.prepare(`INSERT INTO planner_reports (owner_key,report_id,snapshot,saved_at)
        SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM planner_reports WHERE owner_key=?) < ?
        ON CONFLICT(owner_key,report_id) DO NOTHING`).bind(owner,id,snapshot,savedAt,owner,limit).run();
      if(inserted.meta.changes===1)return json({id,savedAt},201);
      const existing=await db.prepare('SELECT saved_at AS savedAt FROM planner_reports WHERE owner_key=? AND report_id=?').bind(owner,id).first();
      if(existing)return json({id,...existing});
      return error(409,'planner_library_full');
    }
    if(method==='DELETE'){
      const result=await db.prepare('DELETE FROM planner_reports WHERE owner_key=? AND report_id=?').bind(owner,reportId).run();
      return result.meta.changes===1?json({id:reportId}):error(404,'not_found');
    }
    const row=await db.prepare('SELECT snapshot FROM planner_reports WHERE owner_key=? AND report_id=?').bind(owner,reportId).first();
    return row?json(JSON.parse(row.snapshot)):error(404,'not_found');
  }

  function privateDiscoveryData(workspace){
    const variants=new Set(workspace.reports.flatMap(report=>(report.variants??[]).map(variant=>variant.id)));
    const references=[workspace.selected,...(workspace.compared??[]),...workspace.manual.map(row=>row.candidateId)]
      .filter(id=>!variants.has(id));
    const researchText=[workspace.topic,...references,
      ...workspace.reports.flatMap(report=>[...report.rows.map(row=>row.keyword),
        ...(report.variants??[]).flatMap(variant=>[variant.name,variant.parentId,variant.planner?.keyword??variant.planner?.topic])]),
      ...workspace.manual.flatMap(row=>[row.source,row.buyerSignal,row.demoIdea,row.searchQuery,row.geographyBasis,
        ...row.relatedSources??[]])].filter(value=>typeof value==='string');
    return researchText.some(value=>token.test(value)||email.test(value)||(!value.startsWith('https://')&&phone.test(value)));
  }

  async function transferDiscoveryWorkspaces(request,db,owner){
    if(request.method==='GET'){
      const {results}=await db.prepare(`SELECT snapshot,saved_at AS savedAt FROM discovery_workspaces
        WHERE owner_key=? ORDER BY saved_at DESC,workspace_id LIMIT ?`).bind(owner,discoveryLibrary.limit).all();
      return json({schema:DiscoverySession.librarySchema,
        workspaces:results.map(({snapshot,savedAt})=>({savedAt,workspace:JSON.parse(snapshot)}))});
    }
    const body=await readJson(request,DiscoverySession.LIBRARY_BUNDLE_LIMIT);
    if(body instanceof Response)return body;
    let workspaces;
    try{({workspaces}=DiscoverySession.readLibraryBundle(body));}
    catch{return error(422,'invalid_discovery_library');}
    if(workspaces.some(({workspace})=>privateDiscoveryData(workspace)))return error(422,'sensitive_data');
    const entries=await Promise.all(workspaces.map(async ({workspace,savedAt})=>{
      const snapshot=JSON.stringify(workspace);
      return {id:await DiscoverySession.discoveryWorkspaceId(snapshot),snapshot,savedAt};
    }));
    const result=await insertLibraryBundle(db,owner,entries,discoveryLibrary);
    return result?json(result):error(409,'discovery_workspace_limit');
  }

  async function discoveryWorkspaces(request,db,owner,url){
    const path='/api/discovery-workspaces',limit=discoveryLibrary.limit;
    const collection=url.pathname===path,id=url.pathname.slice(path.length+1),transfer=id==='transfer';
    const {method}=request;
    const validId=/^[a-f0-9]{64}$/.test(id);
    const usage=method==='GET'&&validId&&['?usage=1','?usage=details'].includes(url.search);
    if(url.search&&!usage||!collection&&!transfer&&!validId)return error(404,'not_found');
    const writable=collection||transfer?'POST':'DELETE';
    if(!['GET',writable].includes(method))return unsupported('GET, '+writable);
    if(method!=='GET'&&request.headers.get('origin')!==url.origin)return error(403,'origin_rejected');
    if(!db)return error(503,'storage_unavailable');
    if(transfer)return transferDiscoveryWorkspaces(request,db,owner);
    if(usage){
      const {results}=await db.prepare(`WITH source AS (
        SELECT owner_key,workspace_id FROM discovery_workspaces WHERE owner_key=? AND workspace_id=?
      ), cases AS (
        SELECT case_id AS id,revision AS currentRevision,json_extract(snapshot,'$.title') AS title,
          archived_at AS archivedAt,updated_at AS updatedAt,snapshot,source.workspace_id AS workspaceId
        FROM opportunity_cases JOIN source USING(owner_key)
      ), links AS (
        SELECT id,title,archivedAt,updatedAt,currentRevision AS revision,0 AS historical
        FROM cases WHERE json_extract(snapshot,'$.discoverySource.id')=workspaceId
        UNION ALL
        SELECT cases.id,title,archivedAt,updatedAt,json_extract(entry.value,'$.revision') AS revision,1 AS historical
        FROM cases,json_each(snapshot,'$.discoveryHistory') AS entry WHERE json_extract(entry.value,'$.discoverySource.id')=workspaceId
      ), counted AS (
        SELECT *,SUM(historical=0) OVER() AS currentCases,SUM(historical=1) OVER() AS historicalRevisions FROM links
      ) SELECT counted.* FROM source LEFT JOIN counted ON TRUE ORDER BY historical,updatedAt DESC,id,revision DESC LIMIT 30`).bind(owner,id).all();
      if(!results.length)return error(404,'not_found');
      const counts={currentCases:results[0].currentCases??0,historicalRevisions:results[0].historicalRevisions??0};
      if(url.search==='?usage=1')return json(counts);
      return json({...counts,references:results.filter(row=>row.id).map(({id,title,archivedAt,revision,historical})=>
        ({id,title,archivedAt,revision,historical:historical===1}))});
    }
    if(collection&&method==='GET'){
      const {results}=await db.prepare(`SELECT workspace_id AS id, saved_at AS savedAt,
        json_extract(snapshot,'$.topic') AS topic, json_extract(snapshot,'$.mode') AS mode,
        json_array_length(snapshot,'$.reports') AS reports, json_array_length(snapshot,'$.manual') AS evidence,
        (SELECT json_group_array(json_extract(value,'$.provider')) FROM json_each(snapshot,'$.reports')) AS providersJson
        FROM discovery_workspaces WHERE owner_key=? ORDER BY saved_at DESC,workspace_id LIMIT ?`).bind(owner,limit).all();
      return json({workspaces:results.map(({providersJson,...row})=>({...row,providers:JSON.parse(providersJson)})),limit});
    }
    if(method==='POST'){
      const body=await readJson(request,1_700_000);
      if(body instanceof Response)return body;
      let workspace;
      try{workspace=DiscoverySession.normalizeWorkspace(body);}
      catch{return error(422,'invalid_discovery_workspace');}
      if(privateDiscoveryData(workspace))return error(422,'sensitive_data');
      const snapshot=JSON.stringify(workspace),savedAt=new Date().toISOString(),workspaceId=await DiscoverySession.discoveryWorkspaceId(snapshot);
      const result=await db.prepare(`INSERT INTO discovery_workspaces (owner_key,workspace_id,snapshot,saved_at)
        SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM discovery_workspaces WHERE owner_key=?) < ?
        ON CONFLICT(owner_key,workspace_id) DO NOTHING`).bind(owner,workspaceId,snapshot,savedAt,owner,limit).run();
      if(result.meta.changes===1)return json({id:workspaceId,savedAt},201);
      const existing=await db.prepare('SELECT saved_at AS savedAt FROM discovery_workspaces WHERE owner_key=? AND workspace_id=?')
        .bind(owner,workspaceId).first();
      return existing?json({id:workspaceId,...existing}):error(409,'discovery_workspace_limit');
    }
    if(method==='DELETE'){
      const result=await db.prepare('DELETE FROM discovery_workspaces WHERE owner_key=? AND workspace_id=?').bind(owner,id).run();
      return result.meta.changes===1?json({id}):error(404,'not_found');
    }
    const row=await db.prepare('SELECT snapshot,saved_at AS savedAt FROM discovery_workspaces WHERE owner_key=? AND workspace_id=?')
      .bind(owner,id).first();
    return row?json({id,savedAt:row.savedAt,workspace:JSON.parse(row.snapshot)}):error(404,'not_found');
  }

  async function api(request, env, url) {
    const { headers, method } = request;
    // Only trust this behind the Sites authentication gateway. Never read
    // identity from an email, query parameter, POST body or service credential.
    const id = headers.get('oai-authenticated-user-id');
    if (!id || id.length > 512 || /[\s,]/.test(id)) return error(401, 'sign_in_required');
    const origin = headers.get('origin'), site = headers.get('sec-fetch-site');
    if (((method === 'PUT' || origin !== null) && origin !== url.origin) ||
        (site !== null && site !== 'same-origin')) return error(403, 'origin_rejected');

    if (url.pathname.startsWith('/api/research/')) return research(request, env, url);

    if(url.pathname==='/api/planner-reports'||url.pathname.startsWith('/api/planner-reports/'))
      return plannerReports(request,env?.DB,await ownerKey(id),url);
    if(url.pathname==='/api/discovery-workspaces'||url.pathname.startsWith('/api/discovery-workspaces/'))
      return discoveryWorkspaces(request,env?.DB,await ownerKey(id),url);

    if (url.pathname === '/api/opportunities' || url.pathname.startsWith('/api/opportunities/')) {
      if (!env?.DB) return error(503, 'storage_unavailable');
      return opportunity(request,env.DB,await ownerKey(id),url);
    }
    const history = url.pathname === '/api/history';
    if (!history && url.pathname !== '/api/workspace') return error(404, 'not_found');
    if (method !== 'GET' && (history || method !== 'PUT')) return unsupported(history ? 'GET' : 'GET, PUT');
    if (!env?.DB) return error(503, 'storage_unavailable');
    const db = env.DB, owner = await ownerKey(id);
    if (method === 'PUT') return write(request, db, owner);
    if (history) {
      const { results } = await db.prepare(`SELECT revision, updated_at AS updatedAt, product_count AS productCount
          FROM workspace_events WHERE owner_key=? ORDER BY revision DESC LIMIT 20`).bind(owner).all();
      return json({ events: results });
    }
    const row = await db.prepare('SELECT revision, snapshot, updated_at FROM workspaces WHERE owner_key=?')
      .bind(owner).first();
    return row
      ? json({ revision: row.revision, state: JSON.parse(row.snapshot), updatedAt: row.updated_at })
      : json({ revision: 0, state: null });
  }

  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      if (url.pathname.startsWith('/api/')) {
        try { return await api(request, env, url); }
        catch { return error(503, 'storage_unavailable'); }
      }
      const key = url.pathname === '/' ? '/index.html' : url.pathname;
      if (!Object.hasOwn(assets, key)) return error(404, 'not_found');
      if (!['GET', 'HEAD'].includes(request.method)) return unsupported('GET, HEAD');
      const [type, text] = assets[key];
      const headers = { ...security, 'content-type': type + '; charset=utf-8' };
      if (key === '/discovery.html') {
        headers['content-security-policy'] += '; frame-src https://www.tiktok.com/player/v1/';
      }
      return new Response(request.method === 'HEAD' ? null : text, {
        headers
      });
    }
  };
}

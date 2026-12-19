export function createOpportunity({Core,DiscoverySession,DiscoveryEngine,json,error,unsupported,readJson}){
 const limit=30;
 const archiveSearchPage=90;
 const plannerHistoryLimit=12;
 const discoveryHistoryLimit=6;
 const decode=raw=>{
  const {sampleBasis=null,plannerHistory=[],discoveryHistory=[],discoverySource,...data}=JSON.parse(raw);
  return {data:{supplierSku:'',variantSpec:'',offerCosts:Core.costDefaults(),plannerEvidence:null,discoveryEvidence:null,retailComparisons:[],supplierQuotes:[],...data},
   sampleBasis,plannerHistory,discoveryHistory,...(discoverySource?{discoverySource}:{})};
 };
 const canonicalToday=()=>new Date(Date.now()+14*3600000).toISOString().slice(0,10);
 const canonicalStamp=value=>typeof value==='string'&&value.length===24&&Number.isFinite(Date.parse(value))&&
  new Date(value).toISOString()===value;
 async function savedPlannerReports(db,owner,row){
  const evidence=Core.plannerEvidence(decode(row.snapshot).data.plannerEvidence,canonicalToday());
  if(!evidence)return json({revision:row.revision,reports:[]});
  const {results}=await db.prepare(`SELECT report_id AS id, snapshot FROM planner_reports
    WHERE owner_key=? AND json_extract(snapshot, '$.capture.readOn')=?
    ORDER BY saved_at DESC,report_id LIMIT ?`).bind(owner,evidence.readOn,Core.plannerLibraryLimit).all();
  const reports=[];
  for(const {id,snapshot} of results){
   const {capture:{report,readOn},receivedAt}=JSON.parse(snapshot);
   if(!Core.sameKeyword(report.keyword,evidence.query))continue;
   const index=Core.plannerIdeas(report,report.keyword,readOn).findIndex(idea=>Core.comparePlannerEvidence(evidence,idea)==='same');
   if(index>=0)reports.push({id,index,readOn,receivedAt,captureOrigin:report.captureOrigin??null});
  }
  return json({revision:row.revision,reports});
 }
 async function savedDiscoveryWorkspaces(db,owner,row,evidenceRevision){
  const {data,discoveryHistory}=decode(row.snapshot);
  const requested=evidenceRevision===null||evidenceRevision===row.revision?data.discoveryEvidence:
   discoveryHistory.find(entry=>entry.revision===evidenceRevision)?.evidence;
  if(requested===undefined)return error(404,'not_found');
  const metadata={revision:row.revision,...(evidenceRevision===null?{}:{evidenceRevision})};
  return json({...metadata,workspaces:await matchingDiscoveryWorkspaces(db,owner,Core.discoveryEvidence(requested,canonicalToday()))});
 }
 async function savedSkuDiscoveryWorkspaces(db,owner,id,skuRevision){
  const row=await db.prepare(`SELECT json_extract(product.value,'$.opportunityDiscovery') AS report
    FROM workspaces, json_each(workspaces.snapshot,'$.products') AS product
    WHERE workspaces.owner_key=? AND json_extract(product.value,'$.id')=? AND json_extract(product.value,'$.opportunity.id')=?`).bind(owner,'op-'+id,id).first();
  if(!row?.report)return error(404,'not_found');
  const record=JSON.parse(row.report);
  const reading=record.revision===skuRevision?record:record.history?.find(entry=>entry.revision===skuRevision);
  if(!reading?.evidence)return error(404,'not_found');
  const evidence=Core.discoveryEvidence(reading.evidence,canonicalToday());
  const [digest,workspaces,opportunity]=await Promise.all([
   Core.discoveryEvidenceDigest(evidence),matchingDiscoveryWorkspaces(db,owner,evidence),
   db.prepare('SELECT revision,snapshot FROM opportunity_cases WHERE owner_key=? AND case_id=?').bind(owner,id).first()
  ]);
  const verifiedSource=verifiedSkuDiscoverySource(opportunity,evidence,skuRevision,workspaces);
  if(verifiedSource){
   const index=workspaces.findIndex(row=>row.id===verifiedSource.id&&row.candidateId===verifiedSource.candidateId);
   workspaces.unshift(workspaces.splice(index,1)[0]);
  }
  return json({skuRevision,asOf:evidence.asOf,digest,workspaces,...(verifiedSource?{verifiedSource}:{})});
 }
 function verifiedSkuDiscoverySource(opportunity,evidence,skuRevision,workspaces){
  if(!opportunity||!workspaces.length)return null;
  const {data,discoverySource,discoveryHistory}=decode(opportunity.snapshot);
  const matches=[{revision:opportunity.revision,evidence:data.discoveryEvidence,discoverySource},...discoveryHistory]
   .filter(item=>item.discoverySource&&item.evidence?.asOf===evidence.asOf&&Core.compareDiscoveryEvidence(item.evidence,evidence)==='same');
  const exact=matches.find(item=>item.revision===skuRevision)?.discoverySource;
  const distinct=new Map(matches.map(({discoverySource:source})=>[source.id+'/'+source.candidateId,source]));
  const preferred=exact??(distinct.size===1?[...distinct.values()][0]:null);
  return preferred&&workspaces.some(row=>row.id===preferred.id&&row.candidateId===preferred.candidateId)?preferred:null;
 }
 async function matchingDiscoveryWorkspaces(db,owner,evidence){
  if(!evidence)return [];
  const {results}=await db.prepare(`SELECT workspace_id AS id,snapshot,saved_at AS savedAt
    FROM discovery_workspaces WHERE owner_key=? AND lower(json_extract(snapshot,'$.topic'))=?
    ORDER BY saved_at DESC,workspace_id LIMIT ?`).bind(owner,DiscoverySession.keyText(evidence.topic),DiscoverySession.LIBRARY_LIMIT).all();
  const workspaces=[];
  for(const {id,snapshot,savedAt} of results){
   const match=matchDiscoveryWorkspace(snapshot,evidence);
   if(match)workspaces.push({id,savedAt,...match});
  }
  return workspaces;
 }
 function matchDiscoveryWorkspace(snapshot,evidence){
  const workspace=JSON.parse(snapshot),{topic,manual,mode}=workspace;
  const {candidates}=DiscoveryEngine.discover({...workspace,asOf:evidence.asOf,candidateRules:workspace.candidateRules??1});
  const candidate=candidates.find(item=>Core.sameKeyword(item.name,evidence.candidate));
  if(!candidate?.keywordRows.length)return null;
  const projected=DiscoverySession.opportunityPayload(candidate,topic,evidence.asOf).evidence;
  return Core.compareDiscoveryEvidence(evidence,projected)==='same'?{mode,candidateId:candidate.id,evidenceCount:manual.length}:null;
 }
 function matchSocialDiscoveryWorkspace(snapshot,candidateId,data,today){
  const workspace=JSON.parse(snapshot),{manual,mode}=workspace;
  if(mode!=='live'||!data.observations.length)return false;
  const {candidates}=DiscoveryEngine.discover({...workspace,asOf:today,candidateRules:workspace.candidateRules??1});
  const candidate=candidates.find(item=>item.id===candidateId);
  if(!candidate||![data.title,data.keyword].some(label=>Core.sameKeyword(label,candidate.name)))return false;
  return manual.some(row=>row.kind==='social'&&row.candidateId===candidateId&&row.geography!=='outside_us'&&
   !DiscoveryEngine.socialAvailabilityIssue(row.availability)&&[row.source,...row.relatedSources??[]].some(value=>{
    const websiteDemo=row.signalType==='demo'&&value===row.source&&!DiscoverySession.socialLink(value)&&
     row.date<=today&&!DiscoveryEngine.manualCheck(row,row.date);
    const url=Core.observationReference(DiscoverySession.opportunitySocialReference(value,websiteDemo));
    return url&&data.observations.some(observation=>observation.url===url&&observation.date===row.date&&
     (!websiteDemo||observation.kind==='context'));
   }));
 }
 async function decideSample(request,db,owner,url){
  if(url.search)return error(404,'not_found');
  const retention=12;
  const getTarget=id=>db.prepare('SELECT revision,snapshot,archived_at FROM opportunity_cases WHERE owner_key=? AND case_id=?').bind(owner,id).first();
  const getView=async()=>{
   const {results}=await db.prepare(`SELECT d.revision,d.case_id AS id,d.case_revision AS caseRevision,
      d.case_title AS title,d.reason,d.updated_at AS updatedAt,c.revision AS currentRevision,c.archived_at AS archivedAt,
      json_extract(c.snapshot,'$.title') AS currentTitle
     FROM opportunity_sample_decisions d LEFT JOIN opportunity_cases c ON c.owner_key=d.owner_key AND c.case_id=d.case_id
     WHERE d.owner_key=? ORDER BY d.revision DESC LIMIT ?`).bind(owner,retention).all();
   const [decision=null,...history]=results.map(({id,caseRevision,title,currentRevision,archivedAt,currentTitle,...row})=>({
    ...row,target:id?{id,revision:caseRevision,title}:null,
    current:currentRevision?{id,revision:currentRevision,title:currentTitle,archivedAt}:null,
    status:!id?'none':archivedAt||currentRevision!==caseRevision?'stale':'selected'
   }));
   return json({revision:decision?.revision??0,decision,history});
  };
  if(request.method==='GET')return getView();
  if(request.method!=='PUT')return unsupported('GET, PUT');
  const body=await readJson(request,2400);
  if(body instanceof Response)return body;
  let input;
  try{input=Core.sampleDecision(body);}catch(e){return error(422,e.message);}
  const {revision,target,reason}=input;
  const getRevision=()=>db.prepare('SELECT MAX(revision) AS revision FROM opportunity_sample_decisions WHERE owner_key=?').bind(owner).first();
  const previous=await getRevision();
  if((previous.revision??0)!==revision)return error(409,'sample_decision_conflict');
  let title=null;
  if(target){
   const current=await getTarget(target.id);
   if(!current)return error(404,'not_found');
   if(current.revision!==target.revision||current.archived_at)return error(409,'sample_target_changed');
   const {data,sampleBasis}=decode(current.snapshot);
   if(!Core.sampleEligible(Core.review(data,canonicalToday(),sampleBasis).state))return error(422,'sample_target_ineligible');
   title=data.title;
  }
  const id=target?.id??null,caseRevision=target?.revision??null,updatedAt=new Date().toISOString();
  const [saved]=await db.batch([
   db.prepare(`INSERT INTO opportunity_sample_decisions(owner_key,revision,case_id,case_revision,case_title,reason,updated_at)
     SELECT ?,?,?,?,?,?,?
     WHERE ?=COALESCE((SELECT MAX(revision) FROM opportunity_sample_decisions WHERE owner_key=?),0)
       AND (? IS NULL OR EXISTS(SELECT 1 FROM opportunity_cases WHERE owner_key=? AND case_id=? AND revision=? AND archived_at IS NULL))`)
    .bind(owner,revision+1,id,caseRevision,title,reason,updatedAt,revision,owner,id,owner,id,caseRevision),
   db.prepare(`DELETE FROM opportunity_sample_decisions WHERE owner_key=? AND revision<=
     (SELECT MAX(revision) FROM opportunity_sample_decisions WHERE owner_key=?)-?`).bind(owner,owner,retention)
  ]);
  if(saved.meta.changes===1)return getView();
  const latest=await getRevision();
  return error(409,latest.revision===previous.revision?'sample_target_changed':'sample_decision_conflict');
 }
 return async function opportunity(request,db,owner,url){
  if(url.pathname==='/api/opportunities/sample-decision')return decideSample(request,db,owner,url);
  const parts=url.pathname.slice('/api/opportunities'.length).split('/');
  if(parts[0]!==''||parts.length>3||(parts.length>=2&&!Core.validId(parts[1]))||
     (parts.length===3&&!['planner-reports','discovery-workspaces'].includes(parts[2])))return error(404,'not_found');
  const id=parts[1];
  if(!id){
   if(request.method!=='GET')return unsupported('GET');
   const params=url.searchParams,view=params.get('view'),before=params.get('before'),include=params.get('include');
   const archived=view==='archived',combined=view==='all';
   const candidate=params.get('candidate')?.trim().toLowerCase()??null;
   const listParams=['view','before','q','include','candidate'];
   if((view!==null&&!archived&&!combined)||(combined&&candidate===null)||(before!==null&&!archived)||
      (include!==null&&(!['planner','research'].includes(include)||archived))||
      (candidate!==null&&(params.has('q')||include!==null))||
      listParams.some(key=>params.getAll(key).length>1)||
      [...params.keys()].some(key=>!listParams.includes(key)))return error(404,'not_found');
   if(candidate!==null&&(candidate.length>240||!/^[a-z0-9]+(?: [a-z0-9]+)*$/.test(candidate)))
    return error(422,'invalid_case_search');
   let terms;
   try{terms=Core.caseSearchTerms(params.get('q')??'');}catch(e){return error(422,e.message);}
   const [date,previousId,...extra]=before?.split('|')??[];
   if(before!==null&&(!canonicalStamp(date)||!Core.validId(previousId)||extra.length))return error(422,'invalid_cursor');
   const columns='case_id AS id, revision, updated_at AS updatedAt, archived_at AS archivedAt, snapshot';
   const cursorFilter=date?' AND (archived_at, case_id)<(?,?)':'';
   const candidateFilter=candidate===null?'':" AND json_type(snapshot, '$.discoveryEvidence.candidate')='text' AND lower(json_extract(snapshot, '$.discoveryEvidence.candidate'))=?";
   const bindings=candidate===null?[owner]:[owner,candidate];
   const scanLimit=terms.length?archiveSearchPage:limit;
   const archiveSql=`SELECT ${columns} FROM opportunity_cases
      WHERE owner_key=? AND archived_at IS NOT NULL${candidateFilter}${cursorFilter}
      ORDER BY archived_at DESC,case_id DESC LIMIT ?`;
   const activeSql=`SELECT ${columns} FROM opportunity_cases WHERE owner_key=? AND archived_at IS NULL${candidateFilter}
      ORDER BY updated_at DESC,case_id LIMIT ?`;
   const decodeRow=({snapshot,...row})=>({row,...decode(snapshot)});
   const cursor=row=>row?row.archivedAt+'|'+row.id:null;
   const today=canonicalToday();
   const summary=({row,data,sampleBasis})=>({...row,title:data.title,state:Core.review(data,today,sampleBasis).state,
     keyword:data.keyword,plannerKeyword:data.plannerEvidence?.keyword??'',
     ...(candidate!==null?{discoveryTopic:data.discoveryEvidence.topic}:{}),
     ...(include==='planner'||include==='research'?{plannerEvidence:data.plannerEvidence}: {})});
   if(combined){
    const {results}=await db.prepare(`WITH active AS (${activeSql}), archived AS (${archiveSql})
       SELECT * FROM (SELECT * FROM active UNION ALL SELECT * FROM archived)
       ORDER BY archivedAt DESC, CASE WHEN archivedAt IS NULL THEN updatedAt END DESC,
         CASE WHEN archivedAt IS NULL THEN id END ASC, id DESC`).bind(...bindings,limit,...bindings,limit+1).all();
    const older=results.filter(row=>row.archivedAt);
    const rows=results.filter(row=>!row.archivedAt).concat(older.slice(0,limit));
    return json({cases:rows.map(decodeRow).map(summary),limit,next:cursor(older.length>limit?older[limit-1]:null)});
   }
   const query=archived?db.prepare(archiveSql).bind(...bindings,...(date?[date,previousId]:[]),scanLimit+1):
    db.prepare(activeSql).bind(...bindings,limit);
   const {results}=await query.all();
   const scanned=results.slice(0,scanLimit);
   const matches=scanned.map(decodeRow).filter(({data})=>Core.caseMatchesSearch(data,terms));
   const rows=matches.slice(0,limit);
   const last=matches.length>limit?rows.at(-1).row:results.length>scanLimit?scanned.at(-1):null;
   if(include==='research'){
    const summarize=async item=>{
     const [discoveryDigest,retailDigest]=await Promise.all([
      Core.discoveryEvidenceDigest(item.data.discoveryEvidence),
      Core.retailComparisonDigest(item.data.retailComparisons)
     ]);
     return {...summary(item),discoveryDigest,retailDigest};
    };
    const cases=await Promise.all(rows.map(summarize));
    if(terms.length)return json({cases,limit});
    const listed=new Set(cases.map(item=>item.id));
    const {results:linked}=await db.prepare(`SELECT ${columns} FROM opportunity_cases
      WHERE owner_key=? AND case_id IN (
       SELECT json_extract(product.value,'$.opportunity.id') FROM workspaces,
        json_each(workspaces.snapshot,'$.products') AS product WHERE workspaces.owner_key=?
      ) LIMIT 250`).bind(owner,owner).all();
    const linkedCases=await Promise.all(linked.filter(item=>!listed.has(item.id)).map(decodeRow).map(summarize));
    return json({cases,limit,linkedCases});
   }
   return json({cases:rows.map(summary),limit,...(archived?{next:cursor(last)}:{})});
  }
  let evidenceRevision=null,skuRevision=null;
  if(url.search){
   const entries=[...url.searchParams], [key,value]=entries[0]??[];
   if(parts[2]!=='discovery-workspaces'||entries.length!==1||!['revision','skuRevision'].includes(key)||
      !/^[1-9]\d{0,15}$/.test(value)||!Number.isSafeInteger(Number(value)))return error(404,'not_found');
   if(key==='revision')evidenceRevision=Number(value);
   else skuRevision=Number(value);
  }
  const get=()=>db.prepare('SELECT revision,snapshot,updated_at,archived_at FROM opportunity_cases WHERE owner_key=? AND case_id=?').bind(owner,id).first();
  if(parts.length===3){
   if(request.method!=='GET')return unsupported('GET');
   const row=await get();
   if(!row)return error(404,'not_found');
   if(skuRevision!==null)return savedSkuDiscoveryWorkspaces(db,owner,id,skuRevision);
   return parts[2]==='planner-reports'?savedPlannerReports(db,owner,row):savedDiscoveryWorkspaces(db,owner,row,evidenceRevision);
  }
  const conflict=revision=>json({error:'revision_conflict',revision},409);
  const writeRevision=async (write,writeId,assessment,action='save')=>{
   const [result]=await db.batch([write,
    db.prepare(`INSERT INTO opportunity_reviews (owner_key, case_id, revision, decision, updated_at, action)
       SELECT owner_key,case_id,revision,?,updated_at,? FROM opportunity_cases WHERE owner_key=? AND case_id=? AND write_id=?`)
     .bind(JSON.stringify(assessment),action,owner,id,writeId),
    db.prepare(`DELETE FROM opportunity_reviews WHERE owner_key=? AND case_id=? AND revision <=
       (SELECT revision-40 FROM opportunity_cases WHERE owner_key=? AND case_id=? AND write_id=?)`).bind(owner,id,owner,id,writeId)]);
   return result.meta.changes===1;
  };
  if(request.method==='GET'){
   const row=await get();
   if(!row)return error(404,'not_found');
   const {data,sampleBasis,plannerHistory,discoveryHistory,discoverySource}=decode(row.snapshot);
   const {results}=await db.prepare(`SELECT revision,decision,updated_at AS updatedAt,action FROM opportunity_reviews
     WHERE owner_key=? AND case_id=? AND revision<=? ORDER BY revision DESC LIMIT 12`).bind(owner,id,row.revision).all();
   return json({id,data,revision:row.revision,updatedAt:row.updated_at,archivedAt:row.archived_at,sampleBasis,plannerHistory,discoveryHistory,
    ...(discoverySource?{discoverySource}:{}),
    assessment:Core.review(data,canonicalToday(),sampleBasis),
    history:results.map(x=>({revision:x.revision,updatedAt:x.updatedAt,action:x.action,assessment:JSON.parse(x.decision)}))});
  }
  if(request.method!=='PUT')return unsupported('GET, PUT');
  const body=await readJson(request,32000);
  if(body instanceof Response)return body;
  const {revision,data,recordMeasurement=false,discoverySource:requestedSource}=body??{};
  if(!body||typeof body!=='object'||!Number.isSafeInteger(revision)||revision<0||revision>=Number.MAX_SAFE_INTEGER)
   return error(422,'invalid_case');
  if(Object.hasOwn(body,'archived')){
   const {archived}=body;
   if(Object.keys(body).length!==2||typeof archived!=='boolean'||revision===0)return error(422,'invalid_case');
   const current=await get();
   if(!current)return error(404,'not_found');
   if(current.revision!==revision)return conflict(current.revision);
   const snapshot=decode(current.snapshot),assessment=Core.review(snapshot.data,canonicalToday(),snapshot.sampleBasis);
   if(!!current.archived_at===archived)return json({id,revision,archivedAt:current.archived_at,updatedAt:current.updated_at,...snapshot,assessment});
   const updatedAt=new Date().toISOString(),archivedAt=archived?updatedAt:null,writeId=crypto.randomUUID();
   const write=db.prepare(`UPDATE opportunity_cases SET archived_at=?,revision=revision+1,write_id=?,updated_at=?,decision_state=?
     WHERE owner_key=? AND case_id=? AND revision=?
       AND (? IS NOT NULL OR (SELECT COUNT(*) FROM opportunity_cases WHERE owner_key=? AND archived_at IS NULL) < ?)`)
    .bind(archivedAt,writeId,updatedAt,assessment.state,owner,id,revision,archivedAt,owner,limit);
   const action=archived?'archive':'restore';
   if(await writeRevision(write,writeId,assessment,action))return json({id,revision:revision+1,archivedAt,updatedAt,...snapshot,assessment});
   const latest=await get();
   if(!latest)return error(404,'not_found');
   return latest.revision!==revision?conflict(latest.revision):error(409,'case_limit');
  }
  if(Object.keys(body).some(k=>!['revision','data','recordMeasurement','discoverySource'].includes(k))||typeof recordMeasurement!=='boolean'||
    requestedSource!==undefined&&!Core.validDiscoverySource(requestedSource))
   return error(422,'invalid_case');
  let clean;
  const today=canonicalToday();
  try{clean=Core.profile(data,today);}catch(e){return error(422,e.message);}
  const existing=revision>0?await get():null;
  if(revision>0&&!existing)return error(404,'not_found');
  if(existing&&existing.revision!==revision)return conflict(existing.revision);
  if(existing?.archived_at)return error(409,'case_archived');
  const previous=existing?decode(existing.snapshot):null;
  let sampleBasis=previous?.sampleBasis??null;
  if(recordMeasurement){
   sampleBasis=Core.bindMeasurement(clean);
   if(!sampleBasis)return error(422,'measurement_scope_required');
  }else if((clean.observed!==null||clean.resultDate||clean.observedNote)&&
    ['observed','resultDate','observedNote'].some(k=>clean[k]!==previous?.data[k])){
   return error(422,'measurement_confirmation_required');
  }
  const assessment=Core.review(clean,today,sampleBasis),updatedAt=new Date().toISOString(),writeId=crypto.randomUUID();
  const lastReading=previous?.data.plannerEvidence;
  const didChange=lastReading&&(!clean.plannerEvidence||Core.comparePlannerEvidence(lastReading,clean.plannerEvidence)!=='same');
  const plannerHistory=didChange?[
   {revision,replacedAt:updatedAt,evidence:lastReading},...previous.plannerHistory
  ].slice(0,plannerHistoryLimit):previous?.plannerHistory??[];
  const previousDiscovery=previous?.data.discoveryEvidence;
  const sameDiscovery=previousDiscovery&&Core.compareDiscoveryEvidence(previousDiscovery,clean.discoveryEvidence)==='same';
  let discoverySource=sameDiscovery&&previousDiscovery.asOf===clean.discoveryEvidence.asOf?previous.discoverySource:undefined;
  const candidateSource=requestedSource??(!previousDiscovery&&!clean.discoveryEvidence?previous?.discoverySource:null);
  if(candidateSource){
   const row=await db.prepare('SELECT snapshot FROM discovery_workspaces WHERE owner_key=? AND workspace_id=?').bind(owner,candidateSource.id).first();
   const matches=row&&(clean.discoveryEvidence?
    matchDiscoveryWorkspace(row.snapshot,clean.discoveryEvidence)?.candidateId===candidateSource.candidateId:
    matchSocialDiscoveryWorkspace(row.snapshot,candidateSource.candidateId,clean,today));
   if(matches)discoverySource=candidateSource;
  }
  const keepDiscoveryHistory=previousDiscovery&&(!sameDiscovery||previous.discoverySource&&previousDiscovery.asOf!==clean.discoveryEvidence.asOf);
  const discoveryHistory=keepDiscoveryHistory?
   [{revision,replacedAt:updatedAt,evidence:previousDiscovery,...(previous.discoverySource?{discoverySource:previous.discoverySource}:{})},
    ...previous.discoveryHistory].slice(0,discoveryHistoryLimit):previous?.discoveryHistory??[];
  const snapshot=JSON.stringify({...clean,sampleBasis,plannerHistory,discoveryHistory,discoverySource});
  const write=revision===0
   ?db.prepare(`INSERT INTO opportunity_cases (owner_key,case_id,revision,snapshot,decision_state,write_id,updated_at)
     SELECT ?,?,1,?,?,?,? WHERE (SELECT COUNT(*) FROM opportunity_cases WHERE owner_key=? AND archived_at IS NULL) < ?
     ON CONFLICT(owner_key,case_id) DO NOTHING`).bind(owner,id,snapshot,assessment.state,writeId,updatedAt,owner,limit)
   :db.prepare(`UPDATE opportunity_cases SET revision=revision+1,snapshot=?,decision_state=?,write_id=?,updated_at=?
     WHERE owner_key=? AND case_id=? AND revision=? AND archived_at IS NULL`).bind(snapshot,assessment.state,writeId,updatedAt,owner,id,revision);
  if(await writeRevision(write,writeId,assessment))return json({id,revision:revision+1,updatedAt,archivedAt:null,data:clean,sampleBasis,plannerHistory,discoveryHistory,discoverySource,assessment},revision===0?201:200);
  const current=await get();
  return current
   ?conflict(current.revision)
   :error(revision===0?409:404,revision===0?'case_limit':'not_found');
 };
}

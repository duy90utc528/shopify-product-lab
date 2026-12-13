export function createOpportunity({Core,json,error,unsupported,readJson}){
 const validId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
 const decode=raw=>{
  const {sampleBasis=null,...data}=JSON.parse(raw);
  return {data:{supplierSku:'',variantSpec:'',offerCosts:Core.costDefaults(),...data},sampleBasis};
 };
 const canonicalToday=()=>new Date(Date.now()+14*3600000).toISOString().slice(0,10);
 return async function opportunity(request,db,owner,url){
  const parts=url.pathname.slice('/api/opportunities'.length).split('/');
  if(url.search||parts[0]!==''||parts.length>2||(parts.length===2&&!validId(parts[1])))return error(404,'not_found');
  const id=parts[1];
  if(!id){
   if(request.method!=='GET')return unsupported('GET');
   const {results}=await db.prepare(`SELECT case_id AS id, revision, updated_at AS updatedAt,snapshot
     FROM opportunity_cases WHERE owner_key=? ORDER BY updated_at DESC,case_id LIMIT 30`).bind(owner).all();
   const today=canonicalToday();
   return json({cases:results.map(({snapshot,...row})=>{
    const {data,sampleBasis}=decode(snapshot);
    return {...row,title:data.title,state:Core.review(data,today,sampleBasis).state};
   }),limit:30});
  }
  const get=()=>db.prepare('SELECT revision,snapshot,updated_at FROM opportunity_cases WHERE owner_key=? AND case_id=?').bind(owner,id).first();
  if(request.method==='GET'){
   const row=await get();
   if(!row)return error(404,'not_found');
   const {data,sampleBasis}=decode(row.snapshot);
   const {results}=await db.prepare(`SELECT revision,decision,updated_at AS updatedAt FROM opportunity_reviews
     WHERE owner_key=? AND case_id=? ORDER BY revision DESC LIMIT 12`).bind(owner,id).all();
   return json({id,data,revision:row.revision,updatedAt:row.updated_at,sampleBasis,assessment:Core.review(data,canonicalToday(),sampleBasis),
     history:results.map(x=>({revision:x.revision,updatedAt:x.updatedAt,assessment:JSON.parse(x.decision)}))});
  }
  if(request.method!=='PUT')return unsupported('GET, PUT');
  const body=await readJson(request,32000);
  if(body instanceof Response)return body;
  const {revision,data,recordMeasurement=false}=body??{};
  if(!body||typeof body!=='object'||Object.keys(body).some(k=>!['revision','data','recordMeasurement'].includes(k))||typeof recordMeasurement!=='boolean'||!Number.isSafeInteger(revision)||revision<0||revision>=Number.MAX_SAFE_INTEGER)
   return error(422,'invalid_case');
  let clean;
  const today=canonicalToday();
  try{clean=Core.profile(data,today);}catch(e){return error(422,e.message);}
  const existing=revision>0?await get():null;
  if(revision>0&&!existing)return error(404,'not_found');
  if(existing&&existing.revision!==revision)return json({error:'revision_conflict',revision:existing.revision},409);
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
  const snapshot=JSON.stringify({...clean,sampleBasis});
  const write=revision===0
   ?db.prepare(`INSERT INTO opportunity_cases (owner_key,case_id,revision,snapshot,decision_state,write_id,updated_at)
     SELECT ?,?,1,?,?,?,? WHERE (SELECT COUNT(*) FROM opportunity_cases WHERE owner_key=?)<30
     ON CONFLICT(owner_key,case_id) DO NOTHING`).bind(owner,id,snapshot,assessment.state,writeId,updatedAt,owner)
   :db.prepare(`UPDATE opportunity_cases SET revision=revision+1,snapshot=?,decision_state=?,write_id=?,updated_at=?
     WHERE owner_key=? AND case_id=? AND revision=?`).bind(snapshot,assessment.state,writeId,updatedAt,owner,id,revision);
  const [res]=await db.batch([write,
   db.prepare(`INSERT INTO opportunity_reviews (owner_key,case_id,revision,decision,updated_at)
     SELECT owner_key,case_id,revision,?,updated_at FROM opportunity_cases WHERE owner_key=? AND case_id=? AND write_id=?`)
    .bind(JSON.stringify(assessment),owner,id,writeId),
   db.prepare(`DELETE FROM opportunity_reviews WHERE owner_key=? AND case_id=? AND revision <=
     (SELECT revision-40 FROM opportunity_cases WHERE owner_key=? AND case_id=? AND write_id=?)`).bind(owner,id,owner,id,writeId)]);
  if(res.meta.changes===1)return json({id,revision:revision+1,updatedAt,data:clean,sampleBasis,assessment},revision===0?201:200);
  const current=await get();
  return current
   ?json({error:'revision_conflict',revision:current.revision},409)
   :error(revision===0?409:404,revision===0?'case_limit':'not_found');
 };
}

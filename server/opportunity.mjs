export function createOpportunity({Core,json,error,unsupported,readJson}){
 const validId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
 const canonicalToday=()=>new Date(Date.now()+14*3600000).toISOString().slice(0,10);
 return async function opportunity(request,db,owner,url){
  const parts=url.pathname.slice('/api/opportunities'.length).split('/');
  if(url.search||parts[0]!==''||parts.length>2||(parts.length===2&&!validId(parts[1])))return error(404,'not_found');
  const id=parts[1];
  if(!id){
   if(request.method!=='GET')return unsupported('GET');
   const {results}=await db.prepare(`SELECT case_id AS id, revision, updated_at AS updatedAt,
     json_extract(snapshot,'$.title') AS title, decision_state AS state
     FROM opportunity_cases WHERE owner_key=? ORDER BY updated_at DESC,case_id LIMIT 30`).bind(owner).all();
   return json({cases:results,limit:30});
  }
  const get=()=>db.prepare('SELECT revision,snapshot,updated_at FROM opportunity_cases WHERE owner_key=? AND case_id=?').bind(owner,id).first();
  if(request.method==='GET'){
   const row=await get();
   if(!row)return error(404,'not_found');
   const data=JSON.parse(row.snapshot);
   const {results}=await db.prepare(`SELECT revision,decision,updated_at AS updatedAt FROM opportunity_reviews
     WHERE owner_key=? AND case_id=? ORDER BY revision DESC LIMIT 12`).bind(owner,id).all();
   return json({id,data,revision:row.revision,updatedAt:row.updated_at,assessment:Core.review(data,canonicalToday()),
     history:results.map(x=>({revision:x.revision,updatedAt:x.updatedAt,assessment:JSON.parse(x.decision)}))});
  }
  if(request.method!=='PUT')return unsupported('GET, PUT');
  const body=await readJson(request,32000);
  if(body instanceof Response)return body;
  const {revision,data}=body??{};
  if(!body||typeof body!=='object'||Object.keys(body).length!==2||!Number.isSafeInteger(revision)||revision<0||revision>=Number.MAX_SAFE_INTEGER)
   return error(422,'invalid_case');
  let clean;
  const today=canonicalToday();
  try{clean=Core.profile(data,today);}catch(e){return error(422,e.message);}
  const assessment=Core.review(clean,today), updatedAt=new Date().toISOString(), writeId=crypto.randomUUID(), snapshot=JSON.stringify(clean);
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
  if(res.meta.changes===1)return json({id,revision:revision+1,updatedAt,data:clean,assessment},revision===0?201:200);
  const current=await get();
  return current
   ?json({error:'revision_conflict',revision:current.revision},409)
   :error(revision===0?409:404,revision===0?'case_limit':'not_found');
 };
}

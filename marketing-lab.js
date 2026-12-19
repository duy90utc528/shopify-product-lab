/* OneLab · deterministic marketing planner. Saved opportunity briefs are read on demand. */
(function(root){
'use strict';
const intentNames={buy:'Mua hàng',compare:'So sánh',learn:'Tìm hiểu',navigate:'Điều hướng',unknown:'Chưa rõ'};
const KEYS='onelab-keywords/v1', PLAN='onelab-marketing/v1';
const Opportunity=typeof module!=='undefined'?require('./opportunity-core.js'):root.OpportunityCore;
const Session=typeof module!=='undefined'?require('./discovery-session.js'):root.DiscoverySession;
const Lab=typeof module!=='undefined'?require('./core.js'):root.Lab;
const opportunityStates={research:'Cần nghiên cứu',sample:'Chưa đủ điều kiện thử bán',
 organic:'Có thể thử organic nhỏ',stop:'Dừng hoặc sửa giả thuyết'};
const slots=['hero','story','proof','offer','delivery','faq','cta'];
const titles={en:['First impression','How it works','What we tested','What you get','Shipping & returns','Before you order','Next step'],vi:['Mở đầu','Cách sử dụng','Điều đã kiểm tra','Ưu đãi','Giao hàng & đổi trả','Trước khi đặt hàng','Hành động']};
const fields={
 product:['Tên sản phẩm','Mini needlepoint charm kit'],
 audience:['Khách hàng & bối cảnh','First-time stitchers crafting with a friend'],
 phrase:['Cách khách diễn đạt, đã ẩn danh','Ghi theo nguồn. Không dùng như lời chứng thực.'],
 origin:['Nguồn của cách diễn đạt','URL công khai hoặc mã ghi chú, ngày quan sát'],
 pain:['Vấn đề trong tình huống đó','Choosing thread for the first stitch'],
 objection:['Câu hỏi cản trở mua','Do I need extra tools?'],
 alternative:['Giải pháp khách đang dùng','Two separate kits'],
 mechanism:['Điểm khác biệt cần quay thử','Separate thread packs, one per person'],
 proof:['Kết quả thực tế có thể công bố','Chỉ nhập kết quả của phép thử đã làm'],
 reference:['Mã bằng chứng nội bộ + ngày','Mã video mở hộp hoặc phiếu kiểm mẫu'],
 offer:['Giá, số lượng và những gì đi kèm','Nêu rõ phần phải mua thêm'],
 shipping:['Phí, vùng và thời gian giao','Theo điều kiện nhà cung cấp đã kiểm tra'],
 returns:['Điều kiện đổi và hoàn tiền','Thời hạn, phí và ngoại lệ'],
 answer:['Câu trả lời đã kiểm chứng cho khách','Trả lời đúng câu hỏi cản trở mua']
};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function check(ok,message='Sai định dạng dữ liệu.'){if(!ok)throw Error(message)}
function text(x,n=1500){
 if(x===null||x===undefined)return '';
 check(typeof x==='string'&&x.length<=n&&!/[\x00-\x08\x0b-\x0c\x0e-\x1f]/.test(x),'Một trường không phải văn bản hoặc vượt '+n+' ký tự.');
 check(!/(?:\b[\w.+-]+@[\w.-]+\.[a-z]{2,}|github_pat_|ghp_|shpat_|sk-(?:proj-)?[a-z0-9_-]{16}|Bearer\s+\S+)/i.test(x),'Xóa email hoặc thông tin truy cập trước khi nhập.');
 return x.trim();
}
function detect(keyword,declared=''){
 const rules=[
 ['buy',/\b(buy|order|price|coupon|where to get|shipping|for sale|transactional|purchase)\b|mua hàng|đặt mua|giá bao nhiêu|giao dịch/i],
 ['compare',/\b(vs|versus|comparison|compare|review|best|commercial|alternative|worth it)\b|so sánh|thương mại|đánh giá/i],
 ['learn',/\b(how|what|beginner|guide|tutorial|diy|informational|learn|tips)\b|tìm hiểu|thông tin|hướng dẫn/i],
 ['navigate',/\b(login|official|navigational|website|sign in|navigate)\b|điều hướng/i]];
 if(declared==='solve')return 'learn';
 if(Object.hasOwn(intentNames,declared)&&declared!=='unknown')return declared;
 return rules.find(([,r])=>r.test(declared))?.[0]||rules.find(([,r])=>r.test(keyword))?.[0]||'unknown';
}
function parseRows(data){
 check(data?.schema===KEYS&&Array.isArray(data.rows)&&data.rows.length>0&&data.rows.length<=5000,'Chọn JSON onelab-keywords/v1 gồm 1–5.000 từ khóa.');
 return data.rows.map((item,i)=>{
  check(item&&typeof item==='object'&&!Array.isArray(item));
  const row={keyword:text(item.keyword,300),provider:text(item.provider,150),note:text(item.note,1500),intent:text(item.intent,150),runAt:text(Object.hasOwn(item,'runAt')?item.runAt:data.runAt,80),reportId:text(item.reportId,80),market:text(item.market,32),platform:text(item.platform,32),startDate:text(item.startDate,10),endDate:text(item.endDate,10)};
  check(row.keyword&&row.provider,'Dòng '+(i+1)+' thiếu từ khóa hoặc nguồn.');
  for(const key of ['volume','clicks','impressions','cpc']){
   const v=item[key];if(v===null||v===undefined||v==='')continue;
   check((typeof v==='number'||(typeof v==='string'&&/^\d+(?:\.\d+)?$/.test(v)))&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1e15,'Kiểm tra cột '+key+' ở dòng '+(i+1));
   row[key]=Number(v);
  }
  if(item.volumeRange!=null){
   const {lower,upper}=item.volumeRange;
   check(row.volume===undefined&&Number.isSafeInteger(lower)&&lower>=0&&Number.isSafeInteger(upper)&&upper>lower&&upper<=1e12,'Khoảng volume không hợp lệ ở dòng '+(i+1));
   row.volumeRange={lower,upper};
  }
  if(row.provider==='social_observation'&&item.socialDemo!=null){
   const source=Session.demoReference(item.socialDemo.source),idea=text(item.socialDemo.idea,240);
   check(source&&idea&&!idea.includes('@'),'Cảnh demo cần link bài công khai và ghi chú đã ẩn danh.');
   row.socialDemo={source,idea};
  }
  return row;
 });
}
const classify=r=>detect(r.keyword,r.intent);
// Do not compare impression counts to monthly demand, or infer purchases from either.
function diagnose(r){
 const searchConsole=['gsc','gsc_csv'].includes(r.provider);
 const ctr=searchConsole&&r.impressions>0&&r.clicks!=null&&r.clicks<=r.impressions?r.clicks/r.impressions:null;
 let action='Chưa đo lưu lượng. Đối chiếu bằng Search Console hoặc liên kết UTM riêng trước khi so sánh góc.';
 if(searchConsole){
  action=ctr!==null?(r.clicks===0?'Có hiển thị nhưng chưa có nhấp. Thử sửa tiêu đề khớp câu hỏi rồi so CTR trong cùng nhóm vị trí.':'Có lượt nhấp vào website. Đối chiếu trang đích, phiên thêm giỏ và đơn theo cùng kỳ, không gán đơn cho truy vấn.')
   :r.clicks>r.impressions?'Lượt nhấp vượt lượt hiển thị. Kiểm tra lại báo cáo trước khi so sánh.':'Thiếu lượt hiển thị hoặc dữ liệu nhấp. Không tính tỷ lệ khi chưa có mẫu.';
 }else if(r.volume===0)action='Nguồn trả volume bằng 0. Kiểm tra vùng, khoảng thời gian và cách khách gọi sản phẩm. Không suy ra thị trường bằng 0.';
 else if(r.volume>0)action='Volume là ước tính cho từ khóa. So với biến thể cùng nguồn, vùng và kỳ. Cần lượt truy cập riêng để kiểm tra góc bán.';
 return {ctr,action};
}
const patterns={
 a1:['hero','story','proof','offer','delivery','faq','cta'],
 a2:['hero','proof','story','offer','faq','delivery','cta'],
 a3:['hero','faq','offer','proof','delivery','story','cta']
};
const guide={
 hero:'Phản chiếu nhu cầu tìm kiếm. Tránh hứa một kết quả chưa đo.',
 story:'Mô tả tình huống thật, thao tác tạo khác biệt và giới hạn.',
 proof:'Gắn ảnh hoặc video có quyền sử dụng trong theme. Nêu phương pháp và kết quả thật.',
 offer:'Ghi giá USD, số lượng, thành phần, phần phải mua thêm và loại phí chưa bao gồm.',
 delivery:'Phân biệt thời gian xử lý và vận chuyển. Nêu phí hoàn và ngoại lệ.',
 faq:'Trả lời một câu hỏi ngăn khách ra quyết định, không dùng review giả.',
 cta:'Chỉ dẫn hành động duy nhất, cần nối với đúng biểu mẫu sản phẩm trong Shopify.'
};
function sortRows(rows){
 const priorities=Object.keys(intentNames);
 const metric=r=>r.clicks>0?2:r.impressions>0?1:0;
 return rows.map((r,i)=>({r,i,type:classify(r)})).sort((a,b)=>priorities.indexOf(a.type)-priorities.indexOf(b.type)||metric(b.r)-metric(a.r)||a.i-b.i);
}
function cleanBrief(raw={}){
 return Object.fromEntries(Object.keys(fields).map(k=>[k,text(raw?.[k])]));
}
const trusted=b=>!!(b.proof&&b.reference&&b.offer&&b.shipping&&b.returns);
function build(row,brief,verified=false,lang='en'){
 const b=cleanBrief(brief),type=classify(row);
 const us=lang==='en',pick=(a,b)=>us?a:b;
 const product=b.product||row.keyword,problem=b.pain||row.keyword,other=b.alternative||pick('the usual option','cách làm cũ');
 const buyer=b.audience||'[cần xác định người mua]';
 const question=b.objection||pick('What else will I need?','Cần chuẩn bị thêm gì?');
 const evidence=trusted(b)&&verified===true;
 const gaps=keys=>keys.filter(k=>!b[k]).map(k=>fields[k][0]);
 const valueOfVoice=b.phrase&&b.origin?2:0;
 const plans=[
  {id:'a1',name:'Tình huống gây vướng',intent:'learn',
   hypothesis:`Với ${buyer}, mở bằng tình huống “${problem}” có thể kéo đúng người tìm “${row.keyword}” vào xem cách làm.`,
   frame:pick(`Where do you start with ${product}?`,`Bắt đầu với ${product} từ đâu?`),
   hooks:[pick(`Stuck on this step? ${problem}`,`Bạn bị vướng ở đoạn này? ${problem}`),pick(`What does the first step with ${product} look like?`,`Bước đầu với ${product} diễn ra thế nào?`)],
   shot:`0–3s: tái hiện vấn đề “${problem}”. 3–12s: quay tay thực hiện ${b.mechanism||'[thao tác cần kiểm chứng]'}. 12–18s: giữ cả đoạn mắc lỗi, cho thấy giới hạn.`,
   proof:'Một lần làm thật từ điểm vướng đến kết quả, cùng điều kiện.',
   cta:pick('See the steps','Xem từng bước'),kpi:'Phiên từ link clip / lượt xem clip',next:'Nhiều lượt xem nhưng ít phiên: sửa đoạn chuyển từ vấn đề sang cách làm.',
   fit:(type==='learn'?4:0)+(b.pain?2:0)+valueOfVoice,missing:gaps(['pain','phrase','origin','mechanism'])},
  {id:'a2',name:'So sánh lựa chọn',intent:'compare',
   hypothesis:`Khi cân nhắc “${row.keyword}”, ${buyer} có thể thêm giỏ nếu thấy khác biệt giữa ${product} và ${other} trong cùng bài thử.`,
   frame:pick(`${product} or ${other}?`,`${product} hay ${other}?`),
   hooks:[pick(`${other} or ${product}? Let's compare.`,`${other} hay ${product}? Cùng so sánh.`),pick(`What would you check before choosing ${product}?`,`Bạn sẽ kiểm tra gì trước khi chọn ${product}?`)],
   shot:`0–3s: đặt ${other} và ${product} cùng khung. 3–12s: đối chiếu ${b.mechanism||'[một đặc điểm]'} cùng điều kiện. 12–18s: chỉ rõ ai nên giữ cách cũ.`,
   proof:'Hai mẫu, cùng quy trình, nêu rõ chi phí và phần phải mua thêm.',
   cta:pick('Compare what’s included','So sánh thành phần'),kpi:'Phiên thêm giỏ / phiên vào trang từ clip',next:'Có phiên nhưng không thêm giỏ: kiểm tra giá trọn gói và chênh lệch thực sự.',
   fit:(type==='compare'?4:0)+(b.alternative?2:0)+(b.mechanism?1:0)+(evidence?1:0),missing:gaps(['alternative','mechanism','offer'])},
  {id:'a3',name:'Gỡ trở ngại trước mua',intent:'buy',
   hypothesis:`Với ${buyer}, trả lời “${question}” ngay trước khi chọn ${product} có thể tăng đơn sau hoàn từ truy vấn “${row.keyword}”.`,
   frame:pick(`Before you order ${product}`,`Trước khi đặt ${product}`),
   hooks:[question,pick(`What should you check before buying ${product}?`,`Cần xem gì trước khi mua ${product}?`)],
   shot:`0–3s: hiện câu hỏi “${question}”. 3–12s: quay đoạn trả lời có thể đối chiếu trên mẫu hoặc chính sách. 12–18s: mở chi phí, điều kiện giao và trả.`,
   proof:'Cận cảnh chi tiết giải đáp, kèm văn bản điều kiện đã xác nhận.',
   cta:pick('Check price and delivery','Xem giá và giao hàng'),kpi:'Đơn thu tiền sau hoàn toàn bộ / phiên từ clip',next:'Có checkout nhưng không có đơn: kiểm tra phí giao cuối cùng và bước thanh toán.',
   fit:(type==='buy'?4:0)+(b.objection?2:0)+(b.answer?1:0)+(evidence?1:0),missing:gaps(['objection','answer','mechanism','offer','shipping','returns'])}
 ];
 for(const angle of plans){
  if(row.socialDemo&&angle.id!=='a3'){
   const instructions=angle.id==='a1'?'Tái hiện cảnh này bằng mẫu thật và giữ cả phần bị vướng.':
    'Thực hiện cùng cảnh này trên mẫu thật và cách làm cũ trong cùng điều kiện.';
   angle.shot+=' Cảnh từ ghi nhận social cần quay kiểm chứng. '+row.socialDemo.idea+' '+instructions;
  }
  angle.missing=[...new Set([...gaps(['product','audience']),...angle.missing,...(!evidence?['Bằng chứng, giá và chính sách đã đối chiếu']:[])])];
  angle.reason=(angle.intent===type?'Khớp ý định tìm kiếm. ':'Chưa khớp trực tiếp ý định. ')+(angle.missing.length?'Cần bổ sung '+angle.missing.length+' mục.':'Đủ đầu vào để quay thử.');
  angle.voice=b.phrase&&b.origin?b.phrase:'';
 }
 return plans.sort((a,b)=>b.fit-a.fit||a.missing.length-b.missing.length||a.id.localeCompare(b.id));
}
function sections(angle,b,lang){
 return {
  hero:angle.frame,
  story:angle.id==='a1'?[b.pain,b.mechanism].filter(Boolean).join('\n'):angle.id==='a2'?[b.alternative?(lang==='en'?'Compared with: ':'Đối chiếu với: ')+b.alternative:'',b.mechanism].filter(Boolean).join('\n'):b.mechanism,
  proof:b.proof,offer:b.offer,delivery:[b.shipping,b.returns].filter(Boolean).join('\n'),
  faq:[b.objection|| (lang==='en'?'What should I know before I order?':'Tôi cần biết gì trước khi mua?'),b.answer].filter(Boolean).join('\n'),
  cta:lang==='en'?'Review product and select options':'Xem sản phẩm và chọn tùy chọn'
 };
}
function plan(data){
 const {rows,chosen,verified,approved,angleId,locale,edits}=data;
 const lang=locale==='vi'?'vi':'en',b=cleanBrief(data.brief);
 const row=rows[chosen];check(row,'Chọn một truy vấn trước.');
 const angles=build(row,b,verified,lang);
 const angle=angles.find(a=>a.id===angleId)||angles[0];
 const defaults=sections(angle,b,lang);
 const ready=verified===true&&trusted(b)&&approved===true;
 const locked={hero:!b.product,story:angle.id==='a1'?!(b.pain&&b.mechanism):angle.id==='a2'?!(b.alternative&&b.mechanism):!b.mechanism,proof:!b.proof,offer:!b.offer,delivery:!(b.shipping&&b.returns),faq:!(b.objection&&b.answer),cta:!b.product};
 const landing=patterns[angle.id].map(id=>{
  const i=slots.indexOf(id);
  const value=text(edits?.[id]??defaults[id],4000);
  const open=ready&&value.length>0&&!locked[id];
  return {id,label:titles[lang][i],value,open,visible:open?value:lang==='en'?'[Draft only · evidence or review required]':'[Bản nháp · thiếu bằng chứng hoặc duyệt nội dung]'};
 });
 return {angle,angles,landing,row,lang,diagnosis:diagnose(row)};
}
function opportunityContext(value){
 if(value==null)return null;
 const {id,revision,state,updatedAt}=value;
 const title=text(value.title,100);
 check(Opportunity.validId(id)&&Number.isSafeInteger(revision)&&revision>0&&Object.hasOwn(opportunityStates,state)&&
  title&&typeof updatedAt==='string'&&updatedAt.length<=30&&Number.isFinite(Date.parse(updatedAt)),'Nguồn hồ sơ cơ hội không hợp lệ.');
 const test=value.test;
 let measurement=null;
 if(test!=null){
  const {target,direction}=test,metric=text(test.metric,140),unit=text(test.unit,40),protocol=text(test.protocol,600);
  check(metric&&unit&&protocol&&Number.isFinite(target)&&target>=0&&target<=1e6&&['atLeast','atMost'].includes(direction),
   'Phép thử trong hồ sơ không hợp lệ.');
  measurement={metric,unit,protocol,target,direction,result:null};
  if(test.result!=null){
   const {observed,date}=test.result;
   check(Number.isFinite(observed)&&observed>=0&&observed<=1e6&&typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&
    Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date,'Kết quả thử mẫu không hợp lệ.');
   measurement.result={observed,date};
  }
 }
 const planner=Opportunity.plannerEvidence(value.plannerEvidence??null,updatedAt.slice(0,10));
 return {id,revision,state,updatedAt,title,test:measurement,...(planner?{plannerEvidence:planner}:{})};
}
function fromOpportunity(record,id,revision){
 check(record&&record.id===id&&record.revision===revision,'Hồ sơ đã sang phiên bản khác. Mở lại hồ sơ để dùng bản mới.');
 check(!record.archivedAt,'Khôi phục hồ sơ đã lưu trữ trước khi chuẩn bị nội dung.');
 const d=record.data;
 check(d?.market==='US','Hồ sơ cơ hội cần có phạm vi Mỹ.');
 const {metric,unit,protocol,target,direction}=d;
 const test=metric&&unit&&protocol&&Number.isFinite(target)?{metric,unit,protocol,target,direction,
  result:Opportunity.measurementMatches(d,record.sampleBasis)?{observed:d.observed,date:d.resultDate}:null}:null;
 const sourceOpportunity=opportunityContext({id,revision,state:record.assessment?.state,updatedAt:record.updatedAt,title:d.title,test,plannerEvidence:d.plannerEvidence});
 const keyword=text(d.keyword,80);
 const source=Opportunity.discoveryEvidence(d.discoveryEvidence??null,sourceOpportunity.updatedAt.slice(0,10));
 const captured=(source?.rows??[]).map(r=>({keyword:r.keyword,provider:r.provider,market:source.market,platform:r.platform,runAt:r.readOn,
  startDate:r.period?.[0],endDate:r.period?.[1],volume:r.volume,...(r.volumeRange?{volumeRange:r.volumeRange}:{}),
  note:['Discovery · “'+source.topic+'” · US · '+(r.period?'kỳ '+r.period.join(' đến '):'chưa rõ kỳ đo')+'.',
   r.provider==='planner_csv'?Opportunity.discoverySources[r.provider].label+'.':Opportunity.plannerOriginNote(r)].filter(Boolean).join(' ')}));
 const planner=sourceOpportunity.plannerEvidence;
 if(planner)captured.unshift({keyword:planner.keyword,provider:'google_planner_web',market:planner.market,platform:'google',
  runAt:planner.readOn,volume:planner.monthlyVolume,...Opportunity.plannerPeriodDates(planner.period),
  note:['Hồ sơ cơ hội · Keyword Planner · Tra “'+planner.query+'” · Hoa Kỳ · Google Search · tiếng Anh.',
   Opportunity.plannerOriginNote(planner)].filter(Boolean).join(' ')});
 const match=captured.findIndex(r=>Opportunity.sameKeyword(r.keyword,keyword));
 if(match<0)captured.unshift({keyword:keyword||sourceOpportunity.title,provider:'Hồ sơ cơ hội',
  market:'US',runAt:sourceOpportunity.updatedAt,note:keyword?'Từ khóa ghi trong hồ sơ. Chưa có chỉ số tìm kiếm.':'Dùng tên hồ sơ làm đầu vào cho bản nháp.'});
 const rows=parseRows({schema:KEYS,rows:captured});
 const brief=cleanBrief({product:d.title,audience:d.segment,pain:d.problem,alternative:d.alternative,mechanism:d.hypothesis});
 return {rows,chosen:Math.max(0,match),brief,sourceOpportunity};
}
function readBundle(input){
 if(input?.schema===KEYS)return {rows:parseRows(input)};
 check(input?.schema===PLAN,'Chọn JSON từ công cụ tra từ khóa hoặc bản kế hoạch OneLab.');
 const rows=parseRows({schema:KEYS,rows:input.rows});
 check(Number.isInteger(input.chosen)&&rows[input.chosen]&&['en','vi'].includes(input.locale)&&['a1','a2','a3'].includes(input.angleId));
 const edits={};
 for(const k of slots)if(typeof input.edits?.[k]==='string')edits[k]=text(input.edits[k],4000);
 return {rows,chosen:input.chosen,brief:cleanBrief(input.brief),edits,angleId:input.angleId,locale:input.locale,approved:false,verified:false,
  ...(input.sourceOpportunity==null?{}:{sourceOpportunity:opportunityContext(input.sourceOpportunity)})};
}
function bundle(s){
 const p=plan(s);
 return {schema:PLAN,rows:s.rows,chosen:s.chosen,locale:p.lang,angleId:p.angle.id,brief:cleanBrief(s.brief),edits:s.edits,internalDraft:true,reviewRequiredOnOpen:true,angles:p.angles,landing:p.landing,
  ...(s.sourceOpportunity==null?{}:{sourceOpportunity:opportunityContext(s.sourceOpportunity)})};
}
const md=s=>esc(s).replace(/[\\*_#\[\]()!|>+\x60\x7e-]/g,'\\$&').replace(/\r?\n/g,'  \n');
function markdown(p){
 return ['# OneLab · Bản thử nội bộ, chưa xuất bản',`Truy vấn: ${md(p.row.keyword)} · ${md(p.row.provider)} · ${md(p.row.runAt)}`,`Góc: ${md(p.angle.name)}`,`Chỉ số: ${md(p.angle.kpi)}`, ...p.landing.map(s=>'## '+s.label+'\n\n'+md(s.visible))].join('\n\n');
}
function html(p){
 return `<!doctype html><html lang="${p.lang}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>OneLab · Draft</title>
 <style>body{font:17px/1.6 system-ui;color:#193d34;background:#f5f8f2;margin:0}main{max-width:740px;margin:auto;padding:5vw}article{background:white;padding:20px 26px;border-bottom:1px solid #d8e6dd}h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em}h1,p,button{margin:0;white-space:pre-line;overflow-wrap:anywhere}small{display:block;color:#873b1c;margin-bottom:18px}button{background:#174f3f;color:white;font:inherit;border:0;border-radius:6px;padding:12px;max-width:100%}</style></head><body><main>
 <small>${p.lang==='en'?'INTERNAL DRAFT · NOT FOR SALE · CHECKOUT DISABLED':'BẢN NHÁP NỘI BỘ · CHƯA MỞ BÁN · KHÔNG THỂ ĐẶT HÀNG'}</small>
 ${p.landing.map(s=>{const tag=s.id==='hero'?'h1':s.id==='cta'?'button':'p';return '<article><h2>'+s.label+'</h2><'+tag+(tag==='button'?' disabled':'')+'>'+esc(s.visible)+'</'+tag+'></article>'}).join('')}</main></body></html>`;
}
function shopifyDraft(state, input){
 const p=plan(state);
 const title=text(input.title,150), sku=text(input.sku,48), handle=text(input.handle,75), price=text(input.price,16);
 check(p.landing.filter(x=>x.id!=='cta').every(x=>x.open),'Cần duyệt đủ 6 mục nội dung trước khi tạo nháp Shopify.');
 check(title&&!/^[=+@-]/.test(title)&&!/\r|\n/.test(title),'Tên sản phẩm không hợp lệ.');
 check(/^[A-Za-z0-9][A-Za-z0-9_-]{0,47}$/.test(sku),'SKU chỉ dùng chữ Anh, số, gạch ngang hoặc gạch dưới.');
 check(Lab.validShopifyHandle(handle),'URL handle chỉ dùng chữ thường, số và dấu gạch ngang.');
 check(/^(?:0|[1-9]\d{0,4})(?:\.\d{1,2})?$/.test(price)&&Number(price)>0,'Nhập giá USD lớn hơn 0, không có ký hiệu tiền.');
 check(input.confirmed===true,'Xác nhận shop dùng USD, handle mới và giá khớp ưu đãi đã duyệt.');
 const sections=p.landing.filter(x=>x.id!=='cta').map(x=>x.id==='hero'?{text:x.value,strong:true}:{text:x.value,heading:x.label});
 return {handle,csv:Lab.shopifyDraftCsv({title,sku,handle,price:Number(price),sections})};
}
function experiments(p){
 const lines=[Lab.creativePlanCols];
 for(const a of p.angles)for(const [i,hook] of a.hooks.entries())for(const take of [1,2]){
  const id=a.id+'h'+(i+1)+'v'+take;
  const demo=p.row.socialDemo;
  const reference=demo&&a.id!=='a3'?'\n'+(Session.socialLink(demo.source)?'Bài social tham chiếu':'Nguồn demo tham chiếu')+' · '+demo.source:'';
  const shot=a.shot+(take===1?' Quay liền cảnh.':' Quay cận thao tác, cùng điều kiện.')+reference;
  lines.push([id,a.name,p.row.keyword,p.row.provider,hook,shot,a.proof,a.cta,a.kpi,Lab.creativeDraftStatus]);
 }
 return Lab.csv(lines);
}
function handoff(hash,storage,accept,empty){
 if(hash!=='#keyword-handoff'||!empty)return false;
 const key='onelab.keyword-handoff.v1';
 const raw=storage.getItem(key);check(raw&&raw.length<=5000000,'Không có nhóm từ khóa khả dụng.');
 const payload=JSON.parse(raw);
 check(payload?.schema===KEYS,'Định dạng bàn giao không hỗ trợ.');
 parseRows(payload);
 accept(payload);
 storage.removeItem(key);
 return true;
}
const api={handoff,diagnose,parseRows,fromOpportunity,readBundle,bundle,detect,sortRows,build,plan,markdown,html,experiments,shopifyDraft};
if(typeof module!=='undefined'){module.exports=api;return}
root.MarketingLab=api;

const $=id=>document.getElementById(id);
const labels=['Truy vấn','Người mua & bằng chứng','Chọn góc bán','Trang đích'];
const blank=()=>({rows:[],chosen:null,brief:{},locale:'en',edits:{},angleId:'',verified:false,approved:false});
let s=blank(),step=0,dirty=false;
const current=()=>s.rows[s.chosen];
const button=(label,action,id='',cls='soft',off=false)=>`<button type="button" data-command="${action}" data-id="${esc(id)}" class="${cls}" ${off?'disabled':''}>${esc(label)}</button>`;
function status(value='',bad=false){
 const el=$('alert');el.textContent=value;el.hidden=!value;el.className=bad?'problem':'success';
 if(bad)el.scrollIntoView({block:'nearest'});
}
function guarded(fn){
 return async e=>{try{await fn(e)}catch(err){status(err instanceof SyntaxError?'Không đọc được JSON. Kiểm tra tệp.':err.message,true)}};
}
const fmt=x=>x==null?'—':x.toLocaleString('en-US',{maximumFractionDigits:5});
const signals=r=>`<span>Volume ${r.volumeRange?fmt(r.volumeRange.lower)+'–'+fmt(r.volumeRange.upper)+' (khoảng)':fmt(r.volume)}</span><span>Nhấp ${fmt(r.clicks)}</span><span>Hiển thị ${fmt(r.impressions)}</span><span>CPC ${fmt(r.cpc)}</span>`;
function download(name,mime,value){
 const url=URL.createObjectURL(new Blob([value],{type:mime+';charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='onelab-'+name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function resetLayout(){
 if(Object.keys(s.edits).length&&!confirm('Thay đổi sẽ bỏ phần trang đích đã sửa. Lưu JSON nếu cần giữ lại. Tạo lại khung trang?'))return false;
 s.edits={};s.approved=false;dirty=true;return true;
}
function showRows(){
 $('listHead').textContent='Truy vấn · '+s.rows.length;
 const term=$('filter').value.trim().toLowerCase();
 const matches=sortRows(s.rows).filter(({r})=>(r.keyword+' '+r.provider).toLowerCase().includes(term));
 const visible=matches.slice(0,100);
 $('keywords').innerHTML=visible.length?visible.map(({r,i,type})=>`<div class="queryRow ${s.chosen===i?'picked':''}">
 <div><strong>${esc(r.keyword)}</strong><small>${esc(r.provider)} · ${esc(r.runAt||'Chưa rõ thời điểm')}</small>${r.note?'<p>'+esc(r.note)+'</p>':''}</div>
 <div class="signal"><b>${intentNames[type]}</b>${signals(r)}</div>
 ${button(s.chosen===i?'Đã chọn':'Chọn','pick',i,s.chosen===i?'primary':'soft')}</div>`).join('')+(visible.length<matches.length?'<p>Đang hiện 100 dòng đầu. Nhập từ khóa để thu hẹp.</p>':''):'<p class="empty">Chưa có truy vấn phù hợp. Nhập danh sách hoặc thêm tay.</p>';
}
function socialDemoContext(row){
 if(!row.socialDemo)return '';
 return `<section class="card"><h3>Cảnh cần quay kiểm chứng</h3><p>${esc(row.socialDemo.idea)}</p>
  <a href="${esc(row.socialDemo.source)}" target="_blank" rel="noopener noreferrer">Mở bài tham chiếu do người bán ghi</a></section>`;
}
function sameQueryEvidence(row){
 const matches=s.rows.filter(r=>r!==row&&r.keyword.toLowerCase()===row.keyword.toLowerCase()).slice(0,12);
 if(!matches.length)return '';
 return '<section class="card"><h3>Cùng cụm, báo cáo riêng</h3><p>Đối chiếu phạm vi trước khi diễn giải. Không cộng volume, click hay impression.</p><ul>'+matches.map(r=>'<li><b>'+esc(r.provider)+'</b> · '+esc(r.market==='US'?'US':'Thị trường chưa rõ')+(r.platform?' · '+esc(r.platform):'')+' · '+(r.startDate&&r.endDate?esc(r.startDate)+' đến '+esc(r.endDate):'Kỳ chưa rõ')+'<div class="signal">'+signals(r)+'</div></li>').join('')+'</ul></section>';
}
function showOpportunity(){
 const panel=$('opportunity-context'),source=s.sourceOpportunity;
 panel.hidden=!source;
 if(!source){panel.replaceChildren();return;}
 const {id,revision,title,state,test,plannerEvidence:planner}=source;
 const threshold=test?(test.direction==='atLeast'?'Ít nhất ':'Tối đa ')+fmt(test.target)+' '+test.unit:'';
 panel.innerHTML=`<div class="row head"><h2>${esc(title)} · bản ${revision}</h2><a href="./opportunity.html#case=${id}">Mở hồ sơ gốc</a></div>
  <p>Trạng thái khi lấy dữ kiện · ${opportunityStates[state]}</p>${test?`<details><summary>Phép thử trong hồ sơ</summary>
  <p>${esc(test.metric)} · ${esc(threshold)}</p><p>${esc(test.protocol)}</p>
  ${test.result?`<p>Ghi nhận từ mẫu cùng cấu hình · ${fmt(test.result.observed)} ${esc(test.unit)} · ${esc(test.result.date)}</p>`:''}</details>`:''}
  ${planner?.monthly?.length?`<details><summary>Lượt tìm theo tháng · ${esc(planner.keyword)}</summary>
  <p>Keyword Planner · Hoa Kỳ · Đọc ngày ${esc(planner.readOn)}</p>
  <ul>${planner.monthly.map(point=>`<li>${esc(point.month)} · ${fmt(point.volume)}</li>`).join('')}</ul></details>`:''}`;
}
function draw(){
 $('steps').innerHTML=labels.map((title,i)=>`<button type="button" data-command="step" data-id="${i}" ${i===step?'aria-current="step"':''} ${i&&!current()?'disabled':''}><span>0${i+1}</span>${title}</button>`).join('');
 for(let i=0;i<4;i++)$('step'+i).hidden=i!==step;
 $('save').disabled=!current();
 showOpportunity();
 const row=current();
 if(!step)showRows();
 else{
  const d=diagnose(row);
  $('source'+step).innerHTML=`<div class="sourceRow"><div><h2>${esc(row.keyword)}</h2><p>${esc(row.provider)} · ${esc(intentNames[classify(row)])} · ${esc(row.runAt||'Chưa rõ thời điểm')}</p><div class="signal">${signals(row)}</div><p>${esc(row.note)}</p><p class="searchAction">${d.ctr!==null?'<b>CTR website: '+fmt(d.ctr*100)+'% · </b>':''}${esc(d.action)}</p></div>${button('Đổi truy vấn','step',0)}</div>${socialDemoContext(row)}${sameQueryEvidence(row)}`;
  if(step===1)showBrief();
  if(step===2)showAngles();
  if(step===3)showLanding();
 }
 $('actions').innerHTML=(step?button('← Quay lại','step',step-1,''):'<p>'+(row?'Đang chọn: '+esc(row.keyword):'Chọn truy vấn để bắt đầu.')+'</p>')+
 (step===3?'<div class="tools">'+button('Tải Markdown','md')+button('Tải trang HTML nháp','html','','primary')+'</div>':button(labels[step+1]+' →','step',step+1,'primary',!row));
}
function go(next){
 check(next===0||current(),'Chọn một từ khóa.');
 step=next;status();draw();$('steps').scrollIntoView({block:'start'});
}
function choose(i){
 check(s.rows[i]);if(i===s.chosen)return go(1);
 if(!resetLayout())return;
 s.chosen=i;s.angleId='';s.verified=false;draw();
 status('Đã chọn “'+current().keyword+'”. Kiểm tra lại sản phẩm và nguồn bằng chứng cho truy vấn này.');
}
function importData(data,preferSocial=false){
 const parsed=readBundle(data);
 if(parsed.chosen!==undefined){
  if(s.rows.length&&!confirm('Thay kế hoạch trong tab bằng tệp này? Xác nhận kiểm chứng sẽ đặt lại.'))return;
  s={...blank(),...parsed};dirty=false;$('filter').value='';go(1);status('Đã khôi phục. Cần kiểm tra lại bằng chứng và nội dung.');return;
 }
 check(s.rows.length+parsed.rows.length<=5000,'Giới hạn 5.000 từ khóa trong một kế hoạch.');
 s.rows.push(...parsed.rows);dirty=true;
 const social=preferSocial?s.rows.findIndex(row=>row.socialDemo):-1;
 if(!current())s.chosen=social>=0?social:sortRows(s.rows)[0].i;
 $('filter').value='';go(social>=0?1:0);
 status('Đã thêm '+parsed.rows.length+' dòng. Không cộng trùng lượt tìm khác nguồn. Xem lại truy vấn đang chọn.');
}
function showBrief(){
 const fill=keys=>keys.map(k=>`<label>${esc(fields[k][0])}<textarea maxlength="1500" rows="2" name="${k}" placeholder="${esc(fields[k][1])}">${esc(s.brief[k]||'')}</textarea></label>`).join('');
 $('buyerFields').innerHTML=fill(Object.keys(fields).slice(0,7));$('offerFields').innerHTML=fill(Object.keys(fields).slice(7));$('verified').checked=s.verified;
}
function showAngles(){
 const p=plan(s),b=cleanBrief(s.brief);
 $('angles').innerHTML=`<div class="row"><h2>Ba góc cần thử</h2><p>Ưu tiên theo ý định tìm kiếm và dữ kiện có sẵn. Chưa đo hiệu quả.</p></div>
 ${b.phrase&&b.origin?`<p class="hint">Ngôn ngữ tham khảo: ${esc(b.phrase)} · Nguồn: ${esc(b.origin)}. Dùng để viết lại, không gán thành lời chứng thực.</p>`:`<p class="hint">Chưa có cách diễn đạt kèm nguồn từ khách. Câu mở đầu dưới đây là giả thuyết biên tập.</p>`}
 <div class="angleGrid">${p.angles.map((a,i)=>`<article class="card angle ${a.id===p.angle.id?'selected':''}">
 <div class="row"><b>${a.id.toUpperCase()}</b>${i===0?'<span class="tag green">Ưu tiên xem xét</span>':''}</div>
 <h2>${a.name}</h2><p>${esc(a.hypothesis)}</p>
 <div class="prompt"><small>HAI CÂU MỞ · ${p.lang.toUpperCase()}</small><h3>${esc(a.hooks[0])}</h3><h3>${esc(a.hooks[1])}</h3></div>
 <p>${esc(a.shot)}</p><p><b>Mở trang bằng: </b>${patterns[a.id].slice(0,3).map(k=>titles.vi[slots.indexOf(k)]).join(' → ')}</p><p><b>Bằng chứng: </b>${esc(a.proof)}</p><p><b>CTA của clip: </b>${esc(a.cta)}</p>
 <p><b>Đo: </b>${esc(a.kpi)}</p><p>${esc(a.next)}</p>
 <div class="gaps"><b>${esc(a.reason)}</b><p>${esc(a.missing.join(' · '))}</p></div>
 ${button(a.id===s.angleId?'Tiếp tục góc này':'Dựng trang với '+a.id.toUpperCase(),'angle',a.id,a.id===p.angle.id?'primary':'soft')}
 </article>`).join('')}</div>`;
}
function showLanding(){
 const p=plan(s);s.angleId=p.angle.id;
 $('locale').value=p.lang;
 $('angleTitle').textContent=p.angle.id.toUpperCase()+' · '+p.angle.name+' · '+p.angle.hypothesis;
 $('sections').innerHTML=p.landing.map(x=>`<label>${esc(x.label)}<small>${guide[x.id]}</small><textarea rows="3" maxlength="4000" data-slot="${x.id}">${esc(x.value)}</textarea></label>`).join('');
 $('approved').checked=s.approved;
 updatePreview();
}
function updatePreview(){
 const p=plan(s),n=p.landing.filter(x=>x.open).length;
 $('verifiedCount').textContent=n+'/7 mục đã duyệt';
 $('shopifyDownload').disabled=!p.landing.filter(x=>x.id!=='cta').every(x=>x.open);
 $('shopifyConfirm').checked=false;
 $('preview').innerHTML=(!s.verified?`<div class="hint">Chưa xác nhận mẫu, giá và chính sách. ${button('Về bước 2','step',1,'text')}</div>`:!s.approved?'<p class="hint">Kiểm tra rồi đánh dấu duyệt nội dung cuối biểu mẫu.</p>':n<7?'<p class="hint">Một số mục thiếu đầu vào hoặc nội dung. Quay lại bước 2 để bổ sung.</p>':'')+
 p.landing.map(x=>`<article class="sheet ${x.open?'':'blocked'}" lang="${p.lang}"><small>${esc(x.label)}</small><div class="part-${x.id}">${esc(x.visible)}</div></article>`).join('');
}
$('intent').innerHTML=Object.entries(intentNames).map(([k,v])=>`<option value="${k}" ${k==='unknown'?'selected':''}>${k==='unknown'?'Tự nhận diện':v}</option>`).join('');
$('manual').onsubmit=guarded(e=>{
 e.preventDefault();const row=Object.fromEntries(new FormData(e.target));
 const rows=parseRows({schema:KEYS,rows:[row],runAt:new Date().toISOString()});
 check(s.rows.length<5000);if(!resetLayout())return;
 s.rows.push(...rows);$('filter').value='';e.target.reset();choose(s.rows.length-1);
});
$('filter').oninput=showRows;
$('readPaste').onclick=guarded(()=>{importData(JSON.parse($('pasted').value));$('pasted').value=''});
$('load').onchange=guarded(async e=>{
 const file=e.target.files[0];if(!file)return;
 e.target.value='';check(file.size>0&&file.size<=18000000,'Tệp JSON phải từ 1 byte đến 18 MB.');
 importData(JSON.parse(await file.text()));
});
$('pilot').onclick=guarded(async()=>{
 const response=await fetch('./pilot-us-2026-12.json');
 check(response.ok,'Không đọc được hồ sơ nghiên cứu.');
 const json=await response.json(),p=json.products.find(x=>x.sku==='US-CHARM-DUO-01');
 check(p,'Không tìm thấy hồ sơ thử.');
 if(s.rows.length&&!confirm('Thay kế hoạch trong tab bằng giả thuyết charm US? Lưu JSON trước nếu cần giữ dữ liệu.'))return;
 const row={keyword:p.query,provider:'OneLab · US-CHARM-DUO-01',note:'Giả thuyết nghiên cứu, không phải dữ liệu volume hay đơn. '+p.evidence[0].url};
 s={...blank(),rows:parseRows({schema:KEYS,rows:[row]}),chosen:0,brief:{product:'Two mini needlepoint bag charms',audience:'First-time stitchers making one charm each with a friend',pain:'Choosing the thread for a first stitch',alternative:'Two separate charm kits',objection:'Will I need extra tools to attach the clasp?',mechanism:'Test whether separate thread packs help both people choose their first color.'}};
 dirty=true;$('filter').value='';go(1);status('Hồ sơ thử tại Mỹ. Các mô tả chỉ là giả thuyết. Chưa có bằng chứng mẫu, giá hoặc chính sách.');
});
$('step1').addEventListener('input',guarded(e=>{
 const el=e.target,k=el.name;if(!Object.hasOwn(fields,k))return;
 let value;
 try{value=text(el.value)}catch(err){el.value=s.brief[k]||'';throw err}
 if(!resetLayout()){el.value=s.brief[k]||'';return}
 s.brief[k]=value;s.angleId='';s.verified=false;$('verified').checked=false;status();
}));
$('verified').onchange=guarded(e=>{
 const v=e.target.checked;
 if(v&&!trusted(s.brief)){
  e.target.checked=false;
  throw Error('Cần kết quả mẫu, mã chứng minh, giá, giao hàng và đổi trả trước khi xác nhận.');
 }
 s.verified=v;s.approved=false;dirty=true;status();
});
$('sections').oninput=guarded(e=>{
 const el=e.target,id=el.dataset.slot;
 if(!slots.includes(id))return;
 try{s.edits[id]=text(el.value,4000)}catch(err){el.value=plan(s).landing.find(x=>x.id===id).value;throw err}
 dirty=true;s.approved=false;$('approved').checked=false;updatePreview();status();
});
$('approved').onchange=guarded(e=>{
 if(!s.verified){e.target.checked=false;throw Error('Kiểm tra và xác nhận bằng chứng tại bước 2 trước khi duyệt trang.')}
 s.approved=e.target.checked;dirty=true;updatePreview();status();
});
$('locale').onchange=e=>{
 if(!resetLayout()){e.target.value=s.locale;return}
 s.locale=e.target.value;showLanding();
};
$('save').onclick=guarded(()=>{
 const raw=JSON.stringify(bundle(s));
 check(new Blob([raw]).size<=18000000,'Bản sao lớn hơn giới hạn nhập lại 18 MB. Giảm số từ khóa trước khi lưu.');
 download('marketing.json','application/json',raw);dirty=false;status('Đã yêu cầu tải JSON nội bộ. Kiểm tra tệp tải xuống trước khi đóng tab.');
});
$('shopifyDraft').onsubmit=guarded(e=>{
 e.preventDefault();
 const d=new FormData(e.target);
 const draft=shopifyDraft(s,{title:d.get('title'),sku:d.get('sku'),handle:d.get('handle'),price:d.get('price'),confirmed:d.get('confirmed')==='on'});
 download(draft.handle+'-shopify-draft.csv','text/csv',draft.csv);
 $('shopifyConfirm').checked=false;
 status('Đã tạo CSV nháp cho Shopify. Tệp chưa được nhập, sản phẩm chưa được đăng.');
});
$('experiment').onclick=guarded(()=>download('organic-tests.csv','text/csv',experiments(plan(s))));
$('send-experiment').onclick=guarded(()=>{
 const content=experiments(plan(s));Lab.parseCreativePlan(content);
 const source=s.sourceOpportunity&&{id:s.sourceOpportunity.id,revision:s.sourceOpportunity.revision};
 sessionStorage.setItem(Lab.creativeHandoffKey,source?JSON.stringify({csv:content,source}):content);
 try{
  // The new, same-origin tab gets its own copy of session storage at creation.
  const workspace=window.open('','_blank');
  check(workspace,'Trình duyệt chặn tab mới. Dùng nút Tải kế hoạch 12 clip để chuyển bằng CSV.');
  workspace.opener=null;
  workspace.location.replace(new URL('./#content-plan',location.href).href);
 }finally{sessionStorage.removeItem(Lab.creativeHandoffKey);}
 status('Đã mở bàn điều hành trong tab mới. Chọn SKU và xem trước kế hoạch.');
});
document.addEventListener('click',guarded(e=>{
 const key=e.target.closest('[data-command]');if(!key)return;
 const {command:c,id}=key.dataset;
 if(c==='step')go(Number(id));
 if(c==='pick')choose(Number(id));
 if(c==='angle'){
  if(s.angleId!==id&&!resetLayout())return;
  s.angleId=id;go(3);
 }
 if(c==='md')download('landing.md','text/markdown',markdown(plan(s)));
 if(c==='html')download('draft.html','text/html',html(plan(s)));
}));
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
async function openOpportunity(id,revision){
 if(!Opportunity.validId(id)||!Number.isSafeInteger(revision)||revision<1){status('Liên kết hồ sơ chưa hợp lệ.',true);return;}
 status('Đang đọc bản '+revision+' của hồ sơ cơ hội…');
 try{
  const response=await fetch('./api/opportunities/'+id,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error(response.status===404?'Không tìm thấy hồ sơ trong tài khoản này.':'Chưa đọc được hồ sơ đã lưu.');
  const prepared=fromOpportunity(await response.json(),id,revision);
  if(dirty||s.rows.length){status('Bạn đã mở một kế hoạch khác trong tab.');return;}
  s={...blank(),...prepared};dirty=true;
  history.replaceState(null,'',location.pathname+location.search);
  go(1);status('Đã điền bối cảnh từ hồ sơ. Kiểm tra mẫu, giá và chính sách trước khi duyệt nội dung.');
 }catch(e){
  status(e.name==='TimeoutError'?'Quá thời gian đọc hồ sơ.':e.message,true);
  const back=$('opportunity-reopen');back.href='./opportunity.html#case='+id;back.hidden=false;
 }
}
draw();
const opportunityLink=new URLSearchParams(location.hash.slice(1));
if(opportunityLink.has('opportunity'))void openOpportunity(opportunityLink.get('opportunity'),Number(opportunityLink.get('revision')));
if(location.hash==='#keyword-handoff'){
 try{
  if(handoff(location.hash,sessionStorage,payload=>importData(payload,true),!dirty&&!s.rows.length)){
   history.replaceState(null,'',location.pathname+location.search);
   status(current()?.socialDemo?'Đã chuyển cảnh demo để lập bản nháp quay với mẫu thật.':
    'Đã chuyển '+s.rows.length+' dòng. Kiểm tra nguồn và truy vấn được ưu tiên trước khi tiếp tục.');
  }
 }catch{
  status(s.rows.length?'Đã đọc từ khóa nhưng không thể dọn dữ liệu chuyển tạm.':'Không đọc được nhóm từ khóa. Xuất JSON từ Keyword Lab và chọn tệp tại đây.',true);
 }
}
})(globalThis);


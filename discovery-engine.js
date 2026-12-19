/* OneLab: pure, deterministic US product triage. No network or storage. */
(function(root){
'use strict';
const {socialLink,socialShareLink}=typeof module!=='undefined'?require('./discovery-session.js'):root.DiscoverySession;
const maybeString=(s,n=240)=>typeof s==='string'?s.replace(/[\x00-\x20]+/g,' ').trim().slice(0,n):'';
const list=x=>Array.isArray(x)?x:[];
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12;
const amount=n=>Number.isFinite(n)&&n>=0&&n<=1e10;
const round=n=>Math.round(n*100)/100;
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
function dateOnly(s){
 if(validDate(s))return s;
 if(typeof s==='string'&&validDate(s.slice(0,10))&&s[10]==='T'&&Number.isFinite(Date.parse(s)))return new Date(s).toISOString().slice(0,10);
 return '';
}
const age=(value,now)=>(Date.parse(now)-Date.parse(value))/86400000;
const fresh=(value,now,days)=>validDate(value)&&age(value,now)<=days&&age(value,now)>=0;
const words=s=>new Set(s.split(' ').filter(Boolean));
const brand=/\b(?:amazon|etsy|ebay|aliexpress|walmart|temu|michaels|target|joann|hobby lobby|samsung|apple watch|iphone|airpods|disney|pokemon|sanrio|hello kitty|marvel|harry potter|lego|dyson|stanley|nike|adidas|ikea|lululemon|yeti|chomchom|furminator|singer|cricut|dimensions|dmc|louis vuitton|chanel|taylor swift|unofficial|replica|dupe)\b/;
const junk=/\b(?:pdf|svg|download|printable|digital|online course|e book|ebook|free pattern|pattern only|template|instructions only|canvas only|subscription|gift card|login|jobs|discount code|coupon code|wholesale price list|reddit|youtube|tiktok|pinterest|meaning|lyrics|wiki|wallpaper|apk|software)\b/;
const question=/^(?:how|why|what|when|does|do i|can i|is it|are there|which supplies)\b|\b(?:tutorial|instructions for|tips for|home remedy|hack|hacks)\b/;
const unclear=/\b(?:vs|versus|alternative to|compared to|or)\b/;
const fuzzy=words('buy best cheap cheaper sale for online at near me with without in the of my and a an by from us usa uk to on top new diy complete beginner starter gift gifts idea small large stylish trendy premium popular viral reusable washable easy portable compact travel set pack super useful eco friendly essential accessory tool kit problem solution remove get out rid clean cleaning how keep stop prevent fix for instructions');
const heads=words('kit charm keychain bookmark holder roller remover scraper glove mat cover clip bag organizer container basket rack tray pouch case brush pad shelf dispenser mount stand pillow cup mug tumbler bottle toy leash tent feeder bed harness bowl strap hanger box lamp light fan magnet hook reel saver bin dryer guard insert maker opener cube separator divider pan sock sleeve clamp protector carrier warmer wrap band cushion cooler support net planter shaker monitor charger catcher cutter collector liner mirror grinder coaster topper scoop frame pump seal collar rug pot machine scratcher tracker tag sign stamp eraser sponge board vacuum cap mask filter tool camera tripod speaker comb hammock belt blanket towel trimmer sorter cord broom mop pen adhesive scrubber shampoo serum soap tote decal sticker lantern wallet screen projector panel microphone scanner necklace brooch bracelet ring file gate toothbrush key swaddle veil book pencil mold spoon plate');
const plurals=Object.create(null);
for(const noun of [...heads,...words('bar drawer shelf case ornament bead needle flower animal pet cat dog couch sofa beginner purse earbud headphone kit basket strap filter bag handle gift clip cover plant seed leaf container bottle cable thread shoe print charm')]){
 plurals[noun+(/(?:x|ch|sh|s)$/.test(noun)?'es':'s')]=noun;
}
Object.assign(plurals,{shelves:'shelf',accessories:'accessory',scarves:'scarf',children:'child',leaves:'leaf',organisers:'organizer'});
function normalize(text){
 return maybeString(text).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/['’]s\b/g,'').replace(/[^a-z0-9]+/g,' ').trim()
  .replace(/\bkey (?:chain|ring)s?\b|\bkeyrings?\b/g,'keychain').replace(/\bbook marks?\b/g,'bookmark')
  .replace(/\bhandbag\b|\bpurse\b/g,'bag').replace(/\bneedle point\b/g,'needlepoint')
  .replace(/\borganiser(s?)\b/g,'organizer$1').replace(/\bcrossstitch\b/g,'cross stitch')
  .split(' ').map(w=>plurals[w]||w).join(' ');
}
const families=[
 ['craft',/\b(?:craft|embroidery|needlepoint|cross stitch|crochet|yarn|stitching|knitting|sewing|macrame|needlework|punch needle|quilting|beading|origami|stitch|embellishment)\b/],
 ['pet',/\b(?:pet|dog|canine|puppy|cat|feline|kitten|paw|animal|fur|shedding)\b/],
 ['kitchen',/\b(?:kitchen|pantry|sink|dish|cooking|countertop|fridge|spice|baking|utensil|meal prep|cabinet|produce|coffee|food)\b/],
 ['travel',/\b(?:travel|carry on|luggage|suitcase|packing|toiletry|passport|flight|airplane|vacation)\b/],
 ['space',/\b(?:clutter|organizing|storage|organizer|organization|tidy|declutter|small apartment|dorm|closet|drawer)\b/],
 ['workspace',/\b(?:workspace|office|desk|cable|computer|laptop|keyboard|mouse)\b/],
 ['garden',/\b(?:garden|gardening|plant|planter|watering|flower|seedling|seed|lawn)\b/],
 ['auto',/\b(?:car|auto|vehicle|dashboard|windshield|truck)\b/]
];
function related(topic,candidate){
 if(!topic)return true;
 if(topic===candidate)return true;
 const terms=words(candidate);
 if([...words(topic)].some(w=>w.length>=3&&!fuzzy.has(w)&&terms.has(w)))return true;
 if(/\b(?:sofa|couch|upholstery)\b/.test(topic)&&/\b(?:sofa|couch|upholstery)\b/.test(candidate))return true;
 return families.some(([,rx])=>rx.test(topic)&&rx.test(candidate));
}
const knownCraft=/\b(needlepoint|embroidery|cross stitch|crochet|knitting|macrame|punch needle|quilting|beading|sewing|origami)\b/;
const craftVariants=['bag charm','keychain','bookmark','ornament','coaster','stocking','pillow','magnet','bracelet','bag','wall hanging','hoop','flower','animal','charm'];
const supporting=/\b(?:with|for|on|by|from|compatible|including|includes|plus|featuring|fits|that|under [0-9]+|near me)\b/;
function tangible(n,candidateRules){
 const tokens=words(n);
 const craft=n.match(knownCraft)?.[1];
 if(/\b(?:replacement|refills?|spare part|repair part)\b/.test(n))return '';
 if(craft){
  const variants=craftVariants.filter(x=>(' '+n+' ').includes(' '+x+' ')).filter(x=>!['bag','charm'].includes(x)||!n.includes('bag charm'));
  if(variants.length>1)return '';
  const variant=variants[0];
  if(tokens.has('kit'))return [craft,variant,'kit'].filter(Boolean).join(' ');
  if(variant)return craft+' '+variant;
 }
 if(/\b(?:fur|hair|lint|shedding)\b/.test(n)){
  const pet=/\b(?:dog|cat|pet|feline|canine|fur|puppy|kitten|paw|shedding)\b/.test(n);
  const kind=['roller','scraper','glove','brush','comb','vacuum','remover','catcher','trap','collector','sponge'].find(k=>tokens.has(k));
  if(kind&&pet)return 'pet hair '+kind;
  if(pet&&/\b(?:removal tool|removal device)\b/.test(n))return 'pet hair remover';
  if(kind&&tokens.has('lint'))return 'lint '+kind;
 }
 if(/\b(?:under sink|under the sink)\b/.test(n)&&tokens.has('organizer'))return 'under sink organizer';
 if(tokens.has('cube')&&tokens.has('packing'))return tokens.has('compression')?'compression packing cube':'packing cube';
 if(/\btowel bar\b/.test(n))return 'towel bar';
 if(candidateRules===2&&/\b(?:cable|cord|wire)(?: management)? tray\b/.test(n)){
  const methods=[
   ['clamp on',/\b(?:clamp on|clamp mount(?:ed)?|c clamp|with clamp)\b/],
   ['screw mount',/\b(?:screw (?:in|on|mount(?:ed)?))\b/],
   ['self adhesive',/\b(?:adhesive|stick on|peel and stick)\b/]
  ].filter(([,pattern])=>pattern.test(n));
  if(methods.length>1)return '';
  if(methods.length===1){
   const extendable=/\b(?:extendable|expandable|telescopic)\b/.test(n);
   const fabric=/\b(?:fabric|cloth)\b/.test(n);
   return [extendable?'extendable':'',fabric?'fabric':'',methods[0][0],'cable tray'].filter(Boolean).join(' ');
  }
 }
 // Conservative fallback for other physical nouns. Preserve nearby modifiers.
 const result=n.split(supporting)[0].split(' ').filter(w=>w.length>=2&&!/^\d|^pcs?$/.test(w)&&(!fuzzy.has(w)||heads.has(w)));
 const index=result.findLastIndex(w=>heads.has(w));
 if(index<0)return '';
 if(index===0){
  const obj=n.match(/^(?:organizer|holder|stand|pouch|bag|container|glove) for (?:a |an |the )?([a-z]{3,24}(?: [a-z]{3,24})?)$/)?.[1];
  return obj&&!fuzzy.has(obj)?obj+' '+result[index]:'';
 }
 const phrase=result.slice(Math.max(0,index-3),index+1);
 if(phrase.every(w=>fuzzy.has(w)))return '';
 return phrase.join(' ');
}
function entity(value,topic='',candidateRules=2){
 const text=maybeString(value),n=normalize(text);
 const reject=(kind,reason)=>({kind,text,reason});
 if(!n||/@|https?:|www\.|(?:\d[ '\-]?){9}|\b(?:shpat_|ghp_|github_pat_|ya29\.|bearer\s+\S+|sk-[a-z0-9]{12})/i.test(text))
  return {kind:'noise',text:'',reason:'Dòng trống, URL hoặc dữ liệu không phù hợp làm truy vấn.'};
 if(brand.test(n)||/[™®]/.test(text))return reject('brand','Có tên riêng, thương hiệu hoặc nhà bán. Kiểm tra quyền và nguồn.');
 if(junk.test(n))return reject('noise','Nội dung số, điều hướng hoặc không phải sản phẩm vật lý.');
 if(question.test(n))return reject('problem','Câu hỏi hoặc vấn đề của khách, chưa phải tên mặt hàng.');
 if(unclear.test(n))return reject('ambiguous','Câu so sánh nhiều lựa chọn; tách riêng trước khi đánh giá.');
 if(topic&&!related(normalize(topic),n))return reject('unrelated','Không khớp chủ đề đang tìm.');
 const name=tangible(n,candidateRules);
 if(!name)return reject('problem','Chưa cô lập được một loại hàng vật lý đủ cụ thể.');
 return {kind:'product',id:name.replace(/ /g,'-'),name,text,normalized:n};
}


// Windows are calendar months, not an arbitrary selection of the last six rows.
function trend(points,asOf){
 const invalid=(status,reason,window=[])=>({status,ratio:null,before:null,after:null,reason,span:'',keyword:'',window});
 if(!validDate(asOf)||!Array.isArray(points)||!points.length)return invalid('unknown','Chưa có chuỗi tìm kiếm theo tháng.');
 const months=[];
 for(let i=6;i>0;i--){
  const d=new Date(asOf);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-i);months.push(d.toISOString().slice(0,7));
 }
 const values=new Map();
 let issue=null;
 for(const p of points){
  if(!months.includes(p?.month))continue;
  if(values.has(p.month)){
   issue??=['duplicate','Có tháng trùng lặp, cần đối soát.'];
   values.set(p.month,{volume:null,duplicate:true});
  }else if(!count(p.volume)){
   issue??=['gaps','Thiếu số liệu tháng, không thay bằng 0.'];
   values.set(p.month,{volume:null});
  }else values.set(p.month,{volume:p.volume});
 }
 const window=months.map(month=>({month,...(values.get(month)??{volume:null})}));
 if(issue)return invalid(...issue,window);
 if(!values.has(months[5]))return invalid('stale','Thiếu tháng trọn vẹn gần nhất.',window);
 if(values.size!==6)return invalid('gaps','Cần 6 tháng trọn vẹn liên tiếp, không ghép khác từ khóa.',window);
 const series=window.map(point=>point.volume);
 const first=series.slice(0,3),last=series.slice(3);
 const sum=xs=>xs.reduce((a,x)=>a+x,0);
 const a=sum(first),b=sum(last);
 const base={before:round(a/3),after:round(b/3),span:months[0]+' → '+months[5],keyword:'',window};
 if(a<30)return {...base,status:'low-base',ratio:null,reason:'Nền dưới 10 lượt/tháng; chưa tính % tăng.'};
 const ratio=b/a-1;
 if(ratio>=0.25&&(last.filter(x=>x>a/3).length<2||Math.max(...last)>b*0.60)){
  return {...base,status:'spike',ratio,reason:'Tăng tập trung hoặc không lặp lại. Kiểm tra mùa vụ trước.'};
 }
 const status=ratio>=0.25?'rising':ratio<=-0.25?'declining':'flat';
 const pct=(ratio>0?'+':'')+Math.round(ratio*100)+'%';
 const reason={rising:'Đà tăng cần kiểm tra mùa vụ',declining:'Lượng tìm kiếm giảm',flat:'Chưa có tín hiệu tăng rõ'}[status];
 return {...base,ratio,status,reason:reason+' ('+pct+' · 3 tháng so 3 tháng trước).'};
}
function trendFor(rows,asOf){
 const readings=rows.filter(r=>r.monthly.length>0).map(r=>({...trend(r.monthly,asOf),keyword:r.keyword,provider:r.provider,platform:r.platform,runAt:r.runAt,
  ...(r.captureOrigin?{captureOrigin:r.captureOrigin}:{})}));
 const usable=readings.filter(x=>['rising','declining','flat','spike'].includes(x.status));
 const summary=new Set(usable.map(x=>x.status)).size>1?
  {...trend([],asOf),status:'conflict',reason:'Biến thể hoặc nguồn cho tín hiệu khác nhau. Không chọn riêng chuỗi tăng.'}:
  usable.sort((a,b)=>b.before-a.before||a.keyword.localeCompare(b.keyword))[0]??readings[0]??trend([],asOf);
 return {summary,readings};
}
const plannerProvider='google_planner_web';
const plannerCsv='planner_csv';
function plannerMonths(points,startDate,endDate){
 if(!Array.isArray(points)||points.length>12)return [];
 const from=startDate.slice(0,7),through=endDate.slice(0,7);
 if(!startDate.endsWith('-01')||new Date(Date.parse(endDate)+86400000).getUTCDate()!==1)return [];
 const valid=points.every((point,i)=>typeof point?.month==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(point.month)&&
  point.month>=from&&point.month<=through&&(i===0||points[i-1].month<point.month)&&(point.volume===null||count(point.volume)));
 return valid?points.map(({month,volume})=>({month,volume})):[];
}
const allowedProviders=new Set(['keywordio_observation','keywordio_csv','keywordtool','keywordtool_csv','dataforseo','dataforseo_ideas','planner_csv',plannerProvider]);
const metricsAllowed=provider=>!provider.startsWith('keywordio');
function https(value){
 try{
  const u=new URL(value);
  if(u.protocol!=='https:'||u.username||u.password||!u.hostname.includes('.')||u.hostname.endsWith('.local'))return '';
  return u.origin+u.pathname;
 }catch{return ''}
}
const socialURL=value=>/^https:\/\/www\.(?:youtube|facebook)\.com\/watch\?v=[\w-]+$/.test(value)?value:https(value);
const tiktokVideoIdentity=url=>/^https:\/\/(?:(?:www|m|old)\.)?tiktok\.com\/@([\w.-]+)\/video\/(\d+)\/?$/.exec(url);
function quoteEconomics({price,fees,reserve,buffer,landed}){
 if(![price,fees,reserve,buffer].every(amount)||price===0)return null;
 const costsKnown=fees>0&&reserve>0&&buffer>0;
 const headroomCents=Math.round((price-fees-reserve-buffer)*100);
 const margin=amount(landed)&&landed>0?round(price-landed-fees-reserve-buffer):null;
 return {margin,costed:costsKnown&&margin!==null&&margin>0,
  maxLanded:costsKnown?Math.max(0,headroomCents-1)/100:null};
}
function socialAvailabilityIssue(availability){
 if(availability==='deleted')return 'Bài đã bị xóa.';
 if(availability==='restricted')return 'Bài bị giới hạn quyền xem.';
 if(availability==='unavailable')return 'Nguồn hiện không mở được.';
 return '';
}
function manualCheck(row,asOf){
 if(!row||row.market!=='US'||row.verified!==true||!fresh(row.date,asOf,90))return 'Cần xác nhận nguồn tại Mỹ với ngày trong 90 ngày gần nhất.';
 const source=maybeString(row.source,500);
 if(row.kind==='social'){
  if(socialShareLink(source))return 'Mở link chia sẻ rồi dùng đường dẫn đầy đủ của bài.';
  const availabilityIssue=socialAvailabilityIssue(row.availability);
  if(availabilityIssue)return availabilityIssue;
  if(row.geography==='outside_us')return 'Nguồn ngoài Mỹ, chỉ dùng tham khảo.';
  const safe=value=>typeof value==='string'&&!!value.trim()&&value.length<=240&&!/[\x00-\x1f]|@|shpat_|github_pat_|gh[pousr]_|ya29\.|Bearer\s|sk-[a-z0-9]{12,}/i.test(value);
  if(!https(source)||!safe(row.buyerSignal)||!safe(row.demoIdea))return 'Cần link bài công khai, dấu hiệu khách quan tâm và cảnh có thể quay bằng mẫu thật.';
  return '';
 }
 if(!source||/@|shpat_|ghp_|github_pat_|Bearer\s/i.test(source))return 'Thiếu nguồn hoặc nguồn có dữ liệu không được phép.';
 if(row.kind==='quote'){
  if(!validDate(row.validUntil)||row.validUntil<asOf||row.validUntil<row.date)return 'Báo giá đã hết hạn hoặc thiếu ngày hiệu lực.';
  if(row.quoteZip!==undefined&&(typeof row.quoteZip!=='string'||!/^\d{5}$/.test(row.quoteZip)))return 'ZIP báo giá phải gồm 5 chữ số.';
  if(!['landed','price','fees','reserve','buffer'].every(k=>amount(row[k]))||row.landed===0||row.price===0||typeof row.samplePassed!=='boolean')return 'Báo giá cần giá vốn và giá bán dương, đủ phí, dự phòng, trạng thái mẫu.';
  return '';
 }
 if(!fresh(row.startDate,asOf,90)||row.startDate>row.date)return 'Kỳ phải theo thứ tự và nằm trong cửa sổ 90 ngày gần nhất.';
 if(row.kind==='sold'){
  if(!https(source)||!count(row.units)||!row.units)return 'Cần URL HTTPS của giao dịch hoàn tất và số lượng nguyên dương.';
  return '';
 }
 if(row.kind==='organic'){
  if(row.paidOrganic!==true)return 'Chỉ dùng đơn tự nhiên đã thu tiền và đối chiếu nguồn.';
  if(!['orders','refunds','days','creatives','delivered','unresolved'].every(k=>count(row[k]))||!Number.isFinite(row.contribution)||Math.abs(row.contribution)>1e10)return 'Kiểm tra số đơn, hoàn, giao, ngày, clip, lãi và sự cố.';
  const net=row.orders-row.refunds;
  if(net<0||row.delivered>net||row.days>net||row.days>age(row.startDate,row.date)+1||row.creatives>net||row.unresolved>row.orders||(!row.orders&&row.contribution>0))return 'Số đơn sau hoàn, giao thành công, số ngày hoặc số nội dung không khớp.';
  return '';
 }
 return 'Không hỗ trợ loại chứng cứ này.';
}
const labels={
 hypothesis:'Giả thuyết từ truy vấn',observed:'Đã thấy sản phẩm, chưa đủ dữ kiện',investigate:'Ưu tiên kiểm chứng',sample:'Kiểm mẫu & lợi nhuận',organic:'Thử bán tự nhiên',validated:'Đạt mốc nội bộ · tự khai',hold:'Tạm dừng · rà soát rủi ro'
};
function currentQuotes(records,asOf){
 const latest=new Map();
 for(const row of records){
  if(row?.kind!=='quote'||row.date>asOf||manualCheck(row,row.date))continue;
  const key=JSON.stringify([row.candidateId,https(row.source)||row.source.trim().toLowerCase(),row.quoteZip??'']);
  if(!latest.has(key)||latest.get(key).date<=row.date)latest.set(key,row);
 }
 return new Set(latest.values());
}
function socialReview(records,costed,stop){
 if(!records.length)return null;
 const parents=records.map((_,index)=>index),refs=new Map();
 function groupOf(index){
  while(parents[index]!==index)index=parents[index];
  return index;
 }
 for(const [index,{row}] of records.entries()){
  const references=[row.source,...list(row.relatedSources)]
   .map(value=>socialLink(value)?.key??socialURL(value)).filter(Boolean);
  if(row.socialGroup)references.push(row.socialGroup);
  for(const key of references){
   if(refs.has(key))parents[groupOf(index)]=groupOf(refs.get(key));
   else refs.set(key,index);
  }
 }
 const observed=new Set(),independentClips=new Set(),creators=new Map();
 for(const [index,{row,eligible}] of records.entries()){
  if(!eligible)continue;
  const id=groupOf(index);
  observed.add(id);
  if(row.independent!==true)continue;
  independentClips.add(id);
  const video=tiktokVideoIdentity(socialURL(row.source));
  if(!video)continue;
  const creator=video[1].toLowerCase();
  if(!creators.has(creator))creators.set(creator,[]);
  creators.get(creator).push(id);
 }
 if(!observed.size)return null;
 for(const clips of creators.values()){
  for(const id of clips.slice(1))parents[groupOf(id)]=groupOf(clips[0]);
 }
 const groups=new Map();
 let demo=null,lead=null;
 for(const [index,{row,eligible}] of records.entries()){
  if(!eligible)continue;
  const id=groupOf(index);
  if(row.independent===true){
   if(!groups.has(id))groups.set(id,new Set());
   groups.get(id).add(row.signalType);
  }
  if(row.signalType==='demo'&&(!demo||(demo.independent!==true&&row.independent===true)))demo=row;
  if(row.independent===true&&(row.signalType==='problem'||row.signalType==='purchase')&&
   (!lead||(lead.signalType==='problem'&&row.signalType==='purchase')))lead=row;
 }
 const independent=[...groups.values()];
 const creatorOverlap=independentClips.size-independent.length;
 const purchaseSignals=independent.filter(types=>types.has('purchase')).length;
 const independentDemos=independent.filter(types=>types.has('demo')).length;
 const buyerSignal=purchaseSignals>0||independent.filter(types=>types.has('problem')).length>=2;
 const corroborated=independent.length>=2&&buyerSignal;
 const level=corroborated&&demo&&costed&&!stop?3:corroborated?2:1;
 let support=null;
 if(level===3){
  const leadGroup=groupOf(records.findIndex(({row})=>row===lead));
  const alternatives=records.filter(({row,eligible},index)=>eligible&&row.independent===true&&groupOf(index)!==leadGroup&&
   (lead.signalType!=='problem'||row.signalType==='problem'));
  support=(alternatives.find(({row})=>row===demo)??
   alternatives.find(({row})=>row.signalType==='purchase'||row.signalType==='problem')??alternatives[0]).row;
 }
 return {review:{observed:observed.size,independent:independent.length,purchaseSignals,independentDemos,level,
  ...(creatorOverlap?{creatorOverlap}:{}),
  label:['','Có đầu mối','Đáng đối chiếu','Đáng thử mẫu'][level]},demo,lead,support,buyerSignal};
}
function evaluate(group,asOf){
 const rows=group.keywordRows.sort((a,b)=>a.keyword.localeCompare(b.keyword)||a.provider.localeCompare(b.provider)||a.platform.localeCompare(b.platform));
 const keywords=[...new Set(rows.map(r=>r.keyword))],activeListings=group.listings.length;
 const {summary:history,readings}=trendFor(rows,asOf);
 const commercial=rows.some(r=>/\b(?:buy|shop|price|best|sale|order|worth|comparison|review|versus|discount)\b/i.test(r.keyword));
 const volumes=rows.filter(r=>r.volume!==null).sort((a,b)=>b.volume-a.volume);
 const firstVolume=volumes[0],volume=firstVolume?.volume??null;
 const manual=group.records;
 const sold=manual.sold,quote=manual.quote,owned=manual.organic,social=manual.social;
 const soldUnits=sold?.units??null;
 const organicOrders=owned?owned.orders-owned.refunds:null;
 const observed=!!(activeListings||sold||quote||organicOrders>0);
 const {margin,costed}=quoteEconomics(quote??{})??{margin:null,costed:false};
 const sampleReady=costed&&quote.samplePassed;
 const attributed=!!(owned&&organicOrders>=10&&owned.days>=3&&owned.creatives>=2);
 const delivered=!!(owned&&owned.delivered>=3&&owned.unresolved===0);
 const liveMargin=!!(owned&&quote&&owned.orders>0&&owned.contribution/owned.orders>quote.buffer);
 const passed=!!(sold&&sampleReady&&attributed&&delivered&&liveMargin);
 const organicStop=!!(owned&&(owned.unresolved>0||owned.contribution<=0&&owned.orders>0));
 const stop=organicStop||!!(quote&&margin<=0);
 const emerging=history.status==='rising';
 const stage=stop?'hold':passed?'validated':sold&&sampleReady?'organic':sold?'sample':
  emerging||observed&&commercial?'investigate':observed?'observed':'hypothesis';
 const breakdown=[];
 const component=(key,label,points,max,why)=>breakdown.push({key,label,points,max,why});
 const [traffic,searchReason]=emerging?[25,'Chuỗi sáu tháng đạt ngưỡng đà tăng.']:
  ['flat','declining','spike'].includes(history.status)?[15,'Có chuỗi sáu tháng đủ số trên nền từ 10 lượt/tháng.']:
  volume>0?[12,'Có ước tính lượt tìm dương cho “'+firstVolume.keyword+'”.']:
  commercial?[7,'Có cụm từ mang dấu hiệu thương mại.']:
  rows.length?[4,'Có cụm từ gắn với sản phẩm.']:[0,'Chưa có cụm từ gắn với sản phẩm.'];
 const marketEvidence=sold?20:activeListings?5:0;
 const organicEvidence=owned?(organicOrders>0?5:0)+(attributed?10:0)+(delivered?10:0)+(liveMargin?10:0):0;
 component('search','Tìm kiếm',traffic,25,searchReason);
 component('market','Giao dịch đối chiếu',marketEvidence,20,sold?'Bạn tự đối chiếu '+soldUnits+' đơn của sản phẩm tương tự.':activeListings?'Chỉ thấy hàng đang chào bán, không coi là đơn.':'Chưa có chứng cứ giao dịch đã bán.');
 component('supply','Giá vốn và mẫu',sampleReady?20:costed?10:0,20,quote?'Tự khai · dư địa '+margin.toFixed(2)+' USD/đơn sau phí và dự phòng. '+(quote.samplePassed?'Mẫu đạt.':'Chưa xác nhận mẫu đạt.'):'Cần báo giá còn hiệu lực và kết quả thử mẫu.');
 component('organic','Đơn của cửa hàng',organicEvidence,35,owned?'Tự khai · '+organicOrders+' đơn sau hoàn, '+owned.delivered+' đơn giao, '+owned.unresolved+' đơn tồn.':'Chưa có số liệu đơn tự nhiên đã thu tiền.');
 const why=[
  keywords.length?keywords.length+' cụm gắn với sản phẩm. Ví dụ: “'+keywords[0]+'”.':group.socialLead?'Ứng viên được ghi từ social, chưa có báo cáo tìm kiếm.':'Sản phẩm lấy từ danh mục được phép, chưa có truy vấn.',
  ...(volume===null?['Không có volume đã xác định.']:['Mức volume cao nhất của một cụm: '+volume+' · “'+firstVolume.keyword+'” ('+
   (firstVolume.provider===plannerProvider?'Keyword Planner · Google US':firstVolume.provider)+'). Không cộng các nguồn.']),
  ...(history.status!=='unknown'?[history.reason+(history.keyword?' “'+history.keyword+'”'+(history.span?' · '+history.span:''):'')]:[]),
  ...breakdown.slice(1).filter(x=>x.points||manual[x.key]||x.key==='supply'&&quote).map(x=>x.why)
 ];
 const missing=[];
 if(!emerging)missing.push('Chưa chứng minh đà tăng. '+history.reason);
 if(!sold)missing.push('Ghi giao dịch hoàn tất tại Mỹ của sản phẩm tương tự; không thay bằng lượt tìm hoặc listing.');
 if(!costed)missing.push('Cần giá bán, giá đến tay, phí, dự phòng hoàn và tăng phí đều dương; vẫn còn lãi.');
 if(!quote?.samplePassed)missing.push('Thử mẫu đúng cấu hình và tự xác nhận đạt.');
 if(!attributed)missing.push('Đối chiếu ≥10 đơn tự nhiên đã thu tiền sau hoàn, ≥3 ngày bán, ≥2 clip.');
 if(!delivered)missing.push('Xác nhận ≥3 đơn đã giao, không còn sự cố.');
 if(!liveMargin)missing.push('Lãi đóng góp thực tế mỗi đơn phải vượt khoản đệm rủi ro.');
 const next=stop?'Xử lý đơn tồn hoặc chi phí âm trước khi mở rộng.':passed?'Đối soát độc lập ở OneLab. Không tự bật quảng cáo.':
 !social&&!owned&&!sampleReady?'Tìm bài social về đúng vấn đề, đọc phản hồi và ghi một cảnh demo có thể quay.':
 !sold?'Kiểm tra đơn đã bán của đúng loại sản phẩm tại Mỹ.':
 !costed?'Xin báo giá giao đến Mỹ và tính dư địa sau phí.':
 !quote.samplePassed?'Đặt kế hoạch thử mẫu trước khi bán.':
 !attributed?'Thử nội dung tự nhiên, đối chiếu từng đơn theo UTM.':
 !delivered?'Kiểm tra giao hàng và hoàn trả.':'Đối chiếu lãi thực trên từng đơn.';
 const {review,demo,lead,support,buyerSignal}=socialReview(group.socialRecords,costed,stop)??{};
 const sampleGaps=group.socialLead||group.socialRecords.length?[
  ...(!review?['Ghi bài mở được, thuộc đúng dạng hàng và có nhận xét đã đối chiếu.']:[]),
  ...(review?.creatorOverlap&&review.independent<2?['Các clip cùng tài khoản TikTok chỉ tính là một nguồn độc lập.']:[]),
  ...(review&&review.independent<2?['Đối chiếu ít nhất hai nguồn độc lập về cùng dạng hàng.']:[]),
  ...(review&&review.independent>=2&&!buyerSignal?['Ghi một dấu hiệu hỏi mua hoặc cùng vấn đề được nhắc ở hai nguồn.']:[]),
  ...(!demo?['Ghi cảnh demo đúng dạng hàng có thể quay lại bằng mẫu.']:[]),
  ...(!quote?['Xin báo giá giao đến khách tại Mỹ còn hiệu lực.']:margin<=0?
   ['Giá hiện tại chưa còn phần dư sau phí và dự phòng.']:!costed?['Bổ sung phí, dự phòng hoàn và khoản đệm để tính phần dư.']:[]),
  ...(organicStop?['Đối chiếu lãi thực tế hoặc xử lý sự cố đang tồn.']:[])
 ]:null;
 return {id:group.id,name:group.name,observed,status:observed?'observed':'hypothesis',stage,stageLabel:labels[stage],
  ...(group.variantOf?{variantOf:group.variantOf}:{}),
  score:breakdown.reduce((n,x)=>n+x.points,0),breakdown,why,missing,next,keywords,keywordRows:rows,listings:group.listings,
  signals:{trend:history,trendReadings:readings,intent:commercial,volume,volumeKeyword:firstVolume?.keyword??null,activeListings,soldUnits,margin,organicOrders,emerging,manualKinds:Object.keys(manual),
   ...(social?{social:{source:socialURL(social.source),buyerSignal:social.buyerSignal,demoIdea:social.demoIdea}}:{}),
   ...(review?{socialReview:review}:{}),...(sampleGaps?{sampleGaps}:{}),
   ...(review?.level===3?{sampleDemo:{source:socialURL(demo.source),idea:demo.demoIdea,date:demo.date},
    sampleLead:{source:socialURL(lead.source),note:lead.buyerSignal,date:lead.date},
    sampleCorroboration:{source:socialURL(support.source),note:support.buyerSignal,date:support.date},
    sampleSupply:{source:quote.source,link:https(quote.source)||null,
     landed:quote.landed,price:quote.price,validUntil:quote.validUntil,...(quote.quoteZip?{quoteZip:quote.quoteZip}:{})}}:{})}};
}


function discover(input={}){
 const asOf=input.asOf===undefined?new Date().toISOString().slice(0,10):input.asOf;
 const topic=maybeString(input.topic,120);
 const classify=value=>entity(value,topic,input.candidateRules);
 const groups=new Map(),warnings=new Set(),rejected=[];
 const done=candidates=>{
  const sampleShortlist=candidates.filter(row=>row.signals.socialReview?.level===3)
   .sort((a,b)=>b.signals.socialReview.independent-a.signals.socialReview.independent||b.score-a.score||a.id.localeCompare(b.id))
   .slice(0,3).map(row=>row.id);
  return {topic,market:'US',asOf,candidates,sampleShortlist,rejected,warnings:[...warnings]};
 };
 if(!topic||!validDate(asOf)||(input.market??'US')!=='US'){
  warnings.add('Cần một chủ đề, thị trường US và ngày đối chiếu hợp lệ.');return done([]);
 }
 function obtain(e){
  if(!groups.has(e.id))groups.set(e.id,{id:e.id,name:e.name,search:new Map(),listings:[],records:Object.create(null),socialRecords:[]});
  return groups.get(e.id);
 }
 const reject=(kind,text,reason)=>rejected.push({kind,text,reason});
 const reports=list(input.reports).slice(0,50).map(report=>({report}));
 for(const {report,variant} of reports){
  const provider=report?.provider;
  if(provider==='social_lead'&&report.platform==='social'&&report.market==='US'&&report.topic===topic){
   if(report.includeTopic!==false){
    const lead=classify(topic);
    const group=obtain(lead.kind==='product'?lead:{id:'social-'+normalize(topic).replace(/ /g,'-'),name:topic});
    group.socialLead=true;
   }
   for(const item of list(report.variants).slice(0,20)){
    if(!/^social-variant-[a-f0-9]{32}$/.test(item?.id??'')||!maybeString(item.name,80))continue;
    const group=obtain({id:item.id,name:maybeString(item.name,80)});
    group.socialLead=true;group.variantOf=item.parentId;
    if([plannerProvider,plannerCsv].includes(item.planner?.provider)&&item.planner.rows?.length===1)
     reports.push({report:item.planner,variant:item});
   }
   continue;
  }
  if(!allowedProviders.has(provider)){warnings.add('Bỏ qua nguồn không phải gợi ý tìm kiếm được hỗ trợ.');continue}
  const run=dateOnly(report.runAt||report.observedOn);
  const observation=provider==='keywordio_observation';
  const planner=provider===plannerProvider;
  const csv=provider===plannerCsv;
  if(report.market!=='US'){warnings.add('Bỏ nguồn không xác định đúng thị trường US.');continue}
  if(!fresh(run,asOf,90)&&!(observation&&validDate(run)&&run<=asOf)){warnings.add('Bỏ nguồn thiếu ngày, ở tương lai hoặc ngoài 90 ngày gần nhất.');continue}
  if(planner&&(report.kind!=='google_ads_web_ideas'||report.platform!=='google'||report.language!=='en'||report.network!=='GOOGLE_SEARCH'||
     maybeString(report.keyword).toLowerCase()!==maybeString(variant?.name??topic).toLowerCase())){
   warnings.add('Bỏ báo cáo Keyword Planner không đúng từ khóa gốc hoặc phạm vi.');continue;
  }
  if(csv&&(report.platform!=='google'||report.scope!=='confirmed_by_user'||maybeString(report.topic).toLowerCase()!==maybeString(variant?.name??topic).toLowerCase()||
     !validDate(report.startDate)||!validDate(report.endDate))){
   warnings.add('Bỏ CSV Keyword Planner chưa có xác nhận phạm vi và kỳ đo cho phiên này.');continue;
  }
  const period=report.startDate||report.endDate;
  if(period&&(!validDate(report.startDate)||!validDate(report.endDate)||report.startDate>report.endDate||
     report.endDate>run||(!planner&&!csv&&!fresh(report.endDate,run,90)))){
   warnings.add('Bỏ nguồn có khoảng thời gian thiếu hoặc không khớp ngày tra cứu.');continue
  }
  const plannerVolume=planner&&!!period&&fresh(report.endDate,asOf,90);
  const csvVolume=csv&&fresh(report.endDate,asOf,90);
  if(planner&&!plannerVolume)warnings.add('Giữ gợi ý Keyword Planner. Mức volume thiếu kỳ đo hoặc kỳ đã quá 90 ngày.');
  if(csv&&!csvVolume)warnings.add('Giữ các cụm khớp trong CSV Keyword Planner. Kỳ đo đã quá 90 ngày.');
  const platform=maybeString(report.platform,30)||(['dataforseo','dataforseo_ideas','planner_csv'].includes(provider)?'google':'unknown');
  for(const item of list(report.rows).slice(0,1000)){
   if(item?.market&&item.market!=='US'||item?.provider&&item.provider!==provider||item?.platform&&item.platform!==platform){
    warnings.add('Bỏ dòng không cùng nguồn, thị trường hoặc nền tảng với báo cáo.');continue
   }
   if(variant&&maybeString(item?.keyword).toLowerCase()!==maybeString(variant.name).toLowerCase())continue;
   const e=variant?{id:variant.id,kind:'product',name:variant.name,text:maybeString(item.keyword)}:classify(item?.keyword);
   if(e.kind!=='product'){
    rejected.push({...e,provider,runAt:run,...(planner&&report.captureOrigin==='batch_response'?{captureOrigin:report.captureOrigin}:{})});
    continue;
   }
   const g=obtain(e);
   const tag=[provider,platform,e.text.toLowerCase()].join('|'),previous=g.search.get(tag);
   const eligible=metricsAllowed(provider);
   const cutoff=(report.endDate||run).slice(0,7);
   const through=report.endDate?new Date(Date.parse(report.endDate)+86400000).toISOString().slice(0,7):cutoff;
   let monthly=[];
   if(plannerVolume)monthly=plannerMonths(item.monthly,report.startDate,report.endDate);
   else if(eligible&&!planner&&!csv){
    monthly=list(item.monthly).slice(-24).filter(m=>m&&typeof m.month==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m.month))
     .filter(m=>m.month<through&&(!report.startDate||m.month+'-01'>=report.startDate))
     .map(m=>({month:m.month,volume:count(m.volume)?m.volume:null})).sort((a,b)=>a.month.localeCompare(b.month));
   }
   const volume=planner?(plannerVolume?item.monthlyVolume:null):csv&&!csvVolume?null:item.volume;
   const bounds=item.volumeRange;
   const range=csvVolume&&volume===null&&count(bounds?.lower)&&count(bounds?.upper)&&bounds.lower<bounds.upper?
    {lower:bounds.lower,upper:bounds.upper}:null;
   const row={keyword:e.text,provider,market:'US',platform,runAt:run,volume:eligible&&count(volume)?volume:null,monthly,
    ...(range?{volumeRange:range}:{}),
    ...(planner&&report.captureOrigin==='batch_response'?{captureOrigin:report.captureOrigin}:{}),
    ...(period?{startDate:report.startDate,endDate:report.endDate}:{})};
   if(previous?.runAt===run&&(previous.volume!==row.volume||previous.volumeRange?.lower!==range?.lower||
      previous.volumeRange?.upper!==range?.upper||JSON.stringify(previous.monthly)!==JSON.stringify(monthly))){
    warnings.add('Một nguồn báo số liệu khác nhau cùng ngày cho một truy vấn. Không dùng số của dòng trùng.');
    previous.volume=null;previous.monthly=[];delete previous.volumeRange;
   }else if(!previous||previous.runAt<run)g.search.set(tag,row);
  }
 }
 // Production eBay references are intentionally isolated in the UI: no joins, export or score.
 const seenLinks=new Set();
 for(const item of list(input.listings).slice(0,500)){
  const url=https(item?.url),source=maybeString(item?.source,100);
  if(!['manual','authorized'].includes(item?.provider)||item.authorized!==true||/(?:^|[./ ])ebay[. /]/i.test(url+' '+source)||(!url&&!source)){
   warnings.add('Bỏ listing không có quyền dùng để phân tích.');continue
  }
  if(item.market!=='US'||!fresh(dateOnly(item.observedAt),asOf,30)){warnings.add('Bỏ listing không đúng thị trường hoặc đã cũ.');continue}
  const e=classify(item.title);
  if(e.kind!=='product'){reject(e.kind,e.text,e.reason);continue}
  if(item.candidateId&&item.candidateId!==e.id){reject('unrelated',e.text,'Tiêu đề không khớp loại hàng được chọn.');continue}
  const key=url||source.toLowerCase();
  if(seenLinks.has(key))continue;
  seenLinks.add(key);
  obtain(e).listings.push({title:e.text,source,provider:item.provider,url,market:'US',observedAt:dateOnly(item.observedAt),price:item.currency==='USD'&&amount(item.price)?item.price:null});
 }
 const manual=list(input.manual).slice(0,100),latestQuotes=currentQuotes(manual,asOf);
 for(const item of manual){
  const g=groups.get(item?.candidateId);
  if(!g){warnings.add('Bỏ dữ liệu tự khai chưa khớp ứng viên.');continue}
  const error=manualCheck(item,asOf);
  // An archived observation can still identify reposts without contributing a signal.
  if(item.kind==='social'&&(!error||item.date<=asOf&&
    !manualCheck({...item,availability:'available',geography:'unknown'},item.date))){
   g.socialRecords.push({row:item,eligible:!error});
  }
  if(error){warnings.add(g.name+' · Không tính tự khai: '+error);continue}
  if(item.kind==='quote'&&!latestQuotes.has(item)){
   warnings.add(g.name+' · Báo giá đã được thay bằng bản mới của cùng nguồn và ZIP.');continue;
  }
  const prev=g.records[item.kind];
  if(prev&&item.kind!=='social')warnings.add('Mỗi loại tự khai chỉ lấy kỳ mới nhất theo ứng viên, không cộng chồng kỳ.');
  if(!prev||prev.date<=item.date)g.records[item.kind]=item;
 }
 const candidates=[...groups.values()].map(g=>evaluate({...g,keywordRows:[...g.search.values()]},asOf))
  .sort((a,b)=>Number(a.stage==='hold')-Number(b.stage==='hold')||b.score-a.score||
   (b.signals.socialReview?.level??0)-(a.signals.socialReview?.level??0)||a.id.localeCompare(b.id));
 if(candidates.length)warnings.add('Ưu tiên nghiên cứu, không phải dự báo doanh số. Gợi ý tìm kiếm, volume và quảng cáo không chứng minh đơn đã bán.');
 return done(candidates);
}
const api={discover,entity,normalize,trend,manualCheck,socialAvailabilityIssue,quoteEconomics,currentQuotes};
if(typeof module!=='undefined')module.exports=api;else root.DiscoveryEngine=api;
})(globalThis);


/* SEO + multi-channel organic brief. Deterministic templates only: no invented claims, reviews or numbers. */
(function(root){
'use strict';
const SCHEMA='onelab-organic-brief/v1';
const FILL='[Điền: ';
const clean=x=>typeof x==='string'?x.replace(/\s+/g,' ').trim():'';
const lower=x=>clean(x).toLowerCase();
const secret=/\b(?:api[_-]?key|password|passwd|secret|token|bearer|cookie)\b|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|(?:\d[ ().-]?){9,}/i;
const secretWord=/(?:api[_-]?key|passw(?:or)?d|secret|token|bearer|cookie)/i;
const keywordOk=q=>/^[a-z0-9][a-z0-9 '&+./-]{1,79}$/.test(q)&&!secret.test(q)&&!secretWord.test(q);
const SMALL=new Set(['a','an','and','as','at','but','by','for','from','in','into','of','on','or','the','to','vs','with','without']);
const titleCase=s=>lower(s).split(' ').map((w,i)=>i&&SMALL.has(w)?w:w.charAt(0).toUpperCase()+w.slice(1)).join(' ');
const capFirst=s=>{const t=clean(s);return t.charAt(0).toUpperCase()+t.slice(1);};
const fit=(s,max)=>{
 const t=clean(s);
 if(t.length<=max)return t;
 const cut=t.slice(0,max+1);
 const at=cut.lastIndexOf(' ');
 return (at>max*.6?cut.slice(0,at):t.slice(0,max)).replace(/[\s,;:–-]+$/,'');
};
const slug=(s,max=60)=>{
 const base=lower(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
 if(base.length<=max)return base;
 const cut=base.slice(0,max+1);
 const at=cut.lastIndexOf('-');
 return (at>20?cut.slice(0,at):base.slice(0,max)).replace(/-+$/,'');
};
const htmlEscape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const INTENTS={
 howto:{label:'Hướng dẫn / cách làm',use:'Bài blog chính, video hướng dẫn, hook video'},
 problem:{label:'Nỗi đau / vấn đề',use:'Hook 3 giây, đoạn vấn đề trên trang sản phẩm, blog phụ'},
 question:{label:'Câu hỏi',use:'FAQ trang sản phẩm và blog'},
 comparison:{label:'So sánh / chọn mua',use:'Mục so sánh trong blog, FAQ'},
 commercial:{label:'Ý định mua',use:'Tiêu đề, mô tả trang sản phẩm'},
 product:{label:'Tên dạng sản phẩm',use:'Tiêu đề, H1, mô tả, tên biến thể'}
};
function intentOf(q){
 if(/^(?:how to|how do|ways to|best way to|easiest way to)\b|\b(?:diy|hack|hacks|tips|tutorial|ideas)\b/.test(q))return 'howto';
 if(/^(?:what|why|can|does|do|is|are|which|where|when|will|should)\b|\?$/.test(q))return 'question';
 if(/\b(?:vs|versus|best|top|review|reviews|alternative|alternatives|compare|comparison)\b/.test(q))return 'comparison';
 if(/\b(?:buy|price|cheap|sale|deal|deals|near me|shop|order|discount)\b/.test(q))return 'commercial';
 if(/\b(?:remove|removal|get rid|rid of|stop|prevent|fix|clean|cleaning|keep|hide|protect|without|stuck|mess|messy|clutter|smell|odor|stain|damage)\b/.test(q))return 'problem';
 return 'product';
}
function tierOf(v){
 if(v===null||v===undefined)return 'unknown';
 if(v===0)return 'zero';
 if(v<50)return 'thin';
 if(v<=1500)return 'niche';
 if(v<=5000)return 'mid';
 return 'broad';
}
const TIERS={unknown:'Chưa có volume',zero:'0 theo báo cáo',thin:'Mỏng (<50)',niche:'Ngách vừa (50–1.500)',mid:'Trung bình (1.501–5.000)',broad:'Đại trà (>5.000)'};
const toVolume=v=>{
 if(v===null||v===undefined||v==='')return null;
 const n=typeof v==='number'?v:Number(String(v).replace(/[,\s]/g,''));
 return Number.isSafeInteger(n)&&n>=0&&n<1e9?n:null;
};

function normalizeInput(raw){
 if(!raw||typeof raw!=='object')throw Error('Thiếu dữ liệu brief.');
 const product=clean(raw.product).slice(0,90);
 const primary=lower(raw.primaryKeyword);
 if(!product||secret.test(product))throw Error('Nhập tên dạng sản phẩm bằng tiếng Anh, không kèm thông tin cá nhân.');
 if(!keywordOk(primary))throw Error('Cụm từ khóa chính cần là cụm tiếng Anh 2–80 ký tự.');
 const seen=new Map(),keywords=[];
 for(const row of Array.isArray(raw.keywords)?raw.keywords:[]){
  const keyword=lower(row?.keyword);
  if(!keywordOk(keyword)||seen.has(keyword))continue;
  const entry={keyword,volume:toVolume(row?.volume),source:clean(row?.source).slice(0,40)||'manual'};
  seen.set(keyword,entry);keywords.push(entry);
  if(keywords.length>=60)break;
 }
 const primaryVolume=toVolume(raw.primaryVolume);
 if(seen.has(primary)){if(seen.get(primary).volume===null)seen.get(primary).volume=primaryVolume;}
 else keywords.unshift({keyword:primary,volume:primaryVolume,source:'manual'});
 const lines=(v,max,len)=>(Array.isArray(v)?v:String(v||'').split(/\r?\n/)).map(x=>clean(String(x))).filter(x=>x&&!secret.test(x)).map(x=>x.slice(0,len)).slice(0,max);
 const price=toPrice(raw.price),compareAt=toPrice(raw.compareAt);
 let storeUrl=null;
 try{
  if(clean(raw.storeUrl)){
   const u=new URL(clean(raw.storeUrl));
   if(u.protocol==='https:'&&!u.username&&!u.password&&/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname))storeUrl='https://'+u.hostname.toLowerCase();
  }
 }catch{storeUrl=null;}
 const trends=raw.trends&&typeof raw.trends==='object'&&['alive','steady','cooling','spike','low_baseline','stale'].includes(raw.trends.verdict)?{
  verdict:raw.trends.verdict,label:clean(raw.trends.label),term:lower(raw.trends.term),pastPeak:!!raw.trends.pastPeak,
  vsPrior:Number.isFinite(raw.trends.vsPrior)?raw.trends.vsPrior:null,vsYear:Number.isFinite(raw.trends.vsYear)?raw.trends.vsYear:null,
  reasons:lines(raw.trends.reasons,6,240),property:['web','shopping','youtube'].includes(raw.trends.property)?raw.trends.property:'web',us:raw.trends.us!==false,
  period:raw.trends.period&&Array.isArray(raw.trends.period.recent)?{recent:raw.trends.period.recent.slice(0,2).map(String),prior:(raw.trends.period.prior||[]).slice(0,2).map(String)}:null
 }:null;
 const rising=(Array.isArray(raw.rising)?raw.rising:[]).map(r=>({query:lower(r?.query),breakout:!!r?.breakout,pct:Number.isFinite(r?.pct)?r.pct:null}))
  .filter(r=>keywordOk(r.query)).slice(0,15);
 return {
  product,primaryKeyword:primary,keywords,
  plannerPeriod:Array.isArray(raw.plannerPeriod)&&raw.plannerPeriod.length===2?raw.plannerPeriod.map(String):null,
  readOn:/^\d{4}-\d{2}-\d{2}$/.test(raw.readOn||'')?raw.readOn:null,
  audience:clean(raw.audience).slice(0,160),
  pains:lines(raw.pains,8,280),
  demo:clean(raw.demo).slice(0,280),
  oldWay:clean(raw.oldWay).slice(0,120),
  price,compareAt,storeUrl,trends,rising
 };
}
function toPrice(v){
 if(v===null||v===undefined||v==='')return null;
 const n=typeof v==='number'?v:Number(String(v).replace(/[$,\s]/g,''));
 return Number.isFinite(n)&&n>0&&n<100000?Math.round(n*100)/100:null;
}

const VERB=/^(?:remove|get rid of|clean|stop|prevent|hide|keep|organize|store|fix|protect|untangle|declutter)\b/;
function hookFor(keyword,variant){
 const k=keyword.replace(/^(?:how to|how do i|how do you|best way to|easiest way to|ways to)\s+/,'');
 if(variant===2)return 'Everyone searching "'+k+'" should see this 10-second test.';
 if(VERB.test(k))return 'The easiest way to '+k+' (no tricks, just this).';
 return capFirst(k)+'? Watch this before you buy anything.';
}
const tag=s=>'#'+lower(s).replace(/[^a-z0-9]+/g,'');
function pickTop(rows,intents){
 return rows.filter(r=>intents.includes(r.intent)).sort((a,b)=>(b.volume??-1)-(a.volume??-1))[0]||null;
}

function build(raw,{now=new Date()}={}){
 const input=normalizeInput(raw);
 const rows=input.keywords.map(r=>({...r,intent:intentOf(r.keyword),tier:tierOf(r.volume)}));
 const primaryRow=rows.find(r=>r.keyword===input.primaryKeyword);
 const keywordMap=rows.map(r=>({...r,intentLabel:INTENTS[r.intent].label,tierLabel:TIERS[r.tier],
  use:r.keyword===input.primaryKeyword?'Từ khóa chính: SEO title, H1, handle, caption':INTENTS[r.intent].use}))
  .sort((a,b)=>Number(b.keyword===input.primaryKeyword)-Number(a.keyword===input.primaryKeyword)||(b.volume??-1)-(a.volume??-1));
 const product=titleCase(input.product);
 const handle=slug(input.primaryKeyword);
 const problemRow=pickTop(rows.filter(r=>r!==primaryRow),['problem','howto']);
 const pain=input.pains[0]||'';
 const demo=input.demo;
 const oldWay=input.oldWay||'';

 // --- Shopify product page ---
 const primaryTitle=titleCase(input.primaryKeyword);
 const productHasPrimary=lower(input.product).includes(input.primaryKeyword);
 const titleOptions=productHasPrimary?[product,primaryTitle]:[primaryTitle+' – '+product,primaryTitle+' | '+product,primaryTitle];
 const seoTitle=fit(titleOptions.find(t=>t.length<=60)||titleOptions.at(-1),60);
 const metaBase=demo?capFirst(input.primaryKeyword)+' made simple: '+demo.replace(/\.$/,'')+'.':
  capFirst(input.primaryKeyword)+' with the '+product+(input.audience?' for '+input.audience:'')+'.';
 const metaTail=pain?' Built for '+lower(pain).replace(/\.$/,'')+'.':'';
 const metaDescription=fit(metaBase+metaTail,155);
 const questions=rows.filter(r=>r.intent==='question').sort((a,b)=>(b.volume??-1)-(a.volume??-1)).slice(0,4);
 const faq=[...questions.map(r=>({q:capFirst(r.keyword).replace(/\?*$/,'?'),a:FILL+'câu trả lời đã kiểm bằng mẫu thật]',keyword:r.keyword})),
  ...[{q:'How do I use the '+product+'?',a:FILL+'các bước dùng đúng như video demo]'},
   {q:'How long does shipping to the US take?',a:FILL+'thời gian giao theo báo giá đã xác nhận]'},
   {q:'What is your return policy?',a:FILL+'chính sách đổi trả đang áp dụng]'}]].slice(0,Math.max(3,questions.length+1));
 const altTexts=[input.product+' for '+input.primaryKeyword,input.product+' before and after',
  input.product+' in use'+(problemRow?' – '+problemRow.keyword:'')].map(s=>fit(capFirst(s),125));
 const sections=[
  {h2:'The problem',body:pain||FILL+'nỗi đau thật từ diễn đàn / bình luận]'},
  {h2:'How it works',body:demo||FILL+'cơ chế giải quyết, quay được trong 5 giây]'},
  {h2:'What you get',body:FILL+'kích thước, chất liệu, số món trong gói]'},
  {h2:'Why not '+(oldWay||'the usual fix')+'?',body:oldWay?FILL+'khác biệt đã kiểm so với '+oldWay+']':FILL+'cách cũ khách đang dùng và vì sao chưa ổn]'}
 ];
 const bodyHtml=sections.map(s=>'<h2>'+htmlEscape(s.h2)+'</h2><p>'+htmlEscape(s.body)+'</p>').join('')+
  '<h2>FAQ</h2>'+faq.map(f=>'<h3>'+htmlEscape(f.q)+'</h3><p>'+htmlEscape(f.a)+'</p>').join('');
 const productIntent=rows.filter(r=>r!==primaryRow&&['product','commercial'].includes(r.intent)).slice(0,6).map(r=>r.keyword);
 const shopify={handle,h1:product,seoTitle,seoTitleLength:seoTitle.length,metaDescription,metaLength:metaDescription.length,
  url:input.storeUrl?input.storeUrl+'/products/'+handle:null,sections,faq,altTexts,bodyHtml,
  supportingKeywords:productIntent,tags:[...new Set([input.primaryKeyword,...productIntent.slice(0,4)])]};

 // --- Blog post ---
 const blogRow=pickTop(rows,['howto'])||pickTop(rows,['problem'])||pickTop(rows,['comparison']);
 const blogKeyword=blogRow?blogRow.keyword:'how to choose a '+input.primaryKeyword;
 const blogIntent=blogRow?blogRow.intent:'howto';
 const blogTitle=fit(titleCase(blogKeyword)+(blogIntent==='howto'?' (Step-by-Step)':blogIntent==='comparison'?': What Actually Works':': Causes and Fixes That Work'),65);
 const topic=blogKeyword.replace(/^(?:how to|how do i|best way to|easiest way to|ways to)\s+/,'');
 const blog={keyword:blogKeyword,intent:blogIntent,title:blogTitle,slug:slug(blogKeyword,70),
  url:input.storeUrl?input.storeUrl+'/blogs/news/'+slug(blogKeyword,70):null,
  metaDescription:fit(capFirst(topic)+': '+(pain?lower(pain).replace(/\.$/,'')+'. ':'')+'What works, what fails, and a quick fix you can test today.',155),
  words:blogIntent==='comparison'?'1.500–2.200':blogIntent==='howto'?'1.200–1.600':'1.000–1.400',
  outline:[
   'Why '+topic+' is so frustrating'+(pain?' (dẫn chứng: '+fit(pain,90)+')':''),
   'What most people try first'+(oldWay?' – '+oldWay:'')+' and why it falls short',
   'Step-by-step: '+topic,
   product+' vs '+(oldWay||FILL+'cách cũ]')+' – side-by-side test',
   'FAQ',
   'Conclusion + internal link: “'+input.primaryKeyword+'” → /products/'+handle
  ],
  secondary:rows.filter(r=>r.keyword!==blogKeyword&&r!==primaryRow&&['howto','problem','question','comparison'].includes(r.intent)).slice(0,8).map(r=>r.keyword),
  internalLink:{anchor:input.primaryKeyword,href:'/products/'+handle}};

 // --- Video briefs (one shot, reposted on three channels; each channel gets its own UTM) ---
 const hookKeyword=(problemRow||primaryRow).keyword;
 const risingHook=input.rising[0]?.query;
 const angles=[
  {angle:'a1',name:'Tái hiện vấn đề',hooks:[hookFor(hookKeyword,1),risingHook?hookFor(risingHook,2):hookFor(hookKeyword,2)]},
  {angle:'a2',name:'Cách cũ vs mẫu thật',hooks:[product+' vs '+(oldWay||'the usual fix')+' – 10-second test.',
   'I tried '+(oldWay||'everything')+' for '+topic+'. This worked.']}
 ];
 const channels={
  facebook:{label:'Facebook Reels',source:'facebook',cta:'Bình luận “LINK” hoặc bấm nút trên trang để nhận link',placement:'Bình luận ghim hoặc nút hành động của Trang'},
  tiktok:{label:'TikTok (traffic free)',source:'tiktok',cta:'Link in bio',placement:'Link trong bio (đặt từ khóa chính trong lời nói 3 giây đầu và chữ trên màn hình để TikTok Search hiểu nội dung)'},
  youtube:{label:'YouTube Shorts',source:'youtube',cta:'Full guide on our channel',placement:'Mô tả kênh / video dài liên quan / bình luận ghim'}
 };
 const hashtags=[...new Set([tag(input.primaryKeyword),tag(input.product),problemRow?tag(problemRow.keyword):null].filter(t=>t&&t.length>2&&t.length<=30))];
 const clips=[];
 for(const a of angles){
  a.hooks.forEach((hook,i)=>{
   const code=a.angle+'h'+(i+1)+'v1';
   const beats=[
    {at:'0–3s',shot:'Hook: '+hook,onScreen:capFirst(hookKeyword)},
    {at:'3–8s',shot:'Cho thấy vấn đề: '+(pain||FILL+'cảnh vấn đề thật]'),onScreen:a.angle==='a2'?(oldWay||'The usual fix')+' ❌':'This again? 😩'},
    {at:'8–20s',shot:'Demo bằng mẫu thật: '+(demo||FILL+'thao tác demo]'),onScreen:product},
    {at:'20–27s',shot:'Kết quả cận cảnh trước / sau','onScreen':'Before → After'},
    {at:'27–30s',shot:'Kêu gọi hành động theo kênh',onScreen:capFirst(input.primaryKeyword)}
   ];
   const perChannel=Object.entries(channels).map(([key,c])=>{
    const link=input.storeUrl?input.storeUrl+'/products/'+handle+'?utm_source='+c.source+'&utm_medium=organic_social&utm_campaign='+encodeURIComponent(handle)+'&utm_content='+code:null;
    const caption=key==='youtube'?fit(capFirst(input.primaryKeyword)+' – '+hook.replace(/\.$/,''),90)+' #shorts':
     fit(capFirst(hookKeyword)+' 👀 '+(demo?fit(demo,80):''),150)+' '+hashtags.slice(0,4).join(' ');
    return {channel:key,label:c.label,utmSource:c.source,link,caption:clean(caption),cta:c.cta,placement:c.placement};
   });
   clips.push({code,angle:a.angle,angleName:a.name,hook,beats,channels:perChannel});
  });
 }
 const youtubeLong={title:blogTitle,chapters:['0:00 '+capFirst(topic),...blog.outline.slice(0,4).map((h,i)=>(i+1)+':00 '+h.split(' (')[0])],
  description:capFirst(blogKeyword)+'. Guide: '+(blog.url||FILL+'link bài blog]')};

 // --- Gates ---
 const warnings=[];
 const add=(code,level,message)=>warnings.push({code,level,message});
 if(!input.pains.length)add('no_pain','block','Chưa có nỗi đau thật (diễn đàn, bình luận). Hook và đoạn vấn đề đang để trống.');
 if(!demo)add('no_demo','block','Chưa có cảnh demo quay được trong 5 giây bằng mẫu thật.');
 if(rows.every(r=>r.volume===null))add('no_volume','warn','Chưa có volume Keyword Planner US cho cụm nào.');
 else if(primaryRow&&primaryRow.volume!==null){
  if(primaryRow.volume>5000)add('broad_competition','warn','Từ khóa chính trên 5.000 lượt/tháng: SEO cạnh tranh cao, ưu tiên cụm ngách 50–1.500 cho blog/trang.');
  if(primaryRow.volume<50)add('thin_demand','warn','Từ khóa chính dưới 50 lượt/tháng: nhu cầu tìm kiếm mỏng, cần thêm cụm liên quan.');
 }
 if(!input.trends)add('trends_missing','info','Chưa có đà Google Trends US 4 tuần. Thả CSV 12 tháng để kiểm tra trước khi đặt mẫu.');
 else{
  if(input.trends.verdict==='cooling')add('trends_cooling','warn','Google Trends US: '+(input.trends.pastPeak?'đã qua đỉnh mùa, ':'')+'đang nguội trong 4 tuần gần nhất.');
  if(input.trends.verdict==='spike')add('trends_spike','warn','Google Trends US: tập trung vào một tuần, dễ là cú nổ nhất thời.');
  if(input.trends.verdict==='low_baseline')add('trends_thin','info','Google Trends US: nền quá thấp để kết luận đà.');
  if(input.trends.verdict==='stale')add('trends_stale','warn','CSV Google Trends đã cũ, cần xuất lại.');
  if(!input.trends.us)add('trends_scope','warn','CSV Trends chưa ghi United States.');
 }
 if(input.price===null)add('price_missing','info','Chưa nhập giá bán dự kiến.');
 else if(input.price<25)add('low_price','warn','Giá dưới $25 thường khó đủ biên cho Shopify organic sau phí ship và hoàn hàng.');
 if(!input.storeUrl)add('no_store_url','info','Chưa nhập domain cửa hàng (https://…), link UTM chưa tạo được.');
 const readiness=warnings.some(w=>w.level==='block')?'needs_work':warnings.some(w=>w.level==='warn')?'review':'ready';

 return {schema:SCHEMA,generatedAt:now.toISOString(),input,readiness,warnings,keywordMap,shopify,blog,clips,youtubeLong,hashtags};
}

const READINESS={ready:'Sẵn sàng quay & dựng trang',review:'Dùng được, cần xem lại cảnh báo',needs_work:'Thiếu dữ kiện bắt buộc'};
function toMarkdown(b){
 const L=[];
 L.push('# Organic Brief · '+b.shopify.h1,'',
  '- Từ khóa chính: **'+b.input.primaryKeyword+'**'+(b.keywordMap[0]?.volume!=null?' ('+b.keywordMap[0].volume+'/tháng, Keyword Planner US)':''),
  '- Trạng thái: '+READINESS[b.readiness],
  '- Lập lúc: '+b.generatedAt+(b.input.plannerPeriod?' · Kỳ Planner '+b.input.plannerPeriod.join(' → '):''),
  b.input.trends?'- Google Trends US ('+b.input.trends.property+'): **'+b.input.trends.label+'**'+(b.input.trends.vsPrior!==null?' · 4 tuần vs 4 tuần trước '+b.input.trends.vsPrior+'%':'')+(b.input.trends.vsYear!==null?' · vs trung bình 12 tháng '+b.input.trends.vsYear+'%':''):'- Google Trends US: chưa có',
  '');
 if(b.warnings.length){L.push('## Cảnh báo','');b.warnings.forEach(w=>L.push('- ['+w.level+'] '+w.message));L.push('');}
 L.push('## Bản đồ từ khóa','','| Cụm | Volume/tháng | Mức | Ý định | Dùng cho |','|---|---:|---|---|---|');
 b.keywordMap.forEach(r=>L.push('| '+r.keyword+' | '+(r.volume??'—')+' | '+r.tierLabel+' | '+r.intentLabel+' | '+r.use+' |'));
 if(b.input.rising.length){L.push('','**Google Trends Rising:** '+b.input.rising.map(r=>r.query+' ('+(r.breakout?'Breakout':'+'+r.pct+'%')+')').join(', '));}
 L.push('','## Trang sản phẩm Shopify','','- Handle: `'+b.shopify.handle+'`','- SEO title ('+b.shopify.seoTitleLength+'/60): '+b.shopify.seoTitle,
  '- Meta description ('+b.shopify.metaLength+'/155): '+b.shopify.metaDescription,'- H1: '+b.shopify.h1,
  '- Alt ảnh: '+b.shopify.altTexts.join(' · '),'');
 b.shopify.sections.forEach(s=>L.push('### '+s.h2,s.body,''));
 L.push('### FAQ');b.shopify.faq.forEach(f=>L.push('- **'+f.q+'** '+f.a));
 L.push('','## Bài blog SEO','','- Từ khóa: **'+b.blog.keyword+'** · Độ dài: '+b.blog.words+' từ','- Tiêu đề: '+b.blog.title,'- Slug: `'+b.blog.slug+'`',
  '- Meta: '+b.blog.metaDescription,'- Liên kết nội bộ: “'+b.blog.internalLink.anchor+'” → '+b.blog.internalLink.href,'');
 b.blog.outline.forEach((h,i)=>L.push((i+1)+'. '+h));
 if(b.blog.secondary.length)L.push('','Từ khóa phụ: '+b.blog.secondary.join(', '));
 L.push('','## Video ngắn (quay 1 lần, đăng 3 kênh, mỗi kênh 1 UTM)','');
 b.clips.forEach(c=>{
  L.push('### '+c.code+' · '+c.angleName,'Hook: “'+c.hook+'”','');
  c.beats.forEach(x=>L.push('- '+x.at+': '+x.shot+' · chữ: '+x.onScreen));
  c.channels.forEach(ch=>L.push('- **'+ch.label+'** · caption: '+ch.caption+' · CTA: '+ch.cta+' · link: '+(ch.link||'(chưa có domain)')));
  L.push('');
 });
 L.push('## Video dài YouTube (tùy chọn)','','- Tiêu đề: '+b.youtubeLong.title,...b.youtubeLong.chapters.map(c=>'- '+c),'',
  '_Ô dạng [Điền: …] cần dữ kiện thật trước khi đăng. Brief không chứa đánh giá, số liệu hay cam kết công dụng do OneLab tự tạo._');
 return L.join('\n');
}
const csvCell=v=>{
 let s=v===null||v===undefined?'':String(v);
 if(/^[=+\-@\t\r]/.test(s))s="'"+s;
 return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
};
const csv=rows=>rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
function shopifyCsv(b){
 return csv([
  ['Handle','Title','Body (HTML)','Vendor','Type','Tags','Published','Option1 Name','Option1 Value','Variant Price','Variant Compare At Price','Image Alt Text','SEO Title','SEO Description','Status'],
  [b.shopify.handle,b.shopify.h1,b.shopify.bodyHtml,'','',b.shopify.tags.join(', '),'FALSE','Title','Default Title',
   b.input.price??'',b.input.compareAt??'',b.shopify.altTexts[0],b.shopify.seoTitle,b.shopify.metaDescription,'draft']
 ]);
}
function utmCsv(b){
 const rows=[['clip_code','angle','channel','utm_source','utm_medium','utm_campaign','utm_content','url','hook','caption']];
 b.clips.forEach(c=>c.channels.forEach(ch=>rows.push([c.code,c.angleName,ch.label,ch.utmSource,'organic_social',b.shopify.handle,c.code,ch.link??'',c.hook,ch.caption])));
 return csv(rows);
}
function exportJson(b){return JSON.stringify({schema:SCHEMA,generatedAt:b.generatedAt,input:b.input},null,2);}
function importJson(text){
 const data=JSON.parse(text);
 if(data?.schema!==SCHEMA||!data.input)throw Error('Tệp không phải brief OneLab.');
 return build(data.input);
}
function parseKeywordLines(text){
 return String(text||'').split(/\r?\n/).map(line=>{
  const m=/^(.*?)(?:\s*[,;\t|]\s*|\s{2,})([\d.,\s]+)\s*$/.exec(line.trim());
  return m?{keyword:lower(m[1]),volume:toVolume(m[2])}:{keyword:lower(line),volume:null};
 }).filter(r=>keywordOk(r.keyword)).slice(0,60);
}

const api={SCHEMA,build,toMarkdown,shopifyCsv,utmCsv,exportJson,importJson,parseKeywordLines,intentOf,tierOf,slug,fit,READINESS,INTENTS,TIERS};
if(typeof module!=='undefined')module.exports=api;
else root.OneLabOrganicBrief=Object.freeze(api);
})(globalThis);

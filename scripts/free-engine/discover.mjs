// Discovery happens before any supplier or retail query. No SKU or product seeds.
import {proposal} from './products.mjs';
import {forums, shift} from './sources.mjs';

export const channels = {diy:'Nhà cửa',pets:'Thú cưng',parenting:'Chăm con',bicycles:'Xe đạp',
  cooking:'Nấu ăn',gardening:'Làm vườn',outdoors:'Dã ngoại',travel:'Du lịch',crafts:'Thủ công',lifehacks:'Sinh hoạt',
  woodworking:'Làm mộc',photo:'Nhiếp ảnh',coffee:'Pha cà phê'};
export const themes = {
  air:['Mất áp suất',/\b(tubeless|tire|tyre|inflate|inflation|psi|valve)\b.*\b(leak\w*|flat|deflat\w*|pressure|sealant)\b|\b(leak\w*|flat|pressure|sealant)\b.*\b(tubeless|tires?|tyres?|valves?)\b/,
    'Xác minh điểm mất áp và cách người đi xe phát hiện sự cố. Chưa đánh giá được độ an toàn.','pressure check','气压检测'],
  clean:['Khó vệ sinh',/\b(clean(?:ing)?|stain\w*|mou?ld\w*|smell\w*|odor\w*|dirt\w*|dust\w*|greas\w*|wash\w*|residue|sticky|grime|debris)\b/,
    'Thử bề mặt dễ tháo rửa và đo thời gian vệ sinh so với cách hiện tại.','easy clean','易清洗'],
  preserve:['Bảo quản sau khi mở',/\b(stor(?:age|e|ing)|packaging|preserv\w*|stale|fresh|airtight|container\w*)\b/,
    'Đo số lần mở, đóng và lấy nguyên liệu. Kiểm tra khó khăn do bao bì hay do cách sử dụng.','resealable container','密封收纳'],
  space:['Cất giữ và sắp xếp',/\b(stor(?:e|ing|age)|organiz\w*|organis\w*|closet|clutter|space|narrow|compact|fold\w*|packing|shelves|shelf)\b/,
    'Thử cấu trúc gập hoặc xếp chồng, đo diện tích chiếm chỗ và thời gian lấy ra.','compact storage','折叠收纳'],
  water:['Rò nước hoặc ẩm',/\b(leak\w*|drip\w*|moi?sture|waterproof\w*|wet|condensation|damp\w*|drying|drainage|spill\w*|splash\w*)\b/,
    'Tách rò rỉ cần sửa chữa khỏi nhu cầu giữ khô. Kiểm tra cách thoát nước và hứng giọt hiện tại.','moisture protection','防水防潮'],
  move:['Vận chuyển và mang theo',/\b(portable|carry\w*|luggage|baggage|transport\w*|haul\w*|backpack\w*|moving)\b/,
    'So sánh hai cách cố định đồ khi di chuyển và đếm số lần người dùng phải chỉnh lại.','carry organizer','便携收纳'],
  fit:['Khó lắp hoặc giữ cố định',/\b(mount\w*|attach\w*|slip\w*|slid\w*|secure\w*|anchor\w*|loose\w*|fit(?:s|ting)?|wobbl\w*|hang(?:ing)?|grip\w*|align\w*)\b/,
    'Kiểm tra sai khác kích thước. Thử cách giữ tạm có thể điều chỉnh cho vật nhẹ, không chịu tải.','adjustable holder','可调节固定'],
  noise:['Tiếng ồn hoặc rung',/\b(nois\w*|loud\w*|vibrat\w*|rattl\w*|squeak\w*|soundproof\w*|quiet\w*)\b/,
    'Xác định nguồn ồn và tách lỗi thiết bị khỏi nhu cầu giảm rung khi dùng bình thường.','vibration reduction','减震降噪'],
  wear:['Mòn hoặc hư hỏng',/\b(rust\w*|damag\w*|scratch\w*|worn|wear|break\w*|broke\w*|tear\w*|torn|fray\w*|crack\w*|peel\w*)\b/,
    'Xác định điểm tiếp xúc bị mòn. Hỏi chi phí thay thế và thử lớp bảo vệ có thể thay riêng.','wear protection','防磨保护'],
  handling:['Khó thao tác',/\b(stuck|jammed|jam\w*|pinch\w*|difficult|trouble|struggl\w*|awkward|one hand|without tools|hard to|cannot|can t|won t|doesn t)\b/,
    'Quan sát công đoạn gây kẹt hoặc tốn sức và so sánh với một dụng cụ hỗ trợ thao tác.','easy handling','省力工具']
};
const concern = /\b(avoid|prevent|problem|keep\w*|stop\w*|fail\w*|struggl\w*|trouble|difficult\w*|stuck|won t|doesn t|can t|instead|without|remove|wrong|too|better way|hate|unable|mess|leak\w*|noise|broken|slip\w*|stain\w*)\b/;
const exclude = /\b(visa|passport|immigration|border control|legal|medical|dose|medicine|sick|cancer|pain|bleeding|surgery|disease|poison\w*|firearm\w*|gun\w*|electric\w*|wiring|voltage|load bearing|gas|asbestos|structural|injury|safe to|unsafe|fire hazard|giveaway|promotion|sponsored|discount|coupons?|best price)\b/;
const generic = new Set('diy tools equipment technique food home maintenance repair installation identification safety travel advice usa international-travel flights equipment-recommendation product-recommendation recommendations plumbing electrical replacement troubleshooting materials general'.split(' '));
const normalize = s => s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export const link = r => 'https://' + r.site + '.stackexchange.com/questions/' + r.id;
export function signals(rows) {
  const seen = new Set(), out = [];
  for (const r of rows.filter(x=>forums.includes(x.site)).sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id)) {
    const s = normalize(r.title);
    if (seen.has(s) || exclude.test(s) || /@|https?:|\d{7}/i.test(r.title)) continue;
    seen.add(s);
    const tags = [...new Set(r.tags.filter(t=>t.length>2 && !generic.has(t) && !exclude.test(normalize(t))))];
    if (!tags.length) continue;
    const needs = Object.keys(themes).filter(k=>themes[k][1].test(s) &&
      (k!=='preserve' || ['cooking','coffee'].includes(r.site)) &&
      (k!=='air' || r.site==='bicycles')).slice(0,2);
    if (needs.includes('air') && needs.includes('water')) needs.splice(needs.indexOf('water'),1);
    if (needs.includes('preserve') && needs.includes('space')) needs.splice(needs.indexOf('space'),1);
    if (!needs.length) continue;
    out.push({site:r.site, id:r.id, date:r.date, tags, needs, friction:concern.test(s)});
  }
  return out;
}

export function extend(previous, scan) {
  if (previous && (previous.version!==1 || previous.day>scan.day || !previous.days)) throw Error('invalid_history');
  const {day,sources,rows,resume}=scan;
  const first = shift(day,-180);
  const days = {};
  for (const site of forums) {
    const since = sources[site]?.since;
    const bucket = days[site] = {};
    for (let d=first;d<day;d=shift(d,1)) {
      if (since && d>=since) bucket[d]=[];
      else if (previous?.days?.[site]?.[d]) bucket[d]=previous.days[site][d];
    }
  }
  for (const {site,date,...r} of signals(rows)) days[site][date]?.push(r);
  const stats = (previous?.stats || []).filter(s=>s.day>=first && s.day<day);
  stats.push({day,requests:scan.requests,counts:Object.fromEntries(Object.entries(sources).map(([k,v])=>[k,v.count])),
    issues:Object.keys(sources).filter(k=>!['ok','empty'].includes(sources[k].status))});
  return {version:1,day,resume,days,stats};
}

export function measure(day, coverage, dates, n) {
  const priorStart=shift(day,-2*n), start=shift(day,-n);
  const count = (a,b,items) => items.filter(d=>a<=d && d<b).length;
  const covered = [count(priorStart,start,coverage),count(start,day,coverage)];
  const prior=count(priorStart,start,dates), current=count(start,day,dates);
  const pct = covered.every(v=>v===n) && prior>=3 ? Math.round((current-prior)*1000/prior)/10 : null;
  return {prior,current,covered,pct};
}
const matches = (r,tag) => (' '+normalize(r.title)+' ').includes(' '+normalize(tag)+' ');
function context(rows,tag) {
  const match = source => rows.filter(r=>r.site===source && matches(r,tag));
  const offers=match('offers');
  const projects=[...match('campaigns'),...match('products')].filter(r=>r.project).map(r=>r.project);
  return {trends:match('trends').length,recalls:match('recalls').length, projects:[...new Set(projects)].slice(0,3),
    offers:offers.length, prices:offers.filter(r=>r.cents && r.merchant).map(r=>({site:r.merchant,cents:r.cents})).slice(0,6)};
}

// Group by the user's activity, an observed community tag and the obstacle.
// Never score a recall, a promoted listing or a trending headline as demand.
export function discover(history,scan) {
  const {day,days} = history;
  const groups = new Map(), cutoff = shift(day,-90);
  let recent=0;
  for (const site of forums) {
    for (const [date,items] of Object.entries(days[site])) {
      for (const item of items) {
        if (date>=cutoff) recent++;
        for (const tag of item.tags) for (const need of item.needs) {
          if (!/^[a-z][a-z-]{1,34}$/.test(tag) || !Object.hasOwn(themes,need) || !Number.isSafeInteger(item.id)) throw Error('invalid_history');
          const key = [site,tag,need].join('/');
          if (!groups.has(key)) groups.set(key,{site,tag,need,items:[]});
          groups.get(key).items.push({site,date,id:item.id,friction:item.friction,tags:item.tags});
        }
      }
    }
  }
  const ranked=[];
  for (const {site,tag,need,items} of groups.values()) {
    const current = items.filter(r=>r.date>=cutoff).sort((a,b)=>b.date.localeCompare(a.date) || b.id-a.id);
    if (current.length<2) continue;
    const friction = current.filter(r=>r.friction).length;
    const windows = Object.fromEntries([7,30,90].map(n=>[n,measure(day,Object.keys(days[site]),items.map(i=>i.date),n)]));
    const general = ['leak','leaks','smell','noise','water','cleaning','installation','storage','damage','moisture','repair','waterproofing'].includes(tag);
    const priority = (general ? 0.25 : 1) * (3*windows[7].current + 2*windows[30].current + current.length + 2*friction);
    const [label,,test,phrase,zh] = themes[need];
    const related = [...new Set(current.flatMap(r=>r.tags))].filter(t=>t!==tag).slice(0,6);
    ranked.push({site,tag,need,label,test,friction,windows,priority,related,general,
      query:normalize(tag)+' '+phrase,chinaQuery:normalize(tag)+' '+zh,
      context:context(scan.rows,tag), evidence:current.slice(0,5).map(r=>({date:r.date,url:link(r)}))});
  }
  ranked.sort((a,b)=>b.priority-a.priority || b.friction-a.friction || a.tag.localeCompare(b.tag));
  const leads=[], used=new Set();
  for (const group of ranked) {
    if (group.evidence.filter(r=>!used.has(r.url)).length<2 || leads.filter(x=>x.site===group.site).length>=2) continue;
    group.product=proposal(group);
    leads.push(group);
    group.evidence.forEach(r=>used.add(r.url));
    if (leads.length===5) break;
  }
  const campaigns=[...new Set(scan.rows.map(r=>r.project).filter(Boolean))];
  const offers = scan.rows.filter(r=>r.site==='offers');
  const markets = Object.fromEntries(['amazon','walmart','temu','tiktok shop'].map(name=>{
    const rows=offers.filter(r=>r.merchant===name);
    return [name,{mentions:rows.length,priced:rows.filter(r=>r.cents).length}];
  }));
  return {version:1,day,through:shift(day,-1),requests:scan.requests,
    questions:forums.reduce((n,s)=>n+(scan.sources[s]?.count||0),0),
    recent, sources:scan.sources, campaigns:campaigns.slice(0,12), markets, leads, eligible:0,
    activeDays:history.stats.filter(s=>s.day>shift(day,-30)).length};
}

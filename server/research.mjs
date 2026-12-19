import { createPlannerWeb } from './planner-web.mjs';

// Owner-only, one search per POST; eBay may also mint an app token. Runtime secrets never
// enter the asset map, workspace records, audit trail or provider diagnostics.
export function createResearch({ json, error, unsupported, readJson, token, email, phone, tiktokShopProductLink }) {
  const providers = {
    dataforseo:       { bucket: 'dataforseo', paid: true, daily: 10, interval: 6000 },
    dataforseo_ideas: { bucket: 'dataforseo', paid: true, daily: 10, interval: 6000 },
    keywordtool:      { bucket: 'keywordtool', paid: true, daily: 10, interval: 6000 },
    youtube:          { bucket: 'youtube', paid: false, daily: 20, interval: 3000 },
    ebay_browse:      { bucket: 'ebay_browse', paid: false, daily: 20, interval: 3000 },
    gsc:              { bucket: 'gsc', paid: false, daily: 30, interval: 3000 },
    google_planner:   { bucket: 'google_planner', paid: false, daily: 20, interval: 10000 },
    google_planner_web: { bucket: 'google_planner_web', paid: false, daily: 20, interval: 10000 },
    google_trending:  { bucket: 'google_trending', paid: false, daily: 20, interval: 10000 }
  };
  const radarPolicy={bucket:'fastmoss_radar',paid:true,daily:10,interval:6000};
  const radarQuotaPolicy={bucket:'fastmoss_quota',paid:false,daily:10,interval:6000};
  const radarPaths={videos:'/video/v1/search',products:'/product/v1/search',
    product_videos:'/product/v1/videoList',creators:'/product/v1/creatorList'};
  const socialPolicy={bucket:'lifehacks_community',paid:false,daily:10,interval:60000};
  const socialSources=[
    {site:'lifehacks',name:'Lifehacks',path:'https://lifehacks.stackexchange.com/'},
    {site:'diy',name:'Home Improvement',path:'https://diy.stackexchange.com/'}
  ];
  const petHairSources=[
    {site:'pets',name:'Pets Stack Exchange',searchTitle:'fur'},
    {...socialSources[0],searchTitle:'hair'}
  ];
  const petFur=/\b(?:(?:pet|cat|dog|animal) (?:hair|fur)|fur)\b/;
  const petHairThemes=[
    {id:'fur-upholstery',name:'Lông thú bám ghế, thảm hoặc đệm',seed:'pet hair remover for upholstery',
      idea:'Tách lông nằm trên mặt vải khỏi lông cắm vào sợi. Thử trên cùng một bề mặt.',
      fits:t=>petFur.test(t)&&/\b(?:couch(?:es)?|sofas?|upholster\w*|furniture|cushions?|carpets?|rugs?)\b/.test(t)},
    {id:'fur-clothes',name:'Lông thú bám quần áo khi mặc hoặc giặt',seed:'pet hair remover for clothes',
      idea:'Phân biệt làm sạch lúc đang mặc với xử lý trong máy giặt.',
      fits:t=>petFur.test(t)&&/\b(?:clothes|clothing|laundry|washing machine|fleece|jackets?|socks?)\b/.test(t)}
  ];
  const petHairProducts=[
    ['fabric-fur-roller',['fur-upholstery'],'Con lăn lấy lông trên ghế vải','reusable pet hair roller',
      /\b(?:couch(?:es)?|sofas?|upholster\w*|cushions?)\b/,'So trên ghế vải với cách dọn đang dùng, rồi mở khoang để kiểm lượng lông thu được.'],
    ['clothes-lint-brush',['fur-clothes'],'Bàn chải lấy lông trên quần áo','reusable lint brush for clothes',
      /\b(?:clothes|clothing|fleece|jackets?|socks?)\b/,'Thử trên vải thông thường và vải mỏng để xem sợi có bị kéo xù.']
  ];
  const themes=[
    {id:'food-boxes',name:'Hộp và nắp đựng đồ ăn khó sắp xếp',seed:'food container lid organizer',
      idea:'So sánh cách cất cả bộ với khay chia nắp theo kích thước.',fits:t=>/\b(food containers?|tupperware|container lids?|food storage containers?)\b/.test(t)&&/\b(organiz\w*|stor\w*|stack\w*|lids?|space)\b/.test(t)},
    {id:'fridge',name:'Đồ trong hoặc trên tủ lạnh khó giữ gọn',seed:'refrigerator organizer',
      idea:'Tách nhu cầu chống đổ/rơi khỏi nhu cầu ngăn chia và làm sạch.',fits:t=>/\b(fridge|refrigerator)\b/.test(t)&&/\b(stor\w*|organiz\w*|spill\w*|fall\w*|space|shel\w*)\b/.test(t)},
    {id:'closet',name:'Tủ quần áo thiếu chỗ hoặc khó tìm đồ',seed:'small closet organizer',
      idea:'Xem khách cần treo thẳng đứng, phân khu hay cất đồ trái mùa.',fits:t=>(/\b(closet|wardrobe)\b/.test(t)||(/\bdrawers?\b/.test(t)&&/\b(clothes|clothing|socks?)\b/.test(t)))&&/\b(organiz\w*|stor\w*|clothes|clothing|space)\b/.test(t)},
    {id:'rental',name:'Cần chỗ để đồ mà không làm hỏng nhà thuê',seed:'freestanding storage for rental apartment',
      idea:'Kiểm tra nhu cầu kệ đặt sàn, không khoan. Tránh giả định dụng cụ chịu được tải trọng.',fits:t=>/\b(rental|renters?|no drill|without drilling)\b/.test(t)&&/\b(shel\w*|rack|stor\w*|organiz\w*|hang\w*)\b/.test(t)},
    {id:'shelf',name:'Kệ để đồ thiếu ổn định hoặc lắp không tiện',seed:'freestanding storage shelf',
      idea:'So phương án kệ đặt sàn và tủ thấp. Không suy sức chịu tải từ câu hỏi.',fits:t=>/\b(stor\w*|cabinet|kitchen|garage)\b/.test(t)&&/\b(shel\w*|rack)\b/.test(t)&&/\b(wobbl\w*|instal\w*|mount\w*|unstable)\b/.test(t)},
    {id:'bathroom',name:'Đồ phòng tắm thiếu chỗ treo hoặc bị ẩm',seed:'small bathroom towel organizer',
      idea:'Kiểm tra không gian, thoát ẩm và cách gắn không khoan trước khi chọn hàng.',fits:t=>/\b(bathroom|shower|towels?)\b/.test(t)&&/\b(stor\w*|organiz\w*|dry\w*|wet|hang\w*|holster|space|shel\w*|towel bars?|towel racks?)\b/.test(t)},
    {id:'cables',name:'Dây và phụ kiện điện tử khó tìm hoặc rối',seed:'cable storage organizer',
      idea:'Tách dây đang sử dụng khỏi dây dự phòng; ưu tiên so với cách buộc dây sẵn có.',fits:t=>/\b(cables?|cords?|wires?)\b/.test(t)&&/\b(stor\w*|organiz\w*|tangl\w*|drawer|shel\w*)\b/.test(t)},
    {id:'shoe',name:'Giày chiếm chỗ hoặc khó sắp theo đôi',seed:'compact shoe storage',
      idea:'Đo kích cỡ giày và lối lấy giày trước khi chọn dạng kệ, hộp hay túi.',fits:t=>/\b(shoes?|sneakers?|footwear)\b/.test(t)&&/\b(stor\w*|organiz\w*|space|shel\w*|rack|box)\b/.test(t)}
  ];
  // Product forms, not SKU recommendations. A literal anchor or a defined
  // problem signal must be present in an eligible (deduplicated) source title.
  const productForms=[
    ['lid-divider',['food-boxes'],'Khay chia nắp hộp','food container lid organizer',/\b(?:container lids?|food container lid|tupperware lids?)\b/,'Cất nắp riêng theo cỡ, không giả định khay vừa mọi loại.'],
    ['fridge-bin',['fridge'],'Khay chia đồ trong tủ lạnh','refrigerator clear organizer bin',/\b(?:fridge|refrigerator)\b/,'Cần loại trừ bài sửa máy, lắp kệ phía ngoài và kiểm tra kích thước ngăn.'],
    ['closet-shelf',['closet'],'Ngăn treo trong tủ quần áo','hanging closet shelf organizer',/\b(?:closet|wardrobe)\b.*\b(?:space|stor\w*|organiz\w*)\b|\b(?:space|stor\w*|organiz\w*)\b.*\b(?:closet|wardrobe)\b/,'So với kệ có sẵn; xác minh có thanh treo và chịu được tải.'],
    ['drawer-divider',['closet'],'Vách chia ngăn kéo','adjustable drawer dividers clothes',/\bdrawers?\b/,'Xem chiều cao thành ngăn và so với hộp chia ô.'],
    ['no-drill',['rental'],'Kệ để đồ không cần khoan','freestanding small space organizer',/\b(?:renters?|rental|no drill|without drilling)\b/,'Kiểm tra bài thật có yêu cầu không khoan; loại giải pháp không ổn định.'],
    ['utility-shelf',['shelf'],'Kệ để đồ đặt sàn','small freestanding utility shelving',/\b(?:shelves|shelving|shelf|racks?)\b/,'Bài lắp kệ là bối cảnh, không phải nhu cầu mua kệ mới. Kiểm tải và chi phí giao.'],
    ['towel-rack',['bathroom'],'Giá treo khăn cho phòng tắm nhỏ','small bathroom towel rack',/\b(?:towels?|towel bars?|towel racks?)\b/,'Đo chiều rộng khăn và khe cửa; đối chiếu giá treo/móc hiện có.'],
    ['bath-caddy',['bathroom'],'Khay hoặc giỏ đựng đồ phòng tắm','small bathroom storage caddy',/\b(?:bathroom|shower)\b.*\b(?:stor\w*|organiz\w*|shelves|shelving|shelf|holster)\b|\b(?:stor\w*|organiz\w*|shelves|shelving|shelf|holster)\b.*\b(?:bathroom|shower)\b/,'Kiểm kích thước, nước đọng và chỗ đặt; không gộp với giá treo khăn.'],
    ['cable-pouch',['cables'],'Túi chia dây và phụ kiện','cable storage pouch organizer',/\b(?:cables?|cords?)\b/,'Chỉ theo hướng dây dự phòng; dây đang cắm là nhu cầu khác.'],
    ['shoe-rack',['shoe'],'Kệ giày tiết kiệm chỗ','compact shoe rack organizer',/\b(?:shoes?|sneakers?|footwear)\b/,'So với hộp giày, đo lối lấy giày; không coi biến thể màu là sản phẩm mới.']
  ];
  // Keep topical matches for research, but reject solutions that do not
  // address the use case actually mentioned. These are not dropped from themes.
  const incompatibleForms={
    'fridge-bin':/\b(?:on (?:the |my |our )?(?:fridge|refrigerator)|above (?:the |my |our )?(?:fridge|refrigerator)|top of (?:the |my |our )?(?:fridge|refrigerator))\b/,
    'utility-shelf':/\b(?:fix|install\w*|mount\w*|wall|ceiling|joists?|overhead|next to existing cabinet)\b/,
    'no-drill':/\b(?:joists?|ceiling)\b|\bhang\w*\b.*\b(?:from|on)\b.*\bwall\b/,
    'bath-caddy':/\b(?:shavers?|trimmers?|holster|razors?)\b/,
    'clothes-lint-brush':/\b(?:laundry|washing machine|tumble dry\w*|dryer)\b/
  };
  const communityScopes={
    home_storage:{topic:'storage',sources:socialSources,themes,productForms},
    pet_hair_cleanup:{topic:'pet hair',sources:petHairSources,themes:petHairThemes,productForms:petHairProducts}
  };
  const taxonomyPolicy={bucket:'google_taxonomy',paid:false,daily:24,interval:3000};
  const taxonomyURL='https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt';
  const taxonomyScopes={
    home_storage:{root:'Home & Garden > Household Supplies > Storage & Organization > ',types:{
      '8058':['Household Drawer Organizer Inserts','Khay chia ngăn kéo','drawer organizer insert'],
      '3561':['Household Storage Bags','Túi đựng đồ','household storage bag'],
      '6986':['Household Storage Caddies','Giỏ xách đựng đồ','household storage caddy'],
      '5631':['Household Storage Containers','Hộp đựng đồ','household storage container'],
      '5559':['Clothing & Closet Storage > Shoe Racks & Organizers','Kệ và bộ xếp giày','shoe rack organizer'],
      '5707':['Storage Hooks & Racks > Utility Hooks','Móc treo đa dụng','utility storage hook']
    }},
    craft_kits:{root:'Arts & Entertainment > Hobbies & Creative Arts > Arts & Crafts > Art & Craft Kits > ',types:{
      '7096':['Needlecraft Kits','Bộ thêu và đan móc','needlecraft kit'],
      '6382':['Fabric Repair Kits','Bộ vá vải','fabric repair kit'],
      '502979':['Jewelry Making Kits','Bộ làm trang sức','jewelry making kit'],
      '503758':['Scrapbooking & Stamping Kits','Bộ làm album và đóng dấu','scrapbooking kit']
    }},
    pet_accessories:{root:'Animals & Pet Supplies > Pet Supplies > ',types:{
      '6385':['Pet Grooming Supplies > Pet Combs & Brushes','Lược và bàn chải chải lông','pet grooming brush'],
      '6251':['Pet Carriers & Crates','Túi và lồng vận chuyển','small pet carrier'],
      '6249':['Pet Leashes','Dây dắt thú cưng','pet leash'],
      '6252':['Pet Bowls, Feeders & Waterers','Bát ăn và dụng cụ cho ăn uống','pet feeding bowl']
    }}
  };
  const taxonomyIds=new Set(Object.values(taxonomyScopes).flatMap(group=>Object.keys(group.types)));
  // Keyword Tool v2 OpenAPI extensions: x-kt-search-types, x-kt-languages-by-provider.
  const platforms = {
    google:  ['en',    ['suggestions', 'related', 'questions', 'prepositions']],
    youtube: ['en',    ['suggestions', 'questions', 'prepositions']],
    amazon:  ['en_US', ['suggestions', 'prepositions']],
    ebay:    ['en-US', ['suggestions', 'prepositions']],
    tiktok:  ['en',    ['suggestions', 'shop']]
  };
  const text = x => typeof x === 'string';
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const printable = (x, min, max) => text(x) && x.length >= min && x.length <= max && /^[!-~]+$/.test(x);
  const sensitive = x => token.test(x) || email.test(x) || phone.test(x) || /(?:AIza|ya29[.])[A-Za-z0-9_-]{12,}/.test(x);

  function propertyValid(value) {
    if (!printable(value, 6, 1000)) return false;
    const domain = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
    if (value.startsWith('sc-domain:')) return domain.test(value.slice(10));
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && domain.test(url.hostname) && !url.username && !url.password &&
        !url.search && !url.hash && !url.port && url.href === value;
    } catch { return false; }
  }
  function plannerReady(env){
    return /^[0-9]{10}$/.test(env.GOOGLE_ADS_CUSTOMER_ID??'')&&
      (!env.GOOGLE_ADS_LOGIN_CUSTOMER_ID||/^[0-9]{10}$/.test(env.GOOGLE_ADS_LOGIN_CUSTOMER_ID))&&
      typeof env.GOOGLE_ADS_CLIENT_ID==='string'&&
      /^[a-zA-Z0-9_-]{12,180}\.apps\.googleusercontent\.com$/.test(env.GOOGLE_ADS_CLIENT_ID)&&
      printable(env.GOOGLE_ADS_CLIENT_SECRET,12,256)&&printable(env.GOOGLE_ADS_REFRESH_TOKEN,16,4096);
  }
  function capabilities(request, env) {
    // api() already checked that the gateway injected the authenticated user ID.
    // The private Site audience AND this second owner pin protect shared plan credits.
    const pin = env?.RESEARCH_OWNER_EMAIL;
    const allowed = !!env?.DB && printable(pin, 4, 254) && /^[^@,\s]+@[^@,\s]+$/.test(pin) &&
      request.headers.get('oai-authenticated-user-email')?.toLowerCase() === pin.toLowerCase();
    const dfs = allowed && printable(env.DATAFORSEO_LOGIN, 3, 254) && !env.DATAFORSEO_LOGIN.includes(':') &&
      printable(env.DATAFORSEO_PASSWORD, 8, 256);
    return {
      discussion_history: !!env?.DB, google_trending: !!env?.DB, google_planner: allowed && plannerReady(env),
      google_planner_web: allowed && plannerWeb.ready(env.GOOGLE_PLANNER_WEB_SESSION),
      dataforseo: dfs, dataforseo_ideas: dfs,
      fastmoss_radar: allowed && printable(env.FASTMOSS_API_KEY, 12, 512),
      ebay_browse: allowed && printable(env.EBAY_CLIENT_ID, 12, 256) && !/[:]|-SBX-/i.test(env.EBAY_CLIENT_ID) &&
        printable(env.EBAY_CLIENT_SECRET, 12, 512),
      keywordtool: allowed && printable(env.KEYWORDTOOL_API_KEY, 10, 256),
      youtube: allowed && printable(env.YOUTUBE_API_KEY, 20, 128) && /^[a-zA-Z0-9_-]+$/.test(env.YOUTUBE_API_KEY),
      gsc: allowed && propertyValid(env.GSC_SITE_URL) && printable(env.GSC_ACCESS_TOKEN, 20, 4096) &&
        /^[a-zA-Z0-9._~+/=-]+$/.test(env.GSC_ACCESS_TOKEN)
    };
  }
  function parseQuery(body) {
    if (!object(body) || !text(body.provider) || !Object.hasOwn(providers, body.provider) ||
        !text(body.keyword) || body.keyword.length > 100 ||
        ('acknowledgePaid' in body && typeof body.acknowledgePaid !== 'boolean')) return null;
    const keys = ['provider', 'keyword', 'acknowledgePaid'];
    const keyword = body.keyword.trim().replace(/ +/g, ' ');
    if (!/^[A-Za-z0-9][A-Za-z0-9 '-]{1,79}$/.test(keyword) || !/[a-z]/i.test(keyword) ||
        keyword.split(' ').length > 10 || sensitive(keyword)) return null;
    if (body.provider === 'keywordtool') {
      keys.push('platform', 'suggestionKind');
      if (!text(body.platform) || !Object.hasOwn(platforms, body.platform) ||
          !platforms[body.platform][1].includes(body.suggestionKind)) return null;
    }
    if (body.provider === 'youtube' && body.videoResearch === true) keys.push('videoResearch');
    if (body.provider === 'youtube' && body.videoResearch === true && body.discoverRecent === true)
      keys.push('discoverRecent');
    if (Object.keys(body).some(k => !keys.includes(k))) return null;
    return { ...body, keyword };
  }
  function lookupWait(row, policy, now) {
    if (!row || !Number.isSafeInteger(row.last_run_ms) || !Number.isSafeInteger(row.attempts)) return null;
    const day = new Date(now).toISOString().slice(0,10);
    const storedDay = Date.parse(row.utc_day+'T00:00:00.000Z');
    const daily = row.utc_day>=day && row.attempts>=policy.daily;
    const retry = Math.max(row.last_run_ms+policy.interval,storedDay+(daily?86400000:0),row.upstream_retry_ms??0);
    const seconds = Math.ceil((retry-now)/1000);
    if (!Number.isFinite(seconds) || seconds<1 || seconds>172800) return null;
    const limit=retry===row.upstream_retry_ms?'upstream':daily?'daily':'cooldown';
    return {limit,retryAt:new Date(now+seconds*1000).toISOString(),retryAfterSeconds:seconds};
  }
  function plannerWaitHeaders(row) {
    const wait = lookupWait(row, providers.google_planner_web, Date.now());
    return wait ? {'x-onelab-planner-retry-after':String(wait.retryAfterSeconds),
      'x-onelab-planner-retry-at':wait.retryAt,'x-onelab-planner-retry-limit':wait.limit} : {};
  }
  function fastMossWait(retryAt,now){
    const seconds=Math.ceil((retryAt-now)/1000);
    if(!Number.isSafeInteger(seconds)||seconds<1||seconds>172800)return null;
    return json({error:'rate_limited',provider:'fastmoss_radar',limit:'upstream',
      retryAt:new Date(retryAt).toISOString(),retryAfterSeconds:seconds},429,{'Retry-After':String(seconds)});
  }
  async function reserve(db, policy, now, radarFeed=null) {
    // One SQL statement serializes attempts across isolates and tabs. A timeout
    // may already have used a provider credit; deliberately do not issue a refund.
    // Table names come only from the policies declared in this module.
    const tables={ebay_browse:'ebay_research_limits',fastmoss_radar:'fastmoss_radar_limits',fastmoss_quota:'fastmoss_quota_limits',google_taxonomy:'taxonomy_scan_limits',
      lifehacks_community:'community_scan_limits',google_trending:'google_demand_limits',google_planner:'google_demand_limits',
      google_planner_web:'google_planner_web_limits'};
    const table=tables[policy.bucket]??'research_limits';
    const planner=policy.bucket==='google_planner_web';
    const columns='utc_day, attempts, last_run_ms'+(planner?', upstream_retry_ms':'');
    const day=new Date(now).toISOString().slice(0,10);
    const attempt=radarFeed?'SELECT ?, ?, 1, ? WHERE NOT EXISTS (SELECT 1 FROM fastmoss_retry_after WHERE feed=? AND retry_ms>?)':'VALUES (?, ?, 1, ?)';
    const reserved = await db.prepare(
      `INSERT INTO ${table} (bucket, utc_day, attempts, last_run_ms) ${attempt} `+
      'ON CONFLICT(bucket) DO UPDATE SET utc_day=excluded.utc_day, last_run_ms=excluded.last_run_ms, ' +
      'attempts=CASE WHEN utc_day=excluded.utc_day THEN attempts+1 ELSE 1 END ' +
      'WHERE excluded.last_run_ms-last_run_ms>=? AND ' +
      '(excluded.utc_day>utc_day OR (excluded.utc_day=utc_day AND attempts<?)) ' +
      (planner?'AND excluded.last_run_ms>=upstream_retry_ms ':'')+
      'RETURNING '+columns
    ).bind(policy.bucket,day,now,...(radarFeed?[radarFeed,now]:[]),policy.interval,policy.daily).first();
    if (reserved) return { reserved };
    // The write has already rejected this attempt. This read only estimates the
    // next eligible time and can never authorize an outbound lookup.
    let row;
    try{
      if(radarFeed){
        const backoff=await db.prepare('SELECT retry_ms FROM fastmoss_retry_after WHERE feed=?').bind(radarFeed).first();
        const wait=fastMossWait(backoff?.retry_ms,now);
        if(wait)return {limited:wait};
      }
      row=await db.prepare(`SELECT ${columns} FROM ${table} WHERE bucket=?`).bind(policy.bucket).first();
    }
    catch{return {limited:error(429,'rate_limited')};}
    const wait = lookupWait(row, policy, now);
    return {limited:wait?json({error:'rate_limited',...wait},429,{'Retry-After':String(wait.retryAfterSeconds)}):error(429,'rate_limited')};
  }

  class ProviderError extends Error {}
  const fail = (code = 'provider_invalid_response', retryAt) => { throw Object.assign(new ProviderError(code), {retryAt}); };
  const requireData = value => { if (!value) fail(); };
  function value(x, max = 1e12, integer = false) {
    if (x == null) return null;
    requireData(Number.isFinite(x) && x >= 0 && x <= max && (!integer || Number.isSafeInteger(x)));
    return x;
  }
  function label(input, max) {
    requireData(text(input) && !!input.trim() && input.length <= max && !/[\u0000-\u001f]/.test(input));
    return input.trim();
  }
  function monthSeries(series) {
    if (series == null) return [];
    requireData(Array.isArray(series) && series.length <= 48);
    const months = new Map();
    for (const m of series) {
      requireData(object(m) && Number.isInteger(m.year) && m.year >= 2000 && m.year <= 2100 &&
        Number.isInteger(m.month) && m.month >= 1 && m.month <= 12);
      const month = m.year + '-' + String(m.month).padStart(2, '0');
      requireData(!months.has(month));
      months.set(month, value(m.search_volume, 1e12, true));
    }
    return [...months].sort(([a], [b]) => a.localeCompare(b)).map(([month, volume]) => ({ month, volume }));
  }
  function dateWindow(now) {
    // Resolve today's civil date in Pacific Time before subtracting whole dates,
    // including across a DST change. Both Search Console dates are inclusive.
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles', year: 'numeric', month: 'numeric', day: 'numeric'
    }).formatToParts(new Date(now));
    const n = key => Number(parts.find(p => p.type === key).value);
    const day = Date.UTC(n('year'), n('month') - 1, n('day'));
    const ago = days => new Date(day - days * 86400000).toISOString().slice(0, 10);
    return { startDate: ago(30), endDate: ago(3) };
  }
  const post = (url, data, authorization) => ({
    url, method: 'POST', body: JSON.stringify(data),
    headers: { 'content-type': 'application/json', ...(authorization ? { authorization } : {}) }
  });
  function parseRadar(body) {
    if(object(body)&&body.feed==='quota'&&Object.keys(body).length===1)return {provider:'fastmoss_radar',feed:'quota'};
    if(object(body)&&Object.hasOwn(radarPaths,body.feed)){
      const search=['videos','products'].includes(body.feed),field=search?'keyword':'productId';
      if(Object.keys(body).some(k=>!['feed',field,'acknowledgePaid'].includes(k))||
         ('acknowledgePaid' in body&&typeof body.acknowledgePaid!=='boolean')||!text(body[field]))return null;
      const input=body[field].trim().replace(/ +/g,' ');
      if(search?!/^[A-Za-z0-9][A-Za-z0-9 '’-]{1,79}$/.test(input)||sensitive(input):!/^\d{5,32}$/.test(input))return null;
      return {provider:'fastmoss_radar',feed:body.feed,[field]:input,acknowledgePaid:body.acknowledgePaid};
    }
    if (!object(body) || !['new','top'].includes(body.feed) ||
      Object.keys(body).some(k=>!['feed','categoryId','acknowledgePaid'].includes(k)) ||
      ('acknowledgePaid' in body && typeof body.acknowledgePaid!=='boolean') ||
      ('categoryId' in body && (!Number.isSafeInteger(body.categoryId)||body.categoryId<1||body.categoryId>1e10))) return null;
    return {provider:'fastmoss_radar',feed:body.feed,categoryId:body.categoryId??null,acknowledgePaid:body.acknowledgePaid};
  }
  function outbound(env, q, now) {
    const { provider, keyword } = q;
    if (provider === 'fastmoss_radar') {
      if(q.feed==='quota')return post('https://openapi.fastmoss.com/account/quota',{},'Bearer '+env.FASTMOSS_API_KEY);
      if(q.feed==='products')return post('https://openapi.fastmoss.com'+radarPaths.products,{
        keywords:keyword,filter:{region:'US',off_shelves:0},page:1,pagesize:10
      },'Bearer '+env.FASTMOSS_API_KEY);
      if(Object.hasOwn(radarPaths,q.feed)){
        const search=q.feed==='videos',end=Math.floor(now/1000);
        const filter=search?{region:'US',create_time_range:{min:end-30*86400,max:end}}:
          {product_id:q.productId,...(q.feed==='product_videos'?{days:30}:{})};
        return post('https://openapi.fastmoss.com'+radarPaths[q.feed],{
          ...(search?{keywords:keyword,orderby:[{field:'create_time',order:'desc'}]}:{}),filter,page:1,pagesize:10
        },'Bearer '+env.FASTMOSS_API_KEY);
      }
      const fresh=q.feed==='new',endDate=dateWindow(now).endDate;
      return post('https://openapi.fastmoss.com/product/v1/rank/'+(fresh?'newListed':'topSelling'),{
        filter:{region:'US',date_info:{type:'day',value:endDate},...(q.categoryId?{category_id:q.categoryId}:{})},
        orderby:[{field:fresh?'day3_units_sold':'units_sold',order:'desc'}],page:1,pagesize:10
      },'Bearer '+env.FASTMOSS_API_KEY);
    }
    if (provider === 'dataforseo' || provider === 'dataforseo_ideas') {
      const ideas = provider === 'dataforseo_ideas';
      const endpoint = ideas ? 'keywords_for_keywords' : 'search_volume';
      const auth = 'Basic ' + btoa(env.DATAFORSEO_LOGIN + ':' + env.DATAFORSEO_PASSWORD);
      return post('https://api.dataforseo.com/v3/keywords_data/google_ads/' + endpoint + '/live', [{
        keywords: [keyword], location_code: 2840, language_code: 'en', search_partners: false,
        ...(ideas ? { include_adult_keywords: false, sort_by: 'relevance' } : {})
      }], auth);
    }
    if (provider === 'keywordtool') {
      const { platform, suggestionKind } = q;
      return post('https://api.keywordtool.io/v2/search/suggestions/' + platform, {
        apikey: env.KEYWORDTOOL_API_KEY, keyword, type: suggestionKind,
        country: 'US', language: platforms[platform][0], output: 'json', complete: false,
        metrics: true, metrics_currency: 'USD',
        ...(platform === 'google' ? { metrics_location: [2840], metrics_language: ['en'], metrics_network: 'googlesearch' } : {})
      });
    }
    if (provider === 'youtube') {
      const params = new URLSearchParams({
        part: 'snippet', type: 'video', q: keyword, maxResults: '8', order: 'relevance',
        regionCode: 'US', relevanceLanguage: 'en', safeSearch: 'strict'
      });
      if (q.videoResearch) {
        const days = q.discoverRecent ? 30 : 180;
        params.set('publishedAfter', new Date(now - days * 86400000).toISOString());
        if (q.discoverRecent) params.set('maxResults', '24');
        params.set('videoDuration', 'short');
      }
      return { url: 'https://youtube.googleapis.com/youtube/v3/search?' + params,
        method: 'GET', headers: { 'x-goog-api-key': env.YOUTUBE_API_KEY } };
    }
    if (provider === 'ebay_browse') {
      const params = new URLSearchParams({
        ...(q.scan ? { category_ids: '43502', sort: 'newlyListed' } : { q: keyword }), limit: '30', filter: 'conditionIds:{1000},deliveryCountry:US,itemLocationCountry:US'
      });
      return { url: 'https://api.ebay.com/buy/browse/v1/item_summary/search?' + params,
        method: 'GET', headers: { 'x-ebay-c-marketplace-id': 'EBAY_US', 'accept-language': 'en-US' } };
    }
    if (provider !== 'gsc') fail();
    return post('https://www.googleapis.com/webmasters/v3/sites/' +
      encodeURIComponent(env.GSC_SITE_URL) + '/searchAnalytics/query', {
      ...dateWindow(now), dimensions: ['query'], type: 'web', dataState: 'final',
      aggregationType: 'byProperty', rowLimit: 30, dimensionFilterGroups: [{ groupType: 'and', filters: [
        { dimension: 'country', operator: 'equals', expression: 'USA' },
        { dimension: 'query', operator: 'contains', expression: keyword }
      ] }]
    }, 'Bearer ' + env.GSC_ACCESS_TOKEN);
  }

  // The Google Ads ideas endpoint has no row-limit parameter and can send
  // 20,000 ideas. Retain the first 30 complete objects only if the provider
  // explicitly declared a larger result and sent the success envelope first.
  // JSON.parse still validates all returned data, including escaped strings.
  function ideasPrefix(buffer) {
    const mark = /"result"\s*:\s*\[/.exec(buffer);
    if (!mark) return null;
    let quoted = false, escaped = false, depth = 0, count = 0;
    for (let i = mark.index + mark[0].length; i < buffer.length; i++) {
      const c = buffer[i];
      if (quoted) {
        if (escaped) escaped = false;
        else if (c === '\\') escaped = true;
        else if (c === '"') quoted = false;
      } else if (c === '"') quoted = true;
      else if (c === '{' || c === '[') depth++;
      else if (c === '}' || c === ']') { if (--depth < 0) return null; }
      else if (c === ',' && depth === 0 && ++count === 30) {
        const prefix = JSON.parse(buffer.slice(0, i) + ']}]}');
        const task = prefix?.tasks?.[0];
        if (task?.result_count > 30 && task?.result?.length === 30) return prefix;
        return null;
      }
    }
    return null;
  }
  async function payload(response, provider) {
    const max = provider === 'keywordtool' ? 6 * 1024 * 1024 : 512 * 1024;
    if (!response.body) fail();
    const reader = response.body.getReader();
    let bytes = 0, buffer = '', next = 65536, done = false;
    const decoder = new TextDecoder('utf-8', { fatal: true });
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) { done = true; break; }
        const take = Math.min(max - bytes, part.value.byteLength);
        buffer += decoder.decode(part.value.subarray(0, take), { stream: true });
        bytes += take;
        if (provider === 'dataforseo_ideas' && bytes >= next) {
          const prefix = ideasPrefix(buffer);
          if (prefix) return { data: prefix, capped: true };
          next *= 2;
        }
        requireData(take === part.value.byteLength);
      }
      buffer += decoder.decode();
      if (provider === 'google_planner_web') {
        requireData(buffer.startsWith(")]}'\n") || buffer.startsWith(")]}'\r\n"));
        buffer = buffer.slice(4);
      }
      const preserveId=provider==='fastmoss_radar'?(key,value,context)=>
        ['video_id','uid','product_id'].includes(key)&&typeof value==='number'&&/^\d+$/.test(context?.source??'')?context.source:value:undefined;
      return { data: JSON.parse(buffer,preserveId), capped: false };
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      fail();
    } finally {
      if (!done) reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  }
  // Public taxonomy is a classification of product types, not a feed of
  // consumer demand or marketplace inventory. Only project the chosen slice.
  let taxonomyCache=null;
  function taxonomyReport(scope,snapshot) {
    const {root,types}=taxonomyScopes[scope],rows=[];
    for(const [id,path] of snapshot.matches){
      if(!Object.hasOwn(types,id))continue;
      const [suffix,name,seed]=types[id];
      requireData(path===root+suffix);
      rows.push({id,name,seed,path});
    }
    requireData(rows.length>0);
    return {provider:'google_taxonomy',kind:'category_only',locale:'en-US',market:'US',scope,version:snapshot.version,
      runAt:new Date(snapshot.read).toISOString(),source:taxonomyURL,expectedCount:Object.keys(types).length,rows};
  }
  async function readTaxonomy(scope,now) {
    if (taxonomyCache && now>=taxonomyCache.read && now-taxonomyCache.read<15*60000) return taxonomyReport(scope,taxonomyCache);
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),12000);
    try {
      const res=await fetch(taxonomyURL,{method:'GET',redirect:'error',credentials:'omit',signal:controller.signal,
        headers:{accept:'text/plain'},cache:'no-store'});
      if (!res.ok) statusError(res.status,'google_taxonomy',null);
      requireData(res.status===200&&res.body&&/^text\/plain(?:;|$)/i.test(res.headers.get('content-type')??''));
      const reader=res.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
      let raw='',size=0,done=false;
      try {
        while(true){
          const next=await reader.read();
          if(next.done){done=true;break;}
          size+=next.value.byteLength;
          requireData(size<=1024*1024);
          raw+=decoder.decode(next.value,{stream:true});
        }
        raw+=decoder.decode();
      } finally {
        if(!done)reader.cancel().catch(()=>{});
        reader.releaseLock();
      }
      const lines=raw.split(/\r?\n/);
      const version=/^# Google_Product_Taxonomy_Version: (\d{4}-\d{2}-\d{2}) *$/.exec(lines[0]?.trim())?.[1];
      requireData(version&&Number.isFinite(Date.parse(version))&&new Date(version).toISOString().slice(0,10)===version&&
        Date.parse(version)<=now&&lines.length>=2);
      const matches=new Map();
      for(const line of lines){
        const m=/^(\d+) - ([^\x00-\x1f]{1,240})$/.exec(line);
        if(!m||!taxonomyIds.has(m[1]))continue;
        matches.set(m[1],matches.has(m[1])?null:m[2]);
      }
      const snapshot={read:now,version,matches};
      const report=taxonomyReport(scope,snapshot);
      taxonomyCache=snapshot;
      return report;
    } catch(err){
      if(controller.signal.aborted||err?.name==='AbortError')fail('provider_timeout');
      if(err instanceof ProviderError)throw err;
      fail('provider_unavailable');
    } finally {clearTimeout(timer);}
  }
  const sampleDay=86400000;
  const period=(when,now)=>now-when<90*sampleDay?'recent90':now-when<180*sampleDay?'prior90':'older';
  const duplicateTokens=phrase=>new Set(phrase.split(' '));
  function nearDuplicate(left,right){
    if(left===right)return true;
    if((left.match(/\b\d+\b/g)||[]).join(',')!==(right.match(/\b\d+\b/g)||[]).join(','))return false;
    const a=duplicateTokens(left),b=duplicateTokens(right);
    if(Math.min(a.size,b.size)<6)return false;
    let common=0;
    for(const t of a)if(b.has(t))common++;
    return common/(a.size+b.size-common)>=0.85;
  }
  async function collectCommunitySample(db,now,queryTerm=null,scope=communityScopes.home_storage){
    const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),18000);
    let upstreamPause=false,failedCode='provider_unavailable';
    async function pause(seconds){
      if(!Number.isSafeInteger(seconds)||seconds<=0||seconds>86400)return;
      await db.prepare('UPDATE community_scan_limits SET last_run_ms=MAX(last_run_ms, ?) WHERE bucket=?')
        .bind(now+seconds*1000,socialPolicy.bucket).run();
      upstreamPause=true;
    }
    async function readSource({site,searchTitle},range){
      // Safe filter: ID, title, creation/activity, quota and backoff only.
      const search=range?{title:queryTerm,sort:'creation',fromdate:String(range.from/1000),todate:String(range.to/1000-1)}:
        {...(searchTitle?{title:searchTitle}:{q:scope.topic}),sort:'activity'};
      const params=new URLSearchParams({site,...search,order:'desc',pagesize:'25',filter:'!-.GhD2Ejv)pR*PJtQT179usL'});
      const r=await fetch('https://api.stackexchange.com/2.3/search/advanced?'+params,{
        method:'GET',headers:{accept:'application/json'},signal:ac.signal,redirect:'error',credentials:'omit',cache:'no-store'});
      if(!r.ok){
        const retry=r.headers.get('retry-after');
        await pause(Number(retry)||Math.ceil((Date.parse(retry)-now)/1000));
        if(r.status===429)upstreamPause=true;
      }
      let data;
      try{({data}=await payload(r,'lifehacks_community'));}
      catch(e){if(r.ok||ac.signal.aborted)throw e;statusError(r.status,'lifehacks_community',null);}
      if(data?.backoff!=null){
        requireData(Number.isSafeInteger(data.backoff)&&data.backoff>=1&&data.backoff<=86400);
        await pause(data.backoff);
      }
      if(!r.ok)statusError(r.status,'lifehacks_community',data);
      requireData(object(data)&&r.status===200);
      if(data.quota_remaining===0){upstreamPause=true; fail('provider_quota');}
      if(data.error_id)fail('provider_unavailable');
      requireData(Array.isArray(data.items)&&data.items.length<=25&&data.items.every(object));
      return data.items;
    }
    try{
      const records=[],coverage=[];
      const today=Math.floor(now/sampleDay)*sampleDay;
      const ranges=queryTerm?[{id:'prior',from:today-180*sampleDay,to:today-90*sampleDay},{id:'recent',from:today-90*sampleDay,to:today}]:[null];
      for(const range of ranges)for(const source of scope.sources){
        const {site,name}=source;
        const scope=range?{window:range.id}:{};
        if(upstreamPause||ac.signal.aborted){coverage.push({site,name,...scope,status:'skipped',received:0,sampled:0,limitReached:false});continue;}
        let items;
        try{items=await readSource(source,range);}
        catch(e){
          failedCode=ac.signal.aborted?'provider_timeout':e instanceof ProviderError?e.message:'provider_unavailable';
          coverage.push({site,name,...scope,status:'unavailable',received:0,sampled:0,limitReached:false});continue;
        }
        const seen=new Set();
        for(const q of items){
          const {question_id:id,title,creation_date:created,last_activity_date:active}=q;
          if(!Number.isSafeInteger(id)||id<1||seen.has(id)||!text(title)||!title.trim()||title.length>300||
            !Number.isSafeInteger(created)||created<1200000000||!Number.isSafeInteger(active)||active<created||active>Math.floor(now/1000)||
            (range&&(created*1000<range.from||created*1000>=range.to)))continue;
          seen.add(id);
          records.push({site,id,created,title,...scope});
        }
        coverage.push({site,name,...scope,status:'ok',received:items.length,sampled:seen.size,limitReached:items.length===25});
      }
      if(!coverage.some(x=>x.status==='ok'))fail(failedCode);
      return {records,coverage,ranges};
    }finally{clearTimeout(timer);}
  }
  // These are signals from the title, not attestations about who wrote it.
  function evidenceCues(phrase){
    // A request to avoid affiliate links is not an affiliate disclosure.
    const commercial=phrase.replace(/\b(?:not an?|no|without|don t (?:include|send)|please avoid) affiliate links?\b/g,' ');
    if(/\b(?:sponsored (?:post|review|by)|paid partnership|use (?:my|our) (?:promo |discount )?code|buy from (?:my|our) shop|we sell|(?:my|our) affiliate link|contains affiliate links)\b/.test(commercial))
      return {promotion:'explicit',tags:[]};
    if(/\b(?:affiliate links?|limited time offer|link in bio)\b/.test(commercial))
      return {promotion:'review',tags:[]};
    const shopping=/\b(?:looking to (?:buy|purchase)|(?:i|we) (?:want|need|plan) to (?:buy|purchase)|what (?:should|can) i buy|where (?:can|should) i (?:buy|purchase))\b/.exec(phrase);
    const objectPhrase=shopping?phrase.slice(shopping.index+shopping[0].length).trim():'';
    const sparePart=!!shopping&&/^(?:(?:an?|the|new|another|some|replacement|spare|matching|mounting|just|only|\d+) )*(?:brackets?|screws?|bolts?|hinges?|fasteners?|end caps?|spare parts?|replacement parts?|parts?)\b/.test(objectPhrase);
    const repair=/\b(?:how (?:to|do i|can i) (?:fix|repair|reattach|re attach)|to (?:fix|repair|reattach|re attach) (?:my|the|our)|landlord (?:must|should|won t) (?:fix|repair|replace)|maintenance request)\b/.test(phrase);
    const tags=[];
    if(/\b(?:i (?:have|tried|can t|cannot|struggle to|keep losing)|my (?:rental|bathroom|closet|kitchen|drawer|shelf|rack|towels?|containers?|fridge|cables?|shoes?|wardrobe|food containers?|cat|dog|couch|sofa|clothes|fleece))\b/.test(phrase)
      &&/\b(?:tried|can t|cannot|struggle|losing|keeps?|won t|doesn t|never|too (?:small|narrow|shallow)|no (?:space|room)|wobbl\w*|fall\w*|too wet|still wet|does not|stuck)\b/.test(phrase))tags.push('experienceCue');
    if(sparePart)tags.push('sparePart');
    else if(shopping&&!repair)tags.push('purchaseCue');
    if(repair)tags.push('repair');
    if(!tags.length)tags.push('unverified');
    return {promotion:'none_observed',tags};
  }
  const normalizeDiscussion=title=>title.toLowerCase()
    .replace(/&(?:#0*39|#x0*27|apos|rsquo);|[’']/g,' ')
    .replace(/&(?:#(?:x[a-f0-9]+|[0-9]+)|[a-z]+);/g,' ')
    .replace(/[^a-z0-9]+/g,' ').trim();
  async function discussionHistory(db,now,keyword,scope){
    const {records,coverage,ranges}=await collectCommunitySample(db,now,keyword,communityScopes[scope]);
    const term=normalizeDiscussion(keyword),unique=[];
    const periodCounts={prior:{observed:0,firsthand:0,shopping:0,maintenance:0,unverified:0,excluded:0,duplicates:0},
      recent:{observed:0,firsthand:0,shopping:0,maintenance:0,unverified:0,excluded:0,duplicates:0}};
    for(const {site,id,title,created,window} of records.sort((a,b)=>a.created-b.created||a.site.localeCompare(b.site)||a.id-b.id)){
      const count=periodCounts[window],phrase=normalizeDiscussion(title),cue=evidenceCues(phrase);
      if(sensitive(title)||/[<>]/.test(title)||!(' '+phrase+' ').includes(' '+term+' ')||cue.promotion!=='none_observed'){count.excluded++;continue;}
      if(unique.some(u=>nearDuplicate(u.phrase,phrase)||(u.id===id&&u.site===site))){count.duplicates++;continue;}
      const tags=cue.tags;
      const maintenance=tags.some(x=>x==='repair'||x==='sparePart');
      if(maintenance)count.maintenance++;
      else if(tags.includes('unverified'))count.unverified++;
      else {
        if(tags.includes('experienceCue'))count.firsthand++;
        if(tags.includes('purchaseCue'))count.shopping++;
      }
      count.observed++;
      unique.push({site,id,created,window,phrase,tags});
    }
    const date=t=>new Date(t).toISOString().slice(0,10);
    return {kind:'discussion_equal_windows',market:null,keyword,scope,runAt:new Date(now).toISOString(),
      state:coverage.some(c=>c.status!=='ok')?'partial':coverage.some(c=>c.limitReached)?'capped':'available_pages',
      windows:ranges.map(range=>({id:range.id,start:date(range.from),end:date(range.to-sampleDay),
        ...periodCounts[range.id],coverage:coverage.filter(c=>c.window===range.id).map(({site,status,sampled,received,limitReached})=>({site,status,sampled,received,limitReached})),
        links:unique.filter(x=>x.window===range.id).reverse().slice(0,4).map(x=>({site:x.site,id:String(x.id),date:date(x.created*1000),tags:x.tags}))}))};
  }
  const evidenceEmpty=()=>({experienceCue:0,purchaseCue:0,sparePart:0,repair:0,unverified:0});
  function analyzeCommunitySample({records,coverage},now,scope){
    const {themes,productForms,topic}=communityScopes[scope];
    const observations=[],excluded={unsafe:0,promotion:0,promotionReview:0,unmatched:0};
    for(const {site,id,created,title} of records){
      if(sensitive(title)||/[<>]/.test(title)){excluded.unsafe++;continue;}
      const phrase=normalizeDiscussion(title);
      const {promotion,tags}=evidenceCues(phrase);
      if(promotion!=='none_observed'){excluded[promotion==='explicit'?'promotion':'promotionReview']++;continue;}
      const groups=themes.filter(t=>t.fits(phrase));
      const main=groups.find(x=>x.id==='rental')??(groups.length===1?groups[0]:null);
      if(!main){excluded.unmatched++;continue;}
      observations.push({site,id,created,phrase,theme:main.id,tags});
    }
    const unique=[];
    let duplicates=0;
    for(const r of observations.sort((a,b)=>a.created-b.created||a.site.localeCompare(b.site)||a.id-b.id)){
      if(unique.some(u=>u.theme===r.theme&&nearDuplicate(u.phrase,r.phrase))){duplicates++;continue;}
      unique.push(r);
    }
    const complete=coverage.every(x=>x.status==='ok');
    const rows=themes.flatMap(({fits,...t})=>{
      const group=unique.filter(x=>x.theme===t.id);
      if(!group.length)return [];
      const age={recent90:0,prior90:0,older:0},evidence=evidenceEmpty(),recentExperiences=[];
      for(const x of group){
        const bucket=period(x.created*1000,now);
        age[bucket]++;for(const tag of x.tags)evidence[tag]++;
        if(bucket==='recent90'&&x.tags.includes('experienceCue'))recentExperiences.push(x);
      }
      const sources=[...new Set(group.map(x=>x.site))];
      const signal=complete&&recentExperiences.length>=3&&new Set(recentExperiences.map(x=>x.site)).size>=2?'cross_community_recent':
        group.length>=2?'repeated_in_sample':'single_observation';
      return [{...t,count:group.length,repeatInSample:group.length>=2,age,sources,signal,evidence,
        examples:group.slice().sort((a,b)=>(Number(!b.tags.includes('unverified'))-Number(!a.tags.includes('unverified')))||b.created-a.created).slice(0,3)
          .map(x=>({site:x.site,questionId:String(x.id),createdAt:new Date(x.created*1000).toISOString().slice(0,10),tags:x.tags}))}];
    }).sort((a,b)=>(Number(b.signal==='cross_community_recent')-Number(a.signal==='cross_community_recent'))||
      b.evidence.experienceCue-a.evidence.experienceCue||b.evidence.purchaseCue-a.evidence.purchaseCue||
      b.age.recent90-a.age.recent90||b.count-a.count);
    const concrete=unique.flatMap(o=>{
      if(o.tags.some(k=>k==='sparePart'||k==='repair'))return [];
      const f=productForms.filter(([key,group,,,anchor])=>group.includes(o.theme)&&anchor.test(o.phrase)&&!incompatibleForms[key]?.test(o.phrase));
      // Do not duplicate the same question into two variants when its form is ambiguous.
      return f.length===1?[{form:f[0][0],o}]:[];
    });
    const shortlist=productForms.flatMap(([id,themes,name,keyword,,check])=>{
      const matches=concrete.filter(r=>r.form===id).map(r=>r.o);
      if(!matches.length)return [];
      const measured=matches.filter(o=>o.tags.includes('experienceCue')||o.tags.includes('purchaseCue'));
      return [{id,theme:themes[0],name,keyword,check,mentions:matches.length,statedSignals:measured.length,
        recent:matches.filter(o=>period(o.created*1000,now)==='recent90').length,
        sourceCount:new Set(matches.map(o=>o.site)).size,
        sources:matches.sort((a,b)=>Number(b.tags.some(x=>x==='experienceCue'||x==='purchaseCue'))-
          Number(a.tags.some(x=>x==='experienceCue'||x==='purchaseCue'))||b.created-a.created).slice(0,3)
          .map(o=>({site:o.site,questionId:String(o.id),createdAt:new Date(o.created*1000).toISOString().slice(0,10),tags:o.tags}))}];
    }).sort((a,b)=>b.statedSignals-a.statedSignals||b.recent-a.recent||b.mentions-a.mentions||a.id.localeCompare(b.id)).slice(0,6);
    return {provider:'lifehacks_community',kind:'discussion_sample',geography:'unknown',scope,topic,
      network:'Stack Exchange',order:'activity',runAt:new Date(now).toISOString(),sampled:records.length,coverage,duplicates,excluded,rows,shortlist,shortlistKind:'solution_hypotheses'};
  }
  async function communityIssues(db,now,scope){
    return analyzeCommunitySample(await collectCommunitySample(db,now,null,communityScopes[scope]),now,scope);
  }
  function statusError(status, provider, data) {
    const code = data?.error?.code;
    const reason = data?.error?.errors?.[0]?.reason;
    if ([402, 429].includes(status) || ['quotaExceeded', 'rateLimitExceeded', 'dailyLimitExceeded'].includes(reason) ||
        (provider === 'keywordtool' && [7, 42960].includes(Number(code)))) fail('provider_quota');
    if ([401, 403].includes(status) || (provider === 'keywordtool' && [4, 5, 6].includes(Number(code))))
      fail('provider_auth_failed');
    fail('provider_unavailable');
  }
  // Application grant only. Never request account access, inventory, seller
  // information, checkout or orders. Cache only a short-lived app token and
  // credential fingerprint in this isolate. Key rotation invalidates the cache.
  let ebaySession = null;
  async function ebayToken(env, now, signal) {
    const basic = btoa(env.EBAY_CLIENT_ID + ':' + env.EBAY_CLIENT_SECRET);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(basic));
    const fingerprint = Array.from(new Uint8Array(digest)).join('.');
    if (ebaySession?.fingerprint === fingerprint && ebaySession.expires > now) return ebaySession.accessToken;
    ebaySession = null;
    const response = await fetch('https://api.ebay.com/identity/v1/oauth2/token', {
      method: 'POST', signal, redirect: 'error', credentials: 'omit', cache: 'no-store',
      headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: 'Basic ' + basic },
      body: new URLSearchParams({
        grant_type: 'client_credentials', scope: 'https://api.ebay.com/oauth/api_scope'
      }).toString()
    });
    if (response.status !== 200) {
      if (response.body) response.body.cancel().catch(() => {});
      if ([400, 401, 403].includes(response.status)) fail('provider_auth_failed');
      statusError(response.status, 'ebay_browse', null);
    }
    const { data } = await payload(response, 'ebay_oauth');
    if (!object(data) || !printable(data.access_token, 16, 8192) ||
        !['Application Access Token', 'Bearer'].includes(data.token_type) ||
        !Number.isSafeInteger(data.expires_in) || data.expires_in < 30)
      fail('provider_auth_failed');
    const accessToken = data.access_token;
    const expires = now + (Math.min(7200, data.expires_in) - 60) * 1000;
    if (expires > now) ebaySession = { accessToken, expires, fingerprint };
    return accessToken;
  }

  // eBay Browse has no immutable physical-only flag. Restrict to new US
  // listings with shipment information. Discard obvious virtual/download
  // offers; explicitly remind the viewer that a listing isn't proof of stock.
  const virtual = /\b(?:digital (?:file|download|product|only|delivery|code|copy|pattern|template|item)|download(?:able)?|pdf|svg|png|e-?book|printable|e-?mail delivery|activation key|licen[cs]e key|gift card|game code|subscription|no physical|virtual item|instant delivery)\b/i;
  function ebayListing(item, now) {
    if (!object(item) || item.conditionId !== '1000' || item.itemLocation?.country !== 'US' ||
        (item.listingMarketplaceId && item.listingMarketplaceId !== 'EBAY_US') ||
        item.adultOnly || item.soldOut || !Array.isArray(item.buyingOptions) ||
        !item.buyingOptions.includes('FIXED_PRICE') || item.buyingOptions.includes('AUCTION') ||
        !Array.isArray(item.shippingOptions) ||
        !item.shippingOptions.some(s => ['FIXED', 'CALCULATED', 'FREIGHT'].includes(s?.shippingCostType)) ||
        (item.itemEndDate != null && !(Date.parse(item.itemEndDate) > now))) return null;
    const { itemId, title, price, itemWebUrl } = item;
    if (!text(title) || !title.trim() || title.length > 160 || sensitive(title) ||
        /[\u0000-\u001f<>]/.test(title) || virtual.test(title) ||
        (Array.isArray(item.categories) && item.categories.some(c => virtual.test(c?.categoryName || ''))) ||
        price?.currency !== 'USD' || !text(price.value) || !/^\d{1,8}(?:\.\d{1,2})?$/.test(price.value) ||
        Number(price.value) <= 0) return null;
    const id = text(itemId) && /^v1\|(\d{9,16})\|(0|\d{9,16})$/.exec(itemId);
    if (!id || !text(itemWebUrl) || itemWebUrl.length > 4096) return null;
    // Only canonical item links matching the exact returned listing. Never
    // expose seller, affiliate, query, tracking, image or API URLs.
    let link;
    try { link = new URL(itemWebUrl); } catch { return null; }
    if (link.protocol !== 'https:' || !['www.ebay.com', 'ebay.com'].includes(link.hostname) ||
        link.port || link.username || link.password ||
        !/^\/itm\/(?:[^/]+\/)?\d{9,16}\/?$/.test(link.pathname) ||
        link.pathname.split('/').filter(Boolean).at(-1) !== id[1]) return null;
    const url = 'https://www.ebay.com/itm/' + id[1] + (id[2] === '0' ? '' : '?var=' + id[2]);
    return { itemId, title: title.trim(), url, price: Number(price.value), currency: 'USD' };
  }

  function ebayListings(data, now) {
    requireData(!data.errors?.length && !data.warnings?.length);
    const items = data.itemSummaries ?? (data.total === 0 ? [] : null);
    requireData(Array.isArray(items) && items.length <= 30 && items.every(object));
    const rows = [], seen = new Set();
    for (const item of items) {
      const row = ebayListing(item, now);
      if (!row || seen.has(row.itemId)) continue;
      seen.add(row.itemId);
      rows.push(row);
      if (rows.length === 12) break;
    }
    return {
      rows, expiresAt: new Date(now + 30 * 60000).toISOString(),
      limits: [
        'eBay Mỹ · tối đa 12 tin giá cố định trong 30 kết quả đầu. Hàng mới tại Mỹ có thông tin vận chuyển, đã lọc một số tin kỹ thuật số.',
        'Giá niêm yết USD chưa tính phí vận chuyển hoặc thuế. Không phải giá đã bán, số đơn, bằng chứng nhu cầu hay xác nhận tồn kho.',
        'Mở tin trên eBay để kiểm tra lại sản phẩm vật lý, biến thể, giá hiện tại và khả năng giao hàng.'
      ]
    };
  }

  const monthEnums=['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
  const normTerm=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const integerField=x=>value(text(x)&&/^\d{1,13}$/.test(x)?Number(x):x,1e12,true);
  const plannerWeb = createPlannerWeb({ requireData, payload, fail, statusError, sensitive });
  async function directPlanner(env,keyword,now,signal){
    // No account listing, campaign mutations, forecasts, or upload. No token goes to the browser.
    const common={signal,redirect:'error',credentials:'omit',cache:'no-store'};
    const auth=await fetch('https://oauth2.googleapis.com/token',{...common,method:'POST',
      headers:{'content-type':'application/x-www-form-urlencoded',accept:'application/json'},
      body:new URLSearchParams({grant_type:'refresh_token',client_id:env.GOOGLE_ADS_CLIENT_ID,
        client_secret:env.GOOGLE_ADS_CLIENT_SECRET,refresh_token:env.GOOGLE_ADS_REFRESH_TOKEN}).toString()});
    if(auth.status!==200){
      if(auth.body)await auth.body.cancel().catch(()=>{});
      if([400,401,403].includes(auth.status))fail('provider_auth_failed');
      statusError(auth.status,'google_planner',null);
    }
    const {data:credential}=await payload(auth,'google_planner');
    if(credential?.token_type?.toLowerCase()!=='bearer'||!printable(credential?.access_token,16,8192))fail('provider_auth_failed');
    const headers={accept:'application/json','content-type':'application/json',
      authorization:'Bearer '+credential.access_token};
    if(env.GOOGLE_ADS_LOGIN_CUSTOMER_ID)headers['login-customer-id']=env.GOOGLE_ADS_LOGIN_CUSTOMER_ID;
    const response=await fetch('https://googleads.googleapis.com/v26/customers/'+env.GOOGLE_ADS_CUSTOMER_ID+':generateKeywordHistoricalMetrics',
       {...common,method:'POST',headers,body:JSON.stringify({keywords:[keyword],geoTargetConstants:['geoTargetConstants/2840'],
       language:'languageConstants/1000',keywordPlanNetwork:'GOOGLE_SEARCH'})});
    if(response.status!==200){
      if(response.body)await response.body.cancel().catch(()=>{});
      statusError(response.status,'google_planner',null);
    }
    const {data}=await payload(response,'google_planner');
    requireData(object(data)&&!data.error&&(data.results==null||Array.isArray(data.results)&&data.results.length<=1&&data.results.every(object)));
    const entry=data.results?.[0];
    if(entry?.closeVariants!=null)requireData(Array.isArray(entry.closeVariants)&&entry.closeVariants.length<=25&&entry.closeVariants.every(v=>text(v)&&v.length<=100));
    const expected=normTerm(keyword);
    const match=!!entry&&(normTerm(entry.text)===expected||(entry.closeVariants??[]).some(v=>normTerm(v)===expected));
    const metrics=match?entry.keywordMetrics:null;
    const raw=metrics?.monthlySearchVolumes??[];
    requireData(Array.isArray(raw)&&raw.length<=24);
    const months=new Map(),current=new Date(now).toISOString().slice(0,7);
    for(const row of raw){
      requireData(object(row));
      const m=monthEnums.indexOf(row.month)+1,y=typeof row.year==='string'&&/^\d{4}$/.test(row.year)?Number(row.year):row.year;
      requireData(Number.isInteger(y)&&y>=2000&&y<=2100&&m>0);
      const month=y+'-'+String(m).padStart(2,'0');
      requireData(month<=current&&!months.has(month));
      months.set(month,integerField(row.monthlySearches));
    }
    const avg=integerField(metrics?.avgMonthlySearches);
    const summary={kind:'google_ads_historical',market:'US',network:'GOOGLE_SEARCH',language:'en',keyword,
      runAt:new Date(now).toISOString(),status:metrics&&(avg!==null||[...months.values()].some(n=>n!==null))?'reported':'not_reported',
      match:match?(normTerm(entry.text)===expected?'requested_term':'close_variant'):'none',
      averageMonthly:avg,months:[...months].sort(([a],[b])=>a.localeCompare(b)).map(([month,searches])=>({month,searches}))};
    if(JSON.stringify(summary).includes(credential.access_token))fail();
    return summary;
  }
  const trendingRss='https://trends.google.com/trending/rss?geo=US';
  let trendingCache=null;
  async function trendingNow(keyword,now,signal){
    if(!trendingCache||now<trendingCache.at||now-trendingCache.at>=15*60000){
      const response=await fetch(trendingRss,{signal,redirect:'error',credentials:'omit',cache:'no-store',headers:{accept:'application/rss+xml, application/xml;q=0.9, text/xml;q=0.8'}});
      if(!response.ok){if(response.body)await response.body.cancel().catch(()=>{});statusError(response.status,'google_trending',null);}
      requireData(response.status===200&&response.body&&/^(?:application\/(?:rss\+xml|xml)|text\/xml)(?:;|$)/i.test(response.headers.get('content-type')??''));
      const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
      let rss='',bytes=0,done=false;
      try{
        for(;;){
          const part=await reader.read();
          if(part.done){done=true;break;}
          bytes+=part.value.byteLength;requireData(bytes<=2*1024*1024);
          rss+=decoder.decode(part.value,{stream:true});
        }
        rss+=decoder.decode();
      }finally{if(!done)reader.cancel().catch(()=>{});reader.releaseLock();}
      requireData(/<rss(?:\s|>)/i.test(rss)&&/<channel>/.test(rss)&&/<\/rss>\s*$/i.test(rss)&&!/<!(?:DOCTYPE|ENTITY)/i.test(rss));
      const items=[...rss.matchAll(/<item>([\s\S]*?)<\/item>/g)];
      requireData(items.length>=1&&items.length<=600);
      const titles=new Set();let latest=0;
      for(const [,item] of items){
        const title=/<title>([^<]{1,200})<\/title>/.exec(item)?.[1];
        const published=Date.parse(/<pubDate>([^<]{1,80})<\/pubDate>/.exec(item)?.[1]??'');
        if(!title||!Number.isFinite(published)||published>now+15*60000)continue;
        latest=Math.max(latest,published);
        if(now-published>48*3600000||sensitive(title))continue;
        const clean=normTerm(title.replace(/&amp;/g,' and ').replace(/&apos;|&#39;|&quot;|&lt;|&gt;/g,' '));
        if(clean)titles.add(clean);
      }
      requireData(titles.size>0&&now-latest<=48*3600000);
      trendingCache={at:now,latest,titles};
    }
    const k=normTerm(keyword);
    return {kind:'google_trending_now_rss',market:'US',source:trendingRss,keyword,
      fetchedAt:new Date(trendingCache.at).toISOString(),latestPublished:new Date(trendingCache.latest).toISOString(),
      topicsChecked:trendingCache.titles.size,status:trendingCache.titles.has(k)?'exact_title_match':'not_in_snapshot'};
  }
  async function directGoogle(q,env,now){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    try{
      if(q.provider==='google_planner_web')return await plannerWeb.read(env.GOOGLE_PLANNER_WEB_SESSION,q.keyword,now,controller.signal);
      if(q.provider==='google_planner')return await directPlanner(env,q.keyword,now,controller.signal);
      return await trendingNow(q.keyword,now,controller.signal);
    }
    catch(e){if(controller.signal.aborted||e?.name==='AbortError'||e?.name==='TimeoutError')fail('provider_timeout');if(e instanceof ProviderError)throw e;fail('provider_unavailable');}
    finally{clearTimeout(timer);}
  }

  async function query(env, q, now) {
    const { url, ...options } = outbound(env, q, now);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 22000);
    try {
      const ebay = q.provider === 'ebay_browse';
      const accessToken = ebay ? await ebayToken(env, now, controller.signal) : null;
      if (ebay) options.headers.authorization = 'Bearer ' + accessToken;
      const response = await fetch(url, { ...options, redirect: 'error', credentials: 'omit',
        cache: 'no-store', signal: controller.signal });
      if (ebay && [401, 403].includes(response.status)) ebaySession = null;
      if(q.provider==='fastmoss_radar'&&[429,503].includes(response.status)){
        const hint=response.headers.get('retry-after'),received=Date.now();
        const absolute=hint&&Date.parse(hint);
        const retryAt=/^\d{1,6}$/.test(hint??'')?received+Number(hint)*1000:
          Number.isFinite(absolute)&&new Date(absolute).toUTCString()===hint?absolute:0;
        if(retryAt>received&&retryAt-received<=172800000)fail(response.status===429?'provider_quota':'provider_unavailable',retryAt);
      }
      let parsed;
      try { parsed = await payload(response, q.provider); }
      catch (e) {
        if (response.ok || controller.signal.aborted) throw e;
        statusError(response.status, q.provider, null);
      }
      if (!response.ok || parsed.data?.error) statusError(response.status, q.provider, parsed.data);
      if (!object(parsed.data) || response.status !== 200) fail();
      if (ebay) {
        const result = ebayListings(parsed.data, now);
        if (JSON.stringify(result).includes(accessToken)) fail();
        return result;
      }
      const result = normalize(q, now, parsed.data, parsed.capped);
      if (q.videoResearch) {
        const rows = [...new Map(result.rows.map(row => [row.videoId, row])).values()];
        const previous = env.ONELAB_RADAR_VIDEO_IDS ?? [];
        if (rows.length || previous.length) {
          const stats = await youtubeVideoStats(rows, env.YOUTUBE_API_KEY, controller.signal, previous);
          result.rows = stats.rows;
          if (previous.length) result.rechecked = stats.rechecked;
        }
        result.videoResearch = true;
        result.limits = [
          q.discoverRecent ? 'Tối đa 24 video ngắn đăng trong 30 ngày, có thể xem ở Mỹ.' :
            'Tối đa 8 video ngắn đăng trong 180 ngày, có thể xem ở Mỹ, giữ thứ tự liên quan của YouTube.',
          'Lượt xem và bình luận là tổng công khai của video; không xác định được nguồn phân phối.'
        ];
      }
      return result;
    } catch (err) {
      if (controller.signal.aborted || err?.name === 'AbortError' || err?.name === 'TimeoutError') fail('provider_timeout');
      if (err instanceof ProviderError) throw err;
      fail('provider_unavailable');
    } finally { clearTimeout(timer); }
  }

  async function youtubeVideoStats(rows, key, signal, previous) {
    // Recheck previously observed IDs in the same bounded videos.list request.
    const current = new Set(rows.map(row => row.videoId));
    const ids = new Set(current);
    for (const id of previous) {
      if (ids.size >= 50) break;
      if (typeof id === 'string' && /^[\w-]{11}$/.test(id)) ids.add(id);
    }
    const params = new URLSearchParams({part: 'statistics', id: [...ids].join(','),
      fields: 'items(id,statistics(viewCount,commentCount))'});
    const byVideo = new Map();
    try {
      const response = await fetch('https://youtube.googleapis.com/youtube/v3/videos?' + params, {
        method: 'GET', headers: {'x-goog-api-key': key}, credentials: 'omit', redirect: 'error', cache: 'no-store', signal
      });
      const {data} = await payload(response, 'youtube');
      if (response.ok && Array.isArray(data?.items) && data.items.length <= ids.size) {
        for (const item of data.items) {
          if (ids.has(item?.id)) byVideo.set(item.id, item.statistics);
        }
      }
    } catch {
      // A failed statistics request still leaves the public search results usable.
    }
    const count = input => typeof input === 'string' && /^\d{1,15}$/.test(input) ? Number(input) : null;
    const metrics = id => ({views: count(byVideo.get(id)?.viewCount), comments: count(byVideo.get(id)?.commentCount)});
    return {
      rows: rows.map(row => ({...row, ...metrics(row.videoId)})),
      rechecked: [...byVideo.keys()].filter(id => !current.has(id)).map(id => ({id, ...metrics(id)}))
    };
  }

  function googleAds(data, capped, ideas) {
    const t = data.tasks?.[0];
    for (const status of [data.status_code, t?.status_code]) {
      if (status === 40100 || status === 40104) fail('provider_auth_failed');
      if (status >= 40200 && status <= 40209) fail('provider_quota');
      if (Number.isInteger(status) && status !== 20000 && status !== 40102) fail('provider_unavailable');
    }
    requireData(data.status_code === 20000 && Array.isArray(data.tasks) && data.tasks.length === 1 &&
      object(t) && (t.status_code === 20000 || t.status_code === 40102));
    const none = t.status_code === 40102;
    const result = t.result ?? (t.result_count === 0 || none ? [] : null);
    requireData(Array.isArray(result) && (ideas || result.length <= 1) &&
      (none ? !result.length : !data.tasks_error) &&
      (t.result_count === undefined || (Number.isSafeInteger(t.result_count) && t.result_count <= 20000 &&
        (capped ? t.result_count > result.length : t.result_count === result.length))));
    const rows = result.slice(0, 30).map(row => {
      requireData(object(row) && (row.location_code == null || row.location_code === 2840) &&
        (row.language_code == null || row.language_code === 'en') &&
        (row.search_partners == null || row.search_partners === false) &&
        [null, 'HIGH', 'MEDIUM', 'LOW'].includes(row.competition ?? null));
      return {
        keyword: label(row.keyword, 200), volume: value(row.search_volume, 1e12, true),
        cpc: value(row.cpc), competition: row.competition ?? null,
        competitionIndex: value(row.competition_index, 100, true), monthly: monthSeries(row.monthly_searches)
      };
    });
    return { rows, currency: 'USD', costUsd: value(data.cost ?? t.cost), limits: [
      'DataForSEO · Google Ads, Mỹ, tiếng Anh, không gồm đối tác tìm kiếm.',
      'Lượt tìm kiếm trung bình tháng là ước tính. Các biến thể có thể được gộp. CPC và cạnh tranh là số liệu quảng cáo, không phải độ khó SEO.',
      ideas ? 'Tối đa 30 gợi ý đầu theo độ liên quan, không phải toàn bộ thị trường.' : 'Chỉ tra một cụm từ. Không có số liệu không đồng nghĩa với số lượt bằng 0.'
    ] };
  }
  function keywordTool(data, q) {
    // The suggestions endpoint returns a map of prefix -> ResultItem[].
    // It does NOT use the flat map from /search/volume. Don't issue a second call.
    if (data.notice != null) fail('provider_unavailable');
    requireData(object(data.results) || (Array.isArray(data.results) && data.results.length === 0));
    const rows = [], seen = new Set();
    let count = 0;
    for (const group of Object.values(data.results)) {
      requireData(Array.isArray(group));
      count += group.length;
      for (const row of group) {
        if (rows.length >= 30) break;
        requireData(object(row));
        const keyword = label(row.string, 250);
        const key = keyword.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        const history = [];
        for (let i = 1; i <= 48; i++) {
          const k = 'm' + i;
          const year = row[k + '_year'], month = row[k + '_month'];
          if (year == null && month == null) continue;
          history.push({ year, month, search_volume: row[k] });
        }
        const cmp = value(row.cmp, 1);
        rows.push({
          keyword, volume: value(row.volume, 1e12, true), cpc: value(row.cpc),
          competition: null, cmp, competitionIndex: cmp === null ? null : Math.round(cmp * 10000) / 100,
          monthly: monthSeries(history)
        });
      }
    }
    requireData(data.total_keywords === undefined || data.total_keywords === count);
    return { rows, platform: q.platform, suggestionKind: q.suggestionKind, currency: 'USD',
      limits: [
        'Keyword Tool · tối đa 30 gợi ý khác nhau, giữ thứ tự nguồn. Một lần tra cứu, không tự gọi thêm API volume.',
        q.platform === 'google' ? 'Google Search tại Mỹ, tiếng Anh. CMP quảng cáo được đổi từ thang 0–1 sang 0–100.' :
          'Gợi ý tại Mỹ. Volume ngoài Google chỉ là ước tính nếu có. Không so trực tiếp giữa các nền tảng.',
        'Thiếu số liệu được giữ là chưa rõ, không suy thành 0. Không dùng CPC để dự đoán đơn.'
      ] };
  }
  function fastMossPublished(item, related, now) {
    const earliest=Date.UTC(2016,0,1);
    const timestamps=related?[item.video?.create_time,item.create_time]:[item.publish_time];
    for(const timestamp of timestamps){
      if(!Number.isSafeInteger(timestamp))continue;
      const time=related&&timestamp>=earliest?timestamp:timestamp*1000;
      if(time>=earliest&&time<=now)return new Date(time).toISOString();
    }
    const date=related&&item.create_date;
    return typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Date.parse(date)>=earliest&&Date.parse(date)<=now&&
      new Date(date).toISOString().slice(0,10)===date?date:null;
  }
  function normalizeRadar(q, now, data) {
    if(q.feed==='quota'){
      if(data.code!==200&&data.code!==0)fail('provider_unavailable');
      requireData(Array.isArray(data.data?.endpoints)&&data.data.endpoints.length<=500);
      const remaining={};
      for(const [feed,path] of Object.entries(radarPaths)){
        const matches=data.data.endpoints.filter(row=>row?.endpoint===path);
        const count=matches[0]?.remaining;
        remaining[feed]=matches.length===1&&Number.isSafeInteger(count)&&count>=0?count:null;
      }
      return {feed:q.feed,remaining};
    }
    if (data.code!==0) fail('provider_unavailable');
    requireData(object(data.data)&&Array.isArray(data.data.list)&&data.data.list.length<=10);
    if(q.feed==='products'){
      const rows=[],seen=new Set();
      for(const item of data.data.list){
        const id=item?.product_id;
        if(item?.region!=='US'||item.off_shelves===1||!text(id)||!/^\d{5,32}$/.test(id)||seen.has(id)||
           !text(item.title)||!item.title.trim()||sensitive(item.title))continue;
        seen.add(id);
        const shop=item.shop?.name;
        rows.push({id,title:label(item.title,480),region:'US',url:tiktokShopProductLink(item.tiktok_url,id)||null,
          ...(text(shop)&&shop.trim()&&!sensitive(shop)?{shop:label(shop,120)}:{})});
      }
      return {feed:q.feed,market:'US',rows,skipped:data.data.list.length-rows.length,
        expiresAt:new Date(now+30*60000).toISOString()};
    }
    if(!['new','top'].includes(q.feed)){
      const rows=[],seen=new Set(),creators=q.feed==='creators',related=q.feed==='product_videos';
      for(const item of data.data.list){
        requireData(object(item));
        if((related||creators&&item.product_id!=null)&&item.product_id!==q.productId||!creators&&item.region&&item.region!=='US')continue;
        const id=creators?item.uid:item.video_id;
        if(!text(id)||!/^\d{5,32}$/.test(id)||seen.has(id))continue;
        seen.add(id);
        const region=/^[A-Z]{2}$/.test(item.region??'')?item.region:null;
        if(creators){
          rows.push({id,creator:label(item.nickname??item.unique_id,160),region});
          continue;
        }
        const url=related?item.video?.tiktok_url:item.video_url;
        const reference=text(url)?/^https:\/\/(?:www\.)?tiktok\.com\/@[\w.-]+\/video\/(\d+)\/?(?:[?#].*)?$/.exec(url):null;
        const title=related?item.video?.video_desc:item.desc;
        const published=fastMossPublished(item,related,now);
        const products=new Map();
        if(!related&&Array.isArray(item.product_info)){
          for(const product of item.product_info){
            if(product?.region!=='US'||!text(product.product_id)||!/^\d{5,32}$/.test(product.product_id))continue;
            if(!products.has(product.product_id)&&products.size>=10)continue;
            const link=reference?.[1]===id?tiktokShopProductLink(product.detail_url,product.product_id):'';
            if(!products.get(product.product_id))products.set(product.product_id,link);
          }
        }
        const productIds=[...products.keys()];
        const productLinks=Object.fromEntries([...products].filter(([,link])=>link));
        const creatorIds=new Set([item.uid,related?item.video?.uid:item.creator?.uid]
          .filter(value=>text(value)&&/^\d{5,32}$/.test(value)));
        rows.push({id,title:text(title)&&!sensitive(title)?title.trim().slice(0,280):'',
          url:reference?.[1]===id?url.split(/[?#]/,1)[0]:null,needsReview:reference?.[1]!==id,
          published,region,productIds,...(Object.keys(productLinks).length?{productLinks}:{}),
          creatorId:creatorIds.size===1?[...creatorIds][0]:null,
          ad:[0,1].includes(item.is_ad)?item.is_ad===1:null,comments:value(item.comment_count,1e12,true),views:value(item.play_count,1e12,true)});
      }
      const verifiedVideos=rows.filter(row=>row.url);
      const creatorCoverage=creators?null:{
        distinct:new Set(verifiedVideos.map(row=>row.creatorId).filter(Boolean)).size,
        missing:verifiedVideos.filter(row=>!row.creatorId).length,
        videoLinks:verifiedVideos.length
      };
      return {feed:q.feed,productId:q.productId??null,market:'US',rows,windowDays:creators?null:30,creatorCoverage,
        skipped:data.data.list.length-rows.length,expiresAt:new Date(now+30*60000).toISOString()};
    }
    const rows=[],seen=new Set(),isNew=q.feed==='new';
    for(const x of data.data.list) {
      requireData(object(x)&&text(x.product_id)&&/^\d{5,32}$/.test(x.product_id)&&x.region==='US');
      if(seen.has(x.product_id))continue;
      seen.add(x.product_id);
      const name=label(x.title,480);
      if(sensitive(name))continue;
      const category=x.category?.l1?.name;
      const usd=/^\$(\d+(?:\.\d{1,2})?)$/.exec(String(x.real_price??'').trim());
      rows.push({id:x.product_id,title:name,category:text(category)&&category.length<=100&&!sensitive(category)?category:'',
        units:value(isNew?x.day3_units_sold:x.units_sold,1e12,true),
        gmv:x.currency==='USD'?value(isNew?x.day3_gmv:x.gmv):null,
        price:usd&&(x.currency==null||x.currency==='USD')?value(Number(usd[1])):null
      });
    }
    return {feed:q.feed,categoryId:q.categoryId,market:'US',date:dateWindow(now).endDate,
      windowDays:isNew?3:1,source:'FastMoss · TikTok Shop US',rows,
      expiresAt:new Date(now+30*60000).toISOString(),
      limits:[
        'Chỉ trang đầu tối đa 10 sản phẩm, số liệu do FastMoss báo cáo; chưa đối soát với đơn thật của shop bạn.',
        isNew?'Danh sách mới: cột số lượng/GMV là kỳ 3 ngày do nguồn báo cáo.':'Danh sách bán nhiều: số liệu kỳ ngày đã chọn, không phải quy mô toàn thị trường.',
        'GMV không phải lãi. Không cộng hai bảng hoặc tự đưa dữ liệu của đối thủ vào cổng xác nhận winner.'
      ]};
  }
  function normalize(q, now, data, capped) {
    if(q.provider==='fastmoss_radar')return normalizeRadar(q,now,data);
    if (q.provider === 'dataforseo' || q.provider === 'dataforseo_ideas')
      return googleAds(data, capped, q.provider === 'dataforseo_ideas');
    if (q.provider === 'keywordtool') return keywordTool(data, q);
    if (q.provider === 'youtube') {
      const items = data.items ?? (data.pageInfo?.totalResults === 0 ? [] : null);
      requireData(Array.isArray(items) && items.length <= (q.discoverRecent ? 24 : 8));
      const rows = items.map(item => {
        const videoId = item?.id?.videoId, snippet = item?.snippet;
        requireData(text(videoId) && /^[A-Za-z0-9_-]{11}$/.test(videoId) && object(snippet) &&
          text(snippet.publishedAt) && /^\d{4}-\d\d-\d\dT/.test(snippet.publishedAt) &&
          Number.isFinite(Date.parse(snippet.publishedAt)));
        return { videoId, url: 'https://www.youtube.com/watch?v=' + videoId,
          ...(q.videoResearch && /^UC[\w-]{22}$/.test(snippet.channelId ?? '') ? {channelId: snippet.channelId} : {}),
          title: label(snippet.title, 300), channel: label(snippet.channelTitle, 200),
          publishedAt: new Date(snippet.publishedAt).toISOString() };
      });
      return { rows, limits: [
        'YouTube · tối đa 8 video có thể xem ở Mỹ, ưu tiên nội dung tiếng Anh, giữ thứ tự liên quan của YouTube.',
        'Chỉ tham khảo cách trình bày, không phải dữ liệu về lượng tìm kiếm hay doanh số. Không sao chép video.'
      ] };
    }
    const source = data.rows ?? (data.responseAggregationType === 'byProperty' ? [] : null);
    requireData(Array.isArray(source) && source.length <= 30 &&
      (data.responseAggregationType === undefined || data.responseAggregationType === 'byProperty'));
    const rows = [];
    for (const row of source) {
      requireData(object(row) && Array.isArray(row.keys) && row.keys.length === 1);
      const query = label(row.keys[0], 4096);
      if (query.length > 150 || sensitive(query)) continue;
      const clicks = value(row.clicks), impressions = value(row.impressions), ctr = value(row.ctr, 1);
      requireData(clicks !== null && impressions !== null && ctr !== null);
      rows.push({ query, clicks, impressions, ctr, position: value(row.position) });
    }
    return { rows, ...dateWindow(now), limits: [
      'Search Console · chỉ site đã xác minh, tìm kiếm web tại Mỹ, mọi ngôn ngữ. 28 ngày theo giờ Thái Bình Dương, kết thúc trước hôm nay 3 ngày.',
      'Tối đa 30 truy vấn chứa cụm từ, xếp theo click. Chỉ dữ liệu đã chốt. Bỏ qua truy vấn quá dài hoặc có dấu hiệu thông tin riêng.',
      'Click và lượt hiển thị của site không phải tổng lượng tìm kiếm trên thị trường.'
    ] };
  }

  return async function research(request, env, url) {
    const path = url.pathname;
    if (path === '/api/research/capabilities') {
      if (request.method !== 'GET') return unsupported('GET');
      const flags=capabilities(request, env);
      let row=null;
      if(flags.google_planner_web){
        try{row=await env.DB.prepare('SELECT utc_day, attempts, last_run_ms, upstream_retry_ms FROM google_planner_web_limits WHERE bucket=?')
          .bind(providers.google_planner_web.bucket).first();}
        catch{/* An unavailable timing hint does not change source availability. */}
      }
      return json(flags,200,plannerWaitHeaders(row));
    }
    const radar=path==='/api/research/radar', catalog=path==='/api/research/catalog', listings=path==='/api/research/category-listings', community=path==='/api/research/community-issues';
    const history=path==='/api/research/discussion-history';
    if (!radar&&!catalog&&!listings&&!community&&!history&&path !== '/api/research/query') return error(404, 'not_found');
    if (request.method !== 'POST') return unsupported('POST');
    if (request.headers.get('origin') !== url.origin) return error(403, 'origin_rejected');
    if (url.search) return error(400, 'invalid_query');
    const body = await readJson(request, 1024);
    if (body instanceof Response) return body;
    const scan=(catalog||listings||community)&&object(body)&&Object.keys(body).length===1&&typeof body.scope==='string'&&
      (catalog?Object.hasOwn(taxonomyScopes,body.scope):community?Object.hasOwn(communityScopes,body.scope):body.scope==='home_storage');
    let historyQuery=null;
    if(history&&object(body)&&Object.keys(body).every(key=>key==='keyword'||key==='scope')&&typeof body.keyword==='string'){
      const keyword=body.keyword.trim().toLowerCase().replace(/ +/g,' ');
      const scope=Object.hasOwn(body,'scope')?body.scope:'home_storage';
      if(typeof scope==='string'&&Object.hasOwn(communityScopes,scope)&&
        /^[a-z][a-z0-9 -]{2,47}$/.test(keyword)&&keyword.split(' ').length<=7&&!sensitive(keyword))
        historyQuery={provider:'discussion_history',keyword,scope};
    }
    const q = history?historyQuery:catalog||listings||community?(scan?{provider:community?'lifehacks_community':catalog?'google_taxonomy':'ebay_browse',scan:true,scope:body.scope}:null):radar?parseRadar(body):parseQuery(body);
    if (!q) return error(400, 'invalid_query');
    if (catalog||community ? !env?.DB : !capabilities(request, env)[q.provider]) return error(503, 'provider_not_configured');
    const plannerHealth = q.provider === 'google_planner_web' && object(env.ONELAB_LOCAL_PLANNER_HEALTH) ? env.ONELAB_LOCAL_PLANNER_HEALTH : null;
    if (plannerHealth?.status === 'rejected') return error(502, 'provider_auth_failed');
    const policy = community||history?socialPolicy:catalog?taxonomyPolicy:radar?
      (q.feed==='quota'?radarQuotaPolicy:radarPolicy):providers[q.provider];
    if (policy.paid && q.acknowledgePaid !== true) return error(422, 'paid_confirmation_required');
    const now = Date.now();
    const {reserved,limited} = await reserve(env.DB, policy, now, radar?q.feed:null);
    if (limited) return limited;
    try {
      if(catalog)return json(await readTaxonomy(q.scope,now));
      if(community)return json(await communityIssues(env.DB,now,q.scope));
      if(history)return json(await discussionHistory(env.DB,now,q.keyword,q.scope));
      if(q.provider==='google_planner_web'){
        const result=await directGoogle(q,env,now);
        if(plannerHealth&&plannerHealth.status!=='rejected'){
          plannerHealth.status='accepted';
          plannerHealth.checkedAt=new Date().toISOString();
        }
        return json(result,200,plannerWaitHeaders(reserved));
      }
      if(q.provider==='google_trending'||q.provider==='google_planner'){
        const result=await directGoogle(q,env,now);
        const proof=JSON.stringify(result);
        const privateKeys=[env.GOOGLE_ADS_CLIENT_ID,env.GOOGLE_ADS_CLIENT_SECRET,env.GOOGLE_ADS_REFRESH_TOKEN,
          env.GOOGLE_ADS_CUSTOMER_ID,env.GOOGLE_ADS_LOGIN_CUSTOMER_ID];
        if(privateKeys.some(k=>text(k)&&k.length>=6&&proof.includes(k)))fail();
        return json(result);
      }
      const normalized = await query(env, q, now);
      if(listings)Object.assign(normalized,{scope:'home_storage',kind:'active_listings',market:'US',sort:'newlyListed'});
      const report = { provider: q.provider, keyword: q.keyword, runAt: new Date(now).toISOString(), ...normalized };
      // Discard any provider echo of a configured credential, even in a permitted field.
      const serialized = JSON.stringify(report);
      const secrets = [env.DATAFORSEO_PASSWORD, env.KEYWORDTOOL_API_KEY, env.YOUTUBE_API_KEY,
        env.GSC_ACCESS_TOKEN, env.RESEARCH_OWNER_EMAIL, env.EBAY_CLIENT_ID, env.EBAY_CLIENT_SECRET, env.FASTMOSS_API_KEY];
      if (q.provider === 'ebay_browse') secrets.push(btoa(env.EBAY_CLIENT_ID + ':' + env.EBAY_CLIENT_SECRET));
      if (q.provider.startsWith('dataforseo')) secrets.push(btoa(env.DATAFORSEO_LOGIN + ':' + env.DATAFORSEO_PASSWORD));
      if (secrets.some(s => text(s) && s.length >= 6 && serialized.includes(s))) fail();
      return json(report);
    } catch (e) {
      const code = e instanceof ProviderError ? e.message : 'provider_unavailable';
      if(plannerHealth&&code==='provider_auth_failed'){
        plannerHealth.status='rejected';
        plannerHealth.checkedAt=new Date().toISOString();
      }
      let waitHeaders={};
      if(radar&&e instanceof ProviderError&&e.retryAt){
        let stored;
        try{
          stored=await env.DB.prepare(`INSERT INTO fastmoss_retry_after (feed,retry_ms) VALUES (?,?)
            ON CONFLICT(feed) DO UPDATE SET retry_ms=MAX(retry_ms,excluded.retry_ms)
            RETURNING retry_ms`).bind(q.feed,e.retryAt).first();
        }catch{/* Still show the upstream wait for this request. */}
        const wait=fastMossWait(stored?.retry_ms??e.retryAt,Date.now());
        if(wait)return wait;
      }
      if(q.provider==='google_planner_web'){
        let row=reserved;
        if(e instanceof ProviderError&&e.retryAt){
          row={...reserved,upstream_retry_ms:e.retryAt};
          try{
            row=await env.DB.prepare(`UPDATE google_planner_web_limits SET upstream_retry_ms=MAX(upstream_retry_ms,?)
              WHERE bucket=? RETURNING utc_day, attempts, last_run_ms, upstream_retry_ms`).bind(e.retryAt,policy.bucket).first()??row;
          }catch{/* The response still carries Google's wait time. */}
        }
        waitHeaders=plannerWaitHeaders(row);
        if(waitHeaders['x-onelab-planner-retry-limit']==='upstream')waitHeaders['Retry-After']=waitHeaders['x-onelab-planner-retry-after'];
      }
      return error(code === 'provider_timeout' ? 504 : code === 'provider_quota' ? 429 : 502, code,waitHeaders);
    }
  };
}

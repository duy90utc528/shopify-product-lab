/* OneLab Daily Autopilot scoring, evaluation, and marketing insight core (UMD).
 * Deterministic and evidence-backed: missing sources score 0 and lower confidence.
 * Never fabricates sales volume, reviews, or revenue forecasts.
 */
(function(root){
'use strict';

const Gap = typeof module !== 'undefined' ? require('./market-gap.js') : root.OneLabMarketGap;
const SCHEMA = 'onelab-autopilot/v2';
const WEIGHTS = Object.freeze({ demand: 30, pain: 20, video: 20, trends: 15, organicFit: 15 });
const VERDICT_LABELS = Object.freeze({
  test_now: 'Đủ điều kiện kiểm mẫu',
  check_more: 'Chờ xác minh',
  need_demand: 'Thiếu dữ liệu nhu cầu Mỹ',
  skip: 'Loại khỏi vòng thử'
});
const CONFIDENCE_LABELS = Object.freeze({
  high: 'Độ tin cậy cao',
  medium: 'Độ tin cậy trung bình',
  low: 'Độ tin cậy thấp (thiếu nguồn)'
});
const SECTOR_LABELS = Object.freeze({
  home_storage: 'Sắp xếp nhà cửa',
  pet_accessories: 'Dọn lông & thú cưng',
  craft_kits: 'Bộ đồ thủ công',
  general: 'Đồ gia dụng & tiện ích'
});

const SECRET_RE = /(?:shp(?:at|ca|pa|ss|ua|ka)_|github_pat_|gh[pousr]_|sk-(?:proj-)?[a-z0-9_-]{16}|AIza[A-Za-z0-9_-]{12,}|ya29\.[A-Za-z0-9_-]{12,}|bearer\s+\S{8}|-----BEGIN [A-Z ]*PRIVATE KEY|\b(?:api[_-]?key|password|passwd|client[_-]?secret|access[_-]?token|refresh[_-]?token|session_id|cookie)\s*[=:]|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b)/i;
const GENERIC_RE = /^(?:craft kit|pet hair|storage|organization|organizer|tool|home organization|diy kit|smart organizer|necessary tool|home storage|pet supplies|accessories)$/;

// High-risk Shopify payment / compliance / fulfillment categories to flag early.
const RESTRICTED_RE = /\b(?:supplement|vitamin|capsule|pill|gummy|serum|cream|lotion|skincare|cbd|hemp|vape|smoke|medical|cure|treat|pain relief|blood pressure|knife|weapon|taser|laser|lithium|power bank|charger|bluetooth|wifi camera|smartwatch|replica|nike|apple|disney|gucci)\b/i;
const BULKY_FRAGILE_RE = /\b(?:glass|ceramic|mirror|bookshelf|wardrobe|dresser|cabinet|furniture|mattress|sofa|couch|table|chair|heavy duty shelving)\b/i;
const VISUAL_DEMO_RE = /\b(?:pet hair|fur|lint|roller|brush|grooming|lid|container|fridge|refrigerator|drawer|divider|closet|shoe|rack|towel|caddy|bathroom|cable|cord|pouch|hook|bag|craft|needlecraft|embroidery|crochet|jewelry|repair|stamping|scrapbooking|organizer|insert|no drill|freestanding)\b/i;

const clean = (value, max = 240) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const lower = (value, max = 120) => clean(value, max).toLowerCase();
const slugify = value => lower(value, 120).replace(/[^a-z0-9]+/g, ' ').trim();
const hasSecret = value => typeof value === 'string' && SECRET_RE.test(value);
const safeText = (value, max = 240) => {
  const s = clean(value, max);
  return s && !hasSecret(s) ? s : '';
};

function sanitizeUrl(value) {
  if (typeof value !== 'string' || !value || value.length > 400 || hasSecret(value)) return '';
  try {
    const u = new URL(value.trim());
    if (u.protocol !== 'https:' || u.username || u.password) return '';
    return u.href;
  } catch {
    return '';
  }
}

// Canonical product clusters to merge close variants across Stack Exchange, YouTube, and Taxonomy.
const CANONICAL_CLUSTERS = [
  {
    key: 'reusable pet hair roller',
    sector: 'pet_accessories',
    viName: 'Con lăn lấy lông thú tái sử dụng cho ghế sofa & thảm',
    priceBand: [19, 34],
    buyerTrigger: 'Chủ nuôi chó/mèo phát điên vì lông bám đầy sofa vải, ga giường, ghế ô tô và tốn tiền mua cuộn băng keo dính dùng 1 lần.',
    demoCue: 'Lăn 3 đường trên ghế vải nhiều lông thú rồi bật nắp khoang chứa đổ cục lông thật ra trước ống kính.',
    oldWay: 'Cuộn lăn băng keo dùng 1 lần hoặc máy hút bụi cồng kềnh',
    patterns: [/\b(?:pet hair|fur)\b.*\b(?:roller|remover|sofa|couch|upholster|carpet|rug)\b/, /\breusable pet hair\b/, /\bfur remover\b/]
  },
  {
    key: 'reusable lint brush for clothes',
    sector: 'pet_accessories',
    viName: 'Bàn chải lấy lông thú & xơ vải cho quần áo',
    priceBand: [16, 29],
    buyerTrigger: 'Người mặc đồ tối màu chuẩn bị ra khỏi nhà nhưng áo khoác/quần nỉ dính đầy lông thú và xơ vải.',
    demoCue: 'Vuốt 1 đường dọc tay áo khoác đen dính lông thú, so ngay 2 bên trước–sau và xả khay tự làm sạch.',
    oldWay: 'Băng keo dính dễ hết giấy và bỏ sót lông cắm sâu',
    patterns: [/\blint\b.*\b(?:brush|remover|roller)\b/, /\bpet hair\b.*\bclothes?\b/, /\bpet grooming brush\b/, /\bpet combs?\b/]
  },
  {
    key: 'food container lid organizer',
    sector: 'home_storage',
    viName: 'Khay chia nắp hộp đựng thực phẩm có vách chỉnh cỡ',
    priceBand: [22, 39],
    buyerTrigger: 'Mở tủ bếp ra là cả chồng nắp hộp nhựa đổ ập xuống sàn, mất 2 phút tìm nắp vừa hộp.',
    demoCue: 'Cảnh mở ngăn kéo nắp hộp rơi tung tóe → đặt khay chia chỉnh khe vào, dựng thẳng 20 chiếc nắp theo cỡ trong 10 giây.',
    oldWay: 'Xếp chồng nắp hộp lộn xộn trong ngăn tủ bếp',
    patterns: [/\b(?:container|tupperware)\b.*\blids?\b/, /\blid\b.*\b(?:organizer|divider|holder|rack)\b/]
  },
  {
    key: 'refrigerator clear organizer bin',
    sector: 'home_storage',
    viName: 'Khay trong suốt phân khu & trượt đồ trong tủ lạnh',
    priceBand: [24, 45],
    buyerTrigger: 'Đồ ăn đẩy sâu góc tủ lạnh bị quên tới lúc hỏng, chai lọ dễ đổ mỗi lần lấy đồ phía trong.',
    demoCue: 'Kéo gọn 1 khay trong suốt có tay cầm lấy đồ phía sâu tủ lạnh bằng 1 tay không làm đổ chai lọ bên cạnh.',
    oldWay: 'Xếp trực tiếp lên kệ tủ lạnh khiến đồ phía trong bị khuất tầm mắt',
    patterns: [/\b(?:fridge|refrigerator)\b.*\b(?:organizer|bin|tray|drawer|storage)\b/]
  },
  {
    key: 'adjustable drawer dividers',
    sector: 'home_storage',
    viName: 'Vách chia ngăn kéo chỉnh độ dài chống trượt',
    priceBand: [22, 38],
    buyerTrigger: 'Ngăn kéo bếp, quần áo hoặc bàn làm việc dồn thành một đống lộn xộn chỉ sau 2 ngày dọn.',
    demoCue: 'Đặt thanh chia bật lò xo khóa chặt vào thành ngăn kéo trong 2 giây, phân khu ngay ngăn đồ đang bừa.',
    oldWay: 'Hộp nhựa cố định kích cỡ hay bị hở khoảng trống thừa',
    patterns: [/\bdrawer\b.*\b(?:divider|organizer|insert)\b/]
  },
  {
    key: 'hanging closet shelf organizer',
    sector: 'home_storage',
    viName: 'Ngăn treo gấp gọn chia tầng cho tủ quần áo nhỏ',
    priceBand: [24, 42],
    buyerTrigger: 'Tủ quần áo phòng trọ/căn hộ nhỏ thiếu ngăn kệ, xếp chồng áo lên cao cứ rút 1 cái là đổ cả chồng.',
    demoCue: 'Treo trực tiếp lên thanh tủ không cần khoan, xếp gọn 1 tuần đồ gấp và rút áo ở tầng giữa không xô lệch.',
    oldWay: 'Xếp chồng quần áo tự do hoặc mua tủ nhựa chiếm diện tích sàn',
    patterns: [/\b(?:closet|wardrobe)\b.*\b(?:organizer|shelf|hanging|storage)\b/]
  },
  {
    key: 'small bathroom towel rack',
    sector: 'home_storage',
    viName: 'Giá treo khăn không khoan tiết kiệm chỗ cho phòng tắm nhỏ',
    priceBand: [24, 44],
    buyerTrigger: 'Phòng tắm nhà thuê chật hẹp, khăn tắm treo chồng lên nhau luôn ẩm mốc và không được khoan tường.',
    demoCue: 'Móc qua cánh cửa hoặc dán chịu lực không khoan, tách riêng 3 khăn cách nhau để khô thoáng nhanh.',
    oldWay: 'Móc đơn sau cửa làm khăn dồn cục lâu khô',
    patterns: [/\btowel\b.*\b(?:rack|bar|organizer|holder)\b/, /\bsmall bathroom towel\b/]
  },
  {
    key: 'small bathroom storage caddy',
    sector: 'home_storage',
    viName: 'Khay / giỏ thoát nước không khoan cho phòng tắm nhỏ',
    priceBand: [22, 39],
    buyerTrigger: 'Chai dầu gội sữa tắm xếp đầy mép bồn tắm hay rơi, đọng nước ố vàng và không được khoan gạch.',
    demoCue: 'Lắp giỏ không khoan trong 5 giây, xịt nước trực tiếp cho thấy rãnh thoát khô và thử tải chai dầu gội lớn.',
    oldWay: 'Đặt trực tiếp trên sàn/mép bồn gây đọng nước và trơn trượt',
    patterns: [/\b(?:bathroom|shower)\b.*\b(?:caddy|organizer|storage|shelf)\b/, /\bhousehold storage cadd\w*\b/]
  },
  {
    key: 'cable storage pouch organizer',
    sector: 'home_storage',
    viName: 'Túi & hộp phân loại dây sạc, phụ kiện chống rối',
    priceBand: [19, 35],
    buyerTrigger: 'Balo, ngăn kéo bàn làm việc là một búi dây sạc rối tung, mỗi lần đi làm hoặc đi công tác phải gỡ 5 phút.',
    demoCue: 'Đổ búi dây rối lên bàn → xếp gọn từng dây vào ngăn đàn hồi, kéo khóa phẳng gọn bỏ túi trong 8 giây.',
    oldWay: 'Cuộn dây nhét chung vào ngăn phụ balo hoặc hộp nhựa không vách',
    patterns: [/\b(?:cable|cord|wire)\b.*\b(?:pouch|organizer|storage|box|bag)\b/]
  },
  {
    key: 'compact shoe rack organizer',
    sector: 'home_storage',
    viName: 'Kệ xếp giày tiết kiệm diện tích cho lối ra vào nhỏ',
    priceBand: [26, 49],
    buyerTrigger: 'Cửa ra vào căn hộ chất đống giày dép dễ vấp ngã, kệ gỗ truyền thống quá rộng không vừa hành lang hẹp.',
    demoCue: 'Đặt bộ xếp giày 2 tầng/khe đứng, tăng gấp đôi sức chứa trên cùng một bề mặt tủ giày trong 5 giây.',
    oldWay: 'Xếp giày tràn ra sàn cửa hoặc hộp kín khó lấy đôi ở dưới',
    patterns: [/\bshoe\b.*\b(?:rack|organizer|slot|storage|box)\b/]
  },
  {
    key: 'freestanding small space organizer',
    sector: 'home_storage',
    viName: 'Kệ khe hẹp đặt sàn không cần khoan cho nhà thuê',
    priceBand: [28, 52],
    buyerTrigger: 'Góc hẹp 15cm cạnh tủ lạnh, máy giặt hoặc bồn rửa bị bỏ phí trong khi nhà thuê cấm khoan tường.',
    demoCue: 'Đẩy chiếc kệ khe mảnh có bánh xe lọt khít khe trống cạnh tủ lạnh/máy giặt, kéo ra lấy gia vị/nước giặt cực mượt.',
    oldWay: 'Để đồ tràn mặt bếp hoặc bỏ trống khe hẹp 15cm',
    patterns: [/\b(?:no drill|freestanding|rental|narrow|slim)\b.*\b(?:organizer|shelf|shelving|cart|rack|storage)\b/]
  },
  {
    key: 'needlecraft starter kit',
    sector: 'craft_kits',
    viName: 'Bộ thêu / đan móc trọn gói cho người mới bắt đầu',
    priceBand: [22, 39],
    buyerTrigger: 'Người muốn có thú vui thư giãn rời màn hình buổi tối nhưng ngại mua lẻ từng loại kim, chỉ, vải và sợ bỏ dở.',
    demoCue: 'Mở hộp đủ dụng cụ đánh số sẵn + quay cận cảnh 3 mũi đầu tiên hoàn thành họa tiết nổi cực êm mắt.',
    oldWay: 'Tự mua lẻ dụng cụ dễ sai cỡ kim/chỉ và thiếu hướng dẫn trực quan',
    patterns: [/\b(?:needlecraft|embroidery|crochet|punch needle|knitting|sewing|fabric repair)\b.*\b(?:kit|set|beginner)\b/, /\bneedlecraft kit\b/, /\bfabric repair kit\b/]
  },
  {
    key: 'jewelry making starter kit',
    sector: 'craft_kits',
    viName: 'Bộ tự làm vòng tay & trang sức phân ngăn sẵn',
    priceBand: [20, 38],
    buyerTrigger: 'Phụ huynh hoặc bạn trẻ tìm quà tự làm ý nghĩa không màn hình nhưng sợ hạt vương vãi khó dọn.',
    demoCue: 'Mở hộp chia ngăn chống lẫn hạt, xâu xong 1 chiếc vòng hoàn chỉnh trong clip tua nhanh 12 giây.',
    oldWay: 'Túi hạt rời dễ đổ lẫn màu và thiếu khóa/kìm đi kèm',
    patterns: [/\b(?:jewelry|bracelet|bead)\b.*\b(?:kit|making|set)\b/]
  },
  {
    key: 'scrapbooking stamping kit',
    sector: 'craft_kits',
    viName: 'Bộ làm sổ tay & đóng dấu trang trí trọn bộ',
    priceBand: [20, 36],
    buyerTrigger: 'Người thích ghi chép journal/scrapbook muốn trang sổ đẹp đồng bộ nhưng tốn thời gian phối từng món lẻ.',
    demoCue: 'Quay ASMR âm thanh bóc giấy + đóng dấu sáp/mực hoàn thiện 1 trang sổ trong 10 giây.',
    oldWay: 'Mua lẻ từng cuộn băng keo/sticker lệch tông màu',
    patterns: [/\b(?:scrapbook\w*|stamping|journaling)\b.*\b(?:kit|set)\b/]
  },
  {
    key: 'household storage bag',
    sector: 'home_storage',
    viName: 'Túi đựng chăn màn & quần áo trái mùa có cửa sổ nhìn xuyên',
    priceBand: [22, 39],
    buyerTrigger: 'Đổi mùa không có chỗ cất chăn bông và áo khoác dày, cất vào túi kín đến mùa sau không nhớ món nào ở đâu.',
    demoCue: 'Nhét 2 chiếc chăn lớn vào túi gấp khung cứng có cửa sổ trong suốt, đẩy gọn dưới gầm giường chỉ mất 6 giây.',
    oldWay: 'Thùng carton dễ ẩm mốc hoặc túi nilon dễ rách khi kéo',
    patterns: [/\b(?:household storage bag|underbed storage|blanket storage bag|clothes storage bag)\b/]
  },
  {
    key: 'utility storage hook',
    sector: 'home_storage',
    viName: 'Bộ móc treo đa dụng không khoan cho bếp & lối vào',
    priceBand: [16, 28],
    buyerTrigger: 'Chìa khóa, chổi lau nhà, dụng cụ bếp để bừa mặt bàn hoặc dựa tường hay trượt đổ.',
    demoCue: 'Dán/kẹp móc không khoan, treo thử vật nặng thực tế và giật nhẹ chứng minh độ bám chắc.',
    oldWay: 'Móc nhựa rẻ tiền hay bung keo sau vài ngày',
    patterns: [/\b(?:utility|adhesive|over door|broom|mop)\b.*\b(?:hook|hanger|holder)\b/, /\butility storage hook\b/]
  },
  {
    key: 'small pet carrier',
    sector: 'pet_accessories',
    viName: 'Túi / balo vận chuyển thú cưng nhỏ thoáng khí gấp gọn',
    priceBand: [34, 58],
    buyerTrigger: 'Đưa mèo/chó nhỏ đi thú y hoặc di chuyển rất vất vả với lồng nhựa cứng nặng nề, chiếm cốp xe.',
    demoCue: 'Mở khóa kéo gập phẳng thành túi thoáng lưới 3 mặt trong 4 giây, cho mèo vào êm ái và cài dây an toàn trên ghế xe.',
    oldWay: 'Lồng nhựa cứng cồng kềnh khó cất trong căn hộ nhỏ',
    patterns: [/\b(?:pet carrier|cat carrier|dog carrier|pet travel bag)\b/]
  },
  {
    key: 'pet slow feeder bowl',
    sector: 'pet_accessories',
    viName: 'Bát ăn chống sặc & phụ kiện ăn uống gọn sạch cho thú cưng',
    priceBand: [18, 34],
    buyerTrigger: 'Chó/mèo ăn quá nhanh dễ nôn trớ hoặc làm vương vãi hạt và nước khắp sàn nhà.',
    demoCue: 'Đặt 2 bát cạnh nhau: bát thường ăn hết trong 15 giây vs bát rãnh chậm kéo dài bữa ăn sạch gọn.',
    oldWay: 'Bát inox trơn dễ trượt khắp sàn và không kiểm soát tốc độ ăn',
    patterns: [/\b(?:pet (?:feeding )?bowl|slow feeder|dog bowl|cat bowl|pet feeder)\b/]
  },
  {
    key: 'pet leash organizer',
    sector: 'pet_accessories',
    viName: 'Dây dắt thú cưng rảnh tay / chống rối kèm ngăn túi',
    priceBand: [22, 39],
    buyerTrigger: 'Dắt chó đi dạo tay vừa cầm dây, vừa cầm điện thoại, vừa lo túi dọn vệ sinh rất bất tiện khi thú kéo mạnh.',
    demoCue: 'Đeo dây dắt rảnh tay có đoạn giảm giật, một tay rút túi dọn gọn gàng trong khi chó vẫn đi đều.',
    oldWay: 'Dây dắt thường dễ đau cổ tay và không có chỗ đựng túi',
    patterns: [/\bpet leash\b/, /\bdog leash\b/, /\bhands free leash\b/]
  }
];

function matchCluster(text) {
  const norm = slugify(text);
  if (!norm) return null;
  for (const cluster of CANONICAL_CLUSTERS) {
    if (norm === cluster.key) return cluster;
    if (cluster.patterns.some(re => re.test(norm))) return cluster;
  }
  return null;
}

function inferSector(text, fallback = 'general') {
  const norm = slugify(text);
  if (/\b(?:pet|cat|dog|fur|leash|grooming|feeder|litter|collar|paw)\b/.test(norm)) return 'pet_accessories';
  if (/\b(?:craft|needlecraft|embroidery|crochet|jewelry|bead|scrapbook|stamp|paint|diy|origami|clay|knit|sew)\b/.test(norm)) return 'craft_kits';
  if (/\b(?:kitchen|fridge|refrigerator|closet|drawer|shoe|bathroom|towel|cable|cord|shelf|storage|organizer|rack|caddy|lid|container|hook|bag|pouch|desk|car)\b/.test(norm)) return 'home_storage';
  return Object.hasOwn(SECTOR_LABELS, fallback) ? fallback : 'general';
}

function cleanSeedKeyword(raw) {
  const norm = slugify(raw);
  if (!norm || norm.length < 4 || norm.length > 75 || GENERIC_RE.test(norm) || hasSecret(norm)) return '';
  if (norm.split(' ').length > 8) return norm.split(' ').slice(0, 6).join(' ');
  return norm;
}

function makeEmptyBucket(key, sector, viName = '', cluster = null) {
  return {
    candidateKey: key,
    primaryKeyword: key,
    productName: viName || key,
    sector: sector || 'general',
    cluster,
    pains: [],       // { title, theme, site, url, createdAt, tags, stated }
    painThemes: new Set(),
    painSites: new Set(),
    videos: [],      // { id, title, url, channel, views, comments, publishedAt, recent30d }
    channels: new Set(),
    taxonomy: [],    // { id, name, path, seed }
    radarBonus: [],  // { source, scope, title, url, metricLabel }
    trendingMatch: null, // { matched: boolean, topicsChecked, fetchedAt }
    planner: null,   // { status, source, readOn, period, monthlyVolume, months, ideas[] }
    trends: null,    // momentum object from OneLabTrends.momentum
    rising: [],      // relatedQueries.rising[]
    priceUsd: null,
    agentInsight: null
  };
}

function addDaysDiff(isoDate, nowMs) {
  if (!isoDate) return Infinity;
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return Infinity;
  return (nowMs - ts) / 86400000;
}

/**
 * Extracts, merges, and deduplicates physical product candidates from all collected sources.
 */
function extractCandidates({
  communityReports = [],
  taxonomyReports = [],
  radarGroups = [],
  youtubeVideos = [],
  trendingSnapshot = null,
  savedPlannerReports = [],
  nowMs = Date.now()
} = {}) {
  const buckets = new Map();
  const getOrCreate = (rawSeed, sectorHint, viNameHint = '') => {
    const cluster = matchCluster(rawSeed);
    const key = cluster ? cluster.key : cleanSeedKeyword(rawSeed);
    if (!key) return null;
    if (!buckets.has(key)) {
      buckets.set(key, makeEmptyBucket(
        key,
        cluster?.sector || inferSector(key, sectorHint),
        cluster?.viName || safeText(viNameHint, 120) || key,
        cluster
      ));
    }
    return buckets.get(key);
  };

  // 1. Stack Exchange Community Issues (shortlist product forms + themes)
  for (const report of Array.isArray(communityReports) ? communityReports : []) {
    if (!report || typeof report !== 'object') continue;
    const themeById = new Map((report.rows || []).map(row => [row.id, row]));
    const sectorHint = report.scope === 'pet_hair_cleanup' ? 'pet_accessories' : 'home_storage';

    for (const item of Array.isArray(report.shortlist) ? report.shortlist : []) {
      const bucket = getOrCreate(item.keyword, sectorHint, item.name);
      if (!bucket) continue;
      const theme = themeById.get(item.theme);
      if (theme?.name) bucket.painThemes.add(theme.name);
      for (const src of Array.isArray(item.sources) ? item.sources : []) {
        const site = safeText(src.site, 40);
        const qid = /^\d+$/.test(String(src.questionId || '')) ? String(src.questionId) : '';
        const url = site && qid ? `https://${site}.stackexchange.com/questions/${qid}` : '';
        if (site) bucket.painSites.add(site);
        if (!bucket.pains.some(p => p.url && p.url === url)) {
          bucket.pains.push({
            title: safeText(theme?.name || item.name || bucket.productName, 180),
            note: safeText(item.check || theme?.idea || '', 220),
            site,
            url,
            createdAt: safeText(src.createdAt, 20),
            tags: Array.isArray(src.tags) ? src.tags.slice(0, 4) : [],
            stated: Array.isArray(src.tags) && (src.tags.includes('experienceCue') || src.tags.includes('purchaseCue')),
            mentions: Number.isSafeInteger(item.mentions) ? item.mentions : 1
          });
        }
      }
      // Record aggregate mentions count so scoring sees full sample volume, not just the 3 example links.
      bucket.communityMentions = Math.max(bucket.communityMentions || 0, Number(item.mentions) || 0);
      bucket.communityRecent90 = Math.max(bucket.communityRecent90 || 0, Number(item.recent) || 0);
      bucket.communityStated = Math.max(bucket.communityStated || 0, Number(item.statedSignals) || 0);
      bucket.communitySourceCount = Math.max(bucket.communitySourceCount || 0, Number(item.sourceCount) || 0);
    }

    // Also attach theme-level pains if a theme wasn't represented in shortlist yet
    for (const row of Array.isArray(report.rows) ? report.rows : []) {
      const bucket = getOrCreate(row.seed, sectorHint, row.name);
      if (!bucket) continue;
      if (row.name) bucket.painThemes.add(row.name);
      for (const s of Array.isArray(row.sources) ? row.sources : []) bucket.painSites.add(s);
      for (const ex of Array.isArray(row.examples) ? row.examples : []) {
        const site = safeText(ex.site, 40);
        const qid = /^\d+$/.test(String(ex.questionId || '')) ? String(ex.questionId) : '';
        const url = site && qid ? `https://${site}.stackexchange.com/questions/${qid}` : '';
        if (url && !bucket.pains.some(p => p.url === url)) {
          bucket.pains.push({
            title: safeText(row.name, 180),
            note: safeText(row.idea, 220),
            site,
            url,
            createdAt: safeText(ex.createdAt, 20),
            tags: Array.isArray(ex.tags) ? ex.tags.slice(0, 4) : [],
            stated: Array.isArray(ex.tags) && (ex.tags.includes('experienceCue') || ex.tags.includes('purchaseCue')),
            mentions: Number(row.count) || 1
          });
        }
      }
      bucket.communityMentions = Math.max(bucket.communityMentions || 0, Number(row.count) || 0);
      bucket.communityRecent90 = Math.max(bucket.communityRecent90 || 0, Number(row.age?.recent90) || 0);
      bucket.communityStated = Math.max(bucket.communityStated || 0, (Number(row.evidence?.experienceCue) || 0) + (Number(row.evidence?.purchaseCue) || 0));
      bucket.communitySourceCount = Math.max(bucket.communitySourceCount || 0, Array.isArray(row.sources) ? row.sources.length : 0);
    }
  }

  // 2. Product Radar groups (YouTube Shorts US + optional TikTok/Shop/Local Report)
  for (const group of Array.isArray(radarGroups) ? radarGroups : []) {
    if (!group || typeof group !== 'object') continue;
    const rawName = group.name || group.title || '';
    const bucket = getOrCreate(rawName, group.sector || 'general');
    if (!bucket) continue;

    for (const item of Array.isArray(group.items) ? group.items : []) {
      const url = sanitizeUrl(item.url);
      const title = safeText(item.title, 200);
      if (item.source === 'youtube') {
        const id = safeText(item.external_id || item.externalId || item.id || url, 80);
        if (!bucket.videos.some(v => v.id === id)) {
          const channel = safeText(item.creator || item.channel || '', 120);
          if (channel) bucket.channels.add(channel.toLowerCase());
          const pub = safeText(item.publishedAt || item.lastSeen || '', 40);
          const daysOld = addDaysDiff(pub, nowMs);
          const parsedViews = Number.isSafeInteger(item.counter) ? item.counter
            : (Number.isSafeInteger(item.latestExact) ? item.latestExact
              : (Number.isSafeInteger(item.views) ? item.views : null));
          bucket.videos.push({
            id,
            title,
            url,
            channel,
            views: parsedViews,
            comments: Number.isSafeInteger(item.comments) ? item.comments : null,
            publishedAt: pub,
            recent30d: daysOld <= 31
          });
        }
      } else if (['shop', 'tiktok', 'local_report'].includes(item.source)) {
        if (!bucket.radarBonus.some(r => r.url && r.url === url)) {
          bucket.radarBonus.push({
            source: item.source,
            scope: item.data_scope || item.dataScope || 'market',
            title,
            url,
            metricLabel: safeText(item.display || item.latestLabel || '', 60)
          });
        }
      }
    }
  }

  // 2b. Raw YouTube videos array (e.g. freshly fetched during Autopilot run)
  for (const video of Array.isArray(youtubeVideos) ? youtubeVideos : []) {
    if (!video || typeof video !== 'object') continue;
    const hint = video.productSeed || video.title || '';
    const bucket = getOrCreate(hint, video.sector || 'general');
    if (!bucket) continue;
    const id = safeText(video.videoId || video.id || video.url, 80);
    if (!id || bucket.videos.some(v => v.id === id)) continue;
    const channel = safeText(video.channelId || video.channel || '', 120);
    if (channel) bucket.channels.add(channel.toLowerCase());
    const pub = safeText(video.publishedAt || '', 40);
    bucket.videos.push({
      id,
      title: safeText(video.title, 200),
      url: sanitizeUrl(video.url),
      channel: safeText(video.channel, 120),
      views: Number.isSafeInteger(video.views) ? video.views : null,
      comments: Number.isSafeInteger(video.comments) ? video.comments : null,
      publishedAt: pub,
      recent30d: addDaysDiff(pub, nowMs) <= 31
    });
  }

  // 3. Google Product Taxonomy (enriches existing buckets + adds clean baseline product forms)
  for (const report of Array.isArray(taxonomyReports) ? taxonomyReports : []) {
    if (!report || !Array.isArray(report.rows)) continue;
    for (const row of report.rows) {
      const bucket = getOrCreate(row.seed, report.scope, row.name);
      if (!bucket) continue;
      if (!bucket.taxonomy.some(t => t.id === row.id)) {
        bucket.taxonomy.push({
          id: safeText(String(row.id || ''), 30),
          name: safeText(row.name, 120),
          path: safeText(row.path, 220),
          seed: cleanSeedKeyword(row.seed)
        });
      }
    }
  }

  // 4. Match saved Keyword Planner reports from SQLite (if available and not already populated)
  const savedByTerm = new Map();
  for (const entry of Array.isArray(savedPlannerReports) ? savedPlannerReports : []) {
    const report = entry?.capture?.report || entry?.report;
    const readOn = entry?.capture?.readOn || entry?.readOn || null;
    if (!report || !Array.isArray(report.rows)) continue;
    const rootKw = slugify(report.keyword);
    if (rootKw && !savedByTerm.has(rootKw)) {
      savedByTerm.set(rootKw, { report, readOn, source: 'saved_planner_report' });
    }
    for (const r of report.rows) {
      const k = slugify(r.keyword);
      if (k && !savedByTerm.has(k)) {
        savedByTerm.set(k, { report, readOn, matchedRow: r, source: 'saved_planner_report' });
      }
    }
  }

  for (const bucket of buckets.values()) {
    const hit = savedByTerm.get(bucket.primaryKeyword);
    if (hit) {
      bucket.planner = normalizePlannerEvidence(bucket.primaryKeyword, hit.report, hit.readOn, hit.source);
    }
    if (trendingSnapshot && typeof trendingSnapshot === 'object') {
      const titles = Array.isArray(trendingSnapshot.titles) ? trendingSnapshot.titles : [];
      const exact = titles.includes(bucket.primaryKeyword);
      bucket.trendingMatch = {
        matched: exact,
        status: exact ? 'exact_title_match' : 'not_in_snapshot',
        topicsChecked: Number(trendingSnapshot.topicsChecked) || titles.length,
        fetchedAt: safeText(trendingSnapshot.fetchedAt, 40)
      };
    }
  }

  // Sort preliminarily by evidence density so Planner lookup budget goes to the strongest candidates first.
  const list = [...buckets.values()].map(b => ({
    ...b,
    painThemes: [...b.painThemes],
    painSites: [...b.painSites],
    distinctChannels: b.channels.size,
    channels: [...b.channels]
  }));

  list.sort((a, b) => {
    const pre = x =>
      (x.pains.length ? 25 + Math.min(15, (x.communityMentions || x.pains.length) * 3) : 0) +
      (x.videos.length ? 20 + Math.min(15, x.distinctChannels * 4 + x.videos.length) : 0) +
      (x.taxonomy.length ? 6 : 0) +
      (x.planner ? 10 : 0);
    return pre(b) - pre(a) || a.candidateKey.localeCompare(b.candidateKey);
  });

  return list;
}

/**
 * Normalizes a Keyword Planner response (google_planner_web OR google_planner API) into one uniform structure.
 */
function normalizePlannerEvidence(keyword, report, readOn = null, source = 'google_planner_web') {
  if (!report || typeof report !== 'object') return null;
  const target = slugify(keyword);
  if (report.kind === 'google_ads_historical') {
    const months = Array.isArray(report.months)
      ? report.months.map(m => ({ month: String(m.month || ''), volume: Number.isSafeInteger(m.searches) ? m.searches : null }))
      : [];
    return {
      status: report.status === 'reported' ? 'ok' : 'not_reported',
      source,
      readOn: readOn || (report.runAt ? String(report.runAt).slice(0, 10) : null),
      period: months.length >= 2 ? [months[0].month, months[months.length - 1].month] : null,
      monthlyVolume: Number.isSafeInteger(report.averageMonthly) ? report.averageMonthly : null,
      months,
      ideas: report.averageMonthly != null ? [{ keyword: target, volume: report.averageMonthly, source }] : []
    };
  }
  const rows = Array.isArray(report.rows) ? report.rows : [];
  if (!rows.length) {
    return { status: 'not_reported', source, readOn, period: report.period || null, monthlyVolume: null, months: [], ideas: [] };
  }
  // Related terms are useful ideas, never the measured volume of the requested term.
  const exact = rows.find(r => slugify(r.keyword) === target);
  const vol = Number.isSafeInteger(exact?.monthlyVolume) ? exact.monthlyVolume
    : (Number.isSafeInteger(exact?.volume) ? exact.volume : null);
  const months = Array.isArray(exact?.monthly)
    ? exact.monthly.map(m => ({ month: String(m.month || ''), volume: Number.isSafeInteger(m.volume) ? m.volume : null }))
    : [];
  const ideas = rows.slice(0, 25).map(r => ({
    keyword: lower(r.keyword, 80),
    volume: Number.isSafeInteger(r.monthlyVolume) ? r.monthlyVolume : (Number.isSafeInteger(r.volume) ? r.volume : null),
    competition: safeText(r.competitionCode || r.competition || '', 20) || null,
    source
  })).filter(r => r.keyword && !hasSecret(r.keyword));

  return {
    status: vol !== null ? 'ok' : 'not_reported',
    source,
    readOn: readOn || (report.runAt ? String(report.runAt).slice(0, 10) : null),
    period: Array.isArray(report.period) && report.period.length === 2 ? report.period.map(String) : null,
    matchedKeyword: exact ? lower(exact.keyword, 80) : null,
    monthlyVolume: vol,
    months,
    ideas
  };
}

function scoreDemand(planner) {
  if (!planner || planner.status !== 'ok') {
    return {
      score: 0,
      max: WEIGHTS.demand,
      available: false,
      summary: 'Chưa có dữ liệu Keyword Planner Mỹ (0/30 — hạ độ tin cậy).',
      reasons: ['Chưa kết nối hoặc chưa tra được Keyword Planner US cho cụm từ này.']
    };
  }
  const vol = planner.monthlyVolume;
  const reasons = [];
  let score = 0;

  if (vol !== null) {
    if (vol >= 50 && vol <= 1500) {
      score += 20;
      reasons.push(`Volume Mỹ ${vol.toLocaleString('en-US')}/tháng: rơi đúng vùng ngách đẹp (50–1.500) cho Shopify organic & SEO sớm (+20).`);
    } else if (vol > 1500 && vol <= 5000) {
      score += 15;
      reasons.push(`Volume Mỹ ${vol.toLocaleString('en-US')}/tháng: nhu cầu khá rõ nhưng cạnh tranh SEO mức trung bình (+15).`);
    } else if (vol >= 20 && vol < 50) {
      score += 10;
      reasons.push(`Volume Mỹ ${vol.toLocaleString('en-US')}/tháng: ngách siêu nhỏ, dễ SEO nhưng trần organic thấp (+10).`);
    } else if (vol > 5000) {
      score += 10;
      reasons.push(`Volume Mỹ ${vol.toLocaleString('en-US')}/tháng: cụm đại trà >5.000, khó lên top SEO nếu không đánh cụm đuôi dài (+10).`);
    } else if (vol >= 1) {
      score += 5;
      reasons.push(`Volume Mỹ ${vol}/tháng: rất mỏng, cần bám thêm cụm liên quan (+5).`);
    } else {
      reasons.push('Cụm chính báo cáo 0 lượt tìm/tháng.');
    }
  } else {
    reasons.push('Cụm chính chưa có số trung bình; chỉ xem cụm liên quan.');
  }

  // Stability over last 6 months
  const validMonths = (planner.months || []).filter(m => m.volume !== null);
  if (validMonths.length >= 6) {
    const recent6 = validMonths.slice(-6).map(m => m.volume);
    const nonZero = recent6.filter(v => v > 0).length;
    if (nonZero >= 5) {
      score += 6;
      reasons.push(`Ổn định qua ${nonZero}/6 tháng gần nhất (+6).`);
    } else if (nonZero >= 3) {
      score += 3;
      reasons.push(`Có tìm kiếm trong ${nonZero}/6 tháng gần nhất (+3).`);
    }
  } else if (validMonths.length >= 3 && validMonths.every(m => m.volume > 0)) {
    score += 3;
    reasons.push(`Đều trong ${validMonths.length} tháng có báo cáo (+3).`);
  }

  // Supporting long-tail depth
  const supporting = (planner.ideas || []).filter(i => i.volume !== null && i.volume >= 50);
  if (supporting.length >= 5) {
    score += 4;
    reasons.push(`Có ${supporting.length} cụm mở rộng ≥50 lượt/tháng để gom cụm SEO (+4).`);
  } else if (supporting.length >= 2) {
    score += 2;
    reasons.push(`Có ${supporting.length} cụm mở rộng ≥50 lượt/tháng (+2).`);
  }

  score = Math.min(WEIGHTS.demand, score);
  return {
    score,
    max: WEIGHTS.demand,
    available: true,
    monthlyVolume: vol,
    ideaCount: (planner.ideas || []).length,
    readOn: planner.readOn || null,
    summary: vol !== null
      ? `Keyword Planner US: ${vol.toLocaleString('en-US')}/tháng (${score}/${WEIGHTS.demand})`
      : `Keyword Planner US: ${(planner.ideas || []).length} gợi ý (${score}/${WEIGHTS.demand})`,
    reasons
  };
}

function scorePain(candidate) {
  const mentions = Math.max(candidate.communityMentions || 0, candidate.pains.length);
  if (!mentions) {
    return {
      score: 0,
      max: WEIGHTS.pain,
      available: false,
      summary: 'Chưa có bằng chứng nỗi đau từ diễn đàn (0/20).',
      reasons: ['Chưa khớp câu hỏi thực tế trong mẫu Stack Exchange lần này.']
    };
  }
  const reasons = [];
  let score = 0;

  if (mentions >= 5) { score += 10; reasons.push(`Khớp ${mentions} câu hỏi nỗi đau thực tế (+10).`); }
  else if (mentions >= 3) { score += 8; reasons.push(`Khớp ${mentions} câu hỏi thực tế (+8).`); }
  else if (mentions === 2) { score += 6; reasons.push('Lặp lại ở 2 câu hỏi khác nhau (+6).'); }
  else { score += 4; reasons.push('Có 1 câu hỏi khớp trong mẫu hiện tại (+4).'); }

  const siteCount = Math.max(candidate.communitySourceCount || 0, candidate.painSites.length);
  if (siteCount >= 2 || candidate.painThemes.length >= 2) {
    score += 5;
    reasons.push(`Xuất hiện trên ${Math.max(siteCount, candidate.painThemes.length)} cộng đồng/chủ đề (+5).`);
  } else {
    score += 2;
    reasons.push('Tập trung trong 1 cộng đồng (+2).');
  }

  const stated = Math.max(candidate.communityStated || 0, candidate.pains.filter(p => p.stated).length);
  const recent90 = candidate.communityRecent90 || 0;
  if (stated >= 1 && recent90 >= 1) {
    score += 5;
    reasons.push(`Có ${stated} chia sẻ trải nghiệm/ý định mua và ${recent90} bài mới trong 90 ngày (+5).`);
  } else if (stated >= 1 || recent90 >= 1) {
    score += 3;
    reasons.push(stated >= 1 ? `Có ${stated} chia sẻ trải nghiệm/mua trực tiếp (+3).` : `Có ${recent90} câu hỏi mới trong 90 ngày (+3).`);
  } else {
    score += 1;
    reasons.push('Nỗi đau hợp lệ nhưng thiếu câu hỏi mới trong 90 ngày gần nhất (+1).');
  }

  score = Math.min(WEIGHTS.pain, score);
  return {
    score,
    max: WEIGHTS.pain,
    available: true,
    mentions,
    siteCount,
    recent90,
    summary: `${mentions} nỗi đau thực tế trên ${siteCount || 1} cộng đồng (${score}/${WEIGHTS.pain})`,
    reasons
  };
}

function scoreVideo(candidate) {
  const videos = candidate.videos || [];
  if (!videos.length) {
    return {
      score: 0,
      max: WEIGHTS.video,
      available: false,
      summary: 'Chưa có bằng chứng video YouTube Shorts US (0/20).',
      reasons: ['Chưa tìm thấy video demo khớp trực tiếp trong dữ liệu YouTube Mỹ.']
    };
  }
  const reasons = [];
  let score = 0;
  const distinctChannels = Math.max(candidate.distinctChannels || 0, new Set(videos.map(v => (v.channel || v.id).toLowerCase())).size);
  const recent30d = videos.filter(v => v.recent30d).length;
  const viewsList = videos.map(v => v.views).filter(v => Number.isSafeInteger(v) && v >= 0);
  const totalViews = viewsList.reduce((a, b) => a + b, 0);
  const maxViews = viewsList.length ? Math.max(...viewsList) : 0;

  if (distinctChannels >= 4) { score += 8; reasons.push(`${distinctChannels} kênh độc lập cùng quay demo (+8).`); }
  else if (distinctChannels >= 2) { score += 6; reasons.push(`${distinctChannels} kênh độc lập đang demo sản phẩm (+6).`); }
  else { score += 3; reasons.push('Chỉ mới thấy 1 kênh quay — cẩn thận hiệu ứng một người đăng (+3).'); }

  if (recent30d >= 3) { score += 6; reasons.push(`${recent30d} video mới trong 30 ngày gần nhất (+6).`); }
  else if (recent30d >= 1) { score += 4; reasons.push(`${recent30d} video đăng trong 30 ngày gần nhất (+4).`); }
  else { score += 1; reasons.push('Video khớp chủ yếu cũ hơn 30 ngày (+1).'); }

  if (maxViews >= 50000 || totalViews >= 100000) {
    score += 6;
    reasons.push(`Tổng lượt xem công khai ${totalViews.toLocaleString('en-US')} (cao nhất ${maxViews.toLocaleString('en-US')}) (+6).`);
  } else if (totalViews >= 10000) {
    score += 4;
    reasons.push(`Tổng lượt xem công khai ${totalViews.toLocaleString('en-US')} (+4).`);
  } else if (totalViews >= 1000) {
    score += 2;
    reasons.push(`Tổng lượt xem công khai ${totalViews.toLocaleString('en-US')} (+2).`);
  } else {
    score += 1;
    reasons.push('Lượt xem công khai còn thấp hoặc chưa có thống kê (+1).');
  }

  score = Math.min(WEIGHTS.video, score);
  return {
    score,
    max: WEIGHTS.video,
    available: true,
    videoCount: videos.length,
    distinctChannels,
    recent30d,
    totalViews,
    maxViews,
    summary: `${videos.length} video YouTube US · ${distinctChannels} kênh · ${totalViews.toLocaleString('en-US')} view (${score}/${WEIGHTS.video})`,
    reasons
  };
}

function scoreTrends(candidate) {
  const tr = candidate.trends;
  if (!tr || !tr.verdict) {
    const rssHit = candidate.trendingMatch?.matched;
    return {
      score: 0,
      max: WEIGHTS.trends,
      available: false,
      rssMatched: !!rssHit,
      summary: rssHit
        ? 'Trùng Google Trending RSS hôm nay nhưng chưa gắn CSV 12 tháng (0/15).'
        : 'Chưa gắn CSV Google Trends 12 tháng (0/15).',
      reasons: [
        rssHit
          ? 'Google Trending Now RSS có cụm trùng ngắn hạn; vẫn cần thả CSV 12 tháng để chốt đà 4 tuần.'
          : 'Google Trends không có API công khai — thả tệp CSV 12 tháng ngay trên thẻ để chấm tự động 15 điểm đà 4 tuần.'
      ]
    };
  }
  const map = {
    alive: tr.us === false ? 12 : 15,
    steady: tr.us === false ? 9 : 11,
    spike: 5,
    cooling: 2,
    low_baseline: 1,
    stale: 1
  };
  const score = map[tr.verdict] ?? 0;
  const reasons = [...(Array.isArray(tr.reasons) ? tr.reasons : [])];
  const risingCount = Array.isArray(candidate.rising) ? candidate.rising.length : 0;
  if (risingCount > 0) {
    reasons.push(`Kèm ${risingCount} truy vấn Rising/Breakout để gắn vào SEO & hook.`);
  }
  return {
    score,
    max: WEIGHTS.trends,
    available: true,
    verdict: tr.verdict,
    label: tr.label || tr.verdict,
    vsPrior: tr.vsPrior ?? null,
    vsYear: tr.vsYear ?? null,
    summary: `Trends 4 tuần: ${tr.label || tr.verdict} (${score}/${WEIGHTS.trends})`,
    reasons
  };
}

function scoreOrganicFit(candidate) {
  const combined = `${candidate.primaryKeyword} ${candidate.productName}`;
  const restricted = RESTRICTED_RE.test(combined);
  // Check bulky/fragile against the shipped product keyword itself (avoid false matches like "for sofa" in description).
  const bulky = BULKY_FRAGILE_RE.test(candidate.primaryKeyword);
  const visual = VISUAL_DEMO_RE.test(combined);
  const reasons = [];
  let score = 0;

  if (restricted) {
    return {
      score: 0,
      max: WEIGHTS.organicFit,
      available: true,
      restricted: true,
      bulky,
      visual,
      summary: 'Thuộc nhóm rủi ro cổng thanh toán / chính sách Shopify (0/15).',
      reasons: ['Phát hiện từ khóa nhạy cảm về sức khỏe, điện tử, pin hoặc thương hiệu — khuyến nghị loại khỏi phễu organic giai đoạn đầu.']
    };
  }

  if (visual) {
    score += 6;
    reasons.push('Dạng sản phẩm dễ quay cảnh trước–sau thấy kết quả trong 3 giây đầu (+6).');
  } else {
    score += 3;
    reasons.push('Có thể demo thực tế nhưng cần kịch bản rõ hơn để giữ người xem 3 giây đầu (+3).');
  }

  if (!bulky) {
    score += 5;
    reasons.push('Không thuộc nhóm rủi ro thanh toán, dễ vỡ hay cồng kềnh khó ship Mỹ (+5).');
  } else {
    score += 2;
    reasons.push('Cảnh báo hàng có thể nặng/dễ vỡ — cần kiểm tra phí ship & tỷ lệ vỡ hỏng (+2).');
  }

  const price = candidate.priceUsd;
  if (Number.isFinite(price) && price > 0) {
    if (price >= 19 && price <= 59) {
      score += 4;
      reasons.push(`Giá bán thử $${price.toFixed(2)} nằm vùng mua bốc đồng đẹp cho organic ($19–$59) (+4).`);
    } else if ((price >= 12 && price < 19) || (price > 59 && price <= 89)) {
      score += 2;
      reasons.push(`Giá bán thử $${price.toFixed(2)} dùng được nhưng cần chú ý biên lãi hoặc sức thuyết phục (+2).`);
    } else {
      reasons.push(`Giá bán thử $${price.toFixed(2)} ngoài khung tối ưu organic (<$12 khó có lãi, >$90 khó chốt đơn traffic lạnh) (+0).`);
    }
  } else {
    score += 2;
    reasons.push('Chưa nhập giá bán lẻ Mỹ dự kiến — tạm chấm trung bình (+2); nhập giá trên thẻ để chốt biên.');
  }

  score = Math.min(WEIGHTS.organicFit, score);
  return {
    score,
    max: WEIGHTS.organicFit,
    available: true,
    restricted: false,
    bulky,
    visual,
    summary: `Hợp Shopify organic giai đoạn đầu (${score}/${WEIGHTS.organicFit})`,
    reasons
  };
}

function buildInsights(candidate, breakdown, verdict, marketGap) {
  const cluster = candidate.cluster || matchCluster(candidate.primaryKeyword);
  const priceBand = cluster?.priceBand || [20, 42];
  const whyTest = [];
  const risks = [];

  if (breakdown.demand.available && breakdown.demand.score >= 15) {
    whyTest.push(breakdown.demand.summary + ' — có nhu cầu tìm kiếm thật tại Mỹ để làm SEO & nội dung.');
  }
  if (breakdown.pain.available) {
    whyTest.push(`Có ${breakdown.pain.mentions} câu hỏi nỗi đau thật trên Stack Exchange (${candidate.painSites.join(', ') || 'diễn đàn'}) — làm hook đánh thẳng vấn đề thay vì bán tính năng.`);
  }
  if (breakdown.video.available) {
    whyTest.push(`Đã có ${breakdown.video.distinctChannels} kênh YouTube US quay demo (${breakdown.video.totalViews.toLocaleString('en-US')} lượt xem công khai), chứng minh định dạng video ngắn thu hút được sự chú ý.`);
  }
  if (breakdown.trends.available && ['alive', 'steady'].includes(breakdown.trends.verdict)) {
    whyTest.push(`Đà 4 tuần Google Trends ở trạng thái “${breakdown.trends.label}”, không phải trend đã nguội.`);
  }
  if (breakdown.organicFit.visual && !breakdown.organicFit.restricted) {
    whyTest.push('Sản phẩm vật lý nhìn rõ kết quả trước–sau trong 3 giây, phù hợp quay mẫu thật cho Reels, TikTok traffic free và YouTube Shorts.');
  }
  if (!whyTest.length) {
    whyTest.push('Sản phẩm nằm trong nhóm ngành gọn nhẹ, cần bổ sung thêm dữ liệu nhu cầu Mỹ trước khi đặt mẫu.');
  }

  // Risks
  if (!breakdown.demand.available) {
    risks.push('Thiếu dữ liệu Keyword Planner US (0/30 điểm) — chưa xác minh được bao nhiêu người Mỹ thực sự tìm mua mỗi tháng.');
  } else if (breakdown.demand.monthlyVolume > 5000) {
    risks.push('Từ khóa chính quá rộng (>5.000/tháng) — trang Shopify mới khó tranh top nếu không nhắm cụm đuôi dài 3–5 từ.');
  }
  if (!breakdown.trends.available) {
    risks.push('Chưa có CSV Google Trends 12 tháng (0/15 điểm) — chưa loại trừ rủi ro qua đỉnh mùa hoặc cú nổ ngắn hạn.');
  } else if (['cooling', 'spike'].includes(breakdown.trends.verdict)) {
    risks.push(`Đà Google Trends cảnh báo “${breakdown.trends.label}” — không nên ôm tồn kho hay dồn ngân sách quảng cáo.`);
  }
  if (!breakdown.video.available) {
    risks.push('Chưa thấy video demo trên YouTube US — cần kiểm tra lại cách quay để chắc sản phẩm đủ bắt mắt trong 3 giây.');
  } else if (breakdown.video.distinctChannels <= 1) {
    risks.push('Chỉ mới thấy 1 kênh quay video khớp — rủi ro lệ thuộc phong cách 1 creator thay vì nhu cầu rộng.');
  }
  if (!breakdown.pain.available) {
    risks.push('Chưa khớp câu hỏi nỗi đau trên diễn đàn — cần đọc thêm bình luận 1–3 sao trên Amazon/YouTube để lấy ngôn ngữ khách Mỹ.');
  }
  if (breakdown.organicFit.bulky) {
    risks.push('Sản phẩm có thể cồng kềnh/dễ vỡ — cần báo giá vận chuyển thực tế tới US ZIP trước khi chốt giá bán.');
  }
  if (breakdown.organicFit.restricted) {
    risks.push('Chạm nhóm rủi ro cổng thanh toán hoặc bản quyền — khuyến nghị bỏ qua.');
  }

  const stopConditions = [
    'Đăng tối thiểu 10 clip mẫu thật (đổi 3 góc hook) qua Reels, TikTok và Shorts: nếu tỷ lệ bấm link hồ sơ < 1,5% hoặc giữ chân 3 giây đầu < 25% → đổi góc hoặc dừng.',
    'Khi trang sản phẩm đạt 150 phiên truy cập organic đúng từ khóa/video nhưng 0 lượt thêm giỏ hàng → kiểm lại giá, ảnh thật và ưu đãi trước khi nhập thêm hàng.',
    'Dừng nếu vốn hàng gồm vận chuyển và thuế vượt 35% giá bán tại bất kỳ ZIP nào đã kiểm tra.'
  ];

  // Marketing Insights ("eyes marketing inside")
  const customerPains = candidate.pains.slice(0, 5).map(p => ({
    quote: p.title,
    angleNote: p.note,
    source: p.site ? `${p.site}.stackexchange.com` : 'community',
    url: p.url,
    date: p.createdAt
  }));

  const demoCue = cluster?.demoCue || `Đặt ${candidate.primaryKeyword} cạnh cách làm cũ, quay cận cảnh 10 giây xử lý vấn đề không cắt ghép.`;
  const oldWay = cluster?.oldWay || 'cách xử lý thủ công hay bị rối, tốn thời gian';
  const buyerTrigger = cluster?.buyerTrigger || `Khách Mỹ gặp tình huống bực mình lặp lại hằng ngày liên quan tới “${candidate.primaryKeyword}” và muốn giải pháp gọn ngay không phải sửa nhà.`;

  const visualHooks = [
    {
      type: 'Nỗi đau 3 giây đầu',
      hookEn: `Stop struggling with ${oldWay.toLowerCase()} — watch this 5-second fix.`,
      sceneVi: demoCue
    },
    {
      type: 'So sánh trực diện (Old vs New)',
      hookEn: `I tested "${candidate.primaryKeyword}" against what I used before — here is the real difference.`,
      sceneVi: 'Chia đôi khung hình (trước/sau hoặc cách cũ/mẫu thật), chỉ quay đúng 1 thao tác chứng minh độ tiện.'
    },
    {
      type: 'Bắt lỗi / Phản biện thật',
      hookEn: `Before you buy a ${candidate.primaryKeyword}, check these 2 things first.`,
      sceneVi: 'Cầm mẫu thật chỉ thẳng kích thước, chất liệu và 1 điểm hạn chế thật để tăng độ tin cậy khi kéo traffic sang Shopify.'
    }
  ];

  // Channel priority adapts to real evidence balance!
  const strongVideo = breakdown.video.available && breakdown.video.score >= 10;
  const strongSearch = breakdown.demand.available && breakdown.demand.score >= 15;
  const channelPriority = strongVideo && !strongSearch
    ? [
        { rank: 1, channel: 'Facebook Reels', why: 'Tệp gia đình/nhà cửa Mỹ độ tuổi 28–55 phản hồi rất tốt với video demo gọn gàng, tỷ lệ mua Shopify cao hơn.' },
        { rank: 2, channel: 'TikTok traffic free', why: 'Tốc độ test hook nhanh nhất để tìm góc quay 3 giây đầu có tỷ lệ giữ chân cao.' },
        { rank: 3, channel: 'YouTube Shorts', why: `Đã có ${breakdown.video.distinctChannels} kênh US chứng minh tệp người xem YouTube quan tâm dạng demo này.` },
        { rank: 4, channel: 'SEO Website (Shopify)', why: 'Dựng sẵn trang sản phẩm + 1 bài hướng dẫn để hứng người tìm tên sản phẩm sau khi xem video; đẩy mạnh SEO sau khi có số Keyword Planner.' }
      ]
    : strongSearch
    ? [
        { rank: 1, channel: 'SEO Website (Shopify)', why: `Volume Mỹ ${breakdown.demand.monthlyVolume?.toLocaleString('en-US') ?? 'đã có'}/tháng — dựng ngay trang sản phẩm chuẩn cụm từ khóa + bài blog giải quyết nỗi đau để lấy traffic mua chủ động bền vững.` },
        { rank: 2, channel: 'Facebook Reels', why: 'Tái sử dụng clip demo mẫu thật để kéo thêm lượt tìm kiếm thương hiệu và đơn sớm trong lúc chờ SEO lên top.' },
        { rank: 3, channel: 'YouTube Shorts', why: 'Video YouTube sống lâu theo tìm kiếm, bổ trợ trực tiếp cho bài blog & trang sản phẩm Shopify.' },
        { rank: 4, channel: 'TikTok traffic free', why: 'Dùng để thử nghiệm nhanh 3 góc hook và đọc bình luận phản đối từ người mua Mỹ.' }
      ]
    : [
        { rank: 1, channel: 'TikTok traffic free', why: 'Test nhanh phản ứng thị trường bằng 4 clip mẫu thật với chi phí 0đ trước khi đổ công làm SEO sâu.' },
        { rank: 2, channel: 'Facebook Reels', why: 'Đăng chéo cùng batch clip (khác UTM) để so tỷ lệ bấm link của tệp khách mua nhà cửa/thú cưng Mỹ.' },
        { rank: 3, channel: 'YouTube Shorts', why: 'Tận dụng tìm kiếm dài hạn trên YouTube với tiêu đề chứa đúng cụm từ khóa tiếng Anh.' },
        { rank: 4, channel: 'SEO Website (Shopify)', why: 'Hoàn thiện trang đích chuẩn SEO + FAQ để đón toàn bộ traffic free từ 3 kênh video.' }
      ];

  // Competitor video angle analysis
  const videoTitles = (candidate.videos || []).map(v => v.title).filter(Boolean);
  const aestheticCount = videoTitles.filter(t => /\b(?:amazon|finds?|must have|aesthetic|unboxing|viral|haul)\b/i.test(t)).length;
  const howtoCount = videoTitles.filter(t => /\b(?:how to|fix|clean|organize|vs|review|test|hack)\b/i.test(t)).length;
  let competitorVideoGap;
  if (!videoTitles.length) {
    competitorVideoGap = 'Chưa có video đối thủ trong mẫu YouTube 30 ngày — lợi thế ít trùng lặp góc quay, nhưng cần tự kiểm chứng sức hút hình ảnh bằng 3 clip thử.';
  } else if (aestheticCount >= howtoCount) {
    competitorVideoGap = `${aestheticCount}/${videoTitles.length} video đang quay kiểu “Amazon finds / aesthetic unboxing” chung chung. Kẽ hở rõ nhất: quay góc giải quyết đúng nỗi đau thực tế + đo kích thước thật + nêu rõ ai KHÔNG nên mua.`;
  } else {
    competitorVideoGap = `Đối thủ đã có ${howtoCount}/${videoTitles.length} video hướng dẫn/review. Kẽ hở để thắng: rút gọn cảnh chứng minh trước–sau vào 3 giây đầu và trả lời thẳng thắc mắc về độ bền/kích thước ngay trong clip.`;
  }

  // SEO cluster
  const plannerIdeas = (candidate.planner?.ideas || []).slice(0, 10);
  const risingTerms = (candidate.rising || []).slice(0, 6).map(r => r.query);
  const supportingKeywords = plannerIdeas.length
    ? plannerIdeas.map(i => ({ keyword: i.keyword, volume: i.volume, source: i.source }))
    : [
        { keyword: candidate.primaryKeyword, volume: null, source: 'seed' },
        { keyword: `best ${candidate.primaryKeyword}`, volume: null, source: 'seed_longtail' },
        { keyword: `how to use ${candidate.primaryKeyword}`, volume: null, source: 'seed_longtail' },
        ...risingTerms.map(q => ({ keyword: q, volume: null, source: 'trends_rising' }))
      ];

  const organicBriefSeed = {
    product: candidate.primaryKeyword,
    primaryKeyword: candidate.primaryKeyword,
    primaryVolume: candidate.planner?.monthlyVolume ?? null,
    keywords: supportingKeywords.slice(0, 20),
    plannerPeriod: candidate.planner?.period ?? null,
    readOn: candidate.planner?.readOn ?? null,
    audience: buyerTrigger,
    pains: customerPains.length
      ? customerPains.map(p => p.quote + (p.angleNote ? ' — ' + p.angleNote : ''))
      : [buyerTrigger],
    demo: demoCue,
    oldWay,
    price: candidate.priceUsd ?? priceBand[0],
    trends: candidate.trends || null,
    rising: candidate.rising || []
  };

  const summary = marketGap.next;
  if (candidate.review?.problem) {
    organicBriefSeed.audience = candidate.review.segment || buyerTrigger;
    organicBriefSeed.pains = [candidate.review.problem, ...candidate.review.complaints.map(x => x.note)];
  }

  return {
    evaluation: {
      verdict,
      verdictLabel: VERDICT_LABELS[verdict],
      summary,
      whyTest,
      risks,
      stopConditions,
      suggestedPriceBandUsd: {
        min: priceBand[0],
        max: priceBand[1],
        note: 'Khung giá bán lẻ Mỹ tham khảo cho kênh organic; cần đối chiếu báo giá vốn + ship thực tế.'
      }
    },
    marketingInsights: {
      buyerTrigger,
      customerPains,
      visualHooks,
      channelPriority,
      seoCluster: {
        primaryKeyword: candidate.primaryKeyword,
        supportingKeywords: supportingKeywords.slice(0, 12),
        hasMeasuredVolume: !!candidate.planner && candidate.planner.status === 'ok'
      },
      competitorVideoGap,
      topVideos: (candidate.videos || []).slice(0, 4).map(v => ({
        title: v.title,
        channel: v.channel,
        views: v.views,
        url: v.url,
        publishedAt: v.publishedAt
      }))
    },
    organicBriefSeed
  };
}

/**
 * Scores a single merged candidate and builds the full UI/API/MCP product card.
 */
function scoreCandidate(candidate, rank = 1, today = new Date().toISOString().slice(0, 10)) {
  const review = Gap.normalizeReview(candidate.review ?? {}, today, hasSecret);
  candidate = { ...candidate, review };
  const demand = scoreDemand(candidate.planner);
  const pain = scorePain(candidate);
  const video = scoreVideo(candidate);
  const trends = scoreTrends(candidate);
  const organicFit = scoreOrganicFit(candidate);

  const breakdown = { demand, pain, video, trends, organicFit };
  const score = Math.max(0, Math.min(100,
    demand.score + pain.score + video.score + trends.score + organicFit.score
  ));

  const externalPillars = [demand.available, pain.available, video.available, trends.available].filter(Boolean).length;
  const confidence = externalPillars >= 3 && demand.available
    ? 'high'
    : externalPillars >= 2
      ? 'medium'
      : 'low';

  const marketGap = Gap.assess(candidate, organicFit.restricted, today);
  const verdict = marketGap.status === 'reject' ? 'skip'
    : marketGap.status === 'eligible' ? 'test_now'
    : !candidate.trends ? 'need_demand' : 'check_more';
  const { evaluation, marketingInsights, organicBriefSeed } = buildInsights(candidate, breakdown, verdict, marketGap);

  const evidenceLinks = [
    ...review.complaints.map(x => ({ kind: 'complaint', label: 'Phản ánh US', title: x.note, url: x.url })),
    ...candidate.pains.slice(0, 4).filter(p => p.url).map(p => ({ kind: 'community', label: p.site || 'Stack Exchange', title: p.title, url: p.url })),
    ...(candidate.videos || []).slice(0, 4).filter(v => v.url).map(v => ({ kind: 'youtube', label: v.channel || 'YouTube US', title: v.title, url: v.url })),
    ...(candidate.radarBonus || []).slice(0, 2).filter(r => r.url).map(r => ({ kind: r.source, label: r.source, title: r.title, url: r.url }))
  ];

  return {
    schema: SCHEMA,
    reviewRevision: 0,
    rank,
    candidateKey: candidate.candidateKey,
    productName: candidate.productName,
    primaryKeyword: candidate.primaryKeyword,
    sector: candidate.sector,
    sectorLabel: SECTOR_LABELS[candidate.sector] || SECTOR_LABELS.general,
    score,
    maxScore: 100,
    scoreLabel: 'Điểm tín hiệu nghiên cứu',
    marketGap,
    confidence,
    confidenceLabel: CONFIDENCE_LABELS[confidence],
    verdict,
    verdictLabel: VERDICT_LABELS[verdict],
    priceUsd: candidate.priceUsd ?? null,
    breakdown,
    evaluation,
    marketingInsights,
    organicBriefSeed,
    evidenceLinks,
    // Keep raw normalized signals so recomputeCard can re-score deterministically when Trends CSV or price is attached.
    signals: {
      review,
      planner: candidate.planner || null,
      trends: candidate.trends || null,
      rising: Array.isArray(candidate.rising) ? candidate.rising : [],
      trendingMatch: candidate.trendingMatch || null,
      pains: candidate.pains || [],
      painThemes: candidate.painThemes || [],
      painSites: candidate.painSites || [],
      communityMentions: candidate.communityMentions || 0,
      communityRecent90: candidate.communityRecent90 || 0,
      communityStated: candidate.communityStated || 0,
      communitySourceCount: candidate.communitySourceCount || 0,
      videos: candidate.videos || [],
      distinctChannels: candidate.distinctChannels || 0,
      taxonomy: candidate.taxonomy || [],
      radarBonus: candidate.radarBonus || []
    },
    agentInsight: candidate.agentInsight || null
  };
}

/**
 * Ranks a list of extracted candidates, returning top N full scored cards.
 */
function compareCards(a, b) {
  const order = { eligible: 0, pending: 1, reject: 2 };
  const problems = c => c.signals.review.complaints.length + c.signals.pains.length;
  return order[a.marketGap.status] - order[b.marketGap.status] ||
    (b.marketGap.score ?? 0) - (a.marketGap.score ?? 0) ||
    Number(!!problems(b)) - Number(!!problems(a)) ||
    b.score - a.score || problems(b) - problems(a) || a.candidateKey.localeCompare(b.candidateKey);
}

function rankCandidates(candidates, { limit = 10, today } = {}) {
  const scored = (Array.isArray(candidates) ? candidates : []).map(c => scoreCandidate(c, 0, today));
  return scored.sort(compareCards).slice(0, Math.max(1, Math.min(20, limit))).map((card, i) => ({ ...card, rank: i + 1 }));
}

/**
 * Re-scores an existing stored card after attaching Trends CSV, Rising queries, retail price, Keyword Planner, or Muse insight.
 */
function recomputeCard(card, updates = {}, today) {
  if (!card || typeof card !== 'object' || !card.signals) throw Error('invalid_card');
  const cluster = matchCluster(card.primaryKeyword);
  const priceUsd = updates.priceUsd !== undefined
    ? (Number.isFinite(Number(updates.priceUsd)) && Number(updates.priceUsd) > 0 && Number(updates.priceUsd) < 10000
      ? Math.round(Number(updates.priceUsd) * 100) / 100 : null)
    : card.priceUsd;
  const merged = {
    candidateKey: card.candidateKey,
    productName: card.productName,
    primaryKeyword: card.primaryKeyword,
    sector: card.sector,
    cluster,
    ...card.signals,
    review: updates.review ?? card.signals.review,
    planner: updates.planner !== undefined ? updates.planner : card.signals.planner,
    trends: updates.trends !== undefined ? updates.trends : card.signals.trends,
    rising: updates.rising !== undefined ? updates.rising : card.signals.rising,
    priceUsd,
    agentInsight: updates.agentInsight !== undefined ? updates.agentInsight : card.agentInsight
  };
  const next = scoreCandidate(merged, card.rank || 1, today);
  if (card.problemId) next.problemId = card.problemId;
  next.reviewRevision = card.reviewRevision ?? 0;
  if (card.opportunityId) next.opportunityId = card.opportunityId;
  return next;
}

/**
 * Validates and sanitizes Muse Spark / AI agent marketing insight writeback.
 */
function normalizeAgentInsight(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('invalid_agent_insight');
  const checkStr = (val, max, field) => {
    if (val === undefined || val === null || val === '') return '';
    if (typeof val !== 'string') throw Error('invalid_' + field);
    const cleaned = clean(val, max);
    if (hasSecret(cleaned)) throw Error('sensitive_data');
    return cleaned;
  };
  const checkList = (arr, maxItems, maxLen, field) => {
    if (arr === undefined || arr === null) return [];
    if (!Array.isArray(arr)) throw Error('invalid_' + field);
    return arr.slice(0, maxItems).map(item => checkStr(String(item), maxLen, field)).filter(Boolean);
  };

  const agentName = checkStr(raw.agentName || 'Muse Spark', 60, 'agentName') || 'Muse Spark';
  const executiveTake = checkStr(raw.executiveTake, 600, 'executiveTake');
  const painAngle = checkStr(raw.painAngle, 500, 'painAngle');
  const hooks = checkList(raw.hooks, 6, 220, 'hooks');
  const objections = checkList(raw.objections, 6, 240, 'objections');
  const nextActions = checkList(raw.nextActions, 6, 220, 'nextActions');
  const scripts = (Array.isArray(raw.scripts) ? raw.scripts : []).slice(0, 4).map(s => {
    if (!s || typeof s !== 'object') return null;
    const channel = checkStr(s.channel || 'Reels/TikTok/Shorts', 40, 'script_channel');
    const title = checkStr(s.title, 120, 'script_title');
    const hook = checkStr(s.hook, 240, 'script_hook');
    const body = checkStr(s.body, 600, 'script_body');
    const cta = checkStr(s.cta, 200, 'script_cta');
    if (!hook && !body) return null;
    return { channel, title, hook, body, cta };
  }).filter(Boolean);

  if (!executiveTake && !painAngle && !hooks.length && !scripts.length) {
    throw Error('empty_agent_insight');
  }

  return {
    agentName,
    updatedAt: new Date().toISOString(),
    executiveTake,
    painAngle,
    hooks,
    scripts,
    objections,
    nextActions
  };
}

function googleTrendsUrls(keyword) {
  const q = cleanSeedKeyword(keyword) || lower(keyword, 80);
  const make = (gprop, date = 'today 12-m') => {
    const u = new URL('https://trends.google.com/trends/explore');
    u.searchParams.set('date', date);
    u.searchParams.set('geo', 'US');
    u.searchParams.set('hl', 'en');
    if (gprop) u.searchParams.set('gprop', gprop);
    if (q) u.searchParams.set('q', q);
    return u.href;
  };
  return {
    web12m: make(''),
    shopping12m: make('froogle'),
    shopping90dRising: make('froogle', 'today 3-m'),
    youtube12m: make('youtube')
  };
}

const api = Object.freeze({
  SCHEMA,
  WEIGHTS,
  VERDICT_LABELS,
  CONFIDENCE_LABELS,
  SECTOR_LABELS,
  hasSecret,
  cleanSeedKeyword,
  matchCluster,
  extractCandidates,
  normalizePlannerEvidence,
  scoreCandidate,
  compareCards,
  rankCandidates,
  recomputeCard,
  normalizeAgentInsight,
  googleTrendsUrls
});

if (typeof module !== 'undefined') module.exports = api;
else root.OneLabAutopilot = api;
})(globalThis);

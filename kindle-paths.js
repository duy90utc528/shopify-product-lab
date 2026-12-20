// Evidence of navigable links is distinct from evidence of actual visits or orders.
(function () {
'use strict';
const mechanisms = {
  club:'Lớp học / câu lạc bộ', review:'Bài đánh giá', list:'Danh sách tuyển chọn', sample:'Đọc / nghe thử',
  series:'Tác giả / bộ sách', deal:'Tin giảm giá', resource:'Tài liệu hướng dẫn', social:'Cộng đồng / video',
  search:'Tìm kiếm trên Amazon', suggested:'Amazon đề xuất', sponsored:'Vị trí tài trợ trên Amazon', other:'Chưa phân loại'
};
const proofs = { href:'Đã đối chiếu link trên trang', html:'Đọc từ HTML nguồn', description:'URL trong mô tả video', report:'Báo cáo cần đối chiếu',
  reader:'Độc giả tự kể', mention:'Chỉ nhắc tên sách' };
const statuses = { direct:'Đúng ASIN Kindle Mỹ', via:'Qua trang trung gian', short:'Chưa mở link rút gọn',
  different:'ASIN khác', store:'Trang Amazon khác', unknown:'Chưa nối đến sách', internal:'Bên trong Amazon',
  report:'Cần xác minh nguồn', reader:'Lời kể của độc giả', mention:'Chỉ nhắc tên sách' };
const plays = {
  club:'Tìm nhóm đang dùng sách trong buổi sinh hoạt. Đề xuất một buổi đọc thử miễn phí kèm bài tập và đáp án cho người điều phối. Xin phép đặt link bên cạnh tài liệu.',
  review:'Tìm người đã đánh giá đúng thể loại. Kiểm tra chính sách nhận sách, phí và AI. Đề xuất bản đọc thử để họ tự quyết định có giới thiệu hay không.',
  list:'Đọc tiêu chí của danh sách tuyển chọn. Soạn một đoạn nêu độc giả phù hợp, điểm khác biệt và đường dẫn đọc thử để đề xuất khi họ nhận bài miễn phí.',
  sample:'Cho độc giả trải nghiệm một phần độc lập. Nêu rõ phần tiếp theo giải quyết nhu cầu gì rồi thử một lời mời xem bản Kindle.',
  series:'Tạo trang giới thiệu tác giả và thứ tự đọc. Đặt một lựa chọn đọc thử kèm đường dẫn đúng ấn bản ở mỗi tựa.',
  deal:'Kiểm tra nơi có mục thông báo ưu đãi miễn phí và quy định tự giới thiệu. Chỉ ghi giá và thời hạn đã xác minh.',
  resource:'Tìm nơi đã phát hướng dẫn cho người mới. Cung cấp một trang thực hành miễn phí, xin phép gắn đường dẫn đến hướng dẫn đầy đủ.',
  social:'Tìm chủ kênh có độc giả đặt câu hỏi cụ thể. Soạn phần trả lời hữu ích, kiểm tra phí và xin phép trước khi dẫn tới mẫu.',
  search:'Ghi lại từ khóa, thời điểm và vị trí tự nhiên. Kiểm tra tiêu đề và trang đọc thử có trả lời đúng truy vấn.',
  suggested:'Ghi nhận sách xuất phát và tên mục đề xuất. Lặp lại ở phiên khác trước khi đánh giá mức độ xuất hiện.',
  sponsored:'Tách quảng cáo khỏi kênh miễn phí. Kiểm tra xem chủ đề đó có bài giới thiệu độc lập nào phù hợp.',
  other:'Xác minh người quản lý trang, nhu cầu độc giả, lý do họ đặt link và điều kiện hợp tác miễn phí.'
};
const shortHosts = new Set(['amzn.to','a.co','amzn.com','geni.us','bit.ly','books2read.com','booklinker.com','mybook.to','t.co','tinyurl.com']);
const internal = ['search','suggested','sponsored'];
const host = u => u.hostname.replace(/^www\./,'');
const isAmazon = u => /(^|\.)amazon\.com$/.test(u.hostname);
const product = u => ['amazon.com','m.amazon.com','smile.amazon.com'].includes(host(u)) &&
  u.pathname.match(/^\/(?:[^/]+\/)?(?:dp|gp\/product|gp\/aw\/d)\/([a-z0-9]{10})(?:\/|$)/i)?.[1]?.toUpperCase();
function canonical(value) {
  const u = new URL(value);
  if (u.protocol !== 'https:' || u.username || u.password || u.port || !u.hostname.includes('.'))
    throw Error('Cần URL công khai dùng HTTPS.');
  u.hash = '';
  for (const key of [...u.searchParams.keys()]) {
    if (/^(utm_.*|fbclid|gclid|eventOrigin|ref_|qid|sr|tag|dib|dib_tag|linkCode|linkId|_encoding)$/i.test(key)) u.searchParams.delete(key);
    if (/token|password|secret|key|signature|auth|session|email/i.test(key)) throw Error('Bỏ thông tin riêng khỏi URL.');
  }
  const id = product(u);
  if (id) return 'https://www.amazon.com/dp/' + id;
  u.searchParams.sort();
  return u.href;
}
function targetType(target,asin) {
  const u = new URL(target);
  const id = product(u);
  if (id) return id === asin ? 'direct' : 'different';
  if (isAmazon(u)) return 'store';
  if (shortHosts.has(host(u))) return 'short';
  return 'unknown';
}
function normalize(row,today,validators) {
  const {asinOf,day,link,str} = validators;
  const proof = row.proof || 'report', method = row.method || 'other';
  if (typeof proof !== 'string' || !Object.hasOwn(proofs,proof) || typeof method !== 'string' || !Object.hasOwn(mechanisms,method))
    throw Error('Kiểm tra loại bằng chứng và cách tiếp cận độc giả.');
  const source = canonical(link(row.source));
  const target = row.target ? canonical(link(row.target)) : null;
  if (source === target) throw Error('Trang nguồn trùng trang đích.');
  if (['reader','mention'].includes(proof) ? target : !target)
    throw Error('Link cần trang đích. Ghi lời kể hoặc nhắc tên riêng, không kèm link đích.');
  const asin = asinOf(row.asin || (target && product(new URL(target))));
  if (internal.includes(method) && !isAmazon(new URL(source))) throw Error('Vị trí trên Amazon cần URL trang nguồn Amazon.');
  const out = { asin,source,target,proof,method,checked:day(row.checked,today),
    channel:str(row.channel || host(new URL(source)),180) };
  if (row.published) out.published = day(row.published,out.checked);
  if (row.note) out.note = str(row.note,700);
  if (row.need) out.need = str(row.need,300);
  if (!out.note && !target) throw Error('Cần ghi nội dung được nhắc tới hoặc lời kể của độc giả.');
  return out;
}
function mergeEdges(edges) {
  const unique = new Map();
  for (const edge of edges) {
    const key = JSON.stringify([edge.asin,edge.source,edge.target,edge.target ? 'link' : edge.proof]);
    const prev = unique.get(key);
    const quality = e => e.proof === 'report' ? 0 : ['html','description'].includes(e.proof) ? 1 : 2;
    if (!prev || quality(edge) > quality(prev) || (quality(edge) === quality(prev) && edge.checked >= prev.checked))
      unique.set(key,edge);
  }
  return [...unique.values()];
}
function classify(e) {
  if (!e.target) return e.proof;
  if (e.proof === 'report') return 'report';
  const type = targetType(e.target,e.asin);
  return type === 'direct' && isAmazon(new URL(e.source)) ? 'internal' : type;
}
function analyze(asin,title,edges) {
  const paths = edges.map(e => ({ ...e, status:classify(e) }));
  const known = new Map();
  for (const e of paths) if (e.status === 'direct') known.set(e.source,[e.source,e.target]);
  // Only join witnessed links within one ASIN. Never infer a redirect or cross an Amazon product.
  for (let n=0;n<3;n++) {
    const prior = new Map(known);
    for (const e of paths) {
      if (e.status !== 'unknown' || isAmazon(new URL(e.source))) continue;
      const tail = prior.get(e.target);
      if (!tail || tail.includes(e.source)) continue;
      e.status = 'via';
      e.via = tail;
      if (!known.has(e.source)) known.set(e.source,[e.source,...tail]);
    }
    if (known.size === prior.size) break;
  }
  const count = status => new Set(paths.filter(e => e.status === status).map(e => e.source)).size;
  const hosts = [...new Set(paths.filter(e => e.status === 'direct').map(e => host(new URL(e.source))))];
  const methods = [...new Set(paths.filter(e => ['direct','via','internal','reader'].includes(e.status)).map(e => e.method))];
  const search = '"' + title.split(':')[0].slice(0,120) + '"';
  const queries = [
    ['URL /dp/', '"amazon.com/dp/' + asin + '" -site:amazon.com'],
    ['URL /gp/product/', '"amazon.com/gp/product/' + asin + '" -site:amazon.com'],
    ['Mã ASIN','"' + asin + '" -site:amazon.com'],
    ['Nhóm đọc',search + ' ("book club" OR "reading group" OR "syllabus")'],
    ['Blog & bản tin',search + ' ("review copy" OR "newsletter" OR "reading list")'],
    ['Lý do mua',search + ' ("I bought" OR "I found" OR "picked it up") site:reddit.com']
  ];
  return { direct:count('direct'),hosts,via:count('via'),reader:count('reader'),internal:count('internal'),
    paths,queries,tests:methods.map(method => ({method,action:plays[method]})) };
}
function describe(e) {
  return [mechanisms[e.method],statuses[e.status],proofs[e.proof],e.checked,e.channel,e.source,
    ...(e.via || [e.target]),e.need,e.note].filter(Boolean).join(' · ');
}
function summary(p) {
  return p.direct + ' trang trỏ đúng ASIN trên ' + p.hosts.length + ' tên miền · ' + p.via + ' trang dẫn qua trung gian · ' +
    p.internal + ' vị trí nội bộ · ' + p.reader + ' nguồn có lời kể.';
}
function brief(p) {
  return [summary(p),...p.paths.map(e => '- ' + describe(e)),
    ...p.tests.map(t => '- Giả thuyết nên thử · ' + t.action),
    ...(!p.direct ? ['- Tìm nguồn bên ngoài bằng ' + p.queries.slice(0,3).map(q => q[1]).join(' hoặc ')] : [])];
}
function fromCSV(cols,records) {
  const headers = cols.map(c => c.trim().toLowerCase());
  const find = (...names) => headers.findIndex(h => names.includes(h));
  const src = find('source','source url','referring page url','referring page','source page url');
  const dest = find('target','target url','destination url');
  if (src < 0 || dest < 0) return null;
  if (!records.length) throw Error('CSV chưa có backlink.');
  return { paths:records.map((row,i) => {
    if (row.length !== cols.length) throw Error('Sai số cột backlink ở dòng ' + (i+2));
    const read = (...names) => row[find(...names)]?.trim() || undefined;
    const checked = read('checked','last check','last seen','last seen date');
    if (!checked) throw Error('Cần cột checked hoặc Last seen để ghi ngày kiểm tra nguồn.');
    return { asin:read('asin'), source:row[src].trim(), target:row[dest].trim(), checked:checked.slice(0,10),
      proof:'report', method:read('method'),channel:read('channel'), note:read('note') };
  }) };
}
function destinations(text) {
  const links = new Set();
  for (const raw of text.match(/https:\/\/[^\s<>"']+/gi) || []) {
    try {
      const url = canonical(raw.replace(/[.,;!)\]]+$/,''));
      if (targetType(url,'') !== 'unknown') links.add(url);
    } catch { /* Omit private or malformed links. */ }
  }
  return [...links].slice(0,40);
}
const api = { proofs, mechanisms, statuses, normalize, mergeEdges, analyze, canonical, targetType, fromCSV, destinations, describe, summary, brief };
if (typeof module !== 'undefined') module.exports = api;
else globalThis.KindlePaths = api;
})();

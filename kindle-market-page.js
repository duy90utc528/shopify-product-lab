(function () {
'use strict';
const M = globalThis.KindleMarket;
const P = globalThis.KindlePaths;
const $ = id => document.getElementById(id);
const el = (tag,text,cls) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const button = (label,click,pressed) => {
  const b = el('button',label);
  b.type = 'button';
  b.onclick = click;
  if (pressed != null) b.setAttribute('aria-pressed',String(pressed));
  return b;
};
const link = (text,url) => {
  const a = el('a',text);
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
};
const usd = price => price == null ? '—' : '$' + price.toFixed(2);
const rank = n => n == null ? '—' : '#' + n.toLocaleString('en-US');
const meta = text => el('p',text,'meta');
const section = (cls='record') => el('div',null,cls);
const short = title => title.length > 72 ? title.slice(0,70) + '…' : title;
let report, niche, selected, tab = 'paths', append, dirty = false, timer;
const active = () => report.segments.find(s => s.niche === niche);
const book = () => report.books.find(b => b.asin === selected);
function notice(message) {
  $('notice').textContent = message;
  $('notice').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { $('notice').hidden = true; },7000);
}
function download(name,body) {
  const url = URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}));
  const a = el('a');
  a.download = name;
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url),5000);
}
function load(input,changed=false) {
  const next = M.analyze(input);
  report = next;
  if (!active()) niche = report.segments[0].niche;
  $('query').value = '';
  dirty = changed;
  $('saved').textContent = dirty ? 'Có thay đổi trong tab. Lưu JSON để giữ lại.' : 'Dữ liệu chỉ ở trong tab. Lưu JSON trước khi đóng.';
  draw();
}
function draw() {
  const historical = report.data.listings.filter(r => r.kind === 'archive').length;
  const direct = new Set(report.books.flatMap(b => b.discovery.paths.filter(e => e.status === 'direct').map(e => e.source)));
  $('context').textContent = report.books.length + ' sách · ' + direct.size + ' trang ngoài trỏ đúng ASIN · ' +
    report.books.filter(b => b.current).length + ' sách có BSR trả phí gần đây' +
    (historical ? ' · ' + historical + ' bản ghi lưu trữ, không dùng để xếp hạng hiện tại.' : '');
  $('limits').textContent = report.warning;
  $('segments').replaceChildren();
  for (const s of report.segments) {
    const node = button(s.niche,() => { niche = s.niche; selected = null; $('query').value = ''; draw(); },niche === s.niche);
    node.append(el('small',s.books + ' sách · ' + s.current + ' BSR gần đây · ' + s.referringSites.length + ' tên miền dẫn mua'));
    $('segments').append(node);
  }
  const s = active();
  const summary = $('summary');
  summary.replaceChildren(el('strong',s.decision + ' · ' + s.niche),el('p',s.missing[0] || 'Kiểm tra độc giả và quyền đăng trước khi thử mẫu cùng giá.'));
  summary.append(meta('BSR trả phí trung vị ' + rank(s.medianPaidBsr) + ' · Giá trung vị ' + usd(s.medianPrice) + ' (' + s.prices + ' sách) · ' +
    s.weekly + ' có mốc 7 ngày · ' + s.placements + ' nơi nhận đề xuất · Hòa vốn ' + (s.breakEven == null ? '—' : s.breakEven + ' bản')));
  const more = el('details');
  more.append(el('summary','Cạnh tranh, điểm yếu và việc cần kiểm tra'));
  more.append(...M.observations(s).map(text => el('p',text)));
  if (s.referringSites.length) more.append(el('p','Nguồn trỏ đúng ASIN · ' + s.referringSites.map(r =>
    r.host + ' (' + r.pages + ' trang, ' + r.books + ' sách)').join(' · ')));
  more.append(...s.missing.slice(1).map(m => el('p',m)));
  more.append(el('p',s.challengers.length ? 'Hạng tốt và ít đánh giá hơn trung vị nhóm · ' + s.challengers.join(', ') :
    'Chưa thấy sách vừa có hạng tốt vừa ít đánh giá hơn trung vị (' + s.paired + ' sách đủ hai chỉ số).'));
  for (const g of s.gaps) more.append(el('p',g.theme + ' · ' + g.sources + ' nguồn, ' + g.titles + ' sách'));
  if (s.channels.length) more.append(el('p','Đã thấy sách xuất hiện trên ' + s.channels.join(', ') + '.'));
  if (s.plan) more.append(el('p',[s.plan.difference,s.plan.production,s.plan.series].filter(Boolean).join(' · ')));
  summary.append(more);
  drawList();
}
function drawList() {
  const q = $('query').value.toLowerCase().trim();
  const list = report.books.filter(b => b.niche === niche && [b.title,b.author,b.asin].join(' ').toLowerCase().includes(q));
  const metric = b => $('sort').value === 'bsr' ? b.current ? -b.paid.latest.bsr : -Infinity :
    $('sort').value === 'direct' ? b.discovery.direct :
    $('sort').value === 'date' ? Date.parse(b.lastSeen) :
    b.traces.filter(t => t.type !== 'lead').length + b.discovery.direct;
  list.sort((a,b) => metric(b)-metric(a));
  if (!list.some(b => b.asin === selected)) selected = list[0]?.asin;
  $('total').textContent = list.length + ' sách cùng ngách';
  $('ranking').replaceChildren();
  for (const b of list) {
    const node = button(short(b.title),() => {
      selected = b.asin;
      drawList();
      if (matchMedia('(max-width:800px)').matches) $('dossier').scrollIntoView();
    },selected === b.asin);
    node.append(el('small',(b.author || b.asin) + ' · ' + (b.current ? rank(b.paid.latest.bsr) : 'BSR —') + ' · ' + b.discovery.direct + ' backlink'));
    $('ranking').append(node);
  }
  $('dossier').hidden = !selected;
  if (selected) drawBook();
}
function drawBook() {
  const b = book(), r = b.listing, container = $('book');
  const head = section('topline');
  head.append(link(b.asin + ' ↗',b.links[0][1]),button('+ Thêm mốc',() => openForm('listing',b)));
  const metrics = section();
  metrics.id = 'metrics';
  for (const [name,value] of [
    ['BSR trả phí gần đây',b.current ? rank(b.paid.latest.bsr) : '—'],
    ['Giá Kindle',usd(r?.price)],['Sao / đánh giá',(r?.rating ?? '—') + ' / ' + (r?.ratings ?? '—')],
    ['Kindle Unlimited',r?.ku == null ? '—' : r.ku ? 'Có' : 'Không']
  ]) {
    const m = el('span');
    m.append(el('b',value),name);
    metrics.append(m);
  }
  const title = el('h2',b.title);
  title.id = 'title';
  container.replaceChildren(head,title,meta(b.author || 'Chưa rõ tác giả'),metrics,
    meta(r ? M.kinds[r.kind] + ' · ' + r.date + ' · Giá và đánh giá tại thời điểm ghi nhận.' : 'Chưa có bản ghi giá và đánh giá từ listing Kindle theo ngày.'));
  if (b.flags.length) {
    const flags = el('div',b.flags.join(' '));
    flags.id = 'decision';
    container.append(flags);
  }
  document.querySelectorAll('[data-tab]').forEach(node => node.setAttribute('aria-pressed',String(node.dataset.tab === tab)));
  const panel = $('panel');
  panel.replaceChildren();
  if (tab === 'paths') showPaths(panel,b);
  else if (tab === 'history') showHistory(panel,b);
  else if (tab === 'source') showTraces(panel,b);
  else {
    const text = el('textarea');
    text.id = 'brief';
    text.readOnly = true;
    text.setAttribute('aria-label','Yêu cầu nghiên cứu cho Muse');
    text.value = M.brief(report,{asin:b.asin});
    panel.append(button('Lưu yêu cầu cho sách này',() => download('onelab-' + b.asin + '.md',text.value)),text);
  }
}
function showPaths(panel,b) {
  const p = b.discovery;
  const stats = section('path-stats');
  for (const [n,label] of [[p.direct,'Trang trỏ đúng ASIN'],[p.hosts.length,'Tên miền'],[p.via,'Qua trung gian'],[p.reader,'Nguồn có lời kể']]) {
    const cell = section('path-count');
    cell.append(el('strong',n),el('span',label));
    stats.append(cell);
  }
  panel.append(stats,meta('Đếm trang nguồn khác nhau trong hồ sơ. Chưa biết lượt truy cập, tỷ lệ mua hay số đối tác độc lập.'));
  const tools = section('actions');
  tools.append(button('+ Đối chiếu backlink',() => openForm('path',b)),button('+ Ghi lời kể',() => openForm('path',b,{proof:'reader'})));
  panel.append(tools);
  const research = el('details');
  research.open = !p.direct;
  research.append(el('summary','Tìm trang dẫn mua và lời kể của người đọc'));
  const queries = section('actions');
  for (const [label,q] of p.queries) queries.append(link(label,'https://www.google.com/search?q=' + encodeURIComponent(q)));
  research.append(queries,meta('Mở kết quả rồi kiểm tra link. Có thể gộp CSV source, target, checked hoặc nhập từng nguồn. Kết quả tìm kiếm chưa được tính là backlink.'));
  panel.append(research);
  if (p.tests.length) {
    const play = section('play');
    play.append(el('strong','Cách thử miễn phí'));
    for (const t of p.tests) {
      const detail = el('details');
      detail.open = t === p.tests[0];
      detail.append(el('summary',P.mechanisms[t.method]),el('p',t.action));
      play.append(detail);
    }
    play.append(meta('Mỗi vị trí dùng một đường dẫn riêng. Đo yêu cầu sau khi thấy giá hoặc đơn Attribution nếu được hỗ trợ.'));
    panel.append(play);
  }
  const groups = [
    ['Từ bên ngoài đến đúng bản Kindle',['direct','via']],
    ['Độc giả kể đã tìm thấy hoặc mua sách',['reader']],
    ['Tìm kiếm và đề xuất bên trong Amazon',['internal']],
    ['Khác ấn bản hoặc cần kiểm tra thêm',['short','store','different','unknown','mention','report']]
  ];
  for (const [heading,statuses] of groups) {
    const items = p.paths.filter(e => statuses.includes(e.status));
    if (!items.length && statuses[0] !== 'internal') continue;
    panel.append(el('h3',heading));
    if (!items.length) panel.append(meta('Chưa có quan sát về truy vấn, vị trí tài trợ hoặc gợi ý sách. Không suy ra các kênh này từ BSR.'));
    for (const e of items) {
      const block = section('path-card');
      const head = section('topline');
      head.append(el('strong',P.mechanisms[e.method]),el('span',P.statuses[e.status],'tag'));
      block.append(head);
      if (e.need) block.append(el('p',(e.proof === 'reader' ? 'Người đọc chia sẻ · ' : 'Nhu cầu giả định · ') + e.need));
      const route = section('route');
      route.append(link(e.channel,e.source));
      for (const url of e.via || (e.target ? [e.target] : [])) {
        const u = new URL(url);
        const label = u.hostname === 'www.amazon.com' && u.pathname.startsWith('/dp/') ? u.pathname.slice(4) : u.hostname;
        const next = link(label + ' ↗',url);
        next.title = url;
        route.append(el('span','→'),next);
      }
      block.append(route);
      if (e.note) block.append(el('p',e.note));
      block.append(meta(P.proofs[e.proof] + ' · Kiểm tra ' + e.checked + (e.published ? ' · Đăng ' + e.published : '')));
      if (e.status === 'report') block.append(button('Đối chiếu nguồn',() => openForm('path',b,{...e,proof:'href'})));
      panel.append(block);
    }
  }
}
function showTraces(panel,b) {
  panel.append(button('+ Ghi kênh hoặc phản hồi',() => openForm('trace',b)));
  for (const t of b.traces) {
    const line = section(), head = section('topline');
    head.append(link(t.channel + ' ↗',t.url),el('span',M.types[t.type],'tag'));
    line.append(head,el('p',t.note),meta((t.theme ? t.stars + '★ · ' + t.theme + ' · ' : '') +
      (t.published ? 'Đăng ' + t.published + ' · ' : '') + 'Kiểm tra ' + t.checked));
    panel.append(line);
  }
  panel.append(el('h3','Tìm thêm dấu vết'),meta('Đây là liên kết tìm kiếm. Kiểm tra đúng sách, chủ kênh, cách giới thiệu và đích mua trước khi ghi nhận.'));
  const links = section('actions');
  links.append(...b.links.slice(1).map(([label,url]) => link(label,url)));
  panel.append(links);
}
function showHistory(panel,b) {
  for (const category of b.categories) panel.append(meta(M.categoryLine(category)));
  for (const [name,h] of [['Trả phí',b.paid],['Miễn phí',b.free]]) {
    if (!h.latest && !h.conflicts.length) continue;
    panel.append(el('h3',name + ' · ' + h.trend));
    if (h.conflicts.length) panel.append(meta('BSR mâu thuẫn · ' + h.conflicts.join(', ')));
    if (!h.latest) continue;
    panel.append(meta(h.latest.date + ' · ' + rank(h.latest.bsr) + ' · Số dương là số bậc tăng. Dấu — là thiếu mốc tương ứng.'));
    const wrap = section('scroller'), table = el('table'), head = el('tr'), row = el('tr');
    for (const n of M.windows) {
      head.append(el('th',n + ' ngày'));
      const v = h.changes[n]?.gain;
      row.append(el('td',v == null ? '—' : (v > 0 ? '+' : '') + v));
    }
    table.append(head,row);
    wrap.append(table);
    panel.append(wrap);
  }
  const items = report.data.listings.filter(r => r.asin === b.asin).sort((a,b) => b.date.localeCompare(a.date));
  for (const r of items) {
    const block = section();
    block.append(link(r.date + ' · ' + M.kinds[r.kind] + ' ↗',r.source));
    const fields = [r.title,r.author,r.publisher,r.seller && 'Bên bán ' + r.seller,r.series && 'Bộ ' + r.series,
      r.published && 'Phát hành ' + r.published,r.pages && r.pages + ' trang',r.positioning,r.coverNotes,
      r.category,r.rank && r.list + ' ' + rank(r.rank),r.bsr && 'BSR ' + r.scope + ' ' + rank(r.bsr),
      r.price != null && 'Giá ' + usd(r.price),r.listPrice != null && 'Giá NXB ' + usd(r.listPrice),
      r.rating && r.rating + '★',r.ratings != null && r.ratings + ' đánh giá',
      r.ku != null && 'KU ' + (r.ku ? 'có' : 'không'),r.referenceBsr && 'BSR tham khảo, chưa đủ mốc hoặc loại bảng ' + rank(r.referenceBsr),
      r.estimatedUnits30 != null && 'KDPTop ước tính ' + r.estimatedUnits30 + ' bản/30 ngày, chưa xác minh'];
    block.append(el('p',fields.filter(Boolean).join(' · ')));
    if (r.cover) block.append(link('Xem bìa tại nguồn ↗',r.cover));
    panel.append(block);
  }
}

function openForm(type,b,seed={}) {
  const data = type === 'path' ? { method:'other',proof:'href',...seed,checked:report.today } :
    type === 'plan' ? active().plan || { niche } : type === 'trace' ? { asin:b.asin,checked:report.today } :
    { asin:b?.asin,title:b?.title,author:b?.author,niche,date:report.today,source:b?.links[0][1] };
  const fields = $('fields');
  fields.replaceChildren();
  $('error').textContent = '';
  function field(key,label,kind='text',required=false,wide=false) {
    const labelNode = el('label',label + (required ? ' *' : ''),wide ? 'wide' : '');
    const choices = typeof kind === 'object';
    const input = el(choices ? 'select' : kind === 'note' ? 'textarea' : 'input');
    if (choices) {
      if (!required) input.add(new Option('Chưa rõ',''));
      for (const [k,v] of Object.entries(kind)) input.add(new Option(v,k));
    } else if (kind === 'note') input.rows = 3;
    else {
      input.type = kind;
      if (kind === 'number') input.step = 'any';
    }
    input.name = key;
    input.required = required;
    if (data[key] != null) input.value = data[key];
    labelNode.append(input);
    fields.append(labelNode);
    return input;
  }
  if (type === 'path') {
    $('heading').textContent = 'Đường đến sách · ' + b.asin;
    fields.append(el('p','Ghi một bước quan sát được. Để nối các bước, dùng URL đích làm nguồn ở lần ghi tiếp theo. Chỉ xác nhận sau khi đã mở trang nguồn.','wide'));
    field('method','Cách tiếp cận',P.mechanisms,true);
    const proof = field('proof','Bằng chứng',P.proofs,true);
    field('source','URL bài viết, video hoặc trang tìm kiếm','url',true,true);
    const dest = field('target','URL đích sao chép từ liên kết','url',true,true);
    const collect = el('details',null,'wide');
    const paste = el('textarea');
    paste.placeholder = 'Dán phần chứa liên kết hoặc đoạn HTML từ trang nguồn';
    paste.setAttribute('aria-label','Đoạn chứa backlink');
    paste.rows = 3;
    const found = section('actions');
    const inspect = (html,text) => {
      found.replaceChildren();
      if (html.length + text.length > 2000000) { found.append(meta('Chọn đoạn ngắn hơn 2 MB.')); return; }
      const template = document.createElement('template');
      // Keep clipboard markup inert. Only individual HTTPS hrefs can be selected.
      template.innerHTML = html;
      const links = new Set(P.destinations(text));
      for (const anchor of template.content.querySelectorAll('a[href]')) {
        try { links.add(P.canonical(anchor.getAttribute('href'))); } catch { continue; }
        if (links.size >= 50) break;
      }
      if (!links.size) found.append(meta('Không thấy URL HTTPS. Sao chép địa chỉ liên kết vào ô đích.'));
      for (const url of links) found.append(button(url,() => { dest.value = url; collect.open = false; }));
    };
    paste.onpaste = event => {
      event.preventDefault();
      const text = event.clipboardData.getData('text/plain');
      const html = event.clipboardData.getData('text/html');
      inspect(html || text,html ? text : text.includes('<') ? '' : text);
    };
    collect.append(el('summary','Tách URL từ nội dung sao chép'),paste,found);
    fields.append(collect);
    field('channel','Tên kênh');
    field('checked','Ngày kiểm tra','date',true);
    field('need','Nhu cầu của độc giả hoặc giả thuyết','text',false,true);
    const note = field('note','Nội dung, lời mời hành động và điểm chưa biết','note',false,true);
    proof.onchange = () => {
      const noLink = ['reader','mention'].includes(proof.value);
      dest.disabled = dest.parentNode.hidden = collect.hidden = noLink;
      dest.required = !noLink;
      note.required = noLink;
    };
    proof.onchange();
  } else if (type === 'listing') {
    $('heading').textContent = 'Ghi một mốc Kindle Mỹ';
    fields.append(el('p','Dùng số liệu của đúng ngày, bản Kindle và bảng xếp hạng. Để trống điều chưa biết.','wide'));
    const paste = el('details',null,'wide');
    const excerpt = el('textarea');
    excerpt.rows = 4;
    excerpt.maxLength = 50000;
    excerpt.placeholder = 'ASIN, Best Sellers Rank, Print length, Publication date…';
    excerpt.setAttribute('aria-label','Thông tin sản phẩm nguồn');
    const message = el('p');
    message.setAttribute('role','status');
    paste.append(el('summary','Dán thông tin sách để điền nhanh'),el('p','Chỉ dán thông tin công khai của một ấn bản Kindle Mỹ. Đoạn gốc không lưu vào hồ sơ.'),excerpt,
      button('Đọc và điền ô trống',() => {
        try {
          const draft = M.draftListing(excerpt.value);
          const form = $('entry').elements;
          if (draft.asin && form.asin.value && form.asin.value.toUpperCase() !== draft.asin)
            throw Error('ASIN trong đoạn dán khác sách đang xem.');
          let count = 0;
          for (const [key,value] of Object.entries(draft)) {
            const input = form.namedItem(key);
            if (input && !input.value) { input.value = value; count++; }
          }
          message.textContent = 'Đã điền ' + count + ' ô. Kiểm tra ASIN, ngày, giá và bảng trả phí hoặc miễn phí trước khi lưu.';
        } catch (err) { message.textContent = err.message; }
      }),message);
    fields.append(paste);
    field('asin','ASIN','text',true).readOnly = !!b;
    field('niche','Ngách','text',true).readOnly = !!b;
    field('title','Tên sách','text',true,true);
    field('author','Tác giả');
    field('date','Ngày quan sát','date',true);
    field('source','URL bằng chứng','url',true,true);
    field('price','Giá USD','number');
    field('ku','Kindle Unlimited',{true:'Có',false:'Không'});
    field('bsr','BSR toàn Kindle Store','number');
    field('scope','Bảng BSR',{paid:'Trả phí',free:'Miễn phí'});
    field('rating','Điểm sao','number');
    field('ratings','Số đánh giá','number');
    field('category','Danh mục','text',false,true);
    field('rank','Hạng danh mục','number');
    field('list','Danh sách',{best:'Bán chạy',new:'Mới phát hành',free:'Miễn phí'});
    field('pages','Số trang','number');
    field('published','Ngày phát hành','date');
    field('series','Bộ sách');
    field('publisher','Nhà xuất bản');
    field('cover','URL bìa','url',false,true);
    field('coverNotes','Cách trình bày bìa','text',false,true);
    field('positioning','Độc giả và lợi ích trong mô tả','note',false,true);
  } else if (type === 'trace') {
    $('heading').textContent = 'Ghi bằng chứng · ' + b.asin;
    const select = field('type','Loại bằng chứng',M.types,true,true);
    field('channel','Kênh hoặc người giới thiệu','text',true,true);
    field('url','URL nguồn','url',true,true);
    field('checked','Ngày kiểm tra','date',true);
    field('published','Ngày đăng','date');
    const theme = field('theme','Chủ đề phản hồi');
    const stars = field('stars','Số sao',{1:'1',2:'2',3:'3'});
    select.onchange = () => {
      for (const input of [theme,stars]) {
        input.required = select.value === 'complaint';
        input.disabled = input.parentNode.hidden = !input.required;
      }
    };
    select.onchange();
    field('note','Ghi cách dẫn đến sách, phiên bản, phí và quyền đặt link hoặc tóm tắt phản hồi','note',true,true);
    fields.append(el('p','Chỉ dùng mục nhận đề xuất khi đã đọc quy định về phí và AI. Đây chưa phải quyền đăng.','wide'));
  } else {
    $('heading').textContent = 'Giả thuyết cho ' + niche;
    field('difference','Điểm khác biệt so với đối thủ','note',true,true);
    field('production','Kế hoạch sản xuất và kiểm định','note',true,true);
    field('series','Khả năng phát triển thành bộ','text',false,true);
    field('cost','Chi phí cố định USD','number',true);
    field('net','Lãi trên mỗi bản USD','number',true);
    fields.append(el('p','Nhập lãi sau các chi phí biến đổi. Số bản hòa vốn là chi phí cố định chia cho lãi mỗi bản, làm tròn lên.','wide'));
  }
  $('entry').onsubmit = event => {
    event.preventDefault();
    const row = {};
    for (const input of fields.querySelectorAll('[name]')) {
      if (!input.disabled && input.value.trim()) row[input.name] = input.type === 'number' || input.name === 'stars' ?
        Number(input.value) : input.name === 'ku' ? input.value === 'true' : input.value.trim();
    }
    try {
      const extra = type === 'path' ? {paths:[{...row,asin:b.asin}]} :
        type === 'trace' ? {traces:[{...row,asin:b.asin}]} : type === 'plan' ? {plans:[{...row,niche}]} : {listings:[row]};
      const next = M.merge([report.data,extra]);
      if (type === 'listing') {
        selected = M.asinOf(row.asin);
        niche = next.listings.find(r => r.asin === selected).niche;
        tab = 'history';
      }
      load(next,true);
      $('dialog').close();
    } catch (err) { $('error').textContent = err.message; }
  };
  $('dialog').showModal();
}
$('query').oninput = drawList;
$('sort').onchange = drawList;
$('add').onclick = () => openForm('listing');
$('plan').onclick = () => openForm('plan');
$('cancel').onclick = () => $('dialog').close();
document.querySelectorAll('[data-tab]').forEach(node => node.onclick = () => { tab = node.dataset.tab; drawBook(); });
$('save').onclick = () => {
  download('onelab-kindle-market-' + report.today + '.json',JSON.stringify(report.data,null,2));
  dirty = false;
  $('saved').textContent = 'Đã yêu cầu tải hồ sơ. Kiểm tra tệp trước khi đóng tab.';
};
$('export').onclick = () => download('onelab-kindle-muse.md',M.brief(report,{niche}));
$('trial').onclick = () => {
  try {
    const idea = M.trialBook(report,niche,globalThis.KindlePilot);
    globalThis.Kindle.plan(idea);
    download('onelab-kindle-trial.json',JSON.stringify(idea,null,2));
    notice('Mở tệp vừa tải ở trang Thử phân phối. Ngách mẫu có kèm ý tưởng ban đầu. Chưa xác nhận quyền đăng.');
  } catch (err) { notice(err.message); }
};
const replaceOk = () => !dirty || confirm('Thay dữ liệu chưa lưu trong tab này?');
$('reset').onclick = () => { if (replaceOk()) load(globalThis.KindleMarketSample); };
$('open').onclick = () => { if (replaceOk()) { append = false; $('upload').click(); } };
$('merge').onclick = () => { append = true; $('upload').click(); };
$('upload').onchange = async event => {
  const files = [...event.target.files];
  if (!files.length) return;
  event.target.value = '';
  try {
    if (files.reduce((n,f) => n+f.size,0) > 10000000) throw Error('Tổng kích thước tệp tối đa 10 MB.');
    const inputs = [];
    for (const f of files) inputs.push(M.parseFile(await f.text(),/\.csv$/i.test(f.name),globalThis.Lab.parseCSV));
    const next = M.merge(append ? [report.data,...inputs] : inputs);
    load(next,append || files.length > 1);
    notice('Đã đọc ' + files.length + ' tệp · ' + report.data.listings.length + ' mốc listing.');
  } catch (err) { notice(err.message); }
};
window.addEventListener('beforeunload',e => {
  if (dirty) { e.preventDefault(); e.returnValue = true; }
});
load(globalThis.KindleMarketSample);
})();

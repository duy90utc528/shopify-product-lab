(() => {
'use strict';
const K = globalThis.Kindle;
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
function button(label, action, cls) {
  const b = el('button', label, cls);
  b.type = 'button';
  b.onclick = action;
  return b;
}
function link(text, url) {
  const a = el('a', text + ' ↗');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
function download(filename, text) {
  const a = el('a');
  a.href = URL.createObjectURL(new Blob([text], {type: 'text/plain;charset=utf-8'}));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
let timer;
function notice(text) {
  $('notice').textContent = text;
  $('notice').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { $('notice').hidden = true; }, 5000);
}
let data = globalThis.KindlePilot;
let current = 0, view = 'readers', dirty = false;
const selected = () => data.books[current];
const panel = $('panel');
const bookFields = {topic:'Cụm chủ đề tiếng Anh', reader:'Ai có thể mua?', moment:'Khi nào họ tìm sách?', promise:'Vì sao đáng trả tiền?', sample:'Mẫu để thử trước', asin:'ASIN Kindle US'};
const signalFields = {type:'Loại dấu hiệu', note:'Tóm tắt điều quan sát được', url:'Nguồn công khai'};
const routeFields = {name:'Tên kênh và vị trí', channel:'Hình thức', access:'Khả năng tiếp cận', note:'Vì sao phù hợp, điều kiện, phí và quy định AI', url:'Trang đối tác hoặc quy định'};
const choice = {type:K.signalTypes, channel:K.channels, access:K.accessTypes, source:K.sources};
const reportFields = { clicks:'Lượt nhấp', priceUsd:'Giá dự kiến đã cho độc giả xem (USD)', requests:'Số người yêu cầu nhận tin sau khi thấy giá', reference:'Mã nhóm trên Amazon Attribution', asin:'ASIN trong báo cáo', end:'Ngày cuối kỳ nhấp', asOf:'Ngày lấy báo cáo', purchases:'Purchases của ASIN này' };
const numeric = new Set(['clicks','requests','purchases','paidUnits','priceUsd']);
const kdpFields = { asin:'ASIN bản Kindle trên Amazon.com', start:'Ngày đầu kỳ', end:'Ngày cuối kỳ', paidUnits:'Số bản trả phí, không gồm bản miễn phí hoặc trang đọc' };
function change(next, i) {
  K.compare(next);
  data = next;
  current = i;
  dirty = true;
  $('context').textContent = 'Ưu tiên đề tài có dấu hiệu tìm sách và nơi được phép tiếp cận độc giả miễn phí.';
  $('storage').textContent = 'Có thay đổi trong tab. Lưu JSON trước khi đóng.';
  render();
}
function edit(kind, index, defaults = {}) {
  const book = selected();
  const route = book.routes?.[index];
  const report = kind === 'report';
  const initial = kind === 'book' ? data.books[index] : report ? route.report : kind === 'kdp' ? book.kdp : book[kind]?.[index];
  const values = initial || defaults;
  const fields = $('fields');
  $('error').textContent = '';
  $('dialogTitle').textContent = {book:'Ý tưởng sách', signals:'Dấu hiệu từ độc giả', routes:'Kênh miễn phí', kdp:'KDP · Tất cả các kênh', report:'Kết quả · ' + route?.name}[kind];
  fields.replaceChildren();
  function field(parent, key, label, optional = false) {
    const multiple = ['note','reader','moment','promise','sample'].includes(key);
    const input = el(choice[key] ? 'select' : multiple ? 'textarea' : 'input');
    const title = el('label', label + (optional ? ' (tùy chọn)' : ''));
    if (choice[key]) {
      for (const [value, text] of Object.entries(choice[key])) input.add(new Option(text, value));
    } else if (numeric.has(key)) {
      input.type = 'number'; input.min = 0; input.max = 1e9;
      if (key === 'priceUsd') { input.min = 0.01; input.max = 9999.99; input.step = 0.01; }
    } else if (['start','end','asOf'].includes(key)) input.type = 'date';
    else {
      if (key === 'url') input.type = 'url';
      input.maxLength = ({topic:100, url:500, asin:10, note:420, name:120, reference:100})[key] || 240;
    }
    input.name = key;
    input.required = !optional;
    if (values[key] != null) input.value = values[key];
    title.append(input);
    parent.append(title);
    return input;
  }
  if (report) {
    const select = field(fields, 'source', 'Nguồn số liệu');
    const group = el('div');
    fields.append(group);
    const refresh = () => {
      group.replaceChildren();
      const pilot = select.value === 'pilot';
      const amazon = select.value === 'attribution';
      if (amazon) group.append(el('p','Dùng cùng múi giờ báo cáo. Bỏ trống Purchases nếu thiếu số. Không dùng tổng đơn KDP.', 'quiet'));
      const keys = amazon ? ['asin','reference','end','asOf','clicks','purchases'] : pilot ? ['priceUsd','clicks','requests'] : ['clicks'];
      for (const key of keys) {
        const control = field(group, key, pilot && key === 'clicks' ? 'Số người vào trang thử' : reportFields[key], key === 'purchases');
        if (values.source !== select.value) control.value = '';
      }
    };
    select.onchange = refresh;
    refresh();
  } else {
    if (kind === 'routes') fields.append(el('p','Có phí hoặc không tương thích với cách dùng AI thì loại. Chỉ xác nhận khi đã kiểm tra đúng vị trí và quyền thử.', 'quiet'));
    const labels = {book:bookFields, signals:signalFields, routes:routeFields, kdp:kdpFields}[kind];
    for (const [key, label] of Object.entries(labels)) field(fields, key, label, kind === 'book' && key !== 'topic');
  }
  $('remove').hidden = !initial || (kind === 'book' && data.books.length === 1);
  function apply(remove) {
    const next = structuredClone(data);
    const target = next.books[current];
    let i = current;
    const value = {};
    if (!remove) {
      for (let [key, v] of new FormData($('form'))) {
        v = v.trim().replace(/\s+/g, ' ');
        if (v) value[key] = numeric.has(key) ? Number(v) : key === 'asin' ? v.toUpperCase() : v;
      }
    }
    if (kind === 'book') {
      if (remove) { next.books.splice(index,1); i = 0; }
      else if (!initial) { i = next.books.push(value) - 1; }
      else {
        for (const key of Object.keys(bookFields)) delete target[key];
        Object.assign(target, value);
      }
    } else if (kind === 'kdp') {
      if (remove) delete target.kdp;
      else target.kdp = value;
    } else if (report) {
      if (remove) delete target.routes[index].report;
      else target.routes[index].report = value;
    } else {
      const rows = target[kind] ||= [];
      if (remove) rows.splice(index,1);
      else if (!initial) rows.push(value);
      else rows[index] = { ...initial, ...value };
    }
    try {
      if (kind === 'book' && (remove || !initial)) view = 'readers';
      change(next, i);
      $('editor').close();
    } catch (error) { $('error').textContent = error.message; }
  }
  $('form').onsubmit = event => { event.preventDefault(); apply(false); };
  $('remove').onclick = () => { if (confirm('Xóa mục này và dữ liệu kèm theo khỏi tab?')) apply(true); };
  $('editor').showModal();
}
function section(title, action, handler) {
  const row = el('div', null, 'topline');
  row.append(el('h3', title));
  if (action) row.append(button(action, handler));
  panel.append(row);
}
function card(label, title, text, blocked = false) {
  const item = el('div', null, 'record');
  item.append(el('span', label, 'tag' + (blocked ? ' blocked' : '')));
  if (title) item.append(el('h3', title));
  item.append(el('p', text));
  panel.append(item);
  return item;
}
function readers(book, result) {
  for (const key of ['reader','moment','promise','sample']) {
    panel.append(el('h3',bookFields[key]),el('p',book[key] || 'Chưa xác định'));
  }
  if (result.destination) panel.append(link('Trang sách trên Amazon',result.destination));
  section('Dấu hiệu từ độc giả', '+ Thêm nguồn', () => edit('signals'));
  (book.signals || []).forEach((s,i) => {
    card(K.signalTypes[s.type], null, s.note).append(link('Xem nguồn',s.url),button('Sửa',() => edit('signals',i)));
  });
  section('Mở truy vấn để kiểm tra thêm');
  const links = el('div',null,'links');
  for (const l of result.links) links.append(link(l.label,l.href));
  panel.append(links);
}
function routes(book, result) {
  section('Nơi tiếp cận độc giả', '+ Thêm kênh', () => edit('routes'));
  (book.routes || []).forEach((r,i) => {
    const item = card(K.accessTypes[r.access],r.name,r.note,r.access === 'blocked');
    item.append(el('p',result.experiments[i].next,'quiet'),link('Kiểm tra nguồn',r.url),button('Sửa',() => edit('routes',i)));
  });
  section('Tìm người đã có độc giả');
  panel.append(el('p','Kết quả video chỉ là đầu mối. Kiểm tra nội dung gần đây, đối tượng và điều kiện hợp tác.', 'quiet'));
  if (location.protocol === 'file:') {
    panel.append(link('Tìm trên YouTube',result.links[3].href),
      el('p','Mở qua OneLab để tra trực tiếp nếu máy có khóa YouTube.', 'quiet'));
    return;
  }
  const label = el('label', 'Tình huống độc giả tìm kiếm bằng tiếng Anh');
  const query = el('input');
  query.value = book.topic; query.maxLength = 80;
  label.append(query);
  const output = el('div');
  const search = button('Tra YouTube một lần', async () => {
    search.disabled = true;
    output.textContent = 'Đang tra cứu…';
    try {
      const response = await fetch('./api/research/query', {
        method:'POST', headers:{'content-type':'application/json'},
        body:JSON.stringify({provider:'youtube',keyword:query.value.trim()})
      });
      const report = await response.json();
      if (!response.ok || !Array.isArray(report.rows)) throw Error(report.error || 'youtube_unavailable');
      output.textContent = report.rows.length + ' video · ' + report.runAt.slice(0,10);
      for (const v of report.rows) {
        const item = el('div', null, 'record');
        item.append(link(v.channel + ' · ' + v.publishedAt.slice(0,10),v.url),el('p', v.title),
          button('Ghi đầu mối',() => edit('routes',undefined,{channel:'creator',access:'research',name:v.channel,url:v.url})));
        output.append(item);
      }
    } catch (error) {
      output.textContent = 'Chưa lấy được dữ liệu · ' + error.message + '. ';
      output.append(link('Tìm thủ công',K.plan({topic:book.topic}).links[3].href));
    } finally { search.disabled = false; }
  });
  panel.append(label, search, output);
}
function results(book, result) {
  section('KDP US · Tổng bản trả phí', book.kdp ? 'Sửa báo cáo' : book.asin ? 'Ghi báo cáo' : 'Thêm ASIN', () => book.asin ? edit('kdp') : edit('book',current));
  const k = book.kdp;
  panel.append(el('p', k ? k.start + ' – ' + k.end + ' · ' + k.paidUnits + ' bản trả phí.' : 'Chưa có báo cáo KDP cho sách này.'));
  section('Theo từng kênh');
  panel.append(el('p','Mỗi vị trí có một bản tổng hợp. Chỉ ghi số liệu đã quan sát. Không phân bổ đơn KDP theo tỷ lệ nhấp.', 'quiet'));
  const labels = {unmeasured:'Chưa đo', clicks_only:'Chỉ có lượt nhấp', pilot:'Thử nhu cầu', pending:'Chưa hết kỳ', missing:'Thiếu số đơn', reported:'Đã qua kỳ ghi nhận'};
  let active = 0;
  result.experiments.forEach((e,i) => {
    const route = book.routes[i];
    if (route.access !== 'ready') return;
    active++;
    const item = card(labels[e.status],e.name,e.next);
    const r = route.report;
    if (r) {
      const rate = e.requestRate == null ? '' : ' (' + (100 * e.requestRate).toLocaleString('vi-VN',{maximumFractionDigits:2}) + '%)';
      const line = r.source === 'pilot' ? r.requests + ' / ' + r.clicks + ' người' + rate + ' yêu cầu nhận tin sau khi thấy giá ' + r.priceUsd.toFixed(2) + ' USD'
        : r.clicks + ' lượt nhấp · ' + (e.purchases == null ? 'chưa rõ số đơn' : e.purchases + ' đơn' + (e.status === 'pending' ? ' tạm tính' : ''));
      item.append(el('p', line));
    }
    item.append(button(r ? 'Sửa kết quả' : 'Ghi kết quả', () => edit('report',i)));
  });
  const prices = new Set(result.experiments.filter(e => e.status === 'pilot').map(e => e.priceUsd));
  if (prices.size > 1) panel.append(el('p','Các kênh thử giá khác nhau. Giữ cùng giá, nội dung và thời lượng trước khi so sánh.', 'quiet'));
  if (!active) panel.append(el('p','Chưa có vị trí đã xác nhận được thử miễn phí. Kiểm tra điều kiện trước khi ghi kết quả.'),
    button('Xem kênh',() => { view = 'routes'; render(); }));
  section('Đối chiếu trên Amazon');
  panel.append(link('Amazon Attribution','https://advertising.amazon.com/solutions/products/amazon-attribution'),
    el('p','Nếu tài khoản đủ điều kiện, tạo một thẻ riêng cho từng vị trí. Chờ qua 14 ngày sau ngày nhấp cuối kỳ rồi cập nhật báo cáo.'),
    link('KDP Reports','https://kdp.amazon.com/en_US/help/topic/GKEPUW32CTE6LFDA'),
    el('p','Kiểm tra số bản có trả tiền và tiền bản quyền riêng. Không cộng đơn theo thẻ vào tổng KDP.'));
}
function muse(book, result) {
  panel.append(el('p','Gửi bản giao việc cho Muse sau khi đọc lại nguồn. Công cụ không gửi tin, đăng bài hoặc xuất bản.', 'quiet'));
  const area = el('textarea');
  area.id = 'brief'; area.readOnly = true;
  area.setAttribute('aria-label','Bản giao việc cho Muse');
  area.value = result.instruction;
  const row = el('div',null,'actions');
  row.append(button('Sao chép cho Muse',async () => {
    try { await navigator.clipboard.writeText(area.value); notice('Đã sao chép bản giao việc.'); }
    catch { area.select(); notice('Nhấn Ctrl+C để sao chép phần đã chọn.'); }
  },'primary'), button('Tải Markdown',() => download('kindle-muse.md', area.value)));
  panel.append(row,area);
}
function render() {
  const book = selected();
  const result = K.plan(book);
  const {ranking,note} = K.compare(data);
  $('ranking').replaceChildren();
  ranking.forEach((entry,i) => {
    const b = button('',() => { current = entry.index; render(); });
    b.setAttribute('aria-pressed',String(current === entry.index));
    b.append(el('b', String(i+1).padStart(2,'0')),el('span',entry.topic),el('small', entry.stage));
    $('ranking').append(b);
    if (current === entry.index) $('position').textContent = 'Ưu tiên ' + (i+1) + ' / ' + ranking.length;
  });
  $('orderNote').textContent = note;
  $('title').textContent = book.topic;
  $('metrics').replaceChildren();
  const {hasBook,selfReported,ready,pitches} = result.evidence;
  for (const [label,value] of [['Hỏi tìm sách',hasBook?'Có':'Chưa rõ'],['Kể đã mua sách khác',selfReported?'Có':'Chưa rõ'],['Nơi nhận đề xuất',pitches],['Kênh đã xác nhận',ready]]) {
    const metric = el('span');
    metric.append(el('b',value),label);
    $('metrics').append(metric);
  }
  $('decision').replaceChildren(el('strong','Việc tiếp theo'),document.createTextNode(result.decision));
  for (const b of $('tabs').children) b.setAttribute('aria-pressed',String(b.dataset.view === view));
  panel.replaceChildren();
  ({readers,routes,results,muse})[view](book,result);
}
for (const b of $('tabs').children) b.onclick = () => { view = b.dataset.view; render(); };
$('add').onclick = () => edit('book');
$('discover').onclick = () => {
  $('prompt').value = K.discoveryPrompt();
  $('copyPrompt').textContent = 'Sao chép yêu cầu';
  $('discovery').showModal();
};
$('dismiss').onclick = () => $('discovery').close();
$('copyPrompt').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('prompt').value);
    $('copyPrompt').textContent = 'Đã sao chép';
  } catch {
    $('prompt').select();
    $('copyPrompt').textContent = 'Nhấn Ctrl+C để sao chép';
  }
};
$('edit').onclick = () => edit('book',current);
$('close').onclick = () => $('editor').close();
$('load').onclick = () => $('upload').click();
$('upload').onchange = async () => {
  const file = $('upload').files[0];
  $('upload').value = '';
  if (!file) return;
  try {
    if (file.size > 2000000) throw Error('Hồ sơ vượt 2 MB.');
    const loaded = JSON.parse(await file.text());
    const input = Array.isArray(loaded?.books) ? { books: loaded.books } : { books: [loaded] };
    const {ranking} = K.compare(input);
    if (dirty && !confirm('Thay nội dung chưa lưu trong tab bằng hồ sơ này?')) return;
    view = 'readers';
    change(input,ranking[0].index);
    dirty = false;
    $('storage').textContent = 'Đã mở hồ sơ trong tab.';
  } catch (error) { notice(error instanceof SyntaxError ? 'Tệp không phải JSON hợp lệ.' : error.message); }
};
$('save').onclick = () => {
  download('onelab-kindle.json',JSON.stringify(data,null,2));
  dirty = false;
  $('storage').textContent = 'Đã yêu cầu tải hồ sơ. Kiểm tra tệp trước khi đóng tab.';
};
window.addEventListener('beforeunload', event => {
  if (dirty) { event.preventDefault(); event.returnValue = true; }
});
render();
})();

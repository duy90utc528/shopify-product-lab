(() => {
'use strict';

function parseListingURL(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 500) {
    return {ok: false, reason: 'invalid_url'};
  }
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port) {
      return {ok: false, reason: 'invalid_host'};
    }
    if (url.hostname !== 'shop.tiktok.com') {
      if (/^shop(?:-[a-z]{2})?\.tiktok\.com$/i.test(url.hostname)) {
        return {ok: false, reason: 'region_mismatch'};
      }
      return {ok: false, reason: 'invalid_host'};
    }
    const region = /^\/([a-z]{2})\/pdp\//i.exec(url.pathname);
    if (region && region[1].toLowerCase() !== 'us') {
      return {ok: false, reason: 'region_mismatch'};
    }
    const match = /^\/us\/pdp\/(?:[a-z0-9-]{1,220}\/)?(\d{10,25})\/?$/i.exec(url.pathname);
    if (!match) {
      return {ok: false, reason: 'missing_id'};
    }
    return {
      ok: true,
      id: match[1],
      market: 'US',
      url: url.origin + url.pathname.replace(/\/$/, '')
    };
  } catch {
    return {ok: false, reason: 'invalid_url'};
  }
}

function listingURL(value) {
  const parsed = parseListingURL(value);
  return parsed.ok ? {id: parsed.id, url: parsed.url} : null;
}

function parseVideoURL(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 500) {
    return {ok: false, reason: 'invalid_url'};
  }
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port) {
      return {ok: false, reason: 'invalid_host'};
    }
    if (url.hostname !== 'www.tiktok.com') {
      return {ok: false, reason: 'invalid_host'};
    }
    const match = /^\/@([\w.-]{1,32})\/video\/(\d{10,25})\/?$/.exec(url.pathname);
    if (!match) {
      return {ok: false, reason: 'missing_id'};
    }
    return {
      ok: true,
      id: match[2],
      creator: match[1],
      url: url.origin + url.pathname.replace(/\/$/, '')
    };
  } catch {
    return {ok: false, reason: 'invalid_url'};
  }
}

function classifyCounter(value) {
  if (value === null || value === undefined) {
    return {ok: true, label: null, exact: null, precision: 'missing', missingReason: 'missing_counter'};
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return {ok: false, reason: 'invalid_counter_format'};
    if (value < 0) return {ok: false, reason: 'negative_counter'};
    if (!Number.isSafeInteger(value) || value > 1e12) return {ok: false, reason: 'counter_overflow'};
    return {ok: true, label: String(value), exact: value, precision: 'exact', missingReason: null};
  }
  if (typeof value !== 'string') return {ok: false, reason: 'invalid_counter_format'};
  const raw = value.trim();
  if (!raw) {
    return {ok: true, label: null, exact: null, precision: 'missing', missingReason: 'missing_counter'};
  }
  if (raw.startsWith('-')) return {ok: false, reason: 'negative_counter'};
  const label = raw.replace(/\s+(?:sold|views?)$/i, '').trim().toUpperCase();
  if (!label) {
    return {ok: true, label: null, exact: null, precision: 'missing', missingReason: 'missing_counter'};
  }
  if (/^(?:\d{1,12}|\d{1,3}(?:,\d{3}){1,3})$/.test(label)) {
    const num = Number(label.replace(/,/g, ''));
    if (!Number.isSafeInteger(num) || num > 1e12) return {ok: false, reason: 'counter_overflow'};
    return {ok: true, label, exact: num, precision: 'exact', missingReason: null};
  }
  if (/^\d{13,}$/.test(label)) {
    return {ok: false, reason: 'counter_overflow'};
  }
  if (/^(?:\d{1,12}|\d{1,3}(?:,\d{3}){1,3})\+$/.test(label) || /^\d{1,9}(?:\.\d{1,3})?[KM]\+$/.test(label)) {
    return {ok: true, label, exact: null, precision: 'lower_bound', missingReason: 'lower_bound_counter'};
  }
  if (/^\d{1,9}(?:\.\d{1,3})?[KM]$/.test(label)) {
    return {ok: true, label, exact: null, precision: 'rounded', missingReason: 'rounded_counter'};
  }
  return {ok: false, reason: 'invalid_counter_format'};
}

function soldCount(value) {
  const parsed = classifyCounter(value);
  if (!parsed.ok || parsed.label === null) return null;
  return {label: parsed.label, exact: parsed.exact, precision: parsed.precision};
}

function priceToMinor(value) {
  if (value === null || value === undefined || value === '') return {ok: true, minor: null};
  const num = typeof value === 'string' && /^\d{1,6}(?:\.\d{1,2})?$/.test(value.trim()) ? Number(value.trim()) : value;
  if (typeof num !== 'number' || !Number.isFinite(num) || num <= 0 || num > 100000) {
    return {ok: false, reason: 'invalid_price'};
  }
  return {ok: true, minor: Math.round(num * 100)};
}

function change(latest, previous) {
  if (latest?.exact == null || previous?.exact == null || latest.exact < previous.exact) return null;
  return latest.exact - previous.exact;
}

if (typeof module !== 'undefined') {
  module.exports = {listingURL, parseListingURL, parseVideoURL, soldCount, classifyCounter, priceToMinor, change};
  return;
}

const form = document.getElementById('tiktok-shop-watch-form');
const status = document.getElementById('tiktok-shop-watch-status');
const results = document.getElementById('tiktok-shop-watch-results');
const importRadarBtn = document.getElementById('tiktok-shop-watch-import-radar');
const key = 'onelab.tiktok-shop-watch.v1';
const limit = 1000;
const usd = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
let samples = [];
let blocked = false;

function line(tag, text, className) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function render() {
  const groups = new Map();
  for (const sample of samples) {
    const history = groups.get(sample.id) ?? [];
    history.push(sample);
    groups.set(sample.id, history);
  }
  const cards = [];
  for (const history of groups.values()) {
    history.sort((a, b) => b.day.localeCompare(a.day));
    const [latest, previous] = history;
    const card = line('article', '', 'card');
    const link = line('a', latest.title);
    link.href = latest.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const delta = change(latest.sold, previous?.sold);
    const period = previous ? previous.day + ' → ' + latest.day : latest.day;
    const description = !previous ? 'Cần thêm một mốc vào ngày khác.' :
      delta === null ? 'Không tính mức tăng vì bộ đếm bị làm tròn hoặc đã giảm.' :
        '+' + delta.toLocaleString('vi-VN') + ' theo bộ đếm hiển thị · ' + period;
    const details = line('details', '');
    const historyList = line('ul', '', 'disc-records');
    for (const sample of history) {
      historyList.append(line('li', sample.day + ' · ' + sample.sold.label + ' đã bán' +
        (sample.price === null ? '' : ' · ' + usd.format(sample.price))));
    }
    details.append(line('summary', 'Lịch sử · ' + history.length + ' mốc'), historyList);
    const google = line('button', 'Đối chiếu Keyword Planner', 'soft');
    google.type = 'button';
    google.addEventListener('click', () => {
      const seed = globalThis.DiscoverySession.validSeed(latest.title);
      if (!seed) {
        status.textContent = 'Tên listing dài hoặc không phù hợp làm từ khóa. Nhập cụm sản phẩm tiếng Anh trong mục Đối chiếu một từ khóa với Google.';
        document.getElementById('demand-crosscheck').open = true;
        document.getElementById('demand-term').focus();
        return;
      }
      globalThis.OneLabDemand.select({name: latest.title, seed}, {context: 'Sản phẩm đang theo dõi trên TikTok Shop Mỹ.'});
    });
    card.append(line('h3', latest.title), link, line('p', description), details, google);
    cards.push(card);
  }
  results.replaceChildren(...cards);
}

try {
  const stored = JSON.parse(localStorage.getItem(key) ?? '[]');
  if (!Array.isArray(stored) || stored.length > limit) throw Error();
  samples = stored.map(row => {
    const listing = listingURL(row?.url);
    const sold = typeof row?.sold?.label === 'string' && soldCount(row.sold.label);
    if (!listing || !sold || typeof row.title !== 'string' || row.title.length > 120 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(row.day) ||
        (row.price !== null && (!Number.isFinite(row.price) || row.price <= 0 || row.price > 100000))) throw Error();
    return {...listing, sold, title: row.title, price: row.price, day: row.day};
  });
  render();
  status.textContent = 'Mốc được lưu trong trình duyệt này theo ngày UTC.';
} catch {
  blocked = true;
  status.textContent = 'Không đọc được dữ liệu đã lưu trong trình duyệt.';
}

const shared = new URLSearchParams(location.hash.slice(1));
const sharedListing = listingURL(shared.get('listing'));
if (sharedListing && !blocked) {
  form.elements.listing.value = sharedListing.url;
  form.elements.title.value = (shared.get('title') ?? '').slice(0, 120);
  form.elements.sold.value = soldCount(shared.get('sold') ?? '')?.label ?? '';
  const price = shared.get('price') ?? '';
  form.elements.price.value = /^\d{1,6}\.\d{2}$/.test(price) ? price : '';
  status.textContent = 'Kiểm tra số đã điền theo listing TikTok Shop rồi lưu mốc.';
  history.replaceState(history.state, '', location.pathname + location.search + '#tiktok-shop-watch');
  document.getElementById('tiktok-shop-watch').scrollIntoView({block: 'start'});
}

form.addEventListener('submit', event => {
  event.preventDefault();
  if (blocked) return;
  const entry = new FormData(form);
  const listing = listingURL(String(entry.get('listing')));
  const title = String(entry.get('title')).trim();
  const sold = soldCount(String(entry.get('sold')));
  const price = entry.get('price') === '' ? null : Number(entry.get('price'));
  if (!listing || !title || !sold || (price !== null && (!Number.isFinite(price) || price <= 0 || price > 100000))) {
    status.textContent = 'Kiểm tra link sản phẩm TikTok Shop Mỹ, tên, giá và bộ đếm hiển thị.';
    return;
  }
  const day = new Date().toISOString().slice(0, 10);
  const remaining = samples.filter(row => row.id !== listing.id || row.day !== day);
  if (remaining.length >= limit) {
    status.textContent = 'Đã đủ 1.000 mốc trong trình duyệt này.';
    return;
  }
  const next = [{...listing, title, sold, price, day}, ...remaining];
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    status.textContent = 'Trình duyệt không lưu được mốc.';
    return;
  }
  samples = next;
  status.textContent = 'Đã lưu mốc ' + day + ' UTC. Nếu ghi lại trong ngày, OneLab dùng mốc mới nhất.';
  render();
  if (importRadarBtn && globalThis.OneLabLocalWorkspace) importRadarBtn.hidden = !samples.length;
});

if (importRadarBtn && globalThis.OneLabLocalWorkspace) {
  importRadarBtn.hidden = !samples.length;
  importRadarBtn.addEventListener('click', async () => {
    if (!samples.length) return;
    importRadarBtn.disabled = true;
    try {
      const response = await fetch('./_local/product-radar?action=manual-watch', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'content-type': 'application/json',
          'x-onelab-workspace-instance': globalThis.OneLabLocalWorkspace
        },
        body: JSON.stringify({samples})
      });
      if (!response.ok) throw Error();
      const body = await response.json();
      status.textContent = 'Đã nhập ' + body.accepted + ' mốc thủ công (độ chính xác theo ngày UTC) vào Radar. Trùng: ' +
        body.duplicate + ', bỏ qua: ' + body.rejected + '.';
      document.dispatchEvent(new Event('onelab-product-cards'));
    } catch {
      status.textContent = 'Chưa nhập được mốc thủ công vào Radar. Kiểm tra phiên OneLab local.';
    } finally {
      importRadarBtn.disabled = false;
    }
  });
}
})();

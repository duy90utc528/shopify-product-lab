(() => {
'use strict';
const workspace = globalThis.OneLabLocalWorkspace;
if (!workspace || document.querySelector('.disc-historical-view')) return;
const el = id => document.getElementById('product-radar-' + id);
const sourceNames = {
  shop: 'TikTok Shop',
  tiktok: 'TikTok Video',
  youtube: 'YouTube',
  local_report: 'Báo cáo local',
  community: 'Diễn đàn'
};
const permissionLabels = {
  allowed: 'Được phép',
  unknown: 'Chưa xác minh quyền',
  restricted: 'Hạn chế theo chính sách',
  revoked: 'Đã thu hồi quyền'
};
const scopeLabels = {
  market: 'Thị trường US',
  owned_account: 'Tài khoản sở hữu',
  partner: 'Catalog đối tác',
  manual_local: 'Thủ công (Watch)',
  unknown: 'Chưa rõ phạm vi'
};
const adapterLabels = {
  playwright: 'Python/Playwright',
  http_html: 'HTTPS công khai',
  chrome_manual: 'Chrome bấm tay',
  chrome_legacy: 'Chrome 1.3',
  chrome_auto: 'Chrome 1 chạm',
  local_file: 'Tệp báo cáo',
  manual_watch: 'Mốc thủ công',
  youtube_api: 'YouTube API',
  community_api: 'Stack Exchange API',
  legacy_0017: 'Dữ liệu cũ 0017'
};
const precisionLabels = {
  exact: 'số nguyên',
  rounded: 'rút gọn',
  lower_bound: 'cận dưới',
  missing: 'thiếu số',
  ambiguous: 'mơ hồ'
};
const relationLabels = {
  direct_product_link: 'Liên kết sản phẩm trực tiếp',
  report_id_pair: 'Cặp ID từ báo cáo',
  seller_confirmed: 'Người bán xác nhận',
  same_topic: 'Cùng chủ đề (chưa xác nhận cùng SKU)',
  rejected: 'Đã loại quan hệ'
};
const states = {
  saved: 'đã lưu',
  ok: 'đã lưu',
  verify: 'cần xác minh',
  verify_required: 'cần xác minh',
  login_required: 'cần đăng nhập',
  permission_unknown: 'chưa xác minh quyền nguồn',
  permission_denied: 'nguồn từ chối truy cập',
  permission_revoked: 'đã thu hồi quyền',
  source_disabled: 'đang tắt theo cấu hình',
  region_mismatch: 'sai khu vực (không phải US)',
  identity_changed: 'đổi mã sản phẩm/video',
  dom_changed: 'đổi cấu trúc trang',
  html_shell_only: 'HTML chỉ có vỏ trang',
  budget_exhausted: 'đã hết ngân sách ngày',
  unavailable: 'chưa đọc được',
  browser: 'kiểm tra Python và Playwright',
  process_lost: 'mất tiến trình thu thập',
  empty: 'không có kết quả',
  explicit_empty: 'nguồn báo không có kết quả',
  provider_not_configured: 'chưa cấu hình',
  provider_auth_failed: 'kiểm tra quyền API',
  rate_limited: 'đang tạm dừng (429)',
  provider_quota: 'hết hạn mức',
  pending: 'đang quét',
  running: 'đang chạy',
  blocked: 'bị chặn',
  failed: 'lỗi đọc',
  skipped: 'bỏ qua do lỗi cùng nguồn',
  cancelled: 'đã dừng'
};

const format = new Intl.NumberFormat('vi-VN', {maximumFractionDigits: 1});
const usd = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
const number = value => format.format(value);
const fmtTime = iso => iso ? new Date(iso).toLocaleString('vi-VN') : 'Chưa có';

let data = null;
let timer = null;
let pending = false;
let shown = 10;
let chromeBridge = {available: false, version: null, hasOptionalHostPermissions: false, active: false};

function node(tag, text, className) {
  const item = document.createElement(tag);
  item.textContent = text;
  if (className) item.className = className;
  return item;
}

function button(label, action) {
  const item = node('button', label, 'soft');
  item.type = 'button';
  item.addEventListener('click', action);
  return item;
}

function metricLabel(item) {
  if (item.metric === 'catalog_price') {
    return item.price != null ? usd.format(item.price) + ' (catalog — không phải số bán)' : 'Catalog (chưa có giá)';
  }
  const unit = item.metric === 'units_sold' ? ' đơn (báo cáo)' :
    item.source === 'shop' ? ' đã bán' : ' lượt xem';
  if (item.counter === null && !item.display) {
    return 'Chưa có số (' + (precisionLabels[item.precision] || 'thiếu') + ')';
  }
  // Never expand abbreviated labels like 2.1K into 2,100; show verbatim!
  const value = item.counter !== null ? number(item.counter) : item.display;
  return value + unit + ' [' + (precisionLabels[item.precision] || item.precision) + ']';
}

function guidanceForSource(src) {
  if (!src.enabled) return 'Nguồn đang tắt theo cấu hình hoặc nút tắt nguồn.';
  if (src.source === 'local_report') {
    return 'Chọn tệp CSV/TSV xuất từ tài khoản sở hữu hoặc đối tác ở mục Nhập báo cáo local bên dưới.';
  }
  if (src.permissionStatus === 'unknown') {
    return 'Chưa xác minh quyền tự động thu thập. Bấm Xác nhận có quyền nguồn nếu đủ căn cứ, hoặc dùng Chrome + tiện ích 1.4.';
  }
  if (src.permissionStatus === 'revoked') return 'Quyền nguồn đã bị thu hồi; ngừng thu thập tự động.';
  if (src.lastReason === 'verify_required') return 'Nguồn yêu cầu xác minh thủ công. Không tự vượt xác minh; bấm Mở TikTok để xác minh hoặc dùng Chrome.';
  if (src.lastReason === 'rate_limited') return 'Đang chờ hết thời gian tạm dừng 429 từ nguồn.';
  if (src.lastReason === 'region_mismatch') return 'Trang trả về sai khu vực (không phải US); đã chặn ghi vào chuỗi US.';
  return '';
}

function evidence(item, keyword) {
  const row = node('li', '');
  const link = node('a', item.title);
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.href = item.url;
  const fields = [
    sourceNames[item.source] || item.source,
    scopeLabels[item.data_scope] || item.data_scope,
    adapterLabels[item.adapter] || item.adapter,
    item.creator,
    metricLabel(item)
  ];
  if (item.price != null && item.metric !== 'catalog_price') {
    fields.push(usd.format(item.price) + (item.priceRole === 'from' ? ' (giá từ)' : ''));
  } else if (item.priceRole === 'ambiguous') {
    fields.push('Giá chưa rõ vai trò');
  }
  if (item.comments != null) fields.push(number(item.comments) + ' bình luận');
  if (item.publishedAt) fields.push('Đăng ' + item.publishedAt.slice(0, 10));
  if (item.reportPeriodStart && item.reportPeriodEnd) {
    fields.push('Kỳ báo cáo ' + item.reportPeriodStart + ' → ' + item.reportPeriodEnd);
  }
  fields.push('Đọc ' + item.day + (item.timePrecision === 'day' ? ' (theo ngày UTC)' : ''));
  row.append(link, node('p', fields.filter(Boolean).join(' · '), 'quiet'));

  // Explicit comparison status line — never show 0 sales when unmeasured!
  const statusParts = [item.comparisonLabel || 'Một mốc'];
  if (item.trend && item.trend.delta !== null) {
    const sign = item.trend.delta > 0 ? '+' : '';
    const line = sign + number(item.trend.delta) + ' ' + (item.trend.unitLabel || '') +
      ' (' + item.trend.from + ' → ' + item.trend.to + ')' +
      (item.trend.gapDays > 0 ? ' · thiếu ' + item.trend.gapDays + ' ngày giữa' : '');
    statusParts.push(line);
  }
  if (!item.fresh) statusParts.push('Mốc cũ (chưa có dữ liệu hôm nay)');
  if (item.recheckStatus && item.recheckStatus !== 'seen_again') {
    statusParts.push('Đo lại: ' + (states[item.recheckStatus] || item.recheckStatus));
  }
  row.append(node('p', statusParts.join(' · ')));

  // Separate prior exact reading when latest observation is missing a counter (C02)
  if (item.counter === null && item.priorExact) {
    row.append(node('p', 'Mốc cũ gần nhất có số nguyên: ' + number(item.priorExact.exact) +
      ' vào ngày ' + item.priorExact.day, 'quiet'));
  }

  // Relation & promotion status (T21)
  if (item.entity_kind === 'video' || item.confirmedLinks?.length) {
    const promo = item.promotionStatus === 'unknown' ? 'Chưa rõ quảng cáo/organic' : item.promotionStatus;
    row.append(node('p', 'Quan hệ: ' + (relationLabels[item.relation] || item.relation) + ' · ' + promo, 'quiet'));
  }

  if (item.series.length > 1) {
    const history = node('details', '');
    history.append(node('summary', 'Lịch sử · ' + item.series.length + ' mốc'));
    for (const sample of [...item.series].reverse()) {
      const sampleText = sample.day + ' · ' +
        metricLabel({...sample, source: item.source, metric: item.metric, priceRole: null}) +
        (sample.price != null ? ' · ' + usd.format(sample.price) : '') +
        ' · ' + (adapterLabels[sample.adapter] || sample.adapter || '');
      history.append(node('p', sampleText, 'quiet'));
    }
    row.append(history);
  }
  if (keyword && item.entity_kind === 'video') {
    row.append(button('Ghi nhận video', () => globalThis.OneLabDiscovery.startSocialLead(keyword, item.url)));
  }
  return row;
}

function groupCard(group, index) {
  const card = node('details', '', 'radar-product');
  const head = node('summary', '');
  const title = node('span', '', 'radar-product-title');
  const facts = [
    scopeLabels[group.dataScope] || group.dataScope,
    group.listings + ' listing',
    group.videos + ' video',
    group.creators + ' creator'
  ];
  if (group.confirmedRelation === 'same_topic') facts.push('chỉ cùng chủ đề');
  title.append(node('strong', group.name), node('small', facts.join(' · ')));

  const trend = node('span', '', 'radar-product-trend');
  let label = 'Một mốc';
  let tagClass = 'tag';
  if (!group.fresh) {
    label = 'Mốc cũ';
    tagClass = 'tag amber';
  } else if (group.tier === 4) {
    label = 'Listing & video cùng đổi';
    tagClass = 'tag green';
  } else if (group.tier === 3) {
    label = 'Bộ đếm bán có thay đổi';
    tagClass = 'tag green';
  } else if (group.tier === 2) {
    label = 'Lượt xem có thay đổi';
    tagClass = 'tag green';
  } else if (group.items.some(i => i.comparisonStatus === 'unchanged')) {
    label = 'Không đổi';
  } else if (group.items.some(i => i.comparisonStatus === 'decreased')) {
    label = 'Bộ đếm giảm';
    tagClass = 'tag amber';
  } else if (group.items.some(i => ['rounded', 'missing', 'unknown_basis', 'different_period', 'too_close'].includes(i.comparisonStatus))) {
    label = 'Chưa đo được';
  } else if (group.tier === 1) {
    label = 'Có listing và video';
  }
  trend.append(node('span', label, tagClass));

  const rates = [];
  if (group.salesRate !== null && group.salesRate > 0) rates.push('+' + number(group.salesRate) + ' bộ đếm/ngày');
  if (group.viewRate !== null && group.viewRate > 0) rates.push('+' + number(group.viewRate) + ' lượt xem/ngày');
  if (rates.length) trend.append(node('small', 'Mức cao nhất · ' + rates.join(' · ')));

  head.append(node('span', String(index + 1), 'radar-product-order'), title, trend);
  card.append(head);

  const tools = node('div', '', 'tools');
  if (group.keyword) {
    tools.append(button('Đối chiếu Google US', () => globalThis.OneLabDemand.select(
      {seed: group.keyword, name: group.name}, {context: 'Kiểm nhu cầu tìm kiếm cho “' + group.name + '”.'})));
    tools.append(button('Tạo ứng viên', () => globalThis.OneLabDiscovery.startSocialLead(group.keyword)));
  }
  const list = node('ul', '', 'disc-records');
  for (const item of group.items) list.append(evidence(item, group.keyword));
  card.append(tools, list);
  return card;
}

function renderGroups() {
  if (!data) return;
  const query = el('find').value.trim().toLowerCase();
  const source = el('source').value;
  const scopeFilter = el('scope').value;
  const filter = el('filter').value;
  const groups = (data.groups || []).filter(group => {
    if (scopeFilter === 'stale' && group.fresh) return false;
    if (scopeFilter && scopeFilter !== 'stale' && group.dataScope !== scopeFilter) return false;
    if (filter === 'growing' && group.tier < 2) return false;
    if (filter === 'multi' && group.creators < 2) return false;
    if (filter === 'unmeasured' && group.tier >= 2) return false;
    return (!source || group.items.some(row => row.source === source)) &&
      (group.name.toLowerCase().includes(query) || group.items.some(row => row.title.toLowerCase().includes(query)));
  });
  el('board').hidden = !(data.groups && data.groups.length);
  const measuredCount = groups.filter(g => g.tier >= 2).length;
  const staleCount = groups.filter(g => !g.fresh).length;
  const summaryParts = [groups.length + ' nhóm', measuredCount + ' nhóm có thay đổi hợp lệ'];
  if (staleCount) summaryParts.push(staleCount + ' nhóm là mốc cũ');
  el('count').textContent = summaryParts.join(' · ') + '.';
  const opened = new Set([...el('rows').querySelectorAll('details.radar-product[open] strong')].map(n => n.textContent));
  el('rows').replaceChildren(...groups.slice(0, shown).map((group, index) => {
    const card = groupCard(group, index);
    card.open = opened.has(group.name);
    return card;
  }));
  el('more').hidden = groups.length <= shown;
}

async function updateSourcePolicy(patch) {
  if (pending) return;
  pending = true;
  try {
    const params = new URLSearchParams({days: el('period').value, action: 'source-policy'});
    const response = await fetch('./_local/product-radar?' + params, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {'content-type': 'application/json', 'x-onelab-workspace-instance': workspace},
      body: JSON.stringify(patch)
    });
    if (!response.ok) throw Error();
    data = await response.json();
    renderSources();
    renderGroups();
  } catch {
    el('status').textContent = 'Không cập nhật được trạng thái nguồn.';
  } finally {
    pending = false;
  }
}

function renderSources() {
  const cards = [];
  let allowInteractiveTikTok = false;
  let showChromeHelp = false;

  for (const key of ['shop', 'tiktok', 'youtube', 'local_report', 'community']) {
    const src = data.sources?.[key];
    if (!src) continue;
    const card = node('article', '', 'radar-source-card');
    const head = node('header', '');
    head.append(node('strong', sourceNames[key] || key));
    const permTag = node('span', permissionLabels[src.permissionStatus] || src.permissionStatus,
      src.permissionStatus === 'allowed' ? 'tag green' : 'tag amber');
    head.append(permTag);
    card.append(head);

    const counts = [];
    if (key === 'community') {
      counts.push('Trạng thái: ' + (states[src.lastStatus] || src.lastStatus || 'chưa chạy'));
    } else {
      counts.push('Hôm nay: ' + src.todayIds + ' ID (' + src.todayExactIds + ' số nguyên)');
      counts.push('Tổng đang giữ: ' + src.totalIds + ' ID');
      if (src.watchlistDue > 0) {
        counts.push('Đo lại: ' + src.watchlistSeenToday + '/' + src.watchlistDue + ' tới hạn');
      }
      if (src.stale) counts.push('Mốc cũ (gần nhất ' + src.latestObservedDay + ')');
    }
    card.append(node('p', counts.join(' · ')));
    card.append(node('p', 'Thử gần nhất: ' + fmtTime(src.lastAttemptAt) + ' · Lưu gần nhất: ' + fmtTime(src.lastSuccessAt)));

    // Separate adapter traces (T24: Python failure & Chrome save never erase each other!)
    const adapterEntries = Object.entries(src.adapters || {});
    if (adapterEntries.length) {
      const wrap = node('div', '', 'radar-adapters');
      for (const [adapter, job] of adapterEntries) {
        const st = states[job.reason_code] || states[job.status] || job.status;
        const ok = job.status === 'saved' || job.status === 'empty';
        const unit = key === 'community' ? ' gợi ý' : ' ID';
        const txt = (adapterLabels[adapter] || adapter) + ': ' + st +
          (job.accepted_count > 0 ? ' (' + job.accepted_count + unit + ')' : '');
        wrap.append(node('span', txt, ok ? 'tag green' : 'tag amber'));
        if (['shop', 'tiktok'].includes(key) && adapter === 'playwright' && !ok) {
          showChromeHelp = true;
        }
      }
      card.append(wrap);
    }

    if (['shop', 'tiktok'].includes(key)) {
      if (src.enabled && src.permissionStatus === 'allowed') allowInteractiveTikTok = true;
      if (src.permissionStatus !== 'allowed' || src.lastStatus === 'blocked') showChromeHelp = true;
    }

    const guide = guidanceForSource(src);
    if (guide) card.append(node('p', guide));

    if (['shop', 'tiktok', 'youtube'].includes(key)) {
      const controls = node('div', '', 'tools');
      if (['shop', 'tiktok'].includes(key)) {
        if (src.permissionStatus !== 'allowed') {
          controls.append(button('Xác nhận có quyền nguồn', () => updateSourcePolicy({source: key, permissionStatus: 'allowed'})));
        } else {
          controls.append(button('Thu hồi quyền nguồn', () => updateSourcePolicy({source: key, permissionStatus: 'revoked'})));
        }
      }
      controls.append(button(src.enabled ? 'Tắt nguồn' : 'Bật nguồn', () => updateSourcePolicy({source: key, enabled: !src.enabled})));
      card.append(controls);
    }
    cards.push(card);
  }

  el('sources').replaceChildren(...cards);
  el('browser').hidden = !allowInteractiveTikTok;
  el('chrome').hidden = !showChromeHelp;
  el('chrome-run').hidden = !chromeBridge.available || !chromeBridge.hasOptionalHostPermissions || !allowInteractiveTikTok;
  el('chrome-perms').hidden = !chromeBridge.available || chromeBridge.hasOptionalHostPermissions;
  el('cancel').hidden = !data.active && !chromeBridge.active;
  el('daily').checked = data.enabled;

  const budget = data.budget;
  if (budget) {
    const gapNote = data.scheduleGaps?.length ? ' · Ngày thiếu lịch trước đó: ' + data.scheduleGaps.join(', ') : '';
    const proxyNote = data.proxy?.configured
      ? ' · Proxy US: ' + data.proxy.label + (data.proxy.error ? ' (' + data.proxy.error + ')' : '')
      : ' · Proxy US: chưa cấu hình (dùng VPN trên Chrome hoặc đặt WEBSHARE_API_KEY / ONELAB_RADAR_PROXY_URL)';
    el('budget').textContent = 'Ngân sách ngày ' + budget.day + ': phát hiện ' + budget.discoveryUsed + '/' +
      budget.discoveryLimit + ' trang · đo lại ' + budget.recheckUsed + '/' + budget.recheckLimit + ' lượt' + gapNote + proxyNote + '.';
  }

  const last = data.lastAttempt ? fmtTime(data.lastAttempt) : '';
  el('status').textContent = data.active ? 'Đang chạy lượt thu thập. Có thể bấm Dừng lượt quét bất cứ lúc nào.' :
    data.interrupted ? 'Lượt quét trước bị gián đoạn; dữ liệu đã lưu trước đó vẫn nguyên vẹn.' :
    last ? 'Thử gần nhất lúc ' + last + '. Mốc thiếu không bị đổi thành 0.' :
    'Bấm Tìm sản phẩm để quét các nguồn được phép, hoặc nhập tệp báo cáo local.';
}

function renderWatchlist() {
  const list = data.watchlist || [];
  el('watchlist-box').hidden = !list.length;
  if (!list.length) return;
  el('watchlist-summary').textContent = 'Danh sách ID cố định đang đo lại · ' + list.length + ' ID';
  el('watchlist').replaceChildren(...list.map(item => {
    const li = node('li', '');
    const a = node('a', item.title);
    a.href = item.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    const meta = [
      item.cohortId,
      '#' + item.position + ' (' + item.selectionReason + ')',
      'D0: ' + item.d0Day + ' [' + (precisionLabels[item.d0Precision] || item.d0Precision) + ']',
      'Gần nhất: ' + (item.lastObservedDay || '—'),
      item.comparisonLabel,
      item.recheckStatus ? 'Đo lại: ' + (states[item.recheckStatus] || item.recheckStatus) : ''
    ].filter(Boolean).join(' · ');
    li.append(a, node('p', meta, 'quiet'));
    return li;
  }));
}

function renderRuns() {
  const runs = data.recentRuns || [];
  if (!runs.length) {
    el('runs').replaceChildren(node('p', 'Chưa có lượt quét nào trong sổ nhật ký.', 'quiet'));
    return;
  }
  el('runs').replaceChildren(...runs.map(run => {
    const box = node('details', '');
    const title = fmtTime(run.started_at) + ' · ' + run.mode + ' · ' +
      (states[run.status] || run.status) + ' · ' + run.jobs.length + ' tác vụ';
    box.append(node('summary', title));
    const ul = node('ul', '');
    for (const j of run.jobs) {
      const parts = [
        (sourceNames[j.source] || j.source) + (j.sector ? ':' + j.sector : ''),
        j.job_kind,
        adapterLabels[j.adapter] || j.adapter || '—',
        states[j.status] || j.status
      ];
      if (j.reason_code) parts.push('lý do: ' + (states[j.reason_code] || j.reason_code));
      if (j.blocked_by_job_id) parts.push('dừng bởi tác vụ ' + j.blocked_by_job_id.slice(0, 8));
      if (j.attempted_at) parts.push('thử lúc ' + fmtTime(j.attempted_at));
      else parts.push('chưa mở trang');
      if (j.received_count || j.accepted_count) {
        parts.push('nhận ' + j.received_count + ' / lưu ' + j.accepted_count + ' / trùng ' + j.duplicate_count + ' / loại ' + j.rejected_count);
      }
      ul.append(node('li', parts.join(' · ')));
    }
    box.append(ul);
    return box;
  }));
}

function renderImports() {
  const imports = data.recentImports || [];
  el('import-history').replaceChildren(...imports.map(imp => {
    const parts = [
      imp.file_name,
      imp.source_kind,
      imp.status + (imp.revision > 1 ? ' (bản ' + imp.revision + ')' : ''),
      imp.report_period_start ? 'kỳ ' + imp.report_period_start + ' → ' + imp.report_period_end : '',
      imp.rows_accepted + ' dòng lưu',
      imp.error_code ? 'lỗi: ' + imp.error_code + (imp.error_line ? ' dòng ' + imp.error_line : '') : '',
      fmtTime(imp.imported_at)
    ].filter(Boolean);
    return node('li', parts.join(' · '));
  }));
}

async function refresh(action = '') {
  if (pending) return;
  clearTimeout(timer);
  pending = true;
  el('scan').disabled = el('browser').disabled = el('daily').disabled = el('period').disabled = true;
  try {
    const params = new URLSearchParams({days: el('period').value});
    if (action) params.set('action', action);
    const response = await fetch('./_local/product-radar?' + params, {
      cache: 'no-store',
      credentials: 'same-origin',
      ...(action ? {method: 'POST', headers: {'x-onelab-workspace-instance': workspace}} : {})
    });
    if (!response.ok) throw Error();
    const previous = data;
    data = await response.json();
    renderSources();
    renderWatchlist();
    renderRuns();
    renderImports();
    if (!data.active || !previous || JSON.stringify(data.status) !== JSON.stringify(previous.status)) {
      renderGroups();
    }
  } catch {
    el('status').textContent = 'Chưa đọc được Radar. Mở lại OneLab trên máy để kiểm tra phiên.';
    el('daily').checked = data?.enabled ?? false;
  } finally {
    pending = false;
    el('scan').disabled = el('browser').disabled = Boolean(data?.active);
    el('daily').disabled = el('period').disabled = false;
    if (data?.active || data?.enabled) timer = setTimeout(refresh, data.active ? 2500 : 60000);
  }
}

el('import-go').onclick = async () => {
  const input = el('import-file');
  const file = input.files?.[0];
  if (!file) {
    el('import-status').textContent = 'Chọn một tệp CSV hoặc TSV trước khi nhập.';
    return;
  }
  el('import-go').disabled = true;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    }
    const response = await fetch('./_local/product-radar?action=import-report', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {'content-type': 'application/json', 'x-onelab-workspace-instance': workspace},
      body: JSON.stringify({
        fileName: file.name,
        sourceKind: el('import-kind').value,
        accountKey: 'owner',
        contentBase64: btoa(binary)
      })
    });
    const body = await response.json();
    if (!response.ok) {
      el('import-status').textContent = 'Từ chối tệp: ' + (body.errorCode || body.error || 'không hợp lệ') +
        (body.errorLine ? ' tại dòng ' + body.errorLine : '') + '. Không ghi dở dữ liệu.';
    } else if (body.status === 'duplicate') {
      el('import-status').textContent = 'Tệp trùng hash đã nhập trước đó — bỏ qua không nhân bản.';
    } else {
      el('import-status').textContent = 'Đã nhập ' + body.rowsAccepted + ' dòng (' + body.status +
        (body.revision > 1 ? ', bản chỉnh ' + body.revision : '') + ').';
    }
    input.value = '';
    await refresh();
  } catch {
    el('import-status').textContent = 'Không đọc được tệp báo cáo.';
  } finally {
    el('import-go').disabled = false;
  }
};

document.addEventListener('onelab-social-ready', event => {
  const detail = event?.detail || {};
  chromeBridge = {
    available: Boolean(detail.available),
    version: detail.version || null,
    hasOptionalHostPermissions: Boolean(detail.hasOptionalHostPermissions),
    active: Boolean(detail.active)
  };
  if (data) renderSources();
});

document.addEventListener('onelab-radar-chrome-update', event => {
  const d = event?.detail || {};
  chromeBridge.active = d.state === 'running' || d.state === 'waiting_verify';
  if (d.state === 'waiting_verify') {
    el('status').textContent = 'Chrome đang chờ xác minh trên ' + (sourceNames[d.source] || d.source) + ' (tối đa 120 giây). Có thể bấm Dừng lượt quét.';
  } else if (d.state === 'completed') {
    el('status').textContent = 'Hoàn tất phiên đọc trên Chrome.';
  } else if (d.state === 'cancelled' || d.state === 'blocked' || d.state === 'failed') {
    el('status').textContent = 'Phiên Chrome dừng: ' + (states[d.reason] || d.reason || d.state) + '.';
  }
  void refresh();
});

document.getElementById('product-radar').hidden = false;
document.addEventListener('onelab-product-cards', () => {
  document.getElementById('product-radar').scrollIntoView({block: 'start'});
  void refresh();
});
el('scan').onclick = () => refresh('scan');
el('cancel').onclick = () => {
  if (chromeBridge.active) document.dispatchEvent(new CustomEvent('onelab-radar-chrome-cancel'));
  void refresh('cancel');
};
el('browser').onclick = () => refresh('browser');
el('chrome-run').onclick = () => {
  document.dispatchEvent(new CustomEvent('onelab-radar-chrome-start', {detail: {sources: ['shop', 'tiktok']}}));
};
el('chrome-perms').onclick = () => {
  document.dispatchEvent(new CustomEvent('onelab-radar-chrome-permissions'));
};
el('daily').onchange = () => refresh(el('daily').checked ? 'enable' : 'disable');
el('period').onchange = () => refresh();
el('more').onclick = () => { shown += 10; renderGroups(); };
for (const id of ['source', 'scope', 'filter', 'find']) el(id).oninput = () => { shown = 10; renderGroups(); };
document.dispatchEvent(new CustomEvent('onelab-radar-chrome-ping'));
void refresh();
})();

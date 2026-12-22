/* Market discovery and research workflow for discovery.html.
 * Strict CSP compliant: textContent / createElement only, zero innerHTML.
 */
(() => {
'use strict';
const workspace = globalThis.OneLabLocalWorkspace;
if (!workspace || document.querySelector('.disc-historical-view')) return;
const section = document.getElementById('autopilot-today');
if (!section) return;

const $ = id => document.getElementById('autopilot-' + id);
const node = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text !== undefined && text !== null) el.textContent = String(text);
  if (cls) el.className = cls;
  return el;
};
const linkNode = (href, text, cls = '') => {
  const a = document.createElement('a');
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.textContent = text;
  if (cls) a.className = cls;
  return a;
};

let state = { active: false, progress: null, planner: null, run: null, candidates: [], recentRuns: [] };
let pollTimer = null;
let selectedRunId = '';

const postHeaders = {
  'Content-Type': 'application/json',
  'x-onelab-workspace-instance': workspace
};

async function apiGet(params = '') {
  const res = await fetch('/_local/autopilot' + (params ? '?' + params : ''), {
    headers: { 'x-onelab-workspace-instance': workspace }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(data.error || ('HTTP ' + res.status));
  return data;
}

async function apiPost(action, body = {}) {
  const res = await fetch('/_local/autopilot?action=' + encodeURIComponent(action), {
    method: 'POST',
    headers: postHeaders,
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(data.message || data.error || ('HTTP ' + res.status));
  return data;
}

function selectedScopes() {
  const ids = ['scope-home', 'scope-pet', 'scope-craft'];
  const map = { 'scope-home': 'home_storage', 'scope-pet': 'pet_accessories', 'scope-craft': 'craft_kits' };
  const chosen = ids.filter(id => $(id)?.checked).map(id => map[id]);
  return chosen.length ? chosen : ['home_storage', 'pet_accessories', 'craft_kits'];
}

function setStatus(text, isWarning = false) {
  const st = $('status');
  if (!st) return;
  st.textContent = text || '';
  st.className = isWarning ? 'ap-status warn' : 'ap-status';
}

function openOrganicBrief(card, statusEl) {
  const payload = { ...(card.organicBriefSeed || {}), product: card.productName, primaryKeyword: card.primaryKeyword };
  if (card.agentInsight?.painAngle) {
    payload.pains = [card.agentInsight.painAngle, ...(payload.pains || [])].slice(0, 8);
  }
  const tab = globalThis.open('', '_blank');
  if (!tab) {
    statusEl.textContent = 'Trình duyệt chặn tab mới. Cho phép mở tab rồi bấm lại.';
    return;
  }
  try {
    tab.opener = null;
    tab.sessionStorage.setItem('onelab.organic-brief.handoff.v1', JSON.stringify(payload));
    tab.location.replace(new URL('./organic-brief.html', globalThis.location.href));
    statusEl.textContent = 'Đã mở Organic Brief điền sẵn cho “' + card.primaryKeyword + '”.';
  } catch {
    tab.close();
    statusEl.textContent = 'Không chuyển được dữ kiện sang Organic Brief.';
  }
}

function renderPillarBar(label, item) {
  const row = node('div', null, 'ap-pillar' + (item.available ? '' : ' missing'));
  const head = node('div', null, 'ap-pillar-head');
  head.append(
    node('span', label, 'ap-pillar-name'),
    node('strong', item.score + '/' + item.max, 'ap-pillar-score')
  );
  const track = node('div', null, 'ap-bar-track');
  const fill = node('div', null, 'ap-bar-fill');
  const pct = item.max > 0 ? Math.max(0, Math.min(100, Math.round((item.score / item.max) * 100))) : 0;
  fill.style.width = pct + '%';
  track.append(fill);
  row.append(head, track, node('p', item.summary, 'quiet ap-pillar-note'));
  return row;
}

function renderMuseInsight(insight) {
  const box = node('div', null, 'ap-muse-box');
  box.append(node('h4', 'Insight nâng cao từ ' + (insight.agentName || 'Muse Spark')));
  if (insight.updatedAt) {
    box.append(node('p', 'Cập nhật: ' + insight.updatedAt.slice(0, 16).replace('T', ' ') + ' UTC', 'quiet'));
  }
  if (insight.executiveTake) {
    const p = node('p');
    p.append(node('strong', 'Nhận định chiến lược: '), document.createTextNode(insight.executiveTake));
    box.append(p);
  }
  if (insight.painAngle) {
    const p = node('p');
    p.append(node('strong', 'Tâm lý & góc nỗi đau: '), document.createTextNode(insight.painAngle));
    box.append(p);
  }
  if (insight.hooks?.length) {
    box.append(node('p', 'Hook đề xuất:', 'ap-subhead'));
    const ul = node('ul');
    insight.hooks.forEach(h => ul.append(node('li', h)));
    box.append(ul);
  }
  if (insight.scripts?.length) {
    box.append(node('p', 'Kịch bản quay từ agent:', 'ap-subhead'));
    const ul = node('ul');
    insight.scripts.forEach(s => {
      const li = node('li');
      li.append(node('strong', '[' + (s.channel || 'Video') + '] ' + (s.title || '') + ': '),
        document.createTextNode((s.hook ? 'Hook: ' + s.hook + ' · ' : '') + (s.body || '') + (s.cta ? ' · CTA: ' + s.cta : '')));
      ul.append(li);
    });
    box.append(ul);
  }
  if (insight.objections?.length) {
    box.append(node('p', 'Phản biện khách mua:', 'ap-subhead'));
    const ul = node('ul');
    insight.objections.forEach(o => ul.append(node('li', o)));
    box.append(ul);
  }
  return box;
}

// Evidence editor. All user text is written via textContent/value.
function field(container, key, label, type = 'text', value = '') {
  const wrap = node('label', label);
  const el = node(Array.isArray(type) ? 'select' : 'input');
  el.name = key;
  if (Array.isArray(type)) {
    for (const [v, title] of [['', 'Chưa rõ'], ...type]) el.append(new Option(title, v));
  } else {
    el.type = type;
    if (type === 'number') {
      el.min = key === 'variableUsd' ? '0' : key === 'days' ? '1' : '0.01';
      el.step = key === 'days' ? '1' : '0.01';
    }
    if (key === 'zip') { el.pattern = '[0-9]{5}'; el.inputMode = 'numeric'; }
    if (type === 'url') el.placeholder = 'https://…';
  }
  el.value = value ?? '';
  wrap.append(el);
  container.append(wrap);
  return el;
}

function readFields(wrap) {
  const record = {};
  for (const el of wrap.querySelectorAll('input,select')) {
    if (el.disabled || !el.value.trim()) continue;
    record[el.name] = el.type === 'number' ? el.valueAsNumber : el.value.trim();
  }
  return record;
}

const siteOptions = Object.keys(OneLabMarketGap.markets).map(k => [k, OneLabMarketGap.markets[k]]);
const sameOptions = [['same', 'Tương đương'], ['different', 'Khác tính năng'], ['absent', 'Chưa tìm thấy']];
const rowFields = {
  complaints: [['note', 'Phản ánh của khách Mỹ'], ['url', 'Nguồn', 'url'], ['date', 'Ngày đăng', 'date']],
  comparisons: [['site', 'Sàn', siteOptions], ['match', 'Đánh giá', sameOptions], ['note', 'Bằng chứng / truy vấn đã kiểm tra'],
    ['priceUsd', 'Giá tới tay ($)', 'number'], ['days', 'Giao (ngày)', 'number'], ['zip', 'ZIP'],
    ['url', 'Liên kết trên sàn', 'url'], ['date', 'Ngày xem', 'date']],
  quotes: [['zip', 'ZIP'], ['landedUsd', 'Vốn giao ($)', 'number'], ['days', 'Giao (ngày)', 'number'],
    ['url', 'Nguồn báo giá', 'url'], ['date', 'Ngày báo giá', 'date']]
};

function rowEditor(form, title, key, rows) {
  const container = node('div', null, 'gap-rows');
  const add = node('button', '+ Thêm dòng', 'soft');
  add.type = 'button';
  const append = (data = {}) => {
    const line = node('div', null, 'gap-fields gap-row');
    const controls = {};
    for (const [name, label, type] of rowFields[key]) controls[name] = field(line, name, label, type, data[name]);
    const remove = node('button', 'Xóa dòng', 'text');
    remove.type = 'button';
    remove.onclick = () => { line.remove(); add.disabled = false; };
    if (controls.match) {
      const toggle = () => {
        for (const k of ['priceUsd', 'days', 'zip']) controls[k].disabled = controls.match.value === 'absent';
      };
      controls.match.onchange = toggle;
      toggle();
    }
    line.append(remove);
    container.append(line);
    add.disabled = container.children.length >= 20;
  };
  add.onclick = () => append();
  rows.forEach(append);
  form.append(node('h4', title), container, add);
  return () => [...container.children].map(readFields).filter(row => Object.keys(row).length);
}

function marketPanel(card) {
  const g = card.marketGap, e = g.economics;
  const box = node('div', null, 'gap-panel gap-' + g.status);
  const usd = n => n == null ? '—' : '$' + n.toFixed(2);
  const pills = node('div', null, 'gap-pills');
  const labels = { risk: 'Rủi ro', advantage: 'Lợi thế', supply: 'Nguồn hàng', landed: 'Vốn giao',
    margin: 'Lợi nhuận', competition: 'Đối thủ', gap: 'Nhu cầu', organic: 'Organic', growth: 'Xu hướng' };
  const tasks = node('ul');
  const states = { pass: 'Đạt', pending: 'Thiếu', reject: 'Loại' };
  for (const c of g.checks) {
    pills.append(node('span', labels[c.id] + ' · ' + states[c.state], 'gap-state gap-' + c.state));
    if (c.state !== 'pass') tasks.append(node('li', c.message));
  }
  const metrics = node('div', null, 'gap-metrics');
  for (const [label, value] of [
    ['Điểm cơ hội', g.score == null ? 'Chưa chấm' : g.score + ' / 100'],
    ['Trần vốn 35%', usd(e.maxCostUsd)], ['Vốn cao nhất · ' + e.zipCount + ' ZIP', usd(e.worstLandedUsd)],
    ['Vốn / giá bán', e.landedPct == null ? '—' : e.landedPct + '%'], ['Lãi đóng góp / đơn', usd(e.contributionUsd)]
  ]) {
    const tile = node('div');
    tile.append(node('span', label), node('strong', value));
    metrics.append(tile);
  }
  box.append(metrics, pills);
  const task = state.muse?.find(t => t.candidateKey === card.candidateKey);
  const action = { validate_sample: 'Kiểm mẫu trước khi thử organic', research: 'Xác minh dữ liệu còn thiếu',
    review_organic: 'Đối soát kết quả organic', stop: 'Dừng, không triển khai' }[task?.action];
  if (action) box.append(node('p', 'Muse · ' + action, 'quiet'));
  if (task?.results) {
    const r = task.results;
    box.append(node('h4', 'Kiểm chứng organic · ' + r.from + ' → ' + r.to),
      node('p', 'Phiên truy cập ' + (r.sessions ?? '—') + ' · Đơn báo cáo ' + (r.reportedOrders ?? '—') +
        ' · Đơn hoàn ' + (r.reportedRefunds ?? '—') + ' · Lãi báo cáo ' + usd(r.reportedProfitUsd)),
      node('p', 'Sổ đơn hàng · Đã giao và gắn được với nội dung organic ' + (r.deliveredOrganic ?? '—') +
        (r.needsReconciliation ? ' · Cần đối soát trước khi kết luận.' : ''), 'quiet'));
  }
  if (g.points) {
    const p = g.points;
    box.append(node('p', 'Khoảng trống ' + p.gap + '/25 · Lợi thế ' + p.advantage + '/25 · Tăng trưởng ' + p.growth +
      '/15 · Lãi ' + p.profit + '/15 · Organic ' + p.organic + '/10 · Mở rộng ' + p.scale + '/10', 'quiet'));
  }
  if (tasks.children.length) {
    const detail = node('details');
    detail.append(node('summary', 'Xem ' + tasks.children.length + ' điều kiện chưa đạt'), tasks);
    box.append(detail);
  }
  const drawer = node('details', null, 'gap-drawer');
  drawer.append(node('summary', 'Kiểm tra thị trường và giá vốn'));
  box.append(drawer);
  drawer.addEventListener('toggle', () => {
    if (!drawer.open || drawer.querySelector('form')) return;
    const form = node('form'), r = card.signals.review;
    const main = node('div', null, 'gap-fields');
    form.append(node('p', 'Chỉ ghi dữ kiện đã kiểm tra tại Mỹ. Dùng URL HTTPS tới trang cụ thể, bỏ phần sau dấu ? và #. Để trống nếu chưa biết.', 'quiet'), main);
    const inputs = [
      ['segment', 'Nhóm khách hàng'], ['problem', 'Vấn đề chưa được giải quyết'], ['sku', 'Mã SKU và biến thể'],
      ['priceUsd', 'Giá bán gồm giao hàng ($)', 'number'], ['variableUsd', 'Phí và dự phòng khác / đơn ($)', 'number'],
      ['edge', 'Lợi thế mua hàng', [['verified', 'Đã kiểm chứng'], ['none', 'Không có']]],
      ['reason', 'Lý do mua từ cửa hàng'], ['proofUrl', 'Nguồn chứng minh lợi thế', 'url'],
      ['organicPlan', 'Cách tiếp cận organic'], ['organicUrl', 'Nguồn xác minh kênh', 'url'],
      ['supply', 'Nguồn cung', [['ready', 'Ổn định'], ['blocked', 'Không đáp ứng']]],
      ['risk', 'An toàn và sở hữu trí tuệ', [['clear', 'Đã rà soát'], ['blocked', 'Có rủi ro lớn']]],
      ['riskNote', 'Kết quả rà soát'], ['reviewedOn', 'Ngày xác minh', 'date']
    ];
    for (const [key, label, type] of inputs) field(main, key, label, type, key === 'priceUsd' ? card.priceUsd : r[key]);
    const complaints = rowEditor(form, 'Phản ánh tại Mỹ · 2 nguồn trong 90 ngày', 'complaints', r.complaints);
    const comparisons = rowEditor(form, 'Đối chiếu Amazon, Walmart, Temu và TikTok Shop · cùng ZIP trong 30 ngày', 'comparisons', r.comparisons);
    const quotes = rowEditor(form, 'Báo giá cùng SKU · gồm hàng, vận chuyển và thuế cho 3 ZIP trong 30 ngày', 'quotes', r.quotes);
    const save = node('button', 'Lưu và đánh giá lại', 'primary');
    const msg = node('p', '', 'quiet');
    msg.setAttribute('role', 'status');
    const footer = node('div', null, 'tools');
    footer.append(save, msg);
    form.append(footer);
    form.onsubmit = async ev => {
      ev.preventDefault();
      const { priceUsd, ...review } = readFields(main);
      Object.assign(review, { complaints: complaints(), comparisons: comparisons(), quotes: quotes() });
      save.disabled = true;
      try {
        const result = await apiPost('review-gap', { runId: state.run.runId, candidateKey: card.candidateKey,
          revision: card.reviewRevision, priceUsd: priceUsd ?? null, review });
        state.candidates = result.candidates;
        $('filter').value = '';
        renderAll();
        setStatus(card.primaryKeyword + ' · ' + result.card.verdictLabel + ' · ' + result.card.marketGap.next);
        [...$('cards').children].find(c => c.dataset.candidateKey === card.candidateKey)?.scrollIntoView({ block: 'start' });
      } catch (err) {
        msg.textContent = err.message === 'review_revision_conflict' ? 'Thẻ đã thay đổi. Tải lại để xem bản mới.' :
          'Chưa lưu. Kiểm tra lại thông tin và các dòng chưa đủ dữ liệu (' + err.message + ').';
      } finally { save.disabled = false; }
    };
    drawer.append(form);
  });
  return box;
}

function setupIntake() {
  const form = $('intake'), wrap = $('need-fields');
  for (const [key, label, type] of [
    ['segment', 'Nhóm khách Mỹ'], ['problem', 'Vấn đề lặp lại'], ['keyword', 'Từ khóa giải pháp (tiếng Anh)'],
    ...rowFields.complaints
  ]) field(wrap, key, label, type);
  form.onsubmit = async ev => {
    ev.preventDefault();
    const file = $('needs-file').files[0];
    const msg = $('intake-status');
    $('create-needs').disabled = true;
    try {
      if (file?.size > 750 * 1024) throw Error('Tệp vượt quá 750 KB.');
      const records = file ? JSON.parse(await file.text()) : [readFields(wrap)];
      const result = await apiPost('discover-needs', { records });
      selectedRunId = result.run.runId;
      $('filter').value = $('search').value = '';
      form.reset();
      form.closest('details').open = false;
      msg.textContent = '';
      await refresh(selectedRunId);
    } catch (err) {
      msg.textContent = 'Kiểm tra 6 trường, từ khóa chỉ gồm chữ cái tiếng Anh, số và khoảng trắng, URL HTTPS không có tham số. ' + err.message;
    } finally { $('create-needs').disabled = false; }
  };
}
setupIntake();

function renderCard(card) {
  const article = node('article', null, 'ap-card verdict-' + card.verdict);
  article.dataset.candidateKey = card.candidateKey;

  // Header
  const head = node('div', null, 'ap-card-head');
  const titleWrap = node('div', null, 'ap-title-wrap');
  const topMeta = node('div', null, 'ap-meta-row');
  topMeta.append(
    node('span', '#' + card.rank, 'ap-rank'),
    node('span', card.sectorLabel, 'ap-chip'),
    node('span', card.verdictLabel, 'ap-badge verdict-' + card.verdict),
    node('span', card.confidenceLabel, 'ap-badge conf-' + card.confidence)
  );
  titleWrap.append(
    topMeta,
    node('h3', card.productName, 'ap-card-title'),
    node('p', 'Từ khóa chính (US): ' + card.primaryKeyword + (card.priceUsd ? ' · Giá test: $' + card.priceUsd : ''), 'quiet ap-keyword-line')
  );

  const scoreBox = node('div', null, 'ap-score-box');
  scoreBox.append(
    node('div', String(card.score), 'ap-score-num'),
    node('div', '/ 100 tín hiệu', 'ap-score-sub')
  );
  head.append(titleWrap, scoreBox);
  article.append(head);

  // Evaluation summary
  article.append(node('p', card.evaluation?.summary || '', 'ap-summary'));

  article.append(marketPanel(card));

  // 5-pillar transparent score breakdown
  const pillars = node('div', null, 'ap-pillars');
  const b = card.breakdown;
  pillars.append(
    renderPillarBar('Nhu cầu Mỹ (Planner)', b.demand),
    renderPillarBar('Nỗi đau thật', b.pain),
    renderPillarBar('Bằng chứng video US', b.video),
    renderPillarBar('Đà 4 tuần (Trends)', b.trends),
    renderPillarBar('Hợp Shopify organic', b.organicFit)
  );
  article.append(pillars);

  // Two-column Evaluation & Marketing Insights
  const grid = node('div', null, 'ap-two-col');

  // Column 1: Evaluation
  const evalCol = node('div', null, 'ap-panel');
  evalCol.append(node('h4', 'Chất lượng tín hiệu'));
  if (card.evaluation?.whyTest?.length) {
    evalCol.append(node('p', 'Dữ liệu đã thu thập', 'ap-subhead'));
    const ul = node('ul');
    card.evaluation.whyTest.forEach(item => ul.append(node('li', item)));
    evalCol.append(ul);
  }
  if (card.evaluation?.risks?.length) {
    evalCol.append(node('p', 'Rủi ro chính cần chặn:', 'ap-subhead'));
    const ul = node('ul');
    card.evaluation.risks.forEach(item => ul.append(node('li', item)));
    evalCol.append(ul);
  }
  if (card.evaluation?.suggestedPriceBandUsd) {
    const pb = card.evaluation.suggestedPriceBandUsd;
    evalCol.append(node('p', `Khung giá bán lẻ Mỹ tham khảo: $${pb.min}–$${pb.max} (${pb.note})`, 'quiet'));
  }
  if (card.evaluation?.stopConditions?.length) {
    const det = node('details');
    det.append(node('summary', 'Điều kiện dừng (không đốt tiền/công)'));
    const ul = node('ul');
    card.evaluation.stopConditions.forEach(item => ul.append(node('li', item)));
    det.append(ul);
    evalCol.append(det);
  }

  // Column 2: Marketing Insights ("Eyes marketing inside")
  const mktCol = node('div', null, 'ap-panel');
  const mi = card.marketingInsights || {};
  mktCol.append(node('h4', 'Giả thuyết nội dung'));
  if (mi.buyerTrigger) {
    const p = node('p');
    p.append(node('strong', 'Khoảnh khắc khách muốn mua: '), document.createTextNode(mi.buyerTrigger));
    mktCol.append(p);
  }
  if (mi.visualHooks?.length) {
    mktCol.append(node('p', '3 góc Hook hình ảnh 3 giây đầu:', 'ap-subhead'));
    const ul = node('ul');
    mi.visualHooks.forEach(h => {
      const li = node('li');
      li.append(node('strong', h.type + ': '), document.createTextNode('“' + h.hookEn + '” — ' + h.sceneVi));
      ul.append(li);
    });
    mktCol.append(ul);
  }
  if (mi.channelPriority?.length) {
    mktCol.append(node('p', 'Thứ tự kênh ưu tiên (giai đoạn organic):', 'ap-subhead'));
    const ol = node('ol');
    mi.channelPriority.forEach(ch => {
      const li = node('li');
      li.append(node('strong', ch.channel + ': '), document.createTextNode(ch.why));
      ol.append(li);
    });
    mktCol.append(ol);
  }
  if (mi.competitorVideoGap) {
    const p = node('p');
    p.append(node('strong', 'Kẽ hở video đối thủ: '), document.createTextNode(mi.competitorVideoGap));
    mktCol.append(p);
  }

  // Evidence links (Stack Exchange pains + YouTube US demos + SEO cluster)
  const evDetails = node('details');
  evDetails.append(node('summary', 'Bằng chứng gốc & cụm từ khóa SEO (' + (card.evidenceLinks?.length || 0) + ' link)'));
  if (mi.seoCluster?.supportingKeywords?.length) {
    const kwLine = mi.seoCluster.supportingKeywords
      .map(k => k.keyword + (k.volume !== null ? ' (' + k.volume.toLocaleString('en-US') + '/th)' : ''))
      .join(' · ');
    evDetails.append(node('p', 'Cụm SEO: ' + kwLine, 'quiet'));
  }
  if (card.evidenceLinks?.length) {
    const ul = node('ul');
    card.evidenceLinks.forEach(ev => {
      const li = node('li');
      li.append(node('span', '[' + ev.label + '] '), linkNode(ev.url, ev.title || ev.url));
      ul.append(li);
    });
    evDetails.append(ul);
  } else {
    evDetails.append(node('p', 'Chưa có link nguồn trực tiếp cho ứng viên này.', 'quiet'));
  }
  mktCol.append(evDetails);

  grid.append(evalCol, mktCol);
  const details = node('details', null, 'gap-research');
  details.append(node('summary', 'Nguồn, tín hiệu và giả thuyết nội dung'), grid);
  article.append(details);

  // Two-way Muse Spark insight block (when Muse has written back into SQLite)
  if (card.agentInsight) {
    article.append(renderMuseInsight(card.agentInsight));
  }

  // Interactive actions bar
  const cardStatus = node('p', '', 'quiet ap-card-status');
  cardStatus.setAttribute('role', 'status');

  const actions = node('div', null, 'tools ap-actions');
  const briefBtn = node('button', 'Lập Organic Brief', 'primary');
  briefBtn.type = 'button';
  briefBtn.disabled = card.marketGap.status !== 'eligible';
  briefBtn.addEventListener('click', async () => {
    const runId = state.run.runId;
    try {
      const current = await apiGet('runId=' + encodeURIComponent(runId));
      const latest = current.candidates.find(c => c.candidateKey === card.candidateKey);
      if (latest?.marketGap.status !== 'eligible') {
        cardStatus.textContent = latest?.marketGap.next || 'Tải lại thẻ để kiểm tra.';
        return;
      }
      openOrganicBrief(latest, cardStatus);
    } catch (err) { cardStatus.textContent = err.message; }
  });

  const promoBtn = node('button', card.opportunityId ? 'Mở Hồ sơ cơ hội' : 'Tạo Hồ sơ cơ hội', 'soft');
  promoBtn.type = 'button';
  promoBtn.disabled = !card.opportunityId && card.marketGap.status !== 'eligible';
  promoBtn.addEventListener('click', async () => {
    if (card.opportunityId) {
      globalThis.open('./opportunity.html?case=' + encodeURIComponent(card.opportunityId), '_blank', 'noopener,noreferrer');
      return;
    }
    promoBtn.disabled = true;
    cardStatus.textContent = 'Đang tạo Hồ sơ cơ hội…';
    try {
      const res = await apiPost('promote', { runId: state.run?.runId, candidateKey: card.candidateKey });
      card.opportunityId = res.id;
      promoBtn.textContent = 'Mở Hồ sơ cơ hội';
      cardStatus.textContent = 'Đã tạo Hồ sơ cơ hội #' + res.id.slice(0, 8) + '.';
    } catch (err) {
      cardStatus.textContent = 'Chưa tạo được Hồ sơ cơ hội: ' + err.message;
    } finally {
      promoBtn.disabled = false;
    }
  });

  const plannerBtn = node('button', 'Tra Keyword Planner', 'soft');
  plannerBtn.type = 'button';
  plannerBtn.addEventListener('click', async () => {
    plannerBtn.disabled = true;
    cardStatus.textContent = 'Đang tra Keyword Planner Mỹ cho “' + card.primaryKeyword + '”…';
    try {
      const res = await apiPost('lookup-planner', {
        runId: state.run?.runId,
        candidateKey: card.candidateKey,
        keyword: card.primaryKeyword
      });
      if (Array.isArray(res.candidates)) {
        state.candidates = res.candidates;
        renderAll();
      }
      setStatus('Đã cập nhật Keyword Planner cho “' + card.primaryKeyword + '”.');
    } catch (err) {
      cardStatus.textContent = 'Keyword Planner: ' + err.message;
    } finally {
      plannerBtn.disabled = false;
    }
  });

  actions.append(briefBtn, promoBtn, plannerBtn);
  article.append(actions);

  // Per-card Trends CSV + Price drawer
  const drawer = node('details', null, 'ap-trends-drawer');
  drawer.append(node('summary', 'Gắn CSV Google Trends 12 tháng / Rising & giá bán thử để chấm lại điểm'));
  const urls = card.trendsUrls || {};
  const linkRow = node('div', null, 'tools ap-trends-links');
  if (urls.shopping12m) linkRow.append(linkNode(urls.shopping12m, 'Trends Shopping 12T (US)', 'soft btn'));
  if (urls.shopping90dRising) linkRow.append(linkNode(urls.shopping90dRising, 'Shopping 90N Rising', 'soft btn'));
  if (urls.web12m) linkRow.append(linkNode(urls.web12m, 'Web 12T (US)', 'soft btn'));
  if (urls.youtube12m) linkRow.append(linkNode(urls.youtube12m, 'YouTube 12T (US)', 'soft btn'));
  drawer.append(linkRow);

  const formGrid = node('div', null, 'tools ap-trends-inputs');
  const propLabel = node('label', 'Bề mặt Trends ');
  const propSel = document.createElement('select');
  [['shopping', 'Google Shopping'], ['web', 'Web Search'], ['youtube', 'YouTube Search']].forEach(([v, t]) => {
    const o = document.createElement('option'); o.value = v; o.textContent = t; propSel.append(o);
  });
  propLabel.append(propSel);

  const fileLabel = node('label', 'CSV 12 tháng ');
  const fileIn = document.createElement('input');
  fileIn.type = 'file';
  fileIn.accept = '.csv,text/csv';
  fileLabel.append(fileIn);

  const priceLabel = node('label', 'Giá bán thử (USD) ');
  const priceIn = document.createElement('input');
  priceIn.type = 'number';
  priceIn.min = '1';
  priceIn.max = '999';
  priceIn.step = '0.01';
  priceIn.placeholder = String(card.evaluation?.suggestedPriceBandUsd?.min || 29);
  if (card.priceUsd != null) priceIn.value = String(card.priceUsd);
  priceLabel.append(priceIn);

  const risingLabel = node('label', 'Rising queries (tùy chọn) ');
  const risingIn = document.createElement('input');
  risingIn.type = 'text';
  risingIn.maxLength = 300;
  risingIn.placeholder = 'vd: pet hair remover couch, +350%';
  risingLabel.append(risingIn);

  const applyBtn = node('button', 'Chấm lại điểm', 'soft');
  applyBtn.type = 'button';
  applyBtn.addEventListener('click', async () => {
    applyBtn.disabled = true;
    cardStatus.textContent = 'Đang tính lại điểm từ Trends & giá…';
    try {
      let csvText = '';
      if (fileIn.files?.[0]) {
        if (fileIn.files[0].size > 500000) throw Error('CSV vượt 500 KB.');
        csvText = await fileIn.files[0].text();
      }
      const priceVal = priceIn.value.trim();
      const risingText = risingIn.value.trim();
      if (!csvText && !risingText && !priceVal) {
        throw Error('Chọn tệp CSV Trends, nhập Rising hoặc nhập giá bán thử trước.');
      }
      const res = await apiPost('attach-trends', {
        runId: state.run?.runId,
        candidateKey: card.candidateKey,
        csvText,
        risingText,
        property: propSel.value,
        ...(priceVal ? { priceUsd: Number(priceVal) } : {})
      });
      state.candidates = res.candidates || state.candidates;
      renderAll();
      setStatus('Đã cập nhật điểm cho “' + card.primaryKeyword + '”: ' + res.card.score + '/100.');
    } catch (err) {
      cardStatus.textContent = 'Không tính lại được: ' + err.message;
    } finally {
      applyBtn.disabled = false;
    }
  });

  formGrid.append(propLabel, fileLabel, priceLabel, risingLabel, applyBtn);
  drawer.append(formGrid);
  article.append(drawer, cardStatus);
  return article;
}

function dailyEvidencePanel(data) {
  const panel = node('article', null, 'gap-panel');
  const names = {ali1688:'1688', taobao:'Taobao', amazon:'Amazon', walmart:'Walmart', temu:'Temu', tiktokShop:'TikTok Shop', trends:'Google Trends'};
  const money = (c,unit='$') => c == null ? 'chưa rõ' : unit + (c/100).toFixed(2);
  const pc = v => v == null ? 'chưa đủ dữ liệu' : (v > 0 ? '+' : '') + v.toLocaleString('vi-VN') + '%';
  panel.append(node('h3', 'Đối chiếu sau khi tìm vấn đề' + (data.query ? ' · ' + data.query : '')));
  if (data.chinaQuery) panel.append(node('p','Từ khóa tìm nguồn hàng · ' + data.chinaQuery,'quiet'));
  const stock = node('details');
  stock.append(node('summary','Lịch sử thu thập · ba kỳ 28 ngày đã kết thúc'));
  for (const [site,sample] of Object.entries(data.sample)) {
    stock.append(node('p',site + ' · số ngày đọc được ' + sample.coverage.join(' / ') +
      (sample.periods ? ' · số URL mới thấy ' + sample.periods.totals.map(n => n ?? '—').join(' / ') +
        ' · ' + pc(sample.periods.changePct) : ' · chưa đủ hai kỳ')));
  }
  stock.append(node('p','Mẫu phụ thuộc phạm vi tìm kiếm. Mức thay đổi này chỉ mô tả các liên kết mới thấy.','quiet'));
  panel.append(stock);
  for (const s of data.series) {
    const label = s.metric === 'searches' ? 'Lượt tìm kiếm ước tính tại Mỹ' : 'Số sản phẩm bán ước tính của 50 tin Amazon Mỹ';
    const line = node('p');
    line.append(linkNode(s.url,label + ' ↗'), document.createTextNode(' · ' + s.start + ' → ' + s.end +
      ' · tháng cuối ' + s.last.toLocaleString('vi-VN') + ' · so với tháng trước ' + pc(s.changePct) +
      ' · ba tháng gần nhất so với ba tháng trước ' + pc(s.threeMonths.changePct) +
      ' · so với đỉnh ' + pc(s.peakGapPct) + ' · cách ngày quét ' + s.ageDays + ' ngày'));
    panel.append(line);
  }
  if (!data.series.length && !data.weekly) panel.append(node('p','Chưa có lịch sử tìm kiếm cho truy vấn này.','quiet'));
  if (data.weekly?.stale) panel.append(node('p','Chuỗi Trends đã cũ. Cần cập nhật tuần mới.'));
  const suppliers = node('details');
  suppliers.append(node('summary','Nguồn hàng · ' + data.suppliers.length + ' lựa chọn'));
  for (const s of data.suppliers) {
    const line = node('p');
    line.append(linkNode(s.sourceUrl || s.url,names[s.site] + ' · ' + s.title + ' ↗'),
      document.createTextNode(' · ' + (s.variant || 'chưa rõ cỡ') + ' · ' + money(s.priceFen,'¥') +
        (s.promoFen ? ' · ưu đãi ' + money(s.promoFen,'¥') : '') +
        ' · tối thiểu ' + (s.moq ?? 'chưa rõ') + ' · phí nội địa ' + money(s.domesticFen,'¥') +
        (s.onePcDomesticFen ? ' · một chiếc gồm phí nội địa ' + money(s.onePcDomesticFen,'¥') : '') +
        (s.fresh ? '' : ' · giá cũ') + (s.origin === 'reported' ? ' · nguồn trung gian ' : ' ')));
    if (s.sourceUrl && s.url) line.append(linkNode(s.url, 'Mở trên sàn ↗'));
    suppliers.append(line);
  }
  panel.append(suppliers, node('p','Giá tại Trung Quốc chưa gồm chi phí giao tới Mỹ. Cần báo giá cùng mẫu cho ba ZIP.','quiet'));
  const c = data.competition;
  const offers = node('details');
  offers.append(node('summary', 'So sánh trên bốn sàn · ' + c.offers.length + ' tin'));
  const labels = {same:'cùng mẫu', similar:'cùng loại theo tiêu đề', other:'khác loại hoặc bộ', unknown:'chưa khớp'};
  for (const [site,summary] of Object.entries(c.coverage)) {
    offers.append(node('h4',names[site] + ' · ' + summary.listings + ' tin · ' + summary.confirmed + ' đã xác nhận cùng mẫu và ZIP'));
    if (summary.askingRangeCents) {
      const [min,max] = summary.askingRangeCents;
      offers.append(node('p','Giá niêm yết trong mẫu, chưa kiểm tra cùng mẫu và vận chuyển · ' + money(min) +
        (min === max ? '' : ' – ' + money(max)), 'quiet'));
    }
    for (const row of c.offers.filter(r => r.site === site)) {
      const line = node('p');
      line.append(linkNode(row.sourceUrl || row.url,row.title + ' ↗'),
        document.createTextNode((row.variant ? ' · ' + row.variant : '') + ' · ' + labels[row.match] + ' · hàng ' + money(row.priceCents) +
          ' · giao ' + money(row.shippingCents) + ' · tổng ' + money(row.totalCents) +
          (row.zip ? ' · ZIP ' + row.zip : '') + (row.days ? ' · ' + row.days + ' ngày' : '') +
          (!row.current ? ' · giá cũ' : '') + (row.origin === 'reported' ? ' · nguồn trung gian' :
            row.origin === 'indexed' ? ' · trích đoạn' : '') + (row.verdict === 'undercut' ? ' · đối thủ có lợi thế' : '')));
      offers.append(line);
    }
  }
  if (c.lowestCents != null) panel.append(node('p','Tổng hàng và giao thấp nhất trong mẫu tham khảo ' + money(c.lowestCents) +
    ' · nếu bán bằng mức này, vốn giao tối đa ' + money(c.landedLimitCents) + ' theo ngưỡng ' + c.maxLandedPct + '%.'));
  panel.append(offers, node('strong',c.decision === 'undercut' ? 'Có đối thủ cùng mẫu, giá và thời gian giao bằng hoặc tốt hơn.' :
    c.decision === 'review' ? 'Đã có đối chiếu cùng ZIP. Tiếp tục kiểm tra độ phủ và chi phí.' : 'Chưa đủ bằng chứng để kết luận lợi thế cạnh tranh.'));
  for (const [k,v] of Object.entries(data.providers)) if (v !== 'ok') {
    panel.append(node('p', names[k] + ' · ' + (v === 'missing_key' ? 'chưa cấu hình khóa' : v === 'empty' ? 'chưa có dữ liệu' : 'chưa đọc được dữ liệu hợp lệ'), 'quiet'));
  }
  if (data.skippedPages) panel.append(node('p',data.skippedPages + ' trang chưa nhận diện được định dạng.','quiet'));
  return panel;
}

function displayStudy(study) {
  const view = $('study');
  view.replaceChildren();
  const online = $('online');
  online.disabled = !state.searchConfigured;
  if (online.disabled) online.checked = false;
  $('availability').textContent = online.disabled
    ? 'Chưa cấu hình tìm kiếm. Nhập tệp từ Muse hoặc xem ví dụ có nguồn.'
    : 'Tìm kiếm trực tuyến tùy chọn. Kết quả chỉ là đầu mối nghiên cứu.';
  if (!study) return;
  if (study.daily) {
    const d = study.daily;
    const label = d.channel === 'brave' ? 'Brave Search' : 'Tệp kết quả tìm kiếm';
    view.append(node('p', 'BÁO CÁO HẰNG NGÀY · ' + d.day + ' · ' + label, 'eyebrow'));
    const nav = node('div', null, 'tools');
    for (const r of state.recentRuns.filter(r => r.trigger === 'daily' && r.runDay === d.day)) {
      const button = node('button', r.summary?.topic || r.runId, 'soft');
      button.type = 'button';
      button.disabled = r.runId === state.run.runId;
      button.onclick = () => { selectedRunId = r.runId; refresh(selectedRunId); };
      nav.append(button);
    }
    view.append(nav);
  }
  view.append(node('h3', study.topic), node('p', study.unique + ' tín hiệu riêng biệt · ' + study.duplicates +
    ' trùng · ' + study.discarded + ' bị bỏ qua · ' + study.problems.length + ' vấn đề lặp lại · ' + study.requests + ' lượt gọi API', 'quiet'));
  if (study.daily) {
    const d = study.daily;
    const detail = node('article', null, 'gap-panel');
    detail.append(node('h3', 'Hệ thống phát hiện gì?'),
      node('p', d.newDiscussions + ' thảo luận mới thấy · ' + d.discussions + ' trong mẫu theo dõi · ' + d.dated + ' có thông tin ngày'),
      node('p', 'Cụm lặp trong các bài có câu hỏi hoặc phàn nàn · ' +
        (d.terms.map(t => t.word + ' (' + t.mentions + ')').join(' · ') || 'Chưa đủ dữ liệu')));
    if (d.alternative) detail.append(node('strong', 'Kiểm tra nhu cầu thay thế “' + d.alternative.avoid + '”'),
      node('p', d.alternative.urls.length + ' bài có cách diễn đạt từ chối hoặc khó sử dụng. Đọc từng nguồn để xác minh.'),
      ...d.alternative.urls.map((url, i) => linkNode(url, 'Bài ' + (i + 1) + ' ↗ ')));
    if (d.focus) detail.append(node('p', 'Từ khóa hệ thống tự mở rộng · ' + d.focus));
    detail.append(node('p', 'Trending Now Mỹ 24 giờ · ' + (d.trend.checked ?
      d.trend.checked + ' tiêu đề · ' + (d.trend.matched.join(', ') || 'Không trùng khớp') : 'Chưa đọc được'), 'quiet'),
      node('p', 'Số bài mới thấy phụ thuộc vào phạm vi quét. Cần Trends theo tuần và bằng chứng Mỹ trước khi kết luận.', 'quiet'));
    view.append(detail);
    if (d.evidence) view.append(dailyEvidencePanel(d.evidence));
  }
  const status = { restricted: 'hạn chế truy cập', no_usable_rows: 'không có bài hợp lệ', quota: 'hết hạn mức', imported: 'đã nhập', not_scanned: 'chưa quét', skipped: 'đã dừng',
    empty: 'chưa có kết quả', unavailable: 'không truy cập được', ok: 'đã tìm' };
  const sources = node('div', null, 'gap-pills');
  const names = { reddit: 'Reddit', facebook: 'Facebook', tiktok: 'TikTok', kickstarter: 'Kickstarter', ali1688: '1688',
    taobao: 'Taobao', amazon: 'Amazon', walmart: 'Walmart', temu: 'Temu', tiktokShop: 'TikTok Shop', cj: 'CJ' };
  for (const [k, s] of Object.entries(study.sources)) {
    const label = (s.count ? s.count + ' · ' : '') + (status[s.status] || s.status);
    sources.append(node('span', (names[k] || k) + ' · ' + label, 'ap-source-pill'));
  }
  view.append(sources);
  if (!study.trends.length) view.append(node('p', 'Chưa có chuỗi Google Trends để đo tốc độ tăng.', 'quiet'));
  for (const t of study.trends) {
    const value = t.accelerating === null ? 'Thiếu kỳ so sánh hoặc dữ liệu yếu' :
      'Thay đổi 4 tuần ' + t.percent + '% · gia tốc tối thiểu ' + t.lowerAccelerationPp + ' điểm phần trăm';
    view.append(node('p', t.term + ' · ' + value));
  }
  function references(title, rows) {
    const detail = node('details');
    detail.append(node('summary', title + ' (' + rows.length + ')'));
    if (!rows.length) detail.append(node('p', 'Chưa có nguồn phù hợp trong mẫu này.', 'quiet'));
    const list = node('ul');
    for (const r of rows) {
      const item = node('li');
      item.append(linkNode(r.url, r.source + ' · ' + (r.date || 'chưa rõ ngày')),
        document.createTextNode(' — ' + [r.title, r.text].filter(Boolean).join(' · ')));
      if (r.recentLaunch !== undefined) item.append(node('small', r.recentLaunch == null ? ' · Chưa rõ ngày ra mắt' :
        r.recentLaunch ? ' · Trong 90 ngày' : ' · Ra mắt đã hơn 90 ngày'));
      if (r.indexOnly) item.append(node('small', ' · Trích đoạn chưa kiểm chứng'));
      list.append(item);
    }
    detail.append(list);
    return detail;
  }
  if (!study.problems.length) view.append(node('p', 'Chưa tìm thấy vấn đề lặp lại trong ít nhất hai bài riêng biệt. Đọc các tín hiệu còn lại hoặc mở rộng mẫu.'));
  for (const p of study.problems) {
    const block = node('article', null, 'gap-panel gap-problem');
    block.append(node('h3', p.label), node('p', p.evidenceCount + ' bài từ ' + p.sourceCount + ' nền tảng · ' + p.complaints + ' lời phàn nàn · ' + p.requests +
      ' yêu cầu tìm giải pháp · ' + p.recentVerified + ' nguồn Mỹ đã xác minh trong 90 ngày'));
    block.append(node('p', 'Bài đã xác minh ở Mỹ trong ba kỳ 28 ngày trọn vẹn · ' + p.periods.join(' → '), 'quiet'));
    if (p.emergingLead) block.append(node('strong', 'Đáng kiểm tra sớm · Số bài trong mẫu tăng qua ba kỳ và có giải pháp ra mắt trong 90 ngày.'));
    else if (!p.risingSample) block.append(node('p', 'Chưa thấy số bài đã xác minh tăng liên tiếp trong mẫu.'));
    block.append(node('strong', p.next), references('Vấn đề khách gặp', p.evidence),
      references('Đầu mối ra mắt sản phẩm', p.launches), references('Đối thủ có tính năng liên quan', p.competitors),
      references('Đầu mối nguồn hàng', p.suppliers));
    block.append(node('p', 'Truy vấn gợi ý · ' + p.query, 'quiet'));
    const form = node('form', null, 'tools');
    const input = field(form, 'keyword', 'Giả thuyết giải pháp bằng tiếng Anh', 'text', p.solution || '');
    input.required = true;
    const go = node('button', 'Chuyển sang kiểm tra cạnh tranh', 'soft');
    const note = node('p', '', 'quiet');
    note.setAttribute('role', 'status');
    form.append(go, note);
    form.onsubmit = async ev => {
      ev.preventDefault();
      go.disabled = true;
      try {
        const result = await apiPost('propose-solution', { runId: state.run.runId, problemId: p.id, keyword: input.value });
        $('filter').value = $('search').value = '';
        await refresh(result.run.runId);
        $('cards').scrollIntoView({ block: 'start' });
      } catch (err) { note.textContent = 'Chưa tạo được thẻ · ' + err.message; }
      finally { go.disabled = false; }
    };
    block.append(form);
    view.append(block);
  }
  if (study.unmatched.length) view.append(references('Đầu mối chưa ghép với vấn đề', study.unmatched));
}

$('scan-market').onsubmit = async ev => {
  ev.preventDefault();
  const example = ev.submitter === $('example');
  const msg = $('study-status');
  const source = $('signals').files[0], trend = $('study-trends').files[0];
  $('discover').disabled = $('example').disabled = true;
  msg.textContent = 'Đang thu thập và nhóm phản ánh…';
  try {
    if (!example && !source && !$('online').checked) throw Error('Chọn tệp tín hiệu hoặc bật nguồn tìm kiếm đã cấu hình.');
    if (!example && ((source?.size || 0) > 240000 || (trend?.size || 0) > 500000)) throw Error('Tệp vượt giới hạn.');
    const body = example ? { example: true } : {
      topic: $('topic').value, search: $('online').checked,
      signals: source ? JSON.parse(await source.text()) : [], trendCsv: trend ? await trend.text() : ''
    };
    const result = await apiPost('discover-problems', body);
    selectedRunId = result.run.runId;
    await refresh(selectedRunId);
    msg.textContent = example ? 'Ví dụ lịch sử dùng phản ánh 2022–2023. Chưa có bằng chứng tăng trưởng hiện tại.' : 'Đã lưu lượt nghiên cứu.';
    $('online').checked = false;
  } catch (err) { msg.textContent = err.message; }
  finally { $('discover').disabled = $('example').disabled = false; }
};

function renderSources() {
  const wrap = $('sources');
  if (!wrap) return;
  wrap.replaceChildren();
  const src = state.run?.sources;
  const chips = [];
  if (src?.discovery) {
    chips.push(['Nghiên cứu nhu cầu', src.discovery.topic]);
  } else if (src?.needs) {
    chips.push(['Phản ánh do người dùng hoặc Muse nhập', src.needs.count]);
  } else if (src) {
    chips.push(['Diễn đàn Stack Exchange', src.community?.status === 'ok' ? `${src.community.count} cụm nỗi đau` : (src.community?.status || 'chờ')]);
    chips.push(['YouTube Shorts US', src.youtube?.status === 'ok' ? `${(src.youtube.storedVideos || 0) + (src.youtube.fetchedVideos || 0)} video` : (src.youtube?.status || 'chờ')]);
    chips.push(['Google Taxonomy US', src.taxonomy?.status === 'ok' ? `${src.taxonomy.count} nhóm hàng` : (src.taxonomy?.status || 'chờ')]);
    chips.push(['Keyword Planner US', src.planner?.status === 'ok'
      ? `${src.planner.enriched + src.planner.reusedSaved} cụm có volume`
      : (src.planner?.status === 'auth_required' ? 'Cần kết nối lại phiên' : (src.planner?.status || 'chưa kết nối'))]);
  } else if (state.planner) {
    chips.push(['Keyword Planner US', state.planner.status === 'accepted' ? 'Sẵn sàng' : (state.planner.status === 'rejected' ? 'Google từ chối phiên — cần kết nối lại' : state.planner.status)]);
  }
  chips.forEach(([k, v]) => {
    const span = node('span', null, 'ap-source-pill');
    span.append(node('strong', k + ': '), document.createTextNode(v));
    wrap.append(span);
  });
}

function renderHistorySelect() {
  const sel = $('history');
  if (!sel) return;
  const currentVal = selectedRunId || state.run?.runId || '';
  sel.replaceChildren();
  if (!state.recentRuns?.length) {
    const o = document.createElement('option');
    o.value = '';
    o.textContent = 'Chưa có lượt quét';
    sel.append(o);
    sel.disabled = true;
    return;
  }
  sel.disabled = false;
  state.recentRuns.forEach(r => {
    const o = document.createElement('option');
    o.value = r.runId;
    const top = r.summary?.topScore != null ? ` · Cơ hội ${r.summary.topScore}/100` : '';
    o.textContent = `${r.runDay} (${r.summary?.topic || r.trigger})${top} · ${r.status}`;
    if (r.runId === currentVal) o.selected = true;
    sel.append(o);
  });
}

function renderAll() {
  section.hidden = false;
  const runBtn = $('run');
  if (runBtn) runBtn.disabled = !!state.active;

  displayStudy(state.run?.sources?.discovery);
  renderSources();
  renderHistorySelect();

  if (state.active && state.progress?.message) {
    setStatus('Đang chạy: ' + state.progress.message);
  } else if (state.run) {
    const warn = state.run.summary?.warnings?.length ? ' · Lưu ý: ' + state.run.summary.warnings[0] : '';
    setStatus(`Lượt ${state.run.runDay} (${state.run.runId}): đã đánh giá ${state.run.summary?.totalCandidatesEvaluated ?? state.candidates.length} ứng viên, hiển thị top ${state.candidates.length}.${warn}`, !!state.run.summary?.warnings?.length);
  } else {
    setStatus('Nhập phản ánh của khách để chạy ngoại tuyến hoặc bấm “Quét danh mục khác” để quét các nguồn đã kết nối.');
  }

  const list = $('cards');
  if (!list) return;
  const counts = $('counts');
  counts.replaceChildren();
  if (state.candidates.length) {
    for (const [id, label] of [['eligible', 'Kiểm mẫu'], ['pending', 'Chờ xác minh'], ['reject', 'Đã loại']]) {
      const count = state.candidates.filter(c => c.marketGap.status === id).length;
      const item = node('button', label + '  ·  ' + count, 'gap-state gap-' + id);
      item.type = 'button';
      item.onclick = () => { $('filter').value = $('filter').value === id ? '' : id; renderAll(); };
      counts.append(item);
    }
  }
  const filter = $('filter')?.value || '';
  const query = ($('search')?.value || '').trim().toLowerCase();
  const visible = (state.candidates || []).filter(c => {
    if (filter && c.marketGap.status !== filter) return false;
    if (query && !`${c.productName} ${c.primaryKeyword} ${c.sectorLabel}`.toLowerCase().includes(query)) return false;
    return true;
  });

  if (!visible.length) {
    const empty = state.run?.sources?.discovery ? 'Chưa có giả thuyết sản phẩm. Đọc các nguồn ở bước 01 trước khi chọn giải pháp.' : 'Chưa có dữ liệu cho lượt này.';
    list.replaceChildren(node('p', state.candidates.length ? 'Không có thẻ nào khớp bộ lọc.' : empty, 'quiet'));
    return;
  }
  list.replaceChildren(...visible.map(renderCard));
}

async function refresh(runId = selectedRunId) {
  try {
    const qs = runId ? 'runId=' + encodeURIComponent(runId) : '';
    state = await apiGet(qs);
    renderAll();
    if (state.active && !pollTimer) {
      pollTimer = setInterval(() => refresh(selectedRunId), 1200);
    } else if (!state.active && pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  } catch (err) {
    section.hidden = false;
    setStatus('Không tải được trạng thái Autopilot: ' + err.message, true);
  }
}

$('run')?.addEventListener('click', async () => {
  if (state.active) return;
  $('run').disabled = true;
  setStatus('Đang khởi động lượt tìm sản phẩm hôm nay…');
  try {
    const plannerCap = Number($('planner-cap')?.value ?? 5);
    selectedRunId = '';
    const res = await apiPost('run', {
      scopes: selectedScopes(),
      maxPlannerLookups: Number.isInteger(plannerCap) ? plannerCap : 5,
      limit: 10
    });
    state.active = true;
    state.progress = res.progress || { message: 'Đang thu thập dữ liệu đa nguồn…' };
    renderAll();
    if (!pollTimer) pollTimer = setInterval(() => refresh(''), 1200);
  } catch (err) {
    $('run').disabled = false;
    setStatus('Không khởi động được Autopilot: ' + err.message, true);
  }
});

$('filter')?.addEventListener('change', renderAll);
$('search')?.addEventListener('input', renderAll);
$('history')?.addEventListener('change', e => {
  selectedRunId = e.target.value;
  refresh(selectedRunId);
});

refresh('');
})();

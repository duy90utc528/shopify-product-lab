/* One-click "Tìm sản phẩm hôm nay" Autopilot UI controller for discovery.html.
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
    node('div', '/ 100 điểm ưu tiên', 'ap-score-sub')
  );
  head.append(titleWrap, scoreBox);
  article.append(head);

  // Evaluation summary
  article.append(node('p', card.evaluation?.summary || '', 'ap-summary'));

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
  evalCol.append(node('h4', 'Đánh giá khả năng triển khai'));
  if (card.evaluation?.whyTest?.length) {
    evalCol.append(node('p', 'Vì sao đáng thử:', 'ap-subhead'));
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
  mktCol.append(node('h4', 'Marketing Insight (Eyes Marketing Inside)'));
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
  article.append(grid);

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
  briefBtn.addEventListener('click', () => openOrganicBrief(card, cardStatus));

  const promoBtn = node('button', card.opportunityId ? 'Mở Hồ sơ cơ hội' : 'Tạo Hồ sơ cơ hội', 'soft');
  promoBtn.type = 'button';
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

function renderSources() {
  const wrap = $('sources');
  if (!wrap) return;
  wrap.replaceChildren();
  const src = state.run?.sources;
  const chips = [];
  if (src) {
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
    const top = r.summary?.topScore != null ? ` · Top ${r.summary.topScore}/100` : '';
    o.textContent = `${r.runDay} (${r.trigger})${top} · ${r.status}`;
    if (r.runId === currentVal) o.selected = true;
    sel.append(o);
  });
}

function renderAll() {
  section.hidden = false;
  const runBtn = $('run');
  if (runBtn) runBtn.disabled = !!state.active;

  renderSources();
  renderHistorySelect();

  if (state.active && state.progress?.message) {
    setStatus('Đang chạy: ' + state.progress.message);
  } else if (state.run) {
    const warn = state.run.summary?.warnings?.length ? ' · Lưu ý: ' + state.run.summary.warnings[0] : '';
    setStatus(`Lượt ${state.run.runDay} (${state.run.runId}): đã đánh giá ${state.run.summary?.totalCandidatesEvaluated ?? state.candidates.length} ứng viên, hiển thị top ${state.candidates.length}.${warn}`, !!state.run.summary?.warnings?.length);
  } else {
    setStatus('Bấm “Tìm sản phẩm hôm nay” để tự động gom nỗi đau thực tế, video YouTube Mỹ, danh mục Google, đối chiếu Keyword Planner và chấm điểm 0–100.');
  }

  const list = $('cards');
  if (!list) return;
  const filter = $('filter')?.value || '';
  const query = ($('search')?.value || '').trim().toLowerCase();
  const visible = (state.candidates || []).filter(c => {
    if (filter && c.verdict !== filter) return false;
    if (query && !`${c.productName} ${c.primaryKeyword} ${c.sectorLabel}`.toLowerCase().includes(query)) return false;
    return true;
  });

  if (!visible.length) {
    list.replaceChildren(node('p', state.candidates.length ? 'Không có thẻ nào khớp bộ lọc.' : 'Chưa có thẻ sản phẩm nào. Bấm “Tìm sản phẩm hôm nay” để bắt đầu.', 'quiet'));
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

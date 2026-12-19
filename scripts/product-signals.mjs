import Discovery from '../discovery-engine.js';
import Session from '../discovery-session.js';
import Watch from '../tiktok-shop-watch.js';

export const PARSER_VERSION = 'radar-cards/2.0.0';
export const RADAR_CARD_BATCH_LIMIT = 24;
export const RADAR_BODY_BYTE_LIMIT = 65536;

export const sectors = {
  home_storage: {
    label: 'Sắp xếp nhà cửa',
    shop: 'home-organization-and-storage',
    query: 'home organization products'
  },
  pet_accessories: {
    label: 'Dọn lông thú',
    shop: 'pet-hair-remover',
    query: 'pet hair removal tools'
  },
  craft_kits: {
    label: 'Bộ đồ thủ công',
    shop: 'craft-kits',
    query: 'craft kits for beginners'
  }
};

const dayMs = 86400000;
const hourMs = 3600000;
const text = (value, size) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, size) : '';
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
const generic = /^(?:craft kit|pet hair|storage|organization|organizer|tool|home organization|diy kit|(?:smart |kitchen )?home organizer|smart organizer|necessary tool)$/;
const unsafePattern = /https?:\/\/|\b(?:bearer|api_key|apikey|password|passwd|authorization|cookie|set-cookie|access_token|refresh_token|session_id)\b|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/i;
const allowedPriceRoles = new Set(['offer', 'from', 'original', 'variant', 'ambiguous']);

export function entityUid({source, market = 'US', dataScope = 'market', entityKind, externalId}) {
  return [source, market, dataScope, entityKind, externalId].join(':');
}

export function isUnsafeText(value) {
  return typeof value === 'string' && unsafePattern.test(value);
}

// Isolate the product before promotional copy, hashtags or another product.
// Reuse the same physical-product classifier as the rest of Discovery.
export function productName(title) {
  const clean = text(title, 240).replace(/&(?:amp|quot|#39);/gi, ' ')
    .replace(/\b(?:tiktok shop|amazon finds?|amazon must haves?|tiktok made me buy it)\b/gi, ' ')
    .replace(/(?:^|\s)[#@]\S+/g, ' ').replace(/\b(?:how to (?:make|use)|watch me make|unboxing|review|tutorial|asmr|shorts?|viral|testing|must have|genius|amazing|aesthetic|satisfying|trending|cute|perfect|ultimate|diy)\b/gi, ' ');
  for (const phrase of clean.split(/[,，|!?:;•✅]| - |[^\x00-\x7f]+/)) {
    const product = Discovery.entity(phrase.replace(/\b(?:piece|created|cutest|smart|layer|multi|put)\b/gi, ' '));
    if (product.kind !== 'product' || generic.test(product.name)) continue;
    if (/\b(?:my|your|this|these|that|what|try|got|found|made|love|you|need|make|every|using|like|she|his|her|our|its|so|want|just|most|must|here|check|was|is|are|it)\b/.test(product.name)) continue;
    if (Session.validSeed(product.name)) return product.name;
  }
  return '';
}

function addReason(reasons, code) {
  reasons[code] = (reasons[code] || 0) + 1;
}

function validateCardRow(raw, source, ctx) {
  if (!raw || typeof raw !== 'object') return {ok: false, reason: 'invalid_row'};
  const title = text(raw.title, 240);
  if (!title) return {ok: false, reason: 'missing_title'};
  if (isUnsafeText(title) || isUnsafeText(raw.creator)) return {ok: false, reason: 'unsafe_content'};

  let parsedUrl;
  if (source === 'shop') {
    parsedUrl = Watch.parseListingURL(raw.url);
  } else {
    parsedUrl = Watch.parseVideoURL(raw.url);
  }
  if (!parsedUrl.ok) return {ok: false, reason: parsedUrl.reason};

  // Validate counter strictly: never coerce missing to 0; reject negative/overflow/malformed.
  let counterInfo;
  if ((raw.counter === null || raw.counter === undefined || raw.counter === '') &&
      raw.missingReason === 'ambiguous_counter') {
    counterInfo = {
      ok: true,
      label: null,
      exact: null,
      precision: 'ambiguous',
      missingReason: 'ambiguous_counter'
    };
  } else {
    counterInfo = Watch.classifyCounter(raw.counter);
    if (!counterInfo.ok) return {ok: false, reason: counterInfo.reason};
    if (counterInfo.precision === 'missing') {
      counterInfo.missingReason = raw.missingReason || (source === 'shop' ? 'missing_counter' : 'missing_views');
    }
  }

  let priceMinor = null;
  let currency = null;
  let priceRole = null;
  if (source === 'shop') {
    if (raw.price !== null && raw.price !== undefined && raw.price !== '') {
      const parsedPrice = Watch.priceToMinor(raw.price);
      if (!parsedPrice.ok) return {ok: false, reason: parsedPrice.reason};
      priceMinor = parsedPrice.minor;
      currency = 'USD';
      priceRole = allowedPriceRoles.has(raw.priceRole) ? raw.priceRole : 'offer';
    } else if (raw.priceRole === 'ambiguous') {
      currency = 'USD';
      priceRole = 'ambiguous';
    }
  }

  const entityKind = source === 'shop' ? 'listing' : 'video';
  const externalId = parsedUrl.id;
  const market = ctx.market;
  const dataScope = ctx.dataScope;
  const uid = entityUid({source, market, dataScope, entityKind, externalId});
  const keyword = productName(title);
  const creatorKey = source === 'tiktok' ? parsedUrl.creator.toLowerCase() : null;
  const creatorName = source === 'tiktok' ? parsedUrl.creator : null;
  const metric = source === 'shop' ? 'sold_counter' : 'views';
  const subject = entityKind;
  // Server owns basis & observation time; never trust tab-provided scope/time/metric.
  const basis = ctx.basis ?? (source === 'tiktok' ? 'cumulative' : 'unknown');

  return {
    ok: true,
    row: {
      // B03 canonical contract fields
      entity_uid: uid,
      source,
      market,
      audience: ctx.audience,
      adapter: ctx.adapter,
      data_scope: dataScope,
      sector: ctx.sector,
      run_id: ctx.runId,
      job_id: ctx.jobId,
      parser_version: ctx.parserVersion,
      entity_kind: entityKind,
      external_id: externalId,
      canonical_url: parsedUrl.url,
      title,
      keyword,
      creator_key: creatorKey,
      creator_name: creatorName,
      seller_id: null,
      variant_id: null,
      observed_at: ctx.now,
      ingested_at: ctx.now,
      time_precision: ctx.timePrecision,
      day_utc: ctx.now.slice(0, 10),
      published_at: null,
      metric,
      subject,
      basis,
      raw_label: counterInfo.label,
      exact_value: counterInfo.exact,
      precision: counterInfo.precision,
      missing_reason: counterInfo.missingReason,
      currency,
      price_minor: priceMinor,
      price_role: priceRole,
      // Backward-compatible projection fields
      id: externalId,
      url: parsedUrl.url,
      creator: creatorName,
      price: priceMinor === null ? null : priceMinor / 100,
      counter: counterInfo.exact,
      display: counterInfo.label
    }
  };
}

export function validateCardBatch(payload, context = {}) {
  const source = context.source ?? payload?.source;
  if (!['shop', 'tiktok'].includes(source)) {
    return {
      ok: false,
      error: 'invalid_source',
      compatibilityMode: false,
      received: 0,
      accepted: 0,
      duplicate: 0,
      rejected: 0,
      reasons: {invalid_source: 1},
      exactCounterCount: 0,
      missingFieldCount: 0,
      rows: []
    };
  }
  const rawRows = Array.isArray(payload) ? payload : payload?.rows;
  if (!Array.isArray(rawRows)) {
    return {
      ok: false,
      error: 'invalid_rows',
      compatibilityMode: false,
      received: 0,
      accepted: 0,
      duplicate: 0,
      rejected: 0,
      reasons: {invalid_rows: 1},
      exactCounterCount: 0,
      missingFieldCount: 0,
      rows: []
    };
  }
  if (rawRows.length > RADAR_CARD_BATCH_LIMIT) {
    return {
      ok: false,
      error: 'batch_too_large',
      compatibilityMode: false,
      received: rawRows.length,
      accepted: 0,
      duplicate: 0,
      rejected: rawRows.length,
      reasons: {batch_too_large: rawRows.length},
      exactCounterCount: 0,
      missingFieldCount: 0,
      rows: []
    };
  }

  const compatibilityMode = !Array.isArray(payload) && !context.adapter && !payload?.adapter && !payload?.parserVersion;
  const now = typeof context.now === 'string' && !Number.isNaN(Date.parse(context.now))
    ? new Date(context.now).toISOString()
    : new Date().toISOString();
  const ctx = {
    market: context.market || 'US',
    audience: context.audience || 'market_us',
    adapter: context.adapter || (compatibilityMode ? 'chrome_legacy' : (typeof payload?.adapter === 'string' && ['chrome_manual', 'chrome_auto', 'playwright', 'http_html'].includes(payload.adapter) ? payload.adapter : 'chrome_manual')),
    dataScope: context.dataScope || 'market',
    sector: context.sector || '',
    runId: context.runId ?? null,
    jobId: context.jobId ?? null,
    parserVersion: context.parserVersion || (typeof payload?.parserVersion === 'string' && /^[\w./-]{1,40}$/.test(payload.parserVersion) ? payload.parserVersion : (compatibilityMode ? 'legacy/1.3.0' : PARSER_VERSION)),
    timePrecision: context.timePrecision || 'timestamp',
    basis: context.basis,
    now
  };

  const unique = new Map();
  const reasons = {};
  let duplicate = 0;
  let rejected = 0;
  let exactCounterCount = 0;
  let missingFieldCount = 0;

  for (const raw of rawRows) {
    const res = validateCardRow(raw, source, ctx);
    if (!res.ok) {
      rejected++;
      addReason(reasons, res.reason);
      continue;
    }
    if (unique.has(res.row.external_id)) {
      duplicate++;
      continue;
    }
    unique.set(res.row.external_id, res.row);
    if (res.row.precision === 'exact') exactCounterCount++;
    if (res.row.precision === 'missing' || res.row.precision === 'ambiguous') missingFieldCount++;
  }

  return {
    ok: true,
    compatibilityMode,
    received: rawRows.length,
    accepted: unique.size,
    duplicate,
    rejected,
    reasons,
    exactCounterCount,
    missingFieldCount,
    rows: [...unique.values()]
  };
}

export function tiktokRows(rows, source, context = {}) {
  if (!Array.isArray(rows)) return [];
  const res = validateCardBatch({source, rows: rows.slice(0, RADAR_CARD_BATCH_LIMIT)}, {...context, source});
  return res.ok ? res.rows : [];
}

export function youtubeRows(rows, term = '', context = {}) {
  const result = [];
  const now = typeof context.now === 'string' && !Number.isNaN(Date.parse(context.now))
    ? new Date(context.now).toISOString()
    : new Date().toISOString();
  for (const row of rows) {
    const keyword = productName(row.title) || term;
    if (!keyword) continue;
    const words = new Set(Discovery.normalize(row.title).split(' '));
    if (term && keyword === term && Discovery.normalize(keyword).split(' ')
      .filter(word => word.length > 2 && words.has(word)).length < 2) continue;
    const views = count(row.views);
    const uid = entityUid({source: 'youtube', market: 'US', dataScope: 'market', entityKind: 'video', externalId: row.videoId});
    result.push({
      entity_uid: uid,
      source: 'youtube',
      market: 'US',
      audience: 'us_viewable',
      adapter: 'youtube_api',
      data_scope: 'market',
      sector: context.sector || '',
      run_id: context.runId ?? null,
      job_id: context.jobId ?? null,
      parser_version: 'youtube-api/v3',
      entity_kind: 'video',
      external_id: row.videoId,
      canonical_url: row.url,
      title: row.title,
      keyword,
      creator_key: row.channelId || (row.channel ? row.channel.toLowerCase() : null),
      creator_name: row.channel,
      seller_id: null,
      variant_id: null,
      observed_at: now,
      ingested_at: now,
      time_precision: 'timestamp',
      day_utc: now.slice(0, 10),
      published_at: row.publishedAt || null,
      metric: 'views',
      subject: 'video',
      basis: 'cumulative',
      raw_label: views === null ? null : String(views),
      exact_value: views,
      precision: views === null ? 'missing' : 'exact',
      missing_reason: views === null ? 'missing_views' : null,
      currency: null,
      price_minor: null,
      price_role: null,
      id: row.videoId,
      url: row.url,
      creator: row.channel,
      creatorId: row.channelId,
      publishedAt: row.publishedAt,
      comments: count(row.comments),
      counter: views,
      display: views === null ? null : String(views),
      query: term || undefined
    });
  }
  return result;
}

function periodDurationDays(start, end) {
  if (!start || !end) return null;
  const a = Date.parse(start + 'T00:00:00Z');
  const b = Date.parse(end + 'T00:00:00Z');
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return null;
  return Math.round((b - a) / dayMs) + 1;
}

function periodsOverlap(aStart, aEnd, bStart, bEnd) {
  if (!aStart || !aEnd || !bStart || !bEnd) return true;
  return aStart <= bEnd && bStart <= aEnd;
}

function unitText(metric) {
  if (metric === 'units_sold') return 'đơn (báo cáo)';
  if (metric === 'sold_counter') return 'đã bán (bộ đếm hiển thị)';
  if (metric === 'views') return 'lượt xem';
  if (metric === 'catalog_price') return 'giá catalog';
  return 'chỉ số';
}

function normalizePoint(raw) {
  const exact = raw.exact_value !== undefined ? raw.exact_value : (Number.isSafeInteger(raw.counter) ? raw.counter : null);
  const rawLabel = raw.raw_label !== undefined ? raw.raw_label : (raw.display ?? (exact === null ? null : String(exact)));
  let precision = raw.precision;
  if (!precision) {
    if (exact !== null) precision = 'exact';
    else if (rawLabel && /\+$/.test(rawLabel)) precision = 'lower_bound';
    else if (rawLabel && /[KM]$/i.test(rawLabel)) precision = 'rounded';
    else precision = 'missing';
  }
  const day = raw.day_utc || raw.day || (raw.observed_at || raw.at || '').slice(0, 10);
  const at = raw.observed_at || raw.at || (day ? day + 'T00:00:00.000Z' : '');
  return {
    source: raw.source,
    market: raw.market || 'US',
    data_scope: raw.data_scope || 'market',
    entity_kind: raw.entity_kind || (raw.source === 'shop' ? 'listing' : 'video'),
    external_id: String(raw.external_id ?? raw.id ?? ''),
    metric: raw.metric || (raw.source === 'shop' ? 'sold_counter' : 'views'),
    subject: raw.subject || (raw.source === 'shop' ? 'listing' : 'video'),
    basis: raw.basis || (raw.source === 'shop' ? 'cumulative' : 'cumulative'),
    time_precision: raw.time_precision || 'timestamp',
    day_utc: day,
    observed_at: at,
    report_period_start: raw.report_period_start ?? null,
    report_period_end: raw.report_period_end ?? null,
    raw_label: rawLabel,
    exact_value: exact,
    precision,
    missing_reason: raw.missing_reason ?? null,
    price_minor: raw.price_minor ?? (typeof raw.price === 'number' ? Math.round(raw.price * 100) : null),
    currency: raw.currency ?? (raw.price != null ? 'USD' : null),
    price_role: raw.price_role ?? null,
    adapter: raw.adapter || 'unknown',
    parser_version: raw.parser_version || '',
    revision: raw.revision ?? 1,
    quarantined: Boolean(raw.quarantined)
  };
}

function sameIdentityAndMetric(a, b) {
  return a.source === b.source &&
    a.market === b.market &&
    a.data_scope === b.data_scope &&
    a.subject === b.subject &&
    a.external_id === b.external_id &&
    a.metric === b.metric;
}

export function compareObservations(rawPoints, {days = 7, today = null} = {}) {
  const valid = (rawPoints || [])
    .map(normalizePoint)
    .filter(p => !p.quarantined && p.day_utc)
    .sort((a, b) => a.observed_at.localeCompare(b.observed_at) || a.revision - b.revision);

  if (!valid.length) {
    return {
      status: 'missing',
      label: 'Chưa đo được',
      comparable: false,
      fresh: false,
      delta: null,
      perDay: null,
      from: null,
      to: null,
      gapDays: 0,
      missingDays: [],
      elapsedHours: null,
      windowClass: null,
      unitLabel: null,
      priorExact: null,
      dailySeries: []
    };
  }

  // Collapse multiple readings on the same UTC day (or same fixed_period) to latest revision/observed_at.
  const byBucket = new Map();
  for (const pt of valid) {
    const bucketKey = pt.basis === 'fixed_period' && pt.report_period_start && pt.report_period_end
      ? `period:${pt.report_period_start}:${pt.report_period_end}`
      : `day:${pt.day_utc}`;
    const prev = byBucket.get(bucketKey);
    if (!prev || pt.revision > prev.revision || (pt.revision === prev.revision && pt.observed_at >= prev.observed_at)) {
      byBucket.set(bucketKey, pt);
    }
  }
  const dailySeries = [...byBucket.values()].sort((a, b) =>
    (a.report_period_end || a.day_utc).localeCompare(b.report_period_end || b.day_utc) ||
    a.observed_at.localeCompare(b.observed_at)
  );

  const latest = dailySeries.at(-1);
  const priorExact = [...dailySeries].slice(0, -1).reverse().find(p => p.precision === 'exact' && p.exact_value !== null) || null;
  const fresh = !today || latest.day_utc >= today;
  const unitLabel = unitText(latest.metric);

  const resultBase = {
    fresh,
    comparable: false,
    delta: null,
    perDay: null,
    from: null,
    to: latest.day_utc,
    gapDays: 0,
    missingDays: [],
    elapsedHours: null,
    windowClass: null,
    unitLabel,
    priorExact: priorExact ? {
      day: priorExact.day_utc,
      observedAt: priorExact.observed_at,
      exact: priorExact.exact_value,
      label: priorExact.raw_label
    } : null,
    dailySeries
  };

  // Single distinct day/period bucket
  if (dailySeries.length < 2) {
    // Detect two intentionally separate readings on the same UTC day (>= 1 minute apart, < 18h).
    // Two sector reads within seconds during the same scan represent a single observation point.
    const distinctTimes = [...new Set(valid.map(p => p.observed_at))];
    if (distinctTimes.length >= 2) {
      const elapsedMs = Date.parse(distinctTimes.at(-1)) - Date.parse(distinctTimes[0]);
      const elapsedHours = elapsedMs / hourMs;
      if (elapsedMs >= 60000 && elapsedHours < 18) {
        return {
          ...resultBase,
          status: fresh ? 'too_close' : 'stale',
          label: fresh ? 'Chưa đủ khoảng cách' : 'Mốc cũ',
          elapsedHours,
          historicalStatus: 'too_close'
        };
      }
    }
    return {
      ...resultBase,
      status: fresh ? 'single_point' : 'stale',
      label: fresh ? 'Một mốc' : 'Mốc cũ',
      historicalStatus: 'single_point'
    };
  }

  // Filter points within comparison window of latest day
  const cutoff = Date.parse(latest.day_utc + 'T00:00:00Z') - days * dayMs;
  const range = dailySeries.filter(p => Date.parse(p.day_utc + 'T00:00:00Z') >= cutoff);
  if (range.length < 2) {
    return {
      ...resultBase,
      status: fresh ? 'single_point' : 'stale',
      label: fresh ? 'Một mốc' : 'Mốc cũ',
      historicalStatus: 'single_point'
    };
  }

  const prevImmediate = range[range.length - 2];

  // Identity / scope / metric compatibility
  if (!sameIdentityAndMetric(prevImmediate, latest)) {
    return {...resultBase, status: 'different_period', label: 'Khác phạm vi hoặc đơn vị', historicalStatus: 'incompatible'};
  }

  // Basis compatibility
  if (latest.basis !== prevImmediate.basis) {
    return {...resultBase, status: 'different_period', label: 'Khác kỳ', historicalStatus: 'different_period'};
  }
  if (latest.basis === 'unknown') {
    return {...resultBase, status: fresh ? 'unknown_basis' : 'stale', label: fresh ? 'Nhãn quan sát (chưa rõ kỳ)' : 'Mốc cũ', historicalStatus: 'unknown_basis'};
  }

  // Fixed-period report comparison (T22): disjoint equal-length periods only!
  if (latest.basis === 'fixed_period') {
    const durA = periodDurationDays(prevImmediate.report_period_start, prevImmediate.report_period_end);
    const durB = periodDurationDays(latest.report_period_start, latest.report_period_end);
    if (!durA || !durB || durA !== durB || periodsOverlap(
      prevImmediate.report_period_start, prevImmediate.report_period_end,
      latest.report_period_start, latest.report_period_end
    )) {
      return {...resultBase, status: 'different_period', label: 'Khác kỳ', historicalStatus: 'different_period'};
    }
    if (latest.precision === 'rounded' || latest.precision === 'lower_bound' ||
        prevImmediate.precision === 'rounded' || prevImmediate.precision === 'lower_bound') {
      return {...resultBase, status: 'rounded', label: 'Chưa đo được', historicalStatus: 'rounded'};
    }
    if (latest.precision !== 'exact' || latest.exact_value === null ||
        prevImmediate.precision !== 'exact' || prevImmediate.exact_value === null) {
      return {...resultBase, status: 'missing', label: 'Chưa đo được', historicalStatus: 'missing'};
    }
    const delta = latest.exact_value - prevImmediate.exact_value;
    const histStatus = delta === 0 ? 'unchanged' : delta < 0 ? 'decreased' : 'measured';
    const histLabel = delta === 0 ? 'Không đổi' : delta < 0 ? 'Bộ đếm giảm' : 'So hai kỳ rời nhau';
    return {
      ...resultBase,
      status: fresh ? histStatus : 'stale',
      label: fresh ? histLabel : 'Mốc cũ',
      historicalStatus: histStatus,
      comparable: fresh,
      delta: fresh ? delta : null,
      historicalDelta: delta,
      from: prevImmediate.report_period_start + '..' + prevImmediate.report_period_end,
      to: latest.report_period_start + '..' + latest.report_period_end
    };
  }

  // Cumulative / rolling counter comparison
  if (latest.precision === 'rounded' || latest.precision === 'lower_bound') {
    return {...resultBase, status: fresh ? 'rounded' : 'stale', label: fresh ? 'Chưa đo được' : 'Mốc cũ', historicalStatus: 'rounded'};
  }
  if (latest.precision !== 'exact' || latest.exact_value === null) {
    return {...resultBase, status: fresh ? 'missing' : 'stale', label: fresh ? 'Chưa đo được' : 'Mốc cũ', historicalStatus: 'missing'};
  }

  // Find compatible exact points in window
  const compatibleRange = range.filter(p => sameIdentityAndMetric(p, latest) && p.basis === latest.basis);
  const exactPoints = compatibleRange.filter(p => p.precision === 'exact' && p.exact_value !== null);
  if (exactPoints.length < 2) {
    const hasRounded = compatibleRange.some(p => p.precision === 'rounded' || p.precision === 'lower_bound');
    const hist = hasRounded ? 'rounded' : 'missing';
    return {...resultBase, status: fresh ? hist : 'stale', label: fresh ? 'Chưa đo được' : 'Mốc cũ', historicalStatus: hist};
  }

  const first = exactPoints[0];
  if (first.day_utc === latest.day_utc) {
    return {...resultBase, status: fresh ? 'too_close' : 'stale', label: fresh ? 'Chưa đủ khoảng cách' : 'Mốc cũ', historicalStatus: 'too_close'};
  }

  // Enforce 18-hour minimum spacing when timestamp precision is available
  let elapsedHours = null;
  if (latest.time_precision === 'timestamp' && first.time_precision === 'timestamp') {
    elapsedHours = (Date.parse(latest.observed_at) - Date.parse(first.observed_at)) / hourMs;
    if (!Number.isFinite(elapsedHours) || elapsedHours < 18) {
      return {
        ...resultBase,
        status: fresh ? 'too_close' : 'stale',
        label: fresh ? 'Chưa đủ khoảng cách' : 'Mốc cũ',
        elapsedHours: Number.isFinite(elapsedHours) ? elapsedHours : null,
        historicalStatus: 'too_close'
      };
    }
  } else {
    elapsedHours = (Date.parse(latest.day_utc + 'T00:00:00Z') - Date.parse(first.day_utc + 'T00:00:00Z')) / hourMs;
  }

  // Check for counter decrease across exact points
  for (let i = 1; i < exactPoints.length; i++) {
    if (exactPoints[i].exact_value < exactPoints[i - 1].exact_value) {
      return {
        ...resultBase,
        status: fresh ? 'decreased' : 'stale',
        label: fresh ? 'Bộ đếm giảm' : 'Mốc cũ',
        from: first.day_utc,
        to: latest.day_utc,
        elapsedHours,
        historicalStatus: 'decreased'
      };
    }
  }

  // Detect missing intermediate days between first exact and latest exact (T20)
  const exactDays = new Set(exactPoints.map(p => p.day_utc));
  const missingDays = [];
  const startMs = Date.parse(first.day_utc + 'T00:00:00Z');
  const endMs = Date.parse(latest.day_utc + 'T00:00:00Z');
  for (let t = startMs + dayMs; t < endMs; t += dayMs) {
    const dayStr = new Date(t).toISOString().slice(0, 10);
    if (!exactDays.has(dayStr)) missingDays.push(dayStr);
  }
  const gapDays = missingDays.length;
  const delta = latest.exact_value - first.exact_value;
  const windowClass = elapsedHours >= 18 && elapsedHours <= 30 && gapDays === 0 ? 'daily_18_30h' : 'multi_day';

  let histStatus, histLabel;
  if (delta === 0) {
    histStatus = 'unchanged';
    histLabel = 'Không đổi';
  } else if (gapDays > 0) {
    histStatus = 'gap_measured';
    histLabel = 'Chênh lệch hai đầu (thiếu mốc giữa)';
  } else {
    histStatus = 'measured';
    histLabel = 'Có thay đổi bộ đếm';
  }

  const perDay = (gapDays === 0 && elapsedHours >= 18) ? delta / (elapsedHours / 24) : null;

  return {
    ...resultBase,
    status: fresh ? histStatus : 'stale',
    label: fresh ? histLabel : 'Mốc cũ',
    historicalStatus: histStatus,
    comparable: fresh,
    delta: fresh ? delta : null,
    historicalDelta: delta,
    perDay: fresh ? perDay : null,
    historicalPerDay: perDay,
    from: first.day_utc,
    to: latest.day_utc,
    gapDays,
    missingDays,
    consecutive: gapDays === 0,
    elapsedHours,
    windowClass
  };
}

export function summarize(scansOrEntities, days = 7, today = null, options = {}) {
  const {links = []} = options;
  const entities = new Map();

  // Support BOTH structured C02 entity+observation records AND legacy 0017 scan snapshots.
  if (Array.isArray(scansOrEntities) && scansOrEntities.length && scansOrEntities[0]?.entity_uid && Array.isArray(scansOrEntities[0]?.observations)) {
    for (const ent of scansOrEntities) {
      entities.set(ent.entity_uid, {
        ...ent,
        points: ent.observations.map(obs => ({
          ...obs,
          source: ent.source,
          market: ent.market,
          data_scope: ent.data_scope,
          entity_kind: ent.entity_kind,
          external_id: ent.external_id
        }))
      });
    }
  } else {
    for (const scan of scansOrEntities || []) {
      const source = scan.source === 'related' ? 'youtube' : scan.source;
      const entityKind = source === 'shop' ? 'listing' : 'video';
      const dataScope = scan.data_scope || (scan.scope === 'owned_account' ? 'owned_account' : 'market');
      for (const item of scan.records || []) {
        const externalId = String(item.external_id ?? item.id);
        const uid = item.entity_uid || entityUid({source, market: item.market || 'US', dataScope, entityKind, externalId});
        const at = item.observed_at ?? item.capturedAt ?? scan.observed_at;
        const day = item.day_utc ?? scan.day;
        if (!entities.has(uid)) {
          entities.set(uid, {
            entity_uid: uid,
            source,
            market: item.market || 'US',
            data_scope: dataScope,
            entity_kind: entityKind,
            external_id: externalId,
            canonical_url: item.canonical_url ?? item.url,
            title: item.title,
            keyword: item.keyword || productName(item.title),
            creator_key: item.creator_key ?? item.creatorId ?? (item.creator ? item.creator.toLowerCase() : null),
            creator_name: item.creator_name ?? item.creator ?? null,
            published_at: item.published_at ?? item.publishedAt ?? null,
            first_seen_at: item.foundOn ? item.foundOn + 'T00:00:00.000Z' : at,
            last_recheck_status: item.last_recheck_status ?? null,
            points: []
          });
        }
        const entry = entities.get(uid);
        if (item.title) entry.title = item.title;
        if (item.canonical_url ?? item.url) entry.canonical_url = item.canonical_url ?? item.url;
        if (item.keyword) entry.keyword = item.keyword;
        entry.points.push({
          ...item,
          source,
          market: item.market || 'US',
          data_scope: dataScope,
          entity_kind: entityKind,
          external_id: externalId,
          day_utc: day,
          observed_at: at,
          sector: scan.scope || item.sector || '',
          adapter: item.adapter || (scan.scope === 'chrome' ? 'chrome_manual' : (source === 'youtube' ? 'youtube_api' : 'playwright')),
          basis: item.basis || (source === 'shop' ? 'cumulative' : 'cumulative')
        });
      }
    }
  }

  // Index confirmed listing-video links (T21)
  const confirmedByListing = new Map();
  const confirmedByVideo = new Map();
  for (const link of links) {
    if (!['direct_product_link', 'report_id_pair', 'seller_confirmed'].includes(link.relation)) continue;
    if (!confirmedByListing.has(link.listing_uid)) confirmedByListing.set(link.listing_uid, []);
    confirmedByListing.get(link.listing_uid).push(link);
    if (!confirmedByVideo.has(link.video_uid)) confirmedByVideo.set(link.video_uid, []);
    confirmedByVideo.get(link.video_uid).push(link);
  }

  const groups = new Map();
  for (const ent of entities.values()) {
    const cmp = compareObservations(ent.points, {days, today});
    if (!cmp.dailySeries.length) continue;
    const latest = cmp.dailySeries.at(-1);
    const key = (ent.data_scope !== 'market' ? ent.data_scope + ':' : '') + (ent.keyword || ent.entity_uid);
    if (!groups.has(key)) {
      groups.set(key, {
        keyword: ent.keyword || '',
        name: ent.keyword || ent.title,
        dataScope: ent.data_scope,
        items: []
      });
    }
    const confirmedLinks = ent.entity_kind === 'listing'
      ? (confirmedByListing.get(ent.entity_uid) || [])
      : (confirmedByVideo.get(ent.entity_uid) || []);
    const relation = confirmedLinks.length ? confirmedLinks[0].relation : 'same_topic';
    const promotionStatus = confirmedLinks[0]?.promotion_status || 'unknown';
    const trend = cmp.comparable && cmp.delta !== null ? {
      delta: cmp.delta,
      from: cmp.from,
      to: cmp.to,
      perDay: cmp.perDay,
      gapDays: cmp.gapDays,
      missingDays: cmp.missingDays,
      consecutive: cmp.consecutive,
      status: cmp.status,
      unitLabel: cmp.unitLabel
    } : null;

    groups.get(key).items.push({
      entity_uid: ent.entity_uid,
      id: ent.external_id,
      external_id: ent.external_id,
      source: ent.source,
      market: ent.market,
      data_scope: ent.data_scope,
      entity_kind: ent.entity_kind,
      adapter: latest.adapter,
      parser_version: latest.parser_version,
      url: ent.canonical_url,
      title: ent.title,
      keyword: ent.keyword,
      creator: ent.creator_name,
      creatorId: ent.creator_key,
      publishedAt: ent.published_at,
      firstSeenAt: ent.first_seen_at,
      day: latest.day_utc,
      observedAt: latest.observed_at,
      timePrecision: latest.time_precision,
      reportPeriodStart: latest.report_period_start,
      reportPeriodEnd: latest.report_period_end,
      metric: latest.metric,
      subject: latest.subject,
      basis: latest.basis,
      counter: latest.exact_value,
      display: latest.raw_label,
      precision: latest.precision,
      missingReason: latest.missing_reason,
      price: latest.price_minor === null ? null : latest.price_minor / 100,
      priceMinor: latest.price_minor,
      currency: latest.currency,
      priceRole: latest.price_role,
      comments: latest.comments ?? null,
      fresh: cmp.fresh,
      recheckStatus: ent.last_recheck_status ?? null,
      comparisonStatus: cmp.status,
      comparisonLabel: cmp.label,
      priorExact: cmp.priorExact,
      relation,
      confirmedLinks,
      promotionStatus,
      trend,
      acceleration: null, // Hidden in P0 per E03
      series: cmp.dailySeries.map(pt => ({
        day: pt.day_utc,
        observedAt: pt.observed_at,
        counter: pt.exact_value,
        display: pt.raw_label,
        precision: pt.precision,
        basis: pt.basis,
        price: pt.price_minor === null ? null : pt.price_minor / 100,
        adapter: pt.adapter
      }))
    });
  }

  return [...groups.values()].map(group => {
    const listings = group.items.filter(item => item.entity_kind === 'listing');
    const videos = group.items.filter(item => item.entity_kind === 'video');
    const creators = new Set(videos.filter(v => v.creatorId || v.creator)
      .map(v => v.source + ':' + String(v.creatorId || v.creator).toLowerCase()));
    const bestPositive = items => items
      .filter(item => item.trend && item.trend.perDay !== null && item.trend.perDay > 0 && item.comparisonStatus === 'measured')
      .sort((a, b) => b.trend.perDay - a.trend.perDay)[0] ?? null;
    const risingListing = bestPositive(listings);
    const risingVideo = bestPositive(videos);
    const hasConfirmedLink = group.items.some(item => item.relation !== 'same_topic');
    const tier = risingListing && risingVideo ? 4 : risingListing ? 3 : risingVideo ? 2 :
      listings.some(r => r.fresh) && videos.some(r => r.fresh) ? 1 : 0;
    return {
      ...group,
      tier,
      accelerating: false, // Explicitly disabled in P0 per E03
      fresh: group.items.some(item => item.fresh),
      creators: creators.size,
      listings: listings.length,
      videos: videos.length,
      confirmedRelation: hasConfirmedLink ? 'confirmed' : (listings.length && videos.length ? 'same_topic' : 'single_kind'),
      // Keep missing rates strictly null, never coerce to 0!
      salesRate: risingListing ? risingListing.trend.perDay : null,
      viewRate: risingVideo ? risingVideo.trend.perDay : null
    };
  }).sort((a, b) =>
    Number(b.fresh) - Number(a.fresh) ||
    b.tier - a.tier ||
    (b.salesRate ?? -1) - (a.salesRate ?? -1) ||
    (b.viewRate ?? -1) - (a.viewRate ?? -1) ||
    b.creators - a.creators ||
    b.listings - a.listings ||
    b.videos - a.videos ||
    a.name.localeCompare(b.name)
  );
}

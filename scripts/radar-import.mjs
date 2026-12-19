import { createHash, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import Watch from '../tiktok-shop-watch.js';
import { entityUid, isUnsafeText, productName } from './product-signals.mjs';

export const IMPORT_PARSER_VERSION = 'radar-file-import/1.0.0';
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 10000;
const MAX_RECORD_CHARS = 32768;
const ALLOWED_EXTS = new Set(['.csv', '.tsv']);
const TEMP_EXTS = new Set(['.tmp', '.part', '.crdownload', '.download', '.partial']);

const PII_HEADER_PATTERN = /(?:buyer_email|customer_email|customer_name|buyer_name|recipient|phone|telephone|mobile|shipping_address|street_address|billing_address|ssn)/i;
const FORMULA_PREFIX = /^(?:[=+@\t\r]|-(?!\d+(?:\.\d+)?$))/;
const SCIENTIFIC_ID = /^\d+(?:\.\d+)?[eE][+-]?\d+$/;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export const REPORT_SCHEMAS = {
  affiliate_analytics: {
    dataScope: 'owned_account',
    audience: 'owned_account',
    source: 'local_report',
    required: ['product_id', 'product_name', 'period_start', 'period_end', 'timezone', 'units_sold'],
    optional: ['product_url', 'video_id', 'video_url', 'creator_handle', 'currency', 'price', 'refunded_units']
  },
  video_analytics: {
    dataScope: 'owned_account',
    audience: 'owned_account',
    source: 'local_report',
    required: ['video_id', 'title', 'creator_handle', 'period_start', 'period_end', 'timezone', 'views'],
    optional: ['video_url', 'product_id', 'product_url', 'promotion_status']
  },
  partner_catalog: {
    dataScope: 'partner',
    audience: 'partner_catalog',
    source: 'local_report',
    required: ['offer_id', 'title', 'link', 'price', 'currency', 'observed_date'],
    optional: ['gtin', 'availability', 'brand']
  }
};

export function parseDelimitedText(text, delimiter) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let recordChars = 0;
  let line = 1;
  let rowStartLine = 1;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    recordChars++;
    if (recordChars > MAX_RECORD_CHARS) {
      return {ok: false, errorCode: 'record_too_large', errorLine: rowStartLine};
    }
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === '\n') line++;
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      if (field.length > 0) return {ok: false, errorCode: 'malformed_quotes', errorLine: line};
      inQuotes = true;
      continue;
    }
    if (ch === delimiter) {
      row.push(field);
      field = '';
      continue;
    }
    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      if (row.some(cell => cell.trim() !== '')) {
        rows.push({line: rowStartLine, cells: row});
        if (rows.length > MAX_ROWS + 1) {
          return {ok: false, errorCode: 'too_many_rows', errorLine: rowStartLine};
        }
      }
      row = [];
      field = '';
      recordChars = 0;
      line++;
      rowStartLine = line;
      continue;
    }
    field += ch;
  }
  if (inQuotes) return {ok: false, errorCode: 'unterminated_quote', errorLine: rowStartLine};
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some(cell => cell.trim() !== '')) {
      rows.push({line: rowStartLine, cells: row});
    }
  }
  return {ok: true, rows};
}

function validateStrictId(raw, kind) {
  const val = String(raw ?? '').trim();
  if (!val) return {ok: false, reason: 'missing_id'};
  if (SCIENTIFIC_ID.test(val) || /^\d+\.\d+$/.test(val)) {
    return {ok: false, reason: 'corrupted_scientific_id'};
  }
  if (kind === 'partner_catalog') {
    if (!/^[\w.-]{1,64}$/.test(val)) return {ok: false, reason: 'invalid_offer_id'};
    return {ok: true, id: val};
  }
  if (!/^\d{10,25}$/.test(val)) {
    return {ok: false, reason: 'invalid_id_format'};
  }
  return {ok: true, id: val};
}

function isValidDay(val) {
  if (!ISO_DAY.test(val)) return false;
  const ms = Date.parse(val + 'T00:00:00Z');
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === val;
}

export function stageReportBuffer({buffer, fileName, sourceKind, accountKey = 'owner', now = new Date().toISOString()}) {
  const schema = REPORT_SCHEMAS[sourceKind];
  if (!schema) return {ok: false, errorCode: 'unsupported_source_kind', errorLine: 0};

  const ext = extname(fileName || '').toLowerCase();
  if (TEMP_EXTS.has(ext)) return {ok: false, errorCode: 'file_still_writing', errorLine: 0};
  if (!ALLOWED_EXTS.has(ext)) return {ok: false, errorCode: 'unsupported_file_type', errorLine: 0};
  if (!buffer || buffer.byteLength === 0) return {ok: false, errorCode: 'empty_file', errorLine: 0};
  if (buffer.byteLength > MAX_FILE_BYTES) return {ok: false, errorCode: 'file_too_large', errorLine: 0};

  let decoded;
  try {
    decoded = new TextDecoder('utf-8', {fatal: true}).decode(buffer);
  } catch {
    return {ok: false, errorCode: 'invalid_utf8', errorLine: 0};
  }
  if (decoded.charCodeAt(0) === 0xFEFF) decoded = decoded.slice(1);
  if (decoded.includes('\0')) return {ok: false, errorCode: 'binary_content', errorLine: 0};

  const delimiter = ext === '.tsv' ? '\t' : ',';
  const parsed = parseDelimitedText(decoded, delimiter);
  if (!parsed.ok) return {ok: false, errorCode: parsed.errorCode, errorLine: parsed.errorLine};
  if (parsed.rows.length < 2) return {ok: false, errorCode: 'no_data_rows', errorLine: 1};

  const rawHeaders = parsed.rows[0].cells.map(h => h.trim().toLowerCase());
  for (const h of rawHeaders) {
    if (FORMULA_PREFIX.test(h)) return {ok: false, errorCode: 'formula_injection_detected', errorLine: 1};
    if (PII_HEADER_PATTERN.test(h)) return {ok: false, errorCode: 'contains_customer_pii', errorLine: 1};
  }
  const headerIndex = new Map();
  rawHeaders.forEach((h, idx) => { if (!headerIndex.has(h)) headerIndex.set(h, idx); });
  for (const req of schema.required) {
    if (!headerIndex.has(req)) {
      return {ok: false, errorCode: 'header_mismatch', errorLine: 1};
    }
  }

  const fileHash = createHash('sha256').update(buffer).digest('hex');
  const ingestedAt = new Date(now).toISOString();
  const stagedRows = [];
  const stagedLinks = [];
  let reportStart = null;
  let reportEnd = null;
  let reportTz = null;

  for (let i = 1; i < parsed.rows.length; i++) {
    const {line, cells} = parsed.rows[i];
    if (cells.length !== rawHeaders.length) {
      return {ok: false, errorCode: 'column_count_mismatch', errorLine: line};
    }
    for (const cell of cells) {
      if (FORMULA_PREFIX.test(cell.trimStart())) {
        return {ok: false, errorCode: 'formula_injection_detected', errorLine: line};
      }
    }
    const get = name => headerIndex.has(name) ? cells[headerIndex.get(name)].trim() : '';

    if (sourceKind === 'affiliate_analytics') {
      const idCheck = validateStrictId(get('product_id'), sourceKind);
      if (!idCheck.ok) return {ok: false, errorCode: idCheck.reason, errorLine: line};
      const title = get('product_name').slice(0, 240);
      if (!title || isUnsafeText(title)) return {ok: false, errorCode: 'invalid_title', errorLine: line};
      const pStart = get('period_start');
      const pEnd = get('period_end');
      const tz = get('timezone');
      if (!isValidDay(pStart) || !isValidDay(pEnd) || pEnd < pStart || !tz || tz.length > 40) {
        return {ok: false, errorCode: 'invalid_period', errorLine: line};
      }
      if (!reportStart) { reportStart = pStart; reportEnd = pEnd; reportTz = tz; }
      else if (reportStart !== pStart || reportEnd !== pEnd || reportTz !== tz) {
        return {ok: false, errorCode: 'mixed_report_periods', errorLine: line};
      }
      const units = Watch.classifyCounter(get('units_sold'));
      if (!units.ok) return {ok: false, errorCode: units.reason, errorLine: line};
      const priceVal = get('price') ? Watch.priceToMinor(get('price')) : {ok: true, minor: null};
      if (!priceVal.ok) return {ok: false, errorCode: priceVal.reason, errorLine: line};

      const rawUrl = get('product_url');
      let canonicalUrl = 'https://shop.tiktok.com/us/pdp/' + idCheck.id;
      if (rawUrl) {
        const u = Watch.parseListingURL(rawUrl);
        if (!u.ok || u.id !== idCheck.id) return {ok: false, errorCode: 'invalid_url', errorLine: line};
        canonicalUrl = u.url;
      }

      const listingUid = entityUid({
        source: 'local_report', market: 'US', dataScope: schema.dataScope,
        entityKind: 'listing', externalId: idCheck.id
      });
      stagedRows.push({
        entity_uid: listingUid,
        source: 'local_report',
        market: 'US',
        audience: schema.audience,
        adapter: 'local_file',
        data_scope: schema.dataScope,
        sector: sourceKind,
        parser_version: IMPORT_PARSER_VERSION,
        entity_kind: 'listing',
        external_id: idCheck.id,
        canonical_url: canonicalUrl,
        title,
        keyword: productName(title),
        observed_at: pEnd + 'T23:59:59.000Z',
        ingested_at: ingestedAt,
        time_precision: 'period',
        day_utc: pEnd,
        report_period_start: pStart,
        report_period_end: pEnd,
        report_timezone: tz,
        metric: 'units_sold',
        subject: 'listing',
        basis: 'fixed_period',
        raw_label: units.label,
        exact_value: units.exact,
        precision: units.precision,
        missing_reason: units.missingReason,
        currency: priceVal.minor === null ? null : (get('currency').toUpperCase() || 'USD'),
        price_minor: priceVal.minor,
        price_role: priceVal.minor === null ? null : 'offer'
      });

      const vidRaw = get('video_id');
      if (vidRaw) {
        const vidCheck = validateStrictId(vidRaw, 'video_analytics');
        if (!vidCheck.ok) return {ok: false, errorCode: vidCheck.reason, errorLine: line};
        const videoUid = entityUid({
          source: 'local_report', market: 'US', dataScope: schema.dataScope,
          entityKind: 'video', externalId: vidCheck.id
        });
        stagedLinks.push({
          listingUid,
          videoUid,
          videoId: vidCheck.id,
          creator: get('creator_handle') || null,
          videoUrl: get('video_url') || null,
          title,
          pEnd,
          pStart,
          tz
        });
      }
    } else if (sourceKind === 'video_analytics') {
      const idCheck = validateStrictId(get('video_id'), sourceKind);
      if (!idCheck.ok) return {ok: false, errorCode: idCheck.reason, errorLine: line};
      const title = get('title').slice(0, 240);
      const creator = get('creator_handle').replace(/^@/, '');
      if (!title || isUnsafeText(title) || !/^[\w.-]{1,32}$/.test(creator)) {
        return {ok: false, errorCode: 'invalid_creator_or_title', errorLine: line};
      }
      const pStart = get('period_start');
      const pEnd = get('period_end');
      const tz = get('timezone');
      if (!isValidDay(pStart) || !isValidDay(pEnd) || pEnd < pStart || !tz || tz.length > 40) {
        return {ok: false, errorCode: 'invalid_period', errorLine: line};
      }
      if (!reportStart) { reportStart = pStart; reportEnd = pEnd; reportTz = tz; }
      else if (reportStart !== pStart || reportEnd !== pEnd || reportTz !== tz) {
        return {ok: false, errorCode: 'mixed_report_periods', errorLine: line};
      }
      const views = Watch.classifyCounter(get('views'));
      if (!views.ok) return {ok: false, errorCode: views.reason, errorLine: line};
      const canonicalUrl = 'https://www.tiktok.com/@' + creator + '/video/' + idCheck.id;
      const uid = entityUid({
        source: 'local_report', market: 'US', dataScope: schema.dataScope,
        entityKind: 'video', externalId: idCheck.id
      });
      stagedRows.push({
        entity_uid: uid,
        source: 'local_report',
        market: 'US',
        audience: schema.audience,
        adapter: 'local_file',
        data_scope: schema.dataScope,
        sector: sourceKind,
        parser_version: IMPORT_PARSER_VERSION,
        entity_kind: 'video',
        external_id: idCheck.id,
        canonical_url: canonicalUrl,
        title,
        keyword: productName(title),
        creator_key: creator.toLowerCase(),
        creator_name: creator,
        observed_at: pEnd + 'T23:59:59.000Z',
        ingested_at: ingestedAt,
        time_precision: 'period',
        day_utc: pEnd,
        report_period_start: pStart,
        report_period_end: pEnd,
        report_timezone: tz,
        metric: 'views',
        subject: 'video',
        basis: 'fixed_period',
        raw_label: views.label,
        exact_value: views.exact,
        precision: views.precision,
        missing_reason: views.missingReason,
        currency: null,
        price_minor: null,
        price_role: null
      });
    } else if (sourceKind === 'partner_catalog') {
      const idCheck = validateStrictId(get('offer_id'), sourceKind);
      if (!idCheck.ok) return {ok: false, errorCode: idCheck.reason, errorLine: line};
      const title = get('title').slice(0, 240);
      if (!title || isUnsafeText(title)) return {ok: false, errorCode: 'invalid_title', errorLine: line};
      const link = get('link');
      let parsedLink;
      try {
        parsedLink = new URL(link);
        if (parsedLink.protocol !== 'https:' || parsedLink.username || parsedLink.password) throw Error();
      } catch {
        return {ok: false, errorCode: 'invalid_url', errorLine: line};
      }
      const currency = get('currency').toUpperCase();
      if (currency !== 'USD') return {ok: false, errorCode: 'unsupported_currency', errorLine: line};
      const priceVal = Watch.priceToMinor(get('price'));
      if (!priceVal.ok || priceVal.minor === null) return {ok: false, errorCode: 'invalid_price', errorLine: line};
      const obsDay = get('observed_date');
      if (!isValidDay(obsDay)) return {ok: false, errorCode: 'invalid_date', errorLine: line};
      if (!reportStart) { reportStart = obsDay; reportEnd = obsDay; reportTz = 'UTC'; }
      const uid = entityUid({
        source: 'local_report', market: 'US', dataScope: schema.dataScope,
        entityKind: 'listing', externalId: idCheck.id
      });
      // Catalog feed NEVER creates sales counts — metric is catalog_price only.
      stagedRows.push({
        entity_uid: uid,
        source: 'local_report',
        market: 'US',
        audience: schema.audience,
        adapter: 'local_file',
        data_scope: schema.dataScope,
        sector: sourceKind,
        parser_version: IMPORT_PARSER_VERSION,
        entity_kind: 'listing',
        external_id: idCheck.id,
        canonical_url: parsedLink.origin + parsedLink.pathname,
        title,
        keyword: productName(title),
        observed_at: obsDay + 'T00:00:00.000Z',
        ingested_at: ingestedAt,
        time_precision: 'day',
        day_utc: obsDay,
        report_period_start: obsDay,
        report_period_end: obsDay,
        report_timezone: 'UTC',
        metric: 'catalog_price',
        subject: 'listing',
        basis: 'unknown',
        raw_label: null,
        exact_value: null,
        precision: 'missing',
        missing_reason: 'catalog_no_sales_metric',
        currency: 'USD',
        price_minor: priceVal.minor,
        price_role: 'offer'
      });
    }
  }

  return {
    ok: true,
    sourceKind,
    accountKey,
    fileName: basename(fileName),
    fileHash,
    reportPeriodStart: reportStart,
    reportPeriodEnd: reportEnd,
    reportTimezone: reportTz,
    rows: stagedRows,
    links: stagedLinks
  };
}

export async function waitFileStable(filePath, {settleMs = 200} = {}) {
  const first = statSync(filePath);
  if (!first.isFile()) return {ok: false, errorCode: 'not_a_file'};
  if (settleMs > 0) await pause(settleMs);
  const second = statSync(filePath);
  if (first.size !== second.size || first.mtimeMs !== second.mtimeMs) {
    return {ok: false, errorCode: 'file_still_writing'};
  }
  return {ok: true, size: second.size};
}

export function commitStagedReport(db, store, staged, {importMode = 'manual', now = () => Date.now()} = {}) {
  const tx = fn => (typeof db.transaction === 'function' ? db.transaction(fn) : fn());
  const at = new Date(now()).toISOString();

  if (!staged.ok) {
    const importId = randomUUID();
    db.prepare(
      'INSERT INTO radar_file_imports(import_id, source_kind, account_key, file_name, file_hash, import_mode, status, rows_total, rows_accepted, rows_rejected, error_code, error_line, imported_at) ' +
      'VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)'
    ).bind(
      importId, staged.sourceKind || 'unknown', staged.accountKey || 'owner', staged.fileName || 'unknown',
      '', importMode, 'rejected', 0, 0, 0, staged.errorCode, staged.errorLine ?? 0, at
    ).run();
    return {ok: false, status: 'rejected', importId, errorCode: staged.errorCode, errorLine: staged.errorLine ?? 0};
  }

  return tx(() => {
    const exactDup = db.prepare(
      "SELECT import_id, revision FROM radar_file_imports WHERE source_kind=? AND account_key=? AND file_hash=? AND status IN ('imported','revised') LIMIT 1"
    ).bind(staged.sourceKind, staged.accountKey, staged.fileHash).first();
    if (exactDup) {
      return {
        ok: true,
        status: 'duplicate',
        importId: exactDup.import_id,
        revision: exactDup.revision,
        rowsAccepted: 0,
        fileHash: staged.fileHash
      };
    }

    const samePeriod = db.prepare(
      "SELECT COALESCE(MAX(revision), 0) AS max_rev FROM radar_file_imports " +
      "WHERE source_kind=? AND account_key=? AND report_period_start=? AND report_period_end=? AND status IN ('imported','revised')"
    ).bind(staged.sourceKind, staged.accountKey, staged.reportPeriodStart, staged.reportPeriodEnd).first();
    const revision = (samePeriod?.max_rev ?? 0) + 1;
    const status = revision > 1 ? 'revised' : 'imported';
    const importId = randomUUID();

    const runId = store.createRun({mode: 'local_file', parserVersion: IMPORT_PARSER_VERSION, startedAt: at});
    const jobId = store.createJob({
      runId, source: 'local_report', jobKind: 'import_file', sector: staged.sourceKind,
      market: 'US', dataScope: REPORT_SCHEMAS[staged.sourceKind].dataScope,
      adapter: 'local_file', mode: importMode, parserVersion: IMPORT_PARSER_VERSION
    });
    store.markJobRunning(jobId, {adapter: 'local_file', parserVersion: IMPORT_PARSER_VERSION});

    for (const row of staged.rows) {
      store.upsertEntityAndObservation(row, {runId, jobId, fileHash: staged.fileHash, revision});
    }
    for (const link of staged.links) {
      // Ensure referenced video exists before linking
      const hasVid = db.prepare('SELECT entity_uid FROM radar_entities WHERE entity_uid=?').bind(link.videoUid).first();
      if (!hasVid) {
        const creator = link.creator || 'unknown';
        store.upsertEntityAndObservation({
          entity_uid: link.videoUid,
          source: 'local_report',
          market: 'US',
          data_scope: REPORT_SCHEMAS[staged.sourceKind].dataScope,
          entity_kind: 'video',
          external_id: link.videoId,
          canonical_url: link.videoUrl || ('https://www.tiktok.com/@' + creator + '/video/' + link.videoId),
          title: link.title,
          keyword: productName(link.title),
          creator_key: creator.toLowerCase(),
          creator_name: creator,
          observed_at: link.pEnd + 'T23:59:59.000Z',
          ingested_at: at,
          time_precision: 'period',
          day_utc: link.pEnd,
          report_period_start: link.pStart,
          report_period_end: link.pEnd,
          report_timezone: link.tz,
          sector: staged.sourceKind,
          adapter: 'local_file',
          parser_version: IMPORT_PARSER_VERSION,
          metric: 'views',
          subject: 'video',
          basis: 'fixed_period',
          raw_label: null,
          exact_value: null,
          precision: 'missing',
          missing_reason: 'missing_views'
        }, {runId, jobId, fileHash: staged.fileHash, revision});
      }
      store.recordLink({
        listingUid: link.listingUid,
        videoUid: link.videoUid,
        relation: 'report_id_pair',
        evidenceUrl: link.videoUrl,
        source: 'local_report'
      });
    }

    store.finishJob(jobId, {
      status: 'saved',
      received: staged.rows.length,
      accepted: staged.rows.length,
      exactCounter: staged.rows.filter(r => r.precision === 'exact').length,
      missingField: staged.rows.filter(r => r.precision !== 'exact').length,
      detail: {fileName: staged.fileName, revision, importMode}
    });
    store.finishRun(runId, {status: 'saved', summary: {sourceKind: staged.sourceKind, revision, rows: staged.rows.length}});
    store.updateSourceAttempt('local_report', {status: 'saved', success: true});

    db.prepare(
      'INSERT INTO radar_file_imports(import_id, source_kind, account_key, file_name, file_hash, report_period_start, report_period_end, report_timezone, import_mode, status, revision, rows_total, rows_accepted, rows_rejected, imported_at) ' +
      'VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
    ).bind(
      importId, staged.sourceKind, staged.accountKey, staged.fileName, staged.fileHash,
      staged.reportPeriodStart, staged.reportPeriodEnd, staged.reportTimezone,
      importMode, status, revision, staged.rows.length, staged.rows.length, 0, at
    ).run();

    return {
      ok: true,
      status,
      importId,
      runId,
      jobId,
      revision,
      rowsAccepted: staged.rows.length,
      fileHash: staged.fileHash,
      reportPeriodStart: staged.reportPeriodStart,
      reportPeriodEnd: staged.reportPeriodEnd
    };
  });
}

export async function importReportFile(db, store, {filePath, sourceKind, accountKey = 'owner', importMode = 'manual', settleMs = 200, now = () => Date.now()}) {
  const name = basename(filePath);
  const ext = extname(name).toLowerCase();
  if (TEMP_EXTS.has(ext)) {
    return commitStagedReport(db, store, {ok: false, sourceKind, accountKey, fileName: name, errorCode: 'file_still_writing', errorLine: 0}, {importMode, now});
  }
  const stability = await waitFileStable(filePath, {settleMs});
  if (!stability.ok) {
    return commitStagedReport(db, store, {ok: false, sourceKind, accountKey, fileName: name, errorCode: stability.errorCode, errorLine: 0}, {importMode, now});
  }
  const buffer = readFileSync(filePath);
  const staged = stageReportBuffer({buffer, fileName: name, sourceKind, accountKey, now: new Date(now()).toISOString()});
  if (!staged.ok) {
    staged.sourceKind = sourceKind;
    staged.accountKey = accountKey;
    staged.fileName = name;
  }
  return commitStagedReport(db, store, staged, {importMode, now});
}

export async function scanWatchedFolder(db, store, {folderPath, sourceKind, accountKey = 'owner', settleMs = 200, now = () => Date.now()}) {
  const root = resolve(folderPath);
  const entries = readdirSync(root, {withFileTypes: true}).filter(e => e.isFile());
  const results = [];
  for (const entry of entries) {
    // Never follow traversal or delete/move the original file.
    const full = join(root, entry.name);
    const res = await importReportFile(db, store, {filePath: full, sourceKind, accountKey, importMode: 'watched_folder', settleMs, now});
    results.push({fileName: entry.name, ...res});
  }
  return results;
}

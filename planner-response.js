((root) => {
'use strict';

function integer(value) {
  const number = typeof value === 'string' && /^\d{1,13}$/.test(value) ? Number(value) : value;
  return Number.isSafeInteger(number) && number >= 0 && number <= 1e12 ? number : null;
}

const transientBatchErrors = new Map([
  [4, 'provider_timeout'],
  [8, 'provider_quota'],
  [14, 'provider_unavailable'],
]);

function readBatch(data, { keyword, from, through, trends, includeKeyword }) {
  const invalid = () => { throw Error('invalid_planner_batch'); };
  if (!Array.isArray(data?.['2']) || data['2'].length !== 2 || !data['2'].every(part => typeof part === 'string')) invalid();
  let table, chart;
  try { [table, chart] = data['2'].map(part => JSON.parse(part)); } catch { invalid(); }
  const [tableStatus, chartStatus] = [table, chart].map(frame => frame?.['1']?.['3']?.['1']);
  if (tableStatus === 16 || chartStatus === 16) throw Error('provider_auth_failed');
  if (transientBatchErrors.has(tableStatus)) throw Error(transientBatchErrors.get(tableStatus));
  if (tableStatus !== 0 || (chartStatus !== 0 && !transientBatchErrors.has(chartStatus))) invalid();
  const rows = table?.['2']?.['1'] ?? [];
  const tableMonths = table?.['3']?.['2'], chartMonths = chartStatus === 0 ? chart?.['2']?.['2'] : null;
  const reportedMonths = tableMonths ?? chartMonths ?? [];
  if (!table?.['2'] || !Array.isArray(rows) || rows.length > 10 ||
      !Array.isArray(reportedMonths) || reportedMonths.length > 12) invalid();
  const labels = reportedMonths.map(entry => {
    const y = entry?.['2']?.['1'], m = entry?.['2']?.['2'];
    if (!Number.isInteger(y) || y < 2000 || y > 2100 || !Number.isInteger(m) || m < 1 || m > 12) invalid();
    return y + '-' + String(m).padStart(2, '0');
  });
  if (!labels.every((label, i) => label >= from && label <= through && (!i || label > labels[i - 1]))) invalid();
  const aligned = trends && labels.length > 0 && (!tableMonths || chartMonths == null ||
    Array.isArray(chartMonths) && chartMonths.length === labels.length && chartMonths.every((m, i) =>
      m?.['2']?.['1'] === tableMonths[i]['2']['1'] && m['2']['2'] === tableMonths[i]['2']['2']));
  const keyOf = value => value.trim().replace(/ +/g, ' ').toLowerCase();
  const seen = new Set(), ideas = [];
  for (const row of rows) {
    const label = row?.['1'];
    if (typeof label !== 'string' || !label.length || label.length > 150 || /[\x00-\x1f]/.test(label)) invalid();
    const key = keyOf(label);
    if (!key || !includeKeyword(label) || seen.has(key)) continue;
    seen.add(key);
    const monthlyVolume = integer(row['1000']);
    const competitionCode = [1, 2, 3].includes(row['1001']) ? row['1001'] : null;
    const idea = { keyword: label.trim(), monthlyVolume, competitionCode };
    const series = row['1021'];
    if (aligned && Array.isArray(series) && series.length === labels.length) {
      const monthly = labels.map((month, i) => ({ month, volume: integer(series[i]) }));
      if (monthly.some(point => point.volume !== null)) idea.monthly = monthly;
    }
    ideas.push(idea);
  }
  return { kind: 'google_ads_web_ideas', market: 'US', language: 'en', network: 'GOOGLE_SEARCH', keyword,
    period: labels.length ? [labels[0], labels.at(-1)] : null, exactInPage: seen.has(keyOf(keyword)), rows: ideas };
}

const capturedBatchLimit = 512 * 1024;
async function capturedBatchText(file, pasted) {
  if (pasted.length > capturedBatchLimit) throw Error('Nội dung Batch Response vượt giới hạn 512 KB.');
  if (pasted.trim()) {
    if (file) throw Error('Chọn tệp hoặc dán nội dung Response cho một báo cáo.');
    return pasted;
  }
  if (!file) throw Error('Dán nội dung Response của request Batch hoặc chọn tệp đã lưu.');
  if (!file.size || file.size > capturedBatchLimit) throw Error('Chọn tệp Batch Response từ 1 byte đến 512 KB.');
  return file.text();
}
function readCapturedBatch(text, { keyword, readOn, today, scopeConfirmed, includeKeyword }) {
  const date = typeof readOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(readOn) ? new Date(readOn+'T00:00:00.000Z') : null;
  if (!keyword || scopeConfirmed !== true || !date || !Number.isFinite(date.valueOf()) ||
      date.toISOString().slice(0,10) !== readOn || readOn < '2000-01-01' || readOn > '2100-12-31' || readOn > today)
    throw Error('Điền từ khóa gốc, ngày đọc và xác nhận phạm vi Hoa Kỳ của lượt tra.');
  if (typeof text === 'string' && (text.length > capturedBatchLimit || new TextEncoder().encode(text).length > capturedBatchLimit))
    throw Error('Nội dung Batch Response vượt giới hạn 512 KB.');
  const raw = typeof text === 'string' ? text.replace(/^\uFEFF/,'').trimStart() : '';
  if (!/^\)\]\}'\r?\n/.test(raw)) throw Error('Dùng nội dung trong tab Response của request Batch.');
  date.setUTCDate(0);
  let report;
  try {
    report = readBatch(JSON.parse(raw.slice(4)), { keyword, from:'2000-01', through:date.toISOString().slice(0,7), trends:true, includeKeyword });
  } catch (error) {
    const problem = {
      provider_auth_failed: 'Báo cáo Batch ghi phiên Google bị từ chối. Tra lại trong Keyword Planner rồi sao chép Response mới.',
      provider_timeout: 'Báo cáo Batch ghi Google xử lý bảng quá thời gian chờ.',
      provider_quota: 'Báo cáo Batch ghi Google đã giới hạn lượt tra.',
      provider_unavailable: 'Báo cáo Batch ghi bảng Keyword Planner tạm thời không khả dụng.',
    };
    throw Error(Object.hasOwn(problem, error.message) ? problem[error.message] : 'Báo cáo Batch không đọc được hoặc kỳ đo không khớp ngày đã nhập.');
  }
  if (!report.rows.length) throw Error('Báo cáo Batch không có dòng từ khóa phù hợp để nhập.');
  return report;
}

const api = { readBatch, readCapturedBatch, capturedBatchText, capturedBatchLimit };
if (typeof module !== 'undefined') module.exports = api;
else root.PlannerResponse = api;
})(globalThis);

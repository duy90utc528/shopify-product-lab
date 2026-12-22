// Keep estimates, normalized interest and coverage of our own sample separate.
import Lab from '../core.js';
import Trends from '../research-trends.js';
import Opportunity from '../opportunity-core.js';
import { acceleration } from './market-discovery.mjs';

const DAY = 86400000;
const round = n => Math.round(n * 100) / 100;
const growth = (a, b) => b > 0 ? (a / b - 1) * 100 : null;
const pct = (a,b) => b > 0 ? round(growth(a,b)) : null;
const month = n => new Date(n).toISOString().slice(0,7);
function windows(values, size) {
  const sum = v => v.reduce((a,b) => a + b, 0);
  const totals = [3,2,1].map(i => {
    const start = values.length - i * size;
    return start >= 0 ? sum(values.slice(start,start + size)) : null;
  });
  const [older, prior, latest] = totals;
  const current = growth(latest, prior), previous = growth(prior, older);
  return { totals, changePct: pct(latest, prior),
    accelerationPp: current == null || previous == null ? null : round(current - previous) };
}

export function monthly(series, query, day) {
  const { metric, start, values } = series || {};
  const url = Opportunity.reference(series?.url);
  if (!query || !url || !['searches','amazonTop50Units'].includes(metric) || series.geo !== 'US' || series.query !== query ||
      !/^20\d\d-(0[1-9]|1[0-2])$/.test(start) || !Array.isArray(values) || values.length < 2 ||
      values.length > 60 || !values.every(x => Number.isSafeInteger(x) && x >= 0 && x <= 1e12)) throw Error('invalid_monthly');
  const first = new Date(start + '-01');
  const after = Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + values.length, 1);
  if (after > Date.parse(day)) throw Error('incomplete_month');
  const peak = Math.max(...values), last = values.at(-1);
  return { metric, url, start, values, end: month(after - 1), ageDays: (Date.parse(day) - after) / DAY,
    last, peak, peakGapPct: pct(last, peak), changePct: pct(last, values.at(-2)),
    yoyPct: pct(last, values.at(-13)), threeMonths: windows(values, 3) };
}

// Normalize and retain only the one weekly series actually measured.
// Never splice independently normalized Google Trends exports.
export function weekly(csv, query, day) {
  if (!csv) return null;
  if (!query) throw Error('missing_term');
  let result;
  try { result = Trends.analyze(csv, day); } catch { throw Error('invalid_weekly_series'); }
  const label = result.terms[0].label;
  if (!result.us || result.terms.length !== 1 ||
      label.replace(/:?\s*\((US|United States)\)$/i,'').trim() !== query) throw Error('unexpected_term');
  const rows = Lab.parseCSV(csv);
  const start = rows.findIndex(r => /^week$/i.test(r[0].trim())) + 1;
  const values = rows.slice(start, rows.length - result.ignored).map(([date,value]) => [date.trim(), value.trim()]);
  return { values, stale: result.stale, ignored: result.ignored, ...acceleration(csv, day)[0] };
}

// First observed URL per activity and channel in the lookback. Missing or
// failed collection days never count as zero. No extrapolation from today's scan.
export function sampleHistory(history, topic, day) {
  const series = {};
  const prior = history.filter(h => h.topic === topic && h.day < day).sort((a,b) => a.day.localeCompare(b.day));
  for (const site of ['reddit','facebook','tiktok']) {
    const seen = new Set(), days = new Map();
    for (const run of prior) {
      const meta = run.sources?.[site];
      const ok = ['ok','empty'].includes(meta?.status) && (!meta.followup || ['ok','empty'].includes(meta.followup));
      let n = 0;
      for (const row of run.rows) {
        if (row.source !== site || row.kind !== 'discussion' || seen.has(row.url)) continue;
        seen.add(row.url);
        n++;
      }
      if (ok) days.set(run.day, n);
    }
    const values = Array.from({length: 84}, (_,i) => days.get(new Date(Date.parse(day) - (84-i)*DAY).toISOString().slice(0,10)));
    const coverage = [0,28,56].map(i => values.slice(i,i+28).filter(Number.isFinite).length);
    const complete = coverage[2] === 28 && coverage[1] === 28;
    series[site] = { coverage, periods: complete ? windows(values.slice(coverage[0] === 28 ? 0 : 28), 28) : null };
  }
  return series;
}

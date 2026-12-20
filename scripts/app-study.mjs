import { existsSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import Research from '../app-intelligence.js';
import Survey from '../app-survey.js';
import Feedback from '../app-feedback.js';
import pilot from '../app-pilot.js';

function load(path) {
  const bytes = readFileSync(path);
  if (bytes.length > 12000000) throw Error('file_too_large');
  return JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, ''));
}

function withRun(base, dir) {
  const result = structuredClone(base);
  const has = (key) => existsSync(join(dir, key + '.json'));
  const items = (key) => {
    const { items, queries = [] } = load(join(dir, key + '.json'));
    result.coverage = (result.coverage || []).filter(
      (c) => c.source !== key && !(key.startsWith('windows') && c.source.startsWith('windows'))
    );
    const counts = new Map();
    for (const row of queries) counts.set(row.status, (counts.get(row.status) || 0) + 1);
    for (const [status, count] of counts) result.coverage.push({ source: key, status, count });
    if (!Array.isArray(items)) throw Error('invalid_checkpoint');
    return items;
  };
  if (!['windows-web', 'windows', 'android', 'demand'].some(has)) throw Error('no_app_checkpoint');
  for (const platform of ['android', 'windows']) {
    const source = platform === 'windows' && has('windows-web') ? 'windows-web' : platform;
    if (!has(source)) continue;
    const records = items(source);
    if (records.some((r) => r.platform !== platform)) throw Error('wrong_store');
    result.apps = (result.apps || []).filter((r) => r.platform !== platform).concat(records);
  }
  if (has('demand')) result.queue = items('demand');
  return result;
}

export function standalone(report) {
  const asset = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const data = JSON.stringify(report.data).replaceAll('<', '\\u003c');
  const js = (path) => (path === 'app-pilot.js' ? 'globalThis.AppPilot=' + data + ';' : asset(path));
  return asset('app-intelligence.html')
    .replace(
      '<link rel="stylesheet" href="./app-intelligence.css">',
      () => '<style>' + asset('app-intelligence.css') + '</style>'
    )
    .replace(/<script src="\.\/(app-[\w-]+\.js)"><\/script>/g, (_, file) => '<script>' + js(file) + '</script>')
    .replace('value="90" selected', 'value="90"')
    .replace('value="' + report.days + '"', 'value="' + report.days + '" selected')
    .replace(/<nav>.*?<\/nav>/, '<nav>OneLab · Bản lưu ngoại tuyến</nav>');
}

export function appCommand(flags) {
  try {
    const allowed = [
      'demo',
      'file',
      'run',
      'days',
      'format',
      'out',
      'response',
      'study',
      'route',
      'sku',
      'orders'
    ];
    if (
      Object.entries(flags).some(
        ([k, v]) => !allowed.includes(k) || (k === 'demo' ? v !== true : typeof v !== 'string')
      ) ||
      (!flags.demo && !flags.file && !flags.run) ||
      (flags.file && flags.demo)
    )
      throw Error('choose_app_source');
    if (flags.response && (!flags.out || flags.format !== 'json' || !flags.file))
      throw Error('response_requires_file_and_new_json');
    const format = flags.format || 'summary';
    let data = flags.file
      ? load(flags.file)
      : flags.demo
        ? pilot
        : {
            version: pilot.version,
            studies: pilot.studies,
            routes: [],
            evidence: [],
            contacts: [],
            apps: [],
            queue: []
          };
    if (flags.run) data = withRun(data, flags.run);
    if (flags.response) data = Research.recordContact(data, load(flags.response));
    const report = Research.analyze(data, Research.today(), Number(flags.days || 90));
    const { asOf, days, stats, ranked } = report;
    const summary = {
      ok: true,
      asOf,
      days,
      stats,
      coverage: report.data.coverage,
      studies: ranked.map((s) => ({
        id: s.id,
        name: s.name,
        platform: s.platform,
        segment: s.segment,
        requests: s.requests,
        communities: s.venues,
        budgetSignals: s.buyers,
        verifiedChannels: s.ready.map((c) => c.name),
        replies: s.replies,
        trials: s.trials,
        priceUSD: s.price,
        acceptedPrice: s.paying,
        priceEvidence: s.priceEvidence,
        considerPrototype: s.recommend,
        next: s.decision
      }))
    };
    let result;
    if (format !== 'orders' && (flags.orders || flags.sku)) throw Error('use_orders_format');
    if (format === 'orders') {
      const study = ranked.find((s) => s.id === flags.study);
      if (!study || !flags.orders || !flags.sku) throw Error('orders_study_and_sku_required');
      if (statSync(flags.orders).size > 4000000) throw Error('orders_file_too_large');
      result = { json: Feedback.orders(readFileSync(flags.orders, 'utf8'), study, flags.sku, asOf, days) };
    } else if (format === 'json') result = { json: report.data };
    else if (format === 'brief') result = { text: Research.brief(report) };
    else if (format === 'survey' || format === 'followup') {
      const study = ranked.find((s) => s.id === flags.study);
      if (!study) throw Error('choose_study');
      result = {
        text: (format === 'survey' ? Survey.survey : Survey.followUp)(
          study,
          study.ready.find((c) => c.id === flags.route)
        )
      };
    } else if (format === 'html') result = { text: standalone(report) };
    else if (format === 'summary') result = { json: summary };
    else throw Error('invalid_app_format');
    if (!flags.out) return { exitCode: 0, ...result };
    writeFileSync(flags.out, (result.text ?? JSON.stringify(result.json, null, 2)) + '\n', {
      flag: 'wx',
      mode: 0o600
    });
    return { exitCode: 0, json: { ok: true, format, stats, coverage: report.data.coverage } };
  } catch (err) {
    return {
      exitCode: 1,
      json: { ok: false, error: err instanceof SyntaxError ? 'invalid_json' : err.code || err.message }
    };
  }
}

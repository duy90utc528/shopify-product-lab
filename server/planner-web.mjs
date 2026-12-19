import PlannerResponse from '../planner-response.js';

export function createPlannerWeb({ requireData, payload, fail, statusError, sensitive } = {}) {
  const endpoint = 'https://ads.google.com/ga/_/AwKeywordPlanner/_/rpc/BatchService/Batch';
  const queryKeys = ['authuser', 'xt', 'acx-v-bv', 'acx-v-clt', 'rpcTrackingId', 'f.sid'];
  const formKeys = ['hl', '__lu', '__u', '__c', 'f.sid', 'ps', '__ar', 'activityContext',
    'requestPriority', 'activityType', 'activityId', 'uniqueFingerprint', 'previousPlace',
    'activityName', 'destinationPlace'];
  const headerValue = (value, max) => typeof value === 'string' && value.length > 0 &&
    value.length <= max && /^[ -~]+$/.test(value);
  const scope = [['language', '1000'], ['locations', '2840'], ['network', '1']];

  function readSession(raw, normalizeScope = false) {
    if (typeof raw !== 'string' || raw.length > 45000) return { status: 'capture_format' };
    try {
      const { url, form, cookie, xsrf, buildVersion } = JSON.parse(raw);
      if (typeof url !== 'string') return { status: 'capture_format' };
      let target;
      try { target = new URL(url); } catch { return { status: 'wrong_endpoint' }; }
      if (target.origin + target.pathname !== endpoint || target.username || target.password || target.hash)
        return { status: 'wrong_endpoint' };
      if (!headerValue(cookie, 16000) || !headerValue(xsrf, 4096) || !headerValue(buildVersion, 128) ||
          typeof form !== 'string') return { status: 'capture_format' };
      const body = new URLSearchParams(form);
      if ([...target.searchParams.keys()].some(k => !queryKeys.includes(k)) ||
          [...body.keys()].some(k => !formKeys.includes(k)) ||
          queryKeys.some(k => target.searchParams.getAll(k).length !== 1) ||
          formKeys.some(k => body.getAll(k).length !== 1) ||
          body.get('f.sid') !== target.searchParams.get('f.sid') ||
          body.get('activityType') !== 'PLACE_CHANGE' || body.get('ps') !== 'aw' ||
          body.get('previousPlace') !== '/aw/keywordplanner/home' ||
          body.get('destinationPlace') !== '/aw/keywordplanner/ideas/new') return { status: 'unsupported_request' };

      const batch = JSON.parse(body.get('__ar'));
      if (!Array.isArray(batch['2']) || batch['2'].length !== 2) return { status: 'unsupported_request' };
      const parts = batch['2'].map(part => JSON.parse(part));
      for (const [i, part] of parts.entries()) {
        const query = part['2'], filters = query?.['2'];
        if (part['1']?.['5'] !== ['TABLE', 'TABLE_CHART'][i] || !Array.isArray(filters)) return { status: 'unsupported_request' };
        const seed = filters.filter(f => f?.['1'] === 'keyword_seed');
        if (seed.length !== 1 || !Array.isArray(seed[0]['4']) || seed[0]['4'].length !== 1 ||
            typeof seed[0]['4'][0]?.['6'] !== 'string') return { status: 'unsupported_request' };
        for (const [field, expected] of scope) {
          const matches = filters.filter(f => f?.['1'] === field);
          if (normalizeScope) {
            if (matches.length > 1) return { status: 'wrong_scope' };
            if (matches.length) matches[0]['4'] = [{ '3': expected }];
            else filters.push({ '1': field, '4': [{ '3': expected }] });
          } else {
            const values = matches[0]?.['4'];
            if (matches.length !== 1 || !Array.isArray(values) || values.length !== 1 ||
                values[0]?.['3'] !== expected) return { status: 'wrong_scope' };
          }
        }
      }
      const table = parts[0]['2'];
      if (!Array.isArray(table['1']) || !['text', 'search_volume', 'competition'].every(field => table['1'].includes(field)))
        return { status: 'unsupported_request' };
      return { status: 'loaded', session: { target, body, batch, parts, cookie, xsrf, buildVersion } };
    } catch { return { status: 'unsupported_request' }; }
  }

  async function read(raw, keyword, now, signal) {
    const { session } = readSession(raw);
    if (!session) fail('provider_not_configured');
    const { target, body, batch, parts, cookie, xsrf, buildVersion } = session;
    const current = new Date(now), year = current.getUTCFullYear(), month = current.getUTCMonth();
    const start = new Date(Date.UTC(year, month - 12, 1)), end = new Date(Date.UTC(year, month, 0));
    const date = d => ({ '1': d.getUTCFullYear(), '2': d.getUTCMonth() + 1, '3': d.getUTCDate() });
    for (const part of parts) {
      const query = part['2'];
      query['2'].find(filter => filter['1'] === 'keyword_seed')['4'] = [{ '6': keyword }];
      query['4'] = { '1': date(start), '2': date(end) };
    }
    parts[0]['2']['7'] = { '1': 0, '2': 10 };
    batch['2'] = parts.map(part => JSON.stringify(part));
    body.set('__ar', JSON.stringify(batch));

    const response = await fetch(target, { method: 'POST', signal, redirect: 'manual',
      credentials: 'omit', cache: 'no-store', body,
      headers: { accept: '*/*', 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
        origin: target.origin, referer: target.origin + '/aw/keywordplanner/home',
        cookie, 'x-framework-xsrf-token': xsrf, 'x-same-domain': '1', 'build-version': buildVersion } });
    if (response.status !== 200) {
      if (response.body) await response.body.cancel().catch(() => {});
      if (response.status === 504) fail('provider_timeout');
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        let login = false;
        try { login = new URL(response.headers.get('location'), target).origin === 'https://accounts.google.com'; } catch { /* No usable location. */ }
        if (login) fail('provider_auth_failed');
      }
      if (response.status === 429 || response.status === 503) {
        const hint = response.headers.get('retry-after');
        const at = hint && Date.parse(hint);
        const delay = /^\d{1,6}$/.test(hint ?? '') ? Number(hint) * 1000 :
          Number.isFinite(at) && new Date(at).toUTCString() === hint ? at - Date.now() : 0;
        if (delay > 0 && delay <= 172800000)
          fail(response.status === 429 ? 'provider_quota' : 'provider_unavailable', Date.now() + delay);
      }
      statusError(response.status, 'google_planner_web', null);
    }

    const { data } = await payload(response, 'google_planner_web');
    const from = start.toISOString().slice(0, 7), through = end.toISOString().slice(0, 7);
    const disallowed = [xsrf, buildVersion, ...cookie.split(';').map(pair => pair.slice(pair.indexOf('=') + 1).trim()),
      ...['__lu', '__u', '__c', 'f.sid'].map(field => body.get(field))].filter(value => value.length >= 6);
    let report;
    try {
      report = PlannerResponse.readBatch(data, { keyword, from, through, trends: parts[0]['2']['1'].includes('search_volume_trends'),
        includeKeyword: label => !sensitive(label) && !disallowed.some(value => label.includes(value)) });
    } catch (error) {
      if (['provider_auth_failed', 'provider_timeout', 'provider_quota', 'provider_unavailable'].includes(error.message))
        fail(error.message);
      fail();
    }
    const serialized = JSON.stringify(report);
    requireData(!disallowed.some(value => serialized.includes(value)));
    return report;
  }

  function prepareBrowserCapture(raw) {
    const { status, session } = readSession(raw, true);
    if (!session) return { status };
    const { target, body, batch, parts, cookie, xsrf, buildVersion } = session;
    batch['2'] = parts.map(part => JSON.stringify(part));
    body.set('__ar', JSON.stringify(batch));
    return { status, session: JSON.stringify({ url: target.href, form: body.toString(), cookie, xsrf, buildVersion }) };
  }

  return { ready: raw => readSession(raw).status === 'loaded', configuration: raw => readSession(raw).status,
    prepareBrowserCapture, read };
}

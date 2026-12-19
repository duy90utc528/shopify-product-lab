import Watch from '../tiktok-shop-watch.js';

export const HTTP_PARSER_VERSION = 'radar-http/1.0.0';
const MAX_HTML_BYTES = 1536 * 1024;
const ALLOWED_HOSTS = new Set(['shop.tiktok.com', 'www.tiktok.com']);
const VERIFY_MARKERS = [
  'verify to continue',
  'drag the puzzle',
  'verify you are human',
  'captcha',
  'security check',
  'xác minh để tiếp tục',
  'log in to search',
  'log in to tiktok'
];
const EMPTY_MARKERS = ['no results found', 'no products found', 'no videos found'];

function stripTracking(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.hostname === 'www.tiktok.com' && u.pathname.startsWith('/search')) {
      const q = u.searchParams.get('q');
      return u.origin + u.pathname + (q ? '?q=' + encodeURIComponent(q) : '');
    }
    return u.origin + u.pathname.replace(/\/$/, '');
  } catch {
    return null;
  }
}

function checkRegionAndIdentity(job, finalUrl) {
  if (!finalUrl) return {ok: false, status: 'failed', reason: 'invalid_final_url'};
  let parsed;
  try {
    parsed = new URL(finalUrl);
  } catch {
    return {ok: false, status: 'failed', reason: 'invalid_final_url'};
  }
  if (!ALLOWED_HOSTS.has(parsed.hostname)) {
    if (/^shop-[a-z]{2}\.tiktok\.com$/i.test(parsed.hostname)) {
      return {ok: false, status: 'blocked', reason: 'region_mismatch'};
    }
    return {ok: false, status: 'blocked', reason: 'invalid_host'};
  }
  if (job.source === 'shop') {
    const seg = /^\/([a-z]{2})\//i.exec(parsed.pathname);
    if (seg && seg[1].toLowerCase() !== 'us') {
      return {ok: false, status: 'blocked', reason: 'region_mismatch'};
    }
    if (job.jobKind === 'recheck' && job.targetId) {
      const pdp = Watch.parseListingURL(finalUrl);
      if (!pdp.ok) {
        return {ok: false, status: 'failed', reason: pdp.reason === 'region_mismatch' ? 'region_mismatch' : 'identity_changed'};
      }
      if (pdp.id !== String(job.targetId)) {
        return {ok: false, status: 'failed', reason: 'identity_changed'};
      }
    }
  } else if (job.source === 'tiktok' && job.jobKind === 'recheck' && job.targetId) {
    const vid = Watch.parseVideoURL(finalUrl);
    if (!vid.ok || vid.id !== String(job.targetId)) {
      return {ok: false, status: 'failed', reason: 'identity_changed'};
    }
  }
  return {ok: true};
}

function parseRetryAfterSeconds(header) {
  if (!header) return null;
  const trimmed = String(header).trim();
  if (/^\d+$/.test(trimmed)) return Math.min(Number(trimmed), 86400);
  const when = Date.parse(trimmed);
  if (!Number.isNaN(when)) {
    const sec = Math.ceil((when - Date.now()) / 1000);
    return sec > 0 ? Math.min(sec, 86400) : 0;
  }
  return null;
}

function decodeEntities(s) {
  return s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
}

function stripTags(html) {
  return decodeEntities(
    html.replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<aside[\s\S]*?<\/aside>/gi, ' ')
      .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
      .replace(/<[^>]+>/g, '\n')
  );
}

export function parsePublicHtml(html, job) {
  const lowered = html.toLowerCase();
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const titleText = titleMatch ? titleMatch[1].toLowerCase() : '';
  const visible = stripTags(html).toLowerCase();
  if (VERIFY_MARKERS.some(m => visible.includes(m) || titleText.includes(m))) {
    const isLogin = visible.includes('log in to search') || visible.includes('log in to tiktok');
    return {status: 'blocked', reason: isLogin ? 'login_required' : 'verify_required', rows: [], stats: {candidateLinks: 0}};
  }
  if (EMPTY_MARKERS.some(m => visible.includes(m))) {
    return {status: 'empty', reason: 'explicit_empty', rows: [], stats: {candidateLinks: 0}};
  }

  // Strip aside and footer blocks before card extraction to avoid store-level counter leakage.
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<aside[\s\S]*?<\/aside>/gi, '')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '');

  const rows = new Map();
  let candidateLinks = 0;

  if (job.source === 'shop') {
    const linkRe = /<a\b[^>]*href=["']([^"']*\/pdp\/[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = linkRe.exec(cleaned)) !== null) {
      candidateLinks++;
      const href = m[1].startsWith('http') ? m[1] : 'https://shop.tiktok.com' + m[1];
      const parsed = Watch.parseListingURL(href);
      if (!parsed.ok || rows.has(parsed.id)) continue;
      const anchorText = decodeEntities(m[2].replace(/<[^>]+>/g, ' '));
      if (!anchorText || anchorText.length < 3) continue;
      rows.set(parsed.id, {
        id: parsed.id,
        url: parsed.url,
        title: anchorText.slice(0, 240),
        price: null,
        counter: null,
        missingReason: 'html_link_only'
      });
      if (rows.size >= 24) break;
    }
  } else {
    const linkRe = /<a\b[^>]*href=["']([^"']*\/@[\w.-]{1,32}\/video\/\d{10,25}[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = linkRe.exec(cleaned)) !== null) {
      candidateLinks++;
      const href = m[1].startsWith('http') ? m[1] : 'https://www.tiktok.com' + m[1];
      const parsed = Watch.parseVideoURL(href);
      if (!parsed.ok || rows.has(parsed.id)) continue;
      const anchorText = decodeEntities(m[2].replace(/<[^>]+>/g, ' '));
      if (!anchorText || anchorText.length < 3) continue;
      rows.set(parsed.id, {
        id: parsed.id,
        url: parsed.url,
        creator: parsed.creator,
        title: anchorText.slice(0, 240),
        counter: null,
        missingReason: 'missing_views'
      });
      if (rows.size >= 24) break;
    }
  }

  if (rows.size > 0) {
    return {status: 'saved', reason: null, rows: [...rows.values()], stats: {candidateLinks, htmlExtracted: rows.size}};
  }
  if (candidateLinks > 0) {
    return {status: 'failed', reason: 'dom_changed', rows: [], stats: {candidateLinks}};
  }
  const hasAppShell = lowered.includes('__next_data__') || lowered.includes('__universal_data_for_rehydration__') || lowered.includes('id="root"');
  return {
    status: 'failed',
    reason: hasAppShell ? 'html_shell_only' : 'dom_changed',
    rows: [],
    stats: {candidateLinks: 0, htmlShell: hasAppShell}
  };
}

export async function fetchPublicHtmlJob(job, {fetchImpl = globalThis.fetch, signal, timeoutMs = 12000} = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('timeout')), timeoutMs);
  const onAbort = () => controller.abort(signal.reason);
  if (signal) signal.addEventListener('abort', onAbort, {once: true});

  try {
    // Public GET with zero session/cookies/credentials.
    const response = await fetchImpl(job.url, {
      method: 'GET',
      redirect: 'follow',
      credentials: 'omit',
      headers: {
        'accept': 'text/html,application/xhtml+xml',
        'accept-language': 'en-US,en;q=0.9'
      },
      signal: controller.signal
    });
    const finalUrl = stripTracking(response.url || job.url);
    const httpStatus = response.status;

    if (httpStatus === 429) {
      return {
        status: 'blocked',
        reason: 'rate_limited',
        httpStatus,
        retryAfterSec: parseRetryAfterSeconds(response.headers?.get?.('retry-after')) ?? 300,
        finalUrl,
        parserVersion: HTTP_PARSER_VERSION,
        rows: []
      };
    }
    if (httpStatus === 401 || httpStatus === 403) {
      return {
        status: 'blocked',
        reason: httpStatus === 401 ? 'login_required' : 'permission_denied',
        httpStatus,
        finalUrl,
        parserVersion: HTTP_PARSER_VERSION,
        rows: []
      };
    }
    if (httpStatus >= 500) {
      return {
        status: 'failed',
        reason: 'upstream_5xx',
        httpStatus,
        finalUrl,
        parserVersion: HTTP_PARSER_VERSION,
        rows: []
      };
    }
    if (httpStatus === 404 || httpStatus === 410) {
      return {
        status: 'failed',
        reason: 'unavailable',
        httpStatus,
        finalUrl,
        parserVersion: HTTP_PARSER_VERSION,
        rows: []
      };
    }

    const identity = checkRegionAndIdentity(job, finalUrl);
    if (!identity.ok) {
      return {
        status: identity.status,
        reason: identity.reason,
        httpStatus,
        finalUrl,
        parserVersion: HTTP_PARSER_VERSION,
        rows: []
      };
    }

    const reader = response.body?.getReader?.();
    let html = '';
    if (reader) {
      const chunks = [];
      let total = 0;
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_HTML_BYTES) {
          await reader.cancel();
          return {status: 'failed', reason: 'response_too_large', httpStatus, finalUrl, parserVersion: HTTP_PARSER_VERSION, rows: []};
        }
        chunks.push(Buffer.from(value));
      }
      html = Buffer.concat(chunks, total).toString('utf8');
    } else {
      html = await response.text();
      if (Buffer.byteLength(html, 'utf8') > MAX_HTML_BYTES) {
        return {status: 'failed', reason: 'response_too_large', httpStatus, finalUrl, parserVersion: HTTP_PARSER_VERSION, rows: []};
      }
    }

    const parsed = parsePublicHtml(html, job);
    return {
      ...parsed,
      httpStatus,
      finalUrl,
      parserVersion: HTTP_PARSER_VERSION
    };
  } catch (error) {
    const isTimeout = error?.message === 'timeout' || error?.name === 'TimeoutError';
    return {
      status: signal?.aborted ? 'cancelled' : 'failed',
      reason: signal?.aborted ? 'cancelled' : (isTimeout ? 'network_timeout' : 'network_error'),
      httpStatus: null,
      finalUrl: null,
      parserVersion: HTTP_PARSER_VERSION,
      rows: []
    };
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

// Optional US proxy resolver for OneLab local Radar (supports direct proxy URL or Webshare REST API).
// Never logs, stores in SQLite, or returns credentials to the browser UI.

const WEBSHARE_LIST_URL = 'https://proxy.webshare.io/api/v2/proxy/list/?mode=direct&page=1&page_size=25';
const CACHE_TTL_MS = 15 * 60 * 1000;
const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'socks5:']);

export function parseProxyUrl(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const u = new URL(raw.trim());
    if (!ALLOWED_PROTOCOLS.has(u.protocol) || !u.hostname || !u.port) return null;
    const port = Number(u.port);
    if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
    const server = `${u.protocol}//${u.hostname}:${port}`;
    const proxy = {server};
    if (u.username) proxy.username = decodeURIComponent(u.username);
    if (u.password) proxy.password = decodeURIComponent(u.password);
    return {
      provider: 'custom_proxy',
      country: null,
      proxy,
      label: `${u.protocol.replace(':', '').toUpperCase()} ${u.hostname}:${port}`
    };
  } catch {
    return null;
  }
}

export async function fetchWebshareUsProxies(apiKey, {fetchImpl = globalThis.fetch, timeoutMs = 10000} = {}) {
  if (typeof apiKey !== 'string' || !apiKey.trim()) {
    return {ok: false, error: 'webshare_key_missing', proxies: []};
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(WEBSHARE_LIST_URL, {
      method: 'GET',
      headers: {Authorization: 'Token ' + apiKey.trim()},
      signal: controller.signal
    });
    if (res.status === 401 || res.status === 403) {
      return {ok: false, error: 'webshare_auth_failed', proxies: []};
    }
    if (!res.ok) {
      return {ok: false, error: 'webshare_unavailable', proxies: []};
    }
    const body = await res.json();
    const list = Array.isArray(body?.results) ? body.results : [];
    const us = [];
    for (const item of list) {
      if (!item || item.valid === false) continue;
      if (String(item.country_code || '').toUpperCase() !== 'US') continue;
      if (!item.proxy_address || !Number.isInteger(Number(item.port))) continue;
      const server = `http://${item.proxy_address}:${Number(item.port)}`;
      const proxy = {server};
      if (item.username) proxy.username = String(item.username);
      if (item.password) proxy.password = String(item.password);
      us.push({
        provider: 'webshare',
        country: 'US',
        city: item.city_name || '',
        proxy,
        label: `Webshare US (${item.proxy_address}:${item.port})`
      });
    }
    if (!us.length) {
      return {ok: false, error: 'webshare_no_us_proxy', proxies: []};
    }
    return {ok: true, proxies: us};
  } catch {
    return {ok: false, error: 'webshare_network_error', proxies: []};
  } finally {
    clearTimeout(timer);
  }
}

export function createProxyResolver({proxyUrl = '', webshareApiKey = '', fetchImpl = globalThis.fetch, now = () => Date.now()} = {}) {
  const custom = parseProxyUrl(proxyUrl);
  let cache = {expiresAt: 0, proxies: [], index: 0, lastError: null};

  function summary() {
    if (custom) {
      return {configured: true, provider: custom.provider, country: 'custom', label: custom.label, error: null};
    }
    if (webshareApiKey && webshareApiKey.trim()) {
      return {
        configured: true,
        provider: 'webshare',
        country: 'US',
        label: cache.proxies.length ? `Webshare US (${cache.proxies.length} IP sẵn sàng)` : 'Webshare US (API đã cấu hình)',
        error: cache.lastError
      };
    }
    return {configured: false, provider: null, country: null, label: null, error: null};
  }

  async function resolveProxy() {
    if (custom) return {ok: true, ...custom};
    if (!webshareApiKey || !webshareApiKey.trim()) return {ok: true, proxy: null, provider: null, label: null};
    if (cache.proxies.length && cache.expiresAt > now()) {
      const picked = cache.proxies[cache.index % cache.proxies.length];
      cache.index++;
      return {ok: true, ...picked};
    }
    const fetched = await fetchWebshareUsProxies(webshareApiKey, {fetchImpl});
    if (!fetched.ok) {
      cache.lastError = fetched.error;
      return {ok: false, error: fetched.error, proxy: null};
    }
    cache = {expiresAt: now() + CACHE_TTL_MS, proxies: fetched.proxies, index: 1, lastError: null};
    return {ok: true, ...fetched.proxies[0]};
  }

  return {summary, resolveProxy};
}

// The build supplies these two arguments from the same tracked sources as the browser.
// No embedded credentials or local identity fallback.
import { createResearch } from './research.mjs';
import { createOpportunity } from './opportunity.mjs';
import Opportunity from '../opportunity-core.js';
export function createWorker(Lab, assets) {
  const LIMIT = 1_800_000; // D1 rows have a 2 MB maximum, including metadata.
  const utf8 = new TextEncoder();
  const security = {
    'cache-control': 'private, no-store',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'cross-origin-resource-policy': 'same-origin',
    'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'content-security-policy': [
      "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:", "font-src 'self'", "connect-src 'self'",
      "object-src 'none'", "base-uri 'none'", "form-action 'none'",
      "frame-ancestors 'self' https://chatgpt.com"
    ].join('; ')
  };
  const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
    status, headers: { ...security, 'content-type': 'application/json; charset=utf-8', ...extra }
  });
  const error = (status, code, extra) => json({ error: code }, status, extra);
  const unsupported = allow => error(405, 'method_not_allowed', { allow });

  async function ownerKey(id) {
    const bytes = await crypto.subtle.digest('SHA-256', utf8.encode(id));
    return [...new Uint8Array(bytes)].map(x => x.toString(16).padStart(2, '0')).join('');
  }

  // Reject unexpected fields, object-valued scalars, and common accidental
  // disclosures. Free text must still be de-identified before entry.
  const token = /(?:shp(?:at|ca|pa|ss|ua|ka)_|github_pat_|gh[pousr]_|sk-(?:proj-)?[a-z0-9_-]{16}|bearer\s+\S{8}|-----BEGIN [A-Z ]*PRIVATE KEY|(?:access[_-]?token|api[_-]?key|client[_-]?secret|password|signature|token|x-amz-credential)\s*[=:])/i;
  const email = /[\w.+-]@[a-z\d.-]{1,200}\.[a-z]{2,}/i;
  const phone = /(?:^|[^\d])(?:\+?\d[ .()\-]*){9,15}(?:$|[^\d])/;
  const record = (row, keys) =>
    row !== null && typeof row === 'object' && !Array.isArray(row) &&
    Object.keys(row).every(key => keys.includes(key));
  function scalar(value) {
    if (typeof value === 'string') {
      Lab.check(value.length <= 5000 && !value.includes('\0'));
      Lab.check(!token.test(value) && !email.test(value), 'sensitive_data');
    } else {
      Lab.check(Number.isFinite(value) || typeof value === 'boolean');
    }
  }
  function fields(row, keys, nested = []) {
    Lab.check(record(row, keys));
    for (const [key, value] of Object.entries(row)) if (!nested.includes(key)) scalar(value);
  }
  function validate(body) {
    Lab.check(record(body, ['revision', 'state']));
    const { state, revision } = body;
    Lab.check(Number.isSafeInteger(revision) && revision >= 0 && revision < Number.MAX_SAFE_INTEGER);
    fields(state, ['schema', 'demo', 'active', 'products', 'nominee'], ['products']);
    Lab.check(state.demo === false && Array.isArray(state.products) && state.products.length <= 250);
    const productFields = [...Object.keys(Lab.draftProduct()), 'sample'];
    const costs = Object.keys(Lab.costNames);
    const offer = ['title', 'copy', 'policy', 'url', 'code'];
    const collections = {
      evidence: ['id', 'source', 'date', 'url', 'note'],
      quotes: ['id', 'name', 'unit', 'ship', 'duty', 'days', 'note'],
      posts: ['id', 'channel', 'date', 'hook', 'demo', 'status', 'link'],
      metrics: Lab.metricCols,
      orders: ['ref', 'date', 'due', 'qty', 'paid', 'refunded', 'status', 'note', 'sync']
    };
    const nested = ['scores', 'checks', 'angles', 'costs', 'offer', 'sample', ...Object.keys(collections)];
    for (const product of state.products) {
      fields(product, productFields, nested);
      fields(product.costs, costs);
      fields(product.offer, offer);
      if (product.sample !== undefined) fields(product.sample, ['date', 'note', 'result', 'quote']);
      for (const key of ['scores', 'checks', 'angles']) {
        Lab.check(Array.isArray(product[key]) && product[key].length <= 50);
        product[key].forEach(scalar);
      }
      for (const [key, keys] of Object.entries(collections)) {
        Lab.check(Array.isArray(product[key]) && product[key].length <= 15000);
        for (const row of product[key]) fields(row, keys);
      }
      for (const order of product.orders) {
        Lab.check(typeof order.ref === 'string' && /^[A-Za-z0-9_#-]{1,50}$/.test(order.ref));
        Lab.check(order.sync === undefined || (typeof order.sync === 'string' &&
          /^[A-Z_]{1,50} · [A-Z_]{1,50} · [A-Z_]{1,50}$/.test(order.sync)));
        Lab.check(typeof order.note === 'string' && !phone.test(order.note), 'sensitive_data');
      }
      for (const row of product.metrics) Lab.check(typeof row.channel === 'string');
    }
    // Browser dates are local. Do not reject today's valid entries at UTC midnight.
    const lastLocalDay = new Date(Date.now() + 14 * 3600_000).toISOString().slice(0, 10);
    Lab.validateState(state, lastLocalDay);
  }

  async function readJson(request, limit = LIMIT) {
    const large = () => error(413, limit === LIMIT ? 'workspace_too_large' : 'request_too_large');
    if (!/^application\/json(?:\s*;\s*charset\s*=\s*"?utf-8"?)?$/i.test(request.headers.get('content-type') || ''))
      return error(415, 'json_required');
    if (Number(request.headers.get('content-length')) > limit) return large();
    if (!request.body) return error(400, 'bad_json');
    const reader = request.body.getReader();
    try {
      const decoder = new TextDecoder('utf-8', { fatal: true });
      let total = 0, text = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > limit) {
          await reader.cancel().catch(() => {});
          return large();
        }
        text += decoder.decode(value, { stream: true });
      }
      return JSON.parse(text + decoder.decode());
    } catch {
      return error(400, 'bad_json');
    } finally {
      reader.releaseLock();
    }
  }

  async function write(request, db, owner) {
    const body = await readJson(request);
    if (body instanceof Response) return body;
    try { validate(body); }
    catch (e) { return error(422, e.message === 'sensitive_data' ? e.message : 'invalid_workspace'); }

    const { state, revision } = body;
    const snapshot = JSON.stringify(state);
    if (utf8.encode(snapshot).length > LIMIT) return error(413, 'workspace_too_large');
    const id = crypto.randomUUID(), updatedAt = new Date().toISOString();
    const save = revision === 0
      ? db.prepare(`INSERT INTO workspaces (owner_key, revision, snapshot, write_id, updated_at)
                    VALUES (?, 1, ?, ?, ?) ON CONFLICT(owner_key) DO NOTHING`)
          .bind(owner, snapshot, id, updatedAt)
      : db.prepare(`UPDATE workspaces SET revision=revision+1, snapshot=?, write_id=?, updated_at=?
                    WHERE owner_key=? AND revision=?`)
          .bind(snapshot, id, updatedAt, owner, revision);

    // One D1 transaction. The unique write_id makes stale writes no-ops for
    // BOTH audit statements, even when the losing writer guessed revision+1.
    const [result] = await db.batch([
      save,
      db.prepare(`INSERT INTO workspace_events (owner_key, revision, updated_at, product_count)
                  SELECT owner_key, revision, updated_at, ? FROM workspaces
                  WHERE owner_key=? AND write_id=?`).bind(state.products.length, owner, id),
      db.prepare(`DELETE FROM workspace_events WHERE owner_key=? AND revision <=
                  (SELECT revision-100 FROM workspaces WHERE owner_key=? AND write_id=?)`)
        .bind(owner, owner, id)
    ]);
    if (result.meta.changes === 1) return json({ revision: revision + 1, updatedAt });
    const current = await db.prepare('SELECT revision FROM workspaces WHERE owner_key=?').bind(owner).first();
    return json({ error: 'revision_conflict', revision: current?.revision ?? 0 }, 409);
  }

  const research = createResearch({ json, error, unsupported, readJson, token, email, phone });

  const opportunity = createOpportunity({Core:Opportunity,json,error,unsupported,readJson});

  async function api(request, env, url) {
    const { headers, method } = request;
    // Only trust this behind the Sites authentication gateway. Never read
    // identity from an email, query parameter, POST body or service credential.
    const id = headers.get('oai-authenticated-user-id');
    if (!id || id.length > 512 || /[\s,]/.test(id)) return error(401, 'sign_in_required');
    const origin = headers.get('origin'), site = headers.get('sec-fetch-site');
    if (((method === 'PUT' || origin !== null) && origin !== url.origin) ||
        (site !== null && site !== 'same-origin')) return error(403, 'origin_rejected');

    if (url.pathname.startsWith('/api/research/')) return research(request, env, url);

    if (url.pathname === '/api/opportunities' || url.pathname.startsWith('/api/opportunities/')) {
      if (!env?.DB) return error(503, 'storage_unavailable');
      return opportunity(request,env.DB,await ownerKey(id),url);
    }
    const history = url.pathname === '/api/history';
    if (!history && url.pathname !== '/api/workspace') return error(404, 'not_found');
    if (method !== 'GET' && (history || method !== 'PUT')) return unsupported(history ? 'GET' : 'GET, PUT');
    if (!env?.DB) return error(503, 'storage_unavailable');
    const db = env.DB, owner = await ownerKey(id);
    if (method === 'PUT') return write(request, db, owner);
    if (history) {
      const { results } = await db.prepare(`SELECT revision, updated_at AS updatedAt, product_count AS productCount
          FROM workspace_events WHERE owner_key=? ORDER BY revision DESC LIMIT 20`).bind(owner).all();
      return json({ events: results });
    }
    const row = await db.prepare('SELECT revision, snapshot, updated_at FROM workspaces WHERE owner_key=?')
      .bind(owner).first();
    return row
      ? json({ revision: row.revision, state: JSON.parse(row.snapshot), updatedAt: row.updated_at })
      : json({ revision: 0, state: null });
  }

  return {
    async fetch(request, env) {
      const url = new URL(request.url);
      if (url.pathname.startsWith('/api/')) {
        try { return await api(request, env, url); }
        catch { return error(503, 'storage_unavailable'); }
      }
      const key = url.pathname === '/' ? '/index.html' : url.pathname;
      if (!Object.hasOwn(assets, key)) return error(404, 'not_found');
      if (!['GET', 'HEAD'].includes(request.method)) return unsupported('GET, HEAD');
      const [type, text] = assets[key];
      return new Response(request.method === 'HEAD' ? null : text, {
        headers: { ...security, 'content-type': type + '; charset=utf-8' }
      });
    }
  };
}

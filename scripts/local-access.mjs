import { randomBytes, timingSafeEqual } from 'node:crypto';

const path = '/_local/open';
const token = () => randomBytes(32).toString('hex');
const equal = (a, b) => typeof a === 'string' && typeof b === 'string' && /^[0-9a-f]{64}$/.test(a) &&
  timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };

function loginPage(res) {
  const nonce = randomBytes(16).toString('base64');
  res.writeHead(200, { ...headers, 'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; connect-src 'self'; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` });
  res.end(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mở OneLab trên máy</title><style nonce="${nonce}">body{font:1rem/1.55 system-ui,sans-serif;color:#19382e;background:#f4f8f3;margin:0}main{max-width:34rem;margin:10vh auto;padding:1.5rem}h1{line-height:1.15}code{color:#205c45}</style>
<main><p>OneLab</p><h1>Mở không gian trên máy</h1><p id="status" role="status">Mở liên kết phiên từ cửa sổ OneLab. Nhấn Enter ở cửa sổ đó để lấy liên kết mới.</p></main>
<script nonce="${nonce}">
async function openWorkspace() {
  const key = location.hash.slice(1);
  if (!key) return;
  history.replaceState(null, '', location.pathname);
  const status = document.getElementById('status');
  status.textContent = 'Đang mở phiên…';
  try {
    if (!/^[0-9a-f]{64}$/.test(key)) throw Error();
    const response = await fetch(location.pathname, { method: 'POST', headers: { Authorization: 'Bearer ' + key }, cache: 'no-store' });
    if (!response.ok) throw Error();
    location.replace('/');
  } catch {
    status.textContent = 'Liên kết phiên đã được dùng hoặc không còn hợp lệ. Nhấn Enter ở cửa sổ OneLab để lấy liên kết mới.';
  }
}
window.addEventListener('hashchange', openWorkspace);
void openWorkspace();
</script></html>`);
}

export function localAccess(origin) {
  const name = 'onelab_local_' + new URL(origin).port;
  let launch = null;
  const session = token();
  return {
    issueLaunch() {
      launch = token();
      return origin + path + '#' + launch;
    },
    handle(req, res, url) {
      const cookies = (req.headers.cookie ?? '').split(';').map(part => part.trim());
      const matching = cookies.filter(part => part.startsWith(name + '='));
      const authenticated = matching.length === 1 && equal(matching[0].slice(name.length + 1), session);
      if (url.pathname === path && !url.search) {
        if (req.method === 'GET') {
          if (authenticated) res.writeHead(303, { ...headers, Location: '/#' }).end();
          else loginPage(res);
        } else if (req.method === 'POST' && req.headers.origin === origin && req.headers.authorization?.startsWith('Bearer ') &&
            equal(req.headers.authorization.slice(7), launch)) {
          launch = null;
          res.writeHead(204, { ...headers, 'Set-Cookie': `${name}=${session}; Path=/; HttpOnly; SameSite=Strict` }).end();
        } else {
          res.writeHead(403, headers).end();
        }
        return false;
      }
      if (authenticated) return true;
      if (req.method === 'GET' && !url.pathname.startsWith('/api/')) {
        res.writeHead(303, { ...headers, Location: path }).end();
      } else {
        res.writeHead(401, { ...headers, 'Content-Type': 'application/json' }).end('{"error":"sign_in_required"}');
      }
      return false;
    }
  };
}

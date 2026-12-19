/**
 * Read-only Shopify Admin GraphQL → shopify-ops/v1, Node 22+.
 * No browser or external dependencies. See ../docs/SHOPIFY.md.
 */
import { createHmac } from 'node:crypto';
import { realpath, writeFile } from 'node:fs/promises';
import { dirname, extname, relative, resolve, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import Lab from '../core.js';

const VERSION = '2026-10';
const FILE = fileURLToPath(import.meta.url);
const PROJECT = resolve(dirname(FILE), '..');
const MAX_PAGES = 200; // 5,000 orders/run; reduce --days rather than returning a partial file.
const QUERY = `query Ops($filter: String!, $after: String) {
  shop { currencyCode }
  orders(first: 25, after: $after, query: $filter, sortKey: CREATED_AT) {
    pageInfo { hasNextPage endCursor }
    nodes {
      id createdAt test cancelledAt
      displayFinancialStatus displayFulfillmentStatus returnStatus
      totalReceivedSet { shopMoney { amount currencyCode } }
      totalRefundedSet { shopMoney { amount currencyCode } }
      lineItems(first: 5) {
        nodes { sku quantity }
        pageInfo { hasNextPage }
      }
    }
  }
}`;
const QUERY_WITH_UTM = QUERY.replace('id createdAt test cancelledAt',`id createdAt test cancelledAt
      customerJourneySummary {
        ready momentsCount { count precision }
        firstVisit { utmParameters { source medium campaign content } }
        lastVisit { utmParameters { source medium campaign content } }
      }`);

class OpsError extends Error {}
function requireValue(value, message = 'Dữ liệu từ API không đúng định dạng. Không ghi tệp.') {
  if (!value) throw new OpsError(message);
}

function asDays(days) {
  requireValue(/^(?:[1-9]|[1-5]\d|60)$/.test(String(days)), 'Chọn --days từ 1 đến 60.');
  return Number(days);
}

function credentials(env) {
  const domain = (env.SHOPIFY_SHOP ?? '').trim().toLowerCase();
  const token = env.SHOPIFY_ADMIN_TOKEN ?? '';
  const key = env.SHOPIFY_REF_KEY ?? '';
  requireValue(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$/.test(domain),
    'SHOPIFY_SHOP phải là tên miền cửa hàng dạng ten-shop.myshopify.com.');
  requireValue(/^[\x21-\x7e]{16,1024}$/.test(token), 'Thiếu hoặc sai SHOPIFY_ADMIN_TOKEN.');
  requireValue(/^[a-f0-9]{64}$/i.test(key), 'SHOPIFY_REF_KEY cần 64 ký tự hex ngẫu nhiên, cố định cho cửa hàng.');
  return { domain, token, key: Buffer.from(key, 'hex') };
}

// Never echo provider response bodies, environment values, request headers or raw errors.
async function getPage(auth, variables, fetcher, sleep, query) {
  const url = 'https://' + auth.domain + '/admin/api/' + VERSION + '/graphql.json';
  for (let i = 0; i < 4; i++) {
    let res;
    try {
      res = await fetcher(url, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30_000),
        headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': auth.token },
        body: JSON.stringify({ query, variables })
      });
    } catch {
      throw new OpsError('Kết nối Shopify thất bại hoặc quá 30 giây. Kiểm tra mạng và tên cửa hàng.');
    }
    const version = res.headers.get('x-shopify-api-version');
    requireValue(!version || version === VERSION, 'Phiên bản API đã thay đổi. Kiểm tra adapter trước khi xuất.');
    let retry = res.status === 429 || [500, 502, 503, 504].includes(res.status);
    if (!retry) {
      requireValue(res.status !== 401 && res.status !== 403,
        'Shopify từ chối truy cập. Kiểm tra hạn token, cửa hàng, read_orders và cấp 1.');
      requireValue(res.ok, 'Shopify trả về lỗi HTTP. Kiểm tra phiên bản ứng dụng và quyền đọc.');
      let payload;
      try { payload = await res.json(); }
      catch { throw new OpsError('Phản hồi không phải JSON hợp lệ.'); }
      const errors = payload?.errors ?? [];
      requireValue(Array.isArray(errors));
      if (!errors.length) {
        requireValue(!payload?.extensions?.search?.some(s => s.warnings?.length),
          'Shopify cảnh báo về bộ lọc tìm kiếm. Kiểm tra phiên bản trước khi xuất.');
        return payload?.data;
      }
      retry = errors.every(x => x?.extensions?.code === 'THROTTLED');
      requireValue(retry, 'Lỗi GraphQL. Kiểm tra read_orders, quyền dữ liệu cấp 1 và trường API. Không ghi dữ liệu dở dang.');
    }
    if (i < 3) {
      const wait = Number(res.headers.get('retry-after'));
      requireValue(!Number.isFinite(wait) || wait <= 30, 'Shopify yêu cầu chờ. Hãy chạy lại sau.');
      await sleep(1000 * Math.max(2 ** i, Number.isFinite(wait) ? wait : 0));
    }
  }
  throw new OpsError('Shopify đang giới hạn hoặc tạm gián đoạn. Hãy xuất lại sau.');
}

function usdCents(bag) {
  const { amount, currencyCode } = bag?.shopMoney ?? {};
  requireValue(currencyCode === 'USD', 'Chỉ hỗ trợ shopMoney bằng USD. Không tự quy đổi tiền tệ.');
  // Shopify MoneyV2.amount is a decimal string. Never silently round sub-cent input.
  const match = typeof amount === 'string' && /^(\d+)(?:\.(\d{1,2})0*)?$/.exec(amount);
  requireValue(match, 'Giá trị USD không hợp lệ.');
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  requireValue(Number.isSafeInteger(cents));
  return cents;
}
function validStatus(value) {
  requireValue(typeof value === 'string' && /^[A-Z_]{1,48}$/.test(value));
  return value;
}
function validSku(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,48}$/.test(value);
}
function organicUtm(journey,sku){
  if(journey?.ready!==true||journey.momentsCount?.precision!=='EXACT'||journey.momentsCount?.count!==1)return null;
  const first=journey.firstVisit?.utmParameters,last=journey.lastVisit?.utmParameters;
  const prefix='us_'+Lab.slug(sku)+'_';
  if(!first||!last||last.medium!=='organic_social'||typeof last.source!=='string'||!/^[a-z][a-z0-9_]{0,39}$/.test(last.source)||
     typeof last.campaign!=='string'||!last.campaign.startsWith(prefix)||!/^[a-z0-9_]{1,48}$/.test(last.campaign.slice(prefix.length))||
     typeof last.content!=='string'||!/^a[1-3]h[12]v[12]$/.test(last.content)||
     !['source','medium','campaign','content'].every(field=>first[field]===last[field]))return null;
  return {channel:last.source,clip:last.content,campaign:last.campaign};
}
function normalize(node, auth, excluded, includeOrganicUtm) {
  requireValue(typeof node?.test === 'boolean');
  if (node.test) { excluded.test++; return; }
  const lines = node.lineItems;
  requireValue(Array.isArray(lines?.nodes) && typeof lines.pageInfo?.hasNextPage === 'boolean');
  if (lines.pageInfo.hasNextPage) { excluded.tooManyLines++; return; }
  if (!lines.nodes.length || !lines.nodes.every(item => validSku(item?.sku))) {
    excluded.invalidSku++; return;
  }
  const sku = lines.nodes[0].sku;
  if (!lines.nodes.every(item => item.sku === sku)) { excluded.mixedSku++; return; }
  let qty = 0;
  for (const line of lines.nodes) {
    requireValue(Number.isSafeInteger(line.quantity) && line.quantity > 0);
    qty += line.quantity;
    requireValue(Number.isSafeInteger(qty));
  }
  requireValue(typeof node.id === 'string' && /^gid:\/\/shopify\/Order\/\d+$/.test(node.id));
  requireValue(node.cancelledAt === null || (typeof node.cancelledAt === 'string' && Number.isFinite(Date.parse(node.cancelledAt))));
  const ref = 'S-' + createHmac('sha256', auth.key).update(auth.domain + '|' + node.id).digest('hex').slice(0, 16);
  const utm=includeOrganicUtm&&!node.cancelledAt?organicUtm(node.customerJourneySummary,sku):null;
  return {
    ref, date: new Date(node.createdAt).toISOString().slice(0, 10), sku, qty,
    paid: usdCents(node.totalReceivedSet) / 100, refunded: usdCents(node.totalRefundedSet) / 100,
    financialStatus: validStatus(node.displayFinancialStatus === null ? 'UNKNOWN' : node.displayFinancialStatus),
    fulfillmentStatus: validStatus(node.displayFulfillmentStatus), returnStatus: validStatus(node.returnStatus),
    cancelled: Boolean(node.cancelledAt), source: 'unknown', ...(utm?{organicUtm:utm}:{})
  };
}

function summarize(orders) {
  const totals = { orders: orders.length, units: 0, received: 0, refunded: 0, netPayments: 0, cancelled: 0,
    financial: {}, fulfillment: {}, returns: {} };
  for (const row of orders) {
    totals.units += row.qty;
    totals.received += Math.round(row.paid * 100);
    totals.refunded += Math.round(row.refunded * 100);
    totals.cancelled += Number(row.cancelled);
    for (const [group, field] of [['financial','financialStatus'], ['fulfillment','fulfillmentStatus'], ['returns','returnStatus']]) {
      const code = row[field];
      totals[group][code] = (totals[group][code] ?? 0) + 1;
    }
  }
  requireValue([totals.units, totals.received, totals.refunded].every(Number.isSafeInteger));
  totals.netPayments = (totals.received - totals.refunded) / 100;
  totals.received /= 100;
  totals.refunded /= 100;
  return totals;
}

export async function snapshot({ env = process.env, days = 30, now = new Date(), fetcher = fetch, sleep = pause, includeOrganicUtm = false } = {}) {
  days = asDays(days);
  const auth = credentials(env);
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - days + 1);
  const filter = "created_at:>='" + start.toISOString() + "' created_at:<='" + now.toISOString() + "'";
  const orders = [], seen = new Set(), cursors = new Set();
  const excluded = { test: 0, mixedSku: 0, invalidSku: 0, tooManyLines: 0 };
  let after = null;
  for (let page = 0; ; page++) {
    requireValue(page < MAX_PAGES, 'Đã đạt giới hạn 5.000 đơn. Giảm --days rồi chạy lại.');
    const data = await getPage(auth, { filter, after }, fetcher, sleep, includeOrganicUtm?QUERY_WITH_UTM:QUERY);
    requireValue(data?.shop?.currencyCode === 'USD', 'Cửa hàng cần dùng USD làm tiền tệ gốc. Không tự quy đổi.');
    const connection = data?.orders;
    requireValue(Array.isArray(connection?.nodes) && typeof connection.pageInfo?.hasNextPage === 'boolean');
    for (const node of connection.nodes) {
      const stamp = typeof node?.createdAt === 'string' ? Date.parse(node.createdAt) : NaN;
      requireValue(stamp >= start.getTime() && stamp <= now.getTime(), 'Ngày tạo đơn ngoài phạm vi. Không ghi tệp.');
      const row = normalize(node, auth, excluded, includeOrganicUtm);
      if (!row) continue;
      requireValue(!seen.has(row.ref), 'Trùng mã đơn khi phân trang. Hãy xuất lại.');
      orders.push(row);
      seen.add(row.ref);
    }
    if (!connection.pageInfo.hasNextPage) break;
    after = connection.pageInfo.endCursor;
    requireValue(typeof after === 'string' && after && !cursors.has(after), 'Con trỏ phân trang không hợp lệ.');
    cursors.add(after);
  }
  const sourceId = 'SH-' + createHmac('sha256', auth.key).update('OneLab Shopify source|' + auth.domain).digest('hex').slice(0, 24);
  return { schema: 'shopify-ops/v1', currency: 'USD', generatedAt: now.toISOString(), days, sourceId,
    orders, totals: summarize(orders), excluded };
}

function demo() {
  const row = { ref: 'S-0000000000000001', date: '2026-12-10', sku: 'DEMO-01', qty: 1, paid: 39, refunded: 0,
    financialStatus: 'PAID', fulfillmentStatus: 'UNFULFILLED', returnStatus: 'NO_RETURN', cancelled: false, source: 'unknown' };
  const orders = [row,
    { ...row, ref: 'S-0000000000000002', qty: 2, paid: 78, refunded: 39, financialStatus: 'PARTIALLY_REFUNDED',
      fulfillmentStatus: 'FULFILLED', returnStatus: 'RETURNED' }];
  return { schema: 'shopify-ops/v1', demo: true, currency: 'USD', generatedAt: '2026-12-11T12:00:00.000Z',
    days: 30, orders, totals: summarize(orders), excluded: { test: 0, mixedSku: 0, invalidSku: 0, tooManyLines: 0 } };
}

async function main() {
  let options;
  try {
    ({ values: options } = parseArgs({ options: { demo: { type: 'boolean' }, help: { type: 'boolean' },
      days: { type: 'string' }, out: { type: 'string' }, 'include-organic-utm': { type: 'boolean' } } }));
  } catch { throw new OpsError('Sai tham số. Xem --help. Không truyền bí mật trên dòng lệnh.'); }
  if (options.help) {
    console.log('node integrations/shopify-export.mjs [--days 30] [--include-organic-utm] --out ../shopify-ops.json\n' +
      'node integrations/shopify-export.mjs --demo [--out ../shopify-demo.json]\n' +
      'Đọc docs/SHOPIFY.md trước khi kết nối. Chế độ --demo không gọi mạng.');
    return;
  }
  requireValue(!options.demo || options.days === undefined, '--demo sử dụng kỳ giả lập cố định.');
  requireValue(!options.demo||!options['include-organic-utm'],'--include-organic-utm chỉ dùng khi đọc cửa hàng thật.');
  if (options.demo && !options.out) { console.log(JSON.stringify(demo(), null, 2)); return; }
  requireValue(options.out && extname(options.out).toLowerCase() === '.json', 'Cần --out trỏ tới tệp .json mới bên ngoài dự án.');
  const output = resolve(options.out);
  const dir = await realpath(dirname(output));
  const pathFromProject = relative(await realpath(PROJECT), dir);
  requireValue(pathFromProject === '..' || pathFromProject.startsWith('..' + sep) || isAbsolute(pathFromProject),
    'Lưu tệp bên ngoài thư mục dự án để tránh đưa dữ liệu lên Git.');
  const data = options.demo ? demo() : await snapshot({ days: options.days ?? 30,includeOrganicUtm:options['include-organic-utm']===true });
  await writeFile(output, JSON.stringify(data, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  console.log((options.demo ? 'Mẫu giả lập' : 'Bản chụp Shopify') + ': ' + data.orders.length +
    ' đơn; loại ' + Object.values(data.excluded).reduce((a, b) => a + b, 0) + ' đơn. Xem excluded trong JSON.');
}

if (process.argv[1] && resolve(process.argv[1]) === FILE) {
  main().catch(error => {
    console.error(error instanceof OpsError ? error.message :
      error.code === 'EEXIST' ? 'Tệp đã tồn tại. Chọn tên khác, không ghi đè.' :
        'Không thể xuất. Kiểm tra thư mục đích, quyền ghi, kết nối và định dạng dữ liệu.');
    process.exitCode = 1;
  });
}


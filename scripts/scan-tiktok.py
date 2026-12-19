"""Read public cards rendered in a dedicated local TikTok browser profile (D01).

Verifies final URL region & identity, HTTP status / Retry-After, login/verify walls,
two-sample DOM stability, and isolated card extraction via read-cards.js.
Never attempts to bypass verification challenges.
"""
import json
from pathlib import Path
import re
import sys
import time
from urllib.parse import parse_qs, urlencode, urlsplit

from playwright.sync_api import Error, sync_playwright

ALLOWED_HOSTS = {"shop.tiktok.com", "www.tiktok.com"}
VERIFY_MARKERS = (
    "verify to continue",
    "drag the puzzle",
    "verify you are human",
    "captcha",
    "security check",
    "xác minh để tiếp tục",
    "kéo mảnh ghép",
    "kiểm tra bảo mật",
)
LOGIN_MARKERS = (
    "log in to search",
    "log in to tiktok",
    "sign in to continue",
    "đăng nhập để tìm kiếm",
    "đăng nhập vào tiktok",
)
EMPTY_MARKERS = ("no results found", "no products found", "no videos found")
SHOP_PDP_RE = re.compile(r"^/us/pdp/(?:[a-z0-9-]{1,220}/)?(\d{10,25})/?$", re.I)
SHOP_REGION_RE = re.compile(r"^/([a-z]{2})/", re.I)
VIDEO_PATH_RE = re.compile(r"^/@([\w.-]{1,32})/video/(\d{10,25})/?$")

CARDS_JS = (Path(__file__).resolve().parents[1] / "extensions" / "onelab-social" / "read-cards.js").read_text("utf-8")

PDP_DETAIL_JS = """(() => {
  const heading = document.querySelector('main h1, h1');
  const title = (heading?.innerText || '').replace(/\\s+/g, ' ').trim();
  const root = heading?.closest('main') || document.body;
  const isStore = node => node.tagName === 'ASIDE' || node.tagName === 'FOOTER' || node.tagName === 'NAV' ||
    !!node.querySelector?.('a[href*="/store/"], a[href*="/seller/"]') ||
    /\\b(?:followers?|visit\\s+store)\\b/i.test((node.innerText || '').slice(0, 200));
  const parts = [];
  const walk = node => {
    if (node.nodeType === 3) {
      const v = node.nodeValue.replace(/\\s+/g, ' ').trim();
      if (v) parts.push(v);
      return;
    }
    if (node.nodeType !== 1 || ['SCRIPT','STYLE','NOSCRIPT'].includes(node.tagName)) return;
    if (node !== root && (!heading || !node.contains(heading)) && isStore(node)) return;
    for (const child of node.childNodes) walk(child);
  };
  walk(root);
  const text = parts.join('\\n');
  const start = title ? text.indexOf(title) : -1;
  const after = start >= 0 ? text.slice(start + title.length, start + title.length + 1200) : text.slice(0, 1200);
  const end = /\\b(?:buy now|add to cart)\\b/i.exec(after)?.index;
  const block = end === undefined ? after : after.slice(0, end);
  const sold = [...block.matchAll(/\\b([\\d,.]+[KM]?\\+?)\\s+sold\\b/gi)].map(m => m[1].toUpperCase());
  const prices = [...new Set([...block.matchAll(/\\$([\\d,]+\\.\\d{2})(?=\\s|$|[^\\d])/g)].map(m => m[1]))];
  const m = /^\\/us\\/pdp\\/(?:[a-z0-9-]{1,220}\\/)?(\\d{10,25})\\/?$/i.exec(location.pathname);
  if (!m || !title) return {parserVersion: 'radar-cards/2.0.0', source: 'shop', stats: {candidateLinks: m ? 1 : 0}, rows: []};
  return {
    parserVersion: 'radar-cards/2.0.0',
    source: 'shop',
    stats: {candidateLinks: 1, seenCards: 1, validIdCards: 1},
    rows: [{
      id: m[1],
      url: location.origin + location.pathname.replace(/\\/$/, ''),
      title: title.slice(0, 240),
      subject: 'listing',
      price: prices.length === 1 ? Number(prices[0].replace(/,/g, '')) : null,
      currency: prices.length >= 1 ? 'USD' : null,
      priceRole: prices.length === 1 ? 'offer' : (prices.length > 1 ? 'ambiguous' : null),
      counter: sold.length === 1 ? sold[0] : null,
      missingReason: sold.length === 0 ? 'missing_counter' : (sold.length > 1 ? 'ambiguous_counter' : null)
    }]
  };
})()"""

VIDEO_DETAIL_JS = """(() => {
  const m = /^\\/@([\\w.-]{1,32})\\/video\\/(\\d{10,25})\\/?$/.exec(location.pathname);
  if (!m) return {parserVersion: 'radar-cards/2.0.0', source: 'tiktok', stats: {candidateLinks: 0}, rows: []};
  const desc = (document.querySelector('[data-e2e="browse-video-desc"],[data-e2e="video-desc"],h1')?.innerText || '').replace(/\\s+/g, ' ').trim();
  const viewEl = document.querySelector('[data-e2e="video-views"],[data-e2e="play-count"]');
  const viewRaw = viewEl ? (viewEl.innerText || '').trim() : '';
  const vm = /\\b([\\d,.]+[KM]?\\+?)\\b/i.exec(viewRaw);
  return {
    parserVersion: 'radar-cards/2.0.0',
    source: 'tiktok',
    stats: {candidateLinks: 1, seenCards: 1, validIdCards: 1},
    rows: [{
      id: m[2],
      creator: m[1],
      url: location.origin + location.pathname.replace(/\\/$/, ''),
      title: (desc || ('Video by @' + m[1])).slice(0, 240),
      subject: 'video',
      counter: vm ? vm[1].toUpperCase() : null,
      missingReason: vm ? null : 'missing_views'
    }]
  };
})()"""


def emit(**data):
    print(json.dumps(data, ensure_ascii=True), flush=True)


def sanitize_url(raw):
    try:
        parts = urlsplit(raw)
        if parts.scheme != "https" or not parts.hostname:
            return None
        path = parts.path.rstrip("/")
        if parts.hostname == "www.tiktok.com" and path.startswith("/search"):
            q = parse_qs(parts.query).get("q")
            query = "?" + urlencode({"q": q[0]}) if q else ""
            return f"{parts.scheme}://{parts.hostname}{path}{query}"
        return f"{parts.scheme}://{parts.hostname}{path}"
    except Exception:
        return None


def parse_retry_after(headers):
    if not headers:
        return None
    val = headers.get("retry-after") or headers.get("Retry-After")
    if not val:
        return None
    val = str(val).strip()
    if val.isdigit():
        return min(int(val), 86400)
    return 300


def verify_destination(job, final_url):
    if not final_url:
        return "failed", "invalid_final_url"
    parts = urlsplit(final_url)
    host = (parts.hostname or "").lower()
    if host not in ALLOWED_HOSTS:
        if re.match(r"^shop-[a-z]{2}\.tiktok\.com$", host):
            return "blocked", "region_mismatch"
        return "blocked", "invalid_host"
    if job["source"] == "tiktok" and parts.path.lower().startswith("/login"):
        return "blocked", "login_required"
    if job["source"] == "shop":
        reg = SHOP_REGION_RE.match(parts.path)
        if reg and reg.group(1).lower() != "us":
            return "blocked", "region_mismatch"
        if job.get("jobKind") == "recheck" and job.get("targetId"):
            m = SHOP_PDP_RE.match(parts.path)
            if not m or m.group(1) != str(job["targetId"]):
                return "failed", "identity_changed"
    elif job["source"] == "tiktok" and job.get("jobKind") == "recheck" and job.get("targetId"):
        m = VIDEO_PATH_RE.match(parts.path)
        if not m or m.group(2) != str(job["targetId"]):
            return "failed", "identity_changed"
    return None, None


def row_signature(rows):
    return [(r.get("id"), r.get("counter"), r.get("price")) for r in rows]


def read_page(page, job, interactive):
    response = page.goto(job["url"], wait_until="domcontentloaded", timeout=20000)
    http_status = response.status if response else None
    headers = response.headers if response else {}
    final_url = sanitize_url(page.url)

    if http_status == 429:
        return {
            "status": "blocked", "reason": "rate_limited", "httpStatus": 429,
            "retryAfterSec": parse_retry_after(headers) or 300, "finalUrl": final_url, "rows": []
        }
    if http_status in (401, 403):
        return {
            "status": "blocked", "reason": "login_required" if http_status == 401 else "permission_denied",
            "httpStatus": http_status, "finalUrl": final_url, "rows": []
        }
    if http_status and http_status >= 500:
        return {"status": "failed", "reason": "upstream_5xx", "httpStatus": http_status, "finalUrl": final_url, "rows": []}
    if http_status in (404, 410):
        return {"status": "failed", "reason": "unavailable", "httpStatus": http_status, "finalUrl": final_url, "rows": []}

    bad_status, bad_reason = verify_destination(job, final_url)
    if bad_status:
        return {"status": bad_status, "reason": bad_reason, "httpStatus": http_status, "finalUrl": final_url, "rows": []}

    script = CARDS_JS
    if job.get("jobKind") == "recheck":
        script = PDP_DETAIL_JS if job["source"] == "shop" else VIDEO_DETAIL_JS

    deadline = time.monotonic() + 12
    waiting = False
    last_sig = None
    last_payload = None
    saw_links = False

    while time.monotonic() < deadline:
        page.wait_for_timeout(650)
        final_url = sanitize_url(page.url)
        bad_status, bad_reason = verify_destination(job, final_url)
        if bad_status:
            return {"status": bad_status, "reason": bad_reason, "httpStatus": http_status, "finalUrl": final_url, "rows": []}

        text = page.locator("body").inner_text(timeout=3000).lower()
        title_l = page.title().lower()
        is_verify = any(m in text for m in VERIFY_MARKERS) or "security check" in title_l or "kiểm tra bảo mật" in title_l
        is_login = any(m in text for m in LOGIN_MARKERS) or title_l.startswith("log in") or title_l.startswith("đăng nhập")
        if is_verify or is_login:
            reason = "verify_required" if is_verify else "login_required"
            if not interactive:
                return {"status": "blocked", "reason": reason, "httpStatus": http_status, "finalUrl": final_url, "rows": []}
            if not waiting:
                waiting = True
                emit(jobId=job.get("jobId"), status="blocked", reason=reason, source=job["source"], scope=job.get("sector", ""))
                deadline = time.monotonic() + 120
            continue

        extracted = page.evaluate(script)
        rows = extracted if isinstance(extracted, list) else (extracted or {}).get("rows", [])
        stats = {} if isinstance(extracted, list) else (extracted or {}).get("stats", {})
        parser_version = "legacy" if isinstance(extracted, list) else (extracted or {}).get("parserVersion", "radar-cards/2.0.0")
        if stats.get("candidateLinks", 0) > 0:
            saw_links = True

        if rows:
            sig = row_signature(rows)
            # D01 stability: require two consecutive matching observations in the same load.
            if sig == last_sig:
                return {
                    "status": "saved", "reason": None, "httpStatus": http_status, "finalUrl": final_url,
                    "parserVersion": parser_version, "stats": stats, "rows": rows
                }
            last_sig = sig
            last_payload = (parser_version, stats, rows)
            continue

        if "something went wrong" in text or "404 not found" in text or "page not available" in text:
            return {"status": "failed", "reason": "unavailable", "httpStatus": http_status, "finalUrl": final_url, "rows": []}
        if any(m in text for m in EMPTY_MARKERS):
            return {"status": "empty", "reason": "explicit_empty", "httpStatus": http_status, "finalUrl": final_url, "stats": stats, "rows": []}

    if last_payload:
        parser_version, stats, rows = last_payload
        return {
            "status": "saved", "reason": None, "httpStatus": http_status, "finalUrl": final_url,
            "parserVersion": parser_version, "stats": stats, "rows": rows
        }
    if waiting:
        return {"status": "blocked", "reason": "verify_required", "httpStatus": http_status, "finalUrl": final_url, "rows": []}
    return {
        "status": "failed",
        "reason": "dom_changed" if saw_links else "timeout",
        "httpStatus": http_status,
        "finalUrl": final_url,
        "rows": []
    }


def main():
    config = json.load(sys.stdin)
    interactive = bool(config.get("interactive"))
    proxy_cfg = config.get("proxy")
    launch_kwargs = {
        "headless": not interactive,
        "accept_downloads": False,
        "locale": "en-US",
    }
    if isinstance(proxy_cfg, dict) and isinstance(proxy_cfg.get("server"), str) and proxy_cfg["server"]:
        launch_kwargs["proxy"] = {
            k: v for k, v in proxy_cfg.items() if k in ("server", "username", "password") and isinstance(v, str) and v
        }
    with sync_playwright() as pw:
        profile = Path(config["directory"]) / "tiktok-browser"
        context = pw.chromium.launch_persistent_context(str(profile), **launch_kwargs)
        try:
            page = context.pages[0] if context.pages else context.new_page()
            stopped = {}
            for job in config["jobs"]:
                source = job["source"]
                job_id = job.get("jobId")
                scope = job.get("sector", job.get("scope", ""))
                if page.is_closed():
                    emit(jobId=job_id, source=source, scope=scope, status="failed", reason="process_lost", attempted=False, rows=[])
                    break
                if source in stopped:
                    blocker_id, blocker_reason = stopped[source]
                    emit(
                        jobId=job_id, source=source, scope=scope, status="skipped",
                        reason="stopped_by_job", blockedByJobId=blocker_id,
                        attempted=False, rows=[]
                    )
                    continue
                target = sanitize_url(job.get("url", ""))
                if not target or urlsplit(target).hostname not in ALLOWED_HOSTS:
                    emit(jobId=job_id, source=source, scope=scope, status="failed", reason="invalid_host", attempted=False, rows=[])
                    continue
                try:
                    res = read_page(page, job, interactive)
                except Error:
                    res = {"status": "failed", "reason": "network_error", "rows": []}
                emit(
                    jobId=job_id, source=source, scope=scope, jobKind=job.get("jobKind", "discover"),
                    targetId=job.get("targetId"), attempted=True, **res
                )
                if res["status"] == "blocked" or res.get("reason") in ("verify_required", "login_required", "permission_denied", "region_mismatch", "rate_limited"):
                    stopped[source] = (job_id, res.get("reason"))
        finally:
            context.close()


if __name__ == "__main__":
    main()

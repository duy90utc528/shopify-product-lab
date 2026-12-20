"""Collect only public review evidence or authorized exports. Never retain names or bodies."""

import argparse
import csv
import hashlib
import html
import json
import re
import sqlite3
import subprocess
import time
import unicodedata
from datetime import date, timedelta
from pathlib import Path
from urllib.robotparser import RobotFileParser
from app_review_report import render
from app_collect import ROOT, LIB, PLAY, parse_play, play_path, reason, save, today

MS = "apps.microsoft.com"
# Rules only put a review in the reading queue. Neither a star nor a phrase verifies demand.
THEMES = {
    "language": r"ocr.{0,30}language|language pack",
    "editable": r"not editable|edit after ocr|editable text",
    "recovery": r"not sav|lost (?:my )?(?:work|data|note)|disappear|unsaved|mất ghi chú",
    "latency": r"\blag(?:gy|ging)?\b|\bslow\b|delay|stutter|quá chậm",
    "ink": r"handwrit|stylus|inking|nét bút",
    "ocr": r"\bocr\b|recogniz.{0,6} text|text recognition",
    "stability": r"crash|freez|hangs|stopped working|bị treo",
    "interruption": r"\bads?\b|advertis|pop.up|quảng cáo",
    "offline": r"offline|privacy|upload|internet|ngoại tuyến",
    "rename": r"rename|overwrite|đổi tên",
    "selection": r"duplicate|similar photos|ảnh trùng",
    "focus": r"full.?screen|toolbar|sidebar",
    "schedule": r"\brestart|after boot",
    "pricing": r"subscription|paywall|one.time|pricing|monthly fee|thuê bao",
}
MONEY = {
    "refusal": r"\b(?:won.t|wouldn.t|can.t|cannot|not willing to|never|refuse to|don.t want to|will not|would not) (?:ever )?pay\b|không (?:muốn |thể )?trả",
    "objection": r"too expensive|overpriced|rip.?off|too much money|not worth|quá đắt|quá mắc",
    "past": r"\bi (?:have |already |just )?(?:paid|bought|purchased|subscribed)\b|\bi.ve paid\b|đã (?:mua|trả tiền)",
    "conditional": r"\b(?:i (?:would|will|might)|i.d|i.m willing to|willing to) (?:gladly |happily |even )?pay\b|sẵn (?:lòng|sàng) trả",
    "once": r"one[ -]time (?:purchase|payment|fee)|pay once|mua một lần",
    "pricing": r"\bpay(?:ing|wall)?\b|subscription|monthly fee|price|\$\d|trả tiền",
}
RULES = [
    {k: re.compile(v, re.I) for k, v in group.items()} for group in (THEMES, MONEY)
]


def normalized_text(value):
    return "".join(
        c for c in unicodedata.normalize("NFKC", value).lower() if c.isalnum()
    )


def identify(value):
    # Match the existing OneLab CSV duplicate signature.
    code = 2166136261
    for c in value:
        code = ((code ^ ord(c)) * 16777619) & 0xFFFFFFFF
    return f"{code:08x}"


def classify(body):
    return [
        next((k for k, pattern in rules.items() if pattern.search(body)), fallback)
        for rules, fallback in zip(RULES, ("other", "none"))
    ]


def parse_day(value):
    value = str(value or "").strip()
    if not value:
        return ""
    if re.fullmatch(r"\d{4}-\d\d(?:-\d\d)?", value):
        day = date.fromisoformat(value + "-01" if len(value) == 7 else value)
        if day.isoformat() > today():
            raise ValueError("future_date")
        return value
    match = re.fullmatch(r"([a-zA-Z]+) (\d{1,2}), (\d{4})", value)
    if match:
        month = (
            "jan feb mar apr may jun jul aug sep oct nov dec".split().index(
                match[1][:3].lower()
            )
            + 1
        )
        return parse_day(f"{match[3]}-{month:02d}-{int(match[2]):02d}")
    match = re.fullmatch(r"(\d{1,2})/(\d{1,2})/(\d{4})", value)
    if match:
        return parse_day(f"{match[3]}-{int(match[1]):02d}-{int(match[2]):02d}")
    raise ValueError("invalid_date")


def google_cards(page, app):
    parse_play(
        page, app["id"], app["topic"]
    )  # verify the JSON-LD package matches the catalog
    visible = re.sub(r"<(script|style)\b[^>]*>.*?</\1>", "", page, flags=re.S | re.I)
    parts = re.split(r'aria-label="Rated ([1-5]) stars? out of five stars?"', visible)
    rows = []
    for j in range(1, len(parts) - 1, 2):
        block = parts[j + 1][:18000]
        match = re.search(
            r'<span class="bp9Aid">([^<]+)</span>\s*</div>\s*</header>\s*<div class="h3YV2d">(.*?)</div>',
            block,
            re.S,
        )
        if match:
            body = html.unescape(re.sub(r"<[^>]+>", " ", match[2]))
            rows.append((match[1], parts[j], body))
    if not rows and ('class="h3YV2d"' in visible or len(parts) > 1):
        raise ValueError("markup_changed")
    return rows


def open_db(dest):
    dest.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(dest / "reviews.sqlite")
    db.executescript("""
    CREATE TABLE IF NOT EXISTS entries (
      app TEXT, digest TEXT, sig TEXT, posted TEXT, stars INT, theme TEXT, signal TEXT,
      checked TEXT, source TEXT, PRIMARY KEY(app, digest)
    );
    CREATE TABLE IF NOT EXISTS fetches (
      app TEXT, source TEXT, checked TEXT, status TEXT, seen INT, added INT, rejected INT,
      PRIMARY KEY(app, source, checked)
    );
    """)
    return db


def insert(db, app, posted, stars, raw, source):
    body = " ".join((raw or "").split())
    if not body or len(body) > 20000:
        raise ValueError("invalid_review")
    normalized = normalized_text(body)
    if not normalized:
        raise ValueError("invalid_review")
    rating = int(stars) if stars else None
    if rating is not None and rating not in range(1, 6):
        raise ValueError("invalid_rating")
    theme, money = classify(body)
    fingerprint = hashlib.sha256(normalized.encode()).hexdigest()
    cur = db.execute(
        "INSERT OR IGNORE INTO entries VALUES (?,?,?,?,?,?,?,?,?)",
        (
            app,
            fingerprint,
            identify(normalized),
            parse_day(posted),
            rating,
            theme,
            money,
            today(),
            source,
        ),
    )
    return cur.rowcount


def catalog(path):
    if path:
        if path.stat().st_size > 12000000:
            raise ValueError("invalid_catalog")
        raw = json.loads(path.read_text(encoding="utf-8-sig"))
    else:
        raw = json.loads(
            subprocess.check_output(
                [
                    "node",
                    "-e",
                    "process.stdout.write(JSON.stringify(require('./app-pilot.js')))",
                ],
                cwd=ROOT,
            )
        )
    items = {}
    for a in raw["apps"]:
        uid = a["id"]
        if a["platform"] == "android":
            url = "https://" + PLAY + play_path(uid)
        elif a["platform"] == "windows" and re.fullmatch("[A-Z0-9]{12,14}", uid):
            url = "https://" + MS + "/detail/" + uid.lower() + "?gl=US&hl=en-US"
        else:
            raise ValueError("invalid_app")
        if uid in items:
            raise ValueError("duplicate_app")
        items[uid] = dict(
            id=uid,
            platform=a["platform"],
            topic=a["topic"],
            url=url,
            rated=bool(a.get("stars")),
            title=str(a.get("title") or uid)[:170],
        )
    if not items or len(items) > 500:
        raise ValueError("invalid_catalog")
    return items, raw["studies"]


def rules_for(host):
    rules = RobotFileParser()
    rules.parse(LIB["read_public"](host, "/robots.txt", robots=True).splitlines())
    if rules.request_rate(LIB["AGENT"]) or rules.crawl_delay(LIB["AGENT"]):
        raise ValueError("manual_rate_review")
    return rules


def collect(db, apps, platform, limit, get, rules, batches=1):
    source = {"android": "play", "play-dialog": "play-dialog", "windows": "microsoft"}[
        platform
    ]
    if platform == "play-dialog":
        if batches > 1:
            source += "-" + str(batches)
        platform = "android"
        apps = dict(sorted(apps.items(), key=lambda item: not item[1].get("rated")))
    checked = today()
    seen = {
        x[0]
        for x in db.execute(
            "SELECT app FROM fetches WHERE source=? AND checked=? AND status IN ('ok','empty','source_http_404')",
            (source, checked),
        )
    }
    attempts = errors = 0
    for uid, app in apps.items():
        if attempts >= limit:
            break
        if app["platform"] != platform or uid in seen:
            continue
        attempts += 1
        n = added = rejected = 0
        try:
            if not rules.can_fetch(LIB["AGENT"], app["url"]):
                raise ValueError("robots_disallow")
            time.sleep(3.2)
            rows = get(app)
            n = len(rows)
            for published, stars, body in rows:
                try:
                    added += insert(db, uid, published, stars, body, source)
                except (TypeError, ValueError):
                    rejected += 1
            status = ("ok" if rejected < n else "invalid_rows") if rows else "empty"
        except Exception as exc:
            status = reason(exc)
        with db:
            db.execute(
                "INSERT OR REPLACE INTO fetches VALUES (?,?,?,?,?,?,?)",
                (uid, source, checked, status, n, added, rejected),
            )
        errors = 0 if status in ("ok", "empty", "source_http_404") else errors + 1
        if attempts % 10 == 0 or errors or attempts == 1:
            print(
                source,
                attempts,
                status,
                "entries",
                db.execute(
                    "SELECT count(*) FROM entries WHERE source=?", (source,)
                ).fetchone()[0],
                flush=True,
            )
        if errors >= 3 or status in (
            "robots_disallow",
            "source_http_403",
            "source_http_429",
            "challenge",
            "manual_rate_review",
        ):
            break
    return attempts


def public_play(app):
    return google_cards(LIB["read_public"](PLAY, play_path(app["id"])), app)


def windows_cards(page, app):
    # Read through the normal, public web UI. Do not query internal services.
    res = page.goto(app["url"], wait_until="domcontentloaded", timeout=30000)
    if not res or res.status != 200:
        raise ValueError("source_http_" + str(res.status if res else "missing"))
    if page.url.split("?")[0].rstrip("/").lower() != app["url"].split("?")[0].lower():
        raise ValueError("product_redirect")
    if re.search("captcha|access denied|just a moment|verify you", page.title(), re.I):
        raise ValueError("challenge")
    section = page.locator("lazy-load.reviews-shimmer").first
    section.wait_for(state="attached", timeout=9000)
    section.scroll_into_view_if_needed(timeout=4000)
    page.wait_for_timeout(2200)
    more = page.locator("lazy-load.reviews-list-shimmer").first
    if more.count() and more.is_visible():
        more.scroll_into_view_if_needed(timeout=3500)
        page.wait_for_timeout(1600)
    elements = page.locator("div.review")
    payload = elements.evaluate_all("""nodes=>nodes.slice(0,100).map(e=>{
      const rating=e.querySelector('wa-rating');
      return {date:e.querySelector('.review-date')?.textContent,text:e.querySelector('.review-text')?.textContent,
        label:rating?.getAttribute('aria-label'),value:rating?.getAttribute('value')};
    })""")
    if not payload and not page.locator("wa-card.reviews-section").count():
        raise ValueError("unconfirmed_section")
    return [ms_row(r) for r in payload]


def ms_row(r):
    label = re.search(r"Rated ([1-5]) out of 5", r.get("label") or "")
    stars = label[1] if label and label[1] == r.get("value") else None
    return (r.get("date") or "").strip(", \n\t"), stars, r.get("text") or ""


def browser_batch(db, apps, platform, limit, batches=1):
    from playwright.sync_api import sync_playwright

    rules = rules_for(MS if platform == "windows" else PLAY)
    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True, args=["--disable-gpu", "--renderer-process-limit=1"]
        )
        try:
            # Isolate cookies and bound renderer memory between products.
            def load(app):
                tab = browser.new_page(locale="en-US", service_workers="block")
                try:
                    tab.route(
                        "**/*",
                        lambda r: (
                            r.abort()
                            if r.request.resource_type in ("image", "media", "font")
                            else r.continue_()
                        ),
                    )
                    blocked = []
                    host = "https://" + (MS if platform == "windows" else PLAY) + "/"

                    def status(response):
                        if (
                            response.url.startswith(host)
                            and response.status in (403, 429)
                            and response.request.resource_type
                            in ("document", "xhr", "fetch")
                        ):
                            blocked.append(response.status)

                    tab.on("response", status)
                    try:
                        return (
                            windows_cards(tab, app)
                            if platform == "windows"
                            else play_dialog(tab, app, batches, blocked)
                        )
                    finally:
                        if blocked:
                            raise ValueError("source_http_" + str(blocked[0]))
                finally:
                    tab.close()

            return collect(db, apps, platform, limit, load, rules, batches)
        finally:
            browser.close()


def play_dialog(page, app, batches, blocked):
    res = page.goto(app["url"], wait_until="domcontentloaded", timeout=30000)
    if not res or res.status != 200:
        raise ValueError("source_http_" + str(res.status if res else "missing"))
    if not page.url.startswith("https://play.google.com/store/apps/details?"):
        raise ValueError("product_redirect")
    if re.search("captcha|access denied|just a moment|verify you", page.title(), re.I):
        raise ValueError("challenge")
    preview = google_cards(page.content(), app)
    more = page.get_by_role("button", name="See all reviews", exact=True).first
    if not more.count() or not more.is_visible():
        return preview
    more.click(timeout=5000)
    dialog = page.locator("[role=dialog]").last
    dialog.wait_for(state="visible", timeout=6000)
    page.wait_for_timeout(1700)
    # Load a bounded number of public batches using the normal dialog.
    cards = dialog.locator(".h3YV2d")
    for _ in range(1, batches):
        count = cards.count()
        if blocked or not count or count >= 100:
            break
        cards.last.scroll_into_view_if_needed(timeout=3500)
        page.wait_for_timeout(3500)
        if cards.count() <= count:
            break
    rows = dialog.locator(".h3YV2d").evaluate_all("""items=>items.slice(0,100).map(e=>{
       const header=e.previousElementSibling;
       return [header?.querySelector('.bp9Aid')?.textContent,
               header?.querySelector('[aria-label^="Rated "]')?.getAttribute('aria-label'), e.textContent];
    })""")
    if not rows:
        raise ValueError("markup_changed")
    parsed = []
    for posted, label, body in rows:
        rating = re.fullmatch(r"Rated ([1-5]) stars? out of five stars?", label or "")
        if not posted or not rating:
            raise ValueError("markup_changed")
        parsed.append((posted, rating[1], body))
    return parsed


def import_csv(db, apps, path):
    # Standardized publisher / licensed store export. All mapped product IDs must already exist.
    counts = dict(read=0, added=0, duplicates=0, rejected=0)
    with path.open("r", encoding="utf-8-sig", newline="") as stream, db:
        reader = csv.DictReader(stream, strict=True)
        cols = reader.fieldnames or []
        if not {"app", "date", "rating", "text"}.issubset(cols) or len(cols) != len(
            set(cols)
        ):
            raise ValueError("expected_app_date_rating_text")
        for item in reader:
            counts["read"] += 1
            if counts["read"] > 1000000:
                raise ValueError("split_file_at_one_million_rows")
            uid = item["app"]
            if (
                uid not in apps
                or None in item
                or (
                    item.get("url")
                    and item["url"]
                    not in [apps[uid]["url"], apps[uid]["url"].split("&")[0]]
                )
            ):
                counts["rejected"] += 1
                continue
            try:
                changed = insert(
                    db, uid, item["date"], item["rating"], item["text"], "export"
                )
            except (ValueError, TypeError):
                counts["rejected"] += 1
                continue
            counts["added" if changed else "duplicates"] += 1
    return counts


def report(db, apps, studies, dest, batch=500):
    """Stream bounded pages into a fresh index without retaining review bodies."""
    if not 1 <= batch <= 1000:
        raise ValueError("bad_batch")
    dest.mkdir(parents=True, exist_ok=True)
    db.execute("DROP TABLE IF EXISTS temp.scope")
    db.execute("CREATE TEMP TABLE scope(app PRIMARY KEY,platform,topic)")
    db.executemany(
        "INSERT INTO scope VALUES (?,?,?)",
        [(k, x["platform"], x["topic"]) for k, x in apps.items()],
    )
    stats = dict(
        version="onelab-review-run-1",
        checked=today(),
        catalog=len(apps),
        fetches=[],
        groups=[],
        studies=[],
    )
    now = date.fromisoformat(today())
    cutoff = (now - timedelta(days=548)).isoformat()
    month_end = (now.replace(day=1) + timedelta(days=32)).replace(day=1) - timedelta(
        days=1
    )
    fresh = "(posted > ? AND (length(posted)=10 OR posted < ? OR ?))"
    params = (cutoff, today()[:7], int(now == month_end))
    for src, status, n, seen, added, rejected in db.execute(
        """
      SELECT source,status,count(*),sum(seen),sum(added),sum(rejected)
      FROM fetches JOIN scope USING(app) WHERE checked=? GROUP BY source,status ORDER BY source,status""",
        (today(),),
    ):
        stats["fetches"].append(
            dict(
                source=src,
                status=status,
                apps=n,
                seen=seen,
                added=added,
                rejected=rejected,
            )
        )
    stats["entries"], stats["products"] = db.execute(
        "SELECT count(*),count(distinct app) FROM entries JOIN scope USING(app)"
    ).fetchone()
    for platform, topic, signal, n, products, active in db.execute(
        """
      SELECT platform,topic,signal,count(*),count(distinct app),sum("""
        + fresh
        + """)
      FROM entries JOIN scope USING(app) GROUP BY platform,topic,signal ORDER BY platform,topic,signal""",
        params,
    ):
        stats["groups"].append(
            dict(
                platform=platform,
                topic=topic,
                signal=signal,
                entries=n,
                apps=products,
                inPeriod=active,
            )
        )
    for s in studies:
        sid = s["id"]
        if not re.fullmatch(r"[a-zA-Z0-9_-]{1,70}", sid):
            raise ValueError("invalid_study")
        cursor = db.execute(
            """
          SELECT app,sig,posted,stars,theme,signal,checked,source
          FROM entries JOIN scope USING(app)
          WHERE platform=? AND topic=?
          ORDER BY """
            + fresh
            + """ DESC, signal IN ('past','conditional','once') DESC,
          signal!='none' DESC, stars BETWEEN 1 AND 3 DESC, posted DESC, app,digest""",
            (s["platform"], s["topic"], *params),
        )
        pages = []
        count = 0
        while True:
            items = cursor.fetchmany(batch)
            if not items:
                break
            count += len(items)
            rows = [
                dict(
                    app=uid,
                    url=apps[uid]["url"],
                    sig=sig,
                    date=posted,
                    rating=rating,
                    theme=theme,
                    signal=signal,
                    origin=source,
                    checked=checked,
                    state="pending",
                    read=False,
                    note="",
                )
                for uid, sig, posted, rating, theme, signal, checked, source in items
            ]
            filename = f"queue-{sid}-{len(pages) + 1:04}.json"
            save(
                dest / filename, dict(version="onelab-feedback-1", study=sid, rows=rows)
            )
            pages.append(filename)
        stats["studies"].append(dict(study=sid, entries=count, pages=pages))
    render(db, stats, apps, studies, fresh, params, dest)
    save(dest / "index.json", stats)
    return stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", type=Path, required=True)
    parser.add_argument(
        "--catalog",
        type=Path,
        help="OneLab research JSON. Defaults to the 200-app catalog.",
    )
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--collect", choices=["android", "windows", "play-dialog"])
    group.add_argument(
        "--csv", type=Path, help="Authorized CSV with app,date,rating,text"
    )
    parser.add_argument("--limit", type=int, default=100)
    parser.add_argument("--batch", type=int, default=500)
    parser.add_argument(
        "--batches",
        type=int,
        default=1,
        help="Play dialog only, at most 5 public batches per listing",
    )
    parser.add_argument(
        "--app",
        action="append",
        help="Restrict live requests to catalog ID. Repeatable.",
    )
    args = parser.parse_args()
    if not 1 <= args.limit <= 500 or not 1 <= args.batch <= 1000:
        parser.error("limit 1..500, batch 1..1000")
    apps, studies = catalog(args.catalog)
    if not 1 <= args.batches <= 5 or (
        args.batches != 1 and args.collect != "play-dialog"
    ):
        parser.error("--batches 1..5 for play-dialog")
    target = "windows" if args.collect == "windows" else "android"
    if args.app and (
        not args.collect
        or any(uid not in apps or apps[uid]["platform"] != target for uid in args.app)
    ):
        parser.error("--app requires matching store and product ID")
    selected = {uid: apps[uid] for uid in args.app} if args.app else apps
    db = open_db(args.run)
    try:
        if args.csv:
            print(json.dumps(import_csv(db, apps, args.csv)))
        if args.collect == "android":
            collect(db, selected, "android", args.limit, public_play, rules_for(PLAY))
        elif args.collect:
            browser_batch(db, selected, args.collect, args.limit, args.batches)
        stats = report(db, apps, studies, args.run, args.batch)
        print(json.dumps({k: stats[k] for k in ["entries", "products", "fetches"]}))
        print("Index:", args.run / "index.json")
    finally:
        db.close()


if __name__ == "__main__":
    main()

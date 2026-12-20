"""Optional Microsoft Store public search via a normal browser. No sign-in, clicks or installation."""

import argparse
import re
import time
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from urllib.robotparser import RobotFileParser
from app_collect import LIB, MATCH, read, save, safe, today, reason

TERMS = {
    "pdf": "PDF editor",
    "photo": "duplicate photos",
    "expense": "expense tracker",
    "scan": "document scanner OCR",
    "files": "file renamer",
    "clip": "clipboard manager",
}
HOST = "apps.microsoft.com"


def parse_card(link, card, topic):
    u = urlsplit(link)
    if u.netloc != HOST or u.scheme != "https":
        return
    match = re.fullmatch("/detail/([a-zA-Z0-9]{12,14})/?", u.path)
    lines = [s.strip() for s in card.splitlines() if s.strip()]
    if not match or not lines or "Games" in lines or not re.search(MATCH[topic], card, re.I):
        return
    uid = match[1].upper()
    stars = re.search(r"Rated (\d(?:\.\d+)?) out of 5", card)
    return dict(
        id=uid,
        title=safe(lines[0]),
        platform="windows",
        topic=topic,
        checked=today(),
        stars=float(stars[1]) if stars else None,
        url="https://apps.microsoft.com/detail/" + uid + "?gl=US&hl=en-US",
    )


def run(dest, limit):
    from playwright.sync_api import sync_playwright, Error

    dest.mkdir(parents=True, exist_ok=True)
    path = dest / "windows-web.json"
    log = read(path, dict(queries=[], items=[]))
    rules = RobotFileParser()
    rules.parse(LIB["read_public"](HOST, "/robots.txt", robots=True).splitlines())
    if rules.crawl_delay(LIB["AGENT"]) or rules.request_rate(LIB["AGENT"]):
        raise ValueError("manual_rate_review")
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        tab = browser.new_page(locale="en-US")
        for topic, term in TERMS.items():
            if any(q["topic"] == topic and q["status"] == "ok" for q in log["queries"]):
                continue
            url = "https://" + HOST + "/search?" + urlencode(dict(query=term, gl="US", hl="en-US"))
            q = dict(topic=topic, term=term, checked=today(), url=url)
            try:
                if not rules.can_fetch(LIB["AGENT"], url):
                    raise ValueError("robots_disallow")
                time.sleep(3)
                res = tab.goto(url, wait_until="domcontentloaded", timeout=30000)
                if not res or res.status != 200:
                    raise ValueError("http_" + str(res.status if res else "missing"))
                cards = tab.locator('a[href*="/detail/"]')
                cards.first.wait_for(state="visible", timeout=15000)
                tab.wait_for_timeout(1800)
                raw = cards.evaluate_all("links=>links.slice(0,48).map(a=>[a.href,a.innerText])")
                hits = [item for href, card in raw if (item := parse_card(href, card, topic))]
                q.update(status="ok" if hits else "no_match", returned=len(raw), cards=hits)
            except (ValueError, Error) as e:
                q.update(status=reason(e))
            log["queries"].append(q)
            # Sample round-robin instead of letting the first category fill the entire dossier.
            items = {}
            for i in range(48):
                for row in log["queries"]:
                    if len(row.get("cards", [])) > i:
                        item = row["cards"][i]
                        items.setdefault(item["id"], item)
            log["items"] = list(items.values())[:limit]
            save(path, log)
            print(topic, q["status"], len(q.get("cards", [])), len(log["items"]), flush=True)
            if q["status"] in ("http_403", "http_429", "robots_disallow"):
                break
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", type=Path, required=True)
    parser.add_argument("--limit", type=int, default=100)
    args = parser.parse_args()
    if not 1 <= args.limit <= 100:
        parser.error("limit 1..100")
    run(args.run, args.limit)

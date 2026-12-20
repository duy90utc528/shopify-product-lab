"""Find articles in declared same-host sitemaps. Do not crawl search results or discovered destinations."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
import argparse
import json
import re
import runpy
import time
from urllib.parse import urlsplit, unquote
from urllib.robotparser import RobotFileParser
from xml.etree.ElementTree import fromstring
from kindle_collect import Extract, cohort, match_fields, title_key, target, words

K = runpy.run_path(str(Path(__file__).with_name("kindle-links.py")))
HOSTS = ["curlingupbythefire.blogspot.com", "www.samuelthomasdavies.com", "readingraphics.com",
         "www.nateliason.com", "www.lingomastery.com", "storylearning.com", "www.dogster.com",
         "www.hachettebookgroup.com", "fourminutebooks.com", "www.whole-dog-journal.com", "bookriot.com",
         "www.beyondthetodolist.com", "calnewport.com", "www.arcanetomes.org", "www.louisedaerr.com", "jamesclear.com"]


def safe_path(url, host):
    u = urlsplit(url)
    if u.scheme != "https" or u.netloc != host or u.fragment or not u.path.startswith("/") or u.path.startswith("//"):
        raise ValueError("not_same_origin")
    return u.path + ("?" + u.query if u.query else "")


def significant(text):
    return " " + " ".join(w for w in text.split() if w not in {"a", "an", "the", "and", "of", "in"}) + " "


def suggest(urls, books):
    matches = {}
    slugs = {url:significant(slug) for url,slug in urls.items()}
    for b in books:
        key = title_key(b)
        if len(key) < 8:
            continue
        for url, slug in urls.items():
            if " " + key + " " in slug or (len(significant(key).strip()) >= 8 and significant(key) in slugs[url]):
                matches.setdefault(url, set()).add(b["asin"])
    return sorted(matches, key=lambda u: (-len(matches[u]), len(u), u))


def read_article(html, source, host, books):
    parser = Extract()
    parser.feed(html)
    heading = re.search(r"<(?:title|h1)[^>]*>(.*?)</(?:title|h1)>", html, flags=re.I | re.S)
    title = " ".join(re.sub("<[^>]+>", " ", heading[1]).split())[:220] if heading else ""
    body = " ".join(parser.text)
    ids = sorted({v for v in map(target, parser.links) if v})
    hits = []
    for book in books:
        fields = match_fields(book, title, body)
        if book["asin"] in ids or (fields["headingHit"] and len(title_key(book)) >= 8):
            hits.append(dict(asin=book["asin"], source=source, owner="web:" + host, channel=host,
                             heading=title, published="", targets=ids, **fields))
    return hits


def scan(host, books, folder, refresh=False):
    dest = folder / (host + ".json")
    if dest.exists() and not refresh and json.loads(dest.read_text(encoding="utf8")).get("status") == "ok":
        return
    row = dict(provider="sites", query=host, checked=datetime.now(timezone.utc).isoformat(),
               status="error", hits=[], pages=[], issues=[], indexed=0)
    rules = RobotFileParser()
    agent = K["AGENT"]
    last = 0

    def read(url, xml=False):
        nonlocal last
        path = safe_path(url, host)
        if not rules.can_fetch(agent, url):
            raise ValueError("robots_disallow")
        time.sleep(max(0, last + 2 - time.monotonic()))
        last = time.monotonic()
        return K["read_public"](host, path, sitemap=xml)

    def fail(exc):
        return str(exc)[:52] if isinstance(exc, ValueError) else type(exc).__name__

    try:
        rules.parse(K["read_public"](host, "/robots.txt", robots=True).splitlines())
        last = time.monotonic()
        if rules.crawl_delay(agent) or rules.request_rate(agent):
            raise ValueError("manual_rate_review")
        queue = list(rules.site_maps() or [])[:2]
        if not queue:
            raise ValueError("no_sitemap")
        seen = set()
        urls = {}
        while queue and len(seen) < 9:
            sitemap = queue.pop(0)
            if sitemap in seen:
                continue
            seen.add(sitemap)
            try:
                xml = read(sitemap, True)
                if "<!DOCTYPE" in xml.upper() or "<!ENTITY" in xml.upper():
                    raise ValueError("unsupported_xml")
                root = fromstring(xml)
                index = root.tag.rsplit("}", 1)[-1] == "sitemapindex"
                for tag in root.findall("./*/{*}loc"):
                    loc = (tag.text or "").strip()
                    if len(loc) > 1600 or not loc.startswith("https://" + host + "/"):
                        continue
                    if index:
                        if re.search("post|page|library|book", loc.split(host)[1], re.I) and "attachment" not in loc:
                            queue.append(loc)
                    elif "?" not in loc:
                        urls[loc] = " " + words(unquote(urlsplit(loc).path)) + " "
            except Exception as exc:
                row["issues"].append(fail(exc))
                if str(exc) in ("source_http_403", "source_http_429"):
                    raise
        row["indexed"] = len(urls)
        candidates = suggest(urls, books)
        row["candidates"] = len(candidates)
        for source in candidates[:24]:
            try:
                html = read(source)
                row["hits"].extend(read_article(html, source, host, books))
                row["pages"].append(source)
            except Exception as exc:
                row["issues"].append(fail(exc))
                if str(exc) in ("source_http_403", "source_http_429"):
                    raise
        row["returned"] = len(row["pages"])
        if urls and (not candidates or row["pages"]):
            row["status"] = "ok"
        else:
            row["error"] = "no_readable_index_or_pages"
    except Exception as exc:
        row["error"] = fail(exc)
    tmp = dest.with_suffix(".tmp")
    tmp.write_text(json.dumps(row, ensure_ascii=False) + "\n", encoding="utf8")
    tmp.replace(dest)
    print(host, row["status"], row["indexed"], len(row["pages"]), len(row["hits"]),
          row.get("error", ""), row["issues"][:2], flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", default="docs/kindle/pilot100.json")
    parser.add_argument("--run", required=True, type=Path)
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--host", action="append", choices=HOSTS)
    args = parser.parse_args()
    books = cohort(args.input, args.run)
    directory = args.run / "sites"
    directory.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(lambda h: scan(h, books, directory, args.refresh), dict.fromkeys(args.host or HOSTS)))

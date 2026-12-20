"""Keyless public discovery. One request per ASIN and provider, private dated checkpoints."""
import argparse
from datetime import datetime, timezone
from hashlib import sha256
from html import unescape
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import time
import unicodedata
from urllib.error import HTTPError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

DELAYS = {"apple": 3.6, "hn": 1.2, "hn-title": 1.2}
AMAZON = {"www.amazon.com", "amazon.com", "m.amazon.com", "smile.amazon.com"}


def cohort(filename, folder):
    raw = Path(filename).read_bytes()
    books = json.loads(raw.decode("utf-8-sig"))["listings"]
    if not 1 <= len(books) <= 500 or len({b["asin"] for b in books}) != len(books):
        raise SystemExit("Expected 1 to 500 distinct ASINs")
    if any(not re.fullmatch(r"B[A-Z0-9]{9}", b["asin"]) or not b.get("title") for b in books):
        raise SystemExit("Expected Kindle ASIN and title")
    folder.mkdir(parents=True, exist_ok=True)
    manifest = folder / "cohort.sha256"
    token = sha256(raw).hexdigest()
    try:
        with manifest.open("x", encoding="ascii") as out:
            out.write(token)
    except FileExistsError:
        if manifest.read_text(encoding="ascii").strip() != token:
            raise SystemExit("Different input. Start a new run folder.")
    return books


def words(text):
    plain = unicodedata.normalize("NFKD", text.lower().replace("&", " and ").replace("’", "'"))
    return " ".join(re.findall("[a-z0-9]+", plain.replace("'", "")))


def title_key(book):
    title = re.split(r"[:(]|, (?:volume|[0-9]+[a-z]+ edition|the\b)| [–-] ", book["title"], flags=re.I)[0]
    return words(title) or book["asin"]


def author_key(book):
    names = words(book.get("author", "")).split()
    return [s for s in names if len(s) > 2 and s not in ("the", "and", "phd", "author")]


def request_for(provider, book):
    key = title_key(book)
    if provider == "apple":
        query = " ".join([key, *author_key(book)])[:135]
        return "https://itunes.apple.com/search?" + urlencode(dict(
            term=query, country="US", entity="podcastEpisode", limit=25))
    query = book["asin"] if provider == "hn" else '"' + key + '" amazon'
    return "https://hn.algolia.com/api/v1/search?" + urlencode(dict(query=query, hitsPerPage=60))


def target(url):
    try:
        u = urlsplit(url)
        if u.scheme != "https" or u.hostname not in AMAZON or u.username or u.password or u.port:
            return None
        found = re.match(r"^/(?:[^/]+/)?(?:dp|gp/product|gp/aw/d)/([A-Z0-9]{10})(?:/|$)", u.path, re.I)
        return found[1].upper() if found else None
    except ValueError:
        return None


class Extract(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.text = []

    def handle_starttag(self, name, attrs):
        if name == "a":
            self.links.append(dict(attrs).get("href") or "")

    def handle_data(self, text):
        self.text.append(text)


def match_fields(book, title, text):
    key = title_key(book)
    names = author_key(book)
    haystack = " " + words(title + " " + text) + " "
    title_in_heading = " " + key + " " in " " + words(title) + " "
    title_present = " " + key + " " in haystack
    author = bool(names) and all(" " + name + " " in haystack for name in names)
    return dict(titleHit=title_present, headingHit=title_in_heading, authorHit=author)


def apple(book, item):
    if item.get("kind") != "podcast-episode":
        return None
    url = urlsplit(item.get("trackViewUrl", ""))
    if url.hostname != "podcasts.apple.com" or url.scheme != "https":
        return None
    episode = int(item["trackId"])
    show = int(item["collectionId"])
    title = item.get("trackName", "")
    text = unescape(item.get("description") or "")
    ids = sorted({v for v in (target(link) for link in re.findall(r'https://[^\s"<>]+', text)) if v})
    return dict(source="https://podcasts.apple.com/us/podcast/id%d?i=%d" % (show, episode),
                owner="apple:" + str(show), channel=item["collectionName"][:170],
                heading=title[:220], published=item.get("releaseDate", "")[:10],
                targets=ids, **match_fields(book, title, text))


def hn(book, item):
    info = Extract()
    info.feed(item.get("comment_text") or item.get("story_text") or "")
    links = [*info.links, item.get("url") or ""]
    ids = sorted({v for v in (target(link) for link in links) if v})
    heading = item.get("title") or item.get("story_title") or ""
    return dict(source="https://news.ycombinator.com/item?id=" + str(int(item["objectID"])),
                owner="hn", channel="Hacker News", heading=heading[:220], targets=ids,
                published=item.get("created_at", "")[:10],
                **match_fields(book, heading, " ".join(info.text)))


def query(provider, book, url):
    req = Request(url, headers={"User-Agent": "OneLabKindleLinks", "Accept": "application/json"})
    with urlopen(req, timeout=18) as response:
        payload = json.loads(response.read(6_000_000))
    endpoint = "results" if provider == "apple" else "hits"
    raw = payload[endpoint]
    if not isinstance(raw, list):
        raise ValueError("invalid_response")
    parse = apple if provider == "apple" else hn
    hits = [h for h in (parse(book, item) for item in raw) if h]
    return dict(status="ok", returned=len(raw), hits=hits)


def collect(books, provider, folder, refresh=False):
    directory = folder / provider
    directory.mkdir(exist_ok=True, parents=True)
    last = None
    errors = 0
    for i, book in enumerate(books, 1):
        asin = book["asin"]
        if not re.fullmatch(r"B[A-Z0-9]{9}", asin):
            raise ValueError("invalid_asin")
        dest = directory / (asin + ".json")
        url = request_for(provider, book)
        token = sha256(json.dumps([url, book["title"], book.get("author")]).encode()).hexdigest()
        if not refresh and dest.exists():
            previous = json.loads(dest.read_text(encoding="utf-8"))
            if previous.get("token") == token and previous.get("status") == "ok":
                continue
        if last:
            time.sleep(max(0, last + DELAYS[provider] - time.monotonic()))
        last = time.monotonic()
        try:
            result = query(provider, book, url)
            errors = 0
        except (HTTPError, OSError, KeyError, TypeError, ValueError) as exc:
            errors += 1
            result = dict(status="error", error="http_" + str(exc.code) if isinstance(exc, HTTPError) else type(exc).__name__)
        row = dict(asin=asin, provider=provider, query=url, token=token,
                   checked=datetime.now(timezone.utc).isoformat(), **result)
        tmp = dest.with_suffix(".tmp")
        tmp.write_text(json.dumps(row, ensure_ascii=False) + "\n", encoding="utf-8")
        tmp.replace(dest)
        if errors or i % 10 == 0 or i == 1:
            print(provider, i, asin, result.get("error", result.get("returned")), flush=True)
        if result.get("error") in ("http_403", "http_401", "http_429") or errors >= 3:
            raise SystemExit("provider stopped, retain checkpoints and check service limits")


def main():
    arg = argparse.ArgumentParser(description=__doc__)
    arg.add_argument("--input", default="docs/kindle/pilot100.json")
    arg.add_argument("--source", choices=DELAYS, required=True)
    arg.add_argument("--run", required=True, type=Path)
    arg.add_argument("--refresh", action="store_true")
    args = arg.parse_args()
    books = cohort(args.input, args.run)
    collect(books, args.source, args.run, args.refresh)


if __name__ == "__main__":
    main()

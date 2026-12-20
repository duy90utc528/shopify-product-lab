"""Public app research, no login or outreach. Small resumable checkpoints, standard library only."""

import argparse
import gzip
import html
import json
import re
import runpy
import subprocess
import time
from collections import deque
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode, urlsplit, parse_qs
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser

ROOT = Path(__file__).resolve().parents[1]
LIB = runpy.run_path(str(ROOT / "scripts/kindle-links.py"))
PLAY = "play.google.com"
PACKAGE = r"[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)+"
TOPICS = {
    "pdf": ["PDF", "PDF editor", "PDF merge"],
    "scan": ["OCR", "document scanner", "scanner"],
    "expense": ["expense", "budget", "receipt"],
    "photo": ["duplicate", "photo cleaner", "duplicate files"],
    "files": ["rename", "file manager", "file organizer"],
    "clip": ["clipboard", "text expander", "snippets"],
}
MATCH = {
    "pdf": r"\bpdf\b",
    "scan": r"\bocr\b|scanner|scan documents|text recognition|image to text",
    "expense": r"expense|budget|receipt|spending|money manager",
    "photo": r"duplicate|similar photos|dupes|photo cleaner",
    "files": r"rename|renaming|file manager|file organizer|file explorer",
    "clip": r"clipboard|snippets|text expander",
}


def read(path, default):
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8-sig"))


def save(path, data):
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    temp.replace(path)


def today():
    return datetime.now(timezone.utc).date().isoformat()


def safe(s, n=140):
    return re.sub(r"\S+@\S+|https?://\S+", "…", " ".join(str(s or "").split()))[:n]


def reason(e):
    if isinstance(e, HTTPError):
        return "http_" + str(e.code)
    if isinstance(e, ValueError) and re.fullmatch("[a-z0-9_]+", str(e)):
        return str(e)
    return type(e).__name__


def parse_winget(raw, topic, term):
    found = []
    for line in raw.splitlines():
        match = re.search(r"^(.+?)\s+([A-Z0-9]{12,14})\s+\S+", line.strip())
        if not match:
            continue
        name, uid = match.groups()
        if not uid.startswith(("9", "XP")):
            continue
        found.append(
            dict(
                id=uid,
                platform="windows",
                topic=topic,
                query=term,
                title=safe(name),
                url="https://apps.microsoft.com/detail/" + uid,
                checked=today(),
            )
        )
    return found


def windows(dest, limit):
    path = dest / "windows.json"
    log = read(path, dict(queries=[], items=[]))
    done = {q["term"] for q in log["queries"] if q["status"] in ("ok", "empty")}
    seen = {r["id"] for r in log["items"]}
    for i in range(3):
        for topic, terms in TOPICS.items():
            term = terms[i]
            if term in done or len(seen) >= limit:
                continue
            row = dict(term=term, topic=topic, checked=today())
            try:
                p = subprocess.run(
                    ["winget", "search", "--source", "msstore", "--query", term, "--disable-interactivity"],
                    capture_output=True,
                    timeout=45,
                )
                result = p.stdout.decode("utf8", "replace")
                hits = parse_winget(result, topic, term)
                if not hits and "No package found" not in result:
                    raise ValueError("unreadable_winget")
                row.update(status="ok" if hits else "empty", returned=len(hits))
                for hit in hits:
                    if (
                        hit["id"] not in seen
                        and len(seen) < limit
                        and sum(x["topic"] == topic for x in log["items"]) < max(1, limit // 6 + 3)
                    ):
                        seen.add(hit["id"])
                        log["items"].append(hit)
            except (OSError, subprocess.TimeoutExpired, ValueError) as exc:
                row.update(status=reason(exc))
            log["queries"].append(row)
            save(path, log)
            print(term, row["status"], len(seen), flush=True)
            if row["status"] == "FileNotFoundError":
                return
            time.sleep(1)


def play_path(uid):
    if not re.fullmatch(PACKAGE, uid) or len(uid) > 170:
        raise ValueError("invalid_app_id")
    return "/store/apps/details?id=" + uid + "&hl=en&gl=US"


def parse_play(page, uid, topic):
    nodes = re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', page, re.S)
    data = next(
        (o for o in map(json.loads, nodes) if isinstance(o, dict) and o.get("name") and o.get("url")), None
    )
    if not data or parse_qs(urlsplit(data["url"]).query).get("id") != [uid]:
        raise ValueError("unconfirmed_package")
    related = list(
        dict.fromkeys(re.findall(r'href="/store/apps/details\?id=(' + PACKAGE + r')(?:&|")', page))
    )
    public = re.sub(r"<(script|style)\b[^>]*>.*?</\1>", "", page, flags=re.S | re.I)
    visible = " ".join(html.unescape(re.sub("<[^>]+>", " ", public)).split())
    downloads = re.search(r"(\d+(?:[.,]\d+)?[KMB]?\+)\s+Downloads\b", visible)
    updated = re.search(r"Updated on ([A-Z][a-z]{2} \d{1,2}, \d{4})", visible)
    ratings = data.get("aggregateRating") or {}
    offers = data.get("offers") or []
    price = (offers[0] if isinstance(offers, list) and offers else offers) or {}
    # Aggregate the small public preview. Never keep reviewer names, comments, or identifiers.
    preview = re.split(r'aria-label="Rated ([1-5]) stars? out of five stars?"', public)
    terms = {
        "subscription": r"\bsubscription|monthly payment|monthly fee|paywall",
        "ads": r"\bads\b|advertisement",
        "reliability": r"crash|freez|stopped working|doesn.t work",
        "privacy": r"privacy|upload|offline|permissions?",
    }
    clues = []
    for j in range(1, len(preview) - 1, 2):
        if int(preview[j]) > 3:
            continue
        body = html.unescape(re.sub("<[^>]+>", " ", preview[j + 1].split("Was this helpful")[0]))[:1200]
        clues.extend(k for k, v in terms.items() if re.search(v, body, re.I))
    title = safe(data["name"])
    body = title + " " + str(data.get("description", ""))
    item = dict(
        id=uid,
        topic=topic,
        title=title,
        platform="android",
        url="https://" + PLAY + play_path(uid),
        checked=today(),
        matches=bool(re.search(MATCH[topic], body, re.I)),
        stars=ratings.get("ratingValue"),
        ratings=ratings.get("ratingCount"),
        price=price.get("price"),
        currency=price.get("priceCurrency"),
        downloads=downloads[1] if downloads else None,
        updated=updated[1] if updated else None,
        preview=(len(preview) - 1) // 2,
        clues=sorted(set(clues)),
    )
    return item, related


def android(dest, limit, seeds):
    path = dest / "android.json"
    log = read(path, dict(queries=[], items=[]))
    if len(log["items"]) >= limit:
        return
    rules = RobotFileParser()
    try:
        rules.parse(LIB["read_public"](PLAY, "/robots.txt", robots=True).splitlines())
        if rules.request_rate(LIB["AGENT"]) or rules.crawl_delay(LIB["AGENT"]):
            raise ValueError("manual_rate_review")
    except Exception as exc:
        log["queries"].append(dict(status=reason(exc), checked=today()))
        save(path, log)
        return
    queues = {k: deque(v) for k, v in seeds.items()}
    seen = {x["id"] for x in log["items"]}
    for q in log["queries"]:
        if q.get("status") in ["ok", "other_topic", "source_http_404"]:
            seen.add(q["id"])
            if q["status"] == "ok" and q["topic"] in queues:
                queues[q["topic"]].extend(q.get("related", []))
    budget = max(0, limit * 2 - len(log["queries"]))
    errors = 0
    while len(log["items"]) < limit and any(queues.values()) and budget > 0:
        for topic in sorted(queues, key=lambda x: sum(i["topic"] == x for i in log["items"])):
            queue = queues[topic]
            while queue and queue[0] in seen:
                queue.popleft()
            if not queue or len(log["items"]) >= limit or budget <= 0:
                continue
            uid = queue.popleft()
            route = play_path(uid)
            if not rules.can_fetch(LIB["AGENT"], "https://" + PLAY + route):
                log["queries"].append(dict(status="robots_disallow", checked=today()))
                save(path, log)
                return
            time.sleep(3.2)
            seen.add(uid)
            budget -= 1
            rec = dict(id=uid, topic=topic, checked=today())
            try:
                item, related = parse_play(LIB["read_public"](PLAY, route), uid, topic)
                errors = 0
                rec.update(related=related, status="ok" if item["matches"] else "other_topic")
                if item["matches"]:
                    log["items"].append(item)
                    queue.extend(related)
            except (ValueError, KeyError, OSError, TypeError) as exc:
                rec["status"] = reason(exc)
                if rec["status"] != "source_http_404":
                    errors += 1
            log["queries"].append(rec)
            save(path, log)
            if len(log["queries"]) % 10 == 0 or errors:
                print("play", len(log["queries"]), len(log["items"]), rec["status"], flush=True)
            if errors >= 3 or rec["status"] in ("source_http_429", "source_http_403", "source_http_401"):
                return


def public_json(url):
    with urlopen(
        Request(url, headers={"User-Agent": "OneLabAppResearch", "Accept": "application/json"}), timeout=18
    ) as res:
        body = res.read(5000000)
    return json.loads(gzip.decompress(body) if body[:2] == b"\x1f\x8b" else body)


def text_only(s):
    return html.unescape(re.sub(r"<[^>]*>", " ", s or ""))


def candidate(row, provider, term=""):
    if provider == "stack":
        title = text_only(row["title"])
        body = text_only(row.get("body"))
        when = int(row["creation_date"])
        link = "https://softwarerecs.stackexchange.com/questions/" + str(int(row["question_id"]))
        resolved = bool(row.get("accepted_answer_id") or row.get("closed_date"))
        tags = " ".join(row.get("tags", []))
    else:
        title = text_only(row.get("story_title") or row.get("title"))
        body = text_only(row.get("comment_text") or row.get("story_text"))
        when = int(row["created_at_i"])
        link = "https://news.ycombinator.com/item?id=" + str(int(row["objectID"]))
        tags = ""
        resolved = False
    # Do not retain names, bodies, contact information or inferred willingness to buy.
    source = " ".join((title, tags, body)) if provider == "stack" or not row.get("comment_text") else body
    if re.search(
        r"\b(who is hiring|who wants to be hired|seeking work|résumé:|remote:|willing to relocate|technologies:|job opening|job board)",
        title + " " + source,
        re.I,
    ):
        return None
    if (
        provider == "hn"
        and term
        and not re.search(r"\b" + r"\W+".join(map(re.escape, term.split())) + r"\b", source, re.I)
    ):
        return None
    topics = [k for k, expr in MATCH.items() if re.search(expr, source, re.I)]
    if not topics:
        return None
    flags = []
    if re.search(
        r"\b(looking for|recommend|suggest|need (?:an?|to)|is there|alternative to|anyone know|in search of)\b",
        source,
        re.I,
    ):
        flags.append("question")
    if re.search(
        r"\b(i built|i developed|my app|our app|i made|we built|i launched|show hn|introducing|try my|meet \w+)\b",
        source,
        re.I,
    ):
        flags.append("author")
    if re.search(r"\b(pay|subscription|purchase|paid|pricing|one.time)\b", source, re.I):
        flags.append("price")
    if resolved:
        flags.append("closed")
    return dict(
        source=provider,
        url=link,
        topic=topics[0],
        topics=topics,
        query=term,
        published=datetime.fromtimestamp(when, timezone.utc).date().isoformat(),
        checked=today(),
        flags=flags,
        platforms=[k for k in ("android", "windows") if re.search(r"\b" + k + r"\b", source, re.I)],
    )


def demand(dest, days=90):
    path = dest / "demand.json"
    log = read(path, dict(queries=[], items=[]))
    cutoff = int(
        (
            datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
            - timedelta(days=days - 1)
        ).timestamp()
    )
    jobs = [
        (
            "stack",
            "software recommendations",
            "https://api.stackexchange.com/2.3/questions?"
            + urlencode(
                dict(site="softwarerecs", pagesize=100, fromdate=cutoff, sort="creation", filter="withbody")
            ),
        )
    ]
    for term in [
        "pdf editor",
        "document scanner",
        "OCR software",
        "expense tracker",
        "receipt scanner",
        "duplicate photos",
        "file renamer",
        "clipboard manager",
        "rename files",
        "PDF tool",
    ]:
        jobs.append(
            (
                "hn",
                term,
                "https://hn.algolia.com/api/v1/search_by_date?"
                + urlencode(dict(query=term, hitsPerPage=60, numericFilters="created_at_i>=" + str(cutoff))),
            )
        )
    seen = {x["url"] for x in log["items"]}
    for provider, term, uri in jobs:
        if any(q["term"] == term and q["status"] == "ok" for q in log["queries"]):
            continue
        if provider == "hn":
            time.sleep(1.5)
        entry = dict(provider=provider, term=term, checked=today(), days=days)
        try:
            data = public_json(uri)
            rows = data["items" if provider == "stack" else "hits"]
            found = [candidate(row, provider, term) for row in rows]
            entry.update(status="ok", returned=len(rows), new=0)
            for item in found:
                if item and item["url"] not in seen and item["published"] <= today():
                    seen.add(item["url"])
                    log["items"].append(item)
                    entry["new"] += 1
        except (KeyError, ValueError, OSError, TypeError) as exc:
            entry.update(status=reason(exc))
        log["queries"].append(entry)
        save(path, log)
        print(term, entry["status"], len(log["items"]), flush=True)
        if provider == "hn" and entry["status"] in ("http_401", "http_403", "http_429"):
            break


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", type=Path, required=True)
    parser.add_argument("--source", choices=["demand", "android", "windows", "all"], default="demand")
    parser.add_argument("--limit", type=int, default=100)
    parser.add_argument("--seeds", type=Path, default=ROOT / "docs/apps/android-seeds.json")
    args = parser.parse_args()
    if not 1 <= args.limit <= 100:
        parser.error("limit 1 to 100 per source")
    args.run.mkdir(parents=True, exist_ok=True)
    if args.source in ("all", "demand"):
        demand(args.run)
    if args.source in ("all", "windows"):
        windows(args.run, args.limit)
    if args.source in ("all", "android"):
        seeds = read(args.seeds, {})
        if (
            not isinstance(seeds, dict)
            or not seeds
            or not set(seeds) <= set(MATCH)
            or any(
                not isinstance(items, list)
                or not items
                or any(
                    not isinstance(uid, str) or len(uid) > 170 or not re.fullmatch(PACKAGE, uid)
                    for uid in items
                )
                for items in seeds.values()
            )
        ):
            parser.error("invalid_seed_topics")
        android(args.run, args.limit, seeds)
    selected = ["demand", "windows", "android"] if args.source == "all" else [args.source]
    for provider in selected:
        result = read(args.run / (provider + ".json"), dict(queries=[], items=[]))
        statuses = {}
        for row in result["queries"]:
            statuses[row["status"]] = statuses.get(row["status"], 0) + 1
        print(json.dumps(dict(source=provider, records=len(result["items"]), statuses=statuses)), flush=True)


if __name__ == "__main__":
    main()

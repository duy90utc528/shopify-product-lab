"""Verify HN index matches against the public item API. Store IDs, not comment bodies."""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import time
from urllib.error import HTTPError
from urllib.request import urlopen
from kindle_collect import Extract, target


def verify(item):
    if not item or item.get("dead") or item.get("deleted"):
        return []
    parser = Extract()
    parser.feed(item.get("text") or "")
    return sorted({t for t in map(target, parser.links + [item.get("url") or ""]) if t})


def run(folder, refresh=False):
    directory = folder / "verification"
    directory.mkdir(exist_ok=True)
    ids = set()
    for provider in ("hn", "hn-title"):
        for path in (folder / provider).glob("*.json"):
            record = json.loads(path.read_text(encoding="utf8"))
            for hit in record.get("hits", []):
                match = re.fullmatch(r"https://news.ycombinator.com/item\?id=(\d+)", hit["source"])
                if match and record["asin"] in hit["targets"]:
                    ids.add(match[1])
    for number in sorted(ids):
        dest = directory / (number + ".json")
        if dest.exists() and not refresh and json.loads(dest.read_text(encoding="utf8"))["status"] == "ok":
            continue
        url = "https://hacker-news.firebaseio.com/v0/item/" + number + ".json"
        row = dict(checked=datetime.now(timezone.utc).isoformat(), status="error", query=url)
        try:
            with urlopen(url, timeout=10) as res:
                item = json.loads(res.read(1_000_000))
            if item and str(item.get("id")) != number:
                raise ValueError("wrong_id")
            row.update(status="ok", targets=verify(item))
        except (ValueError, OSError) as exc:
            row["error"] = "http_" + str(exc.code) if isinstance(exc, HTTPError) else type(exc).__name__
        dest.write_text(json.dumps(row) + "\n", encoding="utf8")
        print(number, row["status"], len(row.get("targets", [])), flush=True)
        if row.get("error") in ("http_403", "http_429"):
            raise SystemExit("provider stopped")
        time.sleep(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", type=Path, required=True)
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()
    run(args.run, args.refresh)

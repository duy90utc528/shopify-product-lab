import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import app_reviews as rev

app = {
    "platform": "android",
    "topic": "pdf",
    "id": "com.test.pdf",
    "url": "https://play.google.com/store/apps/details?id=com.test.pdf",
}
apps = {app["id"]: app, "com.second.pdf": {**app, "id": "com.second.pdf"}}
studies = [dict(id="reading", platform="android", topic="pdf")]
page = (
    '<script type="application/ld+json">'
    + json.dumps({"name": "PDF", "url": app["url"]})
    + "</script>"
)
page += '<script>aria-label="Rated 1 star out of five stars"</script>'
page += '<div aria-label="Rated 2 stars out of five stars"></div><span class="bp9Aid">April 3, 2024</span></div></header><div class="h3YV2d">I would pay for offline &amp; OCR</div><div>Author reply</div>'
assert rev.google_cards(page, app) == [
    ("April 3, 2024", "2", "I would pay for offline & OCR")
]
assert rev.parse_day("April 3, 2024") == "2024-04-03"
assert rev.parse_day("4/3/2024") == "2024-04-03"
assert (
    rev.ms_row(
        dict(date=", 1/3/2024", value="1", label="Rated 5 out of 5", text="redacted")
    )[1]
    is None
)
for bad in (
    page.replace("com.test.pdf", "com.test.wrong"),
    page.replace("bp9Aid", "somethingNew"),
):
    try:
        rev.google_cards(bad, app)
    except ValueError:
        pass
    else:
        raise AssertionError("accepts wrong app or missing selector")
assert rev.classify("I would pay for OCR") == ["ocr", "conditional"]
assert rev.classify("I would not pay anything")[1] == "refusal"
assert rev.classify("It is too expensive")[1] == "objection"
assert rev.classify("I have already paid")[1] != "conditional"


class Rules:
    def __init__(self, yes):
        self.yes = yes

    def can_fetch(self, *args):
        return self.yes


with TemporaryDirectory() as tmp, patch("app_reviews.time.sleep"):
    root = Path(tmp)
    db = rev.open_db(root)
    csv = root / "in.csv"
    csv.write_text(
        'app,date,rating,text\ncom.test.pdf,2024-04,2,"Private review,\nI would pay for OCR"\n'
        "com.test.pdf,2024-04,2,private review i would pay for OCR\ncom.other,2024-04,2,wrong product\n"
        "com.test.pdf,2024-02-30,3,bad date\ncom.test.pdf,2024-04,4,great app\n",
        encoding="utf-8",
    )
    assert rev.import_csv(db, apps, csv) == dict(
        read=5, rejected=2, duplicates=1, added=2
    )
    assert rev.import_csv(db, apps, csv)["added"] == 0

    def no_fetch(app):
        raise AssertionError("blocked by robots")

    assert rev.collect(db, apps, "android", 2, no_fetch, Rules(False)) == 1
    assert db.execute("SELECT status FROM fetches").fetchone()[0] == "robots_disallow"

    def limited(app):
        raise ValueError("source_http_429")

    assert rev.collect(db, apps, "android", 2, limited, Rules(True)) == 1
    assert db.execute("SELECT status FROM fetches").fetchone()[0] == "source_http_429"
    assert rev.collect(db, apps, "android", 2, lambda a: [], Rules(True)) == 2
    assert rev.collect(db, apps, "android", 2, no_fetch, Rules(True)) == 0
    out = rev.report(db, apps, studies, root, batch=1)
    assert out["entries"] == 2
    assert len(out["studies"][0]["pages"]) == 2
    for file in root.glob("queue-*.json"):
        raw = file.read_text(encoding="utf8")
        assert "Private review" not in raw
        review = json.loads(raw)["rows"][0]
        assert not review["read"] and review["state"] == "pending"
    db.close()

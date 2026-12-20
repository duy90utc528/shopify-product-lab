"""Offline collector fixtures. No browser installation, contact data or network required."""

import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import app_collect as app
import app_windows as win

page = """
<script type="application/ld+json">
{"name":"PDF Reader","url":"https://play.google.com/store/apps/details?id=test.reader","description":"Edit PDF",
 "offers":[{"price":"0","priceCurrency":"USD"}],"aggregateRating":{"ratingValue":"4.5"}}
</script>
<p>10K+ Downloads</p><a href="/store/apps/details?id=test.else">Another</a>
<i aria-label="Rated 1 star out of five stars">Too many ads, review should be discarded</i>Was this helpful
<i aria-label="Rated 5 stars out of five stars">No subscription needed</i>
"""


class Collection(unittest.TestCase):
    def test_store_id_and_review_minimization(self):
        item, more = app.parse_play(page, "test.reader", "pdf")
        self.assertTrue(item["matches"])
        self.assertEqual(more, ["test.else"])
        self.assertEqual(item["downloads"], "10K+")
        self.assertEqual(item["clues"], ["ads"])
        self.assertNotIn("discarded", json.dumps(item))
        with self.assertRaises(ValueError):
            app.parse_play(page, "different.reader", "pdf")
        with self.assertRaises(ValueError):
            app.play_path("../private?id=x")

    def test_windows_sources(self):
        sample = "Editor PDF \nRated 4.2 out of 5"
        self.assertIsNone(win.parse_card("https://fake.example/detail/9P3CP9G025RM", sample, "pdf"))
        valid = win.parse_card("https://apps.microsoft.com/detail/9p3cp9g025rm", sample, "pdf")
        self.assertEqual(valid["id"], "9P3CP9G025RM")
        self.assertEqual(valid["stars"], 4.2)
        self.assertEqual(len(app.parse_winget("PDF Editor   9P3CP9G025RM  Unknown", "pdf", "PDF")), 1)
        self.assertEqual(app.parse_winget("random content", "pdf", "PDF"), [])

    def test_source_narrowing(self):
        raw = dict(
            story_title="Ask HN",
            comment_text="I need a PDF editor for Android. I would pay.",
            created_at_i=1750000000,
            objectID=11,
            author="private",
        )
        hit = app.candidate(raw, "hn", "pdf editor")
        self.assertEqual(hit["flags"], ["question", "price"])
        self.assertEqual(hit["platforms"], ["android"])
        self.assertNotIn("private", json.dumps(hit))
        self.assertNotIn("I would", json.dumps(hit))
        self.assertIsNone(app.candidate({**raw, "story_title": "Who is hiring?"}, "hn", "pdf editor"))
        self.assertIsNone(app.candidate(raw, "hn", "pdf tool"))
        self.assertIn(
            "author",
            app.candidate({**raw, "comment_text": "I built a PDF editor"}, "hn", "pdf editor")["flags"],
        )

    def test_robots_block_application_request_and_stop_on_rate_limits(self):
        for rules, error, calls, status in [
            ("User-agent: *\nDisallow: /store/", None, 1, "robots_disallow"),
            ("User-agent: *\nAllow: /", ValueError("source_http_429"), 2, "source_http_429"),
        ]:
            with tempfile.TemporaryDirectory() as d, patch.object(app.time, "sleep"):

                def fetch(*args, **kwargs):
                    if kwargs.get("robots"):
                        return rules
                    raise error

                with patch.dict(app.LIB, {"read_public": unittest.mock.Mock(side_effect=fetch)}):
                    app.android(Path(d), 10, {"pdf": ["test.reader", "test.more"]})
                    self.assertEqual(app.LIB["read_public"].call_count, calls)
                log = app.read(Path(d) / "android.json", {})
                self.assertEqual(log["items"], [])
                self.assertEqual(log["queries"][-1]["status"], status)


if __name__ == "__main__":
    unittest.main()

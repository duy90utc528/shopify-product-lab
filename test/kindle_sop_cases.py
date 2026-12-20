"""Offline SOP tests. Fixtures are local, no user's archive, no requests."""

from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import sys
import unittest
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import kindle_sop as s

DAY = date(2025, 10, 31)
page = "https://community.example.org/submit"
rule = "https://community.example.org/rules"
book = dict(
    book_id="B1",
    title="Happy trees",
    buyer="Grown-ups",
    reader="Families",
    occasion="planting",
    category="child",
    market="Amazon.com US",
    format="Kindle",
    rights="",
    ai_text_art_translation="",
    price="2.99",
    currency="USD",
    asin_isbn="",
    verified_product_url="",
    problem="",
    kdp_select_start_end="",
    author="Writer",
)
channel = dict(
    id="F1",
    kenh="Test club",
    url_hanh_dong=page,
    url_bang_chung=rule,
    dieu_kien="Email test@example.org",
    nhom_sach_goi_y="child",
)
audit = dict(
    id="F1",
    url=page,
    rule=rule,
    kind="editorial",
    checked="2025-10-31",
    opened=True,
    noFee=True,
    accepting=True,
    note="Open to submissions, fee waived",
)
post = dict(
    book_id="B1",
    url="https://www.reddit.com/r/example/comments/abc/looking/",
    intent="A",
    why="Asking for this book",
    buyer="Parent",
    note="Looking for a book",
    published="2025-10-25",
    checked="2025-10-31",
    opened=True,
)


def result(books=(book,), audits=(audit,), posts=(post,)):
    return s.evaluate(books, [channel], DAY, dict(channels=audits, demand=posts), {}, [])


class SOP(unittest.TestCase):
    def test_only_csv_entries_are_read(self):
        with TemporaryDirectory() as tmp:
            zpath = Path(tmp) / "sop.zip"

            def csv(row):
                return (",".join(row) + "\n" + ",".join(row.values()) + "\n").encode("utf-8-sig")

            with ZipFile(zpath, "w") as z:
                z.writestr("04_Kenh.csv", csv(channel))
                z.writestr("10_Demo.csv", csv(book))
                z.writestr("05_Danh_muc_sach.csv", ",".join(book) + "\n")
                z.writestr("11_Tao_lo_viec.py", "raise Exception()")
                z.writestr("../unsafe", "test")
            with self.assertRaises(ValueError):
                s.bundle(zpath, None, False)
            books, channels = s.bundle(zpath, None, True)
            self.assertEqual(books, [book])
            self.assertEqual(channels, [channel])
            self.assertEqual(len(s.make_queries(books, DAY)), 10)
            self.assertEqual(list(Path(tmp).iterdir()), [zpath])

    def test_coverage_and_edition_gates(self):
        report = result([book, dict(book, format="Paperback")], [dict(audit, formats=["Kindle"])])
        self.assertEqual((report["stats"]["books"], report["stats"]["editions"]), (1, 2))
        self.assertEqual(len(s.kindle_file(report)["books"]), 1)
        self.assertEqual(report["books"][0]["formats"][1]["candidates"], [])
        self.assertTrue(report["books"][0]["formats"][0]["blockers"])
        self.assertEqual(s.kindle_file(report)["books"][0]["routes"][0]["access"], "research")
        self.assertFalse(s.kindle_file(result([dict(book, format="Paperback")]))["books"])
        for changes in [
            dict(requiresFreeBook=True),
            dict(markets=["Other"]),
            dict(kind="profile"),
            dict(kind="catalog"),
            dict(kind="resource"),
            dict(kind="community"),
        ]:
            self.assertEqual(result(audits=[dict(audit, **changes)])["stats"]["freeEditorial"], 0)

    def test_no_fee_hint_acceptance_or_expired_review_cannot_create_permission(self):
        self.assertEqual(result()["stats"]["freeEditorial"], 1)
        for change in [
            dict(checked="2025-09-30"),
            dict(noFee=False),
            dict(accepting=False),
            dict(opened=False),
            dict(noFee="yes"),
            dict(digest="old"),
        ]:
            self.assertEqual(result(audits=[dict(audit, **change)])["stats"]["freeEditorial"], 0)
        probe = s.signals("<script>no fee</script><p>Submit a book. Free. " + ("X" * 155) + "</p>")
        r = s.assess(channel, None, {rule: probe}, DAY)
        self.assertIn("free", r["clues"])
        self.assertFalse(r["free"])
        self.assertNotIn("@", r["note"])
        with self.assertRaises(ValueError):
            s.assess(channel, dict(audit, rule="https://else.example.org"), {}, DAY)
        self.assertEqual(s.assess(dict(channel, id="X1"), dict(audit, id="X1"), {}, DAY)["state"], "blocked")

    def test_dedup_and_evidence_windows(self):
        other = "https://forum.example.org/post/"
        items = [
            post,
            dict(post, url=post["url"] + "?utm_source=another"),
            dict(post, url="https://old.reddit.com/r/example/comments/abc/alt"),
            dict(post, url=other + "1", same_as=post["url"]),
            dict(post, url=other + "2", published="2025-10-24", intent="B"),
            dict(post, url=other + "3", published="2025-10-01", intent="B"),
            dict(post, url=other + "4", published="2025-08-02"),
            dict(post, url=other + "5", published=""),
            dict(post, url=other + "6", intent="X"),
        ]
        report = result(posts=items)
        self.assertEqual(len(report["evidence"]), 6)
        self.assertEqual(
            report["books"][0]["counts"],
            {"7": {"A": 1, "B": 0}, "30": {"A": 1, "B": 1}, "90": {"A": 1, "B": 2}},
        )
        for changes in [
            dict(published="2025-11-01"),
            dict(opened=False),
            dict(intent="Y"),
            dict(book_id="OTHER"),
        ]:
            with self.assertRaises(ValueError):
                result(posts=[dict(post, **changes)])
        with self.assertRaises(ValueError):
            result(posts=[post, dict(post, intent="X")])

    def test_crosscheck_never_adds_a_lead(self):
        r = result(audits=[])
        s.crosscheck(
            r,
            dict(
                day=DAY.isoformat(),
                evidence=[
                    dict(kind="direct", source=rule, asin="B000000001"),
                    dict(kind="mention", source=rule, asin="B000000002"),
                ],
            ),
        )
        self.assertEqual(r["stats"]["matchedChannels"], 1)
        self.assertEqual(r["stats"]["priorHosts"], 1)
        self.assertEqual(r["stats"]["freeEditorial"], 0)
        self.assertEqual(r["channels"][0]["backlinks"], 1)
        self.assertEqual(
            s.pending(dict(queries=[dict(book_id="B1", urls=[post["url"], page])], evidence=r["evidence"]))[0][
                "url"
            ],
            page,
        )

    def test_reports_render_data_as_text_and_do_not_schedule_contacts(self):
        r = result(posts=[dict(post, note="=TEST()", why="</script><script>alert(1)</script>")])
        with TemporaryDirectory() as d:
            dest = Path(d)
            s.export(r, dest)
            page_html = (dest / "onelab-sop.html").read_text(encoding="utf8")
            self.assertNotIn("<script>alert(1)", page_html)
            self.assertNotIn('src="./kindle-sop-page.js"', page_html)
            self.assertIn("'=TEST()", (dest / "06_Nhu_cau.csv").read_text(encoding="utf8"))
            self.assertEqual(s.csv_rows((dest / "07_Hang_doi.csv").read_bytes())[0]["decision"], "hold")
            self.assertEqual(json.loads((dest / "onelab-sop.json").read_text(encoding="utf8")), r)
        for link in [
            "javascript:alert(1)",
            "https://admin@example.org",
            "https://example.org/x?token=private",
        ]:
            with self.assertRaises(ValueError):
                s.url(link)


if __name__ == "__main__":
    unittest.main()

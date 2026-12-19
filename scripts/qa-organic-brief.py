"""E2E QA: Discovery -> Keyword Planner (mocked) -> Google Trends CSV -> Rising -> Organic Brief.

Runs a volatile preview server on an ephemeral port. Never touches port 4174 or the live workspace.
"""
import argparse
import csv
from datetime import date, timedelta
import io
import json
import os
from pathlib import Path
import re
import socket
import subprocess
import tempfile
import time
import urllib.request

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
TERM = "pet hair remover for couch"


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def trends_csv(values):
    today = date.today()
    last_sunday = today - timedelta(days=(today.weekday() + 1) % 7 or 7)
    end = last_sunday - timedelta(days=7)
    start = end - timedelta(weeks=len(values) - 1)
    rows = [f"{(start + timedelta(weeks=i)).isoformat()},{v}" for i, v in enumerate(values)]
    return "Category: Shopping\n\nWeek," + TERM + ": (United States)\n" + "\n".join(rows) + "\n"


def planner_response(keyword):
    return {
        "kind": "google_ads_web_ideas", "market": "US", "language": "en", "network": "GOOGLE_SEARCH",
        "keyword": keyword, "period": ["2025-12", "2026-11"],
        "rows": [
            {"keyword": TERM, "monthlyVolume": 880, "competitionCode": 2},
            {"keyword": "how to remove dog hair from couch", "monthlyVolume": 1300, "competitionCode": 1},
            {"keyword": "does a lint roller work on dog hair", "monthlyVolume": 90, "competitionCode": None},
            {"keyword": "best pet hair remover", "monthlyVolume": 9900, "competitionCode": 3},
        ],
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", default=None)
    args = parser.parse_args()
    port = free_port()
    base = f"http://127.0.0.1:{port}/"
    opts = {"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {}
    server = subprocess.Popen(["node", str(ROOT / "scripts" / "preview-worker.mjs"), "--port", str(port)],
                              cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **opts)
    report = {}
    try:
        for _ in range(60):
            try:
                urllib.request.urlopen(base + "organic-brief.html", timeout=1)
                break
            except Exception:
                time.sleep(0.25)
        with tempfile.TemporaryDirectory(prefix="onelab-brief-qa-") as tmp, sync_playwright() as pw:
            tmp = Path(tmp)
            csv_path = tmp / "multiTimeline.csv"
            csv_path.write_text(trends_csv([40] * 44 + [40, 40, 40, 40, 55, 60, 62, 64]), encoding="utf-8")
            browser = pw.chromium.launch(executable_path=args.chromium)
            context = browser.new_context(viewport={"width": 390, "height": 860}, accept_downloads=True)
            errors = []
            calls = []
            context.route("**/api/research/capabilities", lambda r: r.fulfill(json={"google_planner_web": True}))

            def query(route):
                body = route.request.post_data_json
                calls.append(body)
                route.fulfill(json=planner_response(body["keyword"]))
            context.route("**/api/research/query", query)

            page = context.new_page()
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(base + "discovery.html")
            page.locator("#demand-crosscheck > summary").click()
            page.locator("#demand-term").fill(TERM)
            expect(page.locator("#demand-gt-shopping")).to_have_attribute("href", re.compile(r"geo=US.*gprop=froogle|gprop=froogle.*geo=US"))
            planner = page.locator("#demand-planner-web")
            expect(planner).to_be_enabled(timeout=13000)
            planner.click()
            expect(page.locator("#demand-planner-rows")).to_contain_text("880")
            rising_href = page.locator("#demand-gt-rising").get_attribute("href")
            assert "date=today+3-m" in rising_href and "gprop=froogle" in rising_href, rising_href

            page.locator("#demand-gt-file").set_input_files(str(csv_path))
            expect(page.locator("#demand-gt-result")).to_contain_text("Còn sống")
            page.locator("#demand-gt-rising-box > summary").click()
            page.locator("#demand-gt-rising-text").fill("RISING\ndog hair remover for car,Breakout\ncouch hair remover,\"+1,250%\"")
            page.locator("#demand-gt-rising-read").click()
            expect(page.locator("#demand-gt-rising-status")).to_contain_text("Breakout")
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

            with page.expect_popup() as pop:
                page.locator("#demand-brief-open").click()
            brief = pop.value
            brief.on("pageerror", lambda e: errors.append(str(e)))
            expect(brief.locator("#ob-handoff")).to_contain_text("Còn sống")
            expect(brief.locator("#ob-primary")).to_have_value(TERM)
            expect(brief.locator("#ob-primary-volume")).to_have_value("880")
            expect(brief.locator("#ob-keywords")).to_have_value(re.compile(r"how to remove dog hair from couch, 1300"))
            expect(brief.locator("#ob-rising-list")).to_contain_text("dog hair remover for car")

            brief.locator("#ob-product").fill("Reusable pet hair roller")
            brief.locator("#ob-pains").fill("Dog hair sticks to my velvet couch and tape rollers run out in a day")
            brief.locator("#ob-demo").fill("Roll 3 strokes on a velvet couch and open the chamber full of hair")
            brief.locator("#ob-old").fill("sticky tape rollers")
            brief.locator("#ob-price").fill("29.95")
            brief.locator("#ob-store").fill("https://my-store.example.com")
            brief.locator("#ob-build").click()
            expect(brief.locator("#ob-output")).to_be_visible()
            expect(brief.locator("#ob-readiness")).to_contain_text("Sẵn sàng")
            expect(brief.locator("#ob-shopify")).to_contain_text("pet-hair-remover-for-couch")
            expect(brief.locator("#ob-clips .ob-clip")).to_have_count(4)
            expect(brief.locator("#ob-clips")).to_contain_text("dog hair remover for car")
            clips_text = brief.locator("#ob-clips").inner_text()
            for src in ("utm_source=facebook", "utm_source=tiktok", "utm_source=youtube"):
                assert src in clips_text, src

            with brief.expect_download() as dl:
                brief.locator("#ob-dl-shopify").click()
            shopify_path = tmp / "shopify.csv"
            dl.value.save_as(shopify_path)
            rows = list(csv.DictReader(io.StringIO(shopify_path.read_text(encoding="utf-8-sig"))))
            assert rows[0]["Status"] == "draft" and rows[0]["Handle"] == "pet-hair-remover-for-couch"
            assert len(rows[0]["SEO Title"]) <= 60 and len(rows[0]["SEO Description"]) <= 155

            with brief.expect_download() as dl:
                brief.locator("#ob-dl-utm").click()
            utm_path = tmp / "utm.csv"
            dl.value.save_as(utm_path)
            utm = list(csv.DictReader(io.StringIO(utm_path.read_text(encoding="utf-8-sig"))))
            assert len(utm) == 12 and {r["utm_source"] for r in utm} == {"facebook", "tiktok", "youtube"}

            with brief.expect_download() as dl:
                brief.locator("#ob-dl-md").click()
            md_path = tmp / "brief.md"
            dl.value.save_as(md_path)
            md = md_path.read_text(encoding="utf-8")
            assert "Google Trends US (shopping): **Còn sống**" in md, md[:400]

            brief.locator("#ob-save").click()
            expect(brief.locator("#ob-status")).to_contain_text("Đã lưu brief")
            brief.reload()
            brief.locator("#ob-saved").select_option(index=1)
            brief.locator("#ob-open").click()
            expect(brief.locator("#ob-readiness")).to_contain_text("Sẵn sàng")
            assert brief.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            assert len(calls) == 1, calls
            assert not errors, errors
            report = {
                "planner_calls": len(calls), "trends_verdict": "Còn sống", "rising_in_brief": True,
                "clips": 4, "utm_rows": len(utm), "seo_title": rows[0]["SEO Title"],
                "seo_title_len": len(rows[0]["SEO Title"]), "meta_len": len(rows[0]["SEO Description"]),
                "saved_and_reopened": True, "page_errors": 0, "mobile_overflow": False,
            }
            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=10)
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()

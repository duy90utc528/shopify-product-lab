"""Developer acceptance test. Run against the loopback harness, never a live store."""
import argparse
import csv
import json
import os
from pathlib import Path
import tempfile
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--base", default="http://127.0.0.1:4173/")
parser.add_argument("--chromium", default=os.environ.get("CHROMIUM_EXECUTABLE"))
args = parser.parse_args()
origin = urlsplit(args.base)
assert origin.scheme == "http" and origin.hostname == "127.0.0.1", "QA accepts loopback only"

with tempfile.TemporaryDirectory() as scratch, sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=args.chromium,
        args=["--no-sandbox", "--disable-dev-shm-usage"],
    )
    ctx = browser.new_context(viewport={"width": 390, "height": 840}, accept_downloads=True)
    page = ctx.new_page()
    failures = []
    page.on("pageerror", lambda error: failures.append(str(error)))
    page.goto(args.base)
    page.get_by_role("link", name="Keyword Lab", exact=True).click()
    expect(page.locator("h1")).to_have_text("Tìm kiếm & phân tích keyword")
    expect(page.locator("#kw-cap")).to_contain_text("chưa kết nối")
    expect(page.locator("#kw-run")).to_be_disabled()
    page.locator("#kw-import").select_option("keywordio_csv")
    page.locator("#kw-import-platform").select_option("google")
    page.locator("#kw-us").check()
    page.locator("#kw-file").set_input_files({
        "name": "keywordio-observed-sample.txt", "mimeType": "text/plain",
        "buffer": b"what supplies do you need for needlepoint\nbeginner needlepoint kit bag charm\n",
    })
    page.locator("#kw-load").click()
    expect(page.locator("#kw-context")).to_contain_text("Google")
    expect(page.locator("#kw-table")).to_contain_text("what supplies do you need for needlepoint")
    page.locator("#kw-group").select_option("question")
    expect(page.locator("#kw-table")).not_to_contain_text("beginner needlepoint kit bag charm")
    page.get_by_label("Chọn what supplies do you need for needlepoint").check()
    with page.expect_download() as d:
        page.locator("#kw-export").click()
    copied = Path(scratch) / "keywords.json"
    d.value.save_as(copied)
    export = json.loads(copied.read_text(encoding="utf-8"))
    assert export["schema"] == "onelab-keywords/v1"
    assert len(export["rows"]) == 1 and "volume" not in export["rows"][0]
    assert "Google" in export["rows"][0]["note"]
    page.locator("#kw-handoff").click()
    page.wait_for_url("**/marketing-lab.html*")
    expect(page.locator("#keywords")).to_contain_text("what supplies do you need for needlepoint")
    assert page.evaluate("sessionStorage.getItem('onelab.keyword-handoff.v1') === null")
    # A fresh tab can still use the portable JSON fallback.
    page = ctx.new_page()
    page.on("pageerror", lambda error: failures.append(str(error)))
    page.goto(args.base + "marketing-lab.html")
    page.locator("#load").set_input_files(copied)
    expect(page.locator("#keywords")).to_contain_text("what supplies do you need for needlepoint")
    page.locator('#steps [data-id="1"]').click()
    page.locator('[name="product"]').fill("Two-person mini charm kit")
    page.locator('[name="audience"]').fill("Two US adults new to needlepoint")
    page.locator('[name="pain"]').fill("Finishing the back of a charm")
    page.locator('[name="mechanism"]').fill("A visual guide to attaching a clasp")
    page.locator('[name="proof"]').fill("SYNTHETIC QA CLAIM SHOULD NOT APPEAR")
    page.locator('#steps [data-id="2"]').click()
    expect(page.locator("#angles .angle")).to_have_count(3)
    with page.expect_download() as shot:
        page.locator("#experiment").click()
    clip_file = Path(scratch) / "clips.csv"
    shot.value.save_as(clip_file)
    assert len(clip_file.read_text(encoding="utf-8-sig").splitlines()) == 13
    page.locator('[data-command="angle"]').first.click()
    expect(page.locator("#preview")).not_to_contain_text("SYNTHETIC QA CLAIM")
    with page.expect_download() as draft:
        page.get_by_role("button", name="Tải trang HTML nháp").click()
    draft_file = Path(scratch) / "internal.html"
    draft.value.save_as(draft_file)
    html = draft_file.read_text(encoding="utf-8")
    assert "CHECKOUT DISABLED" in html and "SYNTHETIC QA CLAIM" not in html
    expect(page.locator("#shopifyDownload")).to_be_disabled()
    page.locator('#steps [data-id="1"]').click()
    for name, value in {
        "reference": "Synthetic internal sample record",
        "objection": "Will I need other tools?",
        "answer": "Both tools are included.",
        "offer": "USD 34 for two kits",
        "shipping": "US only, 7 days in this fixture",
        "returns": "14 days in this fixture",
    }.items():
        page.locator(f'#step1 [name="{name}"]').fill(value)
    page.locator("#verified").check()
    page.locator('#steps [data-id="2"]').click()
    page.locator('[data-command="angle"][data-id="a1"]').click()
    page.locator("#approved").check()
    for name, value in {"title": 'Twin "charm" kit', "sku": "KIT-01", "handle": "twin-charm-kit", "price": "34"}.items():
        page.locator(f'#shopifyDraft [name="{name}"]').fill(value)
    page.locator('#shopifyConfirm').check()
    with page.expect_download() as export:
        page.locator("#shopifyDownload").click()
    generated = Path(scratch) / "shopify.csv"
    export.value.save_as(generated)
    with generated.open(encoding="utf-8", newline="") as f:
        products = list(csv.DictReader(f))
    assert len(products) == 1
    product = products[0]
    assert product["Title"] == 'Twin "charm" kit'
    assert product["Status"] == "draft" and product["Published on online store"] == "false"
    assert product["SKU"] == "KIT-01" and product["Price"] == "34.00"
    assert "Synthetic internal sample record" not in product["Description"]
    assert not failures, failures
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    browser.close()

print("PASS: mobile browser, disabled APIs, Keyword.io file → filter → one-click handoff and JSON → 3 angles → 12 shots → claim-safe product page draft")

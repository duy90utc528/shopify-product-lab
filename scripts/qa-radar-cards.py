"""Offline Chromium DOM regression suite for OneLab Product Radar card reader (B01/B02).

Blocks all external network access and uses no profile or session files.
Executes extensions/onelab-social/read-cards.js verbatim against minimal local HTML fixtures.
"""
import argparse
import json
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "test-support" / "radar"
READ_CARDS = (ROOT / "extensions" / "onelab-social" / "read-cards.js").read_text("utf-8")


def load_scan_tiktok():
    spec = spec_from_file_location("scan_tiktok", ROOT / "scripts" / "scan-tiktok.py")
    mod = module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def normalize_output(raw):
    if isinstance(raw, list):
        return {"legacy": True, "parserVersion": "legacy", "rows": raw, "stats": None}
    return {
        "legacy": False,
        "parserVersion": raw.get("parserVersion"),
        "rows": raw.get("rows", []),
        "stats": raw.get("stats"),
        "dropped": raw.get("dropped", []),
    }


def load_fixture(page, origin, path, fixture_name, wait_ms=0):
    html = (FIXTURES / fixture_name).read_text("utf-8")
    target = origin + path
    blocked_external = []

    def handle_route(route):
        req_url = route.request.url
        if req_url == target:
            route.fulfill(status=200, content_type="text/html; charset=utf-8", body=html)
        else:
            blocked_external.append(req_url)
            route.abort()

    page.route("**/*", handle_route)
    try:
        page.goto(target, wait_until="domcontentloaded")
        if wait_ms > 0:
            page.wait_for_timeout(wait_ms)
        raw = page.evaluate(READ_CARDS)
        assert not blocked_external, f"Unexpected external requests: {blocked_external}"
        return normalize_output(raw)
    finally:
        page.unroute("**/*", handle_route)


def by_id(rows):
    out = {}
    for row in rows:
        row_id = row.get("id")
        if not row_id and isinstance(row.get("url"), str):
            tail = row["url"].rstrip("/").split("/")[-1]
            if tail.isdigit():
                row_id = tail
        out[row_id] = row
    return out


def run_suite(chromium_path=None):
    results = []

    def check(case_id, name, fn):
        try:
            detail = fn()
            results.append({"case": case_id, "name": name, "ok": True, "detail": detail})
        except AssertionError as exc:
            results.append({"case": case_id, "name": name, "ok": False, "error": str(exc)})

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=chromium_path, headless=True)
        context = browser.new_context(offline=False, locale="en-US")
        page = context.new_page()
        try:
            # T01: Product missing sold + adjacent store block with 550 Sold, 60+ Followers
            def test_t01():
                res = load_fixture(page, "https://shop.tiktok.com", "/us/k/pet-hair-remover", "shop-t01-store-leak.html")
                rows = by_id(res["rows"])
                assert "1234567890123456789" in rows, f"Missing product ID in {rows}"
                item = rows["1234567890123456789"]
                assert item.get("counter") is None, f"Shop sold leaked into product counter: {item}"
                assert item.get("title") == "Pet hair roller", f"Unexpected title: {item}"
                assert item.get("price") == 27.24, f"Unexpected price: {item}"
                return {"id": "1234567890123456789", "counter": item.get("counter"), "price": item.get("price")}

            # T02: Product 314 sold + store block 550 Sold -> must read 314
            def test_t02():
                res = load_fixture(page, "https://shop.tiktok.com", "/us/k/pet-hair-remover", "shop-t02-product-vs-store.html")
                rows = by_id(res["rows"])
                assert "1732066715342246712" in rows, f"Missing ID in {rows}"
                item = rows["1732066715342246712"]
                assert item.get("counter") == "314", f"Expected 314, got {item.get('counter')}"
                assert item.get("price") == 27.24, f"Unexpected price: {item}"
                return {"id": "1732066715342246712", "counter": item.get("counter")}

            # T03: Image alt 'Free shipping' + dual ambiguous prices vs clear strike-through original price
            def test_t03():
                res = load_fixture(page, "https://shop.tiktok.com", "/us/k/pet-hair-remover", "shop-t03-promo-alt-prices.html")
                rows = by_id(res["rows"])
                first = rows.get("1732799508282446262")
                assert first, f"Missing first ID in {rows}"
                assert first.get("title") == "Reusable Pet Hair Brush for Sofa", (
                    f"Promo alt hijacked title: {first.get('title')!r}"
                )
                assert first.get("price") is None, f"Ambiguous dual prices must stay None, got {first.get('price')}"
                assert first.get("counter") == "2.1K", f"Expected 2.1K, got {first.get('counter')}"
                second = rows.get("1732799508282446299")
                assert second, f"Missing ID-only PDP card in {rows}"
                assert second.get("title") == "Silicone Grooming Glove", (
                    f"Promo alt hijacked second title: {second.get('title')!r}"
                )
                assert second.get("price") == 11.5, f"Strike-through original price should leave offer 11.5, got {second.get('price')}"
                assert second.get("counter") == "1,234", f"Expected 1,234, got {second.get('counter')}"
                return {"first_title": first.get("title"), "second_price": second.get("price")}

            # T04: Two adjacent cards, duplicate links same ID, hidden card, late-loaded card, ambiguous counter, slug-only link
            def test_t04():
                res = load_fixture(page, "https://shop.tiktok.com", "/us/k/pet-hair-remover", "shop-t04-multi-hidden-late.html", wait_ms=500)
                rows = by_id(res["rows"])
                assert "1731000000000000001" in rows and "1731000000000000002" in rows, f"Missing cards: {rows}"
                assert "1731000000000000003" not in rows, "Hidden card must not be collected"
                assert "1731000000000000005" in rows, "Late-rendered card must be collected after wait"
                assert rows["1731000000000000001"].get("counter") == "37"
                assert rows["1731000000000000002"].get("counter") == "2.3K"
                assert rows["1731000000000000005"].get("counter") == "88"
                amb = rows.get("1731000000000000004")
                assert amb, "Card with ambiguous counter should still remain a candidate"
                assert amb.get("counter") is None, f"Ambiguous dual sold counters must stay None: {amb}"
                assert amb.get("missingReason") == "ambiguous_counter", f"Expected ambiguous_counter reason, got {amb}"
                assert res["stats"] is not None, "Expected structured stats from parser"
                assert res["stats"]["duplicateLinks"] >= 1, f"Expected duplicateLinks >= 1: {res['stats']}"
                assert res["stats"]["hiddenSkipped"] >= 1, f"Expected hiddenSkipped >= 1: {res['stats']}"
                assert res["stats"]["invalidUrlSkipped"] >= 1, f"Expected invalidUrlSkipped >= 1: {res['stats']}"
                return {"count": len(rows), "stats": res["stats"]}

            # T07: Video with likes/comments + creator, missing views; separate video with views; repost duplicate; hidden video
            def test_t07():
                res = load_fixture(page, "https://www.tiktok.com", "/search/video?q=pet+hair", "video-t07-variants.html")
                rows = by_id(res["rows"])
                assert len(rows) == 3, f"Expected 3 unique visible videos, got {len(rows)}: {rows}"
                v1 = rows.get("7517469614079610101")
                assert v1, "Missing video without views"
                assert v1.get("counter") is None, f"Likes/comments leaked into views: {v1}"
                assert v1.get("creator") == "petcleanpro", f"Expected creator petcleanpro: {v1}"
                v2 = rows.get("7517469614079610102")
                assert v2 and v2.get("counter") == "18.4K" and v2.get("creator") == "sofahelper", f"Bad v2: {v2}"
                v3 = rows.get("7517469614079610103")
                assert v3 and v3.get("counter") == "1,450" and v3.get("creator") == "exactviews", f"Bad v3: {v3}"
                assert "7517469614079610104" not in rows, "Hidden video must be ignored"
                return {"videos": len(rows), "v1_counter": v1.get("counter"), "v3_counter": v3.get("counter")}

            # Extra: Adjacent div cards must never leak sold across siblings
            def test_div_isolation():
                res = load_fixture(page, "https://shop.tiktok.com", "/us/k/pet-hair-remover", "shop-div-isolation.html")
                rows = by_id(res["rows"])
                a = rows.get("1732000000000000011")
                b = rows.get("1732000000000000012")
                assert a and b, f"Expected both div cards: {rows}"
                assert a.get("counter") is None, f"Sibling sold leaked into card A: {a}"
                assert b.get("counter") == "900", f"Expected 900 on card B: {b}"
                return {"a_counter": a.get("counter"), "b_counter": b.get("counter")}

            # Extra: scan-tiktok.py read_page offline verification (T09, T10, PDP detail store isolation)
            scan_mod = load_scan_tiktok()

            def test_scan_tiktok_d01():
                # 1. PDP detail page: product 314 sold separate from aside store 550 Sold
                pdp_html = (FIXTURES / "shop-pdp-detail.html").read_text("utf-8")
                pdp_url = "https://shop.tiktok.com/us/pdp/1732066715342246712"
                page.route("**/*", lambda route: route.fulfill(status=200, content_type="text/html; charset=utf-8", body=pdp_html) if route.request.url == pdp_url else route.abort())
                try:
                    res = scan_mod.read_page(page, {"source": "shop", "jobKind": "recheck", "targetId": "1732066715342246712", "url": pdp_url}, False)
                finally:
                    page.unroute("**/*")
                assert res["status"] == "saved", f"Expected PDP saved: {res}"
                assert len(res["rows"]) == 1 and res["rows"][0]["counter"] == "314", f"Bad PDP row: {res}"

                # 2. T09: HTTP 200 verify wall -> blocked/verify_required (never saved 0)
                verify_url = "https://shop.tiktok.com/us/k/pet-hair-remover"
                verify_html = "<html><title>Security Check</title><body>Verify to continue</body></html>"
                page.route("**/*", lambda route: route.fulfill(status=200, content_type="text/html; charset=utf-8", body=verify_html) if route.request.url == verify_url else route.abort())
                try:
                    vres = scan_mod.read_page(page, {"source": "shop", "jobKind": "discover", "url": verify_url}, False)
                finally:
                    page.unroute("**/*")
                assert vres["status"] == "blocked" and vres["reason"] == "verify_required", f"Bad verify result: {vres}"

                # 3. T10: region mismatch & identity changed via verify_destination
                st_br, rsn_br = scan_mod.verify_destination({"source": "shop", "jobKind": "discover"}, "https://shop.tiktok.com/br/k/pet-hair-remover")
                assert (st_br, rsn_br) == ("blocked", "region_mismatch")
                st_id, rsn_id = scan_mod.verify_destination({"source": "shop", "jobKind": "recheck", "targetId": "1732000000000000001"}, "https://shop.tiktok.com/us/pdp/other/1732000000000000999")
                assert (st_id, rsn_id) == ("failed", "identity_changed")
                return {"pdp_sold": "314", "verify": "blocked/verify_required", "region_mismatch": True, "identity_changed": True}

            check("T01", "Shop card without sold does not steal store sold", test_t01)
            check("T02", "Shop card keeps own 314 sold separate from store 550 Sold", test_t02)
            check("T03", "Promo img alt rejected and ambiguous dual price kept null", test_t03)
            check("T04", "Multi-card isolation, dedup, hidden, late render and ambiguous counter", test_t04)
            check("T04b", "Adjacent div cards never leak sold count to sibling missing sold", test_div_isolation)
            check("T07", "Video keeps creator and leaves missing views null without swapping likes", test_t07)
            check("T09-T10", "scan-tiktok.py PDP store isolation, verify wall, region and identity checks", test_scan_tiktok_d01)
        finally:
            browser.close()
    return results


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", default=None)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    results = run_suite(args.chromium)
    passed = sum(1 for item in results if item["ok"])
    failed = len(results) - passed
    if args.json:
        print(json.dumps({"passed": passed, "failed": failed, "results": results}, indent=2, ensure_ascii=False))
    else:
        for item in results:
            mark = "PASS" if item["ok"] else "FAIL"
            msg = item.get("error") or json.dumps(item.get("detail"), ensure_ascii=False)
            print(f"[{mark}] {item['case']} · {item['name']} :: {msg}")
        print(f"Summary: {passed}/{len(results)} passed, {failed} failed")
    sys.exit(0 if failed == 0 else 1)


if __name__ == "__main__":
    main()

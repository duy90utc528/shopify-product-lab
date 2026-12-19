"""End-to-end P0 QA for OneLab Product Radar (E04, F02, C03, D02, G01).

Runs strictly against a disposable ONELAB_LOCAL_DATA_DIR and an ephemeral loopback port.
Never touches port 4174 or the user's live workspace.sqlite.
"""
import argparse
from contextlib import closing
import json
import os
from pathlib import Path
from queue import Empty, Queue
import re
import shutil
import socket
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
import urllib.error
import urllib.request

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
LINK_RE = re.compile(r"Open this session in your browser: (http://127\.0\.0\.1:(\d+)/_local/open#[a-f0-9]{64})")


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def start_local_server(data_dir, port, extra_env=None):
    env = {**os.environ, "ONELAB_LOCAL_DATA_DIR": str(data_dir)}
    env.pop("ONELAB_PLANNER_CURL_FILE", None)
    if extra_env:
        env.update(extra_env)
    opts = {"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {}
    proc = subprocess.Popen(
        ["node", str(ROOT / "scripts" / "preview-worker.mjs"), "--persistent", "--port", str(port)],
        cwd=ROOT, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        text=True, encoding="utf-8", errors="replace", **opts
    )
    q = Queue()

    def reader():
        for line in proc.stdout:
            m = LINK_RE.fullmatch(line.strip())
            if m and int(m[2]) == port:
                q.put(m[1])
        q.put(None)

    Thread(target=reader, daemon=True).start()
    try:
        link = q.get(timeout=20)
    except Empty:
        proc.terminate()
        raise RuntimeError("Timed out starting disposable local server")
    if not link:
        raise RuntimeError("Disposable local server exited prematurely")

    def renew():
        proc.stdin.write("\n")
        proc.stdin.flush()
        fresh = q.get(timeout=10)
        if not fresh:
            raise RuntimeError("Failed to renew launch link")
        return fresh

    return proc, link, renew


def stop_server(proc):
    if proc.poll() is None:
        try:
            proc.stdin.write("q\n")
            proc.stdin.flush()
            proc.wait(timeout=10)
        except Exception:
            proc.terminate()
            proc.wait(timeout=10)


def http_json(url, method="GET", headers=None, body=None):
    data = body.encode("utf-8") if isinstance(body, str) else body
    req = urllib.request.Request(url, data=data, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, dict(resp.headers), resp.read().decode("utf-8")
    except urllib.error.HTTPError as err:
        return err.code, dict(err.headers), err.read().decode("utf-8")


def run_qa(chromium_path=None):
    report = {}
    with TemporaryDirectory(prefix="onelab-p0-qa-") as tmp:
        tmp_path = Path(tmp)

        # 1. Verify C03 upgrade & restore on a read-only COPY of live workspace.sqlite if present
        live_db = Path.home() / ".onelab" / "workspace.sqlite"
        if live_db.is_file():
            copy_dir = tmp_path / "live-copy-test"
            copy_dir.mkdir()
            copied_db = copy_dir / "backup-0017.sqlite"
            shutil.copy2(live_db, copied_db)
            restored_dir = copy_dir / "restored"
            res = subprocess.run(
                ["node", str(ROOT / "scripts" / "restore-local.mjs"), str(copied_db), str(restored_dir)],
                cwd=ROOT, capture_output=True, text=True
            )
            assert res.returncode == 0, f"Restore failed on copy of live DB: {res.stderr}"
            # Boot product-radar migration twice against the restored copy via node script
            check_js = (
                "import { localD1 } from './scripts/local-d1.mjs';"
                "import { createProductRadar } from './scripts/product-radar.mjs';"
                f"const db = localD1({json.dumps(str(restored_dir / 'workspace.sqlite'))});"
                "const r = createProductRadar({db, research: async () => ({}), disableAutoTick: true});"
                "const second = r.store.migrateLegacyScans();"
                "const entities = db.prepare('SELECT source, COUNT(*) AS n FROM radar_entities GROUP BY source').bind().all().results;"
                "const obs = db.prepare('SELECT COUNT(*) AS n FROM radar_observations').bind().first().n;"
                "const planner = db.prepare('SELECT COUNT(*) AS n FROM planner_reports').bind().first().n;"
                "const disc = db.prepare('SELECT COUNT(*) AS n FROM discovery_workspaces').bind().first().n;"
                "r.close(); db.close();"
                "console.log(JSON.stringify({second, entities, obs, planner, disc}));"
            )
            mig = subprocess.run(["node", "--input-type=module", "-e", check_js], cwd=ROOT, capture_output=True, text=True)
            assert mig.returncode == 0, f"Migration check failed: {mig.stderr}"
            mig_data = json.loads(mig.stdout.strip())
            assert mig_data["second"]["migratedScans"] == 0, f"Second migration duplicated rows: {mig_data}"
            yt = next((e["n"] for e in mig_data["entities"] if e["source"] == "youtube"), 0)
            assert yt >= 57, f"Expected at least the 57 baseline YouTube IDs from live copy, got {mig_data}"
            report["live_copy_upgrade_restore"] = {"ok": True, "youtube_ids": yt, **mig_data}

        # 2. Launch disposable server (default unknown TikTok permissions -> fail closed!)
        ws_dir = tmp_path / "workspace"
        port = free_port()
        origin = f"http://127.0.0.1:{port}"
        proc, link, renew = start_local_server(ws_dir, port)
        try:
            token = link.split("#", 1)[1]
            status, headers, _ = http_json(
                origin + "/_local/open", method="POST",
                headers={"Origin": origin, "Authorization": "Bearer " + token}
            )
            assert status == 204, f"Redeem failed: {status}"
            cookie = headers.get("Set-Cookie", headers.get("set-cookie", "")).split(";", 1)[0]
            ws_status, _, ws_js = http_json(origin + "/workspace-instance.js", headers={"Cookie": cookie})
            assert ws_status == 200
            instance = re.search(r'"([a-f0-9]{48})"', ws_js).group(1)

            # T14: HTTP security checks on live preview-worker
            st_origin, _, _ = http_json(
                origin + "/_local/product-radar?action=cards", method="POST",
                headers={"Cookie": cookie, "Origin": "https://evil.example", "Content-Type": "application/json", "x-onelab-workspace-instance": instance},
                body='{"source":"shop","rows":[]}'
            )
            assert st_origin == 403, f"Expected 403 for bad origin, got {st_origin}"

            st_inst, _, _ = http_json(
                origin + "/_local/product-radar?action=cards", method="POST",
                headers={"Cookie": cookie, "Origin": origin, "Content-Type": "application/json", "x-onelab-workspace-instance": "0" * 48},
                body='{"source":"shop","rows":[]}'
            )
            assert st_inst == 412, f"Expected 412 for stale instance, got {st_inst}"

            oversize = '{"source":"shop","rows":[{"title":"' + ("x" * 70000) + '"}]}'
            st_big, _, _ = http_json(
                origin + "/_local/product-radar?action=cards", method="POST",
                headers={"Cookie": cookie, "Origin": origin, "Content-Type": "application/json", "x-onelab-workspace-instance": instance},
                body=oversize
            )
            assert st_big == 400, f"Expected 400 for >64KiB radar body, got {st_big}"

            # Seed a simulated Python verify_required job directly + Chrome 10 IDs via HTTP API (T24)
            with closing(sqlite3.connect(ws_dir / "workspace.sqlite")) as conn:
                conn.execute(
                    "INSERT INTO radar_runs(run_id,mode,status,started_at,finished_at) VALUES ('run-py-1','scan','blocked','2026-12-16T06:00:00Z','2026-12-16T06:00:05Z')"
                )
                conn.execute(
                    "INSERT INTO radar_jobs(job_id,run_id,source,job_kind,sector,adapter,status,reason_code,attempted_at,finished_at) "
                    "VALUES ('job-py-1','run-py-1','shop','discover','pet_accessories','playwright','blocked','verify_required','2026-12-16T06:00:01Z','2026-12-16T06:00:05Z')"
                )
                conn.commit()

            ten_rows = [
                {
                    "url": f"https://shop.tiktok.com/us/pdp/pet-roller-{i}/17329000000000000{i:02d}?utm=drop",
                    "title": f"Pet Hair Roller Model {i}",
                    "price": 19.99,
                    "counter": "2.1K" if i == 9 else (None if i == 8 else str(100 + i))
                }
                for i in range(10)
            ]
            st_cards, _, cards_body = http_json(
                origin + "/_local/product-radar?action=cards", method="POST",
                headers={"Cookie": cookie, "Origin": origin, "Content-Type": "application/json", "x-onelab-workspace-instance": instance},
                body=json.dumps({"source": "shop", "adapter": "chrome_manual", "parserVersion": "radar-cards/2.0.0", "rows": ten_rows})
            )
            assert st_cards == 200, f"Cards POST failed: {st_cards} {cards_body}"
            cards_res = json.loads(cards_body)
            assert cards_res["accepted"] == 10 and cards_res["received"] == 10
            report["t14_http_security"] = {"ok": True, "origin_403": True, "instance_412": True, "oversize_400": True, "accepted_10": True}

            # 3. Chromium E2E UI verification (E04, T24, F02 upload, C03 manual watch import)
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=chromium_path, headless=True)
                context = browser.new_context(viewport={"width": 390, "height": 840})
                page = context.new_page()
                page_errors = []
                page.on("pageerror", lambda e: page_errors.append(str(e)))
                # Redeem a fresh single-use launch link in browser context
                browser_link = renew()
                page.goto(browser_link)
                page.wait_for_url(origin + "/")
                page.goto(origin + "/discovery.html")
                expect(page.locator("#product-radar")).to_be_visible()
                # Check source card separates Python verify_required AND Chrome 10 IDs (T24)
                shop_card = page.locator("#product-radar-sources .radar-source-card").first
                expect(shop_card).to_contain_text("TikTok Shop")
                expect(shop_card).to_contain_text("Chưa xác minh quyền")
                expect(shop_card).to_contain_text("Python/Playwright: cần xác minh")
                expect(shop_card).to_contain_text("Chrome bấm tay: đã lưu (10 ID)")
                # Check "Tăng nhanh" option is hidden in P0
                assert "Tăng nhanh" not in page.locator("#product-radar-filter").inner_text()
                # Check missing counter never shows "0 đã bán" and 2.1K is verbatim
                page.locator("#product-radar-rows details.radar-product summary").first.click()
                rows_text = page.locator("#product-radar-rows").inner_text()
                assert "2.1K đã bán" in rows_text, f"Abbreviated label missing: {rows_text}"
                assert "Chưa có số" in rows_text, f"Missing counter label absent: {rows_text}"
                assert not re.search(r"(?<!\d)0 đã bán", rows_text), f"Fabricated 0 sales found: {rows_text}"

                # Reload and confirm SQLite ID parity (E04)
                page.reload()
                expect(page.locator("#product-radar-sources .radar-source-card").first).to_contain_text("Hôm nay: 10 ID")

                # F02 UI CSV import test: valid -> duplicate -> corrupted scientific ID rejected
                page.locator("#product-radar-import > summary").click()
                valid_csv = tmp_path / "affiliate-ok.csv"
                valid_csv.write_text(
                    "product_id,product_name,period_start,period_end,timezone,units_sold,price,currency\n"
                    "1732066715342246712,ChomChom Roller,2026-12-01,2026-12-07,UTC,45,27.24,USD\n",
                    encoding="utf-8"
                )
                page.locator("#product-radar-import-file").set_input_files(str(valid_csv))
                page.locator("#product-radar-import-go").click()
                expect(page.locator("#product-radar-import-status")).to_contain_text("Đã nhập 1 dòng")

                bad_csv = tmp_path / "affiliate-bad.csv"
                bad_csv.write_text(
                    "product_id,product_name,period_start,period_end,timezone,units_sold,price,currency\n"
                    "1.73207E+18,Corrupt Roller,2026-12-01,2026-12-07,UTC,45,27.24,USD\n",
                    encoding="utf-8"
                )
                page.locator("#product-radar-import-file").set_input_files(str(bad_csv))
                page.locator("#product-radar-import-go").click()
                expect(page.locator("#product-radar-import-status")).to_contain_text("corrupted_scientific_id")
                expect(page.locator("#product-radar-import-status")).to_contain_text("dòng 2")

                # C03 opt-in manual watch import from localStorage
                watch_form = page.locator("#tiktok-shop-watch-form")
                watch_form.locator("[name=listing]").fill("https://shop.tiktok.com/us/pdp/manual-roller/1732555555555555555")
                watch_form.locator("[name=title]").fill("Manual Watch Roller")
                watch_form.locator("[name=sold]").fill("314")
                watch_form.locator("[name=price]").fill("27.24")
                watch_form.locator("button[type=submit]").click()
                expect(page.locator("#tiktok-shop-watch-import-radar")).to_be_visible()
                page.locator("#tiktok-shop-watch-import-radar").click()
                expect(page.locator("#tiktok-shop-watch-status")).to_contain_text("Đã nhập 1 mốc thủ công")

                # Mobile viewport overflow check & zero JS errors
                overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
                assert not overflow, "Horizontal overflow detected at 390px viewport"
                assert not page_errors, f"Unexpected pageerror(s): {page_errors}"
                browser.close()
                report["e04_ui_and_f02_c03"] = {"ok": True, "page_errors": 0, "mobile_overflow": False}
        finally:
            stop_server(proc)

        # 4. Real unpacked Chrome extension load test (D02: onelab-social + onelab-planner coexistence)
        ext_profile = tmp_path / "chrome-ext-profile"
        ws_dir2 = tmp_path / "workspace-ext"
        port2 = free_port()
        origin2 = f"http://127.0.0.1:{port2}"
        proc2, link2, _ = start_local_server(ws_dir2, port2, extra_env={"ONELAB_RADAR_ALLOW_SOURCES": "shop,tiktok"})
        try:
            with sync_playwright() as pw:
                ext_social = str(ROOT / "extensions" / "onelab-social")
                ext_planner = str(ROOT / "extensions" / "onelab-planner")
                launch_kwargs = {
                    "headless": True,
                    "args": [
                        f"--disable-extensions-except={ext_social},{ext_planner}",
                        f"--load-extension={ext_social},{ext_planner}",
                    ]
                }
                if chromium_path:
                    launch_kwargs["executable_path"] = chromium_path
                else:
                    launch_kwargs["channel"] = "chromium"
                ctx = pw.chromium.launch_persistent_context(str(ext_profile), **launch_kwargs)
                try:
                    page = ctx.pages[0] if ctx.pages else ctx.new_page()
                    ext_errors = []
                    page.on("pageerror", lambda e: ext_errors.append(str(e)))
                    page.goto(link2)
                    page.wait_for_url(origin2 + "/")
                    page.goto(origin2 + "/discovery.html")
                    # Wait for bridge.js to announce extension readiness (shows Chrome permissions button since optional host perms not granted yet)
                    expect(page.locator("#product-radar-chrome-perms")).to_be_visible(timeout=8000)
                    # Verify UI source-policy toggle works end-to-end (Direction 1 unlock without env vars)
                    page.locator("#product-radar-sources .radar-source-card").first.get_by_role("button", name="Thu hồi quyền nguồn").click()
                    expect(page.locator("#product-radar-sources .radar-source-card").first).to_contain_text("Đã thu hồi quyền")
                    page.locator("#product-radar-sources .radar-source-card").first.get_by_role("button", name="Xác nhận có quyền nguồn").click()
                    expect(page.locator("#product-radar-sources .radar-source-card").first).to_contain_text("Được phép")
                    expect(page.locator("#product-radar-browser")).to_be_visible()

                    # Drive the full 3-sector Direction 1 chrome-start -> chrome-next -> read-cards.js -> chrome-report cycle
                    cards_js = (ROOT / "extensions" / "onelab-social" / "read-cards.js").read_text("utf-8")
                    sample_html = (ROOT / "test-support" / "radar" / "shop-t02-product-vs-store.html").read_text("utf-8")
                    mock_tab = ctx.new_page()
                    mock_tab.route("**/*", lambda route: route.fulfill(status=200, content_type="text/html; charset=utf-8", body=sample_html) if route.request.url.startswith("https://shop.tiktok.com/us/k/") else route.abort())
                    ws_instance2 = page.evaluate("globalThis.OneLabLocalWorkspace")
                    started = page.evaluate(
                        """async (inst) => {
                            const r = await fetch('/_local/product-radar?action=chrome-start', {
                                method: 'POST', credentials: 'same-origin',
                                headers: {'content-type':'application/json','x-onelab-workspace-instance': inst},
                                body: JSON.stringify({sources:['shop']})
                            });
                            return r.json();
                        }""",
                        ws_instance2,
                    )
                    assert started.get("ok") and started.get("totalJobs") == 3, f"Bad chrome-start: {started}"
                    completed_jobs = 0
                    while True:
                        nxt = page.evaluate(
                            """async ([inst, runId, sessionId]) => {
                                const r = await fetch('/_local/product-radar?action=chrome-next', {
                                    method: 'POST', credentials: 'same-origin',
                                    headers: {'content-type':'application/json','x-onelab-workspace-instance': inst},
                                    body: JSON.stringify({runId, sessionId})
                                });
                                return r.json();
                            }""",
                            [ws_instance2, started["runId"], started["sessionId"]],
                        )
                        if nxt.get("done") or not nxt.get("job"):
                            break
                        job = nxt["job"]
                        mock_tab.goto(job["url"], wait_until="domcontentloaded")
                        extracted = mock_tab.evaluate(cards_js)
                        rep = page.evaluate(
                            """async ([inst, runId, sessionId, jobId, finalUrl, extracted]) => {
                                const r = await fetch('/_local/product-radar?action=chrome-report', {
                                    method: 'POST', credentials: 'same-origin',
                                    headers: {'content-type':'application/json','x-onelab-workspace-instance': inst},
                                    body: JSON.stringify({runId, sessionId, jobId, batchSeq: 0, status: 'saved', finalUrl, parserVersion: extracted.parserVersion, stats: extracted.stats, rows: extracted.rows})
                                });
                                return r.json();
                            }""",
                            [ws_instance2, started["runId"], started["sessionId"], job["jobId"], job["url"], extracted],
                        )
                        assert rep.get("ok") and rep.get("accepted") == 1, f"Bad chrome-report: {rep}"
                        completed_jobs += 1
                    mock_tab.close()
                    assert completed_jobs == 3, f"Expected 3 sectors completed, got {completed_jobs}"
                    page.reload()
                    expect(page.locator("#product-radar-sources .radar-source-card").first).to_contain_text("Chrome 1 chạm: đã lưu (1 ID)")

                    # Verify workspace token is NOT leaked into public DOM attributes/HTML
                    dom_html = page.evaluate("document.documentElement.outerHTML")
                    assert "OneLabLocalWorkspace =" not in dom_html
                    assert not ext_errors, f"Extension page errors: {ext_errors}"
                    report["d02_extension_coexistence"] = {
                        "ok": True, "bridge_ready": True, "planner_coexists": True,
                        "three_sector_chrome_flow": completed_jobs, "page_errors": 0
                    }
                finally:
                    ctx.close()
        finally:
            stop_server(proc2)

    print(json.dumps(report, indent=2, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", default=None)
    args = parser.parse_args()
    run_qa(args.chromium)


if __name__ == "__main__":
    main()

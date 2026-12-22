"""End-to-end QA for Daily Autopilot ("Tìm sản phẩm hôm nay") + Muse writeback + Trends re-score + Organic Brief handoff.
Runs against a disposable ONELAB_LOCAL_DATA_DIR and ephemeral loopback port — never touches live workspace.sqlite.
"""
import json
import datetime
import shutil
import os
import re
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def build_trends_csv(term):
    lines = ["Category: All categories", "", f"Week,{term}: (United States)"]
    start = datetime.datetime.now(datetime.timezone.utc).date() - datetime.timedelta(weeks=48)
    for i in range(48):
        d = (start + datetime.timedelta(days=7 * i)).isoformat()
        val = 74 if i >= 44 else 40
        lines.append(f"{d},{val}")
    return "\n".join(lines)


def start_server(data_dir, port):
    env = os.environ.copy()
    env["ONELAB_LOCAL_DATA_DIR"] = str(data_dir)
    proc = subprocess.Popen(
        ["node", str(ROOT / "scripts" / "preview-worker.mjs"), "--persistent", "--port", str(port)],
        cwd=str(ROOT),
        env=env,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
    )
    launch_url = None
    deadline = time.time() + 20
    while time.time() < deadline:
        line = proc.stdout.readline()
        if not line:
            if proc.poll() is not None:
                raise RuntimeError("Server exited early: " + proc.stderr.read())
            time.sleep(0.1)
            continue
        m = re.search(r"(http://127\.0\.0\.1:\d+/_local/open#\S+)", line)
        if m:
            launch_url = m.group(1)
            break
    if not launch_url:
        proc.kill()
        raise RuntimeError("Timed out waiting for launch URL")
    return proc, launch_url


def main():
    with tempfile.TemporaryDirectory(prefix="onelab-qa-autopilot-") as tmp:
        data_dir = Path(tmp)
        port = free_port()
        origin = f"http://127.0.0.1:{port}"
        proc, launch_url = start_server(data_dir, port)
        try:
            # 1. HTTP security check: unauthenticated / cross-origin POST rejected before handler runs
            req = urllib.request.Request(
                origin + "/_local/autopilot?action=run",
                data=b"{}",
                method="POST",
                headers={"Content-Type": "application/json", "Origin": "https://evil.example"},
            )
            try:
                urllib.request.urlopen(req, timeout=5)
                raise AssertionError("Cross-origin unauthenticated POST should have been rejected")
            except urllib.error.HTTPError as exc:
                assert exc.code in (401, 403), f"Expected 401/403, got {exc.code}"

            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True, executable_path=shutil.which("chromium"))
                ctx = browser.new_context(viewport={"width": 1280, "height": 900})
                page = ctx.new_page()
                errors = []
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

                # Redeem one-time local session token
                page.goto(launch_url, wait_until="networkidle")
                page.goto(origin + "/discovery.html", wait_until="networkidle")

                section = page.locator("#autopilot-today")
                section.wait_for(state="visible", timeout=10000)

                # Deterministic offline input unless the optional live scan is explicitly selected.
                date = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
                live = "--live" in sys.argv
                if live:
                    page.select_option("#autopilot-planner-cap", "0")
                    page.click("#autopilot-run")
                else:
                    page.click("#autopilot-example")
                    page.locator("#autopilot-study .gap-problem").first.wait_for(state="visible")
                    assert page.locator("#autopilot-study a[href*='walmart.com']").count() == 1
                    section.locator(".gap-start summary").click()
                    data = {"segment": "Small US kitchens", "problem": "Lids slide", "keyword": "drawer lid clips",
                            "note": "Tray shifts", "url": "https://example.org/pains/0", "date": date}
                    for k, v in data.items():
                        section.locator(f'#autopilot-need-fields [name="{k}"]').fill(v)
                    page.click("#autopilot-create-needs")
                page.locator(".ap-card").first.wait_for(state="visible", timeout=45000)
                card_count = page.locator(".ap-card").count()
                assert card_count >= (3 if live else 1), f"Missing product cards: {card_count}"

                first_card = page.locator(".ap-card").first
                cand_key = first_card.get_attribute("data-candidate-key")
                assert cand_key, "Missing data-candidate-key on first card"
                score_before = int(first_card.locator(".ap-score-num").inner_text().strip())

                # Simulate Muse Spark writing deep marketing insight back into OneLab SQLite via API
                ws_instance = page.evaluate("() => globalThis.OneLabLocalWorkspace")
                save_result = page.evaluate(
                    """async ({candKey, ws}) => {
                        const r = await fetch('/_local/autopilot?action=save-insight', {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json', 'x-onelab-workspace-instance': ws},
                            body: JSON.stringify({
                                candidateKey: candKey,
                                insight: {
                                    agentName: 'Muse Spark',
                                    executiveTake: 'Hook mở ngăn kéo rơi nắp gây đồng cảm ngay trong 2 giây đầu.',
                                    painAngle: 'Khách Mỹ ghét nhất cảnh mở tủ nhựa bị sập chồng nắp.',
                                    hooks: ['Stop losing lids in your kitchen cabinet.']
                                }
                            })
                        });
                        return {status: r.status, body: await r.json()};
                    }""",
                    {"candKey": cand_key, "ws": ws_instance},
                )
                assert save_result["status"] == 200 and save_result["body"]["ok"], f"save-insight failed: {save_result}"

                # Reload Discovery and verify Muse Spark card renders from SQLite
                page.reload(wait_until="networkidle")
                page.locator(".ap-muse-box").first.wait_for(state="visible", timeout=10000)
                assert "Muse Spark" in page.locator(".ap-muse-box").first.inner_text()

                # Attach Google Trends 12m CSV + $29 retail price directly inside the card drawer
                target_card = page.locator(f'.ap-card[data-candidate-key="{cand_key}"]')
                target_card.locator(".ap-trends-drawer summary").click()
                csv_file = data_dir / "trends.csv"
                csv_file.write_text(build_trends_csv(cand_key), encoding="utf-8")
                target_card.locator('.ap-trends-inputs input[type="file"]').set_input_files(str(csv_file))
                target_card.locator('.ap-trends-inputs input[type="number"]').fill("29")
                target_card.locator('.ap-trends-inputs button:has-text("Chấm lại điểm")').click()

                page.wait_for_function(
                    """({key, before}) => {
                        const el = document.querySelector(`.ap-card[data-candidate-key="${key}"] .ap-score-num`);
                        return el && Number(el.textContent.trim()) > before;
                    }""",
                    arg={"key": cand_key, "before": score_before},
                    timeout=10000,
                )
                score_after = int(page.locator(f'.ap-card[data-candidate-key="{cand_key}"] .ap-score-num').inner_text().strip())
                assert score_after >= score_before + 15, f"Expected score jump >=15, got {score_before} -> {score_after}"

                # Strong trend evidence alone must not unlock actions.
                assert target_card.locator('button:has-text("Tạo Hồ sơ cơ hội")').is_disabled()
                assert target_card.locator('button:has-text("Lập Organic Brief")').is_disabled()
                review = json.loads(subprocess.check_output(
                    ["node", "--input-type=module", "-e",
                     "import {marketReview} from './test-support/gap-fixture.mjs'; console.log(JSON.stringify(marketReview(process.argv[1])))", date],
                    cwd=ROOT, text=True))
                drawer = target_card.locator(".gap-drawer")
                drawer.locator("summary").click()
                def fill_fields(container, values):
                    for key, val in values.items():
                        el = container.locator(f'[name="{key}"]')
                        if key in ["risk", "supply", "edge", "site", "match"]:
                            el.select_option(str(val))
                        else:
                            el.fill(str(val))
                fill_fields(drawer.locator("form > .gap-fields"), {k:v for k,v in review.items() if not isinstance(v, list)})
                for idx, kind in enumerate(["complaints", "comparisons", "quotes"]):
                    rows = drawer.locator(".gap-rows").nth(idx)
                    for j, record in enumerate(review[kind]):
                        if rows.locator(".gap-row").count() <= j:
                            drawer.get_by_text("+ Thêm dòng", exact=True).nth(idx).click()
                        fill_fields(rows.locator(".gap-row").nth(j), record)
                drawer.get_by_text("Lưu và đánh giá lại", exact=True).click()
                target_card.locator(".gap-eligible").first.wait_for(state="visible", timeout=10000)
                assert target_card.locator('button:has-text("Lập Organic Brief")').is_enabled()
                page.reload(wait_until="networkidle")
                target_card.locator(".gap-eligible").first.wait_for(state="visible", timeout=10000)

                # Test 1-click "Tạo Hồ sơ cơ hội"
                target_card = page.locator(f'.ap-card[data-candidate-key="{cand_key}"]')
                target_card.locator('button:has-text("Tạo Hồ sơ cơ hội")').click()
                target_card.locator('button:has-text("Mở Hồ sơ cơ hội")').wait_for(state="visible", timeout=10000)

                # Test 1-click "Lập Organic Brief" handoff popup
                with ctx.expect_page(timeout=10000) as popup_info:
                    target_card.locator('button:has-text("Lập Organic Brief")').click()
                brief_page = popup_info.value
                brief_page.wait_for_load_state("networkidle")
                assert "organic-brief.html" in brief_page.url
                primary_val = brief_page.locator("#ob-primary").input_value()
                assert primary_val == cand_key, f"Expected pre-filled primary '{cand_key}', got '{primary_val}'"
                brief_page.close()

                # Mobile 390px overflow check with the whole evidence form open.
                target_card.locator(".gap-drawer summary").click()
                page.set_viewport_size({"width": 390, "height": 844})
                page.wait_for_timeout(300)
                overflow = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
                assert overflow <= 2, f"Horizontal overflow on 390px mobile: {overflow}px"
                assert not errors, f"Console/page errors detected: {errors}"

                browser.close()

            print(
                json.dumps(
                    {
                        "ok": True,
                        "cards": card_count,
                        "candidate": cand_key,
                        "score_before": score_before,
                        "score_after": score_after,
                        "mobile_overflow_px": overflow,
                    },
                    ensure_ascii=False,
                )
            )
        finally:
            try:
                proc.stdin.write("q\n")
                proc.stdin.flush()
                proc.wait(timeout=5)
            except Exception:
                proc.kill()


if __name__ == "__main__":
    main()

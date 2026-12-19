"""Developer acceptance test. Run against the loopback harness, never a live store."""
import argparse
import csv
from datetime import datetime, timezone, timedelta
from io import StringIO
import json
import os
from pathlib import Path
import tempfile
from urllib.parse import urlsplit
from uuid import uuid4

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
    page.get_by_role("button",name="Bàn điều hành",exact=True).click()
    expect(page.locator("#board-case-rows")).to_contain_text("Chưa có hồ sơ cơ hội")
    expect(page.locator("#content")).to_contain_text("Chưa có SKU")
    page.get_by_role("button",name="Bắt đầu",exact=True).click()
    page.get_by_role("link", name="Keyword Lab", exact=True).click()
    expect(page.locator("h1")).to_have_text("Tìm kiếm & phân tích keyword")
    expect(page.locator("#kw-cap")).to_contain_text("chưa kết nối")
    expect(page.locator("#kw-run")).to_be_disabled()
    batch_calls=[]
    def block_batch_query(route):
        batch_calls.append(route.request.url)
        route.abort()
    ctx.route("**/api/research/query",block_batch_query)
    read_on=datetime.now(timezone.utc).date()
    month=read_on.replace(day=1)-timedelta(days=1)
    axis=[{"2":{"1":month.year,"2":month.month}}]
    table={"1":{"3":{"1":0}},"2":{"1":[{"1":"slim towel rack","1000":0,"1021":[0]},
        {"1":"small towel bar"}]},"3":{"2":axis}}
    chart={"1":{"3":{"1":0}},"2":{"2":axis}}
    captured=(")]}'\n"+json.dumps({"2":[json.dumps(table),json.dumps(chart)]})).encode()
    page.locator("#kw-import").select_option("planner_batch_response")
    page.locator("#kw-file").set_input_files({"name":"planner-response.txt","mimeType":"text/plain","buffer":captured})
    page.locator("#kw-batch-seed").fill("slim towel rack")
    page.locator("#kw-batch-date").fill(read_on.isoformat())
    paste_response=page.locator("#kw-batch-response")
    paste_response.fill(captured.decode())
    expect(page.locator("#kw-file")).to_have_value("")
    page.locator("#kw-load").click()
    expect(page.locator("#kw-notice")).to_contain_text("xác nhận phạm vi")
    page.locator("#kw-batch-scope").check()
    page.locator("#kw-load").click()
    expect(page.locator("#kw-table")).to_contain_text("slim towel rack")
    expect(paste_response).to_have_value("")
    expect(page.locator("#kw-table tr").filter(has_text="slim towel rack")).to_contain_text(month.isoformat()[:7]+": 0")
    expect(page.locator("#kw-table tr").filter(has_text="small towel bar")).to_contain_text("—")
    expect(page.locator("#kw-limit")).to_contain_text("phạm vi và ngày đọc do người nhập xác nhận")
    paste_response.fill("curl https://example.invalid/")
    page.locator("#kw-file").set_input_files({"name":"planner-response.txt","mimeType":"text/plain","buffer":captured})
    expect(paste_response).to_have_value("")
    page.locator("#kw-load").click()
    expect(page.locator("#kw-notice")).to_contain_text("Đã đọc 2 dòng trên thiết bị")
    with page.expect_popup() as opened_batch_draft:
        page.get_by_role("button",name="Mở hồ sơ nháp cho slim towel rack trong tab mới").click()
    batch_draft=opened_batch_draft.value
    expect(batch_draft.locator("#op-planner-details")).to_contain_text("Phạm vi do người nhập báo cáo Batch xác nhận")
    batch_draft.close()
    with page.expect_popup() as opened_batch_discovery:
        page.locator("#kw-discovery").click()
    batch_discovery=opened_batch_discovery.value
    batch_card=batch_discovery.locator(".disc-card").filter(has_text="towel rack").first
    batch_card.get_by_role("button",name="Chọn để kiểm chứng").click()
    batch_discovery.locator("#discovery-keyword-details > summary").click()
    expect(batch_discovery.locator("#discovery-keyword-rows")).to_contain_text("Phạm vi do người nhập báo cáo Batch xác nhận")
    batch_discovery.close()
    assert batch_calls==[]
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    ctx.unroute("**/api/research/query",block_batch_query)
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
    with ctx.expect_page() as opened:
        page.locator("#send-experiment").click()
    workspace=opened.value
    workspace.on("pageerror", lambda error: failures.append(str(error)))
    expect(workspace.locator(".creative-inbox")).to_contain_text("Kế hoạch 12 clip đang chờ")
    expect(page.locator("#step2")).to_be_visible()
    workspace.get_by_role("button",name="Tạo SKU để xem trước").click()
    workspace.locator('#editor [name="name"]').fill("QA charm kit")
    workspace.locator('#editor [name="sku"]').fill("QA-CLIPS")
    workspace.locator("#editor button.primary").click()
    workspace.get_by_role("button",name="Xem trước cho QA-CLIPS").click()
    expect(workspace.locator("#editor tbody tr")).to_have_count(12)
    expect(workspace.locator("#editor")).to_contain_text("12 clip có thể điền")
    workspace.get_by_role('checkbox',name='Điền clip a3h2v2',exact=True).uncheck()
    expect(workspace.locator('#editor tbody tr').filter(has_text='a3h2v2')).to_contain_text('Để sau')
    workspace.get_by_role("button",name="Điền 11 clip nháp").click()
    expect(workspace.locator('#sync')).to_contain_text('Đã lưu')
    partial_plan=workspace.request.get(args.base+'api/workspace').json()['state']['products'][0]['posts']
    assert not next(clip for clip in partial_plan if clip['id']=='a3h2v2')['hook']
    workspace.reload()
    expect(workspace.locator('.creative-inbox')).to_be_visible()
    workspace.get_by_role('button',name='Xem trước cho QA-CLIPS').click()
    expect(workspace.get_by_role('checkbox',name='Điền clip a3h2v2',exact=True)).to_be_checked()
    expect(workspace.locator('#editor tbody input[type="checkbox"]')).to_have_count(1)
    workspace.get_by_role('button',name='Điền 1 clip nháp',exact=True).click()
    expect(workspace.locator(".post")).to_have_count(12)
    expect(workspace.locator(".post").first).to_contain_text("a1h1v1")
    expect(workspace.locator(".post").first).to_contain_text("Bằng chứng cần có")
    expect(workspace.locator("#sync")).to_contain_text("Đã lưu")
    workspace.reload()
    expect(workspace.locator(".post").first).to_contain_text("Truy vấn trong kế hoạch")
    expect(workspace.locator(".creative-inbox")).to_have_count(0)
    with workspace.expect_file_chooser() as picker:
        workspace.locator('[data-action="importCreative"]').click()
    picker.value.set_files(clip_file)
    expect(workspace.locator("#editor")).to_contain_text("0 clip có thể điền")
    expect(workspace.locator("#editor tbody td").filter(has_text="Đã có cùng nội dung")).to_have_count(12)
    workspace.get_by_role("button",name="Đóng",exact=True).click()
    workspace.get_by_role("button",name="Bỏ kế hoạch đang chờ").click()
    assert workspace.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    # A channel total and its clip breakdown share one scope and must count only once.
    workspace.locator('[data-action="menu"]').click()
    workspace.locator('#sidebar [data-id="chart"]').click()
    columns="date channel medium creative sessions cart checkout orders customers refundOrders revenue refunds cost content spend".split()
    today=datetime.now().astimezone().date().isoformat()
    total=[today,"tiktok","organic","total",100,15,10,6,5,1,240,40,96,12,0]
    clip=[today,"tiktok","organic","a1h1v1",60,9,7,4,3,1,160,40,64,7,0]
    def load_metrics(rows):
        raw=StringIO(newline="")
        csv.writer(raw).writerows([columns,*rows])
        with workspace.expect_file_chooser() as chooser:
            workspace.locator('[data-action="importMetrics"]').click()
        chooser.value.set_files({"name":"qa-metrics.csv","mimeType":"text/csv","buffer":raw.getvalue().encode("utf-8")})
    load_metrics([total,clip])
    expect(workspace.locator("#editor")).to_contain_text("2 dòng mới")
    expect(workspace.locator("#editor")).to_contain_text("Còn phần chưa có chi tiết")
    clip_preview=workspace.locator("#editor section").filter(has_text="Đối chiếu đơn organic theo clip")
    expect(clip_preview.get_by_role("row").filter(has_text="a1h1v1")).to_contain_text("Clip chưa đăng")
    expect(clip_preview).to_contain_text("Cần kiểm tra")
    workspace.get_by_role("button",name="Lưu báo cáo").click()
    expect(workspace.locator(".kpis .kpi strong").first).to_have_text("100")
    expect(workspace.locator(".kpis .kpi strong").nth(1)).to_have_text("6")
    expect(workspace.locator("#sync")).to_contain_text("Đã lưu")
    revision=workspace.request.get(args.base+"api/workspace").json()["revision"]
    clip_issues=workspace.locator(".organic-clip-issues")
    expect(clip_issues).to_contain_text("Clip chưa đăng hoặc thiếu ngày, nội dung hay link bài đăng")
    clip_issues.get_by_role("button",name="Kiểm tra clip",exact=True).click()
    expect(workspace.locator("#editor").get_by_role("heading",name="Clip a1h1v1",exact=True)).to_be_visible()
    workspace.locator("#editor").get_by_role("button",name="Đóng",exact=True).click()
    workspace.get_by_role("button",name="Xem dòng chi tiết",exact=True).click()
    scope_review=workspace.locator("#editor")
    expect(scope_review.get_by_role("heading",name="Đối soát chi tiết")).to_be_visible()
    expect(scope_review.get_by_role("row",name="Phiên 100 60 −40",exact=True)).to_be_visible()
    expect(scope_review.get_by_role("row").filter(has_text="a1h1v1")).to_contain_text("160")
    expect(scope_review.get_by_role("row").filter(has_text="a1h1v1")).to_contain_text("Clip chưa đăng")
    scope_review.get_by_role("button",name="Đóng",exact=True).click()

    load_metrics([total,clip])
    expect(workspace.locator("#editor")).to_contain_text("2 giữ nguyên")
    expect(clip_preview).to_have_count(0)
    expect(workspace.get_by_role("button",name="Lưu báo cáo")).to_have_count(0)
    workspace.get_by_role("button",name="Đóng",exact=True).click()
    assert workspace.request.get(args.base+"api/workspace").json()["revision"]==revision

    clip[4]=101
    extra_scope=[today,'reels','paid','unknown',30,2,1,1,1,0,30,0,9,0,5]
    duplicate_scope=[today,'youtube','organic','unknown',30,2,1,1,1,0,30,0,9,0,0]
    load_metrics([clip,extra_scope,duplicate_scope,duplicate_scope,[today,'bad']])
    errors=workspace.locator('#metric-import-errors')
    expect(errors.get_by_role('heading')).to_have_text('3 dòng CSV cần sửa')
    expect(errors.locator('tbody tr').first).to_contain_text('Trùng ngày/kênh/loại/clip')
    expect(errors.locator('tbody tr').last).to_contain_text('Sai số cột')
    expect(workspace.get_by_role('button',name='Lưu báo cáo')).to_be_disabled()
    with workspace.expect_download() as metric_errors_download:
        errors.get_by_role('button',name='Tải CSV danh sách lỗi',exact=True).click()
    metric_errors_path=Path(scratch)/'metric-errors.csv'
    metric_errors_download.value.save_as(metric_errors_path)
    with metric_errors_path.open(encoding='utf-8-sig',newline='') as errors_file:
        assert [row['Dòng trong tệp'] for row in csv.DictReader(errors_file)]==['4','5','6']
    metric_picker=workspace.locator('#metric-import-picker')
    metric_picker.get_by_role('button',name='Chọn tất cả',exact=True).click()
    expect(workspace.locator("#editor")).to_contain_text("Phiên 60 → 101")
    expect(workspace.locator("#editor")).to_contain_text("Chi tiết vượt tổng")
    expect(clip_preview).to_contain_text("Vẫn cần kiểm tra")
    metric_picker.get_by_role('button',name='Bỏ chọn tất cả',exact=True).click()
    expect(workspace.get_by_role('button',name='Lưu báo cáo')).to_be_disabled()
    expect(workspace.locator('#metric-import-impact')).not_to_contain_text('Chi tiết vượt tổng')
    metric_picker.get_by_role('searchbox').fill('a1h1v1')
    expect(metric_picker.locator('tbody tr')).to_have_count(1)
    metric_picker.get_by_role('checkbox',name='a1h1v1',exact=False).check()
    expect(metric_picker.get_by_role('status').first).to_contain_text('1/2')
    expect(workspace.locator('#metric-import-impact')).to_contain_text('Chi tiết vượt tổng')
    workspace.get_by_role("button",name="Lưu báo cáo").click()
    expect(workspace.locator(".kpis .kpi strong").first).to_have_text("100")
    expect(workspace.locator("#content").get_by_text("Chi tiết vượt tổng",exact=True)).to_be_visible()
    expect(workspace.locator('#sync')).to_contain_text('Đã lưu')
    saved_metrics=workspace.request.get(args.base+'api/workspace').json()['state']['products'][0]['metrics']
    assert not any(row['channel'] in ('reels','youtube') for row in saved_metrics)
    metric_filters=workspace.locator(".tools.filter")
    metric_filters.get_by_role("button",name="Organic",exact=True).click()
    workspace.get_by_role("button",name="Xem dòng chi tiết",exact=True).click()
    expect(scope_review.get_by_role("row",name="Phiên 100 101 +1",exact=True)).to_be_visible()
    scope_review.get_by_role("button",name="Sửa a1h1v1",exact=True).click()
    expect(scope_review.locator('[name="sessions"]')).to_have_value("101")
    scope_review.locator('[name="sessions"]').fill("102")
    scope_review.get_by_role("button",name="Quay lại đối soát",exact=True).click()
    expect(scope_review.get_by_role("row",name="Phiên 100 101 +1",exact=True)).to_be_visible()
    scope_review.get_by_role("button",name="Sửa a1h1v1",exact=True).click()
    scope_review.locator('[name="sessions"]').fill("103")
    scope_review.get_by_role("button",name="Lưu",exact=True).click()
    expect(scope_review.get_by_role("heading",name="Đối soát chi tiết")).to_be_focused()
    expect(scope_review.get_by_role("row",name="Phiên 100 103 +3",exact=True)).to_be_visible()
    scope_review.get_by_role("button",name="Đóng",exact=True).click()
    expect(metric_filters.get_by_role("button",name="Organic",exact=True)).to_have_class("primary")
    workspace.get_by_role("button",name="Sửa tổng").click()
    workspace.locator('#editor [name="sessions"]').fill("110")
    workspace.locator("#editor button.primary").click()
    expect(workspace.locator(".kpis .kpi strong").first).to_have_text("110")
    expect(metric_filters.get_by_role("button",name="Organic",exact=True)).to_have_class("primary")
    expect(workspace.locator("#content").get_by_text("Chi tiết vượt tổng",exact=True)).to_have_count(0)
    assert workspace.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    # Two stale browser tabs can merge independent changes and choose conflicting values.
    expect(workspace.locator("#sync")).to_contain_text("Đã lưu")
    workspace.goto(args.base+"#search")
    peer=ctx.new_page()
    peer.on("pageerror", lambda error: failures.append(str(error)))
    peer.goto(args.base+"#search")
    def edit_product(tab,key,value):
        tab.locator('[data-action="product"]').click()
        tab.locator(f'#editor [name="{key}"]').fill(value)
        tab.locator("#editor button.primary").click()
    def open_merge(tab):
        tab.get_by_role("button",name="So sánh và hợp nhất").click()
        expect(tab.locator("#editor h2")).to_have_text("Hợp nhất workspace")
    def synced_product():
        return peer.request.get(args.base+"api/workspace").json()["state"]["products"][0]

    expect(peer.locator("#sync")).to_contain_text("Đã lưu")
    edit_product(workspace,"buyer","Buyer segment from the first tab")
    expect(workspace.locator("#sync")).to_contain_text("Đã lưu")
    edit_product(peer,"difference","Product distinction from the second tab")
    open_merge(peer)
    expect(peer.locator("#editor")).to_contain_text("Các thay đổi độc lập có thể ghép")
    peer.get_by_role("button",name="Xác nhận hợp nhất").click()
    expect(peer.locator("#sync")).to_contain_text("Đã lưu")
    merged=synced_product()
    assert merged["buyer"]=="Buyer segment from the first tab"
    assert merged["difference"]=="Product distinction from the second tab"

    workspace.reload()
    expect(workspace.locator("#sync")).to_contain_text("Đã lưu")
    edit_product(workspace,"buyer","Conflicting buyer from server")
    expect(workspace.locator("#sync")).to_contain_text("Đã lưu")
    edit_product(peer,"buyer","Conflicting buyer from my tab")
    open_merge(peer)
    choice=peer.locator("[data-merge-choice]")
    expect(choice).to_have_count(1)
    expect(peer.locator("#editor")).to_contain_text("Conflicting buyer from server")
    expect(peer.locator("#editor")).to_contain_text("Conflicting buyer from my tab")
    choice.select_option("mine")
    edit_product(workspace,"query","A newer keyword saved during review")
    expect(workspace.locator("#sync")).to_contain_text("Đã lưu")
    peer.get_by_role("button",name="Xác nhận hợp nhất").click()
    open_merge(peer)
    expect(peer.locator("#editor")).to_contain_text("Các thay đổi độc lập có thể ghép")
    peer.get_by_role("button",name="Xác nhận hợp nhất").click()
    expect(peer.locator("#sync")).to_contain_text("Đã lưu")
    merged=synced_product()
    assert merged["buyer"]=="Conflicting buyer from my tab"
    assert merged["query"]=="A newer keyword saved during review"
    assert len(merged["metrics"])==2 and len(merged["posts"])==12
    assert peer.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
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

    dossier=ctx.new_page()
    dossier.on("pageerror", lambda error: failures.append(str(error)))
    dossier.goto(args.base+"opportunity.html")
    dossier.locator("#op-new").click()
    for name,value in {
        "title":"Slim towel rack", "segment":"Renters with narrow bathroom doors", "keyword":"slim door towel rack",
        "problem":"A thick bracket can keep the door from closing", "alternative":"Wall hooks",
        "hypothesis":"Test a thinner bracket", "protocol":"Close the door ten times with two wet towels",
        "metric":"Blocked closures", "unit":"closures", "target":"0",
    }.items():
        dossier.locator(f'[data-field="{name}"]').fill(value)
    dossier.locator('[data-field="planDate"]').fill(datetime.now(timezone.utc).date().isoformat())
    expect(dossier.locator("#op-marketing")).to_be_hidden()
    expect(dossier.locator("#op-workspace")).to_be_hidden()
    dossier.locator("#op-observation-add").click()
    dossier.locator('#op-observations [data-key="kind"]').select_option("pain")
    dossier.locator('#op-observations [data-key="url"]').fill("https://example.org/door-closings")
    dossier.locator('#op-observations [data-key="note"]').fill("Fixture users report blocked door closures")
    dossier.locator("#op-save").click()
    expect(dossier.locator("#op-marketing")).to_be_visible()
    expect(dossier.locator("#op-workspace")).to_be_visible()
    original=dossier.url
    first=dossier.locator("#op-marketing").get_attribute("href")
    first_workspace=dossier.locator("#op-workspace").get_attribute("href")
    dossier.locator("#op-marketing").click()
    expect(dossier.locator("#opportunity-context")).to_contain_text("Slim towel rack · bản 1")
    expect(dossier.locator('[name="audience"]')).to_have_value("Renters with narrow bathroom doors")
    expect(dossier.locator('[name="mechanism"]')).to_have_value("Test a thinner bracket")
    expect(dossier.locator('[name="proof"]')).to_have_value("")
    expect(dossier.locator("#verified")).not_to_be_checked()
    dossier.locator("#opportunity-context summary").click()
    expect(dossier.locator("#opportunity-context")).to_contain_text("Tối đa 0 closures")
    with dossier.expect_download() as saved_plan:
        dossier.locator("#save").click()
    plan_file=Path(scratch)/"opportunity-plan.json"
    saved_plan.value.save_as(plan_file)
    plan=json.loads(plan_file.read_text(encoding="utf-8"))
    assert plan["sourceOpportunity"]["revision"]==1
    assert plan["sourceOpportunity"]["test"]["result"] is None
    dossier.get_by_role("link",name="Mở hồ sơ gốc").click()
    dossier.wait_for_url(original)
    expect(dossier.locator('[data-field="title"]')).to_have_value("Slim towel rack")
    dossier.locator('[data-field="title"]').fill("Slim towel rack V2")
    expect(dossier.locator("#op-marketing")).to_be_hidden()
    expect(dossier.locator("#op-workspace")).to_be_hidden()
    dossier.locator("#op-measurement summary").click()
    for name,value in {
        "quoteLabel":"Fixture Studio", "supplierSku":"V2-BRACKET", "variantSpec":"One 4 mm bracket",
        "quoteDate":today, "days":"6", "resultDate":today, "observed":"0",
        "observedNote":"Ten closures with two towels",
    }.items():
        dossier.locator(f'[data-field="{name}"]').fill(value)
    for name,value in {"zip":"10001", "unitPrice":"6.75", "orderShip":"4.50", "importCost":"0.25", "proof":"Fixture quote"}.items():
        dossier.locator(f'[data-cost="{name}"]').fill(value)
    dossier.locator("#op-supplier-request").click()
    request=dossier.locator("#supplier-request")
    expect(request.locator('[name="product"]')).to_have_value("slim door towel rack")
    expect(request.locator('[name="specification"]')).to_have_value("One 4 mm bracket")
    expect(request.locator('[name="zip"]')).to_have_value("10001")
    assert request.evaluate("dialog => dialog.scrollWidth <= dialog.clientWidth && dialog.getBoundingClientRect().width <= innerWidth")
    generate=request.locator('button[type="submit"]')
    copy_request=request.locator("[data-copy]")
    generate.click()
    expect(copy_request).to_be_enabled()
    request.locator('[name="zip"]').fill("02108")
    expect(copy_request).to_be_disabled()
    generate.click()
    draft_request=request.locator('[name="draft"]')
    text=draft_request.input_value()
    assert "Exact specification: One 4 mm bracket\nDestination: US ZIP 02108" in text
    assert "V2-BRACKET" not in text and "Fixture Studio" not in text and "6.75" not in text
    dossier.evaluate("""Object.defineProperty(navigator.clipboard, 'writeText', {
        configurable: true, value: async text => { window.copiedSupplierRequest = text; }
    })""")
    draft_request.fill(text+"\nPlease reply with a PDF quote.")
    copy_request.click()
    assert dossier.evaluate("window.copiedSupplierRequest")==draft_request.input_value()
    dossier.evaluate("delete navigator.clipboard.writeText; delete window.copiedSupplierRequest")
    dossier.keyboard.press("Escape")
    expect(request).to_have_count(0)
    expect(dossier.locator("#op-supplier-request")).to_be_focused()
    expect(dossier.locator('[data-cost="zip"]')).to_have_value("10001")
    dossier.locator('[data-cost="confirmed"]').check()
    dossier.locator("#op-bind-measurement").check()
    dossier.locator("#op-supplier-compare > summary").click()
    dossier.locator("#op-supplier-add").click()
    alternate=dossier.locator("#op-supplier-quotes > details")
    expect(alternate.locator('[data-key="zip"]')).to_have_value("10001")
    expect(alternate.locator('[data-key="variantSpec"]')).to_have_value("One 4 mm bracket")
    for name,value in {"quoteLabel":"Second Fixture Studio", "supplierSku":"SECOND-BRACKET", "quoteDate":today,
        "unitPrice":"5", "orderShip":"3.25", "importCost":"0", "days":"9", "minOrder":"1",
        "proof":"One unit with shipping", "terms":"Replacement for defects"}.items():
        alternate.locator(f'[data-key="{name}"]').fill(value)
    alternate.locator('[data-key="confirmed"]').check()
    expect(alternate.locator(".op-supplier-summary")).to_contain_text("Thấp hơn")
    expect(alternate.locator(".op-supplier-summary")).to_contain_text("chậm hơn 3 ngày")
    alternate.locator('[data-key="zip"]').fill("02108")
    expect(alternate.locator('[data-key="confirmed"]')).not_to_be_checked()
    expect(alternate.locator(".op-supplier-summary")).to_contain_text("Cần cùng cấu hình và ZIP")
    alternate.locator('[data-key="zip"]').fill("10001")
    alternate.locator('[data-key="confirmed"]').check()
    expect(dossier.locator('[data-cost="confirmed"]')).to_be_checked()
    expect(dossier.locator("#op-bind-measurement")).to_be_checked()
    dossier.locator("#op-save").click()
    expect(dossier.locator("#op-marketing")).to_have_attribute("href",first.replace("revision=1","revision=2"))
    quote_id=urlsplit(dossier.url).fragment.removeprefix("case=")
    quote_record=dossier.request.get(args.base+"api/opportunities/"+quote_id).json()
    assert quote_record["data"]["supplierQuotes"][0]["importCost"]==0
    assert quote_record["assessment"]["offer"]["landedUsd"]==11.5
    expect(dossier.locator("#op-supplier-quotes > details > summary")).to_contain_text("Second Fixture Studio")
    second_workspace=dossier.locator("#op-workspace").get_attribute("href")
    dossier.goto(args.base+first.removeprefix("./"))
    expect(dossier.locator("#alert")).to_contain_text("Hồ sơ đã sang phiên bản khác")
    expect(dossier.locator("#opportunity-context")).to_be_hidden()
    expect(dossier.locator("#opportunity-reopen")).to_be_visible()
    assert dossier.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    # Only the accepted source revision creates a candidate, and its observations stay as leads.
    dossier.goto(args.base+first_workspace.removeprefix("./"))
    dossier.get_by_role("button",name="Xem trước SKU",exact=True).click()
    expect(dossier.locator("#toast")).to_contain_text("Hồ sơ đã sang phiên bản khác")
    expect(dossier.locator("#modal")).to_be_hidden()
    baseline=dossier.request.get(args.base+"api/workspace").json()
    dossier.goto(args.base+second_workspace.removeprefix("./"))
    dossier.get_by_role("button",name="Xem trước SKU",exact=True).click()
    expect(dossier.locator('#editor [name="name"]')).to_have_value("Slim towel rack V2")
    expect(dossier.locator('#editor [name="query"]')).to_have_value("slim door towel rack")
    expect(dossier.locator('#editor [name="buyer"]')).to_have_value("Renters with narrow bathroom doors")
    expect(dossier.locator('#editor [name="difference"]')).to_have_value("Test a thinner bracket")
    dossier.locator(".intake-summary summary").click()
    expect(dossier.locator(".intake-summary")).to_contain_text("$11.50 / đơn")
    expect(dossier.locator(".intake-summary")).to_contain_text("Đạt · 0 closures")
    dossier.locator('#editor [name="copyQuote"]').check()
    dossier.locator('#editor [name="opportunity-quote-2-comparison-1"]').check()
    dossier.locator('#editor [name="sku"]').fill("QA-CLIPS")
    dossier.get_by_role("button",name="Tạo SKU ứng viên").click()
    expect(dossier.locator("#err")).to_have_text("SKU đã tồn tại.")
    assert dossier.request.get(args.base+"api/workspace").json()["revision"]==baseline["revision"]
    dossier.locator('#editor [name="sku"]').fill("QA-RACK")
    dossier.get_by_role("button",name="Tạo SKU ứng viên").click()
    expect(dossier.locator("#sync")).to_contain_text("Đã lưu")
    expect(dossier.get_by_role("link",name="Mở hồ sơ gốc",exact=True)).to_have_attribute("href","./opportunity.html#"+urlsplit(original).fragment)
    expect(dossier.locator("#content")).to_contain_text("Fixture users report blocked door closures")
    stored=dossier.request.get(args.base+"api/workspace").json()
    assert stored["state"]["products"][0]==baseline["state"]["products"][0]
    assert len(stored["state"]["products"])==len(baseline["state"]["products"])+1
    candidate=stored["state"]["products"][-1]
    assert candidate["opportunity"]["revision"]==2 and candidate["sku"]=="QA-RACK"
    assert candidate["evidence"][0]["source"]=="Đầu mối từ hồ sơ"
    assert "sample" not in candidate and not candidate["selected"] and not any(candidate["costs"].values())
    carried,comparison_quote=candidate["quotes"]
    assert carried["sourceRevision"]==2 and carried["supplierSku"]=="V2-BRACKET" and carried["unit"]==6.75
    assert comparison_quote["sourceRevision"]==2 and comparison_quote["supplierSku"]=="SECOND-BRACKET" and comparison_quote["duty"]==0
    assert not any(candidate["checks"]) and not stored["state"].get("nominee")
    dossier.goto(args.base+second_workspace.removeprefix("./"))
    dossier.get_by_role("button",name="Mở SKU QA-RACK",exact=True).click()
    expect(dossier.locator(".opportunity-intake")).to_have_count(0)
    assert dossier.request.get(args.base+"api/workspace").json()["revision"]==stored["revision"]
    assert dossier.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    # Quote prices can be compared only for the same configuration and ZIP.
    dossier.locator('[data-action="menu"]').click()
    dossier.locator("#sidebar").get_by_role("button",name="Nguồn hàng",exact=True).click()
    carried_row=dossier.get_by_role("row").filter(has_text="V2-BRACKET")
    comparison_row=dossier.get_by_role("row").filter(has_text="SECOND-BRACKET")
    expect(carried_row).to_contain_text("Nguồn ban đầu · hồ sơ bản 2")
    expect(carried_row).not_to_contain_text("Đang áp dụng")
    expect(dossier.get_by_role("button",name="Chép báo giá từ hồ sơ",exact=True)).to_have_count(0)
    expect(dossier.get_by_role("button",name="Kiểm tra báo giá mới từ hồ sơ",exact=True)).to_be_visible()
    expect(comparison_row).to_contain_text("Replacement for defects")
    expect(dossier.locator("#content")).to_contain_text("2 nhà cung cấp")
    dossier.get_by_role("button",name="Tạo bản hỏi giá",exact=True).click()
    expect(request.locator('[name="specification"]')).to_have_value("One 4 mm bracket")
    expect(request.locator('[name="zip"]')).to_have_value("10001")
    generate.click()
    assert "Our reference: " in draft_request.input_value()
    request.locator("[data-close]").click()
    assert dossier.request.get(args.base+"api/workspace").json()["revision"]==stored["revision"]
    comparison_row.get_by_role("button",name="Xóa",exact=True).click()
    dossier.locator("#editor").get_by_role("button",name="Xóa",exact=True).click()
    expect(comparison_row).to_have_count(0)
    dossier.get_by_role("button",name="Kiểm tra báo giá mới từ hồ sơ",exact=True).click()
    expect(dossier.locator('#editor [name="opportunity-quote-2-comparison-1"]')).to_be_checked()
    dossier.locator("#editor").get_by_role("button",name="Chép báo giá",exact=True).click()
    expect(comparison_row).to_contain_text("$8.25")
    expect(carried_row).to_have_count(1)
    comparison_row.get_by_role("button",name="Xóa",exact=True).click()
    dossier.locator("#editor").get_by_role("button",name="Xóa",exact=True).click()
    expect(comparison_row).to_have_count(0)
    # Exercise the copy entry point used by an existing linked SKU without a copied quote.
    carried_row.get_by_role("button",name="Xóa",exact=True).click()
    dossier.locator("#editor").get_by_role("button",name="Xóa",exact=True).click()
    expect(carried_row).to_have_count(0)
    dossier.get_by_role("button",name="Chép báo giá từ hồ sơ",exact=True).click()
    expect(dossier.locator("#editor")).to_contain_text("$6.75 nhập + $4.50 ship + $0.25")
    dossier.locator("#editor").get_by_role("button",name="Chép báo giá",exact=True).click()
    expect(carried_row).to_contain_text("V2-BRACKET")
    expect(dossier.locator("#sync")).to_contain_text("Đã lưu")
    def add_quote(name, zip_code, unit, kind="single", days="7"):
        dossier.get_by_role("button",name="Thêm báo giá",exact=True).click()
        editor=dossier.locator("#editor")
        editor.locator('[name="kind"]').select_option(kind)
        for key,value in {"name":name,"variant":"One 4 mm bracket","zip":zip_code,"quotedOn":today,
                          "moq":"1","unit":unit,"ship":"4","duty":"0","days":days,
                          "note":"QA fixture with tracking and returns"}.items():
            editor.locator(f'[name="{key}"]').fill(value)
        editor.get_by_role("button",name="Lưu",exact=True).click()
        expect(dossier.locator("#sync")).to_contain_text("Đã lưu")
    add_quote("West Coast Studio","90210","1")
    add_quote("Sample Studio","10001","2","sample")
    expect(dossier.locator("#content")).to_contain_text("Cần hai nhà cung cấp")
    add_quote("Alpha Studio","10001","6")
    add_quote("Beta Studio","10001","8",days="4")
    expect(dossier.locator("#content")).to_contain_text("Giao nhanh nhất Beta Studio (4 ngày)")
    expect(dossier.locator("#content")).to_contain_text("3 nhà cung cấp")
    expect(dossier.get_by_role("row").filter(has_text="Sample Studio").get_by_role("button",name="Áp dụng")).to_have_count(0)
    before_pair=dossier.request.get(args.base+"api/workspace").json()
    pair_button=dossier.get_by_role("button",name="Đối chiếu hai báo giá",exact=True)
    pair_button.click()
    pair=dossier.locator("#quote-pair")
    picker=dossier.locator('#editor [name="quoteId"]')
    expect(picker.locator("option")).to_have_text(["Fixture Studio","Beta Studio"])
    expect(pair.get_by_role("columnheader")).to_have_text(["Mục","Alpha Studio","Fixture Studio"])
    expect(pair.get_by_role("status")).to_contain_text("cao hơn $1.50 và nhanh hơn 1 ngày")
    expect(pair).to_contain_text("QA fixture with tracking and returns")
    picker.select_option(label="Beta Studio")
    expect(pair.get_by_role("status")).to_contain_text("cao hơn $2.00 và nhanh hơn 3 ngày")
    assert pair.locator("table").evaluate("table => table.scrollWidth <= table.parentElement.clientWidth")
    picker.select_option(label="Fixture Studio")
    pair.get_by_role("button",name="Xem trước khi áp dụng").click()
    expect(dossier.locator("#editor h2")).to_be_focused()
    assert dossier.request.get(args.base+"api/workspace").json()==before_pair
    first_quote_preview=dossier.locator("#quote-apply-preview")
    expect(first_quote_preview.get_by_role("row").filter(has_text="Giá vốn đến tay / đơn")).to_contain_text("$11.50")
    expect(first_quote_preview).to_contain_text("Thêm giá bán")
    expect(first_quote_preview).not_to_contain_text("Lãi đóng góp trước CAC")
    dossier.locator("#editor").get_by_role("button",name="Xác nhận",exact=True).click()
    expect(dossier.locator("#sync")).to_contain_text("Đã lưu")
    pair_button.click()
    expect(pair.get_by_role("columnheader")).to_have_text(["Mục","Fixture Studio","Alpha Studio"])
    expect(pair.get_by_role("status")).to_contain_text("thấp hơn $1.50 và chậm hơn 1 ngày")
    dossier.keyboard.press("Escape")
    before_sample_transfer=dossier.request.get(args.base+"api/workspace").json()
    dossier.get_by_role("button",name="Đối chiếu mẫu từ hồ sơ",exact=True).click()
    review_sample=dossier.locator("#editor")
    expect(review_sample).to_contain_text("Ten closures with two towels")
    expect(review_sample).to_contain_text("V2-BRACKET")
    expect(review_sample.locator('[name="sampleScope"]')).not_to_be_checked()
    review_sample.get_by_role("button",name="Lưu kết quả vào SKU",exact=True).click()
    assert dossier.request.get(args.base+"api/workspace").json()==before_sample_transfer
    sample_endpoint=args.base+"api/opportunities/"+quote_id
    changed_sample={**quote_record,"revision":3}
    dossier.route(sample_endpoint,lambda route:route.fulfill(json=changed_sample),times=1)
    review_sample.locator('[name="sampleScope"]').check()
    review_sample.get_by_role("button",name="Lưu kết quả vào SKU",exact=True).click()
    expect(review_sample.get_by_role("status")).to_contain_text("Hồ sơ đã có bản mới")
    expect(review_sample.get_by_role("status")).to_be_focused()
    expect(review_sample).to_contain_text("Bản hồ sơ 3")
    expect(review_sample.locator('[name="sampleScope"]')).not_to_be_checked()
    assert dossier.request.get(args.base+"api/workspace").json()==before_sample_transfer
    archived_sample={**changed_sample,"revision":4,"archivedAt":datetime.now(timezone.utc).isoformat()}
    dossier.route(sample_endpoint,lambda route:route.fulfill(json=archived_sample),times=1)
    review_sample.locator('[name="sampleScope"]').check()
    review_sample.get_by_role("button",name="Lưu kết quả vào SKU",exact=True).click()
    expect(review_sample.get_by_role("status")).to_contain_text("Khôi phục hồ sơ gốc")
    expect(review_sample.get_by_role("button",name="Lưu kết quả vào SKU",exact=True)).to_have_count(0)
    assert dossier.request.get(args.base+"api/workspace").json()==before_sample_transfer
    review_sample.get_by_role("button",name="Đóng",exact=True).click()
    dossier.get_by_role("button",name="Đối chiếu mẫu từ hồ sơ",exact=True).click()
    review_sample.locator('[name="sampleScope"]').check()
    review_sample.get_by_role("button",name="Lưu kết quả vào SKU",exact=True).click()
    expect(dossier.locator("#content")).to_contain_text("Ten closures with two towels")
    expect(dossier.locator("#sync")).to_contain_text("Đã lưu")
    imported_sample=next(p for p in dossier.request.get(args.base+"api/workspace").json()["state"]["products"] if p["id"]==candidate["id"])
    assert imported_sample["sample"]["sourceRevision"]==2 and imported_sample["sample"]["result"]=="pass"
    assert imported_sample["checks"][0] and not any(imported_sample["checks"][1:])
    dossier.get_by_role("row").filter(has_text="Alpha Studio").get_by_role("button",name="Áp dụng",exact=True).click()
    dossier.locator("#editor").get_by_role("button",name="Xác nhận",exact=True).click()
    expect(dossier.locator("#sync")).to_contain_text("Đã lưu")
    dossier.get_by_role("button",name="Ghi kết quả",exact=True).click()
    editor=dossier.locator("#editor")
    editor.locator('[name="note"]').fill("Tray fixture fits a 4 mm door gap")
    sample_save=editor.get_by_role("button",name="Lưu",exact=True)
    expect(sample_save).to_be_disabled()
    editor.locator('.sample-checklist [name="packaging"]').select_option("fail")
    expect(editor.locator("#sample-outcome")).to_contain_text("Không đạt")
    expect(sample_save).to_be_enabled()
    for item in editor.locator(".sample-checklist select").all():
        item.select_option("pass")
    expect(editor.locator("#sample-outcome")).to_have_text("Kết quả mẫu · Đạt")
    sample_save.click()
    expect(dossier.locator("#content")).to_contain_text("Tray fixture fits a 4 mm door gap")
    alpha=dossier.get_by_role("row").filter(has_text="Alpha Studio")
    alpha.get_by_role("button",name="Sửa",exact=True).click()
    editor.locator('[name="unit"]').fill("7")
    editor.get_by_role("button",name="Lưu",exact=True).click()
    expect(dossier.locator("#sync")).to_contain_text("Đã lưu")
    assert next(p for p in dossier.request.get(args.base+"api/workspace").json()["state"]["products"]
                if p["id"]==candidate["id"])["sample"]["result"]=="pass"
    alpha.get_by_role("button",name="Sửa",exact=True).click()
    editor.locator('[name="variant"]').fill("One 6 mm bracket")
    editor.get_by_role("button",name="Lưu",exact=True).click()
    expect(dossier.locator("#sync")).to_contain_text("Đã lưu")
    dossier.reload()
    expect(dossier.get_by_role("row").filter(has_text="Alpha Studio")).to_contain_text("Đang áp dụng")
    expect(dossier.locator("#content")).to_contain_text("Chưa có biên bản thử mẫu")
    dossier.get_by_text("Lịch sử kiểm mẫu · 2",exact=True).click()
    expect(dossier.get_by_text("Tray fixture fits a 4 mm door gap",exact=True)).to_be_visible()
    stored=dossier.request.get(args.base+"api/workspace").json()
    applied=next(p for p in stored["state"]["products"] if p["id"]==candidate["id"])
    assert applied["costs"]["unit"]==7 and applied["costs"]["ship"]==4 and len(applied["quotes"])==5
    assert "sample" not in applied and applied["sampleHistory"][0]["variant"]=="One 4 mm bracket"
    assert applied["sampleHistory"][0]["inspection"]==dict.fromkeys(["variant","quality","contents","packaging","demo"],"pass")
    assert applied["sampleHistory"][1]["sourceRevision"]==2
    expect(dossier.locator(".sample-inspection")).to_contain_text("Đóng gói bảo vệ mẫu")

    dossier.locator('[data-action="menu"]').click()
    dossier.locator('#sidebar [data-id="store"]').click()
    dossier.get_by_role("button",name="Sửa bản nháp",exact=True).click()
    editor.locator('[name="url"]').fill("https://example.com/products/qa-rack")
    editor.get_by_role("button",name="Lưu",exact=True).click()
    dossier.get_by_role("button",name="Ghi lượt thử",exact=True).click()
    editor.locator('[name="result"]').select_option("Thất bại")
    editor.locator('[name="note"]').fill("QA checkout stopped at payment")
    editor.get_by_role("button",name="Lưu",exact=True).click()
    expect(dossier.locator("#content")).to_contain_text("Thanh toán thử chưa thành công")
    dossier.locator('[data-action="menu"]').click()
    dossier.locator('#sidebar [data-id="wallet"]').click()
    dossier.get_by_role("button",name="Sửa chi phí",exact=True).click()
    editor.locator('[name="price"]').fill("30")
    editor.get_by_role("button",name="Lưu",exact=True).click()
    expect(dossier.locator("#sync")).to_contain_text("Đã lưu")
    saved_prices=dossier.request.get(args.base+"api/workspace").json()
    scenario=dossier.locator("#price-scenario")
    expect(scenario).to_contain_text("Alpha Studio · ZIP 10001")
    scenario.get_by_role("button",name="Giá vốn +20%",exact=True).click()
    expect(scenario.locator("#scenario-landed")).to_have_value("13.2")
    scenario.locator("#scenario-cac").fill("5")
    scenario.locator("#scenario-reserve").fill("2")
    expect(scenario.get_by_role("row").filter(has_text="Lãi đóng góp sau CAC").locator("td").nth(2)).to_have_text("$9.80")
    expect(scenario).to_contain_text("$20.20")
    scenario.locator("#scenario-price").fill("")
    expect(scenario.locator("#price-scenario-output")).to_contain_text("Nhập đủ số USD hợp lệ")
    scenario.get_by_role("button",name="Về số liệu gốc",exact=True).click()
    expect(scenario.locator("#scenario-landed")).to_have_value("11")
    expect(scenario.locator("#scenario-cac")).to_have_value("0")
    assert dossier.request.get(args.base+"api/workspace").json()==saved_prices
    assert dossier.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    dossier.locator('[data-action="menu"]').click()
    dossier.locator('#sidebar [data-id="store"]').click()
    expect(dossier.locator("#content")).to_contain_text("Cần thử lại đúng SKU, ZIP")
    expect(dossier.locator(".checkout-differences")).to_contain_text("Tiền hàng sau giảm · $0.00 → $30.00")
    dossier.locator(".checkout-next").get_by_role("button",name="Mở chi phí",exact=True).click()
    expect(dossier.locator("#content h1")).to_have_text("Lợi nhuận & quảng cáo")
    dossier.locator('[data-action="menu"]').click()
    dossier.locator('#sidebar [data-id="store"]').click()
    dossier.evaluate("""Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.testCheckoutBrief=text}}})""")
    dossier.get_by_role("button",name="Sao chép dữ kiện thử",exact=True).click()
    brief=dossier.evaluate("window.testCheckoutBrief")
    assert "QA-RACK" in brief and "1 món · USD · ZIP 10001" in brief and "$30.00" in brief
    before_checkout_draft=dossier.request.get(args.base+"api/workspace").json()
    dossier.get_by_role("button",name="Ghi lượt thử",exact=True).click()
    for key,value in {"observedSku":"QA-RACK","observedQuantity":"2","observedCurrency":"CAD","zip":"90210","item":"28","shipping":"2","tax":"2","total":"31",
                      "note":"QA checkout mismatch details"}.items():
        editor.locator(f'[name="{key}"]').fill(value)
    editor.locator('[name="result"]').select_option("Thành công")
    draft_preview=editor.locator("#checkout-draft-preview")
    expect(draft_preview).to_contain_text("Có dữ kiện lệch")
    expect(draft_preview.locator("#checkout-draft-total")).to_contain_text("CAD 32.00")
    draft_total_row=draft_preview.get_by_role("row").filter(has_text="Tổng từ tiền hàng")
    expect(draft_total_row).to_contain_text("CAD 31.00")
    expect(draft_preview.get_by_role("row").filter(has_text="Tiền hàng sau giảm")).to_have_count(0)
    editor.locator('[name="total"]').fill("32")
    expect(draft_total_row).to_have_count(0)
    expect(draft_preview).to_contain_text("CAD")
    assert dossier.request.get(args.base+"api/workspace").json()==before_checkout_draft
    editor.locator('[name="total"]').fill("31")
    editor.get_by_role("button",name="Lưu",exact=True).click()
    expect(dossier.locator("#content")).to_contain_text("Dữ kiện checkout chưa khớp")
    mismatches=dossier.locator(".checkout-differences")
    expect(mismatches.get_by_role("row").filter(has_text="ZIP")).to_contain_text("10001")
    expect(mismatches.get_by_role("row").filter(has_text="ZIP")).to_contain_text("90210")
    expect(mismatches.get_by_role("row").filter(has_text="Số lượng").locator("td").nth(2)).to_have_text("2")
    expect(mismatches.get_by_role("row").filter(has_text="Tiền tệ").locator("td").nth(2)).to_have_text("CAD")
    totals=mismatches.get_by_role("row").filter(has_text="Tổng từ tiền hàng")
    expect(totals.locator("td").nth(1)).to_contain_text("CAD 32.00")
    expect(totals.locator("td").nth(2)).to_contain_text("CAD 31.00")
    expect(mismatches.get_by_role("row").filter(has_text="Tiền hàng sau giảm")).to_have_count(0)
    expect(dossier.locator(".checkout-next")).to_contain_text("Kiểm tra tiền tệ")
    expect(dossier.locator(".checkout-next").get_by_role("button",name="Mở Nguồn hàng")).to_be_visible()
    dossier.get_by_role("button",name="Ghi lượt thử",exact=True).click()
    for key,value in {"observedSku":"QA-RACK","observedQuantity":"1","observedCurrency":"USD","item":"30","shipping":"0","tax":"2","total":"32",
                      "note":"QA checkout test succeeded"}.items():
        editor.locator(f'[name="{key}"]').fill(value)
    editor.locator('[name="result"]').select_option("Thành công")
    expect(draft_preview).to_contain_text("Dữ kiện nhập khớp với đơn dự kiến")
    expect(draft_preview.locator("#checkout-draft-total")).to_contain_text("$32.00")
    editor.get_by_role("button",name="Lưu",exact=True).click()
    expect(dossier.locator("#sync")).to_contain_text("Đã lưu")
    dossier.reload()
    expect(dossier.locator("#content")).to_contain_text("Checkout thử đã đối chiếu")
    expect(dossier.locator("#content")).to_contain_text("Tổng $32.00")
    expect(dossier.locator(".checkout-differences")).to_have_count(0)
    expect(dossier.locator(".checkout-next")).to_have_count(0)
    dossier.locator(".checkout-history > summary").click()
    expect(dossier.locator(".checkout-history")).to_contain_text("QA checkout stopped at payment")
    expect(dossier.locator(".checkout-history")).to_contain_text("QA checkout mismatch details")
    assert dossier.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    stored=dossier.request.get(args.base+"api/workspace").json()
    checked=next(p for p in stored["state"]["products"] if p["id"]==candidate["id"])
    assert checked["checkoutReview"]["observedSku"]=="QA-RACK" and checked["checkoutReview"]["total"]==32
    assert checked["checkoutReview"]["expectedZip"]=="10001"
    assert checked["checkoutReview"]["observedQuantity"]==1 and checked["checkoutReview"]["observedCurrency"]=="USD"
    assert len(checked["checkoutHistory"])==2 and checked["checkoutHistory"][0]["zip"]=="90210"
    assert not checked["checks"][4] and not checked["orders"]
    dossier.get_by_role("button",name="Ghi lượt thử ZIP khác",exact=True).click()
    for key,value in {"observedSku":"QA-RACK","observedQuantity":"1","observedCurrency":"USD","zip":"02108","item":"30","shipping":"4.25","tax":"2.75","total":"37",
                      "note":"Second ZIP test"}.items():
        editor.locator(f'[name="{key}"]').fill(value)
    editor.locator('[name="result"]').select_option("Thành công")
    expect(draft_preview).to_contain_text("Dữ kiện SKU, giá hàng và tổng thanh toán khớp")
    editor.get_by_role("button",name="Lưu",exact=True).click()
    expect(dossier.locator("#sync")).to_contain_text("Đã lưu")
    dossier.reload()
    expect(dossier.locator(".checkout-routes")).to_contain_text("02108")
    expect(dossier.locator(".checkout-routes")).to_contain_text("+$4.25")
    expect(dossier.locator("#content")).to_contain_text("Checkout thử đã đối chiếu")
    stored=dossier.request.get(args.base+"api/workspace").json()
    routed=next(p for p in stored["state"]["products"] if p["id"]==candidate["id"])
    assert routed["checkoutReview"]==checked["checkoutReview"] and routed["checkoutHistory"]==checked["checkoutHistory"]
    assert routed["checkoutRoutes"][0]["expectedZip"]=="10001" and routed["checkoutRoutes"][0]["zip"]=="02108"
    dossier.locator(".checkout-routes").get_by_role("button",name="Mô phỏng lợi nhuận",exact=True).click()
    dossier.wait_for_url(args.base+"#wallet")
    expect(scenario.locator("#scenario-route option")).to_have_text(["Chọn ZIP thử",f"ZIP 02108 · $4.25 · {today}"])
    scenario.locator("#scenario-route").select_option("02108")
    expect(scenario.locator("#scenario-shippingIn")).to_have_value("4.25")
    expect(scenario.locator("#scenario-landed")).to_have_value("11")
    expect(scenario.locator("#scenario-route-note")).to_contain_text("ZIP 02108")
    scenario.locator("#scenario-cac").fill("5")
    expect(scenario.get_by_role("row").filter(has_text="Lãi đóng góp sau CAC").locator("td").nth(2)).to_have_text("$18.25")
    scenario.locator("#scenario-shippingIn").fill("0")
    expect(scenario.locator("#scenario-route")).to_have_value("")
    expect(scenario.locator("#scenario-route-note")).to_be_hidden()
    expect(scenario.get_by_role("row").filter(has_text="Lãi đóng góp sau CAC").locator("td").nth(2)).to_have_text("$14.00")
    assert dossier.request.get(args.base+"api/workspace").json()==stored

    # A workspace-level queue opens the right SKU and stage from current exceptions.
    fixture=stored["state"]
    clips,rack=fixture["products"]
    third=dossier.evaluate("Lab.draftProduct('Đèn bàn ưu tiên','QA-PRIORITY')")
    fixture["products"].append(third)
    fixture["active"]=clips["id"]
    fixture["nominee"]=third["id"]
    earlier=(datetime.now().astimezone().date()-timedelta(days=1)).isoformat()
    today=datetime.now().astimezone().date().isoformat()
    third["orders"]=[{"ref":"QA-MISSING-DUE","date":earlier,"due":"","status":"Đang giao","qty":1,"paid":29,"refunded":0,"note":""}]
    rack["orders"]=[
        {"ref":"QA-LATE","date":earlier,"due":earlier,"status":"Đang giao","qty":1,"paid":29,"refunded":0,"note":""},
        {"ref":"QA-RETURN","date":earlier,"due":earlier,"status":"Yêu cầu trả","qty":1,"paid":29,"refunded":0,"note":""},
        {"ref":"QA-UPCOMING","date":earlier,"due":today,"status":"Đang giao","qty":1,"paid":29,"refunded":0,"note":""},
        *[{"ref":f"QA-CLOSED-{i:02d}","date":earlier,"due":earlier,"status":"Đã giao","qty":1,"paid":29,"refunded":0,"note":""}
          for i in range(26)],
    ]
    detail=next(r for r in clips["metrics"] if r["creative"]=="a1h1v1")
    report_total=next(r for r in clips["metrics"] if r["creative"]=="total")
    detail["sessions"]=report_total["sessions"]+1
    same_origin={"origin":args.base.rstrip("/")}
    saved=dossier.request.put(args.base+"api/workspace",headers=same_origin,data={"state":fixture,"revision":stored["revision"]})
    assert saved.ok, saved.text()
    fixture_revision=saved.json()["revision"]
    dossier.goto(args.base+"#home")
    dossier.reload()
    mobile_menu=dossier.get_by_role('button',name='Menu',exact=True)
    expect(mobile_menu).to_have_attribute('aria-expanded','false')
    expect(dossier.locator('#sidebar')).to_have_attribute('inert','')
    dossier.locator('.skip').focus()
    dossier.keyboard.press('Enter')
    expect(dossier.locator('#content')).to_be_focused()
    assert urlsplit(dossier.url).fragment=='home'
    mobile_menu.focus()
    dossier.keyboard.press('Enter')
    drawer=dossier.get_by_role('dialog',name='Điều hướng OneLab')
    expect(drawer.get_by_role('button',name='Tổng quan',exact=True)).to_be_focused()
    expect(dossier.locator('#open-menu')).to_have_attribute('aria-expanded','true')
    expect(dossier.locator('#shell')).to_have_attribute('inert','')
    close_drawer=drawer.get_by_role('button',name='Đóng menu',exact=True)
    close_drawer.focus()
    dossier.keyboard.press('Shift+Tab')
    expect(drawer.get_by_role('button',name='Dữ liệu',exact=True)).to_be_focused()
    dossier.keyboard.press('Tab')
    expect(close_drawer).to_be_focused()
    dossier.keyboard.press('Escape')
    expect(mobile_menu).to_be_focused()
    expect(mobile_menu).to_have_attribute('aria-expanded','false')
    dossier.keyboard.press('Enter')
    dossier.keyboard.press('Enter')
    expect(dossier.locator('#content')).to_be_focused()
    expect(dossier.locator('#sidebar')).to_have_attribute('inert','')
    mobile_menu.click()
    dossier.set_viewport_size({'width':1200,'height':840})
    expect(dossier.get_by_role('navigation',name='Các màn hình')).to_be_visible()
    expect(mobile_menu).to_be_hidden()
    dossier.set_viewport_size({'width':390,'height':840})
    expect(dossier.locator('#sidebar')).to_have_attribute('inert','')
    overview=dossier.locator(".action-panel")
    expect(overview.locator("h2")).to_have_text("Đối soát số liệu")
    expect(overview).to_contain_text("Chênh lệch organic")
    overview.get_by_role("button",name="Mở Đối soát số liệu",exact=True).click()
    expect(dossier.locator("#metric-rollups")).to_be_focused()
    expect(dossier.locator("#metric-rollups")).to_contain_text("Chi tiết vượt tổng")
    assert dossier.request.get(args.base+"api/workspace").json()["revision"]==fixture_revision
    dossier.goto(args.base+"#board")
    dossier.reload()
    expect(dossier.locator("#content h1")).to_have_text("Bàn điều hành")
    expect(dossier.locator(".board-task")).to_have_count(3)
    expect(dossier.locator(".board-task").first).to_contain_text("QA-RACK")
    expect(dossier.locator(".board-task").first).to_contain_text("1 đơn trễ")
    expect(dossier.locator(".board-task").first).to_contain_text("1 yêu cầu trả")
    expect(dossier.locator(".board-task").nth(1)).to_contain_text("Đối soát số liệu")
    expect(dossier.locator("#board-case-rows")).to_contain_text("Bản 2 · QA-RACK")
    dossier.get_by_role("button",name="Giao & hoàn · 2",exact=True).click()
    delivery_tasks=dossier.locator(".board-task")
    expect(delivery_tasks).to_have_count(2)
    expect(delivery_tasks.first).to_contain_text("QA-RACK")
    expect(delivery_tasks.first.get_by_role("button",name="Quá hạn · 1",exact=True)).to_be_visible()
    expect(delivery_tasks.first.get_by_role("button",name="Yêu cầu trả · 1",exact=True)).to_be_visible()
    expect(delivery_tasks.first.locator("time")).to_have_text(today)
    expect(delivery_tasks.nth(1)).to_contain_text("QA-PRIORITY")
    expect(delivery_tasks.nth(1).get_by_role("button",name="Chưa có ngày hẹn · 1",exact=True)).to_be_visible()
    assert dossier.request.get(args.base+"api/workspace").json()["revision"]==fixture_revision
    dossier.get_by_role("button",name="Cần xử lý · 2",exact=True).click()
    expect(dossier.locator(".board-task")).to_have_count(2)
    expect(dossier.get_by_role("button",name="Cần xử lý · 2",exact=True)).to_be_focused()
    dossier.get_by_role("button",name="Tất cả · 3",exact=True).click()
    expect(dossier.locator(".board-task")).to_have_count(3)
    sku_search=dossier.get_by_role("searchbox",name="Tìm theo mã SKU hoặc tên sản phẩm")
    sku_search.fill("DEN ban QA-PRIO")
    expect(sku_search).to_be_focused()
    expect(dossier.locator(".board-task")).to_have_count(1)
    expect(dossier.locator(".board-task")).to_contain_text("QA-PRIORITY")
    expect(dossier.get_by_role("button",name="Tất cả · 1",exact=True)).to_be_visible()
    dossier.get_by_role("button",name="Cần xử lý · 0",exact=True).click()
    expect(dossier.locator("#board-task-count")).to_have_text("Không có SKU khớp cả tìm kiếm và bộ lọc.")
    sku_search.fill("qa-rack")
    expect(dossier.locator(".board-task")).to_have_count(1)
    expect(dossier.locator(".board-task")).to_contain_text("QA-RACK")
    sku_search.fill("khong khop")
    expect(dossier.locator("#board-task-count")).to_have_text("Không tìm thấy SKU theo mã hoặc tên.")
    sku_search.fill("")
    dossier.get_by_role("button",name="Tất cả · 3",exact=True).click()
    expect(dossier.locator("#board-case-rows")).to_contain_text("Bản 2 · QA-RACK")
    assert dossier.request.get(args.base+"api/workspace").json()["revision"]==fixture_revision

    many_skus=ctx.new_page()
    many_skus.on("pageerror",lambda error:failures.append(str(error)))
    more=dossier.evaluate("""() => Array.from({length:20}, (_, i) =>
      Lab.draftProduct('Board pagination fixture '+(i+1),'PAGING-'+String(i+1).padStart(2,'0')))""")
    large={**fixture,"products":[*fixture["products"],*more]}
    many_skus.route("**/api/workspace",lambda route:route.fulfill(json={"state":large,"revision":fixture_revision}))
    many_skus.goto(args.base+"#board")
    many_tasks=many_skus.locator(".board-task")
    expect(many_tasks).to_have_count(16)
    expect(many_tasks.first).to_contain_text("QA-RACK")
    many_skus.get_by_role("button",name="Trang sau",exact=True).click()
    expect(many_skus.locator("#board-task-count")).to_have_text("Hiện 17–23 / 23 SKU")
    expect(many_skus.locator("#board-task-count")).to_be_focused()
    expect(many_tasks).to_have_count(7)
    many_skus.locator("#board-query").fill("PAGING-01")
    expect(many_tasks).to_have_count(1)
    expect(many_tasks).to_contain_text("PAGING-01")
    assert many_skus.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    many_skus.close()
    board_list="**/api/opportunities?include=research"
    dossier.route(board_list,lambda route: route.fulfill(status=503,json={"error":"storage_unavailable"}))
    dossier.get_by_role("button",name="Làm mới",exact=True).click()
    expect(dossier.locator("#board-case-status")).to_contain_text("Chưa làm mới được")
    expect(dossier.locator("#board-case-rows")).to_contain_text("Bản 2 · QA-RACK")
    expect(dossier.locator(".board-task")).to_have_count(3)
    dossier.unroute(board_list)
    case_url=args.base+"api/opportunities/"+candidate["opportunity"]["id"]
    edited=dossier.request.get(case_url).json()
    edited["data"]["title"]="Slim towel rack V3"
    result=dossier.request.put(case_url,headers=same_origin,data={"revision":edited["revision"],"data":edited["data"]})
    assert result.ok, result.text()
    dossier.get_by_role("button",name="Làm mới",exact=True).click()
    expect(dossier.locator("#board-case-rows")).to_contain_text("Bản 3 · QA-RACK dùng bản 2")
    expect(dossier.locator("#board-case-rows").get_by_role("link",name="Slim towel rack V3")).to_have_attribute("href","./opportunity.html#"+urlsplit(original).fragment)
    assert dossier.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    dossier.get_by_role("button",name="Mở Giao & hoàn",exact=True).click()
    expect(dossier.locator("#content h1")).to_have_text("Giao & hoàn")
    order_filter=dossier.get_by_role("group",name="Lọc đơn")
    order_results=dossier.locator("#order-results")
    expect(order_filter.get_by_role("button",name="Cần xử lý · 2",exact=True)).to_have_attribute("aria-pressed","true")
    expect(order_results.locator("tbody tr")).to_have_count(2)
    expect(order_results).to_contain_text("QA-LATE")
    expect(order_results).to_contain_text("QA-RETURN")
    expect(order_results).not_to_contain_text("QA-UPCOMING")

    order_query=dossier.get_by_label("Tìm mã đơn",exact=True)
    order_query.fill("qa-return")
    expect(order_results.locator("tbody tr")).to_have_count(1)
    expect(order_results).to_contain_text("QA-RETURN")
    expect(order_query).to_be_focused()
    def filtered_order_csv(page):
        with page.expect_download() as downloaded_orders:
            page.get_by_role('button',name='Xuất CSV theo bộ lọc',exact=True).click()
        export_path=Path(scratch)/'filtered-orders.csv'
        downloaded_orders.value.save_as(export_path)
        with export_path.open(encoding='utf-8-sig',newline='') as export_file:
            return list(csv.DictReader(export_file))
    return_order,=filtered_order_csv(dossier)
    assert return_order['ref']=='QA-RETURN' and return_order['queue_group']=='returns' and return_order['sku']=='QA-RACK'
    assert 'note' not in return_order
    order_query.fill('no-such-order')
    expect(dossier.get_by_role('button',name='Xuất CSV theo bộ lọc',exact=True)).to_have_count(0)
    order_query.fill("")
    order_filter.get_by_role("button",name="Sắp đến hạn · 1",exact=True).click()
    expect(order_results).to_contain_text("QA-UPCOMING")
    order_filter.get_by_role("button",name="Tất cả · 29",exact=True).click()
    expect(order_results.locator("tbody tr")).to_have_count(25)
    order_results.get_by_role("button",name="Trang sau",exact=True).click()
    expect(order_results.locator("tbody tr")).to_have_count(4)
    expect(order_results.locator("#order-result-count")).to_have_text("Hiện 26–29 / 29 đơn")
    order_query.fill('qa-closed')
    expect(order_results.locator('tbody tr')).to_have_count(25)
    order_results.get_by_role('button',name='Trang sau',exact=True).click()
    expect(order_results.locator('tbody tr')).to_have_count(1)
    assert {row['ref'] for row in filtered_order_csv(dossier)}=={f'QA-CLOSED-{i:02d}' for i in range(26)}
    assert dossier.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    expect(dossier.locator("#sync")).to_contain_text("Đã lưu")
    after=dossier.request.get(args.base+"api/workspace").json()["state"]
    assert after["active"]==rack["id"] and after["nominee"]==third["id"]
    dossier.goto(args.base+"#home")
    dossier.go_back()
    expect(order_query).to_have_value('qa-closed')
    expect(order_results.locator('#order-result-count')).to_have_text('Hiện 26–26 / 26 đơn')
    assert urlsplit(dossier.url).fragment=='truck'
    dossier.reload()
    expect(order_query).to_have_value('qa-closed')
    expect(order_results.locator('#order-result-count')).to_have_text('Hiện 26–26 / 26 đơn')
    dossier.go_forward()
    expect(overview.locator("h2")).to_have_text("Giao & hoàn")
    expect(overview).to_contain_text("1 đơn trễ")
    expect(overview).to_contain_text("1 yêu cầu trả")
    expect(dossier.locator("#home-planner")).to_be_visible()
    overview.get_by_role("button",name="Mở Giao & hoàn",exact=True).click()
    expect(dossier.locator("#order-result-count")).to_be_focused()
    expect(order_filter.get_by_role("button",name="Cần xử lý · 2",exact=True)).to_have_attribute("aria-pressed","true")
    expect(order_results).to_contain_text("QA-RETURN")
    expect(order_results).not_to_contain_text("QA-UPCOMING")

    dossier.goto(args.base+"#board")
    dossier.get_by_role("button",name="Giao & hoàn · 2",exact=True).click()
    dossier.locator(".board-task").filter(has_text="QA-RACK").get_by_role("button",name="Sắp đến hạn · 1",exact=True).click()
    expect(order_filter.get_by_role("button",name="Sắp đến hạn · 1",exact=True)).to_have_attribute("aria-pressed","true")
    expect(order_results).to_contain_text("QA-UPCOMING")
    expect(order_results).not_to_contain_text("QA-LATE")
    expect(dossier.locator("#order-result-count")).to_be_focused()

    archived=ctx.new_page()
    archived.on("pageerror", lambda error: failures.append(str(error)))
    archived.goto(original)
    title=archived.locator('[data-field="title"]')
    expect(title).to_have_value("Slim towel rack V3")
    archived.locator("#op-archive").click()
    expect(archived.locator("#op-archived")).to_be_visible()
    expect(title).to_be_disabled()
    expect(archived.locator("#op-workspace")).to_be_hidden()
    expect(archived.locator("#op-view-archived")).to_have_attribute("aria-pressed","true")
    expect(archived.locator("#op-list")).to_contain_text("Slim towel rack V3")
    expect(archived.locator("#op-archived-date")).to_be_focused()
    dossier.locator('[data-action="menu"]').click()
    dossier.get_by_role("button",name="Bàn điều hành",exact=True).click()
    dossier.get_by_role("button",name="Làm mới",exact=True).click()
    expect(dossier.locator("#board-case-rows")).not_to_contain_text("Slim towel rack V3")
    dossier.locator('.board-filters [data-id="research"]').click()
    archived_task=dossier.locator('.board-task').filter(has_text='QA-RACK')
    expect(archived_task).to_contain_text('Hồ sơ gốc đã lưu trữ')
    expect(archived_task.get_by_role('link',name='Mở hồ sơ đã lưu trữ')).to_have_attribute('href','./opportunity.html#'+urlsplit(original).fragment)
    expect(archived_task.get_by_role('button',name='Đối chiếu',exact=False)).to_have_count(0)
    archived.reload()
    expect(archived.locator("#op-archived")).to_be_visible()
    expect(archived.locator('#op-observations [data-key="note"]').first).to_have_value("Fixture users report blocked door closures")
    archived.get_by_text("Lịch sử quyết định đã lưu",exact=True).click()
    expect(archived.locator("#op-history li").first).to_contain_text("Lưu trữ")
    with archived.expect_download() as archived_report:
        archived.locator("#op-export").click()
    archived_path=Path(scratch)/"archived-case.json"
    archived_report.value.save_as(archived_path)
    assert json.loads(archived_path.read_text(encoding="utf-8"))["archivedAt"]
    archived.locator("#op-restore").click()
    expect(archived.locator("#op-archived")).to_be_hidden()
    expect(title).to_be_enabled()
    expect(archived.locator("#op-workspace")).to_be_visible()
    expect(archived.locator("#op-history li").first).to_contain_text("Khôi phục")
    expect(archived.locator("#op-list")).to_contain_text("Slim towel rack V3")
    dossier.get_by_role("button",name="Làm mới",exact=True).click()
    expect(dossier.locator("#board-case-rows")).to_contain_text("Bản 5 · QA-RACK dùng bản 2")
    expect(dossier.locator('#board-operations')).not_to_contain_text('Hồ sơ gốc đã lưu trữ')
    assert dossier.request.get(args.base+"api/workspace").json()["state"]==after

    dossier.locator('[data-action="menu"]').click()
    dossier.locator('#sidebar [data-id="truck"]').click()
    order_ref="S-0123456789abcdef"
    created=(datetime.now(timezone.utc)-timedelta(days=4)).date().isoformat()
    def snapshot_file(days_ago,refund=0,additional=0,source=None,preview=True):
        stamp=(datetime.now(timezone.utc)-timedelta(days=days_ago)).date().isoformat()+"T12:00:00.000Z"
        data={"schema":"shopify-ops/v1","currency":"USD","generatedAt":stamp,"orders":[{
            "ref":order_ref,"date":created,"sku":"QA-RACK","qty":1,"paid":30,"refunded":refund,
            "financialStatus":"REFUNDED" if refund else "PAID","fulfillmentStatus":"FULFILLED","returnStatus":"NO_RETURN","cancelled":False}]}
        data['orders'].extend({**data['orders'][0],'ref':f'S-{i:016x}','paid':10,'refunded':0,'financialStatus':'PAID'}
                              for i in range(additional))
        if source:
            data['sourceId']=source
        dossier.locator('[data-action="snapshot"]').click()
        dossier.locator("#file").set_input_files({"name":"shopify-qa.json","mimeType":"application/json","buffer":json.dumps(data).encode()})
        if preview:
            expect(dossier.locator("#editor h2")).to_have_text("Xem trước bản chụp Shopify")
    snapshot_file(2)
    expect(dossier.locator("#editor")).to_contain_text("1 đơn mới")
    dossier.locator("#editor").get_by_role("button",name="Lưu cập nhật",exact=True).click()
    expect(dossier.locator("#sync")).to_contain_text("Đã lưu")
    shop_order=dossier.locator("#content").get_by_role("row").filter(has_text=order_ref)
    order_filter.get_by_role("button",name="Chưa có ngày hẹn · 1",exact=True).click()
    expect(order_results.locator("tbody tr")).to_have_count(1)
    expect(shop_order).to_contain_text("Đang giao")
    edit_shop_order=shop_order.get_by_role("button",name="Sửa",exact=True)
    edit_shop_order.focus()
    dossier.keyboard.press('Enter')
    order_editor=dossier.get_by_role('dialog',name='Cập nhật đơn',exact=True)
    expect(order_editor.get_by_role('heading',name='Cập nhật đơn')).to_be_focused()
    dossier.keyboard.press('Escape')
    expect(edit_shop_order).to_be_focused()
    edit_shop_order.click()
    dossier.locator('#editor [name="due"]').fill(datetime.now().date().isoformat())
    dossier.locator('#editor [name="status"]').select_option("Đã giao")
    dossier.locator('#editor [name="note"]').fill("Tracking reviewed by owner")
    dossier.locator("#editor").get_by_role("button",name="Lưu",exact=True).click()
    expect(order_results).to_contain_text("Không có đơn khớp bộ lọc")
    expect(dossier.locator('#content')).to_be_focused()
    order_filter.get_by_role("button",name="Tất cả · 30",exact=True).click()
    order_query.fill(order_ref)
    expect(shop_order).to_contain_text("Đã giao")
    dossier.locator('[data-check="6"]').check()
    expect(dossier.locator("#sync")).to_contain_text("Đã lưu")
    synced=dossier.request.get(args.base+"api/workspace").json()["revision"]
    snapshot_file(2)
    expect(dossier.locator("#editor")).to_contain_text("1 giữ nguyên")
    expect(dossier.locator("#editor").get_by_role("button",name="Lưu cập nhật",exact=True)).to_have_count(0)
    dossier.locator("#editor").get_by_role("button",name="Đóng",exact=True).click()
    snapshot_file(3,refund=30)
    expect(dossier.locator("#editor")).to_contain_text("1 bỏ qua vì bản cũ")
    dossier.locator('#shop-order-skipped > summary').click()
    expect(dossier.locator('#shop-order-skipped tbody')).to_contain_text('Bản chụp cũ hơn')
    expect(dossier.locator("#editor").get_by_role("button",name="Lưu cập nhật",exact=True)).to_have_count(0)
    dossier.locator("#editor").get_by_role("button",name="Đóng",exact=True).click()
    snapshot_file(2,refund=30)
    expect(dossier.locator('#editor')).to_contain_text('1 đơn cùng thời điểm nhưng khác dữ liệu')
    dossier.locator('#shop-order-skipped > summary').click()
    with dossier.expect_download() as skipped_download:
        dossier.locator('#shop-order-skipped-export').click()
    skipped_csv=Path(scratch)/'shopify-skipped.csv'
    skipped_download.value.save_as(skipped_csv)
    with skipped_csv.open(encoding='utf-8-sig',newline='') as skipped_file:
        skipped_order,=csv.DictReader(skipped_file)
    assert skipped_order['Mã đơn']==order_ref and skipped_order['Lý do']=='Cùng thời điểm đọc nhưng dữ liệu khác sổ đơn'
    assert skipped_order['Bản trong sổ (UTC)']==skipped_order['Bản nhập (UTC)']
    expect(dossier.locator('#editor').get_by_role('button',name='Lưu cập nhật',exact=True)).to_have_count(0)
    dossier.locator('#editor').get_by_role('button',name='Đóng',exact=True).click()
    expect(dossier.locator('[data-check="6"]')).to_be_checked()
    assert dossier.request.get(args.base+"api/workspace").json()["revision"]==synced
    shopify_source='SH-'+'a'*24
    snapshot_file(2,source=shopify_source)
    expect(dossier.locator('#editor')).to_contain_text('Sẽ liên kết khi lưu')
    dossier.get_by_role('button',name='Lưu cập nhật',exact=True).click()
    expect(dossier.locator('#sync')).to_contain_text('Đã lưu')
    linked_workspace=dossier.request.get(args.base+'api/workspace').json()
    assert next(p for p in linked_workspace['state']['products'] if p['sku']=='QA-RACK')['shopifySource']==shopify_source
    snapshot_file(1,refund=30,source='SH-'+'b'*24,preview=False)
    expect(dossier.locator('#toast')).to_contain_text('khác với sổ này')
    assert dossier.request.get(args.base+'api/workspace').json()==linked_workspace
    snapshot_file(1,refund=30,additional=21,source=shopify_source)
    expect(dossier.locator("#editor")).to_contain_text("Đã giao → Đã hoàn")
    preview_choices=dossier.locator('#shop-order-preview')
    expect(preview_choices.get_by_role('status').first).to_contain_text('22/22')
    preview_choices.get_by_role('button',name='Trang sau',exact=True).click()
    expect(preview_choices.locator('#shop-order-preview-page')).to_have_text('21–22 / 22')
    preview_choices.get_by_role('button',name='Bỏ chọn tất cả',exact=True).click()
    expect(dossier.locator('#editor').get_by_role('button',name='Lưu cập nhật',exact=True)).to_be_disabled()
    expect(dossier.locator('#shop-order-preview-totals')).to_contain_text('đã hoàn $0.00')
    preview_choices.get_by_role('searchbox',name='Tìm mã đơn',exact=True).fill(order_ref)
    preview_choices.get_by_role('checkbox',name='Lưu cập nhật cho '+order_ref,exact=True).check()
    expect(dossier.locator('#shop-order-preview-totals')).to_contain_text('đã hoàn $30.00')
    expect(preview_choices.get_by_role('status').first).to_contain_text('1/22')
    expect(shop_order).to_contain_text("Đã giao")
    dossier.locator("#editor").get_by_role("button",name="Lưu cập nhật",exact=True).click()
    expect(shop_order).to_contain_text("Đã hoàn")
    expect(shop_order).to_contain_text("Tracking reviewed by owner")
    expect(dossier.locator('[data-check="6"]')).not_to_be_checked()
    expect(dossier.locator("#sync")).to_contain_text("Đã lưu")
    order_workspace=dossier.request.get(args.base+'api/workspace').json()['state']
    stored_orders=next(product['orders'] for product in order_workspace['products'] if product['sku']=='QA-RACK')
    assert len(stored_orders)==30 and all(order['ref']!='S-0000000000000000' for order in stored_orders)
    snapshot_file(-3,refund=30,source=shopify_source,preview=False)
    expect(dossier.locator('#toast')).to_contain_text('thời điểm đọc ở tương lai')
    assert dossier.request.get(args.base+'api/workspace').json()['state']==order_workspace
    clock_fixture=dossier.request.get(args.base+'api/workspace').json()
    future_stamp=(datetime.now(timezone.utc)+timedelta(days=3)).isoformat(timespec='milliseconds').replace('+00:00','Z')
    clock_order=next(order for product in clock_fixture['state']['products'] if product['sku']=='QA-RACK'
                     for order in product['orders'] if order['ref']==order_ref)
    clock_order['shopifyAt']=future_stamp
    seeded_clock=dossier.request.put(args.base+'api/workspace',headers=same_origin,
        data={'revision':clock_fixture['revision'],'state':clock_fixture['state']})
    assert seeded_clock.ok,seeded_clock.text()
    dossier.reload()
    snapshot_file(1,refund=30,source=shopify_source)
    clock_review=dossier.locator('#editor')
    expect(clock_review).to_contain_text('1 đơn có mốc đọc trong sổ ở tương lai')
    expect(clock_review).to_contain_text(future_stamp)
    save_clock=clock_review.get_by_role('button',name='Lưu cập nhật',exact=True)
    expect(save_clock).to_be_disabled()
    clock_review.locator('#confirm-shopify-clock').check()
    save_clock.click()
    expect(dossier.locator('#sync')).to_contain_text('Đã lưu')
    repaired=dossier.request.get(args.base+'api/workspace').json()['state']
    repaired_order=next(order for product in repaired['products'] if product['sku']=='QA-RACK'
                        for order in product['orders'] if order['ref']==order_ref)
    assert repaired_order['shopifyAt']<future_stamp and repaired_order['refunded']==30

    # The two Planner sources retain separate reports for the same search term.
    keywords=ctx.new_page()
    keywords.on("pageerror", lambda error: failures.append(str(error)))
    keyword_sources={"google_planner_web":True,"google_planner":True}
    keyword_setup={"x-onelab-planner-config":"loaded","x-onelab-planner-status":"unverified"}
    keywords.route("**/api/research/capabilities",lambda route:route.fulfill(json=keyword_sources,headers=keyword_setup))
    planner_reloads=[]
    def reload_planner(route):
        assert route.request.method=="POST" and route.request.post_data is None
        planner_reloads.append(keyword_setup["x-onelab-planner-config"])
        route.fulfill(json=keyword_sources,headers=keyword_setup)
    keywords.route("**/_local/planner/reload",reload_planner)
    planner_calls=[]
    planner_keyword="slim towel rack"
    clock=datetime.now(timezone.utc)
    current_month=clock.year*12+clock.month-1
    months=[f"{j//12:04d}-{j%12+1:02d}" for j in range(current_month-6,current_month+1)]
    def serve_planner(route):
        body=route.request.post_data_json
        planner_calls.append(body)
        scope={"keyword":body["keyword"],"market":"US","language":"en","network":"GOOGLE_SEARCH"}
        if body["keyword"]=="try again":
            route.fulfill(status=429,json={"error":"rate_limited","limit":"cooldown","retryAfterSeconds":8})
        elif body["keyword"]=="daily cap":
            route.fulfill(status=429,json={"error":"rate_limited","limit":"daily","retryAfterSeconds":300,"retryAt":"2026-12-15T00:00:00.000Z"})
        elif body["keyword"]=="expired session test":
            keyword_setup["x-onelab-planner-status"]="rejected"
            route.fulfill(status=502,json={"error":"provider_auth_failed"})
        elif body["provider"]=="google_planner_web":
            route.fulfill(json={**scope,"kind":"google_ads_web_ideas","period":[months[0],months[-2]],"rows":[
                {"keyword":planner_keyword,"monthlyVolume":0,"competitionCode":2,
                 "monthly":[{"month":month,"volume":amount} for month,amount in zip(months[:-1],[10,10,10,20,20,20])]},
                {"keyword":"small door towel rack","monthlyVolume":None,"competitionCode":None,"monthly":[
                    {"month":months[-4],"volume":0},{"month":months[-3],"volume":None},{"month":months[-2],"volume":20}]},
            ]})
        else:
            route.fulfill(json={**scope,"kind":"google_ads_historical","runAt":clock.isoformat(),"status":"reported",
                "match":"close_variant","averageMonthly":120,
                "months":[{"month":month,"searches":amount} for month,amount in zip(months,[10,10,10,20,20,20,900])],
            })
    keywords.route("**/api/research/query",serve_planner)
    keywords.goto(args.base+"keyword-lab.html")
    expect(keywords.locator("#kw-provider")).to_have_value("google_planner_web")
    expect(keywords.locator("#kw-cap")).to_contain_text("đã cấu hình, chờ lượt tra xác nhận")
    expect(keywords.locator("#kw-paid-wrap")).to_be_hidden()
    assert not planner_calls
    keywords.locator("#kw-seed").fill(planner_keyword)
    keywords.locator("#kw-run").click()
    expect(keywords.locator("#kw-context")).to_contain_text("Google Search · tiếng Anh")
    expect(keywords.locator("#kw-cap")).to_contain_text("Google đã trả kết quả ở lần tra trước")
    expect(keywords.locator("#kw-table")).to_contain_text("Gợi ý liên quan")
    expect(keywords.locator("#kw-table thead")).to_contain_text("Mã cạnh tranh Ads")
    expect(keywords.locator("#kw-table")).to_contain_text("100%")
    keywords.get_by_text("Xem 6 tháng",exact=True).click()
    expect(keywords.locator("#kw-table details[open]")).to_contain_text(months[0]+" · 10")
    with keywords.expect_popup() as live_draft_tab:
        keywords.get_by_role("button",name="Mở hồ sơ nháp cho "+planner_keyword+" trong tab mới",exact=True).click()
    live_draft=live_draft_tab.value
    live_draft.on("pageerror",lambda error: failures.append(str(error)))
    expect(live_draft.locator('[data-field="title"]')).to_have_value(planner_keyword)
    expect(live_draft.locator("#op-planner-evidence")).to_contain_text("0 lượt tìm ước tính")
    expect(live_draft.locator("#op-planner-evidence")).to_contain_text("Kỳ "+months[0]+" đến "+months[-2])
    assert live_draft.evaluate("window.opener===null && sessionStorage.getItem('onelab.planner-idea-handoff.v1')===null")
    assert len(planner_calls)==1
    live_draft.close()
    keywords.get_by_label("Chọn "+planner_keyword,exact=True).check()
    secondary=keywords.get_by_label("Chọn small door towel rack",exact=True)
    secondary.check()
    comparison=keywords.locator("#kw-month-comparison")
    comparison.locator("summary").click()
    expect(keywords.locator("#kw-month-scope")).to_contain_text("2/3 tháng có số")
    expect(keywords.locator("#kw-month-average")).to_contain_text("Cần ít nhất 3 tháng cùng có số")
    expect(keywords.locator("#kw-month-name-right")).to_have_text("small door towel rack")
    expect(keywords.locator("#kw-month-match")).to_be_hidden()
    gap=keywords.locator("#kw-month-table").get_by_role("row").filter(has_text=months[-3])
    expect(gap.locator("td").nth(1)).to_have_text("—")
    expect(gap.locator("td").nth(1).locator(".kw-month-bar")).to_have_count(0)
    compared_zero=keywords.locator("#kw-month-table").get_by_role("row").filter(has_text=months[-4])
    expect(compared_zero.locator("td").nth(1)).to_have_text("0")
    expect(compared_zero.locator("td").nth(1).locator(".kw-month-bar")).to_have_attribute("style","--bar-width:0%")
    secondary_option=keywords.locator("#kw-month-left option").filter(has_text="small door towel rack")
    keywords.locator("#kw-month-left").select_option(secondary_option.get_attribute("value"))
    expect(compared_zero.locator("td").nth(0)).to_have_text("0")
    secondary.uncheck()
    keywords.locator("#kw-provider").select_option("google_planner")
    keywords.locator("#kw-run").click()
    expect(keywords.locator("#kw-context")).to_contain_text("lịch sử API")
    expect(keywords.locator("#kw-table")).to_contain_text("Gộp biến thể gần")
    expect(keywords.locator("#kw-table button[data-draft-row]")).to_have_count(0)
    expect(keywords.locator("#kw-table")).to_contain_text("100%")
    expect(keywords.locator("#kw-table")).to_contain_text("chưa kết thúc")
    keywords.get_by_label("Chọn "+planner_keyword,exact=True).check()
    expect(keywords.locator("#kw-overlap")).to_contain_text("0 volume")
    expect(keywords.locator("#kw-overlap")).to_contain_text("120 volume")
    keywords.locator("#kw-seed").fill("try again")
    keywords.locator("#kw-run").click()
    expect(keywords.locator("#kw-notice")).to_contain_text("Chờ khoảng 8 giây")
    expect(keywords.locator("#kw-picked")).to_contain_text("2 keyword")
    assert planner_calls==[
        {"provider":"google_planner_web","keyword":planner_keyword},
        {"provider":"google_planner","keyword":planner_keyword},
        {"provider":"google_planner","keyword":"try again"},
    ]
    with keywords.expect_download() as exported:
        keywords.locator("#kw-export").click()
    planner_path=Path(scratch)/"planner-comparison.json"
    exported.value.save_as(planner_path)
    exported_rows=json.loads(planner_path.read_text(encoding="utf-8"))["rows"]
    assert [r["volume"] for r in exported_rows]==[0,120]
    assert exported_rows[0]["startDate"]==months[0]+"-01" and exported_rows[1]["startDate"] is None
    assert exported_rows[0]["reportId"]!=exported_rows[1]["reportId"]
    keywords.locator("#kw-filter").fill("slim towel")
    keywords.locator("#kw-intent").select_option("unknown")
    keywords.locator("#kw-group").select_option("seed")
    comparison.locator("summary").click()
    api_option=keywords.locator("#kw-month-left option").filter(has_text="lịch sử API")
    keywords.locator("#kw-month-left").select_option(api_option.get_attribute("value"))
    with keywords.expect_download() as session_download:
        keywords.locator("#kw-session-save").click()
    session_path=Path(scratch)/"keyword-session.json"
    session_download.value.save_as(session_path)
    session=json.loads(session_path.read_text(encoding="utf-8"))
    assert session["schema"]=="onelab-keyword-session/v1" and len(session["reports"])==2 and len(session["selected"])==2
    assert session["view"]["monthComparison"]=={"left":session["selected"][1],"right":session["selected"][0],"open":True}
    keywords.locator("#kw-tab-keep").check()
    expect(keywords.locator("#kw-tab-status")).to_contain_text("Đã giữ 2 báo cáo")
    keywords.locator("#kw-filter").fill("slim towel rack")
    keywords.reload()
    expect(keywords.locator("#kw-workbench")).to_be_hidden()
    keywords.locator("#kw-tab-restore").click()
    expect(keywords.locator("#kw-filter")).to_have_value("slim towel rack")
    expect(keywords.locator("#kw-picked")).to_contain_text("2 keyword")
    expect(keywords.locator("#kw-tab-keep")).to_be_checked()
    expect(comparison).to_have_attribute("open","")
    expect(keywords.locator("#kw-month-left option:checked")).to_contain_text("lịch sử API")
    assert len(planner_calls)==3
    keywords.locator("#kw-tab-discard").click()
    expect(keywords.locator("#kw-tab-restore")).to_be_hidden()
    expect(keywords.locator("#kw-picked")).to_contain_text("2 keyword")
    keywords.reload()
    expect(keywords.locator("#kw-workbench")).to_be_hidden()
    expect(keywords.locator("#kw-tab-restore")).to_be_hidden()
    keywords.locator("#kw-session-file").set_input_files(session_path)
    expect(keywords.locator("#kw-context")).to_contain_text("lịch sử API")
    expect(keywords.locator("#kw-filter")).to_have_value("slim towel")
    expect(keywords.locator("#kw-intent")).to_have_value("unknown")
    expect(keywords.locator("#kw-group")).to_have_value("seed")
    expect(keywords.locator("#kw-picked")).to_contain_text("2 keyword")
    expect(keywords.locator("#kw-overlap")).to_contain_text("0 volume")
    expect(keywords.get_by_label("Chọn "+planner_keyword,exact=True)).to_be_checked()
    expect(comparison).to_have_attribute("open","")
    expect(keywords.locator("#kw-month-left option:checked")).to_contain_text("lịch sử API")
    expect(keywords.locator("#kw-month-right option:checked")).to_contain_text("ý tưởng")
    expect(keywords.locator("#kw-month-scope")).to_contain_text("gộp biến thể gần")
    expect(keywords.locator("#kw-month-average")).to_contain_text("6 tháng cùng có số · A 15 · B 15")
    expect(keywords.locator("#kw-month-shift")).to_contain_text("A +100% · B +100%")
    expect(keywords.locator("#kw-month-match")).to_be_visible()
    expect(keywords.locator("#kw-month-scale")).to_contain_text("0 đến 20 lượt tìm")
    expect(keywords.locator("#kw-month-table")).not_to_contain_text(months[-1])
    assert len(planner_calls)==3
    report_menu=keywords.locator("#kw-view")
    web_option=report_menu.locator("option").filter(has_text="Keyword Planner · ý tưởng")
    historical_option=report_menu.locator("option").filter(has_text="Keyword Planner · lịch sử API")
    report_menu.select_option(web_option.get_attribute("value"))
    keywords.get_by_text("Xem 6 tháng",exact=True).click()
    expect(keywords.locator("#kw-table details[open]")).to_contain_text(months[0]+" · 10")
    related_keyword="small door towel rack"
    keywords.locator("#kw-filter").fill(related_keyword)
    keywords.locator("#kw-group").select_option("")
    extra_requests=[]
    def block_transferred_query(route):
        extra_requests.append(route.request.url)
        route.abort()
    ctx.route("**/api/research/query",block_transferred_query)
    with keywords.expect_popup() as opened_discovery:
        keywords.locator("#kw-discovery").click()
    planner_discovery=opened_discovery.value
    planner_discovery.on("pageerror",lambda error: failures.append(str(error)))
    expect(planner_discovery.locator("#notice")).to_contain_text("Đang kiểm chứng "+planner_keyword)
    expect(planner_discovery.locator("#picked")).to_contain_text(planner_keyword)
    planner_discovery.reload()
    expect(planner_discovery.locator("#results-meta")).to_contain_text("Đã mở từ tab")
    expect(planner_discovery.locator("#seed")).to_have_value(planner_keyword)
    expect(planner_discovery.locator("#picked")).to_contain_text(planner_keyword)
    with planner_discovery.expect_download() as planner_discovery_export:
        planner_discovery.locator("#save").click()
    planner_discovery_path=Path(scratch)/"discovery-from-planner.json"
    planner_discovery_export.value.save_as(planner_discovery_path)
    forwarded=json.loads(planner_discovery_path.read_text(encoding="utf-8"))["reports"][0]
    assert forwarded["keyword"]==planner_keyword and forwarded["period"]==[months[0],months[-2]]
    assert len(forwarded["rows"])==2 and forwarded["rows"][0]["monthlyVolume"]==0
    assert [p["volume"] for p in forwarded["rows"][1]["monthly"]]==[0,None,20]
    assert planner_discovery.evaluate("window.opener===null && sessionStorage.getItem(OpportunityCore.plannerDiscoveryHandoffKey)===null")
    assert not extra_requests
    planner_discovery.close()
    ctx.unroute("**/api/research/query",block_transferred_query)
    expect(keywords.locator("#kw-filter")).to_have_value(related_keyword)
    with keywords.expect_popup() as saved_draft_tab:
        keywords.get_by_role("button",name="Mở hồ sơ nháp cho "+related_keyword+" trong tab mới",exact=True).click()
    saved_draft=saved_draft_tab.value
    saved_draft.on("pageerror",lambda error: failures.append(str(error)))
    expect(saved_draft.locator('[data-field="title"]')).to_have_value(related_keyword)
    expect(saved_draft.locator("#op-planner-evidence")).to_contain_text("Chưa có volume")
    saved_draft.locator("#op-save").click()
    expect(saved_draft.locator("#op-status")).to_contain_text("Đã lưu bản 1")
    saved_draft.reload()
    expect(saved_draft.locator("#op-planner-evidence")).to_contain_text('Gợi ý liên quan đến “'+planner_keyword+'”')
    expect(saved_draft.locator("#op-planner-evidence")).to_contain_text("Chưa có volume")
    saved_draft.locator("#op-planner-monthly summary").click()
    values=saved_draft.locator("#op-planner-monthly-values > div")
    expect(values.nth(0).locator("dd")).to_have_text("0")
    expect(values.nth(1).locator("dd")).to_have_text("Chưa có số")
    with saved_draft.expect_download() as planner_summary:
        saved_draft.locator("#op-export").click()
    planner_export_path=Path(scratch)/"planner-opportunity-review.json"
    planner_summary.value.save_as(planner_export_path)
    carried=json.loads(planner_export_path.read_text(encoding="utf-8"))["plannerEvidence"]
    assert carried["keyword"]==related_keyword and [p["volume"] for p in carried["monthly"]]==[0,None,20]
    saved_draft.locator("#op-marketing").click()
    expect(saved_draft.locator("#source1")).to_contain_text(related_keyword)
    saved_draft.get_by_text("Lượt tìm theo tháng · "+related_keyword,exact=True).click()
    expect(saved_draft.locator("#opportunity-context details[open]")).to_contain_text(months[-3]+" · —")
    assert len(planner_calls)==3
    saved_draft.close()
    report_menu.select_option(historical_option.get_attribute("value"))
    bad_session={**session,"selected":[{**session["selected"][0],"index":99}]}
    keywords.locator("#kw-session-file").set_input_files({
        "name":"bad-session.json","mimeType":"application/json","buffer":json.dumps(bad_session).encode("utf-8"),
    })
    expect(keywords.locator("#kw-notice")).to_contain_text("sai định dạng")
    expect(keywords.locator("#kw-picked")).to_contain_text("2 keyword")
    keywords.once("dialog",lambda dialog:dialog.dismiss())
    without_selection={**session,"selected":[]}
    keywords.locator("#kw-session-file").set_input_files({
        "name":"different-session.json","mimeType":"application/json","buffer":json.dumps(without_selection).encode("utf-8"),
    })
    expect(keywords.locator("#kw-session-open")).to_be_enabled()
    expect(keywords.locator("#kw-picked")).to_contain_text("2 keyword")
    assert keywords.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    keywords.locator("#kw-provider").select_option("google_planner_web")
    keywords.locator("#kw-seed").fill("expired session test")
    keywords.locator("#kw-run").click()
    expect(keywords.locator("#kw-notice")).to_contain_text("Google đã từ chối phiên Keyword Planner")
    expect(keywords.locator("#kw-cap")).to_contain_text("Google từ chối phiên ở lần tra trước")
    expect(keywords.locator("#kw-planner-setup")).to_contain_text("Nạp lại tệp phiên Google")
    expect(keywords.locator("#kw-picked")).to_contain_text("2 keyword")
    expect(keywords.locator("#kw-run")).to_be_disabled()
    keywords.locator("#kw-reload-planner").click()
    expect(keywords.locator("#kw-notice")).to_contain_text("vẫn là phiên Google đã từ chối")
    expect(keywords.locator("#kw-run")).to_be_disabled()
    assert len(planner_calls)==4
    keyword_sources["google_planner_web"]=False
    keyword_setup["x-onelab-planner-config"]="wrong_scope"
    del keyword_setup["x-onelab-planner-status"]
    keywords.locator("#kw-reload-planner").click()
    expect(keywords.locator("#kw-cap")).to_contain_text("cần kiểm tra tệp phiên")
    expect(keywords.locator("#kw-planner-setup")).to_contain_text("phạm vi Hoa Kỳ, tiếng Anh và Google Search")
    expect(keywords.locator("#kw-run")).to_be_disabled()
    for status, hint in (("response_body", "Chọn Copy as cURL trên request Batch"),
                         ("multiple_requests", "Giữ một request Batch")):
        keyword_setup["x-onelab-planner-config"]=status
        keywords.locator("#kw-reload-planner").click()
        expect(keywords.locator("#kw-planner-setup")).to_contain_text(hint)
        expect(keywords.locator("#kw-run")).to_be_disabled()
    keyword_sources["google_planner_web"]=True
    keyword_setup["x-onelab-planner-config"]="loaded"
    keyword_setup["x-onelab-planner-status"]="unverified"
    keywords.locator("#kw-reload-planner").click()
    expect(keywords.locator("#kw-cap")).to_contain_text("đã cấu hình, chờ lượt tra xác nhận")
    expect(keywords.locator("#kw-notice")).to_contain_text("Đã nạp tệp phiên Google")
    expect(keywords.locator("#kw-seed")).to_have_value("expired session test")
    expect(keywords.locator("#kw-picked")).to_contain_text("2 keyword")
    assert planner_reloads==["loaded","wrong_scope","response_body","multiple_requests","loaded"]
    assert len(planner_calls)==4
    keywords.locator("#kw-seed").fill(planner_keyword)
    keywords.locator("#kw-run").click()
    expect(keywords.locator("#kw-cap")).to_contain_text("Google đã trả kết quả ở lần tra trước")
    expect(keywords.locator("#kw-picked")).to_contain_text("2 keyword")
    assert len(planner_calls)==5
    keywords.locator("#kw-seed").fill("daily cap")
    keywords.locator("#kw-run").click()
    expect(keywords.locator("#kw-planner-wait")).to_contain_text("00:00:00 UTC ngày 2026-12-15")
    expect(keywords.locator("#kw-run")).to_be_disabled()
    assert len(planner_calls)==6
    keywords.locator("#kw-handoff").click()
    expect(keywords.locator("#keywords")).to_contain_text("Volume 0")
    expect(keywords.locator("#keywords")).to_contain_text("Volume 120")

    listings=archived.locator("#op-retail-comparisons > details")
    observed_on=(datetime.now(timezone.utc)-timedelta(days=2)).date().isoformat()
    products=[
        {"title":"Simplify shoe boxes","variant":"White drop-front","pack":"12","priceUsd":"26.99","date":observed_on,
         "availability":"in_stock","url":"https://www.target.com/p/simplify-set-of-12-drop-front-shoe-box-white/-/A-89910020"},
        {"title":"SONGMICS shoe boxes","variant":"Clear/white","pack":"12","priceUsd":"","date":observed_on,
         "availability":"out_of_stock","url":"https://www.target.com/p/-/A-90992216"},
    ]
    for product in products:
        archived.locator("#op-retail-add").click()
        for key,value in product.items():
            field=listings.last.locator(f'[data-key="{key}"]')
            if key=="availability":
                field.select_option(value)
            else:
                field.fill(value)
    expect(listings.first.locator("summary")).to_contain_text("12 món · 26,99")
    expect(listings.first.locator(".op-muted")).to_contain_text("2,25")
    expect(listings.last.locator("summary")).to_contain_text("Chưa có giá")
    expect(listings.last.locator(".op-muted")).to_be_hidden()
    archived.locator("#op-save").click()
    expect(archived.locator("#op-status")).to_contain_text("Đã lưu bản 6")
    archived.reload()
    expect(listings).to_have_count(2)
    listings.first.locator("summary").click()
    expect(listings.first.get_by_role("link",name="Mở trang sản phẩm")).to_have_attribute("href","https://www.target.com/p/-/A-89910020")
    expect(listings.first.locator('[data-key="date"]')).to_have_value(observed_on)
    assert archived.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    with archived.expect_download() as listing_report:
        archived.locator("#op-export").click()
    listing_path=Path(scratch)/"retail-comparisons.json"
    listing_report.value.save_as(listing_path)
    quotes=json.loads(listing_path.read_text(encoding="utf-8"))["retailComparisons"]
    assert [(row["pack"],row["priceUsd"],row["availability"]) for row in quotes]==[(12,26.99,"in_stock"),(12,None,"out_of_stock")]

    rack_record=archived.request.get(case_url).json()
    loss_case_url=args.base+"api/opportunities/"+str(uuid4())
    weaker={**rack_record["data"],"title":"Bracket with insufficient margin","price":8,"fees":0,"returns":0,"handling":0,
            "offerCosts":{**rack_record["data"]["offerCosts"],"zip":"94107"}}
    created=archived.request.put(loss_case_url,headers=same_origin,data={"revision":0,"data":weaker,"recordMeasurement":True})
    assert created.ok, created.text()
    compare=ctx.new_page()
    compare.on("pageerror",lambda error:failures.append(str(error)))
    compare.goto(original)
    compare_title=compare.locator('[data-field="title"]')
    expect(compare_title).to_have_value("Slim towel rack V3")
    compare_title.fill("Local draft title")
    compare.locator("#op-compare > summary").click()
    first,second,third=[compare.locator("#op-compare-"+slot) for slot in ("first","second","third")]
    run_compare=compare.locator("#op-compare-run")
    first.select_option(label="Slim towel rack V3 · Bản 6")
    expect(run_compare).to_be_disabled()
    expect(second.get_by_role("option",name="Slim towel rack V3 · Bản 6")).to_have_attribute("disabled","")
    second.select_option(label=related_keyword+" · Bản 1")
    third.select_option(label="Bracket with insufficient margin · Bản 1")
    run_compare.click()
    cards=compare.locator("#op-compare-results article")
    expect(cards).to_have_count(3)
    expect(cards.nth(0)).to_contain_text("ZIP 10001")
    expect(cards.nth(0)).to_contain_text("2 ghi nhận giá chào bán")
    expect(cards.nth(0)).to_contain_text("Kế hoạch kiểm mẫu")
    expect(cards.nth(0)).to_contain_text(rack_record["data"]["metric"])
    expect(cards.nth(0)).to_contain_text(rack_record["data"]["protocol"])
    expect(cards.nth(0)).to_contain_text("Đạt phép thử đã chốt")
    expect(cards.nth(1)).to_contain_text("Keyword Planner US")
    expect(cards.nth(1)).to_contain_text("chưa có volume")
    expect(cards.nth(2)).to_contain_text("ZIP 94107")
    expect(cards.nth(2)).to_contain_text("Dừng hoặc sửa giả thuyết")
    expect(cards.nth(2).get_by_role("button",name="Chọn để kiểm mẫu")).to_have_count(0)
    cards.nth(2).locator("summary").click()
    expect(cards.nth(2)).to_contain_text("Lãi đóng góp bằng 0 hoặc âm")
    assert compare.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    expect(compare_title).to_have_value("Local draft title")
    compare.once("dialog",lambda dialog:dialog.dismiss())
    cards.nth(1).get_by_role("button",name="Mở hồ sơ").click()
    expect(compare_title).to_have_value("Local draft title")
    assert compare.request.get(case_url).json()["revision"]==6

    library_picks=compare.locator("#op-library-compare")
    expect(library_picks.locator("li")).to_have_count(3)
    for slot in (first,second,third):
        slot.select_option("")
    expect(library_picks).to_be_hidden()
    compare.locator("#op-compare > summary").click()
    case_search=compare.locator("#op-library-query")
    search_cases=compare.get_by_role("button",name="Tìm hồ sơ",exact=True)
    open_comparison=compare.locator("#op-library-compare-run")
    for name in ("Slim towel rack V3",related_keyword,"Bracket with insufficient margin"):
        case_search.fill(name)
        search_cases.click()
        pick=compare.get_by_role("button",name="So sánh hồ sơ "+name,exact=True)
        expect(pick).to_have_attribute("aria-pressed","false")
        pick.click()
        expect(pick).to_have_attribute("aria-pressed","true")
    expect(library_picks.locator("li span")).to_have_text(["Slim towel rack V3",related_keyword,"Bracket with insufficient margin"])
    compare.get_by_role("button",name="Bỏ so sánh hồ sơ Bracket with insufficient margin",exact=True).click()
    expect(pick).to_have_attribute("aria-pressed","false")
    expect(compare.get_by_role("button",name="Bỏ so sánh hồ sơ "+related_keyword,exact=True)).to_be_focused()
    pick.click()
    open_comparison.click()
    expect(compare.locator("#op-compare")).to_be_focused()
    expect(cards.locator("h3")).to_have_text(["Slim towel rack V3",related_keyword,"Bracket with insufficient margin"])
    expect(compare_title).to_have_value("Local draft title")
    assert compare.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    moved=compare.request.put(loss_case_url,headers=same_origin,data={"revision":1,"archived":True})
    assert moved.ok, moved.text()
    run_compare.click()
    expect(cards.nth(2)).to_contain_text("Hồ sơ vừa được chuyển vào lưu trữ")
    expect(compare.locator("#op-compare-status")).to_contain_text("Đọc được 2 / 3 hồ sơ")
    compare.locator("#op-compare-reload").click()
    expect(third.get_by_role("option",name="Bracket with insufficient margin · Bản 1")).to_have_count(0)
    expect(library_picks.locator("li")).to_have_count(2)
    run_compare.click()
    expect(cards).to_have_count(2)
    compare.once("dialog",lambda dialog:dialog.accept())
    cards.nth(1).get_by_role("button",name="Mở hồ sơ").click()
    expect(compare_title).to_have_value(related_keyword)
    expect(compare_title).to_be_focused()

    sample_case_id=str(uuid4())
    sample_case_url=args.base+"api/opportunities/"+sample_case_id
    sample_data={**rack_record["data"],"title":"Bracket sample candidate","alternativeUrl":"https://www.target.com/p/-/A-87429151",
                 "alternativeDate":observed_on,"gap":"Current hooks bunch towels at the edge."}
    created=compare.request.put(sample_case_url,headers=same_origin,data={"revision":0,"data":sample_data,"recordMeasurement":True})
    assert created.ok and created.json()["assessment"]["state"]=="sample"
    before_sample=compare.request.get(args.base+"api/workspace").json()
    compare.locator("#op-compare-reload").click()
    third.select_option(label="Bracket sample candidate · Bản 1")
    run_compare.click()
    sample_card=cards.filter(has=compare.get_by_role("heading",name="Bracket sample candidate",exact=True))
    prepare_sample=sample_card.get_by_role("button",name="Chọn để kiểm mẫu",exact=True)
    prepare_sample.click()
    sample_section=compare.locator("#op-sample-decision")
    choose=compare.locator("#op-sample-case")
    reason=compare.locator("#op-sample-reason")
    decision=compare.locator("#op-sample-current")
    expect(sample_section).to_be_focused()
    expect(decision).to_contain_text("Chưa lưu quyết định kiểm mẫu")
    expect(choose).to_have_value(sample_case_id+"|1")
    expect(compare.locator("#op-sample-save")).to_be_disabled()
    assert compare.request.get(args.base+"api/opportunities/sample-decision").json()["decision"] is None
    reason.fill("Measure clearance on a second door.")
    compare.locator("#op-sample-save").click()
    expect(decision).to_contain_text("Bracket sample candidate · Bản hồ sơ 1")
    expect(decision).to_contain_text("Đang ưu tiên kiểm mẫu")

    sample_board=ctx.new_page()
    sample_board.on("pageerror",lambda error:failures.append(str(error)))
    sample_board.goto(args.base+"#board")
    board_sample=sample_board.locator("#board-sample-body")
    expect(board_sample).to_contain_text("Đang ưu tiên kiểm mẫu")
    expect(board_sample).to_contain_text("Measure clearance on a second door.")
    expect(board_sample.get_by_role("link",name="Bracket sample candidate")).to_have_attribute("href","./opportunity.html#case="+sample_case_id)
    prepare=board_sample.get_by_role("button",name="Xem trước SKU ứng viên")
    sample_board.route("**/api/opportunities/sample-decision",lambda route:route.fulfill(status=503,json={"error":"storage_unavailable"}))
    sample_board.locator("#board-sample-reload").click()
    expect(sample_board.locator("#board-sample-status")).to_contain_text("Chưa làm mới được quyết định")
    expect(board_sample).to_contain_text("Measure clearance on a second door.")
    expect(sample_board.locator("#board-case-rows")).to_contain_text("Bracket sample candidate")
    expect(prepare).to_have_count(0)
    sample_board.unroute("**/api/opportunities/sample-decision")
    sample_board.locator("#board-sample-reload").click()
    prepare.click()
    expect(sample_board.locator("#editor h2")).to_have_text("Xem trước SKU ứng viên")
    expect(sample_board.locator('#editor [name="name"]')).to_have_value("Bracket sample candidate")
    expect(sample_board.locator("#editor .intake-summary")).to_contain_text("Bản 1")
    sample_board.locator("#editor").get_by_role("button",name="Hủy",exact=True).click()
    sample_board.goto(args.base+"#board")
    expect(prepare).to_be_enabled()

    updated=compare.request.put(sample_case_url,headers=same_origin,data={"revision":1,"data":{**sample_data,"title":"Bracket sample candidate V2"}})
    assert updated.ok
    prepare.click()
    expect(sample_board.locator("#modal")).to_be_hidden()
    expect(board_sample).to_contain_text("Cần xác nhận lại")
    expect(board_sample).to_contain_text("Hồ sơ hiện tại là bản 2 · Bracket sample candidate V2")
    expect(prepare).to_have_count(0)
    board_sample.get_by_role("link",name="Mở quyết định kiểm mẫu").click()
    expect(sample_board.locator("#op-sample-current")).to_contain_text("Cần xác nhận lại")
    expect(sample_board.locator("#op-sample-decision")).to_be_focused()
    def outside_recent_cases(route):
        response=route.fetch()
        view=response.json()
        view['cases']=[item for item in view['cases'] if item['id']!=sample_case_id]
        route.fulfill(response=response,json=view)
    sample_board.route('**/api/opportunities',outside_recent_cases)
    sample_board.get_by_role('button',name='Chọn bản 2 để kiểm mẫu',exact=True).click()
    expect(sample_board.locator('#op-sample-case')).to_have_value(sample_case_id+'|2')
    expect(sample_board.locator('#op-sample-status')).to_contain_text('Đã chọn hồ sơ bản 2')
    expect(sample_board.locator('#op-sample-save')).to_be_disabled()
    sample_board.unroute('**/api/opportunities',outside_recent_cases)
    reason.fill("Check a different bracket before choosing a sample.")
    prepare_sample.click()
    expect(decision).to_contain_text("Cần xác nhận lại")
    expect(compare.locator("#op-sample-status")).to_contain_text("Bản hồ sơ vừa so sánh đã đổi")
    expect(choose).to_have_value("")
    expect(reason).to_have_value("Check a different bracket before choosing a sample.")
    expect(compare.locator("#op-sample-save")).to_be_disabled()
    expect(choose.locator(f'option[value="{sample_case_id}|1"]')).to_have_count(0)
    expect(choose.locator(f'option[value="{sample_case_id}|2"]')).to_have_count(1)
    choose.select_option(value="none")
    compare.locator("#op-sample-save").click()
    expect(decision).to_contain_text("Đã ghi nhận chưa chọn mẫu")
    compare.reload()
    compare.locator("#op-sample-decision > summary").click()
    expect(decision).to_contain_text("Check a different bracket before choosing a sample.")
    compare.locator("#op-sample-history > summary").click()
    expect(compare.locator("#op-sample-history-list")).to_contain_text("Bracket sample candidate · Bản hồ sơ 1")
    assert compare.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert compare.request.get(args.base+"api/workspace").json()==before_sample
    sample_board.goto(args.base+"#board")
    expect(board_sample).to_contain_text("Chưa có ứng viên phù hợp")
    expect(board_sample).to_contain_text("Check a different bracket before choosing a sample.")
    assert sample_board.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    sourcing=ctx.new_page()
    sourcing.on("pageerror",lambda error:failures.append(str(error)))
    sourcing.goto(args.base+"#box")
    if sourcing.locator("#current").input_value()!=candidate["id"]:
        sourcing.locator("#current").select_option(candidate["id"])
        sourcing.goto(args.base+"#box")
    supplier_rows=sourcing.get_by_role("row").filter(has_text="Fixture Studio")
    old_supplier=supplier_rows.filter(has_text="hồ sơ bản 2")
    old_supplier.get_by_role("button",name="Áp dụng",exact=True).click()
    sourcing.locator("#editor").get_by_role("button",name="Xác nhận",exact=True).click()
    sourcing.get_by_role("button",name="Ghi kết quả",exact=True).click()
    source_editor=sourcing.locator("#editor")
    for item in source_editor.locator(".sample-checklist select").all():
        item.select_option("pass")
    source_editor.locator('[name="note"]').fill("Sample fits the tested bracket configuration.")
    source_editor.get_by_role("button",name="Lưu",exact=True).click()
    expect(sourcing.locator("#sync")).to_contain_text("Đã lưu")
    offer_7={**rack_record["data"],"offerCosts":{**rack_record["data"]["offerCosts"],"unitPrice":7.25}}
    offer_7["supplierQuotes"]=[{**quote_record["data"]["supplierQuotes"][0],"quoteLabel":"Unchanged Alternative",
        "supplierSku":"SAME-ALT","variantSpec":offer_7["variantSpec"],"zip":offer_7["offerCosts"]["zip"]}]
    response=sourcing.request.put(case_url,headers=same_origin,data={"revision":6,"data":offer_7})
    assert response.ok and response.json()["revision"]==7
    check_source=sourcing.get_by_role("button",name="Kiểm tra báo giá mới từ hồ sơ",exact=True)
    check_source.click()
    expect(source_editor).to_contain_text("Báo giá đang áp dụng")
    expect(source_editor).to_contain_text("$7.25 nhập")
    unchanged_alternative=source_editor.get_by_role("checkbox",name="Báo giá đối chiếu · Unchanged Alternative",exact=False)
    unchanged_alternative.check()
    offer_8={**offer_7,"offerCosts":{**offer_7["offerCosts"],"unitPrice":8.25}}
    response=sourcing.request.put(case_url,headers=same_origin,data={"revision":7,"data":offer_8})
    assert response.ok and response.json()["revision"]==8
    source_editor.get_by_role("button",name="Chép báo giá",exact=True).click()
    expect(source_editor.get_by_role("status")).to_contain_text("Hồ sơ đã có bản mới")
    expect(source_editor.get_by_role("status")).to_be_focused()
    expect(supplier_rows).to_have_count(1)
    expect(source_editor).to_contain_text("$8.25 nhập")
    new_price=source_editor.get_by_role("checkbox",name="Báo giá chính",exact=False)
    expect(new_price).not_to_be_checked()
    expect(unchanged_alternative).to_be_checked()
    unchanged_alternative.uncheck()
    source_editor.get_by_role("button",name="Chép báo giá",exact=True).click()
    expect(source_editor.locator("#err")).to_contain_text("Chọn ít nhất một báo giá")
    new_price.check()
    source_editor.get_by_role("button",name="Chép báo giá",exact=True).click()
    refreshed_supplier=supplier_rows.filter(has_text="hồ sơ bản 8")
    expect(refreshed_supplier).to_contain_text("$13.00")
    expect(old_supplier).to_contain_text("Đang áp dụng")
    expect(old_supplier).to_contain_text("Có bản mới hơn")
    expect(sourcing.locator(".quote-applied")).to_contain_text("$11.50 / đơn · hồ sơ bản 2")
    expect(sourcing.locator("#sync")).to_contain_text("Đã lưu")
    saved_before_apply=sourcing.request.get(args.base+"api/workspace").json()
    kept=next(p for p in saved_before_apply["state"]["products"] if p["id"]==candidate["id"])
    assert kept["costs"]["unit"]==6.75 and kept["sample"]["result"]=="pass"
    refreshed_supplier.get_by_role("button",name="Áp dụng",exact=True).click()
    preview=sourcing.locator("#quote-apply-preview")
    expect(preview.get_by_role("row").filter(has_text="ZIP giao hàng").locator("td")).to_have_text(["ZIP giao hàng","10001","10001"])
    expect(preview.get_by_role("row").filter(has_text="Giá vốn đến tay / đơn").locator("td")).to_have_text(
        ["Giá vốn đến tay / đơn","$11.50","$13.00"])
    expect(preview.get_by_role("row").filter(has_text="Lãi đóng góp trước CAC").locator("td")).to_have_text(
        ["Lãi đóng góp trước CAC","$18.50","$17.00"])
    expect(source_editor).to_contain_text("Kết quả mẫu vẫn khớp")
    assert source_editor.evaluate("node => node.scrollWidth <= node.clientWidth")
    source_editor.get_by_role("button",name="Hủy",exact=True).click()
    assert sourcing.request.get(args.base+"api/workspace").json()==saved_before_apply
    refreshed_supplier.get_by_role("button",name="Áp dụng",exact=True).click()
    source_editor.get_by_role("button",name="Xác nhận",exact=True).click()
    expect(refreshed_supplier).to_contain_text("Đang áp dụng")
    expect(sourcing.locator(".quote-applied")).to_contain_text("$13.00 / đơn · hồ sơ bản 8")
    expect(sourcing.locator("#sync")).to_contain_text("Đã lưu")
    refreshed=next(p for p in sourcing.request.get(args.base+"api/workspace").json()["state"]["products"] if p["id"]==candidate["id"])
    assert refreshed["costs"]["unit"]==8.25 and refreshed["sample"]["quote"]==refreshed["selected"]
    assert refreshed["sample"]["note"]==kept["sample"]["note"]
    sourcing.reload()
    expect(refreshed_supplier).to_contain_text("Đang áp dụng")
    expect(old_supplier).not_to_contain_text("Đang áp dụng")
    assert sourcing.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    archived.reload()
    expect(listings).to_have_count(2)
    archived.locator("#op-archive").click()
    expect(archived.locator("#op-retail-add")).to_be_disabled()
    expect(listings.first.locator('[data-key="priceUsd"]')).to_be_disabled()
    expect(listings.first.locator(".op-link")).to_have_attribute("href","https://www.target.com/p/-/A-89910020")

    draft_page=ctx.new_page()
    draft_page.on("pageerror",lambda error:failures.append(str(error)))
    draft_page.goto(args.base+"#store")
    draft_ready,conflicting=draft_page.evaluate("""()=>{
      const p=Lab.demoState().products[0],other=Lab.draftProduct('Same default handle','QA-DRAFT');
      Object.assign(p,{sku:'-QA_DRAFT',metrics:[],orders:[],evidence:Lab.sources.slice(0,4).map((source,i)=>({
        id:'draft-proof-'+i,source,date:Lab.day(),url:'https://source-'+i+'.example.org/',note:'Synthetic launch evidence'
      }))});
      p.offer={...p.offer,title:'Shelf bracket, "4 mm"',policy:'Fixture delivery and return terms.'};
      delete p.checkoutReview;
      Lab.recordSample(p,{date:Lab.day(),note:'Sample passed in a local test.',result:'pass'});
      p.checks[2]=true;
      return [p,other];
    }""")
    workspace=draft_page.request.get(args.base+"api/workspace").json()
    workspace["state"]["products"].extend([draft_ready,conflicting])
    workspace["state"]["active"]=workspace["state"]["nominee"]=draft_ready["id"]
    saved=draft_page.request.put(args.base+"api/workspace",headers=same_origin,data={"revision":workspace["revision"],"state":workspace["state"]})
    assert saved.ok
    draft_page.reload()
    expect(draft_page.locator("#content .draft-blockers")).to_contain_text("Handle qa-draft trùng với SKU QA-DRAFT")
    draft_page.locator("#current").select_option(conflicting["id"])
    expect(draft_page.locator("#sync")).to_contain_text("Đã lưu")
    draft_page.get_by_role("button",name="Xem trước CSV nháp",exact=True).click()
    preview=draft_page.locator("#shopify-draft-preview")
    expect(preview.locator(".draft-blockers")).to_contain_text("Thử mẫu thật và ghi kết quả")
    expect(preview.locator(".draft-blockers")).to_contain_text("Điền mô tả sản phẩm")
    expect(draft_page.get_by_role("button",name="Tải CSV nháp",exact=True)).to_have_count(0)
    preview.get_by_role("button",name="Mở Lợi nhuận",exact=True).click()
    draft_page.wait_for_url(args.base+"#wallet")
    expect(draft_page.locator("#modal")).to_be_hidden()
    draft_page.locator("#current").select_option(draft_ready["id"])
    expect(draft_page.locator("#sync")).to_contain_text("Đã lưu")
    draft_page.goto(args.base+"#store")
    draft_page.get_by_role("button",name="Xem trước CSV nháp",exact=True).click()
    expect(preview).to_contain_text("Handle qa-draft trùng với SKU QA-DRAFT")
    expect(draft_page.get_by_role("button",name="Tải CSV nháp",exact=True)).to_have_count(0)
    preview.get_by_role("button",name="Mở thiết lập bản nháp",exact=True).click()
    draft_page.locator('#editor [name="handle"]').fill("shelf-bracket-4mm")
    draft_page.locator("#editor").get_by_role("button",name="Lưu",exact=True).click()
    expect(draft_page.locator("#sync")).to_contain_text("Đã lưu")
    expect(draft_page.locator("#content")).to_contain_text("Đủ điều kiện tải CSV nháp cho SKU này.")
    draft_page.get_by_role("button",name="Xem trước CSV nháp",exact=True).click()
    expect(preview).to_contain_text("/products/shelf-bracket-4mm")
    expect(preview).to_contain_text("Nháp · 1 biến thể")
    assert draft_page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    with draft_page.expect_download() as draft_export:
        draft_page.get_by_role("button",name="Tải CSV nháp",exact=True).click()
    output=Path(scratch)/"workspace-shopify-draft.csv"
    draft_export.value.save_as(output)
    product=list(csv.DictReader(StringIO(output.read_text(encoding="utf-8"))))
    assert len(product)==1 and product[0]["Title"]=='Shelf bracket, "4 mm"'
    assert product[0]["SKU"]=="-QA_DRAFT" and product[0]["URL handle"]=="shelf-bracket-4mm"
    assert product[0]["Price"]=="39.00" and product[0]["Status"]=="draft" and product[0]["Published on online store"]=="false"
    draft_page.reload()
    draft_page.get_by_role("button",name="Xem trước CSV nháp",exact=True).click()
    expect(preview).to_contain_text("/products/shelf-bracket-4mm")
    draft_page.get_by_role("button",name="Đóng",exact=True).click()
    revision=draft_page.request.get(args.base+"api/workspace").json()["revision"]
    draft_page.get_by_role("button",name="Đối chiếu CSV từ Shopify",exact=True).click()
    catalog_file=draft_page.locator("#shopify-catalog-file")
    comparison=draft_page.locator("#shopify-catalog-result")
    save_review=draft_page.locator("#editor").get_by_role("button",name="Lưu kết quả đối chiếu",exact=True)
    expect(save_review).to_be_disabled()
    header="URL handle,Title,Published on online store,Option1 value,SKU,Price,Status,Product image URL\n"
    row='shelf-bracket-4mm,"Shelf bracket, ""4 mm""",false,Default Title,-QA_DRAFT,39.00,draft,\n'
    image="shelf-bracket-4mm,,,,,,,https://example.org/image.jpg\n"

    def load_catalog(content):
        catalog_file.set_input_files({"name":"products_export.csv","mimeType":"text/csv","buffer":content.encode("utf-8")})

    load_catalog(header+row.replace("false","true").replace("39.00","41.00").replace(",draft,",",active,")+image+
                 "other-handle,Other rack,false,Default Title,-QA_DRAFT,39.00,draft,\n")
    expect(comparison).to_contain_text("Xác nhận USD để so giá")
    draft_page.locator("#shopify-base-usd").check()
    expect(comparison.get_by_role("row",name="Giá cơ sở 39.00 41.00 Cần kiểm tra")).to_be_visible()
    expect(comparison.get_by_role("row",name="Trạng thái draft active Cần kiểm tra")).to_be_visible()
    expect(comparison).to_contain_text("other-handle")
    load_catalog(header+row.replace("shelf-bracket-4mm","changed-handle"))
    expect(comparison).to_contain_text("Không tìm thấy handle shelf-bracket-4mm")
    expect(comparison).to_contain_text("changed-handle")
    load_catalog("Name,Email\nSample,sample@example.invalid\n")
    expect(comparison).to_contain_text("CSV sản phẩm cần đúng một cột url handle")
    expect(comparison).not_to_contain_text("sample@example.invalid")
    expect(save_review).to_be_disabled()
    load_catalog(header+row.replace("Default Title","Gray")+image)
    expect(comparison.get_by_role("row",name="Cấu hình biến thể Default Title Gray Cần kiểm tra")).to_be_visible()
    expect(comparison).to_contain_text("Cần kiểm tra các mục bên dưới")
    market_headers=",Included / United States,Price / United States,Compare-at price / United States\n"
    load_catalog(header.rstrip()+market_headers+row.rstrip()+",true,42.00,49.00\n"+image)
    expect(comparison).to_contain_text("Bản nháp cơ sở khớp · Xem giá theo thị trường")
    expect(comparison.get_by_role("row",name="United States Có 42.00 49.00")).to_be_visible()
    expect(comparison.get_by_role("row",name="Giá cơ sở 39.00 39.00")).to_be_visible()
    load_catalog(header+row+image)
    expect(comparison).to_contain_text("Bản nháp khớp với tệp Shopify")
    assert draft_page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert draft_page.locator("#modal").evaluate("element => element.scrollWidth <= element.clientWidth")
    assert draft_page.request.get(args.base+"api/workspace").json()["revision"]==revision
    load_catalog(header.rstrip()+market_headers+row.replace("39.00","41.00").rstrip()+",true,42.00,49.00\n"+image)
    expect(comparison.get_by_role("row",name="Giá cơ sở 39.00 41.00 Cần kiểm tra")).to_be_visible()
    save_review.click()
    expect(draft_page.locator("#sync")).to_contain_text("Đã lưu")
    draft_page.reload()
    saved_review=draft_page.locator(".saved-shopify-review")
    expect(saved_review).to_contain_text("Cần kiểm tra lại · Giá cơ sở")
    expect(saved_review).to_contain_text("Tệp có giá riêng theo thị trường")
    stored_review=draft_page.request.get(args.base+"api/workspace").json()["state"]
    catalog_review=next(p["catalogReview"] for p in stored_review["products"] if p["id"]==draft_ready["id"])
    assert catalog_review["findings"]==["price"] and catalog_review["marketPrices"] is True
    assert set(catalog_review)=={"date","sku","title","price","handle","findings","marketPrices"}
    draft_page.get_by_role("button",name="Sửa bản nháp",exact=True).click()
    draft_page.locator('#editor [name="handle"]').fill("shelf-bracket-review-4mm")
    draft_page.locator("#editor").get_by_role("button",name="Lưu",exact=True).click()
    expect(draft_page.locator("#sync")).to_contain_text("Đã lưu")
    expect(saved_review).to_contain_text("Bản nháp đã đổi từ lần đối chiếu")
    expect(saved_review).to_contain_text("/products/shelf-bracket-4mm")

    period_page=ctx.new_page()
    period_page.on("pageerror",lambda error:failures.append(str(error)))
    period_page.goto(args.base+"#chart")
    product,matched_date,other_date,report_date,paid_date,recent_from,today_date,older_date=period_page.evaluate("""()=>{
      const p=Lab.draftProduct('Reconciliation fixture','QA-RECON');
      const matched=Lab.day(-5),other=Lab.day(-4),report=Lab.day(-3),paid=Lab.day(-2);
      const source={kind:'single',zip:'10001',variant:'4 mm bracket',moq:1,note:'Delivery quote for one test order',ship:4,duty:0,days:6};
      p.costs.price=29;
      p.quotes=[{...source,id:'aging-quote',name:'Aging supplier fixture',quotedOn:Lab.day(-26),unit:8},
        {...source,id:'fresh-quote',name:'Fresh supplier fixture',quotedOn:Lab.day(),unit:9}];
      Lab.applyQuote(p,p.quotes[0]);
      p.metrics=[{date:paid,channel:'tiktok',medium:'organic',creative:'total',
       sessions:12,cart:3,checkout:2,orders:2,customers:2,refundOrders:0,revenue:80,refunds:10,cost:25,content:2,spend:0},
       ...[[Lab.day(-10),10,25],[Lab.day(-100),90,20]].map(([date,revenue,cost])=>({
        date,channel:'tiktok',medium:'organic',creative:'total',sessions:4,cart:1,checkout:1,orders:1,
        customers:1,refundOrders:0,revenue,refunds:0,cost,content:0,spend:0})),
       ...[report,matched].map(date=>({date,channel:'tiktok',medium:'organic',creative:'total',
        sessions:3,cart:0,checkout:0,orders:0,customers:0,refundOrders:0,revenue:0,refunds:0,cost:0,content:0,spend:0}))];
      p.orders=[
       {ref:'RECON-MATCHED',date:matched,due:'',qty:1,paid:0,refunded:0,status:Lab.statusList[7],note:''},
       {ref:'RECON-OTHER',date:other,due:'',qty:1,paid:0,refunded:0,status:Lab.statusList[7],note:''},
       {ref:'RECON-PAID',date:paid,due:'',qty:1,paid:45,refunded:45,status:Lab.statusList[5],note:''}
      ];
      return [p,matched,other,report,paid,Lab.day(-6),Lab.day(),Lab.day(-10)];
    }""")
    workspace=period_page.request.get(args.base+"api/workspace").json()
    workspace["state"]["products"].append(product)
    workspace["state"]["active"]=product["id"]
    saved=period_page.request.put(args.base+"api/workspace",headers=same_origin,data={"revision":workspace["revision"],"state":workspace["state"]})
    assert saved.ok,saved.text()
    period_page.reload()
    period_page.goto(args.base+"#home")
    performance=period_page.locator(".overview-performance")
    period_picker=period_page.locator("#overview-period")
    measure_picker=period_page.locator("#overview-measure")
    coverage=period_page.locator("#overview-coverage")
    expect(period_picker).to_have_value("7")
    expect(coverage).to_contain_text("3 ngày có báo cáo · 4 ngày thiếu báo cáo")
    expect(performance.locator(".kpi strong")).to_have_text(["$70.00","$43.00","11.1%","$10.00"])
    performance.get_by_text("Xem số theo ngày",exact=True).click()
    daily=performance.locator(".overview-analysis details tbody tr")
    expect(daily).to_have_count(7)
    expect(daily.get_by_text("—",exact=True)).to_have_count(8)
    expect(daily.get_by_text("$0.00",exact=True)).to_have_count(4)
    comparison=period_page.locator("#overview-comparison")
    comparison.get_by_text("So với kỳ trước",exact=True).click()
    expect(comparison).to_contain_text("1/7 ngày có báo cáo")
    expect(comparison).to_contain_text("3/7 ngày có báo cáo")
    expect(comparison).to_contain_text("Cần có báo cáo đủ 7 ngày")
    expect(comparison.locator("tbody tr").first.locator("td")).to_have_text(["Doanh thu thuần","$10.00","$70.00","—"])
    comparison.get_by_role("button",name="Mở kỳ trước trong Đo lường",exact=True).click()
    expect(period_page.locator("#metric-range-filter")).to_be_focused()
    expect(period_page.locator(".kpis .kpi strong").nth(2)).to_have_text("-$375.00")
    period_page.goto(args.base+"#home")
    period_picker.focus()
    period_picker.press("ArrowDown")
    expect(period_picker).to_have_value("30")
    expect(period_picker).to_be_focused()
    expect(coverage).to_contain_text("4 ngày có báo cáo · 26 ngày thiếu báo cáo")
    expect(performance.locator(".kpi strong")).to_have_text(["$80.00","$28.00","13.6%","$10.00"])
    expect(performance.locator("section").last).to_contain_text("$28.00")
    measure_picker.select_option("profit")
    expect(performance.locator("#overview-trend-title")).to_have_text("Lãi đóng góp theo ngày")
    negative=performance.locator("svg rect").filter(has=period_page.locator("title").filter(has_text="-$15.00"))
    expect(negative).to_have_count(1)
    assert negative.evaluate("""bar => {
      const getY=path=>Number(path.getAttribute('d').split(' ')[1].split('H')[0]);
      const baseline=bar.ownerSVGElement.querySelector('path[stroke="#748981"]');
      return Number(bar.getAttribute('y'))===getY(baseline)&&Number(bar.getAttribute('height'))>0;
    }""")
    period_picker.select_option("90")
    expect(performance.locator(".kpi strong").first).to_have_text("$80.00")
    period_picker.select_option("all")
    expect(comparison).to_have_count(0)
    expect(performance.locator("#overview-trend-title")).to_have_text("Lãi đóng góp theo tháng")
    expect(performance.locator(".kpi strong")).to_have_text(["$170.00","$98.00","15.4%","$10.00"])
    assert period_page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    period_picker.select_option("custom")
    custom_from=period_page.locator("#overview-from")
    custom_to=period_page.locator("#overview-to")
    expect(custom_to).to_have_value(today_date)
    custom_from.fill(today_date)
    custom_to.fill(older_date)
    expect(performance.get_by_role("status")).to_contain_text("Chọn hai ngày hợp lệ")
    expect(performance.get_by_role("button",name="Mở Đo lường",exact=True)).to_be_disabled()
    custom_from.fill(older_date)
    expect(performance.locator(".kpi strong")).to_have_text(["$10.00","-$15.00","25.0%","$0.00"])
    expect(coverage).to_contain_text("1 ngày có báo cáo")
    expect(performance.locator(".overview-analysis details tbody tr")).to_have_count(1)
    comparison.locator("summary").click()
    expect(comparison).to_contain_text("0/1 ngày có báo cáo")
    expect(comparison.locator("tbody tr").first.locator("td")).to_have_text(["Doanh thu thuần","—","$10.00","—"])
    custom_from.fill((datetime.fromisoformat(today_date).date()-timedelta(days=100)).isoformat())
    custom_to.fill(today_date)
    expect(performance.locator("#overview-trend-title")).to_have_text("Lãi đóng góp theo tháng")
    expect(coverage).to_contain_text("5 ngày có báo cáo · 96 ngày thiếu báo cáo")
    expect(performance.locator(".kpi strong").first).to_have_text("$170.00")
    custom_from.fill(older_date)
    custom_to.fill(older_date)
    performance.get_by_role("button",name="Mở Đo lường",exact=True).click()
    expect(period_page.locator("#metric-range-filter")).to_be_focused()
    expect(period_page.locator(".kpis .kpi strong").nth(2)).to_have_text("-$375.00")
    period_page.get_by_role("button",name="Mở đối soát",exact=True).click()
    expect(period_page.locator('#editor [name="from"]')).to_have_value(older_date)
    expect(period_page.locator('#editor [name="to"]')).to_have_value(older_date)
    period_page.keyboard.press("Escape")
    period_page.goto(args.base+"#home")
    expect(custom_from).to_have_value(older_date)
    expect(custom_to).to_have_value(older_date)
    order_in_period=performance.get_by_role("button",name="Mở sổ đơn theo kỳ",exact=True)
    order_in_period.click()
    expect(period_page.locator("#order-result-count")).to_be_focused()
    expect(period_page.locator("#order-results")).to_contain_text("Không có đơn khớp bộ lọc")
    expect(period_page.get_by_role("button",name="Xuất CSV theo kỳ",exact=True)).to_have_count(0)
    period_page.goto(args.base+"#home")
    custom_to.fill(paid_date)
    custom_from.fill(paid_date)
    performance.get_by_role("button",name="Đối soát cùng kỳ",exact=True).click()
    expect(period_page.locator('#editor [name="from"]')).to_have_value(paid_date)
    expect(period_page.locator('#editor [name="to"]')).to_have_value(paid_date)
    period_page.keyboard.press("Escape")
    order_in_period.click()
    expect(period_page.locator("#order-results")).to_contain_text("RECON-PAID")
    expect(period_page.locator("#order-results")).not_to_contain_text("RECON-OTHER")
    for label,expected in [
        ("Xuất CSV theo kỳ",["RECON-PAID"]),
        ("Xuất toàn bộ CSV",["RECON-MATCHED","RECON-OTHER","RECON-PAID"]),
    ]:
        with period_page.expect_download() as ledger_export:
            period_page.get_by_role("button",name=label,exact=True).click()
        ledger_path=Path(scratch)/"overview-ledger.csv"
        ledger_export.value.save_as(ledger_path)
        with ledger_path.open(encoding="utf-8-sig",newline="") as handle:
            assert [row["ref"] for row in csv.DictReader(handle)]==expected
        if label=="Xuất CSV theo kỳ":
            assert ledger_export.value.suggested_filename.endswith(f"-{paid_date}-{paid_date}.csv")
    period_page.get_by_label('Tìm mã đơn',exact=True).fill('recon-')
    scoped_order,=filtered_order_csv(period_page)
    assert scoped_order['ref']=='RECON-PAID' and scoped_order['filter_from']==scoped_order['filter_to']==paid_date
    period_page.get_by_role("button",name="Mở Đo lường cùng kỳ",exact=True).click()
    expect(period_page.locator("#metric-range-filter")).to_be_focused()
    expect(period_page.locator(".kpis .kpi strong").nth(1)).to_have_text("2")
    period_page.go_back()
    expect(period_page.get_by_label('Tìm mã đơn',exact=True)).to_have_value('recon-')
    expect(period_page.locator('#order-date-filter')).to_be_visible()
    expect(period_page.locator('#order-results')).not_to_contain_text('RECON-OTHER')
    period_page.go_forward()
    expect(period_page.locator('#metric-range-filter')).to_be_visible()
    period_page.get_by_role("button",name="Mở sổ đơn cùng kỳ",exact=True).click()
    expect(period_page.locator("#order-results")).to_contain_text("RECON-PAID")
    expect(period_page.locator("#order-results")).not_to_contain_text("RECON-OTHER")
    period_page.goto(args.base+"#home")
    period_picker.select_option("7")
    expect(custom_from).to_be_hidden()
    performance.get_by_role("button",name="Mở Đo lường",exact=True).click()
    expect(period_page.locator("#metric-range-filter")).to_be_focused()
    with period_page.expect_download() as overview_export:
        period_page.get_by_role("button",name="Xuất CSV",exact=True).click()
    overview_path=Path(scratch)/"overview-metrics.csv"
    overview_export.value.save_as(overview_path)
    with overview_path.open(encoding="utf-8-sig",newline="") as handle:
        exported=list(csv.DictReader(handle))
    assert len(exported)==3 and older_date not in {line["date"] for line in exported}
    assert recent_from in overview_export.value.suggested_filename and today_date in overview_export.value.suggested_filename
    period_page.get_by_role("button",name="Mở đối soát",exact=True).click()
    period=period_page.locator("#sales-period-result")
    dates_from=period_page.locator('#editor [name="from"]')
    dates_to=period_page.locator('#editor [name="to"]')
    expect(dates_from).to_have_value(recent_from)
    expect(dates_to).to_have_value(today_date)
    export_period=period_page.get_by_role("button",name="Tải CSV đối soát",exact=True)
    dates_to.fill(matched_date)
    dates_from.fill(other_date)
    expect(export_period).to_be_disabled()
    dates_from.fill(matched_date)
    dates_to.fill(paid_date)
    expect(period).to_contain_text("3 ngày cần đối chiếu")
    expect(period.locator("section").first).to_contain_text("Lãi đóng góp$43.00")
    expect(period.locator("section").last).to_contain_text("Đã hoàn$45.00")
    expect(period.get_by_role("row").filter(has_text=matched_date)).to_have_count(0)
    with period_page.expect_download() as period_export:
        export_period.click()
    period_path=Path(scratch)/"reconciliation-period.csv"
    period_export.value.save_as(period_path)
    with period_path.open(encoding="utf-8-sig",newline="") as report_file:
        days=list(csv.DictReader(report_file))
    assert [day["order_date"] for day in days]==[paid_date,report_date,other_date,matched_date]
    assert all(day["period_start"]==matched_date and day["period_end"]==paid_date for day in days)
    assert days[0]["ledger_refunded_usd"]=="45" and days[0]["marketing_contribution_usd"]=="43"
    assert days[1]["ledger_paid_orders"]=="" and days[2]["ledger_paid_orders"]=="0"
    assert days[3]["order_difference"]=="0" and days[3]["issues"]==""
    missing_report=period.get_by_role("row").filter(has_text=other_date)
    expect(missing_report).to_contain_text("Thiếu báo cáo")
    missing_report.get_by_role("button",name="Mở Đo lường",exact=True).click()
    expect(period_page.locator("#metric-date-filter")).to_contain_text("Ngày ghi số liệu "+other_date)
    expect(period_page.locator("#metric-date-filter")).to_be_focused()
    expect(period_page.locator("#content")).to_contain_text("Chưa có dòng số liệu khớp bộ lọc của ngày này")
    period_page.get_by_role("button",name="Ghi số liệu",exact=True).click()
    expect(period_page.locator('#editor [name="date"]')).to_have_value(other_date)
    period_page.locator("#editor").get_by_role("button",name="Hủy",exact=True).click()
    period_return=period_page.get_by_role("button",name="Quay lại kỳ đối soát",exact=True)
    period_return.click()
    expect(dates_from).to_have_value(matched_date)
    expect(dates_to).to_have_value(paid_date)
    missing_ledger=period.get_by_role("row").filter(has_text=report_date)
    expect(missing_ledger).to_contain_text("Chưa có trong sổ")
    missing_ledger.get_by_role("button",name="Mở sổ đơn",exact=True).click()
    expect(period_page.locator("#order-date-filter")).to_contain_text(report_date)
    expect(period_page.locator("#order-results")).to_contain_text("Không có đơn khớp bộ lọc")
    period_page.get_by_role("button",name="Thêm đơn",exact=True).click()
    expect(period_page.locator('#editor [name="date"]')).to_have_value(report_date)
    period_page.locator("#editor").get_by_role("button",name="Hủy",exact=True).click()
    period_return.click()
    expect(dates_from).to_have_value(matched_date)
    expect(dates_to).to_have_value(paid_date)
    dates_from.fill(paid_date)
    expect(period).to_contain_text("1 ngày cần đối chiếu")
    expect(period).not_to_contain_text(other_date)
    discrepancy=period.get_by_role("row").filter(has_text=paid_date)
    expect(discrepancy).to_contain_text("Lệch số đơn")
    expect(discrepancy.locator("td").nth(3)).to_have_text("+1")
    assert period_page.locator("#modal").evaluate("el => el.scrollWidth <= el.clientWidth")
    discrepancy.get_by_role("button",name="Mở Đo lường",exact=True).click()
    with period_page.expect_download() as sliced:
        period_page.get_by_role("button",name="Xuất CSV",exact=True).click()
    filtered_metrics=Path(scratch)/"metrics-for-reconciliation.csv"
    sliced.value.save_as(filtered_metrics)
    with filtered_metrics.open(encoding="utf-8-sig",newline="") as handle:
        assert [item["date"] for item in csv.DictReader(handle)]==[paid_date]
    period_return.click()
    expect(dates_from).to_have_value(paid_date)
    expect(dates_to).to_have_value(paid_date)
    period.get_by_role("button",name="Mở sổ đơn",exact=True).click()
    expect(period_page.locator("#order-date-filter")).to_contain_text(paid_date)
    expect(period_page.locator("#order-results")).to_contain_text("RECON-PAID")
    expect(period_page.locator("#order-results")).not_to_contain_text("RECON-OTHER")
    period_page.get_by_role("button",name="Mở Đo lường cùng ngày",exact=True).click()
    expect(period_page.locator("#metric-date-filter")).to_contain_text(paid_date)
    period_page.get_by_role("button",name="Mở sổ đơn cùng ngày",exact=True).click()
    expect(period_page.locator("#order-date-filter")).to_contain_text(paid_date)
    period_page.get_by_role("button",name="Bỏ lọc ngày",exact=True).click()
    expect(period_page.locator("#order-results")).to_contain_text("RECON-OTHER")
    assert period_page.request.get(args.base+"api/workspace").json()["revision"]==saved.json()["revision"]
    period_page.goto(args.base+"#home")
    quote_home=period_page.locator(".action-panel")
    expect(quote_home).to_contain_text("Báo giá còn 4 ngày")
    quote_home.get_by_role("button",name="Mở Nguồn hàng",exact=True).click()
    expect(period_page.locator("#quote-applied")).to_be_focused()
    period_page.goto(args.base+"#board")
    period_page.get_by_role("button",name="Báo giá · 1",exact=True).click()
    quote_task=period_page.locator(".board-task")
    expect(quote_task).to_have_count(1)
    expect(quote_task).to_contain_text("QA-RECON")
    expect(quote_task).to_contain_text("Báo giá còn 4 ngày")
    quote_task.get_by_role("button",name="Mở Nguồn hàng",exact=True).click()
    expect(period_page.locator("#quote-applied")).to_be_focused()
    expect(period_page.locator("#quote-applied")).to_contain_text("Ngày cuối")
    expect(period_page.locator("#quote-applied")).to_contain_text("Báo giá còn 4 ngày")
    period_page.get_by_role("button",name="Ghi báo giá gia hạn",exact=True).click()
    quote_form=period_page.locator("#editor")
    expect(quote_form.locator('[name="name"]')).to_have_value("Aging supplier fixture")
    expect(quote_form.locator('[name="zip"]')).to_have_value("10001")
    expect(quote_form.locator('[name="unit"]')).to_have_value("")
    expect(quote_form.locator('[name="quotedOn"]')).to_have_value("")
    validation_today=period_page.evaluate('Lab.day()')
    for key,value in {"quotedOn":validation_today,"unit":"9.25","ship":"4","duty":"0","days":"7",
                      "note":"Confirmed renewal for one US order"}.items():
        quote_form.locator(f'[name="{key}"]').fill(value)
    quote_form.get_by_role("button",name="Lưu",exact=True).click()
    expect(period_page.locator("#sync")).to_contain_text("Đã lưu")
    expect(period_page.locator("#quote-applied")).to_contain_text("$12.00 / đơn")
    expect(period_page.locator("#quote-applied")).to_contain_text("Có báo giá mới hơn cùng phạm vi")
    renewal_row=period_page.get_by_role("row").filter(has_text="Confirmed renewal for one US order")
    expect(renewal_row).to_contain_text("$13.25")
    period_page.get_by_role("button",name="Đối chiếu hai báo giá",exact=True).click()
    expect(quote_form.locator("#quote-pair")).to_contain_text("$13.25")
    expect(quote_form.locator("#quote-pair")).not_to_contain_text("$12.00")
    quote_form.get_by_role("button",name="Đóng",exact=True).click()
    renewal_row.get_by_role("button",name="Áp dụng",exact=True).click()
    expect(quote_form).to_contain_text("$13.25")
    quote_form.get_by_role("button",name="Xác nhận",exact=True).click()
    expect(period_page.locator("#sync")).to_contain_text("Đã lưu")
    expect(period_page.locator("#quote-applied")).to_contain_text("Aging supplier fixture · $13.25 / đơn")
    persisted_renewal=period_page.request.get(args.base+"api/workspace").json()["state"]
    renewed_sku=next(product for product in persisted_renewal["products"] if product["sku"]=="QA-RECON")
    assert renewed_sku["selected"]!="aging-quote"
    assert next(q for q in renewed_sku["quotes"] if q["id"]=="aging-quote")["unit"]==8
    assert next(q for q in renewed_sku["quotes"] if q["id"]==renewed_sku["selected"])["unit"]==9.25
    period_page.goto(args.base+"#board")
    expect(period_page.get_by_role("button",name="Báo giá · 0",exact=True)).to_be_visible()
    expect(period_page.locator("#content")).to_contain_text("Chưa có báo giá đang áp dụng sắp hết hạn")
    assert period_page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    related_marketing=ctx.new_page()
    related_marketing.on("pageerror",lambda error:failures.append(str(error)))
    related_marketing.goto(args.base+"marketing-lab.html")
    related_marketing.locator("#load").set_input_files(plan_file)
    expect(related_marketing.locator("#opportunity-context")).to_contain_text("Slim towel rack · bản 1")
    related_marketing.locator('#steps [data-id="2"]').click()
    with ctx.expect_page() as opened_related:
        related_marketing.locator("#send-experiment").click()
    related=opened_related.value
    related.on("pageerror",lambda error:failures.append(str(error)))
    expect(related.locator('.creative-inbox')).to_be_visible()
    previous_creative=json.loads(related.evaluate("sessionStorage.getItem('onelab.creative-plan.v1')"))
    with related.expect_download() as downloaded_creative:
        related.get_by_role('button',name='Tải kế hoạch JSON',exact=True).click()
    portable_creative=Path(scratch)/'portable-creative-plan.json'
    downloaded_creative.value.save_as(portable_creative)
    portable_plan=json.loads(portable_creative.read_text(encoding='utf-8'))
    assert portable_plan['schema']=='onelab-creative-plan/v1' and portable_plan['source']==previous_creative['source']
    independent=ctx.new_page()
    independent.on('pageerror',lambda error:failures.append(str(error)))
    independent.goto(args.base+'#video')
    expect(independent.locator('.creative-inbox')).to_have_count(0)
    with independent.expect_file_chooser() as portable_picker:
        independent.get_by_role('button',name='Nhập kế hoạch CSV / JSON',exact=True).click()
    portable_picker.value.set_files(portable_creative)
    expect(independent.locator('#editor')).to_contain_text('Hồ sơ dùng để lập kế hoạch · bản 1')
    independent.locator('#editor').get_by_role('button',name='Đóng',exact=True).click()
    independent.reload()
    expect(independent.locator('.creative-inbox')).to_contain_text('Hồ sơ nguồn · bản 1 · SKU QA-RACK')
    independent.close()
    latest_workspace=related.request.get(args.base+"api/workspace").json()
    unrelated=next(product for product in latest_workspace["state"]["products"] if product["sku"]=="QA-PRIORITY")
    related_fixture={**latest_workspace["state"],"active":unrelated["id"]}
    def serve_related(route):
        if route.request.method=="GET":
            route.fulfill(json={**latest_workspace,"state":related_fixture})
        else:
            route.continue_()
    related.route("**/api/workspace",serve_related)
    related.reload()
    expect(related.locator(".creative-inbox")).to_contain_text("Hồ sơ nguồn · bản 1 · SKU QA-RACK")
    related.get_by_role("button",name="Xem trước cho QA-PRIORITY",exact=True).click()
    related_editor=related.locator("#editor")
    consent=related_editor.get_by_role("checkbox",name="Tôi đã kiểm tra nội dung và muốn dùng kế hoạch từ hồ sơ khác cho QA-PRIORITY.")
    expect(consent).not_to_be_checked()
    related_editor.get_by_role("button",name="Điền 12 clip nháp",exact=True).click()
    expect(related_editor).to_be_visible()
    assert not consent.evaluate("node => node.validity.valid")
    related_editor.get_by_role("button",name="Đóng",exact=True).click()
    related.get_by_role("button",name="Xem trước cho QA-RACK",exact=True).click()
    expect(related_editor.get_by_role("heading",name="Kế hoạch cho QA-RACK")).to_be_visible()
    expect(related_editor).to_contain_text("bản 1 · SKU tạo từ bản 2")
    expect(related_editor.locator('[name="confirmDifferentSku"]')).to_have_count(0)
    expect(related_editor.locator('[data-creative-pick]')).to_have_count(12)
    assert related_marketing.evaluate("sessionStorage.getItem('onelab.creative-plan.v1') === null")
    related_editor.get_by_role("button",name="Điền 12 clip nháp",exact=True).click()
    expect(related.locator("#sync")).to_contain_text("Đã lưu")
    related.unroute("**/api/workspace",serve_related)
    related.reload()
    plan_sources=related.locator(".creative-sources")
    expect(plan_sources).to_contain_text("Bản 1 dùng để lập kế hoạch")
    expect(plan_sources).to_contain_text("a1h1v1")
    expect(plan_sources.get_by_role("link",name="Mở hồ sơ hiện tại")).to_have_attribute("href","./opportunity.html#case="+candidate["opportunity"]["id"])
    written_workspace=related.request.get(args.base+"api/workspace").json()["state"]
    written_rack=next(product for product in written_workspace["products"] if product["sku"]=="QA-RACK")
    assert all(post["planSource"]=={"id":candidate["opportunity"]["id"],"revision":1} for post in written_rack["posts"])
    clip_view=related.locator("#clip-view")
    clips_panel=related.locator("#editor")
    content_day=related.evaluate('Lab.day()')
    clip_view.locator(".post").filter(has_text="a1h1v1").get_by_role("button",name="Sửa",exact=True).click()
    clips_panel.locator('[name="date"]').fill(content_day)
    clips_panel.get_by_role("button",name="Lưu",exact=True).click()
    clip_view.get_by_role("button",name="Đến lịch đăng · 1",exact=True).click()
    expect(clip_view.locator(".post")).to_have_count(1)
    expect(clip_view.locator(".post")).to_contain_text("Đến lịch hôm nay")
    with related.expect_download() as downloaded_calendar:
        related.get_by_role('button',name='Tải lịch .ics',exact=True).click()
    assert downloaded_calendar.value.suggested_filename=='QA-RACK-lich-noi-dung.ics'
    calendar_path=Path(scratch)/'qa-rack.ics'
    downloaded_calendar.value.save_as(calendar_path)
    calendar=calendar_path.read_bytes().decode('utf-8')
    assert calendar.count('BEGIN:VEVENT\r\n')==1
    assert 'DTSTART;VALUE=DATE:'+content_day.replace('-','')+'\r\n' in calendar
    assert 'SUMMARY:Đăng clip a1h1v1 · QA-RACK\r\n' in calendar
    related.goto(args.base+"#board")
    related.locator('#board-operations [data-action="filterBoard"][data-id="content"]').click()
    board_content=related.locator(".board-task").filter(has_text="QA-RACK")
    expect(board_content.locator("time")).to_have_text(content_day)
    board_content.get_by_role("button",name="Đến lịch đăng · 1",exact=True).click()
    expect(clip_view.get_by_role("button",name="Đến lịch đăng · 1",exact=True)).to_have_attribute("aria-pressed","true")
    expect(clip_view.get_by_role("status")).to_be_focused()
    clip_view.locator(".post").get_by_role("button",name="Sửa",exact=True).click()
    clips_panel.locator('[name="status"]').select_option("Đã đăng")
    clips_panel.get_by_role("button",name="Lưu",exact=True).click()
    expect(related.get_by_role('button',name='Tải lịch .ics',exact=True)).to_have_count(0)
    expect(clip_view.get_by_role("status")).to_contain_text("Không có clip")
    related.goto(args.base+"#board")
    board_content.get_by_role("button",name="Đã đăng cần bổ sung · 1",exact=True).click()
    expect(clip_view.locator(".post")).to_contain_text("Thiếu link bài đăng")
    clip_view.locator(".post").get_by_role("button",name="Sửa",exact=True).click()
    clips_panel.locator('[name="link"]').fill("https://example.org/qa-rack-post")
    clips_panel.get_by_role("button",name="Lưu",exact=True).click()
    clip_view.get_by_role("button",name="Đã đăng đủ dữ kiện · 1",exact=True).click()
    expect(clip_view.locator(".post")).to_contain_text("a1h1v1")
    expect(related.locator("#sync")).to_contain_text("Đã lưu")
    rows_for_revision=list(csv.reader(StringIO(previous_creative['csv'].removeprefix('\ufeff'))))
    for row in rows_for_revision[1:]:
        if row[0] in ('a1h1v1','a3h2v2'):
            row[4]='Updated opening for '+row[0]
    revised_creative=StringIO(newline='')
    csv.writer(revised_creative).writerows(rows_for_revision)
    source_revision=related.request.get(case_url).json()['revision']
    related.evaluate("plan => sessionStorage.setItem('onelab.creative-plan.v1', JSON.stringify(plan))",{
        'csv':revised_creative.getvalue(),'source':{'id':candidate['opportunity']['id'],'revision':source_revision}})
    related.reload()
    related.get_by_role('button',name='Xem trước cho QA-RACK',exact=True).click()
    expect(clips_panel.locator('tr').filter(has_text='a1h1v1')).to_contain_text('Giữ clip hiện tại')
    revised_pick=clips_panel.get_by_role('checkbox',name='Cập nhật clip a3h2v2',exact=True)
    expect(revised_pick).not_to_be_checked()
    expect(clips_panel.locator('button.primary')).to_be_disabled()
    revised_pick.check()
    clips_panel.get_by_role('button',name='Lưu 1 clip nháp',exact=True).click()
    expect(related.locator('#sync')).to_contain_text('Đã lưu')
    updated_rack=next(item for item in related.request.get(args.base+'api/workspace').json()['state']['products'] if item['sku']=='QA-RACK')
    updated_posts={item['id']:item for item in updated_rack['posts']}
    assert updated_posts['a1h1v1']['planSource']['revision']==1 and updated_posts['a1h1v1']['status']=='Đã đăng'
    assert updated_posts['a3h2v2']['planSource']['revision']==source_revision
    assert updated_posts['a3h2v2']['hook']=='Updated opening for a3h2v2'
    related.close()
    related_marketing.close()

    offline=ctx.new_page()
    offline.on("pageerror",lambda error:failures.append(str(error)))
    workspace_url="**/api/workspace"
    fail_read=lambda route:route.fulfill(status=503,json={"error":"storage_unavailable"})
    offline.route(workspace_url,fail_read)
    offline.goto(args.base)
    expect(offline.locator("#sync")).to_have_text("Chỉ trong phiên này")
    resume=offline.get_by_role("button",name="Kết nối lại workspace",exact=True)
    resume.click()
    expect(offline.locator("#toast")).to_contain_text("Bản đang sửa vẫn còn")
    offline.get_by_role("button",name="Tự thêm SKU",exact=True).click()
    offline.locator('#editor [name="name"]').fill("Work entered during the outage")
    offline.locator('#editor [name="sku"]').fill("QA-CLIPS")
    offline.locator("#editor button.primary").click()
    expect(offline.locator("#content")).to_contain_text("Work entered during the outage")
    before_recovery=offline.request.get(args.base+"api/workspace").json()
    offline.unroute(workspace_url,fail_read)
    resume.click()
    panel=offline.locator("#editor")
    expect(panel.get_by_role("heading",name="Kết nối lại và hợp nhất workspace")).to_be_visible()
    expect(panel).to_contain_text("Dữ liệu làm khi mất kết nối")
    assert offline.request.get(args.base+"api/workspace").json()==before_recovery
    panel.get_by_role("button",name="Xác nhận hợp nhất",exact=True).click()
    expect(panel.locator("#err")).to_contain_text("Mã SKU trùng trong hai bản là QA-CLIPS")
    assert offline.request.get(args.base+"api/workspace").json()==before_recovery
    panel.get_by_role("button",name="Hủy",exact=True).click()
    edit_product(offline,"sku","QA-OFFLINE")
    resume.click()
    expect(panel).to_contain_text("Thêm QA-OFFLINE")
    assert offline.request.get(args.base+"api/workspace").json()==before_recovery
    panel.get_by_role("button",name="Xác nhận hợp nhất",exact=True).click()
    expect(offline.locator("#sync")).to_contain_text("Đã lưu")
    recovered=offline.request.get(args.base+"api/workspace").json()
    assert recovered["revision"]==before_recovery["revision"]+1
    assert recovered["state"]["products"][:-1]==before_recovery["state"]["products"]
    assert recovered["state"]["products"][-1]["sku"]=="QA-OFFLINE"
    assert recovered["state"].get("nominee","")==before_recovery["state"].get("nominee","")
    assert offline.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    reconnect_clean=ctx.new_page()
    reconnect_clean.route(workspace_url,fail_read)
    reconnect_clean.goto(args.base)
    expect(reconnect_clean.locator("#sync")).to_have_text("Chỉ trong phiên này")
    reconnect_clean.unroute(workspace_url,fail_read)
    reconnect_clean.get_by_role("button",name="Kết nối lại workspace",exact=True).click()
    expect(reconnect_clean.locator("#sync")).to_contain_text("Đã lưu")
    assert reconnect_clean.request.get(args.base+"api/workspace").json()==recovered

    reconnect_clean.goto(args.base+"#data")
    first_new,second_new=reconnect_clean.evaluate("""()=>[
      Lab.draftProduct('SKU from backup','QA-RESTORE-ONE'),
      Lab.draftProduct('Another SKU from backup','QA-RESTORE-TWO')
    ]""")
    changed_sku={**recovered["state"]["products"][-1],"name":"Different name in backup"}
    backup={"schema":"onelab/v1","demo":False,"active":first_new["id"],"nominee":second_new["id"],
            "products":[changed_sku,first_new,second_new]}
    def open_backup():
        with reconnect_clean.expect_file_chooser() as chosen:
            reconnect_clean.get_by_role("button",name="Khôi phục JSON",exact=True).click()
        chosen.value.set_files({"name":"workspace.json","mimeType":"application/json","buffer":json.dumps(backup).encode()})
        panel=reconnect_clean.locator("#editor")
        expect(panel.get_by_role("heading",name="Xem trước bản sao JSON")).to_be_visible()
        return panel

    backup_panel=open_backup()
    expect(backup_panel).to_contain_text("Trùng với QA-OFFLINE")
    expect(backup_panel.get_by_role("checkbox")).to_have_count(2)
    assert reconnect_clean.request.get(args.base+"api/workspace").json()==recovered
    backup_panel.locator('[name="sku-2"]').uncheck()
    backup_panel.get_by_role("button",name="Thêm SKU đã chọn",exact=True).click()
    expect(reconnect_clean.locator("#sync")).to_contain_text("Đã lưu")
    appended=reconnect_clean.request.get(args.base+"api/workspace").json()
    assert appended["state"]["products"]==recovered["state"]["products"]+[first_new]
    assert appended["state"]["nominee"]==recovered["state"]["nominee"]

    reconnect_clean.goto(args.base+"#data")
    backup_panel=open_backup()
    expect(backup_panel).to_contain_text("Đã có cùng bản dữ liệu")
    backup_panel.get_by_role("button",name="Thay toàn bộ từ bản sao",exact=True).click()
    expect(backup_panel.get_by_role("heading",name="Xác nhận thay toàn bộ workspace")).to_be_visible()
    expect(backup_panel).to_contain_text("Thay nội dung 1 SKU")
    expect(backup_panel.get_by_role("button",name="Tải JSON hiện tại",exact=True)).to_be_visible()
    assert backup_panel.evaluate("element => element.scrollWidth <= element.clientWidth")
    assert reconnect_clean.request.get(args.base+"api/workspace").json()==appended
    backup_panel.get_by_role("button",name="Xác nhận thay toàn bộ",exact=True).click()
    expect(reconnect_clean.locator("#sync")).to_contain_text("Đã lưu")
    restored=reconnect_clean.request.get(args.base+"api/workspace").json()
    assert restored["revision"]==appended["revision"]+1
    assert restored["state"]==backup
    assert not failures, failures
    browser.close()

print("PASS: mobile workspace, research, Shopify draft comparison, delivery and sales reconciliation")

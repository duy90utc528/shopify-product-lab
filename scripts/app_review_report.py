"""A private offline index. Report only coded observations with date and product links."""

from collections import Counter
from html import escape
from pathlib import Path

SIGNALS = {
    "conditional": "Có điều kiện",
    "past": "Kể đã trả",
    "once": "Mua một lần",
    "objection": "Chê giá",
    "refusal": "Từ chối",
    "pricing": "Nhắc giá",
}
PLATFORMS = {"android": "Google Play", "windows": "Microsoft Store"}


def sell_count(stats, key):
    return sum(group["inPeriod"] for group in stats["groups"] if group["signal"] == key)


def write_dashboard(dest, stats, apps, products):
    leads = sum(sell_count(stats, k) for k in SIGNALS)
    active = sum(group["inPeriod"] for group in stats["groups"])

    def h(x):
        return escape(str(x))

    cards = "".join(
        "<div><b>" + str(value) + "</b>" + h(label) + "</div>"
        for label, value in [
            (
                "Ứng dụng có dữ liệu",
                str(stats["products"]) + " / " + str(stats["catalog"]),
            ),
            ("Đánh giá sau loại trùng", stats["entries"]),
            ("Trong 548 ngày", active),
            ("Liên quan giá trong kỳ", leads),
        ]
    )
    breakdown = "".join(
        f"<span>{h(v)} <b>{sell_count(stats, k)}</b></span>" for k, v in SIGNALS.items()
    )
    runs = "".join(
        "<tr>"
        + "".join(
            "<td>" + h(row[k]) + "</td>"
            for k in ["source", "status", "apps", "seen", "added", "rejected"]
        )
        + "</tr>"
        for row in stats["fetches"]
    )
    queues = []
    for study in stats["studies"]:
        if not study["pages"]:
            continue
        links = " ".join(
            f'<a download href="{h(path)}">Lô {i + 1}</a>'
            for i, path in enumerate(study["pages"])
        )
        queues.append(
            f"<details><summary>{h(study['study'])} · {study['entries']} mục · {len(study['pages'])} lô</summary><p>{links}</p></details>"
        )
    rows = []
    for uid, data in sorted(
        products.items(),
        key=lambda item: (
            -item[1]["priority"],
            -item[1]["price"],
            -item[1]["active"],
            item[0],
        ),
    ):
        app = apps[uid]
        notes = ", ".join(f"{v} × {SIGNALS[k]}" for k, v in data["signals"].items())
        tags = ", ".join(f"{t} ({n})" for t, n in data["themes"].most_common(3))
        rows.append(f"""<tr data-platform="{app["platform"]}" data-money="{data["price"]}" data-low="{data["low"]}">
        <td><a target="_blank" rel="noreferrer" href="{h(app["url"])}">{h(app.get("title") or uid)}</a><small>{h(PLATFORMS[app["platform"]])} · {h(app["topic"])}</small></td>
        <td>{data["active"]} / {data["all"]}</td><td>{data["low"]}</td><td>{h(tags or "—")}</td><td>{h(notes or "—")}</td></tr>""")
    if not rows:
        rows.append(
            '<tr><td colspan="5">Chưa có đánh giá hợp lệ. Kiểm tra nhật ký.</td></tr>'
        )
    result = f"""<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; object-src 'none'; base-uri 'none'">
    <title>OneLab · Phản hồi và giá</title>
    <style>
    *{{box-sizing:border-box}}body{{max-width:1160px;margin:auto;background:#f2f6f4;color:#183530;padding:26px;font:16px/1.55 system-ui}}
    section{{background:white;padding:22px;border-radius:16px;margin:16px 0;border:1px solid #d7e6e2}}
    h1,h2,p{{margin:6px 0 12px}}h1{{font-size:clamp(24px,4vw,38px)}}h2{{font-size:20px}}
    b,a,summary{{color:#006453}}small{{display:block;color:#506c64}}a{{overflow-wrap:anywhere}}summary{{cursor:pointer}}
    .row{{display:flex;gap:14px;flex-wrap:wrap;align-items:center}}.kpi{{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}}
    .kpi div{{background:#e0f3eb;padding:16px;border-radius:12px;font-size:14px}}.kpi b{{display:block;font-size:26px}}
    .row span{{background:#f5f1e6;padding:6px 12px;border-radius:6px}}
    select,input{{font:inherit;padding:8px;border:1px solid #b7c8bf;border-radius:7px;max-width:100%}}
    table{{width:100%;border-collapse:collapse;font-size:14px;min-width:680px}}
    .scroll{{overflow:auto}}td,th{{padding:12px 8px;border-bottom:1px solid #e3ece6;text-align:left}}td:first-child{{width:30%}}
    @media(max-width:730px){{body{{padding:12px}}section{{padding:14px}}.kpi{{grid-template-columns:1fr 1fr}}}}
    </style>
    <b>ONELAB &nbsp; / &nbsp; NGHIÊN CỨU ỨNG DỤNG &nbsp; / &nbsp; {h(stats["checked"])}</b>
    <h1>Khách đề cập gì về giá?</h1>
    <div class="kpi">{cards}</div>
    <section><h2>Phân loại tự động cần đọc lại</h2><div class="row">{breakdown}</div>
    <p>Mỗi đánh giá được gợi ý một nhóm giá. Mở nguồn để kiểm tra ngày, câu phủ định, tính năng và bản sửa.
    Ý kiến về đối thủ chưa xác nhận người dùng muốn mua ứng dụng của bạn.</p>
    <small>Đã gộp nội dung trùng trong cùng ứng dụng. Dữ liệu tích lũy trong thư mục chạy. Trang công khai chỉ hiển thị một phần đánh giá.</small></section>
    <section><h2>Chọn đối thủ để kiểm tra</h2>
    <div class="row"><input id="q" aria-label="Tìm" placeholder="Tên ứng dụng, chủ đề…">
    <select id="platform" aria-label="Nền tảng"><option value="">Cả hai cửa hàng</option><option value="windows">Microsoft Store</option><option value="android">Google Play</option></select>
    <label><input type="checkbox" id="money"> Có nhận xét về giá</label>
    <label><input type="checkbox" id="low"> Có đánh giá 1–3 sao</label></div>
    <div class="scroll"><table><thead><tr><th>Ứng dụng</th><th>Trong kỳ / tổng</th><th>1–3 sao</th><th>Chủ đề trong kỳ</th><th>Giá trong kỳ</th></tr></thead>
    <tbody id="products">{"".join(rows)}</tbody></table></div><small>Chỉ đếm 1–3 sao khi đọc được điểm đáng tin cậy. Giá trị 0 có thể do thiếu điểm.</small></section>
    <section><h2>Hàng chờ cho Muse</h2>
    <p>Mở đúng nhóm trong Xưởng ứng dụng → Phản hồi đối thủ → Nhập JSON. Đọc và lưu riêng từng lô. Một số nhóm có thể dùng chung nguồn. Không cộng số liệu giữa các nhóm.</p>
    {"".join(queues)}
    <p>{stats["unmapped"]} mục chưa có nhóm khớp cả chủ đề và nền tảng. Thêm nhóm vào hồ sơ rồi xuất lại.</p></section>
    <section><h2>Nhật ký thu thập hôm nay</h2><div class="scroll"><table><tr><th>Nguồn</th><th>Trạng thái</th><th>App</th><th>Đã đọc</th><th>Thêm</th><th>Dòng lỗi</th></tr>{runs}</table></div>
    <small>Hai lượt Google Play có thể đọc cùng một ứng dụng. Tệp nhập riêng không tính vào số lượt truy cập web.</small></section>
    <script>const el=id=>document.getElementById(id);
    document.addEventListener('input',()=>{{for(const tr of document.querySelectorAll('tr[data-platform]')){{
    tr.hidden=!tr.textContent.toLowerCase().includes(el('q').value.toLowerCase())||
    !!(el('platform').value&&tr.dataset.platform!==el('platform').value)||
    (el('money').checked&&!Number(tr.dataset.money))||(el('low').checked&&!Number(tr.dataset.low));
    }}}});</script></html>"""
    out = Path(dest) / "index.html"
    out.write_text(result, encoding="utf-8")


def render(db, stats, apps, studies, fresh, params, dest):
    products = {}
    matched = {(s["platform"], s["topic"]) for s in studies}
    stats["unmapped"] = 0
    for uid, theme, signal, total, current, low in db.execute(
        f"""SELECT app,theme,signal,count(*),sum({fresh}),sum({fresh} AND stars BETWEEN 1 AND 3)
        FROM entries JOIN scope USING(app) GROUP BY app,theme,signal ORDER BY app,theme,signal""",
        params * 2,
    ):
        app = apps[uid]
        if (app["platform"], app["topic"]) not in matched:
            stats["unmapped"] += total
        data = products.setdefault(
            uid,
            dict(
                all=0,
                active=0,
                price=0,
                priority=0,
                low=0,
                themes=Counter(),
                signals=Counter(),
            ),
        )
        data["all"] += total
        data["active"] += current
        data["low"] += low or 0
        if theme != "other" and current:
            data["themes"][theme] += current
        if signal in SIGNALS and current:
            data["signals"][signal] += current
            data["price"] += current
            if signal in ("conditional", "past", "once"):
                data["priority"] += current
    write_dashboard(dest, stats, apps, products)

# SEO + Multi-channel Organic Brief · Kế hoạch & triển khai

**Ngày lập:** 17/12/2026 · **Phạm vi:** OneLab local, thị trường Mỹ, Shopify, bán organic giai đoạn đầu (chưa scale, không ads).

## 1. Mục tiêu

Từ một cụm nhu cầu đã kiểm bằng **Google Keyword Planner US**, nỗi đau thật (diễn đàn / bình luận) và đà **Google Trends US**, OneLab xuất ra trong một lần bấm:

1. **Bản đồ từ khóa theo ý định**: cụm nào làm trang sản phẩm, cụm nào làm blog, cụm nào làm FAQ, cụm nào làm câu mở đầu video.
2. **Trang sản phẩm Shopify chuẩn SEO**: handle, SEO title (≤ 60 ký tự), meta description (≤ 155 ký tự), H1, dàn ý mô tả, alt ảnh, FAQ. Xuất CSV nháp Shopify (`Status = draft`).
3. **Dàn ý một bài blog SEO** giải quyết nỗi đau, liên kết nội bộ về sản phẩm.
4. **Brief video cho Facebook Reels, TikTok (traffic free), YouTube Shorts**: hook 3 giây, nhịp cảnh, chữ trên màn hình, caption, hashtag, link UTM riêng từng kênh, mã clip `a1h1v1` thống nhất với Marketing Lab.
5. **Cổng cảnh báo trước khi đặt mẫu**: thiếu volume, volume đại trà, Trends đang nguội / spike 1 tuần, thiếu nỗi đau, thiếu cảnh demo, giá dưới ngưỡng organic.

Không tự sinh số liệu, đánh giá hay cam kết công dụng: mọi chỗ cần bằng chứng thật để dạng `[Điền: …]`.

## 2. Google Trends US trong Discovery

| Việc | Cách làm |
|---|---|
| Liếc tab | Discovery → **Đối chiếu một từ khóa với Google** → khối **Google Trends US · đà 4 tuần** có 4 nút mở sẵn: Web Search 12 tháng, **Google Shopping 12 tháng**, **Google Shopping 90 ngày (xem Rising)**, YouTube Search 12 tháng. |
| Chốt đà | Thả **CSV Interest over time theo tuần (12 tháng)**. `research-trends.js` so 4 tuần hoàn tất gần nhất với 4 tuần trước, đối chiếu với trung bình 12 tháng và đỉnh mùa, rồi kết luận: **Còn sống / Đi ngang / Đang nguội / Spike 1 tuần / Nền quá thấp / Đã qua đỉnh mùa**. |
| Rising | Thả `relatedQueries.csv` hoặc dán các dòng mục **Rising** (`+250%`, `Breakout`). OneLab tách TOP/RISING và đưa cụm Rising vào brief làm biến thể / câu hook. |
| Không tự cào | Không gọi endpoint nội bộ của Google Trends (dễ dính `429`, không có API công khai cho Explore/Rising). |

## 3. Thành phần kỹ thuật

| Tệp | Vai trò |
|---|---|
| `research-trends.js` | Thêm `momentum()` (đà 4 tuần + trung bình năm + đỉnh mùa) và `relatedQueries()` (đọc CSV/dán Rising). Giữ nguyên `analyze()` và `memo()` cũ. |
| `organic-brief.js` | Lõi UMD thuần (chạy cả Node test và trình duyệt): phân loại ý định từ khóa, sinh SEO, blog, video brief, UTM, cảnh báo, xuất Markdown / JSON / CSV Shopify / CSV UTM. |
| `organic-brief.html` + `organic-brief.css` | Trang nhập & xem brief, lưu tối đa 20 brief trong trình duyệt, nhập lại từ JSON. |
| `demand-crosscheck.js` + `discovery.html` | Khối Trends US trong Discovery và nút **Lập Organic Brief** chuyển cụm đã tra, gợi ý Planner, đà Trends, Rising sang tab brief. Sửa lỗi xóa bảng gợi ý Planner khi gặp cooldown `429`. |
| `scripts/build-worker.mjs`, `test/server.test.mjs` | Đưa 3 tệp mới vào danh sách tài sản được phục vụ. |
| `test/organic-brief.test.cjs`, `test/research-trends.test.cjs`, `scripts/qa-organic-brief.py` | Kiểm thử lõi + E2E Chromium trên cổng tạm. |

## 4. Nghiệm thu

- SEO title ≤ 60, meta ≤ 155, handle hợp lệ, không chứa ký tự lạ.
- Mỗi kênh có UTM riêng (`utm_source` = `facebook` / `tiktok` / `youtube`, `utm_medium=organic_social`), cùng `utm_campaign` = handle, `utm_content` = mã clip.
- Trends: tăng → Còn sống; giảm > 15 % → Đang nguội; 1 tuần ≥ 45 % → Spike; nền < 5 → Nền quá thấp; CSV không US → cảnh báo phạm vi.
- Rising: đọc đúng `Breakout` và `+250%`, không trộn với TOP.
- E2E: Discovery → tra Planner (mô phỏng) → thả CSV Trends → **Lập Organic Brief** → tab brief hiện đủ 3 kênh, tải được CSV Shopify & UTM, không lỗi JS.

## 5. Báo cáo sau triển khai (17/12/2026)

| Hạng mục | Kết quả |
|---|---|
| Lõi brief `organic-brief.js` | 5 test lõi đạt: giới hạn SEO, phân loại ý định, blog, 4 clip × 3 kênh UTM, cổng cảnh báo, CSV nháp chặn công thức / escape HTML, JSON nhập lại được. |
| Trends `research-trends.js` | Thêm `momentum()` và `relatedQueries()`; 2 test mới (Còn sống / Đang nguội / Spike / Nền thấp / Qua đỉnh mùa; TOP vs RISING, `Breakout`, `"+1,250%"`); 3 test cũ giữ nguyên. |
| Toàn bộ Node | `npm test`: **314/314 đạt**. |
| E2E `scripts/qa-organic-brief.py` | Discovery → Planner (mô phỏng, đúng 1 lượt gọi) → CSV Trends → Rising → **Lập Organic Brief** → tab brief nhận đủ dữ kiện → 4 clip, 12 link UTM, CSV Shopify `draft` (SEO title 53/60, meta 152/155), lưu & mở lại, 0 lỗi JS, không tràn ngang 390 px. |
| Hồi quy | `qa-product-discovery.py` **chạy hết** (trước đây dừng ở dòng 1588 vì bảng gợi ý Planner bị xóa khi gặp cooldown; đã sửa ở `demand-crosscheck.js`). `qa-radar-p0.py` 4/4 nhóm đạt. |
| Chạy thật cổng 4174 | Khối Trends US hiện trong Discovery với link Shopping 12 tháng và Shopping 90 ngày (Rising); trang Organic Brief đọc được thư viện Keyword Planner thật (hiện **0 báo cáo đã lưu**); 0 lỗi JS, 0 lỗi HTTP. |

**Giới hạn còn lại:** brief lưu trong trình duyệt (tối đa 20, xuất/nhập JSON), chưa lưu vào SQLite. Nội dung là khung có cấu trúc, các ô `[Điền: …]` cần dữ kiện thật từ mẫu. Google Trends vẫn tải CSV thủ công vì Explore/Rising không có API công khai.

# Báo cáo triển khai P0 · OneLab Product Radar (17/12/2026)

[Kế hoạch P0](README.md) · [Nghiên cứu](NGHIEN-CUU.md) · [Danh sách task](TASKS.md) · [Kịch bản nghiệm thu](NGHIEM-THU.md)

- **Ngày lập báo cáo:** `2026-12-17` (UTC / giờ Việt Nam `+07:00`)
- **Nhánh & commit gốc:** `v4-product-discovery-review` @ `1a655b76a121a4d9e5f08287659dce5b2bbd24cc` (có thay đổi local trước và sau triển khai)
- **Phiên bản bộ đọc:** `radar-cards/2.0.0` (DOM), `radar-http/1.0.0` (HTTPS công khai), `radar-file-import/1.0.0` (CSV/TSV local), `onelab-social` v`1.4.0`
- **Lưu ý bảo mật:** Không lưu cookie, thông tin đăng nhập, chuỗi phiên, token mở workspace hay tệp tài khoản thật trong báo cáo này. Kho dữ liệu thật tại `%USERPROFILE%\.onelab\workspace.sqlite` và tiến trình OneLab đang mở ở cổng `4174` (PID `10088`) **không bị đóng hoặc ghi đè** trong suốt quá trình triển khai và QA.

---

## 1. Tóm tắt kết quả và Quyết định Cổng Nghiệm Thu (G0–G4)

| Phạm vi / Nguồn | Trạng thái sau đợt triển khai | Tóm tắt bằng chứng |
|---|---|---|
| **Hạ tầng kỹ thuật P0 (B01–B03, C01–C03, D01, D02, F02, E01–E04, G01)** | **Hoàn thành & Đạt kiểm thử ngoại tuyến** | `306/306` Node test đạt; `7/7` DOM QA (`qa-radar-cards.py`) đạt; `4/4` cụm E2E (`qa-radar-p0.py`) đạt gồm nâng cấp/khôi phục bản sao DB thật, bảo mật HTTP, UI Discovery, tiện ích Chrome 1.4.0; `qa-local-workspace.py` PASS. |
| **TikTok Shop US (nguồn web tự động)** | **Bị chặn ở cổng G0 (`thiếu quyền`)** | Chưa xác minh chấp thuận bằng văn bản cho tự động thu thập theo điều khoản TikTok US (`permission_status = unknown`). A02 live ghi `not_attempted`. Mặc định server local từ chối tự quét cho tới khi được cấp quyền tường minh (`ONELAB_RADAR_ALLOW_SOURCES`). |
| **TikTok Video (nguồn web tự động)** | **Bị chặn ở cổng G0 (`thiếu quyền`)** | Cùng lý do quyền nguồn (`permission_status = unknown`). A02 live ghi `not_attempted`. |
| **Tệp xuất local (Affiliate / Video / Partner Catalog — F01/F02)** | **Hạ tầng F02 đạt · F01 `thiếu mẫu thật`** | Bộ đọc/nhập CSV/TSV (`scripts/radar-import.mjs`) đạt toàn bộ ca T22–T23 và UI import. Chưa có tệp xuất thật từ tài khoản Seller/Creator hoặc đối tác trong máy để nghiệm thu F01 thực tế. |
| **YouTube (nguồn độc lập hiện hữu)** | **Hạn chế theo chính sách (`restricted`)** | Độc lập với TikTok. Đã kiểm chứng bản sao nâng cấp `0017 → 0018` giữ nguyên `57` ID / `61` dòng ngày `2026-12-17` và hạn lưu 30 ngày. Không dùng để nghiệm thu TikTok. |

### Đối chiếu 5 cổng nghiệm thu (`NGHIEM-THU.md#4-cổng-nghiệm-thu`)

| Cổng | Trạng thái | Lý do cụ thể |
|---|---|---|
| **G0 · Có đường vào** | **Chưa đạt cho TikTok (chặn ở quyền)** | Chưa có xác nhận quyền tự động thu thập TikTok US (`unknown`); không chạy lách xác minh, không giả lập live. |
| **G1 · Phát hiện (D0)** | **Chưa bắt đầu** | Phụ thuộc G0 và mẫu kiểm tra thực tế trên nguồn được phép. |
| **G2 · Theo dõi (D1–D2)** | **Chưa bắt đầu** | Phụ thuộc D0 thật và ít nhất 2 ngày lịch UTC thực (`18–30 giờ`). |
| **G3 · Vận hành 7 ngày** | **Chưa bắt đầu** | Phụ thuộc G1–G2 và 7 ngày lịch thực liên tiếp. |
| **G4 · Bàn giao P0 đầy đủ** | **Chưa đóng (đạt phần kỹ thuật, chặn phần nguồn thật)** | Theo đúng quy tắc P0: có báo cáo kỹ thuật và vượt kiểm thử ngoại tuyến không đồng nghĩa P0 thị trường thật đã đạt. |

---

## 2. A01 & A02 · Mốc kiểm kê ban đầu, Phiếu quyền nguồn và Thí nghiệm

### 2.1 Mốc môi trường & SQLite thật (chỉ đọc trước và sau triển khai)

- **Runtime:** Node `v24.15.0`, Python `3.14.4`, Playwright `1.58.0`.
- **Tiến trình đang chạy trên cổng `4174`:** PID `10088`, lệnh `node "D:\onelab\scripts\preview-worker.mjs" --persistent --open-browser`, khởi động lúc `12/17/2026 11:53:50 AM`.
  - **Phát hiện lệch phiên bản (A01):** Các tệp Radar trên đĩa có thời điểm sửa đổi `12:59–13:03` (mới hơn tiến trình đang chạy ~1 giờ). Trong suốt đợt này, tiến trình PID `10088` được giữ nguyên để không làm gián đoạn phiên của người bán; toàn bộ QA chạy trên thư mục tạm tách biệt (`ONELAB_LOCAL_DATA_DIR`) và cổng ephemeral riêng.
- **Tiện ích Chrome (Profile 26):** Đã nạp `onelab-planner` (`D:\onelab\extensions\onelab-planner`); **chưa cài `onelab-social`**.
- **SQLite thật `%USERPROFILE%\.onelab\workspace.sqlite` (xác minh chỉ đọc TRƯỚC và SAU triển khai — khớp 100%, không bị thay đổi):**
  - Migrations đã áp dụng: `18` (`0000_workspace.sql` đến `0017_product_radar.sql`).
  - Lịch: `enabled = 1`, `last_day = 2026-12-17`, `last_attempt = 2026-12-17T05:59:17.844Z`, `lease_until = 0`.
  - Bản ghi theo nền tảng ngày `2026-12-17`: `youtube` có `61` dòng, `57` ID duy nhất, `57` ID có số nguyên. `shop` = `0` dòng, `tiktok` = `0` dòng.
  - Trạng thái lần quét gần nhất: `shop:* = verify (0)`, `tiktok:* = unavailable (0)`, `community = ok (3)`, `youtube:*` & `related:* = ok` (tổng 61 dòng).

### 2.2 Phiếu quyền từng nguồn (A01)

| Nguồn | Thị trường | Loại tài khoản | Mục đích | Căn cứ sử dụng | Dữ liệu được lấy | Phương thức | Giới hạn kỹ thuật OneLab | Hạn lưu | Người có quyền thu hồi | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|---|
| `shop` (TikTok Shop US web) | US | Công khai / chưa xác minh tài khoản Seller | Phát hiện listing & đo lại bộ đếm hiển thị theo ID | Cần chấp thuận bằng văn bản theo Điều khoản TikTok US / Seller US (chưa có) | ID, canonical URL, tiêu đề, giá USD, bộ đếm bán hiển thị | HTTPS công khai / Playwright hồ sơ riêng / Chrome 1 chạm | Chung trần 6 trang phát hiện + 15 lượt đo lại/ngày; dừng khi 429/401/403/verify | 90 ngày | Chủ sở hữu OneLab / TikTok | **`unknown`** |
| `tiktok` (TikTok Video US web) | US | Công khai / chưa xác minh tài khoản Creator | Phát hiện video theo ngành & đo lại lượt xem theo ID | Cần chấp thuận bằng văn bản theo Điều khoản TikTok US (chưa có) | ID video, URL chuẩn, tài khoản đăng, mô tả, lượt xem hiển thị | HTTPS công khai / Playwright hồ sơ riêng / Chrome 1 chạm | Chung trần 6 phát hiện + 15 đo lại/ngày; dừng khi bị chặn | 90 ngày | Chủ sở hữu OneLab / TikTok | **`unknown`** |
| `youtube` (YouTube Data API v3) | US (xem được ở Mỹ) | API key chủ sở hữu | Nghiên cứu ý tưởng video ngắn độc lập | YouTube Developer Policies (mục III.E giới hạn chỉ số suy diễn/tổng hợp) | ID video, URL, tiêu đề, kênh, ngày đăng, lượt xem, bình luận | API v3 hiện hữu (`server/research.mjs`) | Hạn mức nội bộ 20 lượt tìm/ngày | 30 ngày (tự xóa) | Chủ sở hữu Google Cloud / Google | **`restricted`** |
| `local_report` (Affiliate / Video / Partner CSV-TSV) | US (phạm vi tài khoản sở hữu hoặc đối tác) | Tài khoản Seller/Affiliate sở hữu hoặc đối tác cấp phép | Nhập báo cáo chính thức, tách khỏi độ phủ thị trường | Báo cáo do chủ sở hữu xuất hoặc đối tác cấp (chưa có mẫu tệp thật trong máy) | ID chuỗi, kỳ báo cáo, múi giờ, đơn bán / lượt xem / giá catalog | Tải tay qua UI hoặc thư mục chuyên biệt (`radar-import.mjs`) | Tối đa 5 MiB, 10.000 dòng, chỉ CSV/TSV UTF-8, chặn PII/công thức/ID lỗi Excel | 90 ngày | Chủ sở hữu / Đối tác | **`unknown` (thiếu mẫu F01)** |
| `community` (Stack Exchange công khai) | Toàn cầu (không gắn US) | Công khai | Gợi ý vấn đề khách hàng cho Discovery | API công khai hiện hữu | Chủ đề thảo luận công khai, không PII | API công khai hiện hữu | Trần nội bộ hiện hữu | Theo lượt quét | Chủ sở hữu | **`allowed`** |

### 2.3 Phiếu A02 (Thí nghiệm nhỏ nhất trên URL thật — đường HTTPS công khai không phiên)

Đã chạy thí nghiệm `GET` công khai không cookie/không thông tin phiên bằng `scripts/radar-http.mjs` (`fetchPublicHtmlJob`, không lách xác minh) để kiểm tra khả năng đọc trực tiếp HTML:

| URL mục tiêu | Thị trường | Phương thức | HTTP / Thời gian | Kết quả thực tế | Kết luận A02 |
|---|---|---|---|---|---|
| `https://shop.tiktok.com/us/k/pet-hair-remover` | US | HTTPS GET công khai (không phiên) | `200` · `253 ms` | `status = blocked`, `reason = verify_required`, `candidateLinks = 0`, `rows = 0` | **Bác bỏ đường HTTPS công khai cho Shop:** TikTok Shop trả ngay trang Security Check. Playwright headless (12:59) cũng gặp `verify`. Bắt buộc phải có phiên người dùng thật qua xác minh thủ công (trình duyệt hiển thị / Chrome + tiện ích `onelab-social` 1.4.0) hoặc tệp báo cáo F01/F02. |
| PDP US lấy từ trang ngành pet | US | — | — | `not_attempted` | Không có ID mẫu từ bước trang ngành ở trên. |
| `https://www.tiktok.com/search/video?q=pet%20hair%20removal%20tools` | US | HTTPS GET công khai (không phiên) | `200` · `341 ms` | `status = failed`, `reason = html_shell_only`, `candidateLinks = 0`, `rows = 0` | **Bác bỏ đường HTTPS công khai cho Video:** chỉ trả vỏ JS rỗng (`__NEXT_DATA__`/`root`), không chứa link video. Playwright headless (12:59) trả `unavailable`. Cần phiên trình duyệt hiển thị / Chrome đã đăng nhập hoặc tệp xuất Video Analytics. |

*Trạng thái quyền tự động thu thập TikTok US vẫn là `unknown`; đã bổ sung nút quản lý quyền nguồn trực tiếp trên giao diện Discovery (`action=source-policy`, lưu bền trong SQLite) để chủ sở hữu tự xác nhận/thu hồi mà không cần sửa biến môi trường.*

---

## 3. F01 · Kiểm tra mẫu tệp thật & Đặc tả ánh xạ sang B03

- **Kết quả kiểm kê tệp xuất local:** Không có tệp `.csv`, `.tsv`, `.xlsx` hay `.xls` báo cáo Affiliate Analytics / Video Analytics / Partner Catalog trong `D:\onelab` hoặc `%USERPROFILE%\.onelab` → ghi nhận **`no_sample_available`**.
- **Đặc tả ánh xạ sang hợp đồng B03 đã triển khai sẵn trong `scripts/radar-import.mjs` (`IMPORT_PARSER_VERSION = radar-file-import/1.0.0`):**
  - `affiliate_analytics` (`data_scope = owned_account`, `metric = units_sold`, `basis = fixed_period`, `time_precision = period`): bắt buộc `product_id`, `product_name`, `period_start`, `period_end`, `timezone`, `units_sold`; tùy chọn `product_url`, `video_id`, `video_url`, `creator_handle`, `currency`, `price`. Khi cùng hàng có cả `product_id` và `video_id` hợp lệ sẽ tạo liên kết `radar_links` với `relation = report_id_pair`.
  - `video_analytics` (`data_scope = owned_account`, `metric = views`, `basis = fixed_period`, `time_precision = period`): bắt buộc `video_id`, `title`, `creator_handle`, `period_start`, `period_end`, `timezone`, `views`.
  - `partner_catalog` (`data_scope = partner`, `metric = catalog_price`, `basis = unknown`, `time_precision = day`): bắt buộc `offer_id`, `title`, `link`, `price`, `currency` (`USD`), `observed_date`. Giá/tồn kho catalog **không bao giờ** tạo số bán (`exact_value = null`, `missing_reason = catalog_no_sales_metric`).
  - Bảo vệ đầu vào: từ chối tệp đang ghi (`.tmp`/`.part`/`.crdownload` hoặc thay đổi size/mtime), tệp không phải CSV/TSV UTF-8, cột PII khách hàng (`buyer_email`, `phone`, `shipping_address`, ...), công thức bảng tính (`=`, `+`, `@`, ...), ID bị Excel làm tròn dạng khoa học (`1.73207E+18`), và sai header. Không di chuyển hoặc xóa tệp gốc.

---

## 4. B01 & B02 · Kết quả Trước / Sau khi sửa bộ đọc DOM (`read-cards.js`)

Kiểm thử ngoại tuyến bằng Chromium headless (`scripts/qa-radar-cards.py`) với toàn bộ mạng ngoài bị chặn (`route.abort()`) trên các mẫu HTML tối giản tại `test-support/radar/`:

| Ca thử | Trước bản sửa (`read-cards.js` cũ) | Sau bản sửa (`radar-cards/2.0.0`) |
|---|---|---|
| **T01** · Thẻ không có sold, cạnh `<aside>` shop có `550 Sold`, `60+ Followers` | **FAIL** — rò `counter = '550'` của cửa hàng sang sản phẩm | **PASS** — `id = '1234567890123456789'`, `counter = null`, `price = 27.24` |
| **T02** · Thẻ có `314 sold` kèm khối `.store-info` có `550 Sold` | **FAIL** — đếm 2 nhãn sold rồi trả `counter = None` | **PASS** — `counter = '314'`, tách sạch khối `.store-info` |
| **T03** · Ảnh `alt="Free shipping"`, tiêu đề thật trên link, hai giá không rõ vai trò & giá gạch ngang `<del>` | **FAIL** — tiêu đề bị chiếm thành `'Free shipping'` | **PASS** — tiêu đề đúng `'Reusable Pet Hair Brush for Sofa'`, giá mơ hồ giữ `null`, giá sale cạnh `<del>` đọc đúng `11.5` |
| **T04** · Đa thẻ, trùng link cùng ID, thẻ ẩn, thẻ tải muộn 300ms, thẻ hai số sold mơ hồ, link thiếu ID | **FAIL** — thiếu lý do `ambiguous_counter` và thống kê rơi thẻ | **PASS** — `4` thẻ hợp lệ, thẻ ẩn bị loại (`hiddenSkipped: 1`), trùng link (`duplicateLinks: 1`), thiếu ID (`invalidUrlSkipped: 1`), thẻ hai số sold gắn `missingReason: 'ambiguous_counter'` |
| **T04b** · Hai thẻ `<div>` kề nhau, thẻ A thiếu sold, thẻ B có `900 sold` | *(mẫu bổ sung)* | **PASS** — thẻ A giữ `counter = null`, thẻ B giữ `'900'`, không rò chéo |
| **T07** · Video có likes (`4.2K`), comments (`318`), creator nhưng thiếu views | **FAIL** — thiếu trường `creator` | **PASS** — `creator = 'petcleanpro'`, `counter = null`, không tráo likes/comments; video có views đọc `'18.4K'` và `'1,450'` |
| **T09–T10** · `scan-tiktok.py` đọc PDP có store aside, trang verify HTTP 200, kiểm vùng & đổi ID | *(mới thêm cho D01)* | **PASS** — PDP đọc đúng `'314'`, trang verify trả `blocked/verify_required`, `/br/` trả `region_mismatch`, PDP đổi ID trả `identity_changed` |

---

## 5. Tổng hợp các thay đổi mã nguồn đã triển khai

| Tệp | Nhiệm vụ P0 | Tóm tắt thay đổi |
|---|---|---|
| `test-support/radar/*.html` (6 tệp fixture) & `scripts/qa-radar-cards.py` | B01, D01 | Bộ fixture HTML tối giản ngoại tuyến & harness QA Chromium chặn mạng kiểm chứng T01–T04, T07, T09–T10. |
| `extensions/onelab-social/read-cards.js` | B02 | Phiên bản `radar-cards/2.0.0`: khóa biên thẻ nghiêm ngặt (dừng trước `main`/`aside`/`footer`/`ul`/khối shop), lọc `alt` quảng cáo/CTA, tách giá `<del>` vs mơ hồ, tách `ambiguous_counter`, buộc ID+creator cho video và không tráo likes/views, trả thống kê `stats` + `dropped`. |
| `extensions/onelab-social/manifest.json`, `capture.mjs`, `bridge.js`, `options.html`, `options.js` | B02, D02 | Đồng bộ regex PDP không bắt buộc slug và tách khối shop trên PDP; nâng cấp v`1.4.0` bổ sung cầu nối Discovery local, `optional_host_permissions` chỉ cho đúng 2 host TikTok với nút cấp/thu hồi trong trang tùy chọn, chạy tuần tự 1 tab, tạm dừng xác minh tối đa 120s, chịu worker ngủ qua `chrome.storage.local`, trả quyền ngay khi người dùng chuyển trang/đóng tab/thu hồi quyền. |
| `tiktok-shop-watch.js` | B03, C03 | Thêm `parseListingURL`, `parseVideoURL`, `classifyCounter` (tách `exact`/`rounded`/`lower_bound`/`missing`, chặn âm/tràn/sai dấu phân cách), `priceToMinor` (cent USD), và nút nhập tự chọn mốc thủ công từ `localStorage` sang Radar SQLite (giữ `time_precision = 'day'`). |
| `scripts/product-signals.mjs` | B03, E03 | Hợp đồng dữ liệu B03 đầy đủ (`validateCardBatch`, giới hạn 24 thẻ/batch, trần 64 KiB, không echo dữ liệu bị loại, đường tương thích payload cũ), và động cơ so sánh E03 (`compareObservations`, `summarize`): giữ thiếu là `null`, phân biệt `single_point`/`measured`/`unchanged`/`decreased`/`rounded`/`missing`/`different_period`/`unknown_basis`/`too_close`/`gap_measured`/`stale`, ẩn nhãn tăng nhanh ở P0, mặc định quan hệ `same_topic` và `promotionStatus = unknown`, không làm biến mất ID khi vắng trên trang ngành. |
| `drizzle/0018_radar_collection.sql` & `scripts/local-d1.mjs` | C01, C02, C03 | Thêm migration `0018` (giữ nguyên checksum `0017`) gồm 12 bảng (`radar_runs`, `radar_jobs`, `radar_entities`, `radar_entity_discoveries`, `radar_observations`, `radar_batch_receipts`, `radar_links`, `radar_watchlist`, `radar_source_state`, `radar_file_imports`, `radar_legacy_migrated`, `radar_chrome_sessions`) và phương thức `transaction()` trên `localD1`. |
| `scripts/radar-store.mjs` | C01–C03, E01, G01 | Sổ lượt/tác vụ (`skipped` + `blocked_by_job_id`, `attempted_at` chỉ ghi khi thực sự mở), giao dịch nguyên tử + chống gửi lặp (`batch_key`) + phát hiện xung đột, nâng cấp idempotent từ `0017`, nhập mốc watch thủ công, dọn dữ liệu theo hạn 30/90 ngày + thư mục tạm `.backup-*`, đóng băng nhóm D0 `radar_watchlist`, cách ly lỗi parser theo phiên bản (`quarantineParserVersion`). |
| `scripts/radar-http.mjs` & `scripts/scan-tiktok.py` | D01 | Đường đọc HTTPS công khai không phiên (giới hạn 1,5 MiB & timeout) và đường đọc Playwright hồ sơ riêng xác minh HTTP status/`Retry-After`, kiểm vùng & ID cuối sau redirect, xác nhận ổn định DOM qua 2 lần đọc liên tiếp, tách rỗng tường minh khỏi `dom_changed` và `verify_required`. |
| `scripts/radar-import.mjs` | F02 | Bộ đọc CSV/TSV thuần Node (không phụ thuộc ngoài) có kiểm tra ổn định tệp đang ghi, chặn PII/công thức/ID khoa học/sai header, staging nguyên tử, chống trùng hash, quản lý phiên bản chỉnh số cùng kỳ, tách `report_period` khỏi `observed_at`. |
| `scripts/product-radar.mjs` & `scripts/preview-worker.mjs` | D01, D02, E01, E02, G01 | Điều phối khóa thuê bao SQLite 8 phút + gia hạn, dừng/hủy lượt an toàn (`cancel`), lịch 06:00 UTC + ghi nhận ngày thiếu lịch, ngân sách ngày 6 phát hiện + 15 đo lại, thử lại tối đa 1 lần cho timeout/5xx, tôn trọng `Retry-After` 429, tắt từng nguồn qua `ONELAB_RADAR_DISABLED_SOURCES`, fail-closed khi chưa cấp quyền qua `ONELAB_RADAR_ALLOW_SOURCES`, API cục bộ cho `cards`, `manual-watch`, `import-report`, `freeze-cohort`, `chrome-start/next/report/finish`, `cancel`. |
| `discovery.html`, `discovery.css`, `product-radar.js` | E04 | Thẻ trạng thái từng nguồn (quyền, lần thử vs lần lưu, ID hôm nay/số nguyên, tỷ lệ đo lại, tách riêng lỗi Python vs kết quả Chrome vs mốc cũ), nút bắt đầu & nút dừng, lọc phạm vi (thị trường / sở hữu / catalog / thủ công / mốc cũ), ẩn "Tăng nhanh", hiển thị mốc cũ gần nhất có số khi mốc mới thiếu, khu nhập CSV/TSV, danh sách ID cố định đo lại, và nhật ký lượt/trang. |
| `test/product-radar.test.mjs` & `scripts/qa-radar-p0.py` | G01 | Bộ kiểm thử tự động bao phủ toàn bộ T05–T24, kiểm thử E2E Chromium, nạp tiện ích thật cùng `onelab-planner`, và kiểm chứng nâng cấp/khôi phục trên bản sao thật của `workspace.sqlite`. |

---

## 6. Bảng kết quả 24 ca nghiệm thu bắt buộc (`T01`–`T24`)

| Ca | Task | Phiên bản bộ đọc | Kết quả | Bằng chứng kiểm thử |
|---|---|---|---|---|
| **T01** | B02 | `radar-cards/2.0.0` | **Đạt** | `scripts/qa-radar-cards.py` (`T01`): giữ ID, `counter = null`, không lấy `550` của shop |
| **T02** | B02 | `radar-cards/2.0.0` | **Đạt** | `scripts/qa-radar-cards.py` (`T02`): ghi `314`, tách khối shop `550 Sold` |
| **T03** | B02 | `radar-cards/2.0.0` | **Đạt** | `scripts/qa-radar-cards.py` (`T03`): bỏ `Free shipping` alt, giữ giá mơ hồ là `null`, đọc giá sale cạnh `<del>` |
| **T04** | B02 | `radar-cards/2.0.0` | **Đạt** | `scripts/qa-radar-cards.py` (`T04`, `T04b`): đa thẻ, khử trùng link, bỏ ẩn, lấy thẻ tải muộn, không rò giữa 2 thẻ |
| **T05** | B03 | `radar-cards/2.0.0` | **Đạt** | `test/product-radar.test.mjs` (`T05/B03`): giữ chuỗi 19 chữ số, bỏ tracking, khử trùng khi đổi slug, chặn host giả/vùng BR/thiếu ID/bí mật |
| **T06** | B03 | `radar-cards/2.0.0` | **Đạt** | `test/product-radar.test.mjs` (`T06/B03`): `0`, `1,234` nguyên; `2.1K` rút gọn; `500+` cận dưới; trống -> thiếu; âm/tràn/`1,23` bị từ chối |
| **T07** | B02 | `radar-cards/2.0.0` | **Đạt** | `scripts/qa-radar-cards.py` (`T07`): giữ link + `creator`, bỏ qua likes/comments, views trống là `null` |
| **T08** | C01 | `radar-cards/2.0.0` | **Đạt** | `test/product-radar.test.mjs` (`T08/C01`): 1 job `blocked` có `attempted_at`, 2 job cùng nguồn `skipped` (`attempted_at = null`, có `blocked_by_job_id`), nguồn khác chạy tiếp |
| **T09** | D01 | `radar-http/1.0.0` & `scan-tiktok.py` | **Đạt** | `test/product-radar.test.mjs` (`T09`) & `scripts/qa-radar-cards.py` (`T09-T10`): tách `verify_required`, `dom_changed`, `html_shell_only`, `empty`; không ghi thành công 0 SP |
| **T10** | D01 | `radar-http/1.0.0` & `scan-tiktok.py` | **Đạt** | `test/product-radar.test.mjs` (`T10`) & `scripts/qa-radar-cards.py` (`T09-T10`): `/br/` -> `region_mismatch`, PDP A->B -> `identity_changed`, không nối chuỗi cũ |
| **T11** | C02 | `radar-cards/2.0.0` | **Đạt** | `test/product-radar.test.mjs` (`T11`): A+B rồi A+C còn đủ 3 ID, gửi lại batch 2 là `idempotentReplay` (0 dòng tăng), khác nội dung báo `conflict` |
| **T12** | C02 | `radar-cards/2.0.0` | **Đạt** | `test/product-radar.test.mjs` (`T12`): lỗi giữa giao dịch rollback hoàn toàn, stale lease bị từ chối, không mất mốc cũ, không sinh mốc 0 |
| **T13** | C03 | `0018_radar_collection.sql` | **Đạt** | `test/product-radar.test.mjs` (`T13`) & `scripts/qa-radar-p0.py`: nâng cấp từ `0017` trên DB giả lập và bản sao DB thật 2 lần không nhân bản, giữ nguyên Planner/Discovery (11 workspace) & 57 YouTube ID, khôi phục thành công |
| **T14** | D02 | `onelab-social` v`1.4.0` | **Đạt** | `test/product-radar.test.mjs` (`T14`) & `scripts/qa-radar-p0.py`: sai origin `403`, instance cũ `412`, thân >64 KiB `400`, session hết hạn `410`, không lộ token vào DOM |
| **T15** | D02 | `onelab-social` v`1.4.0` | **Đạt (mô phỏng/ngoại tuyến)** | `test/product-radar.test.mjs` (`T15`) & `scripts/qa-radar-p0.py`: phục hồi job đang chạy sau worker ngủ, hủy khi đổi URL/đóng tab chặn ghi muộn (`409`), nạp chung `onelab-planner` không xung đột *(chưa chạy trên nguồn TikTok thật do chặn G0)* |
| **T16** | E01 | `radar-cards/2.0.0` | **Đạt** | `test/product-radar.test.mjs` (`T16`): A vắng trang ngành D1 được đo lại bằng PDP (`seen_again`, `+8`); D2 PDP lỗi giữ nguyên D0+D1 và gắn `unavailable` + `stale` |
| **T17** | E02 | `radar-http/1.0.0` | **Đạt** | `test/product-radar.test.mjs` (`T17`): 2 instance giữ 1 khóa SQLite, 429 lưu `retry_after_ms` và ngừng lặp, giới hạn ngân sách ngày, máy tắt 2 ngày ghi đúng `scheduleGaps` không bù giả |
| **T18** | E03 | `product-signals.mjs` | **Đạt** | `test/product-radar.test.mjs` (`T18`): tích lũy `100 → 108` sau 24h trả `+8`, đơn vị `đã bán (bộ đếm hiển thị)`, không gọi là `8 đơn đã giao` |
| **T19** | E03 | `product-signals.mjs` | **Đạt** | `test/product-radar.test.mjs` (`T19`): `100` -> `unchanged (delta=0)`, `97` -> `decreased`, `1.2K` -> `rounded`, trống -> `missing` (kèm `priorExact`), khác kỳ -> `different_period`, cách 10 phút -> `too_close` |
| **T20** | E03 | `product-signals.mjs` | **Đạt** | `test/product-radar.test.mjs` (`T20`): `100`, trống, `120` -> `gap_measured`, `delta = 20`, `gapDays = 1`, `consecutive = false`, `perDay = null` |
| **T21** | E03 | `product-signals.mjs` | **Đạt** | `test/product-radar.test.mjs` (`T21`): video găng tay & listing con lăn cùng từ khóa giữ `relation = same_topic`, `promotionStatus = unknown`, `accelerating = false` |
| **T22** | F02 | `radar-file-import/1.0.0` | **Đạt** | `test/product-radar.test.mjs` (`T22`): 2 báo cáo tuần chồng lấn trả `different_period`, tệp lặp -> `duplicate`, chỉnh số cùng kỳ -> `revision = 2` không cộng dồn, không tăng `todayMarketIds` |
| **T23** | F02 | `radar-file-import/1.0.0` | **Đạt** | `test/product-radar.test.mjs` (`T23`) & `scripts/qa-radar-p0.py`: từ chối tệp `.tmp` đang ghi, ID khoa học `1.73207E+18`, sai header, công thức `=CMD|...`, cột PII `buyer_email`; 0 dòng ghi dở, giữ nguyên tệp gốc |
| **T24** | E04 | `product-radar.js` | **Đạt** | `test/product-radar.test.mjs` (`T24`) & `scripts/qa-radar-p0.py`: hiển thị tách biệt `Python/Playwright: cần xác minh`, `Chrome bấm tay: đã lưu (10 ID)`, và `Mốc cũ` ngày sau; không hiển thị `0 đã bán` khi thiếu số; khớp SQLite sau reload |

---

## 7. Kết quả kiểm thử hồi quy tổng thể (G01)

| Bộ kiểm thử | Lệnh chạy | Kết quả | Ghi chú |
|---|---|---|---|
| Kiểm thử DOM & `scan-tiktok.py` ngoại tuyến | `python scripts/qa-radar-cards.py` | **7/7 PASS** | Chặn 100% mạng ngoài, không dùng profile thật |
| Toàn bộ kiểm thử Node (gồm Worker bundle, Server, Planner, Discovery, Opportunity, Local Workspace, Product Radar) | `npm.cmd test` | **306/306 PASS** (`0 fail`) | Xác nhận `build-worker.mjs` sạch mã local, CSP không inline script, migration `0018` hợp lệ |
| QA P0 E2E Chromium + Tiện ích thật + Bản sao DB thật | `python scripts/qa-radar-p0.py` | **4/4 nhóm PASS** | Nâng cấp bản sao `%USERPROFILE%\.onelab\workspace.sqlite` giữ đúng 57 YouTube ID / 61 obs / 11 Discovery workspaces; chạy lại migration 0 trùng; mobile 390px không tràn ngang; `onelab-social` v1.4.0 chạy song song `onelab-planner` với 0 lỗi |
| QA Local Workspace hiện có (SKU, Opportunity, Planner, Backup/Restore) | `python scripts/qa-local-workspace.py` | **PASS** | Không hồi quy trên Planner, Discovery hay sao lưu cục bộ |
| QA Product Discovery cũ (`scripts/qa-product-discovery.py`) | `python scripts/qa-product-discovery.py --base http://127.0.0.1:4196/` | **Dừng tại dòng 1588 (lỗi có sẵn trước P0)** | Vượt toàn bộ dòng 1–1587 (gồm Home Planner, Keyword Lab, Discovery, Opportunity, mobile overflow). Dừng tại `#demand-planner-rows` do dòng 239 `demand-crosscheck.js` gọi `showPlannerIdeas([])` trước khi gặp lỗi 429 — thuộc thay đổi local có sẵn ngoài phạm vi P0 (đúng nguyên tắc không sửa luồng Google Ads trong `README.md`). |

---

## 8. Biên bản đợt thử thật D0–D2 (G02) và Vận hành 7 ngày (G03)

*Theo `NGHIEM-THU.md#5-biên-bản-cho-từng-đợt`, không dùng dữ liệu mô phỏng hay chạy dồn vài phút để điền vào bảng này.*

| Ngày UTC | Phiên bản | Nguồn / ngành / cách đọc | Dự kiến / đã thử / bỏ qua | ID đọc đúng / ID mẫu | Tìm lại / tới hạn | Cặp đo được | Can thiệp / phí | Lỗi chính |
|---|---|---|---|---|---|---|---|---|
| D0 | `radar-cards/2.0.0` | `shop` & `tiktok` (chờ G0) | `0 / 0 / 0` (`not_attempted`) | Không đo được | Chưa đến hạn | Chưa đến hạn | `0 / $0` | Chặn ở G0: `permission_unknown` |
| D1 | — | — | Chưa chạy | — | — | — | — | Chờ D0 hợp lệ |
| D2 | — | — | Chưa chạy | — | — | — | — | Chờ D0–D1 hợp lệ |
| Ngày thử 1–7 | — | — | Chưa chạy | — | — | — | — | Chờ G2 đạt trước khi mở 3 ngành |

---

## 9. Tích hợp Proxy/VPN Mỹ (Hướng 1) & Kích hoạt bản P0 trên cổng `4174`

### 9.1 Khảo sát nguồn VPN / Proxy Mỹ miễn phí có API

| Nguồn | Miễn phí / Hạn mức | Có API/CLI? | Đánh giá cho TikTok Mỹ trên OneLab |
|---|---|---|---|
| **Webshare Free** (`proxy.webshare.io`) | 10 proxy tĩnh, **1 GB/tháng**, không cần thẻ | **Có REST API chính thức** (`/api/v2/proxy/list/`, HTTP & SOCKS5, lọc `country_code=US`) | **Đã tích hợp trực tiếp vào [radar-proxy.mjs](../../scripts/radar-proxy.mjs)** qua biến môi trường `WEBSHARE_API_KEY`. Chỉ định tuyến riêng luồng Radar/Playwright, không ảnh hưởng mạng máy. Lưu ý: IP datacenter vẫn có thể gặp Security Check của TikTok nhưng đã định tuyến đúng vùng US. |
| **Windscribe Free** | **10 GB/tháng** (xác nhận email), chọn thẳng thành phố Mỹ | App desktop + **Chrome extension** (không có REST API xoay proxy ở gói free) | **Khuyên dùng nhất cho Hướng 1 (Chrome + `onelab-social` 1.4.0):** bật VPN Mỹ riêng trong hồ sơ Chrome (không ảnh hưởng mạng VN của máy), mở `shop.tiktok.com/us/k/...` và bấm 1 chạm vào OneLab local. |
| **Proton VPN Free / PrivadoVPN Free** | Proton không giới hạn dung lượng; Privado 10 GB/tháng | Tải tệp cấu hình **WireGuard (`.conf`) / OpenVPN (`.ovpn`)** cho server US; không có REST API free | Dùng qua WireGuard/OpenVPN hoặc cổng proxy cục bộ (`ONELAB_RADAR_PROXY_URL=socks5://127.0.0.1:<port>`). |
| **VPN Gate (ĐH Tsukuba)** (`vpngate.net/api/iphone/`) | Miễn phí, không cần tài khoản | Có CSV API công khai — đo thực tế lúc 14:49 ngày 17/12: `98` relay toàn cầu, chỉ **`2` relay US** | **Không khuyến nghị cho phiên đăng nhập:** là máy chủ tình nguyện bên thứ ba, thiếu ổn định và rủi ro bảo mật nếu đăng nhập tài khoản. Không tích hợp danh sách proxy mở không xác thực. |

### 9.2 Đã triển khai & kiểm chứng bổ sung
- Thêm [scripts/radar-proxy.mjs](../../scripts/radar-proxy.mjs) hỗ trợ cả `WEBSHARE_API_KEY` (lọc `valid=true` & `country_code=US`, cache 15 phút, che toàn bộ thông tin xác thực trước UI) và `ONELAB_RADAR_PROXY_URL` (`http://` hoặc `socks5://`), nối vào `scripts/scan-tiktok.py` (Playwright `proxy=...`), `scripts/product-radar.mjs` và `scripts/preview-worker.mjs` (tự đọc từ User env Windows).
- Nâng cấp kiểm thử: `49/49` test ở `product-radar.test.mjs` + `server.test.mjs` + `discovery-ui.test.cjs` PASS; `qa-radar-p0.py` chạy trọn chu trình **Hướng 1 qua cả 3 ngành** (`chrome-start → chrome-next → read-cards.js → chrome-report`, `three_sector_chrome_flow: 3`, nạp song song `onelab-social` v1.4.0 và `onelab-planner`, `0` lỗi trang).

### 9.3 Đã sao lưu, nâng cấp cổng `4174`, chạy thật & sửa 5 lỗi thực chiến
- **Bản sao lưu trước `0018`:** `%USERPROFILE%\.onelab\backups\workspace-pre-0018-2026-12-17.sqlite` (đã kiểm `PRAGMA integrity_check = ok`, `18` migration).
- **Chạy thật trên cổng `4174` lúc `15:10:38` (17/12/2026):**
  - Bấm trực tiếp nút **Tìm sản phẩm** trên `http://127.0.0.1:4174/discovery.html#product-radar` → hoàn tất `13` tác vụ trong `radar_runs`/`radar_jobs`, **`0` lỗi JS (`pageerror`), `0` lỗi console, `0` lỗi HTTP, không tràn ngang**.
  - **YouTube live:** lưu thêm mới lên **`63` ID / `30` nhóm** (`63/63` số nguyên). **Diễn đàn (Stack Exchange) live:** `3` gợi ý.
  - **Probe trực tiếp `scan-tiktok.py` (hồ sơ tạm, không lách xác minh):** `shop.tiktok.com/us/k/pet-hair-remover` trả `blocked / verify_required`, `www.tiktok.com/search/video` trả `blocked / login_required` (tiêu đề `Log in | TikTok`, `"Log in to search for popular content"`) trong tổng `8,4s`.
- **5 lỗi thực chiến đã phát hiện và sửa ngay trong lượt chạy thật:**
  1. `scripts/scan-tiktok.py` & `capture.mjs`: trước bản sửa, tường đăng nhập TikTok Search (`Log in | TikTok`) bị chờ hết 12s thành `timeout`; đã bổ sung nhận diện tiêu đề `Log in` / `Đăng nhập`, đường dẫn `/login` và thông điệp tiếng Việt → trả đúng `blocked / login_required` trong `8,4s`.
  2. `scripts/radar-store.mjs`: `migrateLegacyScans()` trước bản sửa không điền ngược `last_attempt_at` / `last_success_at` vào `radar_source_state` khiến nguồn YouTube đã có 57 ID vẫn hiện `"Chưa có"`; đã bổ sung backfill từ `radar_observations`.
  3. `scripts/product-signals.mjs`: cùng 1 lượt quét YouTube gặp lại cùng video ở 2 truy vấn cách nhau 3 giây bị gắn `too_close` (`Chưa đủ khoảng cách`) thay vì `single_point` (`Một mốc`); đã nâng ngưỡng tách lần đọc riêng trên cùng ngày lên `>= 60 giây`.
  4. `scripts/preview-worker.mjs`: trước bản sửa chỉ đọc `YOUTUBE_API_KEY` từ Windows User env khi có `--open-browser`; đã mở cho mọi phiên `--persistent` kèm `WEBSHARE_API_KEY` và `ONELAB_RADAR_PROXY_URL`.
  5. `product-radar.js`: sửa hướng dẫn nhầm trên thẻ `Báo cáo local` và hiển thị nhãn `Stack Exchange API` / đơn vị `gợi ý` cho thẻ `Diễn đàn`.

### 9.4 Bước thao tác trực tiếp của người bán để chốt mốc D0 thật (Hướng 1)
1. **Nạp tiện ích Chrome `onelab-social` v1.4.0:** mở `chrome://extensions` → bật **Developer mode** → **Load unpacked** → chọn thư mục `D:\onelab\extensions\onelab-social`.
2. **Bật đường ra Mỹ (chọn 1 trong 2):**
   - Dùng **Chrome (hướng 1 trực tiếp):** cài extension **Windscribe Free** (chọn server US) trên cùng hồ sơ Chrome → mở `http://127.0.0.1:4174/discovery.html#product-radar` → bấm **Xác nhận có quyền nguồn** trên thẻ TikTok Shop / TikTok Video → bấm **Cấp quyền tiện ích Chrome** → bấm **Quét bằng Chrome 1 chạm** (hoặc tự mở `shop.tiktok.com/us/k/pet-hair-remover` rồi bấm biểu tượng tiện ích).
   - Hoặc dùng **Webshare Free API / proxy cục bộ** cho cửa sổ `tiktok-browser`: chạy lệnh PowerShell đặt User env một lần (`[Environment]::SetEnvironmentVariable('WEBSHARE_API_KEY','<key>','User')` hoặc `ONELAB_RADAR_PROXY_URL`) rồi khởi động lại OneLab và bấm **Mở TikTok để xác minh**.

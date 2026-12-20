# Hướng dẫn bàn giao OneLab cho Meta Muse (Cài đặt & Vận hành trên Linux VM)

Tài liệu này dùng để giao toàn bộ thư mục `onelab` cho **Meta Muse** cài đặt và vận hành trực tiếp trong môi trường Linux VM của Muse (cũng chạy y hệt trên Windows/macOS).

## 1. Kiến trúc chạy không phụ thuộc (`0 dependencies`)

- **Runtime duy nhất:** `Node.js >= 22.13.0` (dùng sẵn `node:sqlite`, không cần `npm install`, không cần Docker).
- **1 kho dữ liệu chung:** `~/.onelab/workspace.sqlite` (hoặc tùy chỉnh bằng biến `ONELAB_LOCAL_DATA_DIR`).
- **3 cửa điều khiển dùng chung 1 lõi:**
  1. **MCP Server `stdio`:** `node scripts/onelab-mcp.mjs` (Muse dùng `tools/list` để xem công cụ hiện có). Khi làm sách, dùng [luồng Kindle](kindle/README.md) riêng và bỏ qua quét Shopify. Hồ sơ sách trao đổi qua JSON.
  2. **JSON CLI:** `node scripts/onelab-cli.mjs <command>` (Muse gọi trực tiếp qua shell nếu không nối MCP).
  3. **Giao diện web local:** `npm run local` → `http://127.0.0.1:4174/discovery.html` (xem thẻ sản phẩm, thả Trends CSV, đọc insight do chính Muse ghi ngược vào SQLite).

## 2. Lệnh kiểm tra sau khi chép thư mục vào VM của Muse

```bash
cd /path/to/onelab
node -v
npm run doctor
npm test
```

Nếu `npm run doctor` trả `"ok": true` và `npm test` xanh toàn bộ là OneLab đã sẵn sàng hoạt động.

## 3. Cấu hình nguồn dữ liệu Mỹ (hướng miễn phí)

| Nguồn | Trọng số điểm | Cách bật trong VM của Muse |
|---|---:|---|
| Stack Exchange (nỗi đau thật) | 20/100 | Tự động chạy, không cần key |
| Google Taxonomy + Trending RSS US | Bổ trợ | Tự động chạy, không cần key |
| YouTube Data API v3 (Shorts US 30 ngày) | 20/100 | Đặt biến môi trường `YOUTUBE_API_KEY` |
| Google Keyword Planner US | 30/100 | Đăng nhập Google Ads trên Chromium → chép request `Batch` dạng cURL → chạy `npm run install-planner -- /tmp/curl.txt --replace` (hoặc cài tiện ích `extensions/onelab-planner/`) |
| Google Trends US 12 tháng + Rising | 15/100 | Tải tệp CSV 12 tháng từ link sẵn trên thẻ → gọi `analyze_trends_csv` hoặc thả vào giao diện web |
| Độ hợp Shopify organic giai đoạn đầu | 15/100 | Tự động chấm theo quy tắc + giá bán lẻ thử (`--price`) |

> [!IMPORTANT]
> Không dán cookie, token hay `planner-capture.txt` vào đoạn chat hoặc git. Mọi phiên đăng nhập chỉ lưu cục bộ trong `ONELAB_LOCAL_DATA_DIR` với quyền `0600`.

## 4. Prompt mẫu để giao việc cho Muse ngay sau khi cài

Anh có thể gửi nguyên đoạn dưới đây cho Muse sau khi chép repo `onelab` vào workspace của Muse:

```text
Đọc tệp MUSE.md trong thư mục onelab.
1. Kiểm tra môi trường bằng `node scripts/onelab-cli.mjs doctor` (hoặc MCP tool `check_health`).
2. Chạy quét sản phẩm Mỹ hôm nay bằng `run_daily_autopilot` (hoặc `node scripts/onelab-cli.mjs run --planner 5 --limit 10`).
3. Đọc danh sách sản phẩm xếp hạng bằng `get_today_products`.
4. Với top 3 sản phẩm điểm cao nhất:
   - Mở link Google Trends US (Google Shopping 12 tháng & Rising 90 ngày) có sẵn trong `trendsUrls`, tải CSV nếu truy cập bình thường không gặp CAPTCHA, rồi gắn vào thẻ bằng `analyze_trends_csv` để chốt đà 4 tuần.
   - Phân tích sâu insight marketing (nỗi đau, rào cản mua, 3 hook hình ảnh 3 giây đầu, kịch bản ngắn cho Facebook Reels / TikTok traffic free / YouTube Shorts) và lưu ngược vào chính thẻ sản phẩm trong OneLab bằng `save_agent_insight`.
   - Xuất trọn gói SEO + Multi-channel Organic Brief bằng `generate_organic_brief`.
5. Báo cáo lại cho tôi top 3 sản phẩm kèm điểm minh bạch, độ tin cậy, lý do đáng thử, rủi ro và kế hoạch quay tuần này. Tuyệt đối không bịa doanh số hay số liệu khi thiếu nguồn.
```

## 5. Bảo toàn dữ liệu & Sao lưu

- Trước khi nâng cấp schema SQLite, luôn tạo bản sao qua nút sao lưu trong UI hoặc `npm run restore-local`.
- Kiểm thử tự động dùng thư mục tạm `ONELAB_LOCAL_DATA_DIR`, không bao giờ ghi đè `workspace.sqlite` thật.

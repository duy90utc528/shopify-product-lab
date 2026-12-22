# Hướng dẫn bàn giao OneLab cho Meta Muse (Cài đặt & Vận hành trên Linux VM)

Tài liệu này dùng để giao toàn bộ thư mục `onelab` cho **Meta Muse** cài đặt và vận hành trực tiếp trong môi trường Linux VM của Muse (cũng chạy y hệt trên Windows/macOS).

## 1. Kiến trúc chạy không phụ thuộc (`0 dependencies`)

- **Runtime duy nhất:** `Node.js >= 22.13.0` (dùng sẵn `node:sqlite`, không cần `npm install`, không cần Docker).
- **1 kho dữ liệu chung:** `~/.onelab/workspace.sqlite` (hoặc tùy chỉnh bằng biến `ONELAB_LOCAL_DATA_DIR`).
- **3 cửa điều khiển dùng chung 1 lõi:**
  1. **MCP Server `stdio`:** `node scripts/onelab-mcp.mjs` (Muse gọi trực tiếp 13 công cụ JSON-RPC 2.0 có phân quyền Đọc / Ghi).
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

## 3. Khám phá nhu cầu khách Mỹ

Chạy `npm run demo:discovery` để xem một ví dụ có nguồn. Luồng chính dùng [tệp tín hiệu và Trends](MARKET-GAP.md) hoặc tìm trên web khi đã cấu hình `BRAVE_SEARCH_API_KEY` và chủ tài khoản bật tùy chọn. Việc tìm kiếm có thể tính phí. Sau khi chọn sản phẩm, chỉ chuyển sang kiểm mẫu khi vượt qua đủ 9 điều kiện.

### Điểm tín hiệu bổ sung của luồng quét danh mục cũ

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
2. Đọc docs/MARKET-GAP.md. Bắt đầu từ một nhóm khách bằng discover_market_problems. Đọc vấn đề lặp lại và giải pháp đã có. Dùng propose_market_solution với runId, problemId, keyword khi có giả thuyết đáng kiểm tra.
3. Gọi get_today_products. Kiểm tra nhu cầu chưa được đáp ứng, so đối thủ cùng ZIP và xác minh báo giá cùng SKU. Gắn Trends đúng từ khóa bằng analyze_trends_csv.
4. Dùng review_market_gap để lưu bằng chứng, đọc lại kết quả và báo cáo lý do loại hoặc dữ liệu còn thiếu.
5. Chỉ chuẩn bị kiểm mẫu hoặc nội dung nháp cho marketGap.status = eligible. Nếu không có ứng viên đạt, báo 0 và dừng. Không tự đặt hàng, nhắn tin hay đăng bài. Đọc mục muse của get_today_products và đối soát với đơn organic đã giao nếu có SKU liên kết.
```

## 5. Bảo toàn dữ liệu & Sao lưu

- Trước khi nâng cấp schema SQLite, luôn tạo bản sao qua nút sao lưu trong UI hoặc `npm run restore-local`.
- Kiểm thử tự động dùng thư mục tạm `ONELAB_LOCAL_DATA_DIR`, không bao giờ ghi đè `workspace.sqlite` thật.

# Khám phá nhu cầu hằng ngày

Đọc [kết quả thực tế ngày 22/12/2026](scans/2026-12-22.md) để thấy đầu vào, cách truy vấn thay đổi và những bằng chứng khiến một phương án phải dừng.

[Đo tăng trưởng, kết nối 1688/Taobao và so sánh cạnh tranh](MARKET-EVIDENCE.md) hướng dẫn bổ sung `research` vào từng chủ đề, sử dụng `--profiles` và bật tùy chọn `--connect` khi đã có khóa.

## Hai cách chạy

| Cách chạy | Nguồn và nơi nhận kết quả |
|---|---|
| Tác vụ ChatGPT | Tìm kiếm web công khai theo lịch riêng và trả báo cáo trong cuộc trò chuyện. Dùng bộ phân tích dưới đây khi có môi trường chứa mã nguồn. Nếu chỉ có web, nêu rõ đã phân tích trên web. Không tự đồng bộ với SQLite trên máy cá nhân. |
| OneLab trên máy hoặc VM | Tìm qua Brave Search API và Google Trending Now RSS. Ghi SQLite cục bộ, xuất JSON và hiển thị ở **Discovery**. Cần Node.js 22.13 trở lên và máy hoạt động. |

Không cần tên sản phẩm. Mặc định dùng ba hoạt động trong `scripts/daily-market.mjs`. Chạy `npm run market:daily -- --plan` để xem truy vấn ban đầu mà không gọi mạng. Có thể thay bằng 1–3 hoạt động tiếng Anh, ví dụ `--topics "sewing in small spaces|commuting in rain"`.

### Tự chạy trên máy có khóa

Chỉ dùng khi đã cho phép sử dụng và lưu kết quả theo gói dịch vụ. Cấu hình `BRAVE_SEARCH_API_KEY` trong môi trường của tiến trình. Không thêm khóa vào Git, lệnh hoặc tệp bằng chứng. Tiến trình chỉ gửi khóa tới API Brave. Mỗi ngày tối đa 26 truy vấn Brave có thể tính phí cộng một lượt lấy RSS trong một lần thu thập thành công. Dừng truy vấn khi nhận mã 401, 402, 403 hoặc 429.

```bash
# Chạy một lần
npm run market:daily -- --search

# Hoặc chạy ngay rồi giữ tiến trình tới 01:00 UTC mỗi ngày
npm run market:daily -- --search --watch

# Xem kết quả trên cùng máy và cùng thư mục dữ liệu
npm run local
```

Không chạy đồng thời hai lịch nếu chỉ cần một luồng. Tiến trình watch cần tiếp tục hoạt động. Lịch ChatGPT độc lập với lệnh watch. GitHub lưu mã nguồn và chạy bộ kiểm thử, không tự chi tiền để tìm kiếm.

### Nhập dữ liệu công khai mà không dùng khóa

Với kết quả công cụ tìm kiếm hoặc Muse, chuẩn bị một tệp JSON riêng ngoài repo. Ví dụ cấu trúc tối thiểu không có bằng chứng. Trường `day` là ngày UTC của lượt thu thập.

```json
{
  "day": "2026-12-22",
  "trending": [],
  "topics": [{
    "topic": "walking dogs in winter",
    "sources": {
      "reddit": {"rows": []},
      "facebook": {"rows": [], "status": "restricted"},
      "tiktok": {"rows": [], "status": "restricted"}
    }
  }]
}
```

1. Tìm bài phản ánh hoặc xin ý kiến trên từng nguồn theo `--plan`. Với mỗi nguồn, dùng `rows` gồm các mục có `url`, `title` hoặc `text`, và `date` nếu có mốc ngày YYYY-MM-DD rõ ràng. Dùng URL HTTPS bài gốc. Không ghi tên cá nhân, liên hệ hay cookie. Có thể dùng `pages` thay `rows` cho mảng khối văn bản kết quả tìm kiếm công khai ở dạng tiêu đề, URL trong ngoặc và mã nguồn trong dấu 【】. Bộ đọc từ chối định dạng lạ. Xóa tệp thô theo quy định lưu trữ của nguồn.
2. Chạy lệnh xem trước. Lấy `focus` tự sinh từ lời phàn nàn để tìm thêm trên Reddit. Đưa kết quả vào `followup` bên cạnh `sources`, cùng định dạng. Không đổi từ khóa đầu vào theo tên sản phẩm dự đoán.
3. Xem trước lần nữa. Dùng `marketQuery` của nhóm có `marketDue` để tra `kickstarter`, `ali1688`, `taobao`, `amazon`, `walmart`, `temu`, `tiktokShop`. Có thể bổ sung kết quả cho nhóm khác và dịch truy vấn sang tiếng Trung. Ghi trạng thái `restricted` nếu bị chặn, `unavailable` nếu lỗi, `empty` khi tìm không có kết quả. Nguồn bỏ qua sẽ là `not_scanned`.
4. Nạp tiêu đề từ [Trending Now Mỹ](https://trends.google.com/trending?geo=US) trong 24 giờ vào `trending`. Mảng trống được hiểu là chưa có dữ liệu. Chạy lệnh ghi duy nhất khi đã hoàn tất. Dùng tệp dưới 2 MB và tối đa 80 mục mỗi nguồn mỗi chủ đề.

```bash
node scripts/collect-market.mjs --feed /private/market.json --preview
node scripts/collect-market.mjs --feed /private/market.json
node scripts/onelab-cli.mjs muse-queue
```

Bản xem trước không gọi mạng, không đọc lịch sử và không ghi dữ liệu. Lệnh ghi chỉ nhận tệp đúng ngày UTC. Mặc định lưu vào `~/.onelab/workspace.sqlite`. Dùng `ONELAB_LOCAL_DATA_DIR` cho cả giao diện và CLI hoặc `--data-dir` cho một lượt độc lập. Mỗi thư mục lưu một lô mỗi ngày. Chạy lại trả kết quả đã lưu kể cả khi lô chỉ đọc được một số nguồn. Tiến trình cùng ngày dùng khóa tệp và lưu cả lô trong một giao dịch. Nếu lỗi toàn bộ quyền truy cập, kiểm tra trạng thái nguồn và biến môi trường. CLI trả mã 2 nếu không có nguồn tìm kiếm nào phản hồi hữu ích.

## Cách đọc kết quả

- Loại liên kết không đúng nền tảng, trang danh mục, nội dung nhạy cảm và thảo luận có mốc ngày ngoài 90 ngày. Gộp theo URL, văn bản chuẩn hóa, tiêu đề dài hoặc đoạn đầu giống nhau. Không nhận diện hết bài diễn đạt lại và có thể gộp nhầm bài có tiêu đề giống nhau.
- Khi có đủ bài ghi ngày, ưu tiên chúng để học truy vấn mở rộng. Xếp từ tiếng Anh xuất hiện trong ít nhất hai bài, ưu tiên từ sát lời phàn nàn. Tìm tiếp với hai từ nổi bật. Cờ `alternative` cần ít nhất hai bài có từ chối gần cùng một từ và ít nhất hai tín hiệu phàn nàn. Người đọc xác nhận ý nghĩa qua URL.
- Lịch sử xét tối đa 90 ngày, phân tích tối đa 200 thảo luận mỗi hoạt động. Số mới thấy đo đường dẫn chưa xuất hiện trong lịch sử gần đây. Số này phụ thuộc độ phủ của bộ tìm kiếm. Dữ liệu cũ hơn vẫn nằm trong nhật ký SQLite. Tìm kiếm trực tiếp dùng [bộ lọc độ mới của Brave](https://api-dashboard.search.brave.com/api-reference/web/search/get) cho bài cộng đồng. Không dùng ngày lập chỉ mục để suy ra ngày đăng.
- `priority` chỉ xếp thứ tự khảo sát. Bản trực tiếp tra thêm các sàn cho tối đa hai hoạt động ưu tiên. Tiêu đề Google [Trending Now](https://support.google.com/trends/answer/3076011) là tín hiệu phụ. [Quy tắc duyệt](MARKET-GAP.md) vẫn cần dữ liệu theo tuần cho từ khóa, bằng chứng Mỹ, cạnh tranh và báo giá.
- Mở **Discovery** và chuyển giữa các hoạt động. Đọc từng bài trước khi tạo giả thuyết sản phẩm. Mọi kết quả từ chỉ mục giữ trạng thái chưa xác minh. Không tự mua, đăng bài, nhắn tin, mở bán hoặc coi thiếu nguồn là thiếu đối thủ.

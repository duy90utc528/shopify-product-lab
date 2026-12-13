# Đối chiếu tin đang bán trên eBay Mỹ

Dùng sau khi Discovery đã đề xuất một ứng viên cụ thể. Chọn ứng viên, kiểm tra cụm từ rồi bấm đối chiếu eBay để xem các tin đang chào bán. Không có truy vấn tự động khi mở trang hoặc thay đổi ứng viên.

**Giá chào bán không phải giá giao dịch.** Tin xuất hiện không chứng minh số đơn, hàng còn trong kho, tỷ lệ chuyển đổi hay tiềm năng sinh lời. Không cộng giá hoặc số tin vào điểm ứng viên, không lấy trung bình để suy giá bán thực tế. Nếu không có kết quả, có thể bộ lọc quá chặt, không đồng nghĩa sản phẩm chưa có đối thủ.

## Điều kiện để bật

- Đây là kết nối tùy chọn, mặc định tắt. [Điều kiện dùng eBay Buy APIs](https://developer.ebay.com/api-docs/buy/buy-requirements.html) yêu cầu xem xét quyền truy cập production và mô hình sử dụng. Có khóa ứng dụng **không đồng nghĩa** đã được phép dùng cho mục đích này. Chỉ cấu hình sau khi đã được eBay chấp thuận đúng trường hợp sử dụng. Nếu chưa có quyền, để nguồn này tắt.
- Giữ Site ở chế độ riêng tư cho chủ sở hữu, cổng đăng nhập Sites, binding D1 `DB` và các migration từ `0000` đến `0002_ebay_limits.sql`. Chạy lại bản dựng Worker sau khi cập nhật mã. Không thay đổi migration cũ.
- Trong **Secrets** của Site, đặt `RESEARCH_OWNER_EMAIL` theo [hướng dẫn các nguồn](KEYWORD-PROVIDERS.md), `EBAY_CLIENT_ID` (App ID) và `EBAY_CLIENT_SECRET` (Cert ID) của ứng dụng production. Không dùng bộ khóa Sandbox, mật khẩu cá nhân, mã đăng nhập, user token hay thông tin tài khoản bán hàng. Không lưu giá trị vào Git, ảnh chụp, URL hoặc trường nhập từ khóa.
- Cờ `ebay_browse` chỉ cho biết chủ Site có cấu hình đúng hình thức. Không kiểm tra token hay gọi eBay trong lúc xác định trạng thái. Không có luồng xin quyền tài khoản cá nhân. Muốn tắt, gỡ secret ứng dụng khỏi Site.

## Dữ liệu và giới hạn

[Browse search](https://developer.ebay.com/develop/api/buy/browse_api/item/search) dùng thị trường `EBAY_US`. Worker yêu cầu 30 tin đầu theo thứ tự mặc định, với [bộ lọc chính thức](https://developer.ebay.com/api-docs/buy/static/ref-buy-browse-filters.html) cho hàng mới (1000), địa điểm hàng tại Mỹ và có thể gửi tới Mỹ. Worker chỉ giữ tin giá cố định USD có thông tin giao hàng. Bỏ qua đấu giá, giá không hợp lệ, tin hết hạn tại thời điểm đọc, URL không khớp mã và một số tin kỹ thuật số nhận biết qua tên hoặc danh mục.

Đây **không phải bảo đảm hàng vật lý**. Mở liên kết gốc để kiểm tra đúng món, kích thước, biến thể, tình trạng tồn kho và giao hàng. Giá hiển thị không cộng phí vận chuyển hay thuế. Thông tin có thể thay đổi sau lúc kiểm tra.

Hiển thị riêng tối đa 12 tin, kèm thời điểm đọc, liên kết gốc và hạn xem 30 phút. Không lưu tin trong D1, không xuất kèm danh sách ứng viên, không đưa vào nội dung quảng cáo hay điểm số. Không dùng tên người bán, đánh giá, ảnh, mã bưu chính hoặc thông tin cá nhân. Tham khảo [điều khoản nội dung eBay, mục 8](https://developer.ebay.com/join/api-license-agreement) trước khi thay đổi cách hiển thị, phân tích hoặc lưu dữ liệu.

## Hợp đồng kỹ thuật

Cùng nguồn với Site, đúng tài khoản đã đăng nhập và đã ghim. `GET /api/research/capabilities` trả thêm một cờ boolean. `POST /api/research/query` nhận JSON:

```json
{"provider":"ebay_browse","keyword":"travel mug"}
```

Kết quả có `provider`, `keyword`, `runAt`, `expiresAt`, `limits` và `rows`. Mỗi dòng chỉ chứa `itemId`, `title`, `url`, `price` (số), `currency` (USD). URL công khai đã loại thông số theo dõi, giữ mã biến thể nếu có.

- Xác thực bằng [OAuth Client Credentials](https://developer.ebay.com/develop/guides/sell/authorization) tại `POST https://api.ebay.com/identity/v1/oauth2/token`, scope `https://api.ebay.com/oauth/api_scope`. Chỉ tái sử dụng token ứng dụng trong bộ nhớ tiến trình, làm mới ở lượt tra thủ công tiếp theo khi gần hết hạn hoặc đổi khóa.
- Mỗi lần tra chỉ gọi `GET https://api.ebay.com/buy/browse/v1/item_summary/search` một lần, có thể kèm lần lấy token nói trên. Không tùy chỉnh endpoint, không theo chuyển hướng, không lặp lại khi lỗi, không đặt mua, đặt giá hay xử lý đơn.
- Thời gian chờ chung 22 giây. Giới hạn nội bộ 20 lần thử mỗi ngày UTC, cách nhau ít nhất 3 giây. Bộ đếm riêng chỉ chứa tên nguồn, ngày, số lần thử và thời điểm gần nhất. Lỗi cũng tính một lượt. Không thay thế giới hạn của eBay.
- Nếu gặp lỗi xác thực, kiểm tra quyền production và cấu hình khóa; không dán token hoặc nội dung phản hồi thô vào chat. Khi chưa có cơ sở dữ liệu, cấu hình hoặc quyền, không có kết quả thay thế giả lập.

Kiểm thử: `node --test test/ebay-browse.test.mjs`. Dùng HTTP giả lập và SQLite trong bộ nhớ, không cần khóa thật. Chưa kiểm chứng quyền production, dữ liệu hàng hóa thực, mức sử dụng API hay kết nối mạng từ Site.

### Quét theo danh mục mà không có keyword

`POST /api/research/category-listings` nhận đúng `{"scope":"home_storage"}`, yêu cầu cùng quyền như trên. Đọc tối đa 30 tin từ danh mục **Home Organization Supplies (43502)** theo `sort=newlyListed`, trả tối đa 12 tin đủ tiêu chí đã có. Không có `q`. Cùng quota eBay; nút riêng, không gọi tự động và không dựa vào FastMoss. Chưa nghiệm thu production.

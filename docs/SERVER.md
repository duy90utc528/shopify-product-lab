# Máy chủ OneLab V2

## Phạm vi

Mỗi tài khoản trên cùng một Site có **một không gian riêng**, lưu bản hiện tại của toàn bộ danh sách SKU. Đây không phải kho dữ liệu Shopify hay hệ thống xử lý thanh toán. Worker không kết nối Shopify, không giữ thông tin đăng nhập shop và không tự chạy quảng cáo. CSV Trends được đọc trong trình duyệt. Tệp xuất Shopify phải đi qua quy trình [ẩn danh của adapter](SHOPIFY.md).

Dùng Site **chỉ chủ sở hữu truy cập**. Cổng đăng nhập của Sites phải xác thực và cấp danh tính đáng tin cậy cho Worker; không mở trực tiếp Worker trên mạng khác. API chỉ dùng mã người dùng do cổng cấp, băm SHA-256 làm khóa phân vùng. Băm mã không phải mã hóa nội dung. Không lấy danh tính từ email, URL, JSON hay token của dịch vụ. Nếu đổi nền tảng lưu trữ, cần thay cơ chế xác thực trước khi triển khai.

## Chạy thử không có dữ liệu thật

Dùng Node.js 22.13 trở lên hoặc 24. Không cần cài gói npm.

```sh
node --test
node scripts/preview-worker.mjs 4173
```

Mở `http://127.0.0.1:4173/`. Lệnh trên chạy bản đóng gói trong tiến trình riêng, chỉ nghe trên loopback, với **một danh tính thử dùng chung** và SQLite trong bộ nhớ. Đóng tiến trình là mất dữ liệu. Khởi động lại sau khi sửa mã. Không mở cổng này ra Internet. Trình xem thử không kiểm chứng được quyền truy cập Site hoặc kết nối D1 thật.

1. Tạo ứng viên thử. Tải lại trang để kiểm tra trạng thái đã lưu và nhật ký đồng bộ.
2. Mở thêm một tab. Sửa tab đầu, chờ lưu xong rồi sửa tab thứ hai. Tab thứ hai phải báo xung đột và giữ bản đang sửa để tải JSON.
3. Tải JSON trước khi đọc lại bản mới nhất, đối chiếu và nhập lại phần cần giữ. Nhật ký không lưu bản cũ để khôi phục.
4. Đối chiếu [danh sách nghiệm thu](RELEASE-REVIEW.md) với Site riêng trước khi nhập dữ liệu vận hành.

## Hợp đồng HTTP

Chỉ dùng yêu cầu cùng nguồn từ trình duyệt trên Site. Dữ liệu không được lưu trong bộ nhớ đệm HTTP. API không bật CORS.

| Yêu cầu | Kết quả |
| --- | --- |
| `GET /api/workspace` | Chưa có dữ liệu: `{"revision":0,"state":null}`. Đã có: `{revision,state,updatedAt}`. |
| `PUT /api/workspace` | JSON `{revision,state}`, yêu cầu Origin khớp. Trả về `{revision,updatedAt}` với phiên bản tăng đúng 1. |
| `GET /api/history` | `{events:[{revision,updatedAt,productCount}]}`; tối đa 20 dòng mới nhất. |

- **409**: phiên bản cũ hoặc không tồn tại. Không tự gửi lại với revision mới. Đối chiếu hai bản trước khi ghi.
- **401/403**: kiểm tra đăng nhập, quyền Site và nguồn gọi. Không sửa bằng cách giả mạo danh tính.
- **400/415/422**: kiểm tra JSON, kiểu nội dung, dữ liệu nhạy cảm và cấu trúc bản sao. Không lưu bản minh họa.
- **413**: toàn bộ yêu cầu vượt 1.800.000 byte UTF‑8. Tải bản sao rồi lưu trữ bớt dữ liệu. Giao diện dành một phần dung lượng cho vỏ JSON.
- **503**: dữ liệu chưa được xác nhận. Tải JSON của tab trước khi làm mới. Kiểm tra binding và migration; không tự tạo lại cơ sở dữ liệu.

Bản sao `onelab/v1` phải có 1–250 sản phẩm, SKU không trùng và mã đang chọn hợp lệ. Không gian trống chỉ là trạng thái mở đầu, không phải bản ghi có thể ghi đè dữ liệu có sẵn. Các trường `nominee` và `sample` là tùy chọn. Máy chủ kiểm tra thêm danh sách trường được phép, mã đơn và dấu hiệu thông tin nhạy cảm. Bộ lọc không thể nhận biết mọi thông tin trong văn bản tự do. **Không nhập tên khách, số điện thoại, địa chỉ, email, khóa API, URL riêng có chữ ký hay dữ liệu thẻ**. Bản JSON tải về không được mã hóa; giữ ở nơi riêng tư.

## Đóng gói cho Site riêng

Trong bản nguồn Sites, giữ `.openai/hosting.json` do dự án cấp, có `project_id` và `"d1":"DB"`, không dùng cấu hình `static`. Không thêm tệp này vào GitHub. Kiểm tra quyền riêng tư ở cấp dự án; trình dựng **không thể kiểm tra quyền trên dịch vụ**.

```sh
node scripts/build-worker.mjs
```

Dùng thư mục `dist` sạch. Đầu ra gồm `dist/server/index.js` (ES module, chỉ một entry), `dist/.openai/hosting.json` và `dist/.openai/drizzle/*.sql`. Giữ cả `drizzle/` ở gốc bản nguồn khi đóng gói Sites. Chỉ các tệp giao diện và nghiên cứu đã liệt kê trong trình dựng được phục vụ. Không có mã xem thử, SQL, mã cấu hình, kiểm thử hay adapter trong tài nguyên HTTP. Không sửa migration đã áp dụng; thêm tệp SQL có số tiếp theo.

Mỗi lần ghi sử dụng [giao dịch D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch): chỉ ghi nếu revision khớp, thêm sự kiện theo mã lần ghi và giữ tối đa 100 sự kiện mỗi tài khoản. Lỗi ghi nhật ký làm hủy cả lần lưu. Giới hạn dung lượng ứng dụng để thấp hơn [giới hạn một hàng D1](https://developers.cloudflare.com/d1/platform/limits/). Khi cần lịch sử lớn hoặc nhiều người đồng biên tập, nên chuyển sang các bảng theo SKU/đơn thay vì tăng kích thước bản ghi.

## V3 research

Xem [cấu hình các nguồn keyword](KEYWORD-PROVIDERS.md). API nghiên cứu chỉ dành cho owner đủ quyền, hạn chế quota, không lưu từ khóa hay khóa truy cập vào workspace. Không chạy lệnh thử trả phí trong kiểm thử mặc định.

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

Nếu OneLab chưa đọc được workspace khi mở trang, bấm **Kết nối lại workspace** trong chính tab đang làm. Khi có dữ liệu tạm, OneLab đọc bản đang lưu và hiện phần có thể ghép để anh duyệt. Các SKU trùng mã cần được xử lý trước khi ghi. Trong lúc chờ, anh có thể tải JSON để giữ riêng dữ liệu trong tab.

Trong **Dữ liệu & sao lưu → Khôi phục JSON**, xem SKU trong tệp và những SKU đang trùng mã hoặc mã nội bộ. Chọn **Thêm SKU đã chọn** để bổ sung các SKU mới vào workspace đang dùng. Chọn **Thay toàn bộ từ bản sao** để xem những SKU sẽ bị thay nội dung hoặc bị bỏ, rồi xác nhận thay workspace và lựa chọn SKU ưu tiên bằng bản sao.

## Không gian lưu trên máy

Trên Windows, mở `OneLab.cmd` trong thư mục dự án. OneLab chờ cơ sở dữ liệu sẵn sàng rồi mở trình duyệt mặc định. Giữ cửa sổ OneLab trong lúc sử dụng. Nếu cần mở lại phiên, nhấn **Enter** ở cửa sổ đó. Nhập **q** rồi nhấn **Enter** để tắt ứng dụng.

Cách mở từ terminal:

```sh
npm run local
```

Mở liên kết phiên in trong terminal, mặc định ở `127.0.0.1:4174`. Liên kết mở một phiên trình duyệt và dùng được một lần. Sau khi khởi động lại, dùng liên kết mới của tiến trình mới. Bản chạy này phục vụ một người dùng trên máy qua loopback.

Nếu tab cũ còn sửa dở sau khi OneLab khởi động lại, mở liên kết phiên mới rồi quay về tab đó. Khi OneLab báo đổi phiên, chọn **So sánh và hợp nhất** để xem SKU đang sửa cùng workspace vừa mở. Với hồ sơ cơ hội, bấm **Giữ bản nháp trong tab**, tải lại trang rồi chọn **Khôi phục bản nháp**. Với Keyword Planner và Discovery, tải lại trang để tiếp tục lưu dữ liệu từ tab đó. Việc lưu SKU, ghi hồ sơ, cập nhật các thư viện và tải SQLite đều dùng mã của phiên workspace đang mở.

Ứng dụng lưu SKU, báo cáo, hồ sơ cơ hội và lịch sử vào `~/.onelab/workspace.sqlite`. Có thể đặt `ONELAB_LOCAL_DATA_DIR` để dùng thư mục riêng khác, hoặc chạy `npm run local -- --port 4180`. Phiên trình duyệt chỉ tồn tại trong thời gian tiến trình chạy.

Trong **Dữ liệu & sao lưu**, chọn **Tải bản sao SQLite** để lấy toàn bộ kho đang lưu mà không phải dừng ứng dụng. OneLab chờ lần lưu SKU đang chạy rồi chụp lại dữ liệu đã ghi. Tệp gồm cả hồ sơ cơ hội và lịch sử, ở dạng SQLite không mã hóa. [Cách SQLite tạo bản chụp nhất quán](https://www.sqlite.org/lang_vacuum.html).

Khôi phục vào một thư mục mới. Ví dụ trên PowerShell:

```powershell
npm run restore-local -- "$env:USERPROFILE\Downloads\onelab-workspace.sqlite" "$env:USERPROFILE\OneLab-restored"
if ($LASTEXITCODE -ne 0) { throw 'Khôi phục chưa thành công.' }
$env:ONELAB_LOCAL_DATA_DIR = "$env:USERPROFILE\OneLab-restored"
npm run local -- --port 4180
```

Thay tên tệp đầu vào bằng tên bản tải về. Lệnh kiểm tra cấu trúc và tính toàn vẹn, rồi nâng cấp bản sao theo phiên bản OneLab hiện tại trước khi báo thành công. Chọn cổng khác nếu kho đang dùng vẫn mở. Nếu đang có SKU trong `npm run dev`, tải JSON trước khi tắt bản xem thử rồi nhập JSON trong `npm run local`.

Nếu dùng Keyword Planner Web, thiết lập `ONELAB_PLANNER_CURL_FILE` theo [hướng dẫn](GOOGLE-DIRECT-DEMAND.md#tra-ý-tưởng-với-phiên-keyword-planner-trên-máy-cá-nhân). Discovery hiển thị trạng thái cấu hình; quyền Google được kiểm tra khi anh bấm tra. Nếu tệp cấu hình gặp lỗi, các màn hình lưu trữ và nghiên cứu khác vẫn dùng được. Dữ liệu phiên Google nằm trong bộ nhớ tiến trình. Bản chạy trên máy dùng kho riêng với bản hosted. Để chuyển SKU giữa hai môi trường, dùng sao lưu JSON của workspace và xem trước phạm vi khôi phục.

## Hợp đồng HTTP

Chỉ dùng yêu cầu cùng nguồn từ trình duyệt trên Site. Dữ liệu không được lưu trong bộ nhớ đệm HTTP. API không bật CORS.

Lượt tra Keyword Planner Web được tính bằng câu lệnh SQLite có điều kiện. Khi còn thời gian chờ, API cấu hình của chủ workspace và phản hồi tra cứu gửi mốc tra tiếp để giao diện dùng cùng hạn mức với máy chủ. Phản hồi 429 do hạn mức OneLab giữ `Retry-After`. [Cập nhật có điều kiện trong D1](https://developers.cloudflare.com/d1/sql-api/sql-statements/#transactions)

| Yêu cầu | Kết quả |
| --- | --- |
| `GET /api/workspace` | Chưa có dữ liệu: `{"revision":0,"state":null}`. Đã có: `{revision,state,updatedAt}`. |
| `PUT /api/workspace` | JSON `{revision,state}`, yêu cầu Origin khớp. Trả về `{revision,updatedAt}` với phiên bản tăng đúng 1. |
| `GET /api/history` | `{events:[{revision,updatedAt,productCount}]}`; tối đa 20 dòng mới nhất. |
| `GET /api/opportunities?include=planner` | Danh sách hồ sơ đang theo dõi của chủ workspace kèm ghi nhận Planner hiện hành hoặc `null`. |
| `GET /api/opportunities?include=research` | Danh sách Bàn điều hành kèm ghi nhận Planner, mã SHA-256 `discoveryDigest` và `retailDigest` để phát hiện chênh lệch với SKU. Khi mở đối chiếu, trình duyệt đọc chi tiết từ hồ sơ gốc. |
| `GET /api/opportunities?candidate=door+towel+rack&view=all` | Lọc cả hồ sơ đang theo dõi và trang đầu kho lưu trữ trong cùng lượt đọc, trả thêm `discoveryTopic`. Dùng `view=archived` và con trỏ `before` để đọc trang lưu trữ tiếp theo. Migration `0011_opportunity_discovery_matches.sql` tạo chỉ mục cho kho lưu trữ. |
| `GET /api/opportunities/sample-decision` | `{revision,decision,history}`. `decision` là `null` trước lần lưu đầu tiên. Lịch sử giữ 11 quyết định trước đó. |
| `GET, POST /api/planner-reports` | Đọc danh sách tóm tắt hoặc lưu báo cáo Keyword Planner đã chuẩn hóa (`capture`, `receivedAt`). Tối đa 40 báo cáo mỗi chủ workspace. Gửi lại cùng báo cáo trả mã bản đã lưu. |
| `GET, DELETE /api/planner-reports/:id` | Đọc báo cáo đầy đủ hoặc xóa báo cáo của chủ workspace. Kho lưu dùng migration `0012_planner_reports.sql`, có trong tệp sao lưu SQLite. |
| `GET, POST /api/discovery-workspaces` | Đọc tóm tắt hoặc lưu bản chụp Discovery đã chuẩn hóa. Giới hạn 20 bản mỗi chủ workspace. |
| `GET, DELETE /api/discovery-workspaces/:id` | Đọc hoặc xóa bản lưu Discovery thuộc chủ workspace. Áp dụng migration `0013_discovery_workspaces.sql` cho kho hosted. Bản chạy trên máy tự áp dụng migration và giữ thư viện trong sao lưu SQLite. |
| `GET, POST /api/discovery-workspaces/transfer` | Tải hoặc nhập gói `onelab-discovery-library/v1` của chủ workspace. Giới hạn tệp nhập 8 MiB. Máy chủ kiểm tra sức chứa cho toàn bộ phiên mới trước khi ghi. |
| `GET, POST /api/planner-reports/transfer` | Tải hoặc nhập tệp thư viện `onelab-planner-library/v1` của workspace đang đăng nhập. Tệp chỉ gồm các báo cáo đã chuẩn hóa. Lượt nhập dùng một giao dịch và chỉ thêm báo cáo mới khi cả tệp còn đủ chỗ trong giới hạn. |
| `GET /api/opportunities/:id/planner-reports` | Trả phiên bản hồ sơ và các báo cáo trong thư viện của cùng chủ workspace có ghi nhận Keyword Planner khớp. |
| `GET /api/opportunities/:id/discovery-workspaces` | Trả phiên bản hồ sơ và những phiên trong thư viện Discovery của cùng chủ workspace tái tạo được dữ kiện từ khóa tại ngày sàng lọc gốc. |
| `PUT /api/opportunities/sample-decision` | JSON `{revision,target,reason}`. `target` là `{id,revision}` của hồ sơ đang theo dõi hoặc `null` khi chưa chọn mẫu. Trả 409 khi quyết định hoặc phiên bản hồ sơ đã thay đổi. Cần migration `0010_opportunity_sample_decisions.sql`. |

- **409**: phiên bản cũ hoặc không tồn tại. Chọn **So sánh và hợp nhất** để ghép thay đổi độc lập. Nếu cả hai tab sửa cùng mục, đọc hai bản rồi chọn dữ liệu giữ lại trước khi xác nhận. Báo giá, mẫu, chi phí, trang bán và clip được xét cùng nhau để giữ đúng phạm vi kiểm chứng. Các dòng đơn và số liệu được so theo khóa của từng dòng. Kết quả ghép chỉ giữ dấu đã đối soát khi dữ liệu và phạm vi đo còn khớp với bản được xác nhận. Nếu có phiên bản mới hơn trong lúc xem, máy chủ yêu cầu so lại.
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

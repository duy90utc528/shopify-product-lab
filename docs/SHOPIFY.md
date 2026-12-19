# OneLab • Đưa đơn Shopify vào sổ vận hành

**Luồng một chiều:** Shopify Admin → công cụ Node trên máy riêng → tệp JSON đã thay mã đơn → OneLab. Đây là bản chụp tại thời điểm xuất, không phải đồng bộ nền. Công cụ chỉ đọc; không đăng sản phẩm, đặt hàng nhà cung cấp, gửi tin, tạo vận đơn, hoàn tiền hay bật quảng cáo. Nếu không muốn kết nối API, bạn vẫn có thể ghi đơn thủ công trong OneLab.

## 1. Thử trước, không kết nối cửa hàng

Dùng Node.js 22 hoặc mới hơn, mở thư mục gốc của dự án. Không cần cài gói ngoài.

```sh
node --test integrations/shopify-export.test.mjs
node integrations/shopify-export.mjs --demo --out ../shopify-ops-demo.json
```

Mở dữ liệu minh họa của OneLab, chọn SKU `DEMO-01`, vào phần quản lý đơn và dùng chức năng nhập JSON Shopify. Đừng dùng nút khôi phục bản sao lưu của ứng dụng. Bản mẫu có 2 mã đơn giả: đã thu $117 và hoàn $39, còn $78 trước thuế, phí và giá vốn. Nhập lại chính tệp này không được làm tăng số đơn. Không nhập mẫu vào sổ thật.

Nếu chỉ muốn kiểm tra mẫu trong terminal, chạy `node integrations/shopify-export.mjs --demo`. Chế độ này không đọc bí mật hay gọi mạng. Lệnh có `--out` yêu cầu tên tệp **mới**, ngoài thư mục dự án và có đuôi `.json`.

## 2. Chuẩn bị quyền đọc khi đã có cửa hàng

1. Kiểm tra **tiền tệ gốc** của cửa hàng là USD và mỗi sản phẩm có mã SKU không chứa dữ liệu cá nhân. V1 chỉ nhận SKU gồm 1–48 chữ cái tiếng Anh, chữ số, dấu gạch ngang hoặc gạch dưới. SKU của sản phẩm đang chọn trong OneLab phải trùng chính xác, kể cả chữ hoa/thường.
2. Với ứng dụng do chính tổ chức của bạn sở hữu, trong Shopify Dev Dashboard tạo phiên bản ứng dụng chỉ có [quyền đọc đơn `read_orders`](https://shopify.dev/docs/api/admin-graphql/2026-10/objects/Order). Ứng dụng tùy chỉnh mới từ **10/12/2026** phải bật [quyền dữ liệu được bảo vệ cấp 1](https://shopify.dev/changelog/posts/new-custom-apps-must-enable-access-to-protected-customer-data) trong **Settings → Access requests**. Công cụ không cần quyền ghi, cấp 2 hoặc `read_all_orders`. Cài ứng dụng vào đúng cửa hàng sau khi xem lại quyền.
3. Dùng **Admin API access token**, không phải mật khẩu, Storefront token, Client ID hay Client Secret. Nếu ứng dụng và shop thuộc cùng tổ chức đủ điều kiện, xem [hướng dẫn xác thực chính thức](https://shopify.dev/docs/apps/build/authentication-authorization/client-credentials-grant): client credentials grant cấp token có hạn khoảng 24 giờ. Cấp token ngoài trình duyệt của OneLab; tệp xuất không chứa token. Không gửi token qua chat hay đưa bí mật vào Git.
4. Tạo một khóa riêng ngẫu nhiên 32 byte, lưu dưới dạng **64 ký tự hex** trong trình quản lý mật khẩu. Dùng lại đúng khóa và cùng tên miền gốc cho các lần xuất sau. Nếu đổi khóa, mã thay thế sẽ đổi, dễ gây trùng đơn khi nhập vào sổ cũ. Khóa này độc lập với token Shopify có thể hết hạn.

Bản chụp mới chứa mã nguồn ẩn danh tạo từ cửa hàng và khóa trên. Khi lưu bản chụp đầu tiên có mã nguồn, OneLab liên kết mã đó với sổ đơn của SKU. Nếu sổ đã có đơn Shopify nhưng tệp mới chưa trùng mã đơn nào, OneLab yêu cầu anh xác nhận nguồn trước khi lưu. Sau khi liên kết, tệp từ nguồn khác bị từ chối. Tệp cũ thiếu mã nguồn vẫn đọc được cho các mã đơn Shopify đã biết trong sổ. Dùng workspace riêng nếu cần theo dõi cùng mã SKU ở hai cửa hàng.

### Ví dụ Windows PowerShell 7.1+

Thay tên miền bằng tên miền gốc `.myshopify.com`, không thêm `https://`, đường dẫn hay cổng. Nhập token và khóa vào hai lời nhắc được che ký tự. Chọn nơi lưu riêng tư ngoài mọi kho mã, không phải thư mục công khai hoặc đồng bộ nhóm.

```powershell
$env:SHOPIFY_SHOP = 'ten-shop.myshopify.com'
try {
    $env:SHOPIFY_ADMIN_TOKEN = Read-Host 'Shopify Admin API token' -MaskInput
    $env:SHOPIFY_REF_KEY = Read-Host 'Khoa 64 ky tu hex cua shop' -MaskInput
    $dest = Join-Path $HOME ("shopify-ops-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + ".json")
    node integrations/shopify-export.mjs --days 30 --out $dest
    if ($LASTEXITCODE -eq 0) { Write-Host "Da luu: $dest" }
} finally {
    Remove-Item Env:SHOPIFY_ADMIN_TOKEN, Env:SHOPIFY_REF_KEY, Env:SHOPIFY_SHOP -ErrorAction SilentlyContinue
}
```

Với hệ điều hành khác, đưa ba biến môi trường trên vào phiên làm việc riêng bằng công cụ quản lý bí mật, rồi chạy `node integrations/shopify-export.mjs --days 30 --out ../shopify-ops.json`. Không ghi khóa vào tệp JavaScript chạy trên web. Không lưu tệp xuất dưới thư mục web, kể cả khi Git bỏ qua tệp đó.

## 3. Nhập và đối chiếu

- Trong **Giao & hoàn → Nhập Shopify JSON**, xem trước mã mới, thay đổi trạng thái hoặc tiền thu/hoàn và số dòng giữ nguyên. Bấm **Lưu cập nhật** để áp dụng. Mỗi đơn đã nhập giữ thời điểm xuất mới nhất. Tệp đã dùng hoặc tệp cũ hơn không ghi đè dữ liệu đã có. Nếu chỉ cập nhật thời điểm đọc, xác nhận đối soát giao và hoàn được giữ lại. Thay đổi thực tế trong sổ đơn cần đối soát lại.
- Nếu thời điểm đọc trong tệp đi trước đồng hồ thiết bị quá 5 phút, hãy kiểm tra đồng hồ rồi xuất lại. Với đơn đã lưu mốc đọc ở tương lai, bản xem trước hiện cả hai mốc và yêu cầu xác nhận trước khi sửa lại bằng bản chụp hợp lệ.
- Trong **Sổ vận hành**, lọc **Cần xử lý** để xem đơn quá hạn và yêu cầu trả. **Sắp đến hạn** gồm đơn chưa hoàn tất có hẹn từ hôm nay đến hết hai ngày tới. Dùng **Chưa có ngày hẹn** để rà đơn mới nhập và bổ sung ngày đã hứa với khách. Tìm theo mã ẩn danh để mở lại một đơn. **Xuất toàn bộ CSV** tải sổ của SKU đang xem.
- Trong **Bàn điều hành → Giao & hoàn**, xem số đơn của từng SKU theo nhóm quá hạn, yêu cầu trả, sắp đến hạn và chưa có ngày hẹn. Chọn số đơn của một nhóm để mở đúng bộ lọc trong sổ của SKU đó.
- Sao lưu dữ liệu hiện có, chọn đúng SKU và nhập tệp mới nhất ở phần đơn hàng. Kiểm tra số đơn khớp, tổng tiền thu/hoàn và các dòng bị loại với Shopify. Mã `S-…` là 16 ký tự hex đầu của HMAC-SHA256 theo cửa hàng và ID đơn, không phải số đơn hiển thị trên Shopify. Để xử lý đơn thật, đối chiếu ngày, SKU, số lượng, số tiền và trạng thái **trực tiếp trong Shopify**; nếu có nhiều đơn giống nhau, không suy đoán từ bản chụp.
- `paid` = `totalReceivedSet.shopMoney` (số tiền đã nhận trước hoàn); `refunded` = `totalRefundedSet.shopMoney`. `totals.netPayments` = thu trừ hoàn. Có thể gồm thuế thu hộ và ship. **Không phải** doanh thu thuần, tiền được chuyển về tài khoản hay lợi nhuận. Không đếm mỗi dòng là một đơn đã trả tiền: có đơn chờ thu, đơn bị hủy và đơn hoàn.
- `qty` là số lượng ban đầu, kể cả phần đã hoàn. `FULFILLED` chỉ cho biết đã xử lý fulfillment, chưa chứng minh khách nhận. Đối chiếu tracking trước khi đánh dấu đã giao. Xử lý hủy, hoàn hoặc trả hàng tại Shopify; cập nhật sổ sau khi xác minh. Trạng thái trả hàng và trạng thái hoàn tiền là hai khái niệm riêng.
- `source` mặc định là `unknown`. Dùng báo cáo marketing Shopify để nhập chỉ số theo mẫu OneLab. Đối chiếu cùng múi giờ và thị trường, tránh đếm trùng đơn từ sổ vận hành trong tổng chiến dịch. Bản chụp bao gồm đơn thuộc phạm vi xuất của shop. [Báo cáo marketing Shopify](https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/report-types/default-reports/marketing-reports)
- Để lấy gợi ý gắn clip cho đơn, thêm `--include-organic-utm` vào lệnh xuất thật. Ví dụ `node integrations/shopify-export.mjs --days 30 --include-organic-utm --out ../shopify-ops-utm.json`. Dùng quyền đọc đơn `read_orders` của shop. Exporter chỉ lưu `organicUtm` gồm kênh, mã clip và mã chiến dịch khi Shopify báo dữ liệu sẵn sàng, đếm chính xác một điểm chạm và các thẻ UTM đầu/cuối trùng nhau theo quy ước OneLab. [Shopify CustomerJourneySummary](https://shopify.dev/docs/api/admin-graphql/2026-10/objects/CustomerJourneySummary) · [Shopify CustomerVisit](https://shopify.dev/docs/api/admin-graphql/2026-10/objects/CustomerVisit)
- Trong bản xem trước, mở **UTM khớp clip organic** để kiểm tra mã đơn và clip. OneLab so khớp SKU, chiến dịch, kênh và mã clip đã đăng trước đơn. Tích ô xác nhận rồi bấm **Lưu cập nhật** để ghi nguồn. Các đơn nhiều điểm chạm, thiếu UTM hoặc lệch chiến dịch tiếp tục được đối chiếu thủ công. Nguồn đã xác nhận trước đó được giữ lại.
- Nếu một đơn đã ghi tay, mở **Liên kết mã Shopify** trên dòng đó và nhập mã `S-…` của đúng đơn trong tệp. Khi nhập lại, OneLab cập nhật cùng mã. Nếu mã Shopify đã có trong sổ, thao tác gộp giữ một dòng và lấy số thu, hoàn từ bản Shopify. OneLab yêu cầu đối chiếu trước khi gộp khi ngày, số lượng, ghi chú, ngày hẹn hoặc nguồn giữa hai dòng khác nhau.
- Khi đã đối chiếu nguồn và mã clip trong báo cáo gốc, mở **Giao & hoàn → Sửa đơn**, chọn **Organic đã đối chiếu** rồi chọn mã clip. OneLab giữ kênh lúc xác nhận và giữ ghi nhận này khi nhập lại đơn. Đơn thiếu bằng chứng giữ **Chưa xác định**. Trong **Đo lường → Mở đối soát → Organic theo clip**, số đơn và lãi đóng góp từ CSV nằm cạnh số đơn đã thu và đã giao từ sổ. Hai nguồn đối chiếu cùng SKU và kỳ ngày, mỗi nguồn giữ số liệu của mình.
- Không truy vấn tên khách, số điện thoại, email, địa chỉ, mã tracking, URL truy cập hay ghi chú. Mã đã thay thế vẫn có thể liên kết các lần nhập, vì vậy coi cả tệp và bản sao lưu là **dữ liệu riêng tư**, không phải dữ liệu vô danh tuyệt đối. Chỉ giữ khi cần.

## 4. Phạm vi và lỗi thường gặp

| Tình huống | Xử lý |
| --- | --- |
| `--days` | Từ 1 đến 60 ngày **tạo đơn**, mặc định 30. Từ 00:00 UTC ngày đầu đến lúc bắt đầu xuất, tính cả hôm nay. Đơn cũ hơn có cập nhật mới không xuất hiện; đối chiếu thủ công, không dùng tệp này để kết luận đã hết yêu cầu hoàn. |
| `excluded` | Đếm riêng đơn test, đơn có nhiều SKU, mã không hợp lệ/thiếu, đơn quá 5 dòng hàng. Các đơn này không vào tổng; kiểm tra riêng. Nhiều dòng cùng SKU được cộng số lượng, tiền chỉ tính một lần. |
| Quá nhiều dữ liệu | Dùng [phân trang con trỏ](https://shopify.dev/docs/api/usage/pagination-graphql), 25 đơn/trang, tối đa 5.000 đơn kể cả dòng bị loại. Nếu vượt giới hạn, giảm `--days`. Không coi khoảng ngắn hơn là toàn bộ lịch sử. |
| Lỗi 401/403/GraphQL | Kiểm tra tên miền, hạn token, quyền đọc và cấp 1. Không gửi log chứa token. Nếu API giới hạn tốc độ, công cụ thử lại tối đa 3 lần cho mỗi trang. Không tạo tệp từ một chuỗi trang API dở dang. |
| API thay phiên bản | Cố định [Admin GraphQL 2026-10](https://shopify.dev/docs/api/admin-graphql/2026-10/queries/orders). Khi Shopify chuyển sang phiên bản khác, rà soát [lịch hỗ trợ](https://shopify.dev/docs/api/usage/versioning), trường truy vấn và kiểm thử trước khi cập nhật. |

## 5. Xem trước và tải bản nháp sản phẩm

Trong **Cửa hàng → Xem trước CSV nháp**, đối chiếu tiêu đề, SKU, đường dẫn `/products/{handle}`, giá USD sau giảm và trạng thái nháp trước khi tải. Nếu hai SKU trong workspace cùng cho một handle, mở **Bản nháp Shopify** và lưu một handle riêng. Handle đã lưu được dùng lại cho các lần xuất sau. SKU trong CSV giữ đúng từng ký tự đã lưu.

Tệp tạo một sản phẩm nháp với một biến thể. Trong **Products → Import**, kiểm tra handle trong cửa hàng và để tùy chọn ghi đè theo handle ở trạng thái tắt khi tạo sản phẩm mới. Hoàn thiện ảnh, tồn kho, thuế và vận chuyển trong Shopify trước khi mở bán. [Định dạng CSV sản phẩm](https://help.shopify.com/en/manual/products/import-export/using-csv), [Cách Shopify xử lý handle trùng](https://help.shopify.com/en/manual/products/import-export/import-products#considerations-for-overwriting-your-product-details-using-an-import-csv-file).

Sau khi nhập, chọn sản phẩm trong **Shopify Admin → Products → Export** rồi mở **Cửa hàng → Đối chiếu CSV từ Shopify** trong OneLab. Tệp tối đa 4 MB được đọc tại trình duyệt. OneLab tìm đúng handle rồi so tiêu đề, cấu hình biến thể mặc định, số biến thể, SKU, trạng thái nháp và trạng thái trên Online Store. Các dòng ảnh riêng được giữ ngoài số đếm biến thể. Xác nhận tiền tệ gốc của shop là USD để đối chiếu giá cơ sở. Bảng **Thiết lập theo thị trường** hiện giá và lựa chọn danh mục riêng nếu bản xuất có các cột tương ứng. Kiểm tra cả handle khác dùng cùng SKU nếu có trong tệp. [Cách xuất CSV sản phẩm](https://help.shopify.com/en/manual/products/import-export/export-products) · [Các cột biến thể, thị trường và ảnh](https://help.shopify.com/en/manual/products/import-export/using-csv)

**Trước khi mở bán:** chạy checkout thử bằng quy trình chính thức của Shopify. Đơn được đánh dấu test bị loại theo thiết kế. Sau khi có đơn thật, đối chiếu bản nhập đầu tiên bằng tay rồi mới dùng để ra quyết định. Xem [các bước triển khai cửa hàng](ROADMAP.md).

Trong OneLab → **Cửa hàng → Biên bản checkout thử**, ghi ngày, ZIP, SKU đã xác nhận trên đơn thử, tiền hàng sau giảm, phí ship, thuế, tổng tiền và kết quả thanh toán. Ghi lần thử thất bại kể cả khi checkout chưa hiện đủ các khoản. OneLab đối chiếu dữ liệu với trang sản phẩm, báo giá đang áp dụng và giá hiện tại; nếu phạm vi thay đổi, thử lại trước khi đánh dấu hoàn tất bước **Trang Shopify**. Phí thanh toán và khả năng nhận tiền được đối chiếu riêng. Biên bản nội bộ vẫn đọc được sau khi đổi giá, còn CSV sản phẩm nháp vẫn dùng được trước khi thử checkout. [Hướng dẫn tạo đơn thử của Shopify](https://help.shopify.com/en/manual/checkout-settings/test-orders)

Xem **Phạm vi đã đổi từ lần thử** để tìm trường cần kiểm tra lại, và **Chênh lệch trong lượt thử** để xem SKU, ZIP hoặc số tiền chưa khớp. OneLab giữ tối đa 12 lượt trước trong **Lịch sử checkout thử**. Lượt thử có ngày cũ hơn được đưa vào lịch sử. Lượt mới nhất theo ngày tiếp tục dùng để đánh giá bước **Trang Shopify**.

Trong biểu mẫu **Ghi lượt checkout thử**, mục **Đối chiếu trước khi lưu** cập nhật khi nhập. OneLab tính lại tổng tiền hàng, phí giao và thuế theo tiền tệ của lượt thử. Phần đối chiếu giá hàng và phí giao với dự tính dùng đúng đơn một món bằng USD. Sau khi xem chênh lệch, anh có thể sửa số nhập sai hoặc lưu kết quả đúng như đã thấy tại checkout.

Chọn **Sao chép dữ kiện thử** để lấy URL, cấu hình, SKU, ZIP, giá sau giảm và phí giao dự kiến cho một món bằng USD. Khi ghi lượt thanh toán thành công mới, nhập số lượng và tiền tệ hiện trên đơn thử. Nếu checkout hiện tiền tệ khác, OneLab ghi đúng mã tiền tệ và chỉ tính lại tổng từ các khoản cùng tiền tệ. **Việc cần làm tiếp** đưa người dùng về bước cần xử lý. Các biên bản cũ vẫn đọc được theo dữ kiện đã lưu. Thực hiện giao dịch thử trong cửa hàng bằng quy trình của Shopify. [Hướng dẫn đặt đơn thử](https://help.shopify.com/en/manual/checkout-settings/test-orders)


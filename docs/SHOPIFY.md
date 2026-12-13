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

- Sao lưu dữ liệu hiện có, chọn đúng SKU và nhập tệp mới nhất ở phần đơn hàng. Kiểm tra số đơn khớp, tổng tiền thu/hoàn và các dòng bị loại với Shopify. Mã `S-…` là 16 ký tự hex đầu của HMAC-SHA256 theo cửa hàng và ID đơn, không phải số đơn hiển thị trên Shopify. Để xử lý đơn thật, đối chiếu ngày, SKU, số lượng, số tiền và trạng thái **trực tiếp trong Shopify**; nếu có nhiều đơn giống nhau, không suy đoán từ bản chụp.
- `paid` = `totalReceivedSet.shopMoney` (số tiền đã nhận trước hoàn); `refunded` = `totalRefundedSet.shopMoney`. `totals.netPayments` = thu trừ hoàn. Có thể gồm thuế thu hộ và ship. **Không phải** doanh thu thuần, tiền được chuyển về tài khoản hay lợi nhuận. Không đếm mỗi dòng là một đơn đã trả tiền: có đơn chờ thu, đơn bị hủy và đơn hoàn.
- `qty` là số lượng ban đầu, kể cả phần đã hoàn. `FULFILLED` chỉ cho biết đã xử lý fulfillment, chưa chứng minh khách nhận. Đối chiếu tracking trước khi đánh dấu đã giao. Xử lý hủy, hoàn hoặc trả hàng tại Shopify; cập nhật sổ sau khi xác minh. Trạng thái trả hàng và trạng thái hoàn tiền là hai khái niệm riêng.
- `source` luôn là `unknown`. Dùng [báo cáo marketing Shopify](https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/report-types/default-reports/marketing-reports) để nhập chỉ số chiến dịch theo đúng mẫu OneLab. Đối chiếu cùng múi giờ và thị trường; không cộng lại đơn từ sổ vận hành vào tổng chiến dịch. Bản chụp không lọc riêng người mua Mỹ và không xác định khách mới, clip hay CAC.
- Không truy vấn tên khách, số điện thoại, email, địa chỉ, mã tracking, URL truy cập hay ghi chú. Mã đã thay thế vẫn có thể liên kết các lần nhập, vì vậy coi cả tệp và bản sao lưu là **dữ liệu riêng tư**, không phải dữ liệu vô danh tuyệt đối. Chỉ giữ khi cần.

## 4. Phạm vi và lỗi thường gặp

| Tình huống | Xử lý |
| --- | --- |
| `--days` | Từ 1 đến 60 ngày **tạo đơn**, mặc định 30. Từ 00:00 UTC ngày đầu đến lúc bắt đầu xuất, tính cả hôm nay. Đơn cũ hơn có cập nhật mới không xuất hiện; đối chiếu thủ công, không dùng tệp này để kết luận đã hết yêu cầu hoàn. |
| `excluded` | Đếm riêng đơn test, đơn có nhiều SKU, mã không hợp lệ/thiếu, đơn quá 5 dòng hàng. Các đơn này không vào tổng; kiểm tra riêng. Nhiều dòng cùng SKU được cộng số lượng, tiền chỉ tính một lần. |
| Quá nhiều dữ liệu | Dùng [phân trang con trỏ](https://shopify.dev/docs/api/usage/pagination-graphql), 25 đơn/trang, tối đa 5.000 đơn kể cả dòng bị loại. Nếu vượt giới hạn, giảm `--days`. Không coi khoảng ngắn hơn là toàn bộ lịch sử. |
| Lỗi 401/403/GraphQL | Kiểm tra tên miền, hạn token, quyền đọc và cấp 1. Không gửi log chứa token. Nếu API giới hạn tốc độ, công cụ thử lại tối đa 3 lần cho mỗi trang. Không tạo tệp từ một chuỗi trang API dở dang. |
| API thay phiên bản | Cố định [Admin GraphQL 2026-10](https://shopify.dev/docs/api/admin-graphql/2026-10/queries/orders). Khi Shopify chuyển sang phiên bản khác, rà soát [lịch hỗ trợ](https://shopify.dev/docs/api/usage/versioning), trường truy vấn và kiểm thử trước khi cập nhật. |

**Trước khi mở bán:** chạy checkout thử bằng quy trình chính thức của Shopify. Đơn được đánh dấu test bị loại theo thiết kế. Sau khi có đơn thật, đối chiếu bản nhập đầu tiên bằng tay rồi mới dùng để ra quyết định. Xem [các bước triển khai cửa hàng](ROADMAP.md).


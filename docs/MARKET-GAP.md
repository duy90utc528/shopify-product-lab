# OneLab • Tìm khoảng trống thị trường Mỹ

## Quyết định cần đưa ra

Chỉ chuyển một ứng viên sang kiểm mẫu khi có lý do để khách Mỹ chọn cửa hàng, có bằng chứng về nhu cầu tăng và còn lãi sau khi giao hàng. Một lượt nghiên cứu có thể kết thúc với **0 sản phẩm**. Kiểm mẫu là bước xác minh tiếp theo. Hệ thống không đặt hàng hoặc mở bán.

## Chạy thử trong hai phút

Dùng Node.js 22.13 trở lên. Không cần cài thêm gói npm.

1. Chạy `npm run demo:gap` trong thư mục dự án. Ba ví dụ mô phỏng dùng SQLite trong bộ nhớ và đồng hồ cố định. Không cần mạng, dữ liệu sẽ mất khi thoát.
2. Mở `OneLab.cmd` trên Windows hoặc chạy `npm run local` rồi mở liên kết phiên một lần in trong cửa sổ lệnh.
3. Vào **Discovery → Tìm sản phẩm hôm nay → Bắt đầu từ vấn đề của khách Mỹ**. Ghi nhận một vấn đề, một nhóm khách và nguồn cụ thể. Cũng có thể nhập JSON từ Muse hoặc sử dụng thẻ mà Autopilot tìm được.
4. Mở **Kiểm tra thị trường và giá vốn**, bổ sung các dòng bằng chứng, bấm **Lưu và đánh giá lại**. Hoàn thành từng dòng trước khi lưu. Xem các điều kiện còn thiếu. Lưu thay đổi trước khi chuyển thẻ, lọc hoặc nhập Trends.
5. Mở mục **Gắn CSV Google Trends** bên dưới thẻ, chọn đúng bề mặt tìm kiếm và tệp theo tuần. Nếu thay đổi giá bằng mục này, xác minh lại ngày rà soát vì lý do mua và các chi phí có thể đã thay đổi.
6. Kiểm tra ba nhóm kết quả. Chỉ nhóm đủ điều kiện kiểm mẫu được tạo hồ sơ cơ hội hoặc chuyển sang Organic Brief từ Autopilot. Sau đó kiểm chứng mẫu, chính sách, đổi trả và đơn thật theo quy trình OneLab hiện có.

## Tại sao thay đổi

Bản gốc tại `bc98a74` cho phép tín hiệu tìm kiếm, cộng đồng, video, Trends và mức phù hợp nội dung đưa thẻ lên `test_now` từ 65 điểm với độ tin cậy cao. Giá giao đối thủ, báo giá và lợi thế mua hàng chưa tham gia quyết định đó. Trường khoảng trống trong hồ sơ còn lấy nội dung từ phân tích video. Bản mới đưa vấn đề và lý do mua đã nhập vào hồ sơ.

Autopilot vẫn dùng các nguồn hiện có để tìm đầu mối. Điểm tín hiệu cũ được giữ riêng để giải thích dữ liệu nghiên cứu. Google Planner chỉ lấy số tìm kiếm từ dòng trùng từ khóa. CSV Trends không khớp sẽ bị từ chối. Điểm tín hiệu không thể bù cho một điều kiện loại.

## Quy tắc us-gap/1

| Kiểm tra | Bằng chứng để qua vòng |
|---|---|
| Nhu cầu chưa được phục vụ | Nhóm khách, vấn đề và ít nhất hai phản ánh Mỹ có ngày, nội dung, URL khác nhau trong 90 ngày |
| Tăng trưởng | CSV Google Trends Web hoặc Shopping của Mỹ đúng từ khóa, tối thiểu 8 tuần trọn vẹn, kết thúc gần đây. Cận dưới mức tăng trung bình 4 tuần so với 4 tuần trước phải trên 10% và kết luận là `alive` |
| Lợi thế | Nêu khác biệt có thể kiểm tra, cách thử, URL minh chứng và xác nhận đã đối chiếu |
| Cạnh tranh | Kiểm Amazon, Walmart, Temu, TikTok Shop Mỹ trong 30 ngày. So đúng biến thể, số lượng, tình trạng sẵn hàng, giá gồm ship và thời gian tới cùng ZIP |
| Nguồn hàng | Một SKU cụ thể, nguồn cung đã xác minh ổn định, báo giá đến ít nhất 3 ZIP khác nhau trong 30 ngày |
| Vốn giao | Dùng báo giá tới tay cao nhất gồm hàng, đóng gói, vận chuyển, thuế nhập khẩu. Tối đa 35% giá bán gồm ship, so theo cent |
| Lợi nhuận | Giá bán trừ vốn giao cao nhất trừ các biến phí khác phải dương. Nhập phí thanh toán, dự phòng hoàn hàng và chi phí biến đổi trên mỗi đơn, không tính trùng |
| Organic | Có cách tiếp cận đúng tệp và nguồn xác minh kênh cho phép hoạt động dự kiến |
| Rủi ro | Kết quả rà soát an toàn, quyền sở hữu và hạn chế. Có cờ rủi ro lớn hoặc thuộc danh mục bị chặn sẽ bị loại |

Thời hạn rà soát chung 30 ngày. Một báo giá vượt trần, lãi không dương, nguồn hàng không đáp ứng, xác nhận không có lợi thế hoặc hàng tương đương bán rẻ hơn hay bằng và giao nhanh hơn hay bằng tại cùng ZIP đều đủ để loại. Xu hướng đo được đi ngang, nguội hay tăng không quá ngưỡng cũng bị loại khỏi vòng này. Tín hiệu một tuần, nền quá thấp, sai thị trường, bằng chứng cũ hoặc thiếu dữ liệu sẽ chờ xác minh khi không có điều kiện loại. Có thể đánh giá lại sau khi có dữ kiện mới.

Ví dụ giả định giá bán 29,99 USD, vốn 14,50 USD. Tỷ lệ vốn là 48,35%. Chi phí tối đa tính theo cent là 10,49 USD. Khoản 10,50 USD đã vượt ngưỡng. Không tăng giá giả định để qua vòng nếu chưa đối chiếu khả năng cạnh tranh ở mức giá mới.

### Thang điểm sau khi qua vòng

| Tiêu chí | Tối đa | Cách tính, giới hạn tại điểm tối đa |
|---|---:|---|
| Khoảng trống | 25 | 5 điểm mỗi phản ánh và 3 điểm mỗi tên miền có phản ánh |
| Lợi thế | 25 | 10 điểm ban đầu, 4 điểm mỗi sàn có sản phẩm khác tính năng và 4 điểm nếu có hàng tương đương, tất cả đều đắt hơn |
| Tăng trưởng | 15 | Mỗi 2 điểm phần trăm tăng được 1 điểm, làm tròn xuống |
| Lãi | 15 | 30 nhân tỷ lệ lãi đóng góp trên giá bán, làm tròn xuống |
| Organic | 10 | 5 điểm ban đầu, thêm 2 điểm mỗi tên miền có phản ánh |
| Mở rộng | 10 | 2 điểm mỗi ZIP, thêm 3 nếu giao trong 7 ngày ở tất cả các ZIP đã ghi nhận |

Đây là tham số thử nghiệm, chưa hiệu chỉnh bằng đơn thật. Đếm tên miền và ZIP chỉ là chỉ báo gần đúng. Nguồn nhập cần được con người hoặc Muse kiểm tra cả nội dung, thời điểm, tính độc lập và địa lý. Chương trình xác thực cấu trúc và tính nhất quán, không mở các URL để tự xác thực nội dung.

## Hợp đồng dữ liệu cho Muse

| Mục đích | MCP | CLI |
|---|---|---|
| Tạo lượt từ vấn đề | `discover_needs` với `records` | `discover-needs --file needs.json` |
| Xem và tìm việc còn thiếu | `get_today_products` | `today --run-id ID` |
| Lưu toàn bộ bằng chứng mới | `review_market_gap` | `review-gap --run-id ID --candidate KEY --revision N --file review.json --price 29.99` |
| Gắn Trends | `analyze_trends_csv` | `attach-trends --run-id ID --candidate KEY --csv trends.csv --property shopping` |
| Chuyển ứng viên đã đạt | `create_opportunity`, `generate_organic_brief` | `promote`, `brief` kèm mã lượt và ứng viên |

Chạy các lệnh CLI sau `node scripts/onelab-cli.mjs`. `needs.json` là mảng tối đa 200 phản ánh với tối đa 20 từ khóa. Ví dụ dưới đây chỉ minh họa định dạng.

```json
[
  {
    "keyword": "drawer lid clips",
    "problem": "Nắp trượt trong ngăn kéo nông",
    "segment": "Bếp căn hộ nhỏ tại Mỹ",
    "note": "Khay bị xê dịch khi mở ngăn",
    "date": "2026-12-16",
    "url": "https://example.org/illustration/1"
  }
]
```

Một từ khóa tiếng Anh gồm 4–75 ký tự chữ, số hoặc khoảng trắng, tối đa 8 từ. Dùng chung từ khóa, vấn đề và nhóm khách cho các phản ánh thuộc cùng giả thuyết. Tách biến thể bằng từ khóa khác. Dữ liệu nhập không tự gộp theo phân loại sản phẩm cũ.

Đọc `signals.review` hiện có và `reviewRevision` trước khi sửa. Gửi lại toàn bộ đối tượng làm `review` và phiên bản làm `revision`, kèm `runId`, `candidateKey` và tùy chọn `priceUsd`. Nếu xung đột, đọc lại rồi hợp nhất. Tệp CLI `review.json` chỉ chứa đối tượng `review`. Xem cấu trúc đầy đủ trong [mẫu kiểm thử](../test-support/gap-fixture.mjs). Giữ tối đa 20 dòng mỗi nhóm. Không dùng mẫu giả trong dữ liệu thật.

- Mọi nguồn dùng URL HTTPS cụ thể không có tham số, không có đoạn sau dấu #, ngày YYYY-MM-DD. Không nhập thông tin khách hàng hoặc khóa API.
- `complaints` lưu phản ánh độc lập. `comparisons` lưu lựa chọn sát nhất trên từng sàn. `same` là tương đương cả giá trị sử dụng. `different` cần mô tả chính xác khác biệt. `absent` cần ghi truy vấn đã kiểm tra, URL trên sàn và ngày, bỏ giá, ZIP, ngày giao. Khi không truy cập được, bỏ trống sàn đó. Không suy diễn rằng sàn không bán.
- `quotes` chỉ ghi chi phí đã xác nhận cho cùng SKU. Ghi một dòng cho mỗi ZIP, chọn số ngày giao ở đầu chậm của khoảng dự kiến. Dùng bộ báo giá mới khi đổi SKU.
- Đọc `marketGap.status`, `checks`, `next`, `economics`. `score` trên thẻ là điểm tín hiệu cũ. Chỉ `marketGap.score` là điểm cơ hội và chỉ có khi trạng thái là `eligible`.

## Phạm vi và kiểm chứng

UI cục bộ, CLI và MCP dùng cùng bộ quy tắc. Thẻ cùng bằng chứng nằm trong `autopilot_candidates.card_json` của SQLite. Mỗi lần đọc đều xét lại ngày hết hạn. Không thay đổi cấu trúc bảng. Lượt mới không kế thừa xác nhận cho SKU cũ. Hồ sơ đã tạo là bản chụp riêng, không tự đồng bộ khi chỉnh thẻ. Chức năng soạn nội dung và hồ sơ thủ công độc lập vẫn có thể dùng ngoài Autopilot.

Dùng `node --test` để kiểm tra. `python3 scripts/qa-autopilot.py` cần Playwright và Chromium. Lựa chọn `--live` có thể gọi nguồn bên ngoài. Không tự kết nối tài khoản thương mại, chi tiền hay đặt lịch. Để đo hiệu quả thật, đối chiếu các quyết định với số mẫu đạt, đơn organic, tỷ lệ hoàn và lãi đóng góp theo SKU sau 30 ngày. Phân biệt sản phẩm chưa được thử với sản phẩm đã thử nhưng không có đơn.

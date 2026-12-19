# OneLab: kiến trúc và kế hoạch giao bản

**Sản phẩm đầu tiên:** bàn vận hành riêng của Duy cho một SKU, organic-first, ưu tiên Mỹ. **Sản phẩm thương mại về sau:** công cụ cho người bán khác, chỉ sau khi quy trình đã dùng được trên cửa hàng thật và quyền dữ liệu cho phép phục vụ nhiều người. Không biến bản nội bộ thành app công khai chỉ bằng cách đổi chia sẻ.

## 1. Ranh giới frontend và backend

| Phần | Bản private hiện tại | Phần phải xây đến Pilot |
| --- | --- | --- |
| Frontend / Discovery | Web tiếng Việt, dùng được trên điện thoại. Quét loại hàng từ danh mục Google en-US, không cần keyword. Có màn hình riêng cho tin eBay nếu đã được cấp quyền. | Một màn shortlist với nguồn, kỳ, loại bằng chứng, nhóm gần giống và lý do thử/loại. Nêu rõ bảng thiếu, nguồn bị giới hạn, kết quả một trang và chi phí mỗi lần gọi nếu có. |
| Frontend / Kiểm mẫu, nội dung, bán | Có bàn chi phí, Marketing Lab, trang mobile nháp và CSV Shopify nháp. | Hồ sơ cho một SKU: so báo giá đến tay, kết quả mẫu, ba giả thuyết bán, trang bán, clip và UTM. Phân biệt hành động soạn nháp với phát hành thật. |
| Frontend / Đo lường | Có sổ doanh thu, hoàn tiền, trạng thái giao và nhập snapshot. | Đối soát song song với Shopify, ngoại lệ giao/hoàn, lãi đóng góp theo kỳ và hướng quyết định. Không gán nguồn cho đơn chưa biết. |
| Backend / Gateway | Worker sau cổng xác thực private; bí mật chỉ ở server. Mỗi truy vấn chỉ đến host/path được định trước, có timeout, byte cap, giới hạn D1. | Tách service đọc nguồn, chuẩn hóa, phân nhóm/xếp ưu tiên, lưu hồ sơ và đồng bộ vận hành. Không cho client truyền URL tùy ý hoặc bật hành động có phí đứng riêng khỏi xác nhận. |
| Backend / Dữ liệu | D1 có workspace riêng theo owner, revision, log thay đổi. Google taxonomy giữ bộ nhớ tối đa 15 phút; bảng eBay tạm, không lưu. | Xây bảng có tính cách ly workspace, khóa ổn định, version quyết định, migrations chỉ tiến, backup/restore và chi phí truy vấn rõ ràng. Chỉ giữ metadata và số liệu được cấp quyền; không lưu raw payload/khóa/dữ liệu khách không cần thiết. |

### Luồng và hợp đồng kỹ thuật

```text
Trình duyệt Owner
  → Worker: kiểm danh tính, phạm vi, hạn mức
  → Adapter nguồn: taxonomy / listing / search / content
  → Kiểm format và đơn vị → kết quả gắn nguồn và phạm vi
  → Nhóm sản phẩm + hồ sơ quyết định (dữ liệu được phép)
  → Báo giá, mẫu, brief, organic thử
  → Shopify là nguồn chuẩn cho tiền thu/hoàn và đơn
```

- **Đã có:** `POST /api/research/catalog` đọc danh mục công khai cho ba ngành `home_storage`, `craft_kits`, `pet_accessories`. Báo cáo trả `kind: category_only`, `source, version, runAt, expectedCount, rows`. Ba ngành dùng lại cùng một bản đọc trong 15 phút. Cụm tiếng Anh là gợi ý của OneLab để tra tiếp. Endpoint chỉ nhận mã ngành trong danh sách đã định.
- **Đã viết, chưa chạy live:** `POST /api/research/category-listings` cùng scope dùng eBay Browse theo danh mục 43502, `newlyListed`, hàng mới, địa điểm US, giao US. Chia hạn mức với eBay tra cụm từ; app hiện chỉ hiển thị riêng, không xếp điểm/lưu/export dữ liệu. Dùng production chỉ khi eBay chấp thuận đúng mục đích nghiên cứu hàng cho Shopify. Quyền Browse không tự động cho phép lưu lịch sử, phái sinh điểm hay hiển thị dữ liệu cho khách trả phí. Giữ một nguồn danh mục thay thế trong backlog nếu không có quyền.
- **Sẽ xây sau khi nguồn trực tiếp hoạt động:** contract cho `candidate`, `observation`, `decision`, `experiment`, `order_summary`. Mỗi quan sát có nguồn, loại, market, đơn vị, kỳ nguồn, giờ ghi nhận và trạng thái quyền. Giữ `unknown` khác `0`. Mỗi quyết định có phiên bản logic, lý do, người duyệt và ngày kiểm lại.
- **Tích hợp Shopify sau khi chọn một SKU và mẫu đạt:** bắt đầu bằng nháp, kiểm checkout và quyền đọc tối thiểu. Khi cần webhook, xác thực chữ ký, chống ghi trùng và đối chiếu lại với Admin API khi có quyền. Không đăng sản phẩm, hoàn tiền, đặt hàng hay chạy ads ngầm.

## 2. Thứ tự giao và cửa nghiệm thu

| Mốc | Frontend phải dùng được | Backend/dữ liệu phải chứng minh | Điều kiện không được vượt |
| --- | --- | --- | --- |
| A. Nguồn và shortlist | Mở Radar không keyword, không CSV; thấy nguồn, ngày, lý do lọc, bước tiếp theo. | Kết quả live cho một ngách Mỹ, sinh ≥3 nhóm hàng từ quan sát thị trường thật và xác minh vài mục mẫu. Kiểm lỗi quyền/quota/nguồn rỗng. | Danh mục phân loại Google là khởi tạo giả thuyết, không đủ để đóng mốc A. Không mua gói săn hàng. |
| B. Chọn hàng | So ít nhất ba ứng viên; chọn tối đa một ứng viên hoặc không chọn. | Tách ý định và biến thể; dùng thêm nguồn nhu cầu trực tiếp; xem biểu đồ nhiều kỳ để phân biệt trend với spike; chỉ giữ dữ liệu có quyền. | Không có nhãn «winning». Không mua mẫu hay nhắn nhà cung cấp ngoài phạm vi được duyệt. |
| C. Kiểm mẫu và bán | So báo giá, kiểm mẫu, duyệt một offer; xem trang trên mobile và nhập một sản phẩm nháp Shopify. | So hai báo giá đến tay, tính lãi trong kịch bản xấu; checkout thử và chính sách giao/hoàn được kiểm. | Không phát hành nếu biên âm, chưa rõ quyền bán, hoặc chưa biết có giao đúng hẹn. |
| D. Organic thật | Tạo ba góc thử có demo thật; chỉ số theo link, đơn và thời gian. | Đối chiếu đơn, tiền thu, hoàn, giá vốn và giao; nguồn không rõ ở nhóm riêng. Mốc nội bộ để xem xét ads: ≥10 đơn còn lại sau hoàn toàn bộ, ≥3 ngày, ≥2 nội dung, ≥3 đơn đã giao, không còn sự cố và lãi dương sau đệm. | Đây là mốc thử nhỏ, không đảm bảo scale. Chỉ thử ads khi Duy duyệt ngân sách, CPA tối đa và điều kiện dừng. |
| E. Beta thương mại | Onboarding, phân quyền, xuất/xóa dữ liệu, thông báo nguồn thiếu và hỗ trợ người bán. | Mỗi shop được cô lập và kiểm thử chéo; hợp đồng nguồn cho phép phân phối thương mại; dọn dữ liệu khi gỡ; quan sát chi phí/latency và khôi phục đã diễn tập. | Chưa nhận tiền hoặc mở công khai. Chỉ bắt đầu sau ít nhất một ca thật đối soát được của Duy, sau đó nhân bản trên nhóm beta đã đồng ý. |

### Backlog theo đợt, không khóa ngày trước khi có quyền nguồn

- **Đợt 1 / Nguồn và Radar:** A1 kiểm quyền và phạm vi nguồn; A2 tạo nguồn phân loại và tra danh mục, chuẩn hóa trạng thái; A3 gắn dữ liệu nhu cầu cho shortlist; A4 chạy ca US và chốt mẫu đạt/không đạt. A2 đã có ở nhánh review, A1 cho dữ liệu listings và A3–A4 còn mở.
- **Đợt 2 / Quyết định SKU:** B1 dựng hồ sơ bằng chứng và lý do loại; B2 đối chiếu ba ứng viên; B3 thực hiện báo giá/kiểm mẫu khi được duyệt. Đầu ra là một SKU có điều kiện thử, hoặc dừng.
- **Đợt 3 / Có đơn và giao được:** C1 nháp Shopify và checkout thử; C2 đăng organic đã duyệt; C3 đối soát đơn đến giao/hoàn. Không hứa ngày có đơn hay lãi.
- **Đợt 4 / Thương mại:** D1 kiểm cách ly nhiều cửa hàng, chi phí và quyền phân phối; D2 chạy beta kín với người bán độc lập; D3 đánh giá lại trước khi chọn bán SaaS đứng riêng hay Shopify App Store. Không đưa tính năng thanh toán vào đợt tìm sản phẩm.

## 3. Kiểm thử, vận hành, và phát hành

- **Mỗi mốc có báo cáo:** phiên bản GitHub, môi trường, dữ liệu live hay fixture, bước thực hiện, kết quả, phần chưa đạt và cách quay về bản cũ. Không lấy số lượng test làm bằng chứng bán được.
- **Kỹ thuật:** kiểm thử dữ liệu sai kiểu/ngày/đơn vị, test hai tab và chống đếm trùng, Playwright cho luồng mobile, thử nguồn thật trên môi trường review. Release private phải có quyền truy cập đúng, migrations được xác minh, backup có thể nhập lại, không dùng khóa production trong CI.
- **Nghiệm thu kinh doanh:** đo thời gian từ mở Radar tới shortlist có thể kiểm chứng; ghi tỷ lệ ứng viên bị loại do giá vốn, độ giao hàng và chất lượng; tiếp tục đo đơn organic đã giao/lãi đóng góp. Không đặt KPI doanh số khi chưa có dữ liệu gốc.
- **Hiện trạng mốc A:** Market Radar đã chạy trên Worker loopback với danh mục Google thật en-US. Lần kiểm tra ngày 13/12/2026 trả sáu nhóm sắp xếp nhà cửa, không yêu cầu từ khóa hay API key. Google ghi phiên bản phân loại 2021-09-21, không phải ngày có đơn hoặc niêm yết. eBay mới kiểm hợp đồng bằng fixture, chưa có phép thử production. Chưa cập nhật Site đang dùng và chưa đạt mốc A.

## 4. Đường đi từ công cụ riêng đến app bán được

- Trước mắt giữ giao diện nghiên cứu là web app riêng, Shopify chỉ xuất hiện ở giai đoạn bán. Chưa xây thanh toán, phân phối công khai hay tự động hóa mua hàng.
- Khi có kết quả pilot, đánh giá khách beta có đánh giá được đầu ra, biết lý do loại và thao tác được từ một SKU khác hay không. Đo thời gian tiết kiệm, độ chính xác đối soát và chi phí phục vụ một người, không hứa thu nhập.
- Nếu đưa lên Shopify App Store, dùng đăng ký public riêng với bản tích hợp pilot. Shopify không cho đổi kiểu phân phối sau khi đã chọn cho một đăng ký. Dùng chung phần logic phù hợp và thiết kế OAuth, vòng đời cài/gỡ, bảo vệ dữ liệu, quyền tối thiểu và quy trình review theo [hướng dẫn phân phối của Shopify](https://shopify.dev/docs/apps/launch/distribution). Nếu web SaaS đứng riêng là đủ, đánh giá cách phân phối đó trước. Không mặc định được cấp quyền dữ liệu nhiều người chỉ vì bản nội bộ chạy được.

**B1 / Hồ sơ cơ hội** đã có trên nhánh review: kiểm tra [hợp đồng, cổng quyết định và giới hạn](OPPORTUNITY-WORKBENCH.md). B2 vẫn cần các ứng viên thật độc lập, B3 vẫn cần báo giá và thử mẫu thật. Phát hành pilot riêng không làm thay đổi Site V1/V2 hay đạt mốc xác minh thị trường.

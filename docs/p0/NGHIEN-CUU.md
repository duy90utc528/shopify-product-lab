# Nghiên cứu P0 · Nguồn nào có thể nuôi Radar?

[Kế hoạch](README.md) · [Task triển khai](TASKS.md) · [Nghiệm thu](NGHIEM-THU.md)

**Ngày 17/12/2026.** Phân biệt bốn loại bằng chứng trong tài liệu này. Số liệu local lấy từ SQLite ở chế độ chỉ đọc. Thử nghiệm trình duyệt dùng HTML tự dựng, chặn mọi yêu cầu ra ngoài. Mẫu web dùng bản trang do công cụ tìm kiếm lập chỉ mục, có độ trễ. Khả năng tài khoản và quyền của OneLab chưa được xác minh qua các trang tài liệu. Không nhập dữ liệu nghiên cứu vào Radar.

## 1. Hệ thống đang có gì

Thư mục làm việc ở nhánh `v4-product-discovery-review`, HEAD `1a655b7`, có thay đổi local ngoài commit. Đối chiếu trực tiếp các file local với `%USERPROFILE%\.onelab\workspace.sqlite`. Máy có Node v24.15.0, Playwright Python 1.58.0. Trong thư mục dự án không thấy mẫu xuất CSV, TSV hoặc XLSX. Chưa kiểm tra tài khoản Seller/Creator và các thư mục ngoài dự án để tìm báo cáo.

| Nguồn ngày 17/12 UTC | Sắp xếp nhà cửa | Dọn lông thú | Thủ công | Cách đọc |
|---|---:|---:|---:|---|
| YouTube theo ngành | 5 | 17 | 20 | 42 dòng sau bộ lọc |
| YouTube truy vấn liên quan | 7 | 5 | 7 | 19 dòng sau bộ lọc |
| TikTok Shop | verify | verify | verify | 0 dòng đã lưu |
| TikTok Video | unavailable | unavailable | unavailable | 0 dòng đã lưu |

Tổng 61 dòng YouTube thành 57 ID video, 49 ID kênh. Có 26 nhóm theo thuật toán hiện tại, 5 nhóm có ít nhất hai kênh. Hai ví dụ là `pet hair remover` có 16 video từ 14 kênh và `crochet kit` có 14 video từ 10 kênh. Có 11 video được đăng cách lúc đo hơn 30 ngày. Không dùng ngày đọc làm ngày đăng. Ba gợi ý cộng đồng chỉ xuất hiện trong trạng thái của lượt quét. SQLite có sáu hàng snapshot và đúng một ngày quan sát. Lần thử gần nhất bắt đầu lúc `2026-12-17T05:59:17.844Z`. Đây là kiểm kê kỹ thuật của dữ liệu hiện hữu, chưa xác nhận từng video là nội dung organic hoặc cùng sản phẩm.

### Truy nguyên theo mã nguồn

| Vị trí | Cơ chế hiện tại | Hệ quả cần xử lý |
|---|---|---|
| [product-signals.mjs](../../scripts/product-signals.mjs) và [product-radar.mjs](../../scripts/product-radar.mjs) | Ba đường dẫn Shop và ba cụm từ tìm video cấu hình sẵn. Một lượt có thể tìm YouTube theo ngành và theo sản phẩm. | Không cần người dùng nhập từ khóa, nhưng độ phủ vẫn giới hạn ở ba ngành. Thiếu luồng đo lại ID Shop và TikTok Video đã rời trang. |
| [scan-tiktok.py](../../scripts/scan-tiktok.py) | Hồ sơ Chromium riêng trong `tiktok-browser`. Đợi nội dung khoảng 12 giây, chế độ tương tác có thể chờ xác minh thêm 120 giây. Dừng các trang tiếp theo của cùng nguồn khi gặp verify hoặc unavailable. | Phiên Chrome hằng ngày và phiên Playwright khác nhau. `pending` còn lại được Node đổi thành lỗi theo nguồn. Không thể kết luận cả sáu trang đều đã mở. |
| [Tiện ích Social](../../extensions/onelab-social/manifest.json) và [capture.mjs](../../extensions/onelab-social/capture.mjs) | Phiên bản 1.3.0 dùng activeTab khi nhấn biểu tượng. Tìm tab Discovery cổng 4174 trong cùng cửa sổ. Chỉ nhánh danh sách gửi thẻ về Radar. | Mỗi trang cần thao tác riêng. Tiện ích Google Planner không đảm nhận phần này. Chưa kiểm tra Social đã được cài trên máy hay chưa. |
| [read-cards.js](../../extensions/onelab-social/read-cards.js) | Tìm liên kết PDP hoặc video, đi lên tối đa năm cấp DOM, ưu tiên alt của ảnh với Shop, giới hạn 24 thẻ. | Chưa có bằng chứng đủ mạnh về biên thẻ. Có thể lấy số của shop, tiêu đề quảng cáo hoặc bỏ lỡ thẻ tải muộn. |
| [tiktok-shop-watch.js](../../tiktok-shop-watch.js) | Trang chi tiết được điền qua hash, người dùng lưu thủ công vào localStorage theo ngày UTC. | Mốc này nằm ngoài bảng Radar. Muốn dùng phải nhập có nguồn gốc và đánh dấu độ chính xác thời gian. |
| [0017_product_radar.sql](../../drizzle/0017_product_radar.sql) và [product-radar.mjs](../../scripts/product-radar.mjs) | Khóa ngày, nguồn, phạm vi. Python ghi đè tập thẻ khi quét thành công cùng ngày. Nhập từ tiện ích gộp vào phạm vi `chrome`, tối đa 500 ID mỗi nguồn/ngày. Trạng thái lịch chỉ có lượt gần nhất. | Một kết quả nhỏ hơn có thể làm mất ID đã thấy trong ngày. Chưa biết mỗi lần đã đọc trang nào. Lưu từ Chrome không cập nhật trạng thái lỗi cũ của Python. |
| [product-signals.mjs](../../scripts/product-signals.mjs) và [product-radar.js](../../product-radar.js) | Khử trùng theo nền tảng và ID. Chọn mốc mới nhất trong ngày. Loại ID vắng trong ngày gần nhất cùng nguồn và phạm vi. Ghép theo keyword và chọn tốc độ cao nhất từng loại. | Hai dạng sản phẩm có thể trùng từ khóa. Mất khỏi kết quả tìm kiếm có thể làm biến mất bằng chứng. Thiếu số liệu và tăng bằng 0 có thể nhận cùng nhãn. |
| [research.mjs](../../server/research.mjs) | Tìm video ngắn xem được ở Mỹ, cửa sổ 30 hoặc 180 ngày, tối đa 24 hoặc 8 kết quả mỗi truy vấn. Bổ sung ID gần đây trong truy vấn thống kê tối đa 50 ID. Hạn mức OneLab đặt là 20 lượt tìm/ngày. | Tham khảo cách đo lại theo ID. Đây là hạn mức nội bộ. Bộ lọc [search.list](https://developers.google.com/youtube/data/reference/rest/v3/search/list) không đảm bảo người xem là khách Mỹ hay tất cả video thuộc định dạng Shorts. |

Lịch hiện kiểm tra mỗi phút khi server local chạy, dùng khóa 8 phút. `last_day` được ghi khi bắt đầu lượt bình thường. Lỗi nguồn không đồng nghĩa tự thử lại cùng ngày. Dọn dữ liệu theo ngày giữ tối đa 30 ngày cho YouTube và 90 ngày cho các nguồn khác khi tiến trình hoạt động. Cần kiểm tra riêng bản sao lưu và dữ liệu khi máy tắt.

## 2. Thử trực tiếp trên mã hiện tại

**Kiểm thử có sẵn** · `node --test test/product-radar.test.mjs` đạt 4/4. Bộ này kiểm tra chuẩn hóa, đo lường, khóa và phục hồi với bộ thu giả. Chưa kiểm tra được cấu trúc trang TikTok thật.

**Kiểm thử bổ sung trong bộ nhớ** · Dùng Chromium headless, gắn trang thử vào đúng origin bằng Playwright route, chặn toàn bộ mạng, thực thi nguyên văn `read-cards.js`. Kết quả dùng để viết ca hồi quy ở B01. Chưa thêm file test vào ứng dụng.

| Ca thử | Thực tế | Kết luận |
|---|---|---|
| Một thẻ, 314 sold, $27.24 | Đọc 314 và 27.24 | Đạt mẫu đơn giản |
| Một liên kết sản phẩm thiếu sold. Bên cạnh là khối shop có 550 Sold và 60+ Followers | Trả 550 cho sản phẩm | **Lỗi nghiêm trọng**. Phải để trống bộ đếm |
| Ảnh có alt “Free shipping”, tên đúng trên liên kết | Tiêu đề trở thành “Free shipping” | **Sai tên**, có thể làm hỏng ghép nhóm |
| Một giá sale và giá gốc, 2.1K sold | Giá để trống, bộ đọc giữ 2.1K | Chấp nhận khi chưa phân biệt được vai trò giá |
| Đường dẫn PDP chỉ có ID | Bộ đọc danh sách nhận được ID | So lại nhánh lưu trang chi tiết vì regex ở đó đòi slug |
| Liên kết có display none | Không lấy | Đạt |
| Hai thẻ trong hai article | Hai ID giữ đúng 37 và 2.3K | Đạt mẫu tách thẻ rõ |

**Thử thuật toán theo dõi** · Gọi `summarize` với hai ID A và B ở ngày đầu, ngày sau chỉ còn A. Kết quả trả A. B vẫn có trong dữ liệu ngày đầu nhưng không hiện trong danh sách. Với ba mốc 100, trống, 120 cách nhau 24 giờ, thuật toán trả chênh lệch 20 trong hai ngày. Cần ghi rõ khoảng trống và không suy diễn hai ngày tăng đều. Với 100 rồi số viết tắt, `salesRate` của nhóm bằng 0 dù không đo được chênh lệch.

## 3. Trang thị trường có gì để đọc?

Đọc riêng bản văn bản web đã lập chỉ mục. Chỉ đếm dòng đứng riêng khớp mẫu `số + sold` và đưa phần số qua `Watch.soldCount` của OneLab. Các trang ngành ở thời điểm nghiên cứu có độ trễ khoảng 2–3 tuần. Không tính số dòng này như số listing duy nhất hoặc kết quả của máy người dùng.

| Trang US | Nhãn quan sát | Số nguyên đầy đủ | Viết tắt | Vai trò |
|---|---:|---:|---:|---|
| [Pet hair remover](https://shop.tiktok.com/us/k/pet-hair-remover) | 28 | 14 | 14 | Thử đầu tiên vì đã có nhóm video tham chiếu local |
| [Home organization and storage](https://shop.tiktok.com/us/k/home-organization-and-storage) | 23 | 13 | 10 | Thử giá khuyến mãi và nhiều dạng sản phẩm |
| [Craft kits](https://shop.tiktok.com/us/k/craft-kits) | 20 | 12 | 8 | Thử phân biệt bộ kit và món thành phẩm |
| **Ba trang ngành** | **71** | **39** | **32** | **54,9%** nhãn đủ chữ số trong mẫu này |
| [Ranking List](https://shop.tiktok.com/us/events/ranking-list) | 19 | 0 | 19 | Phát hiện ứng viên và thứ hạng nếu xác định được vị trí |

Ngay cả khi đọc trang thành công, một phần lớn số bán sẽ không dùng được để tính chênh lệch chính xác. Bộ đếm đủ chữ số chỉ mô tả cách hiển thị. Cần xác định riêng nó thuộc sản phẩm hay cửa hàng, tích lũy hay theo kỳ. Tiêu đề bảng xếp hạng nêu 30 ngày, chưa đủ để suy ra kỳ của từng nhãn sold. Nếu chỉ theo dõi các số nguyên, mẫu sẽ thiên về sản phẩm quy mô nhỏ. Luôn báo độ phủ của cả hai nhóm.

Ba tình huống đáng đưa vào bài thử.

- [Trang ChomChom](https://shop.tiktok.com/us/pdp/chomchom-roller-pet-hair-remover-reusable-zero-power/1732066715342246712) trong bản được lập chỉ mục có 314 ở khối sản phẩm và 550 ở khối cửa hàng. Đó là hai đối tượng khác nhau. Đây là căn cứ thiết kế ca thử, chưa khẳng định trang thật hiện gặp đúng lỗi DOM đã mô phỏng.
- Từ trang ngành, [một liên kết chi tiết](https://shop.tiktok.com/us/pdp/upgraded-reusable-pet-hair-remover-brush-long-handle/1731605410454081720) dẫn tới trang xác minh trong công cụ đọc web. [Liên kết khác](https://shop.tiktok.com/us/pdp/multifunctional-pet-hair-remover-brush-set-2pcs-waterproof/1732557907331879740) đổi sang khu vực BR. Trang ngành có dữ liệu vẫn có thể không lấy lại được PDP. Phải kiểm tra URL cuối và mã sản phẩm.
- Chưa có mẫu trang tìm video TikTok trực tiếp đã lưu được trên máy. Phải xác minh ID, tài khoản và vùng hiển thị lượt xem trước khi xây cả dây chuyền. Kết quả tìm kiếm theo tiếng Anh không chứng minh quốc gia người xem.

## 4. Học gì từ các ứng dụng đang làm được

| Nguồn | Khả năng được công bố | Phần nên làm cho OneLab |
|---|---|---|
| [FastMoss](https://developers.fastmoss.com/api/overview) và [danh mục dữ liệu](https://developers.fastmoss.com/api/pricing) | Tách sản phẩm, lịch sử, xếp hạng, video và creator gắn với sản phẩm | Tách ID, mốc theo ngày và chứng cứ quan hệ. Không phụ thuộc thuê bao hay lịch sử của FastMoss. |
| [Kalodata](https://www.kalodata.com/knowledge.html) | Nhà cung cấp mô tả số bán và GMV được ước tính từ thông tin công khai và mô hình | Ghi rõ số do trang hiển thị, số từ báo cáo của chủ shop và số suy ra. Chưa ước tính GMV trong P0. |
| [Shoplus](https://www.shoplus.net/blogs/usa-tiktok-database) | Tách sản phẩm mới và sản phẩm đang bán mạnh | Lưu lần đầu OneLab thấy một ID tách khỏi ngày ra mắt trên thị trường. |
| [TikTok Shop Exposure Plus](https://seller-us.tiktok.com/university/essay?knowledge_id=102255140144951&lang=en) | Một số creator có thể tìm hàng bán tốt còn ít nội dung. Danh sách cập nhật theo ngày. | Nếu tài khoản có tính năng, dùng làm đối chiếu độc lập. Không gán “ít cạnh tranh” chỉ vì OneLab mới lấy được ít video. |

Các trang mô tả đầu ra. Không có bằng chứng đủ để khẳng định cơ chế thu thập nội bộ, hợp đồng dữ liệu, độ phủ hoặc độ chính xác của các công ty đó. Giá trị có thể tự xây là lịch sử nhất quán của các ID trong ngách đã chọn và khả năng mở lại bằng chứng.

## Quyền và phương án thay thế

| Nguồn | Dùng được ở mức nào | Điều kiện chốt |
|---|---|---|
| Trang TikTok US và TikTok Shop | [Điều khoản US](https://t.tiktok.com/legal/page/us/terms-of-service/en) nêu yêu cầu chấp thuận bằng văn bản với việc tự động thu thập. [Điều khoản Seller US](https://seller-us.tiktok.com/university/article/agreement?identity=1&knowledge_id=10019500) cũng có quy định về công cụ tự động. | Kiểm tra điều khoản áp dụng và căn cứ sử dụng theo tài khoản, mục đích, trường, phạm vi, tần suất và hạn lưu. Chưa xác minh có chấp thuận cho OneLab. Điều này áp dụng cả khi tự động hóa trong tiện ích. |
| [Product Opportunities](https://seller-us.tiktok.com/university/essay?knowledge_id=4371484668528427) | Seller Center gợi ý nhu cầu, sản phẩm và từ khóa. Có ích để kiểm tra ngách. | Chưa xác minh tài khoản hoặc khả năng xuất danh sách thị trường. Không hứa tự đồng bộ tính năng này. |
| [Affiliate Analytics](https://seller-us.tiktok.com/university/essay?knowledge_id=7654188880824066) và [Video Analytics](https://seller-us.tiktok.com/university/essay?knowledge_id=7464845487671082) | Có chức năng xuất thông tin hoạt động được tài khoản quản lý. [Affiliate Partnerships](https://seller-us.tiktok.com/university/essay?knowledge_id=3177596790916910) có đề cập Excel. | Cần một tệp đã loại thông tin nhạy cảm để xác định định dạng, trường, múi giờ, kỳ và quyền lưu. Chỉ coi là bằng chứng của phạm vi được cấp. Không giả định có cặp ID video và sản phẩm trên cùng hàng. |
| [Tệp sản phẩm của đối tác](https://support.google.com/merchants/answer/12631822?hl=en) | Tệp định dạng Merchant do chủ hàng cho phép cung cấp ID, link, giá, GTIN nếu có. | Gắn nguồn catalog. Tồn kho và giá không chứng minh đã bán, GTIN không tự trở thành ID TikTok. |
| [YouTube hiện hữu](https://developers.google.com/youtube/terms/developer-policies/) | Có thể kiểm tra hoạt động của bộ đọc độc lập. Điều khoản giới hạn lưu thống kê không được người dùng ủy quyền, tổng hợp và tạo chỉ số mới. | Rà soát mục III.E và [quyền bổ sung](https://developers.google.com/youtube/terms/derived-metrics-policy) trước khi dùng số liệu để chấm điểm hoặc trộn nguồn. Tách dữ liệu gốc, kiểm tra xóa theo hạn. Không dựa vào YouTube để nghiệm thu TikTok. |

Đã xem các đường API để loại trừ phụ thuộc. [Research Tools](https://developers.tiktok.com/products/research-api) có tiêu chí nghiên cứu phi thương mại. [Display API](https://developers.tiktok.com/docs/en/tiktok-api-v2-video-query) kiểm tra video thuộc người đã cấp quyền. [Open Collaboration Products](https://partner.tiktokshop.com/docv2/page/search-open-collaboration-products-202405) cần quyền Creator và giới hạn hàng mở hợp tác. [Creative Center](https://ads.tiktok.com/business/library/SMB_Creative_Playbook_External.pdf) phản ánh cả dữ liệu quảng cáo. Không lấy các đường này làm điều kiện cho bản local.

## 5. Repo có thể dùng

Khảo sát tài liệu và mã nguồn công khai ở mức lựa chọn công cụ. Không cài hay chạy mã bên thứ ba mới trong lần nghiên cứu này.

| Dự án | Đánh giá | Quyết định |
|---|---|---|
| [microsoft/playwright-python](https://github.com/microsoft/playwright-python) | OneLab đã có. Có thể chặn mạng, dựng mẫu DOM và kiểm tra hiển thị. [Tài liệu profile](https://playwright.dev/python/docs/api/class-browsertype#browser-type-launch-persistent-context) khuyến nghị thư mục riêng. | **Dùng ngay** cho kiểm thử và thử nguồn được phép. Không trỏ vào profile Chrome mặc định. |
| [adaltas/node-csv](https://github.com/adaltas/node-csv) | Hỗ trợ CSV nhiều dòng, [giới hạn độ dài](https://csv.js.org/parse/options/max_record_size/) và [giữ kiểu chuỗi](https://csv.js.org/parse/options/cast/). | Chỉ thêm `csv-parse` nếu có mẫu CSV hoặc TSV cần đọc. Xác nhận tệp Excel trước khi chọn thư viện tương ứng. |
| [apify/crawlee](https://github.com/apify/crawlee) | Hàng đợi, trích HTML và điều phối browser. Tự chạy được nhưng thêm lớp vận hành. | Chưa cần cho sáu trang. Xem lại khi hàng đợi SQLite trở thành nút thắt đo được. |
| [Kamran5H/TikTokProductHunter](https://github.com/Kamran5H/TikTokProductHunter) | Minh họa ghép sản phẩm giữa sàn và bước xác nhận riêng. | Tham khảo quy trình kiểm tra biến thể. Chưa có kiểm chứng về độ ổn định, quyền và khả năng lấy dữ liệu US trong OneLab. |
| [davidteather/TikTok-Api](https://github.com/davidteather/TikTok-Api) | Thư viện TikTok không chính thức có phụ thuộc trình duyệt. | Chưa chứng minh cung cấp số bán Shop US đúng ID và lịch sử cần thiết. Không đặt vào đường chạy chính. |
| [HasData/tiktok-shop-mcp](https://github.com/HasData/tiktok-shop-mcp) và [get-scrapier/TikTok-Shop-Scraper](https://github.com/get-scrapier/TikTok-Shop-Scraper) | Mã client công khai gọi dịch vụ thu thập bên ngoài. | Loại khỏi P0 vì vẫn cần hệ thống bên thứ ba. |

Với tiện ích Social, [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) cấp quyền tạm thời khi người dùng thao tác. Nếu thử nghiệm chứng minh cần chạy nhiều trang, dùng [quyền theo lựa chọn](https://developer.chrome.com/docs/extensions/reference/api/permissions) từ thao tác trực tiếp trong tiện ích và lưu tiến độ ở local do [service worker có thể bị dừng](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle). Các quyền này chỉ là quyền trình duyệt.

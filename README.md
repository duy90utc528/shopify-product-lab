# OneLab · Product Discovery & Daily Autopilot

**[Thu thập đánh giá và kiểm tra giá](docs/apps/REVIEWS.md)** · [Xem đợt chạy thực tế](docs/apps/REVIEW-RUN.md). Đọc đánh giá theo lô, hỏi ngân sách trước khi hiện giá, xác nhận lại sau khi dùng thử và đối soát đơn từ báo cáo của chủ sản phẩm.

**[Phản hồi đối thủ → nhiệm vụ cho Codex](docs/apps/FEEDBACK.md)** · Trong Xưởng ứng dụng, chọn **Phản hồi đối thủ**. Đọc 18 tóm tắt có nguồn, so sánh tính năng theo Replica và xem [5 nhiệm vụ mẫu theo Spec Kit](docs/apps/EXAMPLE-TASKS.md). Cả 9 vấn đề trong kỳ đều cần kiểm chứng thêm.

**[Xưởng ứng dụng](app-studio.html)** · [Hướng dẫn cho Muse, Codex và Antigravity](docs/apps/STUDIO.md). Chọn khách hàng, so sánh ứng dụng, giao một phiếu và kiểm tra kết quả. Xem [đặc tả PDF mẫu](docs/apps/SPEC-PDF.md).

**Microsoft Store và Google Play** · [Tìm khách hàng trước khi viết app](docs/apps/README.md) · [Mở mô-đun sau khi tải repo](app-intelligence.html). Xem 200 ứng dụng tham chiếu, các bài tìm công cụ và kênh tiếp cận. Chạy `node scripts/onelab-cli.mjs app-study --demo`. Chưa có phản hồi trực tiếp được xác minh.

**Muse KDP** · [Tích hợp bộ SOP, khảo sát nhu cầu và xác minh kênh](docs/kindle/SOP.md). Xem riêng từng tựa, bản giấy và Kindle trong [bảng khảo sát](kindle-sop.html). Dữ liệu danh mục và báo cáo của chủ sách được giữ tại máy.

**Muse · Khảo sát trước khi viết sách** · [Kết quả thực đo trên 100 ASIN Kindle Mỹ và nhiệm vụ cho Muse](docs/kindle/THU-THAP-100.md) · [Đối chiếu từng cuốn](docs/kindle/KET-QUA-100.md). Chạy đợt mới bằng `node scripts/kindle-field.mjs --collect --run .onelab-kindle/next` với Node và Python. Tạm dừng sản xuất để kiểm chứng người mua và quyền tiếp cận độc giả.

**Sách Kindle** · [Gửi nhiệm vụ tìm backlink và đường đến sách cho Muse](docs/kindle/DUONG-DEN-SACH.md). Mở [phân tích đối thủ](kindle-market.html) trên máy để đối chiếu [listing và lịch sử BSR](docs/kindle/DOI-THU.md). Mẫu có 37 sách, chưa có BSR hiện tại. Tiếp tục ở [thử phân phối](kindle.html) để tìm đối tác miễn phí và đo nhu cầu. Xem [hướng dẫn](docs/kindle/README.md) và [kế hoạch thử](docs/kindle/PILOT.md). Hồ sơ Kindle dùng JSON riêng, không cần chạy luồng Shopify.

> **Dành cho AI Agent / Meta Muse:** Đọc ngay [MUSE.md](MUSE.md) (English agent runbook) và [docs/MUSE-HANDOFF.md](docs/MUSE-HANDOFF.md) (hướng dẫn cài đặt & vận hành trên Linux VM). Không cần `npm install` (`0 dependencies`, yêu cầu `Node >= 22.13.0`). Kiểm tra nhanh bằng `npm run doctor`, chạy quét sản phẩm Mỹ hôm nay bằng `npm run autopilot`, hoặc gắn MCP `stdio` server qua `node scripts/onelab-mcp.mjs`.

Bàn điều hành tiếng Việt để chọn, kiểm chứng và vận hành **một sản phẩm Shopify tại Mỹ**. V2 bổ sung không gian riêng trên đám mây, kiểm soát phiên bản lưu và hồ sơ thử thật. V1 vẫn có trên nhánh `main` trong lúc V2 được nghiệm thu.

## V4: phát hiện ứng viên trước khi vào Keyword Lab

Bấm **Tìm nhóm sản phẩm** trong Market Radar để đọc nhóm sắp xếp nhà cửa từ Google Merchant taxonomy, không cần keyword hoặc khóa. Đây là phân loại, không phải dữ liệu bán. Đối chiếu eBay Mỹ là một nút riêng chỉ mở khi được cấp quyền. FastMoss vẫn là nguồn bổ sung, không phải điều kiện dùng app. Xem [thiết kế và tiến độ](docs/ARCHITECTURE-AND-DELIVERY.md).

Mở **Tìm sản phẩm từ một ngách**, nhập ngách hoặc vấn đề (ví dụ `pet hair on sofa`) và xem kế hoạch. Một lượt có thể hỏi Google US qua DataForSEO và Amazon US qua KeywordTool.io. Mỗi nguồn gọi đúng một lần sau xác nhận; không tự gọi lại, tự chạy quảng cáo hay thay nguồn thất bại bằng dữ liệu giả. Nguồn không cấu hình được tắt mặc định.

Bộ sàng lọc tách cụm chỉ vấn đề, câu hỏi, thương hiệu và cụm chỉ sản phẩm có thể bán; nhóm biến thể gần nhau, giải thích vì sao đề xuất và dữ liệu còn thiếu. Điểm là **ưu tiên để kiểm chứng**, không phải xác suất thắng. Chỉ gắn bằng chứng giao dịch/giá vốn/đơn organic khi nguồn và phạm vi đã được người bán xác nhận. eBay chỉ hiển thị listing đang chào bán trong khung tham khảo tạm, không tính vào điểm, không lưu hoặc xuất.

Hồ sơ **craft US** dùng vài gợi ý đã quan sát trên Google US qua giao diện Keyword.io, không có volume hoặc đơn bán. Có thể thử sàng lọc và chuyển keyword của một ứng viên sang Marketing Lab mà không dùng khóa hay chi phí. Hồ sơ đó không phải một đợt tra cứu API hoặc bằng chứng sản phẩm thắng.

Bản này ở nhánh review riêng; đã kiểm thử gọi nguồn Google taxonomy thật trên preview cục bộ, chưa bật eBay production hay đưa lên shop. Đọc [logic đánh giá](docs/DISCOVERY-EVIDENCE.md) và [phạm vi eBay](docs/EBAY-MARKETPLACE.md). Để thử luồng trên máy: chạy preview, sau đó dùng `python3 scripts/qa-product-discovery.py --chromium /path/to/chromium`. Kiểm thử thay phản hồi bên ngoài bằng dữ liệu mô phỏng và không gọi API tính phí.

## V3: hai công cụ mới, một luồng dữ liệu

- **Keyword Lab:** gợi ý theo nền tảng và loại truy vấn qua Keyword Tool API khi có quyền; Google Ads volume và từ khóa liên quan qua DataForSEO; truy vấn có click và impression của website qua Search Console; tìm video tham khảo qua YouTube Data API. Các nguồn trực tiếp mặc định tắt. Thị trường thử API: Mỹ; nhóm loại truy vấn và ngôn ngữ theo khả năng của từng nguồn.
- **Không cần khóa để thử tệp:** nhập danh sách Keyword.io, KeywordTool.io, Keyword Planner hay Search Console. Công cụ Google Trends riêng đọc nhịp tìm kiếm theo tuần. Autocomplete, volume, traffic thực tế và video minh họa luôn tách riêng.
- **Marketing Lab:** đọc keyword được chọn và nguồn, thu thập ngôn ngữ khách hàng, tạo ba góc thử với bằng chứng cần quay, xuất kế hoạch 12 clip; chỉnh khung hero, demo, ưu đãi, giao/đổi, FAQ, CTA và tải bản nháp HTML/Markdown nội bộ. Không tự tạo bằng chứng, đánh giá hay lời hứa. Không chuyển HTML trực tiếp thành theme hoặc checkout Shopify.
- **Trạng thái review:** V3 không thay V1/V2. Chưa cấu hình hoặc gọi API thật bằng tài khoản người bán. Chưa nghiệm thu theme, checkout hoặc chạy ads. Xem [bài nghiệm thu và phân biệt hai dịch vụ Keyword](docs/RESEARCH-TO-LANDING-REVIEW.md).

## Bắt đầu một vòng thật

1. Mở bản V2 riêng tư, đăng nhập và nhìn trạng thái lưu trước khi nhập dữ liệu.
2. Nạp hồ sơ US nếu muốn kiểm tra ứng viên đã nghiên cứu, hoặc tạo SKU riêng. Xem [hồ sơ pilot](docs/PILOT-US.md) để đọc nguồn, giả thuyết, đầu mối báo giá và điều kiện mua mẫu. Hồ sơ không có doanh số, chi phí hay báo giá giả.
3. Dùng công cụ đọc Google Trends theo tuần để lưu bằng chứng. Nó đọc CSV trên thiết bị, so 4 tuần đã kết thúc với 4 tuần trước và cảnh báo nền thấp. Đây không phải công cụ tính volume tuyệt đối hoặc doanh số.
4. Duyệt một SKU để làm mẫu và chuẩn bị nháp. Chỉ mở bán sau khi người bán đã kiểm mẫu, chi phí đến tay khách, checkout và chính sách đổi trả ở Shopify. Theo dõi đơn và lãi; không tự bật ads.

## Dữ liệu và phạm vi

Bản hosted sử dụng xác thực của Site và lưu dữ liệu riêng theo tài khoản. Mỗi lần ghi gửi revision để phát hiện cập nhật từ tab/thiết bị khác. Sao lưu JSON vẫn cần thiết; lịch sử lưu là nhật ký, không phải các bản sao để hoàn tác. Trước khi mang dữ liệu V1 sang, xuất sao lưu V1 và xác nhận trước khi ghi vào workspace V2. Không nhập thông tin khách, dữ liệu thẻ, email, địa chỉ hoặc khóa API vào bất kỳ trường nào.

Không có Shopify OAuth, thông tin nhà cung cấp hay tài khoản ads gắn sẵn. Nhập đơn qua [CLI chỉ đọc](docs/SHOPIFY.md); tệp kết quả đã giảm dữ liệu nhận dạng và không được ghi vào Git. Shopify vẫn là nguồn gốc cho checkout, thanh toán và trạng thái đơn; app không tự đăng sản phẩm, đặt mẫu, giao/hoàn tiền hay chi tiền.

## Vòng thử nghiệm

**Bàn điều hành** đưa SKU có đơn trễ hoặc yêu cầu trả lên đầu. Các cảnh báo khác cho biết kỳ quảng cáo cần rà soát, nhóm organic cần đối soát và báo giá gần hoặc đã hết hạn. **Tổng quan** dùng cùng quy tắc ưu tiên cho SKU đang xem. Nút hành động mở thẳng danh sách đơn cần xử lý, bảng đối soát hoặc mục quyết định và báo giá liên quan. Cột **Hồ sơ cơ hội** cho biết hồ sơ nào đã có SKU và bản nào được dùng để tạo ứng viên.

Trong **Việc theo SKU**, nhập mã hoặc tên sản phẩm, kể cả tiếng Việt không dấu. Số lượng trên các nút lọc cập nhật theo kết quả tìm kiếm. Danh sách phân trang vẫn giữ thứ tự ưu tiên của các việc cần xử lý.

Trong **Tổng quan → Hiệu quả SKU**, chọn 7, 30, 90 ngày gần nhất, khoảng ngày tùy chọn hoặc toàn bộ. Chỉ số chính, bảng theo nguồn và biểu đồ dùng cùng kỳ. Biểu đồ cho chuyển giữa doanh thu thuần và lãi đóng góp, đánh dấu số 0 và để khoảng trống khi thiếu báo cáo. Khoảng trên 90 ngày được vẽ theo tháng, với các tháng đầu và cuối dùng số liệu trong phạm vi ngày đã chọn. **Mở Đo lường** giữ kỳ ngày đã chọn khi xem dữ liệu chi tiết, xuất CSV hoặc mở đối soát.

**So với kỳ trước** đối chiếu hai khoảng ngày liền kề có cùng độ dài. Bảng hiện số ngày có báo cáo trong từng kỳ. Chênh lệch chỉ hiện khi cả hai kỳ đủ ngày và các dòng chi tiết nằm trong số đã ghi ở dòng tổng của nhóm. Có thể mở kỳ trước trong Đo lường để kiểm tra dữ liệu gốc.

**Mở sổ đơn theo kỳ** lọc theo ngày tạo đơn, còn **Đối soát cùng kỳ** mở bảng so số đơn và tiền giữa hai nguồn. Trong Đo lường và Sổ vận hành, dùng nút mở màn hình còn lại để giữ đúng ngày hoặc kỳ đang xem. Sổ vận hành có cả **Xuất CSV theo kỳ** và **Xuất toàn bộ CSV** của SKU.

1. **Tìm sản phẩm.** Dùng từ khóa vấn đề bằng tiếng Anh để tạo link tra cứu. Ghi URL, ngày và bằng chứng; chấm thủ công 0–5. Trọng số: nhu cầu 30, lãi 25, demo 20, khác biệt 15, giao/đổi 10. Không coi điểm hay lượt xem là bằng chứng giao dịch.
2. **Nguồn hàng → Lợi nhuận.** So ít nhất hai báo giá cho một đơn giao đến Mỹ. Áp dụng một nguồn rồi xác nhận mẫu, vận chuyển, an toàn. Điền giá, phí, dự phòng và mức cần giữ. Thay đổi nguồn hàng không sửa số liệu lịch sử.
3. **Cửa hàng.** Soạn trang, xuất CSV nháp cho SKU mới. Kiểm tra [hướng dẫn Shopify CSV](https://help.shopify.com/en/manual/products/import-export/using-csv), xem trước nhập, không chọn ghi đè sản phẩm cũ. Kiểm tra hình ảnh, tồn kho, giá, thuế, cổng thanh toán, chính sách và tự xuất bản trong Shopify. Dán URL đã xác minh để tạo UTM.
4. **Nội dung.** Lên lịch 3 góc × 2 câu mở đầu × 2 lần quay. Mã a1h2v1 nghĩa là góc 1, hook 2, lần quay 1. Giữ một ưu đãi cho mỗi vòng. Link chung chỉ ghi nguồn kênh, không gán cho từng clip. Đổi tên góc cũng đổi nhóm lịch sử; sao lưu trước khi đổi vòng.
5. **Đo lường.** Nhập tay hoặc tải CSV mẫu, thay bằng số tổng hợp thực tế rồi nhập lại. Một dòng duy nhất cho mỗi ngày + kênh + loại traffic + phạm vi hoặc mã clip, trong SKU đang chọn. Màn hình xem trước cho biết dòng mới, dòng cập nhật và dòng giống hệt. Ngày theo cùng múi giờ; USD, dấu chấm thập phân; CSV UTF-8. Không nạp tệp đơn Shopify thô vào đây.
6. **Giao & hoàn.** Cập nhật bằng mã ẩn danh và ngày hẹn hoặc [nhập ảnh chụp Shopify chỉ đọc](docs/SHOPIFY.md). Đối chiếu giao và hoàn thật bên Shopify. Sổ vận hành không được cộng vào số liệu chiến dịch.
7. **Lợi nhuận.** Các kiểm tra từ chọn SKU, chuẩn bị bán, giao hàng đến biên lợi nhuận chỉ là điều kiện để cân nhắc thử nhỏ, **không bảo đảm thắng**. Không có cơ chế đăng bài, mua hàng, vận chuyển, hoàn tiền hay chạy quảng cáo tự động. Xem [phạm vi triển khai](docs/ROADMAP.md).

## Quy ước báo cáo

- `date`: YYYY-MM-DD. `channel`: chữ thường không dấu, số, gạch dưới. `medium`: organic, paid hoặc unknown. `creative`: mã clip chính xác, `unknown` cho phần chưa gắn được clip, hoặc `total` cho dòng tổng cùng ngày, kênh và loại traffic. `sessions/cart/checkout`: phiên, phiên thêm giỏ, phiên thanh toán. `orders/customers/refundOrders`: đơn đã thu, khách mới, đơn hoàn toàn bộ.
- `revenue`: doanh thu sau giảm, gồm ship thu, không gồm thuế thu hộ, trước hoàn. `refunds`: hoàn theo ngày đơn gốc. `cost`: tổng biến phí của dòng, không trừ trùng hoàn. `content`: chi phí sản xuất phân bổ một lần. `spend`: tiền quảng cáo. Tránh nhập thiếu chi phí vì có thể làm sai điều kiện thử quảng cáo.
- Đóng góp = doanh thu − hoàn − biến phí − nội dung − quảng cáo. Chưa trừ chi phí cố định, thuế thu nhập. CAC paid = tiền quảng cáo / khách mới. Trần CAC thận trọng = mức thấp hơn giữa lãi dự phóng một đơn và lãi organic/đơn, trừ mức muốn giữ và chi phí tăng. Không đủ mẫu thì tiếp tục đo.

Khi có `total`, chỉ số chung lấy dòng tổng của phạm vi đó. Các dòng clip và `unknown` giữ lại để xem phân bổ. Khi đã tách Organic và Paid, `medium=unknown` chỉ dùng cho phần chưa xác định nguồn. Mục **Đối soát dòng tổng** chỉ rõ cột nào ở phần chi tiết vượt tổng. Chênh lệch organic chặn điều kiện xét thử quảng cáo cho đến khi được đối soát. Báo cáo cũ không có `total` vẫn cộng theo từng dòng như trước.

## Kiểm thử

Node.js 22 trở lên. Không cần npm install. Từ thư mục gốc:

```sh
node --check app.js
node --check core.js
node --test
```

Kiểm tra trên giao diện thật của bản loopback (tùy chọn, cần Python Playwright và Chromium): mở preview, chạy `python3 scripts/qa-research-flow.py --chromium /path/to/chromium`. Không trỏ bài test vào website đang bán. Các API trả phí không được gọi trong bộ test mặc định.

Bộ kiểm thử dùng dữ liệu tổng hợp, không cần cửa hàng thật. [Danh sách nghiệm thu](docs/RELEASE-REVIEW.md) phân biệt kiểm thử trên máy, hạ tầng hosted, và thao tác trên Shopify thật. Chưa kiểm chứng nhập sản phẩm, checkout, vận chuyển hay thanh toán tại shop của bạn.

### Xem thử bản Worker trên máy

Chạy `node scripts/preview-worker.mjs 4173` từ thư mục này, rồi mở `http://127.0.0.1:4173/`. Cần Node 22 có `node:sqlite` (khuyến nghị Node 22 LTS bản mới hoặc Node 24). Bản xem thử chỉ mở trên loopback, dùng danh tính giả và SQLite **trong bộ nhớ**, mất khi dừng. Không dùng dữ liệu thật trong chế độ xem thử. Mã xem thử và danh tính giả không được đưa vào Worker hosted.

Trên Windows, mở `OneLab.cmd` để chạy workspace riêng và mở trình duyệt mặc định. Cũng có thể dùng `npm run local`. **Tải bản sao SQLite** giữ cả SKU, hồ sơ cơ hội và lịch sử. Có thể mở bản sao trong một thư mục riêng bằng `npm run restore-local`. [Hướng dẫn chạy trên máy, sao lưu và khôi phục](docs/SERVER.md#không-gian-lưu-trên-máy).

Bản hosted chạy bằng Worker ES module và D1. Trình dựng `node scripts/build-worker.mjs` chỉ nhận manifest Sites của workspace riêng tư cùng binding `DB`, kiểm tra cú pháp và đóng gói danh sách tài sản cố định. Không lưu ID của Site, thông tin đăng nhập, tệp xuất đơn hay dữ liệu thật vào Git.

## Thiết kế và mốc phát hành

[Xem ranh giới frontend/backend, kế hoạch nghiệm thu và lộ trình thương mại](docs/ARCHITECTURE-AND-DELIVERY.md). Private pilot ưu tiên tự tìm ứng viên ở Mỹ. Màn quét loại hàng từ Google Merchant taxonomy không yêu cầu khóa và không đo nhu cầu; bước đối chiếu tin eBay cần quyền production. Chưa gọi một danh mục là kết quả bán.

**Nghiên cứu bắt đầu từ vấn đề:** [Radar cộng đồng](docs/CUSTOMER-PROBLEM-RADAR.md) đọc một mẫu Lifehacks công khai khi được bấm, nhóm vấn đề và gợi ý từ khóa dò giải pháp. Đây không phải dữ liệu khách mua, không xác định thị trường Mỹ, không lập danh sách liên hệ.

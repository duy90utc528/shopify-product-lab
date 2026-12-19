# P0 · Danh sách công việc triển khai

[Kế hoạch](README.md) · [Bằng chứng](NGHIEN-CUU.md) · [Bài kiểm tra và mẫu báo cáo](NGHIEM-THU.md)

Ngày lập 17/12/2026. Cập nhật trạng thái đợt triển khai kỹ thuật ngày 17/12/2026 — xem bằng chứng và kết quả kiểm thử chi tiết tại [BAO-CAO-TRIEN-KHAI-2026-12-17.md](BAO-CAO-TRIEN-KHAI-2026-12-17.md). Các mục phụ thuộc quyền nguồn thật TikTok US, mẫu tệp thật F01 và ngày lịch UTC thực (A02 live, F01 mẫu thật, G02, G03) được giữ mở theo đúng nguyên tắc nghiệm thu. Không dùng dữ liệu giả trong kho chính.

## Thứ tự ra quyết định

| Đợt | Task | Giờ dự kiến | Kết quả phải bàn giao |
|---|---|---:|---|
| Chọn đường lấy dữ liệu | A01–A02 | 2 | Một biên bản thật cho từng nguồn hoặc lý do chặn cụ thể |
| Đảm bảo đọc đúng | B01–B03 | 5–8 | Bộ kiểm thử DOM, chuẩn dữ liệu và lỗi đọc tách riêng |
| Lưu và đọc lại | C01–C03 | 7–11 | Nhật ký theo trang, lịch sử theo ID, phương án nâng cấp và khôi phục |
| Nối nguồn | D01 và D02 nếu cần | 3–5 và 5–8 | Đường đọc đơn giản nhất đã chứng minh. Chỉ làm tiện ích đa trang khi cần |
| Nhánh tệp độc lập | F01–F02 | 3–6 | Nhập báo cáo được phép, có kiểm soát trùng và đúng kỳ |
| Đo lặp và hiển thị | E01–E04 | 9–14 | Lịch, danh sách ID, số liệu đúng điều kiện, trạng thái ở Discovery |
| Thử thật và chốt | G01–G03 | 5–8 | Biên bản đối chiếu, hồi quy, vận hành 7 ngày và quyết định |

Đường chính A+B+C+D01+E+G dự tính **31–48 giờ kỹ thuật**. Nhánh D02 thêm 5–8 giờ nếu cần Chrome. Nhánh F thêm 3–6 giờ nếu có định dạng tệp đơn giản, cần ước lượng lại nếu tệp phức tạp. Mốc thử 2 giờ quyết định có đáng đầu tư đường chính. Không cam kết hoàn thành lịch sử thật trong thời gian viết mã.

## A · Kiểm chứng nguồn trước khi xây

### A01 · Chốt phạm vi và chuẩn bị thử — 30 phút

- [x] Ghi nhánh, commit, phiên bản Node, Playwright, có hay chưa cài tiện ích Social, trạng thái lịch và số dòng gốc theo [truy vấn chỉ đọc](NGHIEM-THU.md#1-ghi-mốc-trước-và-sau). Kiểm tra môi trường đang chạy có đúng mã trên đĩa. *(Đã ghi tại mục 2.1 của [báo cáo 17/12](BAO-CAO-TRIEN-KHAI-2026-12-17.md); phát hiện PID 10088 cũ hơn mã đĩa và Chrome Profile 26 chưa cài `onelab-social`.)*
- [x] Mỗi nguồn có một phiếu gồm thị trường, loại tài khoản, mục đích, căn cứ sử dụng, dữ liệu được lấy, phương thức, giới hạn, thời hạn lưu, người có quyền thu hồi. Không chép nội dung bí mật vào phiếu. Đánh dấu `unknown`, `allowed`, `restricted` hoặc `revoked`. Có phiên đăng nhập chưa đủ để gán allowed. *(Đã lập đủ 5 phiếu tại mục 2.2: `shop=unknown`, `tiktok=unknown`, `youtube=restricted`, `local_report=unknown`, `community=allowed`.)*
- [x] Dùng thư mục thử tách biệt qua `ONELAB_LOCAL_DATA_DIR` và cổng thử riêng, tắt gọi nguồn tính phí. Nếu kiểm tra bản tiện ích đang cố định cổng 4174, dùng cấu hình thử riêng. Không đóng ứng dụng đang mở của người bán để lấy cổng. *(Đã xác minh kho thật `%USERPROFILE%\.onelab\workspace.sqlite` và PID 10088 nguyên vẹn trước và sau QA.)*

**Xong khi** có mốc ban đầu và mỗi nguồn có quyết định chạy thử được hay đang thiếu điều kiện. Thiếu quyền trang web thì chuyển F01 và B01 ngay. Xác định trạng thái thiếu quyền vẫn là kết quả của A01.

### A02 · Thí nghiệm nhỏ nhất có thể bác bỏ phương án — 90 phút, sau A01

- [ ] Trong phạm vi cho phép, đối chiếu [trang ngành pet](https://shop.tiktok.com/us/k/pet-hair-remover), một PDP lấy từ chính trang đó và [trang video](https://www.tiktok.com/search/video?q=pet%20hair%20removal%20tools). Chụp mốc chuẩn bằng người kiểm tra với tối đa 10 thẻ đầu mỗi loại. Chỉ ghi trường cần thiết, không lưu HTML toàn trang.
- [ ] So bằng cùng URL, cùng thị trường và thời gian gần nhau. Nếu được phép đọc công khai qua HTTPS, thử một GET không thông tin phiên, giới hạn dung lượng và thời gian. Đánh dấu có liên kết đúng ID trong HTML ban đầu hay chỉ có vỏ trang. So với DOM đã hiển thị bằng bộ đọc trong [read-cards.js](../../extensions/onelab-social/read-cards.js). Nếu nguồn báo chặn hoặc từ chối, dừng đường đó.
- [ ] Thử chế độ hiển thị được phép khi trang thực sự dùng JavaScript. Ghi mã phản hồi nếu có, URL cuối đã bỏ tham số riêng, khớp vùng, số link ứng viên, số thẻ đọc được, số hợp lệ, số có chỉ số nguyên, thời gian, lý do lỗi. Thử nhận một batch trong kho thử qua chức năng hiện hữu và kiểm lại bằng truy vấn.
- [ ] Chốt riêng cho Shop và Video. HTML đủ thì D01 dùng HTTPS. Chỉ DOM có dữ liệu thì D01 dùng bộ đọc trang. Nếu người bán đã thấy thẻ trong Chrome và thử tiện ích một trang thành công mới cân nhắc D02. Nếu cả hai đều không thấy thẻ, xác định quyền, khu vực, lỗi tải hoặc chưa có mẫu. Không viết thêm selector dựa trên phỏng đoán.

**Xong khi** có phiếu từng URL và quyết định đi tiếp hoặc dừng có lý do. Chưa có quyền thì ghi `not_attempted` trong phiếu đánh giá và không tính là thử live. Mẫu D0 chỉ bắt đầu sau khi xác nhận thủ công và lưu lại đúng ID.

| Mẫu đầu tiên | Kiểm tra đầu vào | Tín hiệu để đi tiếp | Chuyển hướng nếu thất bại |
|---|---|---|---|
| Ngành pet | Người kiểm tra thấy tên và link trong cùng thẻ | ID trên thẻ trùng ID trong kho thử, số sold nếu có thuộc đúng sản phẩm | Có link nhưng 0 thẻ thì sửa B02. Không có link thì kiểm tra quyền, vùng và khả năng hiển thị |
| PDP lấy từ trang ngành | Cùng ID và thị trường sau chuyển hướng | Định danh đúng, xác định được vị trí số bán riêng với khối shop | Chỉ đo lại tại danh sách khi chưa xác minh được PDP, ghi rõ thiếu độ phủ |
| Video pet | Link đầy đủ, tài khoản, nhãn view nếu có | Mở lại đúng video, không lẫn lượt thích và lượt xem | Nếu chỉ có link thì nhận mức phát hiện. Nếu không có mẫu thì chuyển F01 và để mở trạng thái TikTok Video |

## B · Đọc đúng từng thẻ

### B01 · Khóa lỗi bằng kiểm thử trước khi sửa — 1–2 giờ, độc lập với nguồn thật

- [x] Thêm `scripts/qa-radar-cards.py` và `test-support/radar/` với HTML tối giản tự dựng. Dùng Chromium, chặn mạng, chạy trực tiếp bộ đọc mà Python và tiện ích cùng dùng. Bắt buộc tái hiện hai lỗi số shop và alt quảng cáo trong [nghiên cứu](NGHIEN-CUU.md#2-thử-trực-tiếp-trên-mã-hiện-tại). *(Đã tái hiện 0/5 FAIL trước bản sửa và 7/7 PASS sau bản sửa — mục 4 báo cáo.)*
- [x] Bổ sung mẫu thẻ có nhiều liên kết cùng ID, hai ID liền nhau, phần tử ẩn, thẻ hiển thị muộn, giá gốc và giá sale, thẻ chỉ có slug hoặc thiếu ID, video thiếu view, thẻ đăng lại cùng video.

**Xong khi** bài thử cũ thất bại đúng hai lỗi đã biết trước bản sửa. Lưu kết quả trước và sau. Không có truy cập mạng hoặc file phiên trong bộ thử.

### B02 · Tách thẻ sản phẩm, cửa hàng và video — 2–3 giờ, sau B01

- [x] Sửa [read-cards.js](../../extensions/onelab-social/read-cards.js) và đồng bộ quy tắc PDP trong [capture.mjs](../../extensions/onelab-social/capture.mjs). Chỉ đi lên vùng xác nhận cùng một thẻ. Dừng tại danh sách, khối shop, footer, vùng gợi ý, nhiều ID hoặc không rõ biên. Không lấy số đầu tiên của cả trang.
- [x] Ưu tiên tiêu đề liên kết và tên sản phẩm. Loại alt quảng cáo, nhãn vận chuyển, shop name và CTA. Chỉ ghi giá hiện hành khi biết rõ vai trò giá và tiền tệ. Nếu vùng sản phẩm có hai số sold không phân biệt được, lưu lý do `ambiguous_counter` và bỏ số.
- [x] Với video, buộc ID từ URL chuẩn và tài khoản trong đúng thẻ. Không tráo likes, comments và views. Giữ trạng thái chưa biết nếu thiếu lượt xem. Tách số thẻ đã thấy, thẻ đủ ID, thẻ thiếu trường và thẻ trùng.

**Xong khi** toàn bộ mẫu B01 đạt, không gán nhầm số shop, không trộn hai video, thẻ thiếu số hợp lệ vẫn có thể vào danh sách nghiên cứu. Phân biệt kết quả kiểm thử và độ đúng trên mẫu thật.

### B03 · Chuẩn hóa và kiểm tra tại server — 2–3 giờ, sau B01

- [x] Cập nhật [product-signals.mjs](../../scripts/product-signals.mjs), [tiktok-shop-watch.js](../../tiktok-shop-watch.js), [preview-worker.mjs](../../scripts/preview-worker.mjs) và test. Dùng hợp đồng bên dưới cho tất cả đường nhập. Không tin ID, thời điểm, phạm vi hay loại chỉ số do tab gửi. Với tệp, thời điểm phải đến từ trường có nghĩa xác định.
- [x] So khớp host, path và ID, loại tracking, từ chối URL ngoài phạm vi, sai thị trường, nội dung bí mật, số âm, quá lớn hoặc sai dấu phân cách. Giữ ID dài dạng chuỗi. Không ép dữ liệu thiếu về 0.
- [x] Giữ giới hạn 24 thẻ/batch, hạn chế kích thước thân riêng cho Radar, trả tổng hợp `received / accepted / duplicate / rejected` cùng mã lý do, không trả lại nội dung bị loại. Hỗ trợ payload tiện ích cũ qua đường tương thích có đánh dấu.

**Xong khi** cùng đầu vào hợp lệ qua hai đường cho cùng ID, số và trạng thái. Tất cả lỗi ở phần [kiểm thử bắt buộc](NGHIEM-THU.md#2-ca-bắt-buộc) có hành vi xác định.

### Hợp đồng dữ liệu tối thiểu

| Nhóm | Trường đề xuất | Quy tắc |
|---|---|---|
| Nguồn | `source, market, audience, adapter, scope, run_id, job_id, parser_version` | Tách nền tảng khỏi phương thức đọc. Phạm vi quyền gồm thị trường, tài khoản sở hữu, đối tác hoặc chưa rõ. Không gộp phạm vi chưa rõ vào US. |
| Đối tượng | `entity_kind, external_id, canonical_url, title, creator_key, seller_id, variant_id` | ID chuỗi. Tên tài khoản TikTok là khóa tạm nếu thiếu ID bền vững. Không dùng tiêu đề làm khóa. |
| Quan sát | `observed_at, ingested_at, time_precision, day_utc, published_at, first_seen_at` | Giờ ISO UTC. Kỳ báo cáo có thêm múi giờ, ngày đầu và ngày cuối. Phân biệt ngày đăng, ngày phát hiện, ngày đo và ngày nhập. |
| Chỉ số | `metric, subject, basis, raw_label, exact_value, precision, missing_reason` | Subject là listing, shop hoặc video. Basis là tích lũy, kỳ cố định, cửa sổ trượt hoặc chưa rõ. Precision là nguyên, làm tròn, cận dưới, thiếu hoặc mơ hồ. |
| Giá | `currency, price_minor, price_role` | Lưu cent nếu là USD. Phân biệt giá chào bán, giá từ, giá gốc, giá theo biến thể. Không nhân giá với số sold để suy ra doanh thu. |
| Quan hệ | `listing_id, video_id, relation, evidence_url, confirmed_at, promotion_status` | Link sản phẩm trực tiếp, báo cáo cùng cặp ID, người bán xác nhận, chỉ cùng chủ đề hoặc loại. Trạng thái quảng cáo mặc định chưa xác định. |

## C · Không làm mất dữ liệu sau lần đọc đầu

### C01 · Nhật ký lượt và từng trang — 2–3 giờ, sau A01 và B03

- [x] Thêm migration kế tiếp theo thứ tự hiện có, dự kiến `drizzle/0018_radar_collection.sql`. Không sửa checksum 0017. Kiểm tra [local-d1.mjs](../../scripts/local-d1.mjs) và [build-worker.mjs](../../scripts/build-worker.mjs) vì danh mục migration dùng chung. Chỉ mở luồng thu thập cho local.
- [x] Tạo `radar_runs` và `radar_jobs`. Có run ID, nguồn, tác vụ, phạm vi, chế độ, phiên bản, thời điểm dự kiến/bắt đầu/kết thúc, số thử, trạng thái cuối, số dòng từng bước và mã lỗi. Chỉ ghi `attempted_at` khi thực sự bắt đầu truy cập.
- [x] Dùng trạng thái `queued → running → saved / partial / empty / blocked / failed / cancelled`. Trang chưa mở do lỗi cùng nguồn là `skipped` kèm ID tác vụ gây dừng. Lý do riêng cho đăng nhập, xác minh, quyền, vùng, giới hạn, lỗi mạng, đổi DOM, lỗi ghi và mất tiến trình.

**Xong khi** chặn trang đầu tạo đúng một lần thử và hai trang bỏ qua cùng nguồn. Nguồn còn lại vẫn chạy. Mở lại ứng dụng xem được lịch sử này.

### C02 · Dữ liệu theo ID và giao dịch — 3–5 giờ, sau C01

- [x] Tạo `radar_entities` theo nền tảng, thị trường, phạm vi dữ liệu, loại và ID. Lưu liên hệ nhiều ngành qua bảng quan sát nguồn. Thêm `radar_observations` để giữ lần đo theo đối tượng, job, thời điểm, chỉ số và kỳ. `radar_links` lưu bằng chứng liên hệ. Dùng index theo ID và thời điểm cùng index cho danh sách đến hạn.
- [x] Ghi entity, quan sát, nguồn phát hiện và trạng thái job trong cùng giao dịch. Chống gửi lặp bằng khóa job, số batch và ID. Bản gửi lại khác nội dung cùng khóa báo xung đột. Nhiều lần đọc hợp lệ một ngày giữ dấu vết riêng. Khung ngày chỉ chọn một mốc mới nhất cùng ngữ nghĩa. Khi mốc mới thiếu số, hiển thị mốc cũ riêng.
- [x] Không xóa ID khác vì lượt sau trả ít hàng hơn. Không tạo mốc mới cho lần lỗi. Tách `last_attempt`, `last_success`, `last_observed_at` và ngày gần nhất đủ điều kiện so sánh.

**Xong khi** nhận A+B rồi A+C trong ngày còn đủ ba ID, A có một mốc đại diện. Gửi lại batch không tăng số dòng. Mất điện giữa ghi không tạo trạng thái thành công giả.

### C03 · Dữ liệu cũ, hạn lưu và phục hồi — 2–3 giờ, sau C02

- [x] Tạo backup được kiểm tra trên kho thử qua [local-backup.mjs](../../scripts/local-backup.mjs). Chuyển dữ liệu 0017 theo từng batch có dấu đã xử lý hoặc đọc tương thích, chọn một phương án sau khi so hai kết quả. Không tính hai lần. Giữ nhãn nguồn, thời điểm chính xác và thiếu sót của bản cũ.
- [x] Mốc thủ công trong localStorage chỉ đưa vào khi chọn nhập. Mốc chỉ có ngày giữ độ chính xác ngày, không tự đặt giờ. Mốc YouTube cũ không được gia hạn chỉ vì nhập lại. Xóa theo chính sách từng nguồn cả ở dữ liệu phụ, file tạm và bản sao do ứng dụng quản lý.
- [x] Kiểm tra lại cơ chế khôi phục với mã và schema tương ứng. Khi chạy phiên bản cũ, khôi phục bản trước migration trên bản sao. Không sửa migration đã áp dụng, không ghi đè kho chính trong QA.

**Xong khi** chạy nâng cấp hai lần không nhân bản, khôi phục ra kho khác đọc đúng số ID trước nâng cấp, các phần Planner và Discovery còn nguyên.

## D · Nối đường đọc đã chứng minh

### D01 · Một đường đọc cho mỗi loại trang — 3–5 giờ, sau A02 đạt và B02, C02

- [x] Đặt danh sách tác vụ tại [product-radar.mjs](../../scripts/product-radar.mjs). Đầu vào là mã ngành, loại trang hoặc ID đã xác thực. Server tự dựng URL từ danh sách host và path cho phép. Không nhận URL tùy ý từ web hoặc từ nội dung trang.
- [x] Nếu HTML ban đầu đủ trường, lấy HTTPS không thông tin phiên, đọc bằng trình phân tích HTML và giới hạn phản hồi. Nếu cần DOM, tái sử dụng [scan-tiktok.py](../../scripts/scan-tiktok.py) với hồ sơ riêng hoặc D02 theo kết quả A02. Dùng chung chuẩn đầu ra B03, tránh nhân đôi yêu cầu cùng URL. *(Đã triển khai cả `scripts/radar-http.mjs` và `scripts/scan-tiktok.py` đạt T09–T10 ngoại tuyến; chưa chạy live do G0.)*
- [x] Kiểm tra URL cuối, ngôn ngữ, thị trường, loại trang, ID được yêu cầu, dấu hiệu đăng nhập/xác minh trước khi đọc. Xác nhận thẻ ổn định qua hai lần quan sát DOM liên tiếp trong cùng lần tải, tối đa 12 giây sau khi sẵn sàng. Dùng trạng thái rỗng khi có thông báo rỗng rõ ràng. Có link nhưng không tách được thẻ là lỗi cấu trúc.
- [x] Đường phát hiện dùng trang ngành trước. Đường đo lại dùng PDP hoặc trang video khi đã xác nhận trường và đơn vị tương thích. Nếu trang video chỉ có lượt thích, không thay thế lượt xem. Nếu chỉ trang kết quả có lượt xem thì đánh dấu nguồn chỉ hỗ trợ đo lại khi tìm thấy trên danh sách.

**Xong khi** một lệnh qua một nguồn được phép ghi được kết quả thực, kèm số thẻ trước/sau lọc và nguyên nhân thiếu trường. Chạy lại trên mẫu đúng khu vực và mẫu sai khu vực. *(Đã đạt kiểm thử ngoại tuyến; mở chạy thật sau khi có quyền nguồn G0.)*

### D02 · Tùy chọn Chrome một lần bấm — 5–8 giờ, chỉ khi A02 chứng minh cần

- [x] Giữ luồng nhấn icon hiện hữu ở [capture.mjs](../../extensions/onelab-social/capture.mjs). Bổ sung cầu nối chỉ trên Discovery local, worker điều phối và quyền host theo lựa chọn cho đúng hai host cần dùng. Hỏi quyền bằng nút trong giao diện tiện ích. Không yêu cầu quyền toàn bộ website, đọc cookie, lịch sử hoặc debugger.
- [x] OneLab xác thực yêu cầu như [preview-worker.mjs](../../scripts/preview-worker.mjs) hiện tại, gồm phiên local, origin, đúng workspace và POST. Một lần bấm tạo run. Tiện ích chỉ nhận job thuộc run đó, có hạn và ràng buộc với tab khởi tạo. Kiểm tra lại host, đường dẫn, tham số, thị trường ở cả hai phía. Không đưa token hoặc dữ liệu thẻ vào DOM công khai.
- [x] Dùng một tab do tiện ích tạo, tuần tự từng trang. Khi cần người dùng xác minh, tạm dừng tối đa 120 giây, cho phép hủy, không tự xử lý thử thách. Không đọc hoặc đóng tab khác. Nếu người dùng điều hướng sang trang khác thì trả quyền điều khiển và dừng job.
- [x] Lưu tiến độ tối thiểu ở server để chịu được worker bị tắt. Thu hồi quyền, đóng Discovery, mất kết nối, đổi workspace, mở hai cửa sổ hoặc hủy phải chặn ghi muộn. Không mở tab tự động hằng ngày nếu chưa bật lựa chọn riêng.

**Xong khi** Chromium thử với tiện ích thật và trang mô phỏng đi hết ba ngành chỉ bằng một lần bấm, không ảnh hưởng tiện ích Planner. Thử lại trên nguồn thật được phép mới nhận trạng thái chạy thật. Khi Chrome tắt, hiển thị chờ trình duyệt thay vì báo đã quét. *(Đã đạt T14, T15 ngoại tuyến & kiểm tra nạp thật cùng `onelab-planner`; chưa gắn trạng thái chạy thật do G0.)*

## F · Dự phòng có thể làm ngay khi nhánh trang bị chặn

### F01 · Đánh giá một mẫu xuất thật — 1–2 giờ, sau A01

- [ ] Kiểm tra quyền dùng báo cáo Affiliate Analytics, Video Analytics hoặc tệp catalog do đối tác cung cấp. Xác định ai tạo file, có lịch cấp file tự động hay phải tải tay, cấp dữ liệu từng listing hay chỉ tổng của shop. Thiếu mẫu thì ghi thiếu mẫu và chỉ làm đặc tả kiểm thử. *(Đã kiểm kê: `no_sample_available` — đã lập đặc tả kiểm thử tại mục 3 báo cáo.)*
- [ ] Với tệp được phép, lập bảng ánh xạ header gốc sang B03. Đối chiếu bằng mắt ít nhất năm dòng, kiểm ID dài, đơn vị, kỳ tích lũy hoặc theo khoảng, múi giờ, tiền tệ, chỉ số hoàn trả, quyền lưu. Loại file chứa dữ liệu khách hàng không cần dùng. *(Chờ mẫu tệp thật.)*

**Xong khi** có một bảng ánh xạ thật và kết luận trường nào dùng được. Chỉ chọn F02 nếu có ID ổn định và nội dung hữu ích. Danh sách sản phẩm không có số liệu vẫn dùng để khám phá với nhãn catalog.

### F02 · Tự nhận báo cáo local — 2–4 giờ, sau F01 đạt và C02

- [x] Chỉ theo dõi thư mục chuyên biệt do người dùng chọn. Chờ ghi xong, kiểm tra loại file, kích thước, số dòng, encoding, header và hash. Giữ nguyên ID chuỗi. Từ chối ID đã bị Excel làm tròn. Không chạy macro, công thức hoặc tải link ngoài. *(Triển khai tại `scripts/radar-import.mjs`, đạt T22–T23 ngoại tuyến; chờ tệp thật F01 để nghiệm thu thực tế.)*
- [x] Nhập vào kho tạm, kiểm tra tổng, ghi giao dịch duy nhất theo nguồn, tài khoản, tệp, kỳ và ID. File trùng bỏ qua. File chỉnh số cùng kỳ ghi phiên bản mới, không cộng dồn. Tệp sai trả mã lỗi và số dòng. Không di chuyển hoặc xóa tệp gốc.
- [x] Tách `report_period` khỏi `observed_at`. Hai báo cáo bảy ngày chồng nhau không tạo được chênh lệch một ngày. Hiện thời điểm nhận file gần nhất và nhãn thủ công hay tự động.

**Xong khi** nhận tệp thật một lần, nhập lại không đổi, file sai không ghi dở. Dữ liệu tài khoản riêng không tăng tỷ lệ bao phủ thị trường.

## E · Đo lặp, giới hạn và hiển thị

### E01 · Danh sách ID cố định — 2–3 giờ, sau C02 và có mẫu D01 hoặc F02

- [x] Đóng băng nhóm thử D0 trước khi biết kết quả D1, lưu lý do chọn và thứ tự. Ưu tiên 10 listing, trong đó ít nhất 5 nhãn nguyên, và 5 video. Giữ cả mẫu viết tắt, không tráo ID thất bại bằng ID mới. *(Đã triển khai `freezeCohort` & `radar_watchlist`, đạt T16; chờ D0 thật.)*
- [x] Mỗi ngày đi qua trang ngành, khử trùng rồi đọc lại các ID còn thiếu bằng đường được phép đã kiểm chứng. Dùng lại số vừa đọc nếu đúng phạm vi và cùng nghĩa. Lưu `seen_again`, `out_of_results`, `unavailable`, `region_mismatch` hoặc `identity_changed`. Chỉ kết luận gỡ hàng nếu nguồn xác nhận.
- [x] Giữ hai danh sách riêng cho ứng viên mới và nhóm đang theo dõi. Hết ngân sách thì hoãn và ghi nguyên nhân. Không tự bỏ ID khỏi mẫu nghiệm thu. Theo dõi sản phẩm mới yêu cầu ghi nhóm mới.

**Xong khi** sản phẩm mất khỏi trang ngành vẫn có lịch sử, lịch kiểm lại và lý do nếu không có mốc mới. Bằng chứng cũ không được đánh dấu là vừa đo.

### E02 · Điều phối và giới hạn — 2–4 giờ, sau C01, D01 và E01

- [x] Tận dụng khóa SQLite trong [product-radar.mjs](../../scripts/product-radar.mjs). Một lượt đang chạy, một tab, một tác vụ tại một thời điểm. Chỉ ghi nếu còn quyền sở hữu khóa. Job quá hạn hoặc phản hồi từ run cũ không được ghi. Giới hạn chờ phải khớp thời hạn khóa 8 phút hiện có, hoặc gia hạn có kiểm soát khi vẫn còn tiến độ.
- [x] Tách ngày đã thử khỏi ngày lưu thành công theo nguồn. Lịch thử đề xuất 06 giờ UTC mỗi ngày khi ứng dụng mở. Nếu mở muộn, thực hiện tối đa một lượt tới hạn trong ngày và ghi khoảng trống ngày trước. Chưa thêm dịch vụ nền Windows.
- [x] Ngân sách thử sau khi đủ quyền là tối đa 6 trang phát hiện và 15 lượt đọc lại mỗi ngày cho cả hai nguồn, tính cả lần thử lại. Mọi hạn mức thấp hơn của nguồn được ưu tiên. Đây là trần trang của OneLab, không đại diện cho tổng HTTP do trình duyệt tạo. Ghi số lần dùng thật.
- [x] Chỉ thử lại một lần khi timeout mạng hoặc lỗi tạm thời 5xx trong ngân sách. Với 429 tôn trọng thời gian chờ và dừng nguồn. Với 401, 403, yêu cầu xác minh, sai vùng hoặc mất quyền, không chạy vòng lặp. Nguồn khác tiếp tục. Không tự bật dịch vụ tính phí.

**Xong khi** hai tiến trình không ghi trùng, khởi động lại phục hồi đúng, hủy chặn ghi tiếp và thống kê đủ số trang thực sự đã thử.

### E03 · Chỉ so số liệu tương thích — 3–4 giờ, sau C02

- [x] Giữ giá trị thiếu là null từ server đến giao diện. Tách “Một mốc”, “Chưa đo được”, “Không đổi”, “Bộ đếm giảm”, “Khác kỳ”, “Mốc cũ”. Số viết tắt hoặc có dấu cộng vẫn hiển thị nguyên văn. Không đổi `2.1K` thành 2.100.
- [x] Chỉ tính mức thay đổi bộ đếm khi cùng nguồn, đối tượng, ID, thị trường, đơn vị, phạm vi, nghĩa chỉ số và đủ độ chính xác. Số có kỳ không rõ chỉ hiển thị như nhãn quan sát. Chỉ gọi là số đơn khi báo cáo thực nêu đúng đơn vị đó.
- [x] Chỉ so trên ngày khác nhau và dùng thời gian thực. Cửa sổ ngày thử 18–30 giờ. Mất một ngày thì chỉ nêu chênh lệch hai đầu có ghi khoảng cách và thiếu mốc nếu đủ điều kiện. Tạm ẩn nhãn tăng nhanh ở P0. Chưa tạo điểm tổng hợp dựa trên lượt xem.
- [x] Liên hệ cùng keyword giữ trạng thái theo chủ đề. Chỉ gắn đúng listing khi có link đích cùng ID, cặp ID từ báo cáo hợp lệ hoặc xác nhận có chứng cứ của người bán. Phân biệt listing và biến thể. Chưa biết quảng cáo thì không gọi organic. Rà soát riêng chính sách tổng hợp, chỉ số và lưu trữ YouTube trước khi tính hoặc hiển thị chỉ số phát sinh.

**Xong khi** mọi ca thiếu, đổi đơn vị, giảm, trùng, ngày khuyết và cùng keyword khác SKU trong biên bản đều đạt. Video không tự tạo bằng chứng đã bán.

### E04 · Trạng thái tối thiểu ở Discovery — 2–3 giờ, sau C01 và E03

- [x] Sửa [product-radar.js](../../product-radar.js), [discovery.html](../../discovery.html) và [discovery.css](../../discovery.css). Hiển thị trạng thái từng nguồn kèm lần thử, lần lưu thành công, số ID mới, số đọc lại trên tổng đến hạn, số đo được và nguyên nhân thiếu. Tách dữ liệu thủ công, dữ liệu cũ và lượt hiện tại.
- [x] Một nút bắt đầu, một nút dừng, lựa chọn lịch và chỉ dẫn theo đúng lỗi. Khi máy chưa có tiện ích hoặc thiếu quyền, nói rõ điều kiện ở đúng nguồn. Không đưa người dùng vào bước sao chép cURL. Lưu Chrome thành công không xóa dấu vết lỗi của Python.
- [x] Mở một sản phẩm xem link, nguồn, mốc, độ chính xác, quan hệ video và trạng thái xác minh. Giữ luồng sang Discovery và Google US hiện có. Chỉ hiển thị bằng chứng, chưa thiết kế lại phần còn lại.

**Xong khi** mở lại trình duyệt vẫn đối chiếu được cùng số ID trong SQLite, không có nhãn “0 bán” do mất nguồn. Thiếu một nguồn vẫn dùng được nguồn kia.

## G · Quyết định vận hành

### G01 · Kiểm tra hồi quy và phục hồi — 2–3 giờ, sau các nhánh được chọn

- [x] Chạy test Node, QA Chromium có mạng giả lập, thử đổi workspace, tắt worker, sai origin, nhập lặp, nâng cấp và khôi phục. Kiểm tra cài đặt cũ của tiện ích. Nếu thêm file giao diện thì cập nhật danh sách build và kiểm thử file tĩnh. *(306/306 Node test, 7/7 `qa-radar-cards.py`, 4/4 `qa-radar-p0.py`, `qa-local-workspace.py` PASS.)*
- [x] Thử tắt từng nguồn bằng cấu hình. Khi parser sai đối tượng, cách ly các lần đọc theo phiên bản, tính lại từ bản hợp lệ và bỏ dữ liệu lỗi khỏi quyết định. Không xóa cơ sở dữ liệu để xử lý lỗi.

**Xong khi** có kết quả từng ca, không hỏng Planner hay Discovery và đã phục hồi thành công trên kho thử.

### G02 · Thử thật D0, D1, D2 — 2–3 giờ thao tác, bắt đầu ngay sau lần lưu đúng đầu tiên

- [ ] Ghi mẫu D0 và nguồn. Đo lại cùng ID, thời điểm, thị trường trong hai ngày kế tiếp theo [biên bản](NGHIEM-THU.md). Trước khi có lịch tự động có thể kích hoạt lệnh bằng tay để kiểm đường dữ liệu. Ghi rõ số thao tác.
- [ ] Nếu đổi parser hoặc cách hiểu chỉ số, ghi phiên bản và kiểm lại tính tương thích trước khi so. Nếu không chứng minh được tương thích, bắt đầu chuỗi mới.

**Xong khi** có ba ngày quan sát thật hoặc báo cáo lý do thất bại. Chỉ khi đạt mới mở đủ ba ngành trong bài thử vận hành.

### G03 · Bảy ngày vận hành — 1–2 giờ tổng hợp, sau G01 và G02 đạt

- [ ] Chạy bảy ngày lịch tính từ ngày mở đủ ba ngành. Không loại ngày lỗi khỏi mẫu. Theo dõi số thao tác, chi phí, nguồn bị chặn, độ mới, độ đúng, tỷ lệ tìm lại và lý do mất ID.
- [ ] Đóng biên bản riêng Shop, TikTok Video, tệp sở hữu và YouTube. Trạng thái cho từng nguồn là đạt, chỉ tìm được, cần hỗ trợ, thiếu quyền hoặc không đạt. Ghi bằng chứng và đề xuất tiếp tục hay dừng.

**Xong khi** các tỷ lệ có tử số, mẫu số, phiên bản và bằng chứng theo [cổng nghiệm thu](NGHIEM-THU.md#4-cổng-nghiệm-thu). Việc có báo cáo không tự động đồng nghĩa P0 đạt.

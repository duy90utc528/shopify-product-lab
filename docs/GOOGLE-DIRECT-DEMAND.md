# Đọc tín hiệu Google Mỹ trực tiếp trong OneLab

**Discovery → Chạy Radar → Kiểm nhu cầu Google US → Đọc trực tiếp từ Google Mỹ.** Cũng dùng được khi mình tự nhập cụm từ trong mục đối chiếu. App tự gọi hai nguồn, hiển thị từng kết quả riêng. Không cần Dot đọc và dán lại kết quả, không dùng gói dữ liệu trả phí. Không mở quảng cáo.

## Tra ý tưởng với phiên Keyword Planner trên máy cá nhân

### Kết nối bằng tiện ích Chrome hoặc Edge

1. Mở `chrome://extensions/` trên Chrome hoặc `edge://extensions/` trên Edge. Bật **Chế độ dành cho nhà phát triển**, chọn **Tải tiện ích đã giải nén** và chọn thư mục `extensions/onelab-planner` trong OneLab.
2. Mở lại trang chủ OneLab tại cổng mặc định 4174 và bấm **Kết nối Google Ads**. Nếu Google yêu cầu, hoàn tất đăng nhập hoặc chọn tài khoản trong tab vừa mở.
3. Tiện ích tự mở **Discover new keywords**, tra thử `desk organizer` và chuyển về OneLab khi lưu được phiên. OneLab đặt phạm vi Hoa Kỳ, tiếng Anh và Google Search cho các lượt tra của app. Nếu tiện ích không tìm thấy ô tra, chạy một lượt **Khám phá từ khóa mới** trong tab Google vừa mở.

Tiện ích đọc request Batch khớp trong đúng tab vừa mở, trong tối đa 10 phút. Phiên chuyển thẳng về OneLab trên máy và dùng lại được tới khi Google hết hạn hoặc từ chối. Đóng tab Google trước khi lưu sẽ hủy lượt kết nối. Khi cập nhật từ bản tiện ích cũ, bấm nút tải lại ở thẻ tiện ích trong Chrome hoặc Edge, rồi tải lại OneLab.

**Lượt tra gần đây trong tab** giữ tối đa sáu báo cáo trên trang chính. Chọn báo cáo để xem lại sau khi tải trang hoặc chuyển sang Keyword Lab hay Discovery. Các thao tác mở lại dùng dữ liệu đã đọc và không phát sinh lượt tra. Dùng **Xóa lịch sử trong tab** để bỏ các báo cáo đã giữ.

Để giữ một lượt tra sau khi đóng tab, bấm **Lưu vào thư viện** ở kết quả đang xem. **Thư viện Keyword Planner** giữ tối đa 40 báo cáo của workspace, kể cả báo cáo nhập từ Batch Response. Chọn báo cáo rồi bấm **Mở báo cáo** để đưa lại vào lượt gần đây trong tab và tiếp tục dùng trong Keyword Lab, Discovery hoặc hồ sơ cơ hội. Dùng **Xóa khỏi thư viện** để bỏ bản đã lưu trong workspace. Nếu thư viện đã đủ 40 báo cáo, OneLab chờ anh chọn bản cần bỏ.

Nút **Tìm báo cáo đã lưu** dùng cụm đang nhập để lọc thư viện. OneLab tìm cả từ khóa gốc lẫn các cụm gợi ý bên trong báo cáo. Nếu tìm đúng một cụm gợi ý, **Mở báo cáo** đi thẳng tới số liệu của cụm đó. Việc tìm trong thư viện dùng dữ liệu đã lưu và vẫn hoạt động khi phiên tra Google Ads cần xác minh lại.

Dùng **Tải thư viện JSON** để mang các báo cáo đã lưu sang workspace khác. Tệp gồm dữ liệu đã chuẩn hóa như cụm từ, ngày đọc gốc, kỳ đo và chuỗi tháng. Ở workspace nhận, bấm **Nhập thư viện JSON** rồi xem số báo cáo trước khi xác nhận. Bản trùng dùng dữ liệu đã lưu. Nếu vượt giới hạn 40, OneLab giữ nguyên thư viện và báo thiếu chỗ cho cả tệp.

Trong thư viện, chọn một báo cáo rồi mở **Đối chiếu hai báo cáo theo tháng** để chọn lượt thứ hai của cùng từ khóa gốc. Khi có nhiều cụm cùng xuất hiện và có ít nhất một tháng có số ở cả hai lượt, dùng **Cụm từ đối chiếu** để chuyển giữa các cụm. Từ khóa gốc được chọn trước nếu đủ số. Bảng dùng lượt đọc sớm hơn ở cột A và lượt muộn hơn ở cột B, giữ nguyên số 0 và để dấu — ở tháng thiếu dữ liệu. Bấm **Mở bảng trong Keyword Lab** để tải CSV của đúng cụm và hai lượt đang xem. Với báo cáo nhập từ Batch Response, hãy chọn hai ngày đọc khác nhau để xác định thứ tự.

Trong hồ sơ cơ hội đã lưu, bấm **Tìm báo cáo khớp trong thư viện** dưới ghi nhận Keyword Planner. OneLab đối chiếu từ khóa gốc, cụm được chọn, ngày đọc, kỳ đo, volume, chuỗi tháng và nguồn. Nếu nhiều báo cáo cùng khớp, anh có thể xem từng lượt. Báo cáo mở trong Keyword Lab với cụm của hồ sơ được chọn sẵn.

**So với lượt tra trước** mở báo cáo hiện tại và lượt gần nhất của cùng từ khóa gốc có ít nhất một tháng cùng có số cho cụm anh đang xem. Có thể chọn cụm gợi ý trong **Cụm trong báo cáo** trước khi so. Keyword Lab mở sẵn bảng đối chiếu với lượt cũ ở cột A và lượt mới ở cột B. Có thể lưu cả hai báo cáo thành một phiên JSON.

Trên trang chính, **Tải báo cáo CSV** xuất tất cả cụm trong báo cáo đang mở. Mỗi dòng giữ từ khóa gốc, loại trùng khớp, volume trung bình, mã cạnh tranh, phạm vi, ngày đọc, kỳ đo và nguồn. Các cột tháng dùng dữ liệu có trong báo cáo. Số 0 được giữ nguyên, ô trống là thiếu số. Thao tác tải dùng báo cáo đang có trong OneLab.

Chọn **Tải bảng tháng CSV** để mở bảng đang xem trong ứng dụng bảng tính. Tệp giữ cụm từ, nguồn, ngày đọc UTC, kỳ đo và dấu nguồn Batch Response của từng báo cáo. Ô trống biểu thị tháng thiếu số. Cột chênh lệch có giá trị khi cùng cụm và cả hai báo cáo có số của tháng đó.

Trên trang chính OneLab, dùng **Kiểm tra từ khóa trên Google Ads** để xem mức tìm kiếm của cụm trùng khớp, gợi ý liên quan và kỳ báo cáo. OneLab chỉ gửi từ khóa khi anh bấm **Tra Google Ads**. Mở kết quả trong **Keyword Lab** hoặc sàng lọc trong **Discovery** để dùng lại báo cáo vừa nhận. Nếu nguồn chưa sẵn sàng, mở **Cấu hình trong Keyword Lab** ngay từ trang chính.

Mở **Cụm trong báo cáo** để xem và chọn một trong tối đa mười cụm Google trả về. Bảng đọc riêng số 0 và tháng thiếu dữ liệu của cụm đang chọn. Keyword Lab đánh dấu cụm đang xem. Discovery mở ứng viên tương ứng hoặc hiện lý do cụm bị loại. Dùng **Mở hồ sơ nháp cho cụm đã chọn** để đưa cụm đó vào hồ sơ cùng từ khóa gốc, kỳ đo, chuỗi tháng và dấu nguồn.

Trong Discovery → **Đối chiếu một từ khóa với Google**, nhập cụm từ rồi bấm **Tra ý tưởng từ Keyword Planner**. OneLab gửi một HTTPS `POST` đến `/ga/_/AwKeywordPlanner/_/rpc/BatchService/Batch` với Hoa Kỳ, English và Google Search. App đọc tối đa 10 dòng cùng kỳ đo Google trả về. Mức volume có thể là giá trị đại diện cho một khoảng. Trường cạnh tranh hiển thị theo mã trong phản hồi.

Trong **Keyword Lab**, nếu `Batch` trả chuỗi theo tháng khớp kỳ báo cáo, mở **Xem tháng** ngay trên dòng từ khóa để đọc các mốc. Phiên JSON giữ chuỗi theo tháng. OneLab chỉ so ba tháng cuối với ba tháng trước khi có đủ sáu tháng liền nhau và mức nền đủ đọc. Tháng thiếu số giữ dấu —, tháng có giá trị 0 giữ nguyên 0.

Từ báo cáo ý tưởng Planner đang xem trong **Keyword Lab**, bấm **Sàng lọc báo cáo trong Discovery** để mở tab sàng lọc với toàn bộ dòng của báo cáo. Khi anh đánh dấu đúng một dòng trong báo cáo, Discovery mở phần kiểm chứng của ứng viên khớp với dòng đó. Báo cáo mở lại từ phiên JSON cũng dùng được. OneLab dùng lại ngày đọc, kỳ đo, volume và chuỗi tháng đã lưu.

Đánh dấu hai dòng Google Keyword Planner có dữ liệu tháng, rồi mở **So sánh lượt tìm theo tháng**. Hai bộ chọn cho phép đối chiếu các cụm khác nhau hoặc cùng một cụm từ hai báo cáo. Thanh trong bảng dùng cùng thang đo. OneLab tính trung bình khi có ít nhất ba tháng đã kết thúc có số ở cả hai dòng và giữ nguyên số 0. Tỷ lệ thay đổi dùng chung sáu tháng liền nhau cuối kỳ giao nhau. Mỗi dòng chỉ hiện tỷ lệ khi mức nền ba tháng đầu đạt ít nhất 10 lượt/tháng. Bảng ghi rõ khi báo cáo lịch sử gộp biến thể gần.

Bật **Tự lưu phiên trong tab** để giữ báo cáo, bộ lọc và các từ khóa đã chọn trong bộ nhớ phiên của trình duyệt. Phiên cũng giữ vị trí dòng A/B và trạng thái mở của bảng so sánh theo tháng. Sau khi tải lại hoặc quay về Keyword Lab trong cùng tab, bấm **Mở bản lưu trong tab** để tiếp tục. Bản lưu dùng cùng định dạng với tệp phiên JSON, nên không kèm video YouTube hoặc phiên đăng nhập Google. Dùng **Lưu phiên JSON** nếu cần mở ở tab hoặc máy khác.

Chọn một dòng rồi bấm **Mở hồ sơ nháp trong tab mới** để mang theo cụm đã tra, cụm được chọn, ngày đọc, kỳ đo và ước tính. Trong **Keyword Lab**, nút **Mở hồ sơ nháp** nằm ngay trên từng dòng gợi ý từ Google Ads, kể cả khi mở lại báo cáo từ tệp phiên JSON. Kết quả gốc vẫn mở để đối chiếu các cụm khác. **Ghi nhận Keyword Planner** trong hồ sơ giữ cả chuỗi tháng của dòng đã chọn và đưa chuỗi này vào tệp tóm tắt quyết định. Khi mở Marketing Lab từ hồ sơ, số liệu vẫn đi với cụm gốc để tham chiếu nội bộ, kể cả khi anh đổi từ khóa đang nghiên cứu.

Nếu từ khóa trùng với hồ sơ đang theo dõi, **Hồ sơ đã lưu cùng từ khóa** mở phần đối chiếu ngày đọc, kỳ đo và volume. Chọn **Dùng lượt tra mới** rồi lưu để cập nhật ghi nhận trong hồ sơ đó. Báo cáo cũ hơn hoặc thuộc cụm khác chỉ dùng để xem đối chiếu. Bạn vẫn có thể làm tiếp trên bản nháp mới.

Khi lưu lượt tra thay thế hoặc lưu sau khi bỏ ghi nhận, hồ sơ giữ lượt tra trước đó dưới **Lịch sử Keyword Planner**. Mỗi hồ sơ lưu tối đa 12 lượt cũ, gồm ngày đọc, kỳ đo, volume và chuỗi tháng nếu có. Tệp tóm tắt JSON chứa lịch sử đã lưu của hồ sơ.

Trong **Đối chiếu hai lượt đọc đã lưu**, chọn hai ghi nhận của cùng từ khóa. Bảng chỉ ghép những tháng nằm trong cả hai chuỗi và tính chênh lệch khi cả hai đều có số. Dấu — là thiếu số, còn 0 là số được báo cáo. Cột **B trừ A** cho thấy ước tính của cùng tháng thay đổi giữa hai lần đọc.

Khi tạo SKU từ hồ sơ, OneLab mang theo ghi nhận Keyword Planner và phiên bản gốc của ghi nhận đó. Trên SKU đã liên kết, mở **Tìm sản phẩm → Hồ sơ cơ hội → Đối chiếu Keyword Planner** để xem số đang lưu cạnh bản mới nhất. Chọn **Lưu ghi nhận** để áp dụng vào SKU. Số liệu được giữ làm tham chiếu nghiên cứu, ngoài các điều kiện kiểm chứng giao dịch và sàng lọc.

Trong **Bàn điều hành → Hồ sơ cơ hội**, OneLab nhắc đối chiếu khi hồ sơ gốc có ghi nhận Planner mới hoặc đã bỏ ghi nhận. Chọn **Đối chiếu Planner** để mở đúng SKU và xem trước thay đổi. Nút **Làm mới** đọc lại các hồ sơ đã lưu.

Để bật nút tra trên máy cá nhân, mở Google Ads → Keyword Planner → **Discover new keywords**. Chọn Hoa Kỳ, English và Google, rồi tra thử một cụm từ. Trong Network, chọn request `Batch` có kết quả từ khóa và dùng **Copy as cURL (cmd)**. Dán vào một tệp văn bản riêng trên máy. Tệp chứa phiên đăng nhập Google. Dùng một bản mới nếu phiên cũ đã chia sẻ hoặc đã đăng xuất.

Trong thư mục OneLab, chạy lệnh sau để kiểm tra và cài tệp. Sửa đường dẫn cho khớp với tệp vừa lưu.

```powershell
npm run install-planner -- "C:\duong-dan-rieng\google-ads-batch.txt"
```

Lệnh lưu tệp thành `planner-capture.txt` trong thư mục dữ liệu đang cấu hình, mặc định là `%USERPROFILE%\.onelab` trên Windows. Khi muốn thay tệp đã cài, thêm `--replace` vào cuối lệnh. OneLab kiểm tra tệp mới trước khi thay tệp cũ. Lệnh chỉ đọc và ghi trên máy. Nếu dùng `ONELAB_PLANNER_CURL_FILE` hoặc `ONELAB_LOCAL_DATA_DIR`, chạy lệnh trong cùng môi trường cấu hình với OneLab.

OneLab đọc cả **Copy as cURL (cmd)** và **Copy as cURL (bash)**. Chạy `npm run check-planner -- "C:\duong-dan-rieng\planner-capture.txt"` để kiểm tra tệp cục bộ. Kết quả phân biệt request đúng, sai phạm vi, nhầm nội dung Response và nhiều lệnh cURL trong cùng tệp. Lệnh chỉ in trạng thái đọc tệp và không gửi yêu cầu tới Google.

```powershell
$env:ONELAB_PLANNER_CURL_FILE = 'C:\duong-dan-rieng\planner-capture.txt'
npm run local
```

Mở liên kết phiên hiện trong terminal rồi vào **Keyword Lab**. **Kiểm tra lại cấu hình** hiển thị trạng thái hiện tại. Sau khi lưu hoặc thay tệp, bấm **Nạp lại tệp phiên Google** để OneLab đọc lại đường dẫn đã cấu hình. Từ khóa đang nhập, báo cáo và các dòng đã chọn vẫn có thể dùng trên tab đó. Bấm **Tra cứu** khi muốn gửi một từ khóa sang Google và kiểm chứng phiên mới. Lệnh `r` trong cửa sổ OneLab cũng có thể nạp lại tệp. OneLab giữ dữ liệu phiên Google trong bộ nhớ tiến trình.

Trên bản chạy cục bộ, nút **Nạp lại tệp phiên Google** cũng có ngay tại trang chính. Bấm **Tra Google Ads** sau khi nạp để kiểm chứng phiên mới. Nếu Batch trả mã RPC 16 bên trong HTTP 200, OneLab ghi nhận phiên bị từ chối và yêu cầu tệp phiên mới. [Mã RPC `UNAUTHENTICATED` của Google](https://docs.cloud.google.com/php/docs/reference/common-protos/latest/Rpc.Code.html)

**Kiểm tra cấu hình** đọc trạng thái trong OneLab. Trang chính, Keyword Lab và Discovery hiển thị thời điểm UTC gần nhất Google trả kết quả hoặc từ chối phiên đang nạp. Phiên mới chỉ có thời điểm này sau một lượt tra. Lỗi tạm thời và lượt bị chặn theo hạn mức vẫn giữ thời điểm xác minh trước đó.

Nếu Google từ chối phiên trên bản chạy cục bộ, OneLab ghi nhớ trạng thái trong tiến trình đang chạy. Nạp lại cùng tệp chỉ cập nhật hiển thị và lượt tra tiếp theo bị chặn trước khi gọi Google hoặc tính vào hạn mức OneLab. Dùng tệp phiên mới và bấm **Tra cứu** một lần khi muốn xác nhận. Discovery đọc cùng trạng thái khi kiểm tra lại nguồn.

OneLab phân biệt giới hạn lượt tra, quá thời gian chờ và lỗi dịch vụ trong phản hồi Batch. Nếu bảng từ khóa trả về thành công và chỉ biểu đồ gặp lỗi tạm thời, OneLab vẫn hiển thị volume của bảng. Dữ liệu theo tháng trong trường hợp này dùng mốc tháng có ngay trong bảng. [Các mã trạng thái RPC của Google](https://docs.cloud.google.com/php/docs/reference/common-protos/latest/Rpc.Code.html)

Trang chính và Keyword Lab hiển thị khi nào có thể tra lượt tiếp theo theo hạn mức OneLab đang dùng. Trong lúc chờ, anh vẫn có thể mở, tải hoặc đối chiếu báo cáo đã đọc. Nút tra được mở lại khi hết thời gian chờ và lượt tra chỉ bắt đầu sau khi anh bấm.

Trong Discovery, **Kiểm tra kế hoạch trước khi gọi nguồn** và **Đối chiếu một từ khóa với Google** dùng cùng thời gian chờ cho Keyword Planner. Nếu Planner đang được chọn trong kế hoạch, anh có thể chờ hoặc bỏ chọn nguồn này rồi xác nhận lại các nguồn muốn chạy. Trạng thái chờ giữ nguyên lựa chọn của anh và các báo cáo đã đọc.

Trên Worker riêng, cấu hình là secret `GOOGLE_PLANNER_WEB_SESSION`, dạng JSON với `url`, `form`, `cookie`, `xsrf`, `buildVersion` từ cùng một request `Batch` và `RESEARCH_OWNER_EMAIL` của chủ Site. Áp dụng migration `0008_google_planner_web_limits.sql` trước khi bật. Giữ tệp và secret trong môi trường riêng, tránh đưa vào Git, chat hay giao diện.

## Đọc lại Batch Response

Trên trang chính, mở **Đọc báo cáo Batch Response đã có**. Trong DevTools, chọn request **Batch** đã trả gợi ý rồi sao chép nội dung tab **Response**. Dán vào ô hoặc chọn tệp đã lưu, nhập cụm gốc và ngày lấy báo cáo UTC, xác nhận phạm vi rồi bấm **Đọc báo cáo trên máy**. OneLab đọc nội dung tại chỗ và chỉ giữ kết quả đã chuẩn hóa trong lịch sử của tab. Ngày gốc vẫn đi cùng kết quả khi mở Keyword Lab, Discovery hoặc hồ sơ nháp. Nếu hai kết quả cùng ngày và một kết quả nhập từ Batch Response, OneLab giữ cả hai và hiển thị ngày đọc của từng bản.

Trong **Keyword Lab → Nhập dữ liệu bạn đã xuất**, chọn **Google Ads Keyword Planner · Batch Response**. Dán nội dung Response hoặc chọn tệp, nhập từ khóa gốc và ngày đọc UTC, rồi xác nhận lượt tra dùng Hoa Kỳ, tiếng Anh và Google Search. Anh có thể đối chiếu số theo tháng và lưu phiên JSON để mở lại.

Dấu nguồn này đi cùng kết quả khi chuyển sang Discovery, hồ sơ cơ hội, Marketing Lab và SKU. Khi mở lại phiên Keyword Lab cũ có ghi chú tệp Batch, OneLab khôi phục dấu nguồn từ ghi chú đã lưu.

## Hai nguồn, hai nhiệm vụ
- [Trending Now US](https://trends.google.com/trending?geo=US): app đọc [RSS Google công bố](https://support.google.com/trends/answer/3076011?hl=en), với quốc gia khóa là US. Từ khóa riêng của anh không được gửi đi ở nhánh RSS; Worker đối chiếu trùng tiêu đề tại chỗ. Không có cụm trên bảng không có nghĩa là không có người tìm. Không lấy tổng lượt chủ đề đang nóng làm volume từng cụm. Đây không phải biểu đồ Explore theo từ khóa, không có đà tăng lịch sử, và không gắn nhãn winning.
- [Keyword Planner / Google Ads historical metrics](https://developers.google.com/google-ads/api/docs/keyword-planning/generate-historical-metrics): kết nối Google chính thức (REST v26), chỉ đọc Google Search, US và tiếng Anh. Dữ liệu có thể gồm biến thể gần; thiếu báo cáo khác với số 0. Chưa có quyền trên OneLab nên chưa có báo cáo live. Không gọi API tạo/chỉnh chiến dịch, không lấy tài khoản/hóa đơn, không gửi khóa vào giao diện.
- Google Trends Explore theo từng từ khóa vẫn nhập CSV. [Google Trends API](https://developers.google.com/search/apis/trends) đang early access; không dùng endpoint nội bộ để thay.

## Bật riêng phần Keyword Planner
Quản trị viên bật Google Ads API trong Google Cloud project chứa OAuth client. Để đọc lịch sử từ khóa của tài khoản production, project cần quyền Basic hoặc Standard cho tính năng nghiên cứu từ khóa; Explorer không dùng được KeywordPlanIdeaService. Xem [cấp quyền và mục đích được phép](https://developers.google.com/google-ads/api/docs/api-policy/access-levels). Developer token đã ngừng từ 09/09/2026; OneLab không lấy hoặc gửi header này. Xem [thay đổi chính thức của Google](https://developers.google.com/google-ads/api/docs/api-policy/developer-token). Sau khi có quyền project, cấp OAuth cho đúng tài khoản Ads theo [hướng dẫn Google](https://developers.google.com/google-ads/api/docs/oauth/single-user-authentication). OAuth scope `adwords` do Google cung cấp rộng hơn thao tác OneLab sử dụng, vì vậy chỉ cấp cho tài khoản phù hợp. Không gửi token, client secret hoặc mã đăng nhập qua chat hay GitHub. Cấu hình bí mật phía máy chủ:
- `RESEARCH_OWNER_EMAIL` khớp email cổng OneLab.
- `GOOGLE_ADS_CUSTOMER_ID` 10 chữ số; thêm `GOOGLE_ADS_LOGIN_CUSTOMER_ID` nếu quyền được cấp qua tài khoản quản lý.
- `GOOGLE_ADS_CLIENT_ID`, `GOOGLE_ADS_CLIENT_SECRET`, `GOOGLE_ADS_REFRESH_TOKEN`.

Cờ cấu hình chỉ xác nhận có đủ thông tin để thử gọi, không xác nhận Google đã duyệt project. Một lần bấm mới gọi API; hai nguồn dùng giới hạn độc lập, 20 lần/ngày và cách tối thiểu 10 giây, không tự thử lại khi bị từ chối. Cache RSS ở tiến trình tối đa 15 phút, không lưu truy vấn hay token vào D1. Nếu lỗi một nguồn, nguồn còn lại vẫn được hiển thị.

## Kiểm chứng
14/12/2026: kiểm tra ngoại tuyến cho thấy request `BatchService/Batch` của lượt gửi từ khóa có đủ cấu hình US, English và Google Search. Worker đọc tệp phản hồi qua một lượt mô phỏng với phiên kiểm thử, trả 10 gợi ý có chuỗi tháng từ 12/2025 đến 11/2026. Việc xác nhận quyền của phiên hiện tại cần một lượt tra với Google Ads.

16/12/2026 lúc 14:35:56 UTC: launcher thử nghiệm đã nạp đúng bản cURL Batch ngày 14/12 và gửi một yêu cầu HTTPS cho `reusable pet hair roller`. OneLab ghi `provider_auth_failed` và trạng thái phiên bị từ chối. Lượt tra không thu được volume. Tệp cookie xuất ngày 16/12 thiếu body và mã XSRF của Batch khi kiểm tra cục bộ. Kho OneLab chính không được cài tệp phiên trong lần thử này.

13/12/2026: Worker gọi RSS Google thật từ môi trường kiểm tra có SQLite cục bộ, trả HTTP 200 cho `cable storage pouch organizer` và đọc được 10 chủ đề. Không thấy trùng chính xác trong bản tin. Cũng qua Worker, Keyword Planner trả trạng thái chưa có cấu hình; mô phỏng hợp đồng OAuth/Google Ads trong kiểm thử kỹ thuật không phải dữ liệu tìm kiếm thật. Chưa có căn cứ để mua mẫu.

Lượt xác minh Worker đã đóng gói: RSS Mỹ ngày 13/12/2026 lúc 16:02:51 UTC, chủ đề mới nhất trong bản đọc lúc 15:50 UTC. Cả ba cụm `cable storage pouch organizer`, `hanging closet shelf organizer`, `small bathroom towel rack` đều được đối chiếu với cùng 10 chủ đề thật, cả ba trả HTTP 200 và không trùng tiêu đề. Đây **không** phải kết luận về nhu cầu Mỹ.

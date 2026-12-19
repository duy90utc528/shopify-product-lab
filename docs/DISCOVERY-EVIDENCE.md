# Product Discovery · Hiểu từng ứng viên

Đầu vào là một **ngách hoặc vấn đề bằng tiếng Anh**, ví dụ “pet hair on sofa”. Không cần biết SKU. Phần tra cứu và quyền dùng credit nằm ở giao diện; `discovery-engine.js` chỉ xử lý bản ghi đã nhận, không tự gọi API. Không có nguồn hợp lệ thì không dựng sản phẩm thay thế.

Nếu chưa có từ khóa, chọn **Sắp xếp nhà cửa**, **Bộ đồ thủ công** hoặc **Phụ kiện thú cưng** trong mục **Tìm nhóm sản phẩm**. OneLab đối chiếu mã và đường dẫn từng nhóm với [danh mục Google Merchant](https://support.google.com/merchants/answer/6324436?hl=en), rồi đưa ra cụm tiếng Anh để tra tiếp. Danh mục giúp chọn hướng nghiên cứu; nhu cầu, giao dịch và giá vốn được xem ở những nguồn tương ứng.

Chọn **Keyword Planner · Google US** khi lập kế hoạch tra cứu hoặc bấm **Sàng lọc các gợi ý này** bên dưới kết quả Keyword Planner đang mở. Cách thứ hai dùng lại báo cáo đã nhận. Với cùng từ khóa gốc, OneLab giữ các báo cáo khác và ghi nhận tự đối chiếu trong phiên. **Từ khóa và kỳ báo cáo** của ứng viên giữ nguồn, ngày đọc, kỳ đo và mức volume. Báo cáo thiếu kỳ đo hoặc có kỳ kết thúc quá 90 ngày chỉ góp gợi ý. Khi Google trả chuỗi tháng cho một cụm, mở **Xem lượt tìm theo tháng** để xem số gốc. OneLab dùng chuỗi này để xét đà tăng khi đủ sáu tháng trọn vẹn theo quy tắc bên dưới. Mức volume trung bình chỉ dùng riêng như một ước tính.

Khi chạy lại cùng ngách, Discovery thay báo cáo của nguồn đọc thành công. Nguồn chưa chọn hoặc gặp lỗi giữ báo cáo cũ cùng ngày đọc gốc. Các ghi nhận và lựa chọn ứng viên còn khớp được giữ trong phiên. Nếu toàn bộ nguồn gặp lỗi, phiên đang xem vẫn còn và mục **Nguồn gặp lỗi khi tra** hiện kết quả của từng nguồn. Khi đổi ngách, OneLab mở phiên mới sau khi nhận được ít nhất một báo cáo hợp lệ.

Trong **Nguồn gặp lỗi khi tra**, bấm **Chuẩn bị tra lại nguồn lỗi** để lấy lại từ khóa và chỉ đưa các nguồn gặp lỗi vào kế hoạch mới. Xem nguồn đang chờ và lượt dùng credit rồi xác nhận trước khi gọi. Nếu bỏ chọn một nguồn bị lỗi, Discovery vẫn hiện nguồn đó trong phần chi tiết của lần tra lại.

## Phân loại trước khi xếp ưu tiên

- Tách câu hỏi, nội dung số, tên thương hiệu/nhà bán đã nhận diện, cụm so sánh nhập nhằng và nội dung lệch chủ đề. Xem danh sách bị loại để phát hiện bỏ sót. Câu hỏi có thể hữu ích cho nghiên cứu khách, không phải một mặt hàng.
- Mở **Cụm chưa thành ứng viên** để xem lý do, nguồn và ngày đọc. Với câu hỏi hoặc cụm ngoài ngách có thể tra riêng, bấm **Chuẩn bị lượt tra** để điền từ khóa và xem kế hoạch. Lượt mới chỉ chạy sau khi anh xác nhận nguồn và bấm gọi. Kết quả cũ vẫn xem được trong lúc chuẩn bị.
- Chuẩn hóa số nhiều, từ ghép và một số cách gọi tương đương. “Cat fur rollers for couch” và “pet hair roller” có thể về cùng nhóm, nhưng “pet hair scraper” là nhóm khác. Cụm thêu needlepoint tách **kit bag charm**, **kit bookmark**, **kit keychain** và **kit chung**. “With instructions” chỉ là thuộc tính, không tạo một SKU mới. Không biến charm thành kit nếu chính cụm không nói về kit.
- Đây là bộ quy tắc tiếng Anh và danh sách danh từ, **không phải cơ sở dữ liệu nhãn hiệu hay xác nhận trùng SKU**. Có thể gộp sai biến thể hoặc bỏ sót mặt hàng mới, đặc biệt với ngành lạ. Đọc cụm gốc trước khi kiểm mẫu, kiểm tra quyền sở hữu trí tuệ và quy định sản phẩm riêng.
- Từ khóa quan sát được chỉ sinh **giả thuyết**. Đã quan sát một sản phẩm không đồng nghĩa đã bán được. Hồ sơ craft US có 9 dòng gợi ý Keyword.io: 6 dòng thuộc 4 nhóm, 2 câu hỏi và 1 tên nhà bán. Không có volume, doanh số hoặc tốc độ tăng. Gợi ý quan sát bằng tay được giữ như ví dụ lịch sử, không tính thành chuỗi tăng trưởng.

## Phạm vi, thời gian và tín hiệu mới nổi

Thị trường US, ngày đối chiếu UTC. Nguồn phải đúng nền tảng, nguồn và thị trường; ngày đọc hợp lệ trong 90 ngày gần nhất, không ở tương lai. Nếu có ngày đầu/cuối báo cáo, cả hai phải hợp lệ, đúng thứ tự, kỳ không kết thúc sau ngày đọc và không quá cũ. Thiếu khác 0. Không lấp số tháng thiếu bằng 0.

Dùng sáu tháng lịch **đã hoàn tất** liền trước tháng đối chiếu, từ đúng một cụm, một nguồn, một nền tảng. Không ghép sáu điểm rời rạc, tháng chưa kết thúc, khác nguồn hoặc khác từ khóa. Cần đủ sáu số không âm, không trùng. So trung bình ba tháng cuối với ba tháng đầu. Nền dưới 10 lượt/tháng không dùng phần trăm tăng. Gắn cờ tăng khi đạt từ 25%, ít nhất hai trong ba tháng cuối vượt trung bình nền và không tháng nào chiếm trên 60% tổng ba tháng cuối. Nếu các chuỗi hợp lệ cho hướng khác nhau, ghi nhận xung đột thay vì chỉ chọn chuỗi tăng.

Ngưỡng trên là quy tắc nghiên cứu, không phải kiểm định thống kê. Kiểm tra mùa vụ, lễ và cách nhà cung cấp ước lượng bằng lịch sử dài hơn. Volume hiển thị là mức cao nhất **của một cụm có ghi rõ nguồn**, không phải tổng nhu cầu nhóm. Cụm cùng nguồn và nền tảng chỉ giữ ngày đọc mới nhất; hai bản khác số cùng ngày thì bỏ số đo trùng. CPC, cạnh tranh Ads, gợi ý, từ “buy” và lượt tìm không phải đơn.

Trong **Kiểm chứng ứng viên → Tín hiệu tìm kiếm**, OneLab giải thích vì sao ứng viên nhận mức điểm hiện tại. Mở **Xem dữ liệu sáu tháng** để xem từng chuỗi theo cụm, nguồn và ngày đọc. Bảng để riêng số 0, tháng thiếu và tháng bị trùng. Khi hai nguồn cho tín hiệu khác nhau, chọn từng chuỗi để xem số liệu và bình quân của hai nhóm ba tháng.

## Điểm giải thích thứ tự, không thay thế điều kiện

Chỉ lấy một mức trong mỗi nhóm để tránh cộng lặp tín hiệu tương quan. Các nhóm cũng không được giả định độc lập thống kê. Không có ngưỡng tổng điểm nào mở khóa chi tiêu.

| Nhóm | Trần | Cách tính |
|---|---:|---|
| Tra cứu | 25 | 4 có cụm, 7 có dấu hiệu thương mại, 12 có volume dương, 15 có chuỗi đầy đủ nền đủ lớn nhưng không tăng bền, 25 tăng theo quy tắc trên. |
| Đối chiếu thị trường | 20 | 5 có danh mục chào bán được phép dùng riêng, hoặc 20 có giao dịch hoàn tất tự đối chiếu. Không cộng cả hai. |
| Báo giá và mẫu | 20 | 10 nếu phần dư sau phí và dự phòng dương với đủ khoản phí, 20 nếu thêm mẫu đạt. |
| Organic của chính shop | 35 | 5 còn đơn sau hoàn, 10 đạt số đơn/ngày/clip, 10 đạt giao hàng, 10 đạt lãi thực sau đệm. |

**eBay Browse chỉ hiển thị tham khảo tạm ở giao diện.** Không chuyển listing eBay vào bộ xếp hạng, Marketing Lab hoặc hồ sơ tải về. Trường `listings` chỉ dành cho dữ liệu bên ngoài không phải eBay mà bên vận hành có quyền xử lý; giao diện hiện truyền mảng rỗng. Muốn được tính cần `provider: manual` hoặc `authorized`, `authorized: true`, nguồn, tiêu đề phù hợp, US và ngày quan sát trong 30 ngày. Danh mục đang bán không được chuyển thành số giao dịch.

## Bằng chứng tự khai và mốc kiểm chứng

Chỉ nhận dữ liệu người bán xác nhận đúng ứng viên, US, trong 90 ngày. Mỗi loại lấy bản có ngày kết thúc gần nhất, nếu cùng ngày lấy bản hợp lệ nhập sau. Không cộng chồng nhiều báo cáo. Không nhập dữ liệu cá nhân, khóa truy cập hay URL riêng tư có chữ ký.

1. **Giao dịch đối chiếu:** cần URL HTTPS công khai, kỳ ngày và số đơn dương của sản phẩm tương tự thực sự đã bán. Không dùng giá niêm yết thay giao dịch. Hệ thống kiểm định dạng, không đọc URL hay chứng minh nguồn đúng.
2. **Báo giá:** cần ngày còn hiệu lực, giá thu và chi phí mỗi đơn USD. Phần dư = giá thu − vốn đến tay − phí − dự phòng hoàn − đệm tăng chi phí. Tất cả khoản phải dương, phần dư dương và mẫu đã đạt để đề xuất thử organic.
3. **Đơn tự nhiên:** xác nhận đã thu tiền, đúng nguồn, không quảng cáo. Cần ít nhất 10 đơn sau hoàn toàn bộ, 3 ngày phát sinh đơn và 2 clip riêng, ít nhất 3 đơn đã giao không bị hoàn toàn bộ, không tồn sự cố. Lãi đóng góp thực cả kỳ sau chi phí và hoàn chia cho **tất cả đơn đã thu trước hoàn** phải lớn hơn khoản đệm mỗi đơn. Người bán đối soát báo cáo gốc, chi phí, giao hàng và hoàn tiền; đây không phải API Shopify hay dữ liệu tự đồng bộ.

Ứng viên lần lượt có thể là giả thuyết, đã quan sát, ưu tiên kiểm chứng, kiểm mẫu, thử organic hoặc **đạt mốc nội bộ · tự khai**. Gặp biên âm/không còn dư, đơn thực lỗ hoặc tồn sự cố thì tạm dừng. Đạt mốc nội bộ không có nghĩa là đã chứng minh xu hướng mới, đủ điều kiện quảng cáo của OneLab, hay chắc chắn bán được. Kiểm tra lại cửa hàng thật trước mọi quyết định.

## So sánh, lưu và tiếp tục nghiên cứu

Trong **Từ khóa gốc**, mở **Dùng báo cáo Keyword Planner đã lưu**, chọn từ khóa và ngày đọc trong thư viện rồi bấm **Sàng lọc từ báo cáo đã lưu**. OneLab dùng kỳ đo và dữ liệu của báo cáo làm đầu vào cho Discovery. Nếu báo cáo thuộc ngách khác, anh xác nhận trước khi thay phiên đang xem. Mở thư viện và sàng lọc không gửi lượt tra mới đến Google.

Khi phiên đang dùng một báo cáo Planner khác cho cùng ngách, OneLab cho xem trước ngày đọc, kỳ đo, cụm từ và các ứng viên sẽ xuất hiện hoặc rời danh sách. Chênh lệch theo tháng chỉ dùng số của cùng cụm và cùng tháng có ở cả hai báo cáo. Bấm **Áp dụng báo cáo đã chọn** để sàng lọc lại.

Đánh dấu **Đưa vào so sánh** trên hai hoặc ba ứng viên rồi bấm **Mở bảng**. Bảng đặt cạnh nhau trạng thái, cụm có volume và kỳ đo, xu hướng, giao dịch, báo giá, mẫu và đơn của shop. Mỗi cột lấy dữ liệu của đúng ứng viên. Bấm **Kiểm chứng** trong cột để xem báo cáo và tạo hồ sơ cơ hội. Lựa chọn đi cùng phiên trong tab và tệp JSON. Mở bảng không gửi lượt tra cứu.

Danh sách cho tìm theo tên hoặc từ khóa đã quan sát và lọc theo trạng thái. OneLab hiển thị 24 ứng viên mỗi trang theo thứ tự ưu tiên. Anh có thể chọn ứng viên từ nhiều trang hoặc nhiều lượt tìm kiếm, rồi bỏ từng mục ngay trong **So sánh ứng viên**.

Từ ứng viên đã chọn, bấm **Tạo hồ sơ cơ hội** để mở bản nháp trong tab mới. Bản nháp giữ từ khóa làm việc và tối đa 12 dòng báo cáo của ứng viên. Liên kết giao dịch công khai đã đối chiếu gần nhất, nếu có, đi vào mục tín hiệu thô để đọc lại nguồn. Phiên Discovery vẫn mở để anh tiếp tục so sánh.

Chọn **Tìm hồ sơ đã lưu** để mở bản hiện hành của ứng viên. Danh sách gồm hồ sơ đang theo dõi và hồ sơ lưu trữ có cùng tên ứng viên gốc từ Discovery. Mỗi dòng ghi ngách của lượt nghiên cứu trước. Tìm hồ sơ chỉ đọc workspace và không sử dụng credit.

Với hồ sơ đang theo dõi của cùng ngách, bấm **So với báo cáo mới** để mở hai bộ dữ kiện cạnh nhau. Khi chọn **Dùng báo cáo mới**, OneLab điền báo cáo vào bản đang chỉnh; bấm **Lưu hồ sơ** để xác nhận. Từ khóa làm việc và các ghi nhận khác của hồ sơ vẫn dùng dữ liệu đang có.

**Giữ phiên trong tab này** bật mặc định. Trong **Ngách đã lưu trong tab**, anh có thể chọn giữa tối đa năm phiên gần đây. Mỗi bản giữ báo cáo, ghi nhận, ứng viên kiểm chứng và lựa chọn so sánh. Khi tải lại tab, OneLab mở phiên gần nhất hoặc phiên khớp ngách trên đường dẫn và tính lại theo ngày UTC hiện tại. Khi đạt giới hạn số phiên hoặc dung lượng, bản cũ nhất rời lịch sử. **Bỏ tất cả bản lưu trong tab** xóa lịch sử này và tắt tự lưu. Dùng JSON để giữ hồ sơ sau khi đóng tab hoặc chuyển sang máy khác.

Bấm **Lưu phiên vào thư viện** để giữ bản chụp nghiên cứu trong kho riêng của OneLab sau khi đóng tab. Trong **Thư viện phiên Discovery**, chọn bản lưu theo ngách và ngày rồi bấm **Mở phiên**. OneLab tính lại kết quả từ báo cáo và ghi nhận đã lưu mà không gọi nhà cung cấp. Thư viện giữ tối đa 20 bản mỗi chủ workspace. Lưu lại cùng nội dung sẽ dùng bản đã có. Bản chạy trên máy giữ thư viện trong SQLite và đưa các bản đã lưu vào tệp sao lưu SQLite.

Để chuyển cả thư viện sang workspace khác, bấm **Tải thư viện JSON**. Trong workspace đích, bấm **Nhập thư viện JSON** và xác nhận số phiên trong tệp. OneLab giữ ngày lưu của các phiên chuyển sang và bỏ qua bản trùng. Nếu thư viện đích thiếu chỗ cho toàn bộ phiên mới, OneLab giữ nguyên thư viện đích.

Dùng **Tải hồ sơ nghiên cứu JSON** và **Mở hồ sơ JSON** để mang phiên sang tab hoặc máy khác. OneLab đọc tệp `onelab-discovery/v1` trên thiết bị. Dữ liệu quá hạn vẫn có trong hồ sơ để đối chiếu với báo cáo gốc.

Mục bằng chứng của ứng viên hiển thị nguồn, kỳ và lý do một ghi nhận được dùng hoặc bị loại. Tệp không gọi lại nhà cung cấp và không mang theo listing eBay tạm thời. Nếu đang xem phiên khác, OneLab kiểm tệp trước khi hỏi có thay phiên hiện tại hay không.

## Chạy kiểm thử

`node --test test/discovery-engine.test.cjs` dùng hồ sơ gợi ý và fixture tổng hợp, không gọi nhà cung cấp hay sửa cửa hàng. Kiểm tra nhóm từ khóa, cửa sổ thời gian, nền thấp, đột biến, trùng dữ liệu, cách ly eBay, báo giá, hoàn tiền, giao hàng và giới hạn bằng chứng tự khai.

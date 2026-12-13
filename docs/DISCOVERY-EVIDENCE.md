# Product Discovery · Hiểu từng ứng viên

Đầu vào là một **ngách hoặc vấn đề bằng tiếng Anh**, ví dụ “pet hair on sofa”. Không cần biết SKU. Phần tra cứu và quyền dùng credit nằm ở giao diện; `discovery-engine.js` chỉ xử lý bản ghi đã nhận, không tự gọi API. Không có nguồn hợp lệ thì không dựng sản phẩm thay thế.

## Phân loại trước khi xếp ưu tiên

- Tách câu hỏi, nội dung số, tên thương hiệu/nhà bán đã nhận diện, cụm so sánh nhập nhằng và nội dung lệch chủ đề. Xem danh sách bị loại để phát hiện bỏ sót. Câu hỏi có thể hữu ích cho nghiên cứu khách, không phải một mặt hàng.
- Chuẩn hóa số nhiều, từ ghép và một số cách gọi tương đương. “Cat fur rollers for couch” và “pet hair roller” có thể về cùng nhóm, nhưng “pet hair scraper” là nhóm khác. Cụm thêu needlepoint tách **kit bag charm**, **kit bookmark**, **kit keychain** và **kit chung**. “With instructions” chỉ là thuộc tính, không tạo một SKU mới. Không biến charm thành kit nếu chính cụm không nói về kit.
- Đây là bộ quy tắc tiếng Anh và danh sách danh từ, **không phải cơ sở dữ liệu nhãn hiệu hay xác nhận trùng SKU**. Có thể gộp sai biến thể hoặc bỏ sót mặt hàng mới, đặc biệt với ngành lạ. Đọc cụm gốc trước khi kiểm mẫu, kiểm tra quyền sở hữu trí tuệ và quy định sản phẩm riêng.
- Từ khóa quan sát được chỉ sinh **giả thuyết**. Đã quan sát một sản phẩm không đồng nghĩa đã bán được. Hồ sơ craft US có 9 dòng gợi ý Keyword.io: 6 dòng thuộc 4 nhóm, 2 câu hỏi và 1 tên nhà bán. Không có volume, doanh số hoặc tốc độ tăng. Gợi ý quan sát bằng tay được giữ như ví dụ lịch sử, không tính thành chuỗi tăng trưởng.

## Phạm vi, thời gian và tín hiệu mới nổi

Thị trường US, ngày đối chiếu UTC. Nguồn phải đúng nền tảng, nguồn và thị trường; ngày đọc hợp lệ trong 90 ngày gần nhất, không ở tương lai. Nếu có ngày đầu/cuối báo cáo, cả hai phải hợp lệ, đúng thứ tự, kỳ không kết thúc sau ngày đọc và không quá cũ. Thiếu khác 0. Không lấp số tháng thiếu bằng 0.

Dùng sáu tháng lịch **đã hoàn tất** liền trước tháng đối chiếu, từ đúng một cụm, một nguồn, một nền tảng. Không ghép sáu điểm rời rạc, tháng chưa kết thúc, khác nguồn hoặc khác từ khóa. Cần đủ sáu số không âm, không trùng. So trung bình ba tháng cuối với ba tháng đầu. Nền dưới 10 lượt/tháng không dùng phần trăm tăng. Gắn cờ tăng khi đạt từ 25%, ít nhất hai trong ba tháng cuối vượt trung bình nền và không tháng nào chiếm trên 60% tổng ba tháng cuối. Nếu các chuỗi hợp lệ cho hướng khác nhau, ghi nhận xung đột thay vì chỉ chọn chuỗi tăng.

Ngưỡng trên là quy tắc nghiên cứu, không phải kiểm định thống kê. Kiểm tra mùa vụ, lễ và cách nhà cung cấp ước lượng bằng lịch sử dài hơn. Volume hiển thị là mức cao nhất **của một cụm có ghi rõ nguồn**, không phải tổng nhu cầu nhóm. Cụm cùng nguồn và nền tảng chỉ giữ ngày đọc mới nhất; hai bản khác số cùng ngày thì bỏ số đo trùng. CPC, cạnh tranh Ads, gợi ý, từ “buy” và lượt tìm không phải đơn.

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

## Chạy kiểm thử

`node --test test/discovery-engine.test.cjs` dùng hồ sơ gợi ý và fixture tổng hợp, không gọi nhà cung cấp hay sửa cửa hàng. Kiểm tra nhóm từ khóa, cửa sổ thời gian, nền thấp, đột biến, trùng dữ liệu, cách ly eBay, báo giá, hoàn tiền, giao hàng và giới hạn bằng chứng tự khai.

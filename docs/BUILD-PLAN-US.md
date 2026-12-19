# OneLab: kế hoạch xây và nghiệm thu theo thứ tự

**Mục tiêu:** vận hành một cửa hàng Shopify bán một sản phẩm, bắt đầu tại Mỹ. Ưu tiên cơ hội mới nổi, kiểm tra bằng organic và chỉ cân nhắc ads sau khi có lãi đóng góp thực. Không cần cửa hàng hay keyword ở bước tìm hàng. OneLab hỗ trợ quyết định; Shopify vẫn phụ trách storefront, thanh toán và đơn hàng.

**Đang ở mốc 1.** Radar hiện có adapter FastMoss chưa nghiệm thu. Đổi hướng: FastMoss là nguồn bổ sung tùy chọn, không phải điều kiện sử dụng OneLab. Chưa phát hành V4. Các phần Marketing Lab, CSV bản nháp và sổ vận hành đã có mã nhưng chưa thay thế việc nghiệm thu mốc trước. Không mở thêm tính năng bán, đồng bộ đơn hoặc quảng cáo cho tới khi mốc 1 có kết quả live.

## 1. App tự tìm sản phẩm cho thị trường Mỹ

**Thiết kế.** Mở Market Radar không cần keyword, CSV, Shopify hay thuê bao công cụ săn sản phẩm. OneLab tự xây lớp kết nối nguồn, gom biến thể, chuỗi lịch sử, xếp ưu tiên, giải thích và đánh giá độ phủ. Chỉ dùng nguồn công khai được phép tích hợp hoặc API chính thức đã cấp quyền; không lấy dữ liệu sau paywall. Mọi tín hiệu giữ nguồn, kỳ ngày, thị trường, cách đo, và thông tin thiếu.

| Lớp | Nguồn khả thi | Đo được / không đo được |
| --- | --- | --- |
| Phát hiện chủ đề | [RSS công khai của Google Trends Trending Now](https://support.google.com/trends/answer/3076011) | Cụm tìm kiếm đột biến, nhiều mục là tin tức. Không phải danh mục sản phẩm, volume tháng hoặc đơn bán. |
| Phát hiện & đối chiếu mặt hàng | API danh mục theo ngành, ví dụ [eBay Browse](https://developer.ebay.com/api-docs/buy/api-browse.html) chỉ sau khi được phép chạy production và mục đích sử dụng được chấp thuận | Listing đang bán, khoảng giá quan sát và biến thể; không thay bằng số đơn đã bán. Nếu giấy phép không cho lưu hoặc tái phân phối, chỉ hiển thị tạm theo điều khoản. |
| Kiểm tra độ bền và khả năng demo | [Google Trends](https://developers.google.com/search/docs/monitor-debug/trends-start), [YouTube Data API](https://developers.google.com/youtube/data/reference/rest/v3/videos/list) theo quyền và quota | Quan tâm tìm kiếm và nội dung/video công khai; không đo doanh số hay lãi của đối thủ. Không lấy số view làm số đơn. |
| Đơn thực | Nguồn giao dịch đã cấp quyền hoặc đơn Shopify của chính người bán (mốc 4+) | Đơn/giao/hoàn trong phạm vi nguồn. Nếu thiếu, ghi chưa có bằng chứng giao dịch; không ước ra GMV đối thủ. |

**Kiểm tra nguồn thật, 13/12/2026:** RSS US của Google Trends trả 10 chủ đề trong lượt đọc. Không mục nào đủ rõ để trở thành ứng viên hàng vật lý. Giữ RSS như tín hiệu phụ; không dùng nó làm nguồn danh mục mặc định và không tính lượt đọc này là nghiệm thu Radar. Bước tiếp theo là kiểm quyền và độ phủ của một API danh mục US trực tiếp, rồi chạy theo ngành hàng thay vì chờ một keyword xuất hiện trong tin nóng.

**Kiểm tra giao diện, 14/12/2026:** Trên Edge kích thước điện thoại, OneLab đọc bản danh mục en-US lúc 04:42 UTC, nhận 6 nhóm sắp xếp nhà cửa, 4 nhóm bộ đồ thủ công và 4 nhóm phụ kiện thú cưng. Cùng một bản đọc phục vụ cả ba ngành. Luồng kiểm thử chọn cụm tiếng Anh, mở bản nháp và lưu hồ sơ theo mã nguồn. [Danh mục Google Merchant](https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt)

Lượt đọc thảo luận lúc 04:39 UTC nhận đủ trang đầu gồm 25 câu từ mỗi cộng đồng Lifehacks và Home Improvement. Mười câu khớp bảy nhóm vấn đề; cả mười được giữ ở mức chưa rõ ý định. Việc nghiệm thu mốc 1 vẫn cần đối chiếu các mặt hàng đang được chào bán hoặc giao dịch đã ghi nhận tại Mỹ. [Stack Exchange API](https://api.stackexchange.com/docs/search)

**Thứ tự triển khai và kiểm tra:**

1. Kiểm tra đường đọc chính thức cho từng nguồn. Ưu tiên RSS và API trực tiếp thay vì mua gói trung gian. Nếu nguồn miễn phí cần khóa, tài khoản kỹ thuật hoặc xét duyệt, ghi rõ yêu cầu; không đánh đồng miễn thuê bao với không cần quyền. Chỉ bật nguồn sau khi kiểm được phép dùng cho trường hợp này.
2. Tách luồng bắt đầu từ ngành hàng Mỹ mặc định (không cần biết keyword) và luồng phát hiện chủ đề từ nguồn tìm kiếm. Gắn nhãn **listing**, **tìm kiếm**, **nội dung** hoặc **đơn xác nhận**. Báo nguồn đang thiếu, hết quota hoặc lỗi; không thay bằng dữ liệu demo.
3. Lọc tin tức, nhân vật, thương hiệu chưa rõ quyền, sản phẩm số, biến thể trùng và ngách rủi ro. So ứng viên sát nhau theo bằng chứng sẵn có, chỉ xếp mức *đáng nghiên cứu thêm*, không công bố xác suất winning. Giữ quan sát lặp theo thời gian khi điều khoản cho phép, tránh một ngày viral làm kết luận.
4. Mở phiên private mới và chạy qua giao diện. Ghi nguồn, ngày, khu vực và lý do loại/giữ. Nếu chỉ có dữ liệu chủ đề chung hoặc không có tín hiệu về sản phẩm vật lý, báo chưa đạt. Một công cụ trả phí nếu có dùng về sau chỉ là đối chiếu tùy chọn, không phải cửa vào sản phẩm.

**Đạt khi:** không nhập keyword/CSV, không dùng FastMoss hay một thuê bao săn sản phẩm khác mà vẫn có ít nhất ba nhóm sản phẩm vật lý khác nhau ở US từ phản hồi thật, có thể kiểm từng nguồn. Thiếu một nguồn đối chiếu bán hàng phải ghi rõ. Đây là tiêu chuẩn sinh ứng viên, không phải chứng minh có giao dịch.

## 2. Chọn một ứng viên đáng kiểm mẫu

- Đọc ít nhất một nguồn nhu cầu ngoài TikTok cho ứng viên, ưu tiên Google US có quyền truy cập. Gợi ý autocomplete chỉ mở rộng truy vấn. Nếu có dữ liệu theo tháng, xem tối thiểu hai cửa sổ liền nhau, kiểm tra nền nhỏ, mùa vụ, ngày thiếu và một đợt bùng đột biến. Không coi lượt tìm, CPC, GMV TikTok hoặc giá niêm yết là doanh số hay lợi nhuận của shop.
- Tách cụm nhu cầu, ý định mua, phiên bản sản phẩm và công dụng người mua cần. Xem cạnh tranh, ít nhất một cách sản phẩm khác đang giải quyết vấn đề, quyền bán/nhãn hiệu và khả năng quảng bá bằng demo thật.
- Nếu có nguồn video/creator theo sản phẩm được cấp quyền, ghi mức độ tập trung: nhiều người bán tạo kết quả hay chỉ một clip. Chưa có dữ liệu thì ghi chưa biết, không cấp điểm vì clip có nhiều view.
- **Đạt khi:** mỗi ứng viên shortlist có hồ sơ bằng chứng và lý do loại/giữ; chọn tối đa một ứng viên để kiểm mẫu, hoặc kết luận chưa có ứng viên đáng thử. Không tuyên bố winning.

## 3. Có hàng giao được và còn lãi

- Đối chiếu tối thiểu hai báo giá đến tay khách Mỹ, gồm giá vốn, ship, thuế/phí liên quan, thời gian, MOQ và chính sách lỗi/hoàn. Không hỏi nhà cung cấp hoặc đặt mẫu khi chưa được phép. Kiểm mẫu thực theo checklist đúng biến thể, an toàn, chất lượng, đóng gói và khả năng demo.
- Trong hồ sơ cơ hội, lưu nguồn thứ hai tại **Báo giá từ nguồn khác**. Các mức giá giao một đơn được so trên cùng cấu hình và ZIP. [Cách nhập và so báo giá](OPPORTUNITY-WORKBENCH.md#chi-phí-theo-phạm-vi-báo-giá-opportunity-cost-v3).
- Tính lãi đóng góp theo kịch bản cơ sở và kịch bản xấu: giá thực thu trừ giá vốn, vận chuyển, phí giao dịch, dự phòng hoàn và sai lệch. Phân biệt dự kiến với lãi đã đối soát; tính trước giới hạn chi phí đưa về một đơn.
- Trong **Lợi nhuận & quảng cáo → Mô phỏng giá và chi phí**, thử giá bán, giá vốn đến tay, dự phòng hoàn và CAC. Hai cột dùng cùng một CAC giả định. Các ngưỡng giá và chi phí đã tính mức muốn giữ cùng đệm rủi ro đang lưu trên SKU. Giá trị mô phỏng chỉ dùng trong màn hình này.
- **Đạt khi:** mẫu đạt, chính sách phục vụ được, số liệu có nguồn và vẫn còn lãi đóng góp có dư địa trong kịch bản xấu. Không đạt thì dừng hoặc quay lại mốc 2.

## 4. Bán một sản phẩm, bắt đầu organic

- Từ bằng chứng nhu cầu tạo ba góc riêng biệt, kịch bản demo và trang mobile: vấn đề, cơ chế, bằng chứng, những gì nhận được, giá, giao/hoàn, câu hỏi thường gặp. Không dùng đánh giá/ảnh trước-sau giả.
- **Đến đây mới cần Shopify:** chuyển trang đã duyệt thành bản nháp, kiểm hình ảnh thật, giá, tồn, thuế/ship và thử checkout. Chỉ phát hành sau khi người bán duyệt. Dùng UTM riêng cho nội dung organic.
- **Đạt khi:** Shopify nhận đúng SKU/giá, checkout thử thành công, link đo lường đúng và có thể theo dõi đơn thật đến giao/hoàn. Giữ cửa hàng là nguồn sự thật, không gán đơn không rõ nguồn cho video.

## 5. Đo lợi nhuận thật rồi mới xem xét ads

- Đối soát đơn Shopify, tiền thu/hoàn, phí, giá vốn và tình trạng giao. Fulfilled chưa đồng nghĩa đã giao. Theo dõi đơn organic theo clip, ngày; nếu kênh chưa xác định, để unknown.
- Mở **Đo lường → Đối soát theo kỳ** hoặc **Lợi nhuận & quảng cáo → Kết quả đã ghi theo kỳ**. Chọn cùng kỳ tạo đơn, kiểm tra ngày thiếu dữ liệu, lệch số đơn hoặc chi tiết vượt tổng. Từ mỗi ngày được đánh dấu, mở **Đo lường** hoặc **Sổ vận hành** đã lọc theo ngày, kể cả phía còn trống. **Quay lại kỳ đối soát** mở lại đúng khoảng ngày đã chọn. Báo cáo marketing giữ riêng doanh thu, hoàn, biến phí, nội dung, quảng cáo và lãi đóng góp. Sổ đơn hiển thị tiền thu và hoàn từ sổ vận hành. Các khoản thu có thể gồm thuế và ship. Số đơn khớp giữa hai sổ chưa xác nhận phí thực thu hay số tiền về tài khoản.
- Bấm **Tải CSV đối soát** để lưu tất cả ngày có dữ liệu ở ít nhất một nguồn trong kỳ. Mỗi dòng có SKU, khoảng ngày, số đơn, chênh lệch và các khoản USD của từng nguồn. Ô trống biểu thị nguồn hoặc chênh lệch chưa xác định. Số 0 biểu thị giá trị đã ghi. Cột issues cho biết ngày thiếu một nguồn, lệch số đơn hoặc có chi tiết vượt dòng tổng.
- Ngưỡng nội bộ ban đầu gồm ít nhất 10 đơn organic còn lại sau hoàn toàn bộ và đơn gắn với clip đã đăng từ ít nhất ba ngày và hai nội dung. Cùng SKU cần ít nhất ba đơn đã giao còn tiền thu trong sổ vận hành. Cần xử lý hết đơn trễ và yêu cầu trả, đồng thời giữ lãi dương sau phí, hoàn và khoản đệm. Nếu thử ads, người bán duyệt hạn mức, CPA tối đa và quy tắc dừng lỗ.
- Trong **Lợi nhuận & quảng cáo → Điều kiện thử nhỏ**, ngày và clip chỉ được ghi nhận khi còn đơn sau hoàn, có phiên từ đúng kênh và clip đã đăng vào thời điểm báo cáo. Nếu dòng tổng ghi nhiều đơn hoàn toàn bộ hơn chi tiết, OneLab cũng xét khả năng phần hoàn chưa phân bổ thuộc về các clip đang kiểm tra. Đối chiếu các dòng theo ngày và kênh để khôi phục số đếm chính xác. Sổ vận hành chỉ tính đơn đã giao còn tiền thu vào ngưỡng giao hàng.
- Trong **Quyết định quảng cáo**, chọn giữ organic, thử nhỏ hoặc dừng. Khi chọn thử nhỏ, ghi ngày kết thúc, tổng ngân sách, CAC tối đa và ngưỡng dừng lỗ bằng USD. Link UTM paid chỉ hiện khi quyết định còn hiệu lực, SKU vẫn đủ điều kiện, báo giá và trang bán vẫn khớp, và CAC đã ghi nằm trong trần hiện tại. Chi phí thực tế và thao tác dừng chiến dịch được quản lý tại nền tảng quảng cáo.
- Mục **Theo dõi kỳ thử** cộng dữ liệu paid đã nhập của SKU từ ngày bắt đầu đến hôm nay hoặc ngày kết thúc, tùy ngày nào đến trước. Các kênh dùng chung hạn mức và mỗi ngày/kênh lấy dòng tổng nếu có. Sửa kế hoạch trong kỳ, cùng SKU, giá, báo giá và trang bán sẽ giữ ngày bắt đầu. Link UTM paid tạm khóa nếu chi hoặc lỗ chạm ngưỡng, CAC vượt mức tối đa hoặc chi tiết paid vượt dòng tổng. Chưa có khách mới thì CAC để trống. Kiểm tra ngày mới nhất có báo cáo trước khi dùng số lũy kế.
- **Lịch sử kỳ thử** giữ tối đa 12 kỳ đã đóng. Khi dừng, chuyển sang organic hoặc lưu một kế hoạch thay thế sau khi hết hạn hay đổi phạm vi, OneLab giữ giới hạn, lý do đóng và số liệu paid đã nhập đến ngày đóng. Nếu nhập thêm báo cáo sau đó, số liệu tổng paid có thể đổi còn bản chụp của kỳ cũ giữ nguyên để đối chiếu quyết định đã ghi.
- Mở **Bàn điều hành → Việc theo SKU → Quảng cáo** khi có cảnh báo để rà các kỳ chạm giới hạn, cần đối soát, hết hạn hoặc mất điều kiện. Bấm **Mở Quyết định quảng cáo** để xem kế hoạch của đúng SKU. Danh sách **Cần xử lý** ưu tiên đơn trễ và yêu cầu trả, sau đó là kỳ thử đã chạm giới hạn.
- **Đạt khi:** người bán đối chiếu được chỉ số và ra quyết định giữ organic, thử ads với giới hạn nhỏ, hoặc dừng sản phẩm. OneLab không tự bật quảng cáo.

## Kiến trúc và nhịp triển khai

- **Giao diện:** Radar → hồ sơ ứng viên → quyết định mẫu → nội dung và shop → lãi/giao. Mỗi màn hình hiển thị mục tiêu, nguồn dữ liệu, việc còn thiếu và hành động kế tiếp.
- **Tầng nguồn và phân tích:** adapter theo từng nhà cung cấp, chuẩn hóa đơn vị/ngày/khu vực, giữ nguyên khác biệt giữa gợi ý, ước lượng của hãng, giao dịch thị trường và đơn của chính shop. Thiếu không phải 0. Lỗi nguồn không được che bằng dữ liệu giả.
- **Lưu trữ và quyền:** xác thực owner, tách hồ sơ, lịch sử sửa và sao lưu. Lưu đánh giá của người bán và metadata được phép; không đồng bộ dữ liệu cá nhân khi không cần. Các hành động ghi/shop/chi tiêu không chạy ngầm.
- **Thứ tự phát hành:** một mốc đang làm, một nhánh review; mỗi mốc có kiểm thử kỹ thuật, bằng chứng hoạt động trên đúng môi trường và nút dừng. Kiểm thử mô phỏng phục vụ hồi quy, không dùng để đánh dấu tích hợp đã chạy thật. Không lên lịch hoàn thành khi quyền truy cập, báo giá hoặc đơn hàng chưa có.

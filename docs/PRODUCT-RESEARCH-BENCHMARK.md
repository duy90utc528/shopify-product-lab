# Đối chiếu công cụ tìm sản phẩm và quyết định thiết kế

Mục tiêu OneLab: tìm ứng viên cho một cửa hàng Shopify, ưu tiên thị trường Mỹ và đủ sớm để thử organic. So tài liệu chính thức và các bảng công khai khi có; không cài gói trả phí, không giả định đã kiểm chứng chỉ số nội bộ của nhà cung cấp.

| Công cụ | Điều đáng học | Không bê nguyên |
| --- | --- | --- |
| [FastMoss](https://developers.fastmoss.com/api/overview) | Bắt đầu từ bảng sản phẩm, không đòi một keyword. Có [sản phẩm mới](https://developers.fastmoss.com/api/docs/product/v1/newListed) riêng với [sản phẩm bán nhiều](https://developers.fastmoss.com/api/docs/product/v1/topSelling). Có endpoint phân tích video/creator theo sản phẩm để khảo sát sau. | Số hãng báo cáo ở TikTok Shop không phải đơn riêng của mình hoặc doanh số Etsy/Shopify. Không cộng bảng 3 ngày với bảng 1 ngày. |
| [Kalodata](https://www.kalodata.com/knowledge.html) | Nối sản phẩm với creator, video, shop và lịch sử. Một clip lớn và nhiều creator tạo đơn là hai tình huống phân phối khác nhau. | Kalodata mô tả một phần chỉ số là ước tính; không dùng làm báo cáo đơn, không suy lãi hay chắc thắng. |
| [Minea](https://www.minea.com/winning-product) | Đi từ sản phẩm đến nhiều mẫu quảng cáo. Có ích để ghi hook, đối tượng, cách chứng minh và offer mà đối thủ đang dùng. | Quảng cáo tồn tại hoặc "high spend" không chứng minh lãi. Không sao chép clip/ảnh/nhãn và không chạy ads vì thấy đối thủ chạy. |
| [Dropship.io](https://help.dropship.io/en/articles/18967120-how-accurate-are-the-sales-and-revenue-numbers) | Theo dõi thời gian, dùng ngày đã kết thúc và gắn cảnh báo dữ liệu ước tính. | Ước tính đối thủ không phải số đơn xác nhận hoặc bằng chứng nhu cầu riêng của SKU mình. |
| [Sell The Trend](https://www.sellthetrend.com/faq) | Đưa nghiên cứu đi tiếp tới tìm hàng và vận hành thử, thay vì lưu một danh sách để quên. | Số đơn từ một nhóm nguồn không đại diện toàn thị trường; chưa có quote và mẫu thì chưa duyệt SKU. |

## Các công cụ tạo dữ liệu như thế nào?

Phần dưới tách điều hãng công khai với quyết định thiết kế của OneLab. Không suy đoán cách vượt quyền của đối thủ hoặc coi họ công khai toàn bộ quy trình nội bộ.

| Công cụ | Cơ chế được công khai | OneLab tự triển khai |
| --- | --- | --- |
| [Keyword.io](https://www.keyword.io/) | Bắt đầu từ seed và gom gợi ý autocomplete trên nhiều nền tảng. Gợi ý là cụm từ, không phải volume. | Tự sinh seed từ nhóm sản phẩm vừa tìm được, tạo biến thể theo tên gọi/công dụng/vấn đề, khử trùng, gom theo sản phẩm và tách ý định mua, so sánh, tìm cách dùng. Không gắn số cho cụm do app tự tạo. |
| [Keyword Tool](https://keywordtool.io/api) | Họ tách gợi ý khỏi phần đo nhu cầu. Với Google/Bing dùng dữ liệu Keyword Planner tương ứng; [nhiều nền tảng khác lấy clickstream bên thứ ba để ước tính](https://help.keywordtool.io/en/articles/1184768). | Khi có quyền, gọi thẳng [Google Ads Keyword Planning](https://developers.google.com/google-ads/api/docs/keyword-planning/generate-keyword-ideas), ghi phạm vi US, close variants và chuỗi tháng. Không cộng các cụm mà nguồn đã nhóm chung. Không có đo lường Amazon/TikTok thì để thiếu. |
| [FastMoss](https://developers.fastmoss.com/api/overview) / [Kalodata](https://www.kalodata.com/knowledge.html) | Nối lịch sử mặt hàng với shop, video và creator; lọc theo ngành và thời gian. Kalodata nói rõ doanh số/GMV được mô hình hóa từ thông tin công khai, không phải dữ liệu giao dịch từ seller. FastMoss công khai dữ liệu trả về và bộ lọc, không đủ căn cứ để khẳng định cách thu thập hay hiệu chỉnh nội bộ giống Kalodata. | Tạo hồ sơ theo nhóm hàng, ghi ID mã nguồn khi được phép, nối đúng biến thể, đối chiếu mức tập trung theo creator nếu dữ liệu cho phép. Một video nhiều view không làm tăng bằng chứng về giao dịch. |
| [Dropship.io](https://help.dropship.io/en/articles/18967131-where-does-dropship-s-data-come-from) | Họ mô tả đọc số lượng bán lũy kế công khai của cùng sản phẩm TikTok Shop theo ngày rồi lấy chênh lệch. Doanh thu là ước tính dựa trên giá các biến thể. Không áp công thức này sang Shopify đối thủ. | Chỉ tính thay đổi bộ đếm nếu nguồn trực tiếp cho phép việc lấy và giữ dữ liệu đó. Cùng ID, cùng kỳ, cùng đơn vị; bộ đếm làm tròn giữ dưới dạng khoảng; thiếu ngày không điền 0; giảm/reset không ghi là đơn âm hoặc tự gán thành hoàn. Vẫn là thay đổi quan sát, không phải đơn xác nhận. |
| [Minea](https://www.minea.com/performing-ads) | Lập chỉ mục quảng cáo và liên kết với sản phẩm/cửa hàng; lọc theo ngày chạy, tương tác và phạm vi. Những số chi tiêu là tín hiệu ước tính. | Dùng video/quảng cáo được phép tham chiếu để tách khách hàng, vấn đề, hook, cách demo, lời hứa, offer. Đưa sang một thử nghiệm organic do mình quay. Không tải lại clip đối thủ, không coi tuổi thọ quảng cáo là lãi. |

### Phạm vi xây v1: chiều sâu ở một ngách

1. Ưu tiên một danh mục cố định ở Mỹ (ví dụ đồ sắp xếp nhà cửa hoặc đồ thủ công), không yêu cầu người dùng chuẩn bị keyword. API danh mục có quyền sản xuất là cổng đầu tiên; [eBay Browse](https://developer.ebay.com/api-docs/buy/api-browse.html) là ứng viên danh mục, chỉ chứng minh nguồn cung đang chào bán.
2. Luồng: **danh mục → nhóm sản phẩm → cụm nhu cầu Google → bằng chứng nội dung → lý do thử/loại**. Mỗi hồ sơ giữ siêu dữ liệu tối thiểu: nguồn, thị trường, biến thể, kỳ đo, đơn vị, độ phủ, loại số đo (quan sát/ước tính/đơn xác nhận) và lý do thiếu. Không lưu danh mục đối tác nếu quyền không cho giữ hoặc dẫn xuất.
3. Đóng vòng bằng đơn và biên lợi nhuận organic của chính cửa hàng ở giai đoạn sau. Không coi một danh mục cập nhật gần nhất là lịch sử. Xây lịch sử được phép giữ trước khi gọi một mặt hàng là đang lên.
4. Mỗi tích hợp chỉ được gọi là hoạt động khi chạy qua giao diện với phản hồi thật. Không mua gói trung gian, không dựa vào công cụ giả lập hoặc chia sẻ khóa. Xem [kế hoạch triển khai và nghiệm thu](BUILD-PLAN-US.md).

## Adapter FastMoss đã viết trước đây (tùy chọn)

**Market Radar** là đường vào thứ hai của Discovery. Trước đây cần biết ít nhất một ngách hoặc vấn đề. Nay khi có nguồn FastMoss hợp lệ, có thể xem bảng mới niêm yết hoặc bảng bán nhiều của Mỹ **không cần nhập trước keyword**. Chọn một dòng để đề xuất tên loại hàng chung; phải người dùng kiểm tra/sửa lại trước khi dùng để tra ý định tìm. Nếu không bóc được tên chung, app để trống. Không có thao tác tự đăng, tự đặt mẫu hoặc chạy ads.

Mỗi bảng đọc đúng một trang tối đa 10 mục, có nhãn nguồn, ngày, phạm vi và số ngày của chỉ số. Số không có giữ là thiếu. Không đưa dữ liệu board vào điểm kỹ thuật của Discovery, không lưu bảng vào workspace hoặc repo, không xuất dữ liệu vendor. Việc chọn một dòng chỉ điền đề xuất seed, **không gọi** DataForSEO/KeywordTool.io hay phát sinh thêm phí.

### Cấu hình và giới hạn

- Để chế độ private, owner đã xác thực, có D1 và migration `0003_fastmoss_radar.sql`. Cấu hình `RESEARCH_OWNER_EMAIL` và `FASTMOSS_API_KEY` qua Secrets được phê duyệt nếu đã có quyền sử dụng. Không hỏi hoặc dán khóa trong chat/GitHub; mặc định nguồn tắt.
- Bảng **mới niêm yết** gọi `/product/v1/rank/newListed`; bảng **bán nhiều** gọi `/product/v1/rank/topSelling`. Mỗi lượt có xác nhận hạn mức, tối đa một request FastMoss và không tự thử lại. Giới hạn app 10 lượt/ngày UTC, 6 giây giữa các lượt. Timeout vẫn có thể đã dùng hạn mức nguồn.
- Lấy một ngày lùi 3 ngày theo lịch giờ Thái Bình Dương, theo yêu cầu độ trễ 3 ngày của New Listed; Top Selling cũng dùng ngày đó để nhất quán. Kỳ **3 ngày** và **1 ngày** không tương đương, nên không ghép thứ hạng. Chưa kiểm chứng các biên thời gian với tài khoản API thật.
- Bảng chỉ tồn tại trong phiên, tự bỏ sau tối đa 30 phút. Không đưa tên shop/creator, ảnh, token, đường dẫn theo dõi hoặc dữ liệu vendor vào bản tải xuống. Chỉ cấu hình khi gói cho phép hiển thị nội bộ theo điều khoản của nguồn.
- Trước khi gọi live, kiểm tra quota, quyền và đơn vị tiền tệ trên một ngách. GMV chỉ hiển thị khi dòng ghi rõ USD. Giá không phải giá vốn.

## Việc đáng làm tiếp sau nghiệm thu một lượt thật

1. Chọn một mặt hàng từ Radar, đối chiếu một nhóm truy vấn đã tăng đúng kỳ ở Google, và xem liệu ít nhất hai creator/clip có thật sự bán cùng **biến thể** hay không. Cần nguồn được cấp quyền và mẫu test thực tế; chưa nối creator/video API ở bản này.
2. Giữ tác dụng, phản đối của khách, bằng chứng demo thật và chi phí đến tay trong cùng hồ sơ. So ba góc bán bằng **đơn hữu cơ và lãi** của cửa hàng, không theo một clip hoặc một dashboard đối thủ.
3. Cho người bán dừng một hồ sơ khi chi phí hoặc giao hàng không đạt, dù chỉ số thị trường tăng. Giữ các cổng xác nhận của Discovery và V2; bảng Radar không được mở các cổng thay người bán.

Kiểm thử mặc định mô phỏng phản hồi FastMoss, xác nhận rằng không gọi nhà cung cấp trước khi đồng ý và không gọi thêm nguồn khi chuyển sang Discovery. Bản review chưa xác minh FastMoss thật, chưa triển khai và không thay app hiện tại.

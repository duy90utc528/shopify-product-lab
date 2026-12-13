# Đối chiếu công cụ tìm sản phẩm và quyết định thiết kế

Mục tiêu OneLab: tìm ứng viên cho một cửa hàng Shopify, ưu tiên thị trường Mỹ và đủ sớm để thử organic. So tài liệu chính thức và các bảng công khai khi có; không cài gói trả phí, không giả định đã kiểm chứng chỉ số nội bộ của nhà cung cấp.

| Công cụ | Điều đáng học | Không bê nguyên |
| --- | --- | --- |
| [FastMoss](https://developers.fastmoss.com/api/overview) | Bắt đầu từ bảng sản phẩm, không đòi một keyword. Có [sản phẩm mới](https://developers.fastmoss.com/api/docs/product/v1/newListed) riêng với [sản phẩm bán nhiều](https://developers.fastmoss.com/api/docs/product/v1/topSelling). Có endpoint phân tích video/creator theo sản phẩm để khảo sát sau. | Số hãng báo cáo ở TikTok Shop không phải đơn riêng của mình hoặc doanh số Etsy/Shopify. Không cộng bảng 3 ngày với bảng 1 ngày. |
| [Kalodata](https://www.kalodata.com/knowledge.html) | Nối sản phẩm với creator, video, shop và lịch sử. Một clip lớn và nhiều creator tạo đơn là hai tình huống phân phối khác nhau. | Kalodata mô tả một phần chỉ số là ước tính; không dùng làm báo cáo đơn, không suy lãi hay chắc thắng. |
| [Minea](https://www.minea.com/winning-product) | Đi từ sản phẩm đến nhiều mẫu quảng cáo. Có ích để ghi hook, đối tượng, cách chứng minh và offer mà đối thủ đang dùng. | Quảng cáo tồn tại hoặc "high spend" không chứng minh lãi. Không sao chép clip/ảnh/nhãn và không chạy ads vì thấy đối thủ chạy. |
| [Dropship.io](https://help.dropship.io/en/articles/18967120-how-accurate-are-the-sales-and-revenue-numbers) | Theo dõi thời gian, dùng ngày đã kết thúc và gắn cảnh báo dữ liệu ước tính. | Ước tính đối thủ không phải số đơn xác nhận hoặc bằng chứng nhu cầu riêng của SKU mình. |
| [Sell The Trend](https://www.sellthetrend.com/faq) | Đưa nghiên cứu đi tiếp tới tìm hàng và vận hành thử, thay vì lưu một danh sách để quên. | Số đơn từ một nhóm nguồn không đại diện toàn thị trường; chưa có quote và mẫu thì chưa duyệt SKU. |

## Phần đưa vào OneLab trong lần sửa này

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

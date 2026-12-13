# Radar: thử tìm ứng viên thật, không cần nhập từ khóa

## Quyết định muốn cải thiện
Chỉ dành thời gian đọc đối thủ hoặc hỏi báo giá nếu dạng sản phẩm có một vấn đề cụ thể để đối chiếu. Chạy Radar tự động tạo giả thuyết, không xếp hạng thị trường và không quyết định mua mẫu.

## Lượt chạy thực tế
Ngày 13/12/2026 lúc 15:52:31 UTC. Gọi đường dẫn Worker `POST /api/research/community-issues` với `{"scope":"home_storage"}`, dùng Stack Exchange API thật và D1 cục bộ để giữ trạng thái hạn mức. Không dùng fixture cho lần đọc này. Mỗi cộng đồng trả đủ 25 câu trong một trang (tổng 50), sắp theo hoạt động; không biết vị trí người đăng. Kết quả được kiểm định bằng cùng hàm xác thực mà frontend dùng. **Không phải giao dịch, lượt tìm kiếm hay thước đo tăng trưởng.**

| App tự gợi ý | Thảo luận gốc | Hàng Mỹ do người nghiên cứu đối chiếu riêng | Đánh giá |
| --- | --- | --- | --- |
| Túi chia dây và phụ kiện | [Lifehacks, 2023](https://lifehacks.stackexchange.com/questions/27349) hỏi cách cất dây và thiết bị nhỏ. | [PAVILIA travel case ở Walmart US](https://www.walmart.com/ip/1677673146). | Có sản phẩm tương tự, nhưng túi du lịch chưa chắc đáp ứng cách cất nhiều linh kiện ở nhà. |
| Ngăn treo trong tủ quần áo | [Lifehacks, 2022](https://lifehacks.stackexchange.com/questions/26622) hỏi cách cất quần áo trong tủ. | [Brightroom 6 ngăn treo ở Target](https://www.target.com/p/-/A-83546644). | Luồng đọc đề xuất một cách giải, không có bằng chứng khách trong bài muốn ngăn treo hay sẵn sàng mua. |
| Giá treo khăn cho phòng tắm nhỏ | [Lifehacks, 2017](https://lifehacks.stackexchange.com/questions/17251) hỏi cách làm khô khăn trong phòng tắm nhỏ. | [KABB 4 thanh ở Walmart US](https://www.walmart.com/ip/251702242). | Có đối thủ. Chưa có bằng chứng lợi thế phơi hai khăn tắm lớn mà cửa vẫn đóng, hoặc giá giao từng đơn. |

Đã đọc lại tiêu đề/ngày tạo qua Stack Exchange API theo ID. Mỗi gợi ý dựa vào một câu cũ, **0 câu trong 90 ngày và 0 dấu hiệu mua/trải nghiệm đủ rõ theo bộ phân loại tiêu đề**. Không hàm ý ngoài mẫu không có nhu cầu. Không đưa tủ lạnh vào danh sách: bài nói đồ rơi từ nóc tủ, không phải cần khay trong tủ. Các bài gắn giá kệ vào dầm/trần hoặc sửa kệ lỏng vẫn nằm trong chủ đề để đọc, không nâng thành ứng viên kệ đặt sàn. Không đưa bài cần treo máy cạo râu lên thành nhu cầu mua giỏ phòng tắm chung.

## Cách dùng và giới hạn dữ liệu
- Mở Discovery → **Chạy Radar · không cần từ khóa**. Mỗi dạng có nguồn và ngày, giả thuyết, liên kết tìm nơi bán ở Mỹ và bước đối chiếu Google. Links tìm retailer không tự đọc dữ liệu. Người dùng có thể tự gắn URL trang sản phẩm và xác nhận đã đọc; chỉ chuyển URL cùng ngữ cảnh sang bản nháp, không mang theo giá, số bán, tên người đăng hay dữ liệu cá nhân. Bấm lưu là bước riêng. Không giữ dữ liệu do eBay Browse trả về hoặc trộn vào điểm.
- Các link retailer trong bảng trên là **đối chiếu thủ công**, không phải nguồn được app tự kết nối. Chưa cấu hình/duyệt truy cập eBay Browse production cho mục đích này. [Điều kiện eBay Buy API](https://developer.ebay.com/api-docs/buy/buy-requirements.html). Chưa có Google Trends/Keyword Planner US xác thực hay báo giá giao một đơn cho ứng viên.
- Mốc nghiệm thu tự phát hiện và kiểm chứng từ listing Mỹ **chưa đạt**. Chưa nên mua mẫu. Thử lại với đầu vào có phạm vi thị trường, thời gian và quyền dữ liệu xác định được trước khi tăng số từ khóa hoặc nguồn.

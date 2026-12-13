# OneLab · Radar vấn đề khách hàng

Đường vào khác với danh mục: **vấn đề → bối cảnh/cách xử lý đang có → giả thuyết sản phẩm → đối chiếu nhu cầu Mỹ, nguồn hàng và chi phí → thử organic**. Mục tiêu là tìm nhóm nhu cầu, không thu hồ sơ cá nhân hay tự nhắn tin. Một câu hỏi công khai không chứng minh ý định mua.

## GitHub: đã xem gì và đã tích hợp gì

| Repo | Có thể dùng làm gì | Quyết định cho OneLab |
| --- | --- | --- |
| [Crawlee](https://github.com/apify/crawlee) | Framework crawl/thu thập trang được phép, quản lý hàng đợi và tự động hóa trình duyệt. | Không cài vào Worker hiện tại: thư viện không cấp quyền truy cập nội dung, không tự giải quyết trùng hay thống kê. Có thể dùng ở một tiến trình riêng nếu về sau có trang cho phép crawl mà không có API. |
| [Bluesky AT Protocol](https://github.com/bluesky-social/atproto), [Jetstream](https://github.com/bluesky-social/jetstream) | SDK/schema tìm kiếm và stream bản ghi công khai. | Chưa tích hợp. Lượt thử search công khai trước đó không được cấp truy cập; không thử vượt. Thu stream rộng không cần thiết cho ca nghiên cứu một ngách. |
| [PRAW](https://github.com/praw-dev/praw) | Wrapper cho Reddit API. | Không cài khi chưa có [thỏa thuận dùng thương mại của Reddit](https://redditinc.com/policies/data-api-terms). Mã mở không đồng nghĩa dữ liệu mở cho mục đích này. |
| [Discourse API Docs](https://github.com/discourse/discourse_api_docs) | Hợp đồng tìm bài công khai hoặc bài có quyền trên từng diễn đàn. | Ứng viên tốt khi chọn được diễn đàn phù hợp và chính sách của diễn đàn cho phép. Không dùng một URL hoặc cookie tùy ý do frontend gửi. |
| [Stack Exchange API](https://api.stackexchange.com/docs/advanced-search) | Tìm câu hỏi công khai theo site, truy vấn và kỳ. | **Đã tích hợp trực tiếp** bằng HTTP từ Worker, không phụ thuộc wrapper. Hai cộng đồng Lifehacks và Home Improvement. Không nhập mã của các repo ở trên. |

## Bản review

- Nút **Đọc thảo luận công khai** gọi `POST /api/research/community-issues` với `{"scope":"home_storage"}`. Worker lấy một trang tối đa 25 câu cho mỗi cộng đồng, dùng truy vấn `storage` và sort theo hoạt động. Hai lượt gọi tuần tự. Nếu nguồn yêu cầu backoff, không gọi nguồn thứ hai và UI ghi rõ độ phủ thiếu. Không có lịch tự chạy hoặc dò tài khoản tự động.
- Bộ lọc API chỉ lấy ID câu hỏi, tiêu đề và ngày. OneLab không trả tiêu đề, thân bài, tên, hồ sơ hay thông tin liên hệ. Tiêu đề chỉ xử lý trong bộ nhớ; D1 chỉ giữ hạn mức/backoff, không lưu bài hoặc gửi LLM. Giao diện ghi rõ hai nguồn và liên kết câu gốc, theo [yêu cầu ghi nguồn Stack Exchange](https://stackoverflow.com/legal/api-terms-of-use).
- Lọc ID trùng theo site và tiêu đề chuẩn hóa. Trong cùng chủ đề, tiêu đề gần trùng cũng được gộp nếu cả hai đủ 6 từ khác nhau, giao/hợp tập từ ≥85% và chuỗi số trùng nhau; giữ bài cũ hơn để bản đăng lại không làm bằng chứng mới thêm. Không thể cam kết nhận ra mọi bản viết lại và không đếm đây là số người độc lập. Câu nhập nhằng nhiều chủ đề thường bỏ; nhu cầu hẹp như không khoan ở nhà thuê được ưu tiên trước nhóm kệ chung.
- Mỗi nhóm trả số thảo luận sau lọc, số cộng đồng và ba nhóm ngày **tạo bài**: 90 ngày gần nhất, 90 ngày trước đó, cũ hơn. Tối thiểu 2 câu là lặp trong mẫu; cờ cần ưu tiên kiểm chứng chỉ bật khi ≥3 câu gần đây từ cả hai cộng đồng. Không lấy một bài cũ vừa có hoạt động làm bài mới. Lấy mẫu theo hoạt động nên số liệu **không phải chuỗi tăng trưởng, tỷ lệ thị trường, số người hay số đơn**.
- **Dò giải pháp sản phẩm** chỉ điền cụm giả thuyết sang Discovery; không gọi dịch vụ trả phí, không tự nhắn tin. Nếu không khớp nhóm nào, app trả chưa có căn cứ.

## Kết quả nguồn thật, 13/12/2026

Một lượt qua giao diện cục bộ lấy 50 câu (25 Lifehacks, 25 Home Improvement). Các nhóm lặp gồm kệ/lắp đặt chưa ổn định (3), nhu cầu sắp đồ không làm hỏng nhà thuê (2), và treo/làm khô đồ phòng tắm (2). Tất cả thuộc kỳ trước hoặc cũ hơn. **Không có nhóm đủ tiêu chí lặp gần đây ở hai cộng đồng.** Ví dụ “không khoan trong nhà thuê” đáng làm giả thuyết, chưa nên chọn hàng dựa vào mẫu này. Kiểm thử loại trùng được kiểm bằng fixture riêng vì lượt thật không có tiêu đề trùng rõ ràng.

## Trước khi dùng để quyết định sản phẩm

1. Mở câu gốc, xác nhận đúng bối cảnh/cách xử lý hiện tại. Chọn nhóm theo điều mình có thể giải quyết, không chỉ theo số câu nhiều.
2. Đối chiếu với dữ liệu tìm kiếm đúng thị trường Mỹ và sản phẩm/chi phí giao thật. Các cộng đồng tiếng Anh không xác nhận người hỏi ở Mỹ.
3. Chỉ thêm nền tảng sau khi xác minh quyền cho mục đích thực tế. Với YouTube kiểm kỹ [chính sách phân tích và lưu dữ liệu](https://developers.google.com/youtube/terms/derived-metrics-policy). Không né đăng nhập, rate limit, lưu hồ sơ người đăng hoặc tự gửi DM.

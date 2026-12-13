# OneLab · Radar vấn đề khách hàng

**Vai trò:** đường nghiên cứu song song với danh mục hàng: vấn đề → bối cảnh/cách xử lý đang có → giả thuyết sản phẩm → đối chiếu nhu cầu Mỹ, nguồn hàng và chi phí → thử organic. Mục tiêu là tìm vấn đề và nhóm người gặp nó, không thu hồ sơ cá nhân hoặc tự nhắn tin. Một câu hỏi công khai là dấu hiệu định tính, không chứng minh người hỏi sẽ mua.

## Bản review đầu tiên

- Giao diện Discovery có nút **Đọc thảo luận công khai**. Một lần bấm gửi phạm vi `home_storage` tới Worker, không gửi từ khóa hoặc thông tin khách. Worker dùng [API chính thức Stack Exchange](https://api.stackexchange.com/docs/advanced-search), cộng đồng [Lifehacks](https://lifehacks.stackexchange.com/), một trang tối đa 25 câu liên quan từ khóa mặc định `storage`, xếp theo hoạt động. Không chạy nền, đọc hồ sơ, lấy bình luận hay bài riêng tư.
- Bộ lọc API cố định chỉ lấy ID câu hỏi, tiêu đề và ngày cần thiết; phía OneLab không trả tiêu đề, nội dung bài, tên, hồ sơ hoặc thông tin liên hệ. Tiêu đề dùng trong bộ nhớ để phân nhóm và không được ghi D1, log, GitHub hoặc gửi LLM. Kết quả hiển thị chủ đề do OneLab viết, số câu trong mẫu và liên kết nguồn theo ID/ngày. Tuân thủ [yêu cầu ghi nguồn Stack Exchange](https://stackoverflow.com/legal/api-terms-of-use).
- Quy tắc hiện có cho sáu chủ đề sắp xếp nhà cửa. Loại dòng trùng và dòng khớp nhiều chủ đề. Đánh dấu một chủ đề lặp lại trong mẫu chỉ khi có ít nhất hai câu riêng. Con số là câu hỏi trong một mẫu, không phải số khách khác nhau hay tổng quan thị trường. Sắp theo hoạt động có thể kéo bài cũ lên. Không biết vị trí người đăng, không suy xu hướng từ mẫu này, không dùng điểm mua hàng.
- Mỗi nhóm có một giả thuyết giải pháp. **Dò giải pháp sản phẩm** chỉ điền cụm chung sang Discovery; không tự tìm tiếp, đốt quota bên khác hay ghép với dữ liệu khách. Nội dung quảng bá về sau phải dựa trên vấn đề đã kiểm và demo riêng, không dùng câu hỏi làm lời chứng thực.
- Endpoint: `POST /api/research/community-issues` với `{"scope":"home_storage"}`. Kiểm tra xác thực, same-origin, thời gian chờ, kích thước, định dạng và một lượt/phút, tối đa 10 lượt/ngày, ghi riêng throttle vào `0005_community_scan.sql`. Tôn trọng `backoff` và `Retry-After`; không tự thử lại, không dùng fixture khi lỗi. Phát hành ban đầu chỉ trên nhánh review.

## Cửa để dùng rộng hơn

1. So ít nhất hai nguồn và xem lại câu gốc từ vài nhóm. Cấu trúc hồ sơ: **bối cảnh, vấn đề, cách xử lý hiện tại, điểm chưa hài lòng, giải pháp khả thi, bằng chứng đối chiếu và phần chưa biết**.
2. Để kết luận ở Mỹ cần nguồn có đúng thị trường (ví dụ Google US và nguồn bán hàng thích hợp); cộng đồng nói tiếng Anh không tự động là người Mỹ. Không cộng số câu hỏi trên các kênh khác nhau hoặc dùng số views làm nhu cầu mua.
3. Chỉ thêm nền tảng sau khi xác minh quyền cho mục đích vận hành và sản phẩm thương mại. [Reddit](https://redditinc.com/policies/data-api-terms) yêu cầu thỏa thuận riêng cho dùng thương mại; YouTube cần kiểm quyền API, ràng buộc tổng hợp/chỉ số dẫn xuất và [chính sách lưu dữ liệu](https://developers.google.com/youtube/terms/derived-metrics-policy). Không lấy nội dung sau đăng nhập trái quyền, né hạn mức, gom người dùng để nhắm đích hay tự gửi DM.

**Nghiệm thu nguồn thật trên Worker loopback, 13/12/2026:** API trả 25 câu hợp lệ. Bộ lọc nhận diện 5 chủ đề; nhóm phòng tắm có 2 câu, bốn nhóm còn lại mỗi nhóm 1 câu. Một yêu cầu qua UI, không gọi tiếp khi chọn nhóm. Điều này kiểm chứng đầu vào và thao tác, không kiểm chứng nhu cầu mua tại Mỹ. 98 kiểm thử tự động qua, gồm quyền truy cập, giới hạn, khử trùng, loại thông tin định danh và không bịa dữ liệu khi mẫu rỗng.

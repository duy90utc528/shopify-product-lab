# SPEC · Tìm được chữ trong hồ sơ PDF trên Windows

Bản thảo để Muse hỏi khách hàng. Chưa duyệt lập trình.

## Câu hỏi cần trả lời

Khi nhận một tập PDF có cả trang scan lẫn trang số, trợ lý có thường phải gõ lại nội dung để tìm kiếm không? Nếu có, quản lý có sẵn lòng đổi công cụ chỉ để giải quyết bước đó không?

Hai bài công khai từ [văn phòng luật](https://www.reddit.com/r/LawFirm/comments/1y4mzc3/best_pdf_editor_for_pc/) và [quản trị viên phục vụ tổ chức phi lợi nhuận](https://www.reddit.com/r/sysadmin/comments/1yf93xg/affordable_selfhosted_adobe_acrobat_alternatives/) đều nhắc OCR. Một bên hỏi lựa chọn mua một lần. Đó là hai quy trình mua khác nhau. Chưa biết OCR có đủ để họ đổi công cụ hay phải kèm chỉnh sửa, che dữ liệu và quản lý nhiều giấy phép.

## Một tác vụ đề xuất kiểm chứng

Trợ lý nhận tệp mẫu 3 trang trên Windows. Trang 1 và 3 đã có lớp văn bản, trang 2 là ảnh chứa mã giả lập DEMO-240. Mục tiêu là tìm được mã ở đúng trang mà vẫn giữ bản gốc.

1. Mở bản mẫu từ máy. Hiển thị tên, số trang, vị trí trang chưa có lớp chữ. Người dùng có thể thoát bằng Esc.
2. Chọn nhận dạng chữ cho trang 2. Hiển thị trạng thái đang xử lý, cho hủy và thông báo trang nào đọc không chắc.
3. Cho xem trước kết quả và tìm DEMO-240 bằng bàn phím. Hiển thị số trang khớp, đưa tiêu điểm đến kết quả và cho đối chiếu trực quan.
4. Lưu một bản PDF mới vào thư mục đã chọn. Nếu trùng tên, yêu cầu chọn tên khác. Mở lại bản mới để xác nhận tìm được mã. Không ghi đè bản gốc.

## Tiêu chí nghiệm thu đề xuất

| Ca thử | Kết quả cần quan sát |
| --- | --- |
| Mẫu chuẩn 3 trang | Tìm đúng DEMO-240 ở trang 2 sau khi mở lại, thứ tự trang và nội dung gốc còn nguyên. |
| Trang ảnh bị mờ | Ghi rõ trang cần kiểm tra. Không hiển thị thành công khi chưa nhận dạng được. |
| Hủy giữa chừng | Giữ nguyên tệp đầu vào và không để lại tệp đầu ra dở. |
| Thư mục chỉ đọc | Báo không lưu được và cho chọn lại nơi lưu. |
| Chỉ dùng bàn phím | Tab, Enter và Esc hoạt động, tiêu điểm nhìn thấy được và trạng thái lỗi có mô tả bằng chữ. |
| Tắt mạng | Có thể xử lý toàn bộ mẫu thử cục bộ nếu khách xác nhận đây là yêu cầu bắt buộc. |

## Việc của Muse trước khi duyệt

- Hỏi người thao tác về lần gặp gần nhất, tần suất, công cụ đang dùng, thời gian mất và lỗi nào khiến họ buộc đổi phần mềm. Không đề nghị gửi hồ sơ khách hàng.
- Hỏi riêng người phê duyệt ngân sách về điều kiện triển khai và cách tính giá mỗi thiết bị hay cả nhóm. 29 USD một lần là giả định thử, chưa có ai xác nhận.
- Kiểm tra ứng dụng có sẵn đã giải quyết đủ tốt chưa. Nếu có, ghi lý do dừng. Nếu phát hiện nhu cầu chính là che dữ liệu hay chỉnh sửa, tạo nghiên cứu riêng và đánh giá lại.
- Chưa có quyền liên hệ từ hai bài trên. Chỉ chuẩn bị khảo sát qua kênh cho phép và xin chủ dự án duyệt trước khi sử dụng.

Chưa chọn thư viện OCR, chưa cài SDK, chưa tạo mã ứng dụng, chưa kiểm thử sản phẩm. Không đưa đăng nhập, thu phí, tải dữ liệu lên mạng hoặc phát hành vào đợt này.

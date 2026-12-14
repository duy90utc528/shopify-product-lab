# Đưa một báo cáo lịch sử Google Ads vào OneLab

## Dành cho người dùng
1. Trong Discovery, chạy Radar rồi bấm **Tra cả danh sách trong Google Ads**; hoặc mở **Google Ads · tra một lô từ khóa và đọc báo cáo** để tự nhập tối đa 60 cụm.
2. Bấm **Sao chép danh sách từ khóa**. Trong Google Ads → Keyword Planner → **Nhận thông tin dự đoán và lượng tìm kiếm**, dán một lần. Chọn Hoa Kỳ, English, chỉ Google, kỳ lịch sử. Không tạo chiến dịch.
3. Trong OneLab trên Chrome/Edge hỗ trợ, mở trang riêng (không phải khung chat nhúng) và bấm **Đón báo cáo từ thư mục riêng**. Chọn thư mục dành riêng cho báo cáo này với quyền đọc, sau đó lưu CSV/TSV mới từ Keyword Planner vào đúng thư mục. OneLab kiểm tra khi quay lại tab hoặc theo nhịp ngắn trong tối đa 10 phút. [Quyền đọc do trình duyệt cấp](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access). Nếu thư mục bị chặn hoặc tệp có tên khác chuẩn, thả tệp hoặc chọn đúng một tệp.
4. Đối chiếu địa lý và ngày theo chính báo cáo. Màn hình ghi “theo xác nhận của anh” sau khi nhập ngày hợp lệ và xác nhận Hoa Kỳ/chỉ Google. Nếu không có thông tin, chỉ xem trước; không xếp hạng bằng báo cáo chưa rõ phạm vi.

## Giới hạn và quyết định
- Đây là một lần xuất chính thức cho cả danh sách; **không tự truy cập tài khoản Google Ads**. Không dùng mật khẩu, cookie, phiên browser từ máy chủ, không gọi API production đã bị Google từ chối. Tài khoản phải thật sự được phép xem và tải báo cáo.
- Mọi byte chỉ được đọc trên thiết bị, không upload, không lưu quyền thư mục, không dò thư mục con. Lượt theo dõi bỏ qua tệp nhận diện được đã có khi cấp quyền, tệp chưa tải xong, tên không giống báo cáo, tệp lớn hơn 1,2 MB và báo cáo mới không có cụm trùng. Khi gặp nhiều báo cáo phù hợp cùng lúc, yêu cầu chọn một tệp thay vì đoán.
- Từ khóa không có dòng, dòng không có số, số 0 báo cáo rõ, khoảng và điểm ước tính được phân biệt. App ghép đúng cụm, không tự cộng biến thể. OneLab không dùng số tìm để tự quyết định mua mẫu hay chạy quảng cáo.
- Kiểm tra kỹ thuật bằng tệp CSV/TSV kiểm thử tiếng Anh và phần tiêu đề tiếng Việt được hỗ trợ, cùng ca đọc metadata từ thư mục. Chưa có báo cáo thật từ tài khoản của người dùng và chưa xác minh thao tác chọn thư mục trên Windows của người dùng.

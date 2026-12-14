# Đọc tín hiệu Google Mỹ trực tiếp trong OneLab

**Discovery → Chạy Radar → Kiểm nhu cầu Google US → Đọc trực tiếp từ Google Mỹ.** Cũng dùng được khi mình tự nhập cụm từ trong mục đối chiếu. App tự gọi hai nguồn, hiển thị từng kết quả riêng. Không cần Dot đọc và dán lại kết quả, không dùng gói dữ liệu trả phí. Không mở quảng cáo.

## Hai nguồn, hai nhiệm vụ
- [Trending Now US](https://trends.google.com/trending?geo=US): app đọc [RSS Google công bố](https://support.google.com/trends/answer/3076011?hl=en), với quốc gia khóa là US. Từ khóa riêng của anh không được gửi đi ở nhánh RSS; Worker đối chiếu trùng tiêu đề tại chỗ. Không có cụm trên bảng không có nghĩa là không có người tìm. Không lấy tổng lượt chủ đề đang nóng làm volume từng cụm. Đây không phải biểu đồ Explore theo từ khóa, không có đà tăng lịch sử, và không gắn nhãn winning.
- [Keyword Planner / Google Ads historical metrics](https://developers.google.com/google-ads/api/docs/keyword-planning/generate-historical-metrics): kết nối Google chính thức (REST v26), chỉ đọc Google Search, US và tiếng Anh. Dữ liệu có thể gồm biến thể gần; thiếu báo cáo khác với số 0. Chưa có quyền trên OneLab nên chưa có báo cáo live. Không gọi API tạo/chỉnh chiến dịch, không lấy tài khoản/hóa đơn, không gửi khóa vào giao diện.
- Google Trends Explore theo từng từ khóa vẫn nhập CSV. [Google Trends API](https://developers.google.com/search/apis/trends) đang early access; không dùng endpoint nội bộ để thay.

## Bật riêng phần Keyword Planner
Quản trị viên bật Google Ads API trong Google Cloud project chứa OAuth client. Để đọc lịch sử từ khóa của tài khoản production, project cần quyền Basic hoặc Standard cho tính năng nghiên cứu từ khóa; Explorer không dùng được KeywordPlanIdeaService. Xem [cấp quyền và mục đích được phép](https://developers.google.com/google-ads/api/docs/api-policy/access-levels). Developer token đã ngừng từ 09/09/2026; OneLab không lấy hoặc gửi header này. Xem [thay đổi chính thức của Google](https://developers.google.com/google-ads/api/docs/api-policy/developer-token). Sau khi có quyền project, cấp OAuth cho đúng tài khoản Ads theo [hướng dẫn Google](https://developers.google.com/google-ads/api/docs/oauth/single-user-authentication). OAuth scope `adwords` do Google cung cấp rộng hơn thao tác OneLab sử dụng, vì vậy chỉ cấp cho tài khoản phù hợp. Không gửi token, client secret hoặc mã đăng nhập qua chat hay GitHub. Cấu hình bí mật phía máy chủ:
- `RESEARCH_OWNER_EMAIL` khớp email cổng OneLab.
- `GOOGLE_ADS_CUSTOMER_ID` 10 chữ số; thêm `GOOGLE_ADS_LOGIN_CUSTOMER_ID` nếu quyền được cấp qua tài khoản quản lý.
- `GOOGLE_ADS_CLIENT_ID`, `GOOGLE_ADS_CLIENT_SECRET`, `GOOGLE_ADS_REFRESH_TOKEN`.

Cờ cấu hình chỉ xác nhận có đủ thông tin để thử gọi, không xác nhận Google đã duyệt project. Một lần bấm mới gọi API; hai nguồn dùng giới hạn độc lập, 20 lần/ngày và cách tối thiểu 10 giây, không tự thử lại khi bị từ chối. Cache RSS ở tiến trình tối đa 15 phút, không lưu truy vấn hay token vào D1. Nếu lỗi một nguồn, nguồn còn lại vẫn được hiển thị.

## Kiểm chứng
13/12/2026: Worker gọi RSS Google thật từ môi trường kiểm tra có SQLite cục bộ, trả HTTP 200 cho `cable storage pouch organizer` và đọc được 10 chủ đề. Không thấy trùng chính xác trong bản tin. Cũng qua Worker, Keyword Planner trả trạng thái chưa có cấu hình; mô phỏng hợp đồng OAuth/Google Ads trong kiểm thử kỹ thuật không phải dữ liệu tìm kiếm thật. Chưa có căn cứ để mua mẫu.

Lượt xác minh Worker đã đóng gói: RSS Mỹ ngày 13/12/2026 lúc 16:02:51 UTC, chủ đề mới nhất trong bản đọc lúc 15:50 UTC. Cả ba cụm `cable storage pouch organizer`, `hanging closet shelf organizer`, `small bathroom towel rack` đều được đối chiếu với cùng 10 chủ đề thật, cả ba trả HTTP 200 và không trùng tiêu đề. Đây **không** phải kết luận về nhu cầu Mỹ.

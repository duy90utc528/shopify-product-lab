# Hồ sơ cơ hội · Pilot nội bộ

Mục tiêu là chuyển phát hiện từ Radar thành một hồ sơ có thể kiểm tra, không biến số lần nhắc tên thành điểm “winning”. Màn hình `opportunity.html` mở từ Discovery. **Tạo hồ sơ cơ hội** chỉ gửi tên nhóm, từ khóa giả thuyết và tối đa ba liên kết câu gốc trong phiên trình duyệt. Nó không lưu bài hoặc tự nâng nhãn. Handoff chỉ nhận liên kết câu hỏi Lifehacks/Home Improvement. Có thể tạo hồ sơ không qua Radar.

## Quy trình quyết định

1. Nêu người dùng, tình huống, cách họ đã thử; đọc ít nhất một nguồn gốc và ghi lại vướng mắc. Thảo luận cùng nhóm không mặc định độc lập, là khách Mỹ hay muốn mua.
2. Đối chiếu giải pháp đang có bằng URL và ngày; viết khác biệt có thể kiểm chứng. Keyword Planner/Google Trends là ngữ cảnh bổ sung, không là điều kiện bắt buộc.
3. Chốt tiêu chí trước: chỉ số, đơn vị, hướng, ngưỡng, ngày và cách thử. Nhập ngày, số đo và điều kiện thực của mẫu. UI bỏ số đo cũ nếu thay tiêu chí; lịch sử cũ vẫn còn nhãn và quyết định ứng với bản đã lưu. Đây là tự ghi nhận, không phải bên thứ ba xác minh.
4. Ghi báo giá đúng biến thể giao Mỹ, ngày xác nhận, số ngày giao theo kịch bản chậm và giá vốn đến tay theo kịch bản xấu. Lãi đóng góp = giá thu sau giảm giá chưa gồm thuế − giá đến tay − phí − đệm hoàn/đổi − chi phí biến đổi khác. Dùng integer cents khi tính; 0 là giá trị khai rõ, không mặc định cho ô trống. Ngưỡng biên và giao có thể chỉnh. Báo giá quá 30 ngày quay lại kiểm tra; đây không phải kiểm tồn kho.
5. Hiện **Cần nghiên cứu**, **Kiểm mẫu / hoàn thiện**, **Có thể thử organic nhỏ**, hoặc **Dừng / sửa giả thuyết**, luôn kèm phần thiếu. Mẫu không đạt hoặc lãi không dương với báo giá còn hiệu lực dẫn đến dừng. Bằng chứng ngược chưa xử lý không cho lên organic; người duyệt có thể ghi rõ lý do xử lý và giữ link thay vì xóa. Mức organic chỉ có nghĩa điều kiện nội bộ đủ để chuẩn bị phép thử nhỏ. Không gọi API Shopify, nhắn nhà cung cấp, tạo đơn, đăng nội dung hay bật quảng cáo.

## Kỹ thuật và ranh giới

- `opportunity-core.js`: hợp đồng dữ liệu, chuẩn hóa URL, hàm quyết định có phiên bản, dùng chung frontend/backend. Không dùng điểm tổng, không đoán dữ liệu thiếu. Danh sách là trạng thái lúc lưu; mở hồ sơ sẽ tính lại, kể cả báo giá quá hạn.
- `opportunity.html/css/js`: danh sách riêng, màn hình có lý do quyết định, công thức trên dữ liệu đã nhập, lưu chủ động và xuất tóm tắt JSON. Nếu bản đã thay ở tab khác, giữ bản đang nhập, báo xung đột; không tự ghi đè.
- `server/opportunity.mjs`: GET danh sách; GET/PUT theo UUID v4. Gate dùng xác thực Site và cùng origin của Worker, khóa chủ sở hữu tách biệt. Không gọi URL thu thập từ người dùng. Tối đa 30 hồ sơ/người dùng, 10 nguồn/hồ sơ và 32 KB/lần ghi. Migration `0006` chỉ thêm bảng/index độc lập, không sửa workspace đang có. D1 ghi bản hiện tại và dấu vết quyết định trong cùng giao dịch; đọc 12 và giữ 40 phiên bản lý do, không nhân bản ghi chú thô vào audit. Chưa có nhập lại từ JSON, xóa hồ sơ hay đồng bộ nhiều cửa hàng.
- Không lưu tên/tài khoản người đăng, body bài, khóa hay dữ liệu khách; nhập ghi chú đã lược thông tin nhận dạng. Không bật hoặc chuyển tiếp nguồn trả phí chỉ vì có hồ sơ. Không nhập dữ liệu Shop hiện có vào một Site pilot riêng.
- Cổng tiếp theo ngoài công cụ này: đo chênh lệch thật so với giải pháp hiện tại, kiểm nguồn/giao hàng, chuẩn bị demo và offer, sau đó đối soát đơn organic giao thành công với phí/hoàn. Không lấy mức “organic” để mở ads, không mở multi-tenant thương mại cho đến khi kiểm nghiệm workflow và quyền nguồn.

## Nghiệm thu

- API kiểm quyền, origin, phiên bản xung đột, lịch sử chỉ có ghi thành công và giới hạn lưu. Logic kiểm dữ liệu thiếu, URL trùng, điều kiện dừng, chi phí 0, báo giá cũ và phản chứng.
- Kiểm giao diện từ Radar sang hồ sơ, lưu/mở lại, chỉnh ngưỡng và kiểm lịch sử. Có thể dùng dữ liệu minh họa trong QA, nhưng không coi đó là báo giá, mẫu hay doanh số thật; không seed vào D1 production.

### Điều kiện khớp mẫu và biến thể

Khi ghi kết quả mới, người dùng xác nhận đã thử đúng nhà cung cấp, mã biến thể, cấu hình và điều kiện thử. Server lưu phạm vi gắn với số đo: nguồn + SKU + thông số cấu hình, giả thuyết, chỉ số, đơn vị, quy trình, ngày chốt và ngưỡng. Nếu thay nguồn, mã, đóng gói/kích cỡ hoặc thay điều muốn chứng minh, kết quả cũ không tính vào trạng thái organic. App giữ mẫu đã xác nhận và lý do trong lịch sử; bản mới cần phép đo phù hợp. Chỉ đổi giá hoặc cập nhật ngày báo giá trên cùng cấu hình không bắt buộc thử lại mẫu, nhưng biên lãi và thời gian giao được tính lại. Dữ liệu cũ chưa có phạm vi vẫn đọc được song không chứng minh đủ điều kiện. Không cần migration mới hay chuyển dữ liệu; hồ sơ do người dùng xác nhận, không có xác minh bên ngoài.

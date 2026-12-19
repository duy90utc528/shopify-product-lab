# Kiểm chứng trước khi dùng V2 với đơn thật

V2 là không gian riêng để làm việc trên một SKU. Không đưa đơn thật vào khi chưa kiểm chứng quyền truy cập, khôi phục và quy trình Shopify.

## Trường hợp cần kiểm tra

1. **Tài khoản:** người không được mời không mở được trang; máy chủ không trả snapshot nếu thiếu danh tính; người khác không được đọc snapshot theo tài khoản mình.
2. **Lưu trữ:** điền SKU thử, bấm lưu, mở lại và kiểm tra bản lưu. Hai tab sửa cùng một revision: lần lưu thứ hai báo xung đột, không đè dữ liệu; xuất bản sửa rồi đối chiếu thủ công.
3. **Sao lưu:** xuất JSON của V1, mở V2 bằng dữ liệu thử trước. Chỉ nhập bản sao tin cậy; xác nhận thay thế hoặc ghép, xem lại SKU đang chọn rồi lưu lại. Không xóa V1 trong quá trình nghiệm thu.
4. **Hồ sơ US:** mở bộ ứng viên, xác nhận đã hiểu dữ liệu là nghiên cứu, chọn một SKU. Không có đơn, quảng cáo, báo giá hay dữ liệu giao hàng mặc định.
5. **Nhu cầu:** nhập CSV Google Trends theo tuần; thiếu dữ liệu, ngày sai, nền 0, tuần chưa kết thúc và thị trường chưa xác nhận phải hiển thị rõ. Không dùng chỉ số tương đối để dự đoán số đơn.
6. **Mở bán:** chọn nhà cung cấp trên báo giá đã nhận, xác nhận mẫu, kiểm tra giá vốn; giữ listing là nháp. Không đánh dấu đã thử checkout/giao hàng chỉ nhờ dữ liệu nhập.
7. **Đơn và lãi:** thử bằng file giả lập trước, nhập cùng file hai lần không cộng thêm đơn. Đơn không rõ nguồn không tính thành công cho clip. Tự đối chiếu với Shopify và đơn giao thực trước khi mở ngân sách.
8. **Hoàn tác:** ưu tiên tải bản xuất JSON và quay lại phiên bản đã biết. Không xóa dữ liệu máy chủ, đổi quyền, ghi vào shop hoặc bật quảng cáo để sửa lỗi thử nghiệm.

## Tiêu chí ghi nhận

- Ghi riêng kiểm thử cục bộ, kiểm thử trên bản hosted và kiểm thử Shopify thật.
- Chạy `python scripts/qa-local-workspace.py --chromium <đường-dẫn-Chromium>` để thử mở phiên, tải SQLite, khởi động lại, phục hồi bản sửa SKU và lưu lại báo cáo Planner. Kiểm tra khôi phục hồ sơ cơ hội khi bản gốc còn nguyên và khi một tab khác đã lưu bản mới hơn.
- Kèm ngày, loại dữ liệu (mẫu/giả lập/thật), bước thất bại và cách khôi phục.
- Không bỏ qua kiểm tra chỉ vì giao diện hiển thị “đã lưu” hoặc một báo cáo cho thấy có doanh số.

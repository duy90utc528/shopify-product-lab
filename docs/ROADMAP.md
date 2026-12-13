# Từ Product Lab đến cửa hàng một sản phẩm

**Thứ tự triển khai hiện tại và trạng thái:** xem [kế hoạch triển khai US](BUILD-PLAN-US.md). Tài liệu này là quy trình vận hành sau khi đã có ứng viên.

Product Lab là bàn điều hành của người bán, không phải storefront hay hệ thống thanh toán. Shopify tiếp tục là nơi khách xem sản phẩm, đặt hàng, thanh toán và nhận thông báo. Nhà cung cấp/đơn vị giao hàng vẫn xử lý hàng thật. Không dùng dữ liệu demo làm căn cứ ra quyết định.

## Cách biết quy trình đã chạy được

| Giai đoạn | Xong khi có | Nếu chưa đạt |
| --- | --- | --- |
| Tìm sản phẩm | Bằng chứng nhu cầu và giao dịch tương tự tại Mỹ; giả thuyết khác biệt; nguồn và ngày | Ghi chưa biết, không suy đơn từ lượt xem |
| Duyệt mẫu | Hai báo giá đến tay khách, mẫu đã kiểm, thời gian giao có cơ sở, phương án đổi trả | Chưa bật thanh toán nếu không thể giao như cam kết |
| Mở bán | Trang mobile đúng offer, sản phẩm/giá/tồn kho đúng, chính sách hiển thị, checkout và thông báo đã thử | Kiểm tra với đơn thử trên Shopify; phân biệt môi trường test với giao dịch thật |
| Organic | Các góc và hook được ghi trước, UTM khớp với link dùng thật, đơn không rõ nguồn tách riêng | Không gán đơn cho clip chỉ vì đăng trước thời điểm mua |
| Giao và hậu mãi | Đã đối chiếu tiền, tracking, đúng hẹn, lỗi và hoàn/đổi | Điều tra thất lạc, chậm giao, tranh chấp hoặc chênh lệch trước khi đẩy khách mới |
| Thử quảng cáo | Đơn organic lặp lại, lãi đóng góp chịu được kịch bản xấu và có ngưỡng CPA | Chưa đủ dữ liệu thì giữ organic; không tự chi tiền |

### Chỉ số vận hành tối thiểu

- Cùng kỳ, cùng múi giờ, cùng tiền tệ và cùng thị trường trước khi so sánh.
- Phân biệt đơn đã thanh toán, đã giao, bị hủy, hoàn một phần/toàn phần và tranh chấp. Tracking không đồng nghĩa khách đã nhận.
- Tính phí Shopify/cổng thanh toán, tỷ giá, vận chuyển và khoản hoàn/đổi đúng một lần. Đừng dùng lợi nhuận dự kiến như số đã đối soát.
- Hạch toán công làm nội dung và công cụ riêng nếu chưa đưa vào lãi đóng góp. Phần còn lại sau ads không phải lợi nhuận ròng kế toán.
- Thu thập câu hỏi và lý do trả hàng theo nhóm; chỉ sửa một nguyên nhân lớn mỗi vòng, đo bằng lợi nhuận và mức hoàn hàng thay cho lượt view.

## Tự động hóa theo thứ tự rủi ro

1. **Đọc và đối soát:** nối dữ liệu đơn và báo cáo UTM bằng quyền đọc tối thiểu; tách test orders; lưu dấu lần đồng bộ, sai lệch, dữ liệu thiếu và logic chống đếm trùng.
2. **Lưu trữ dùng chung:** chỉ khi nhiều thiết bị/cộng tác viên thực sự cần. Tách theo cửa hàng, đăng nhập, giới hạn vai trò, sao lưu/khôi phục và nhật ký chỉnh sửa. Không đưa thông tin khách hoặc token vào Git.
3. **Việc cần người duyệt:** soạn nháp listing và thông báo; đưa ra danh sách ngoại lệ giao hàng/hoàn tiền. Chỉ chuyển sang hành động thật sau khi kiểm tra quyền, tài khoản đúng, bản nháp và hạn mức. Giữ Shopify/nhà giao hàng là nguồn trạng thái gốc.
4. **Thương mại ở quy mô lớn:** đối soát phí/hoàn từ báo cáo thanh toán, cài kiểm tra tồn và tracking dựa trên hợp đồng nhà cung cấp; đọc spend quảng cáo và so với Shopify; không cấp quyền chạy ads cho bản nội bộ mặc định.

Triển khai một SKU trong một vòng nhỏ trước khi làm thêm shop, tự động đặt hàng hoặc phát hành app công khai.

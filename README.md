# OneLab · Shopify Product Lab

Bàn điều hành tiếng Việt để chọn và thử **một sản phẩm Shopify tại thị trường Mỹ**. Mỗi SKU có dữ liệu riêng. Ứng dụng tĩnh, không cần cài thư viện, không gửi dữ liệu đến máy chủ phân tích và không tự động chi tiền.

## Chạy trên máy cá nhân

Giải nén toàn bộ dự án. Dùng trình duyệt hiện đại mở `index.html` để thử nhanh. Để có vùng lưu ổn định hơn, chạy máy chủ **chỉ trên máy bạn** tại thư mục dự án:

```sh
python -m http.server 8787 --bind 127.0.0.1
```

Windows có thể dùng `py -m http.server 8787 --bind 127.0.0.1`. Mở [http://127.0.0.1:8787/](http://127.0.0.1:8787/). Không đặt tệp bí mật, báo cáo hay bản sao lưu trong thư mục web. Chỉ triển khai tĩnh bốn tệp `index.html`, `styles.css`, `core.js`, `app.js` trên máy chủ riêng, qua HTTPS.

**Lần đầu:** dữ liệu giả lập được gắn nhãn. Chọn **Bắt đầu** để tạo không gian thật trống. Mỗi trình duyệt, thiết bị, địa chỉ web và cổng có vùng lưu riêng. Chỉ mở một tab làm việc. Vào **Dữ liệu → Sao lưu toàn bộ JSON** sau mỗi phiên. Khôi phục thay thế toàn bộ không gian hiện tại, không ghép. Chỉ dùng bản sao lưu tin cậy; không lưu hoặc gửi bí mật, tên, địa chỉ hay email khách. Dữ liệu trình duyệt không được mã hóa bởi ứng dụng, có thể mất khi xóa bộ nhớ. Không dùng máy công cộng.

## Vòng thử nghiệm

1. **Tìm sản phẩm.** Dùng từ khóa vấn đề bằng tiếng Anh để tạo link tra cứu. Ghi URL, ngày và bằng chứng; chấm thủ công 0–5. Trọng số: nhu cầu 30, lãi 25, demo 20, khác biệt 15, giao/đổi 10. Không coi điểm hay lượt xem là bằng chứng giao dịch.
2. **Nguồn hàng → Lợi nhuận.** So ít nhất hai báo giá cho một đơn giao đến Mỹ. Áp dụng một nguồn rồi xác nhận mẫu, vận chuyển, an toàn. Điền giá, phí, dự phòng và mức cần giữ. Thay đổi nguồn hàng không sửa số liệu lịch sử.
3. **Cửa hàng.** Soạn trang, xuất CSV nháp cho SKU mới. Kiểm tra [hướng dẫn Shopify CSV](https://help.shopify.com/en/manual/products/import-export/using-csv), xem trước nhập, không chọn ghi đè sản phẩm cũ. Kiểm tra hình ảnh, tồn kho, giá, thuế, cổng thanh toán, chính sách và tự xuất bản trong Shopify. Dán URL đã xác minh để tạo UTM.
4. **Nội dung.** Lên lịch 3 góc × 2 câu mở đầu × 2 lần quay. Mã a1h2v1 nghĩa là góc 1, hook 2, lần quay 1. Giữ một ưu đãi cho mỗi vòng. Link chung chỉ ghi nguồn kênh, không gán cho từng clip. Đổi tên góc cũng đổi nhóm lịch sử; sao lưu trước khi đổi vòng.
5. **Đo lường.** Nhập tay hoặc tải CSV mẫu, thay bằng số tổng hợp thực tế rồi nhập lại. Một dòng duy nhất cho mỗi ngày + kênh + loại traffic + mã clip, trong SKU đang chọn. Cùng khóa sẽ được thay thế. Không cộng trùng báo cáo tổng và báo cáo chi tiết. Ngày theo cùng múi giờ; USD, dấu chấm thập phân; CSV UTF-8. Không nạp tệp đơn Shopify thô vào đây.
6. **Giao & hoàn.** Cập nhật bằng mã ẩn danh và ngày hẹn hoặc [nhập ảnh chụp Shopify chỉ đọc](docs/SHOPIFY.md). Đối chiếu giao và hoàn thật bên Shopify. Sổ vận hành không được cộng vào số liệu chiến dịch.
7. **Lợi nhuận.** Sáu điều kiện là gợi ý để cân nhắc thử nhỏ, **không bảo đảm thắng**. Không có cơ chế đăng bài, mua hàng, vận chuyển, hoàn tiền hay chạy quảng cáo tự động. Xem [phạm vi triển khai](docs/ROADMAP.md).

## Quy ước báo cáo

- `date`: YYYY-MM-DD. `channel`: chữ thường không dấu, số, gạch dưới. `medium`: organic, paid hoặc unknown. `creative`: mã clip chính xác hoặc unknown. `sessions/cart/checkout`: phiên, phiên thêm giỏ, phiên thanh toán. `orders/customers/refundOrders`: đơn đã thu, khách mới, đơn hoàn toàn bộ.
- `revenue`: doanh thu sau giảm, gồm ship thu, không gồm thuế thu hộ, trước hoàn. `refunds`: hoàn theo ngày đơn gốc. `cost`: tổng biến phí của dòng, không trừ trùng hoàn. `content`: chi phí sản xuất phân bổ một lần. `spend`: tiền quảng cáo. Tránh nhập thiếu chi phí vì có thể làm sai điều kiện thử quảng cáo.
- Đóng góp = doanh thu − hoàn − biến phí − nội dung − quảng cáo. Chưa trừ chi phí cố định, thuế thu nhập. CAC paid = tiền quảng cáo / khách mới. Trần CAC thận trọng = mức thấp hơn giữa lãi dự phóng một đơn và lãi organic/đơn, trừ mức muốn giữ và chi phí tăng. Không đủ mẫu thì tiếp tục đo.

## Kiểm thử

Node.js 22 trở lên. Không cần npm install. Từ thư mục gốc:

```sh
node --check app.js
node --check core.js
node --test
```

Bộ kiểm thử dùng dữ liệu tổng hợp, không cần cửa hàng thật. Chưa kiểm chứng quy trình nhập sản phẩm, checkout, vận chuyển và thanh toán trên cửa hàng thật của bạn.

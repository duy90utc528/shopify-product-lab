# OneLab · Bộ ca nghiệm thu đối chiếu nguồn hàng Mỹ

**Ảnh chụp nghiên cứu thủ công 13/12/2026.** Đây là các ví dụ để kiểm thử quyết định, không phải dữ liệu do app lấy tự động, báo giá checkout, bằng chứng nhu cầu hay đề xuất mua mẫu. Giá và tình trạng có thể đổi. Trang công khai có thể hiện $0 ship khi bộ tính đang bị chặn hoặc chưa có kết quả; khi đó chi phí giao **chưa biết**, không được nhập là 0. Các mức giá đối chiếu là hàng thay thế tương tự, không khẳng định cùng nhà máy.

| Ca | Quan sát thủ công | Kết luận cần hiển thị |
| --- | --- | --- |
| Hộp giày trắng, bộ 12 | [CJ CJJT224123901AZ](https://eur.cjdropshipping.com/product/12pcs-white-shoe-box-plastic-p-1867036165523001344.html) giá hàng $22.97; [Target Simplify 12 hộp](https://www.target.com/p/-/A-89910020) $26.99. | Chênh gộp tối đa $4.02 nếu giả định không có phí giao. Không đạt để mua mẫu theo quan sát này; nếu có khác biệt rõ và báo giá tốt hơn mới xét lại. Không mặc định xếp cao khi nguồn hàng khuyên giới hạn tầng. |
| Giỏ đồ giặt xám | [CJ CJFU231922201AZ](https://cjdropshipping.com/product/laundry-basket-with-lid-110-l-hand-woven-pp-rattan-laundry-basket-with-compartments-handles-foldable-removable-liner-p-1898288955246747649.html): tiêu đề 110 L, biến thể Gray90L; phạm vi giá trên trang bắt đầu $36.81. [Walmart Alvantor 90 L](https://www.walmart.com/ip/20341468975) có mốc $27.99 trong quan sát trước, chưa xác minh lại khi ghi. | So 90 L với 90 L; tránh dùng tiêu đề làm thông số. Chưa mua mẫu; kiểm giá cạnh tranh hiện tại và chi phí giao theo SKU. |
| Tủ hồ sơ hai ngăn bánh xe | [CJ CJJT249024101AZ](https://cjdropshipping.com/product/2-drawer-mobile-file-cabinet-metal-under-desk-cabinet-with-lock-name-card-holder-for-office-home-legal-letter-size-assembly-required-p-1964238188349349890.html): $60 theo quan sát tuyến giao; $46 ghi cho tự đến lấy; nặng khoảng 17 kg. [Walmart Kooyon](https://www.walmart.com/ip/7043911150) có mốc so sánh khoảng $60 trong quan sát trước, chưa xác minh lại. | Tự lấy hàng không phải giá giao đến khách. Chưa mua mẫu; chênh giá quan sát rất thấp, còn rủi ro lắp ráp, giao và hoàn. |
| Ca âm: kệ kéo bếp | [CJ CJYD245664001AZ](https://cjdropshipping.com/product/pull-out-double-layer-lath-drawer-kitchen-cabinet-spice-jar-pull-out-basket-retractable-storage-rack-p-2508150153331629500.html) giá hàng $9.70; quan sát tuyến trước đây ghi kho Trung Quốc, ship $41.96 đi Mỹ, tổng hiển thị $51.66. Tuyến chưa được kiểm lại tại checkout. | Mỹ là đích đến, không phải kho xuất. Không đưa vào bộ lọc kho Mỹ. Trang báo lỗi báo giá thì không thay ship thiếu bằng $0. |

## Ca lưu giá chào bán trong hồ sơ

Đối chiếu hai gói 12 hộp. Bản trang Simplify xem ngày 14/12/2026 hiển thị $26.99 và còn hàng. Bản trang SONGMICS dùng đối chiếu hiển thị $35.99 và hết hàng tại thời điểm thu thập. Hai mức giá là giá hiển thị trên trang. [Simplify tại Target](https://www.target.com/p/-/A-89910020), [SONGMICS tại Target](https://www.target.com/p/-/A-90992216).

Khi nhập giá Simplify, hồ sơ hiển thị $2.25 mỗi hộp. Ca kiểm thử cố ý để trống giá SONGMICS để xác nhận dữ liệu thiếu vẫn giữ nguyên khi tải lại và xuất JSON. Giá chào bán chỉ dùng để đối chiếu, còn phép tính lãi dùng báo giá theo cấu hình và ZIP đã xác nhận.

## Điều kiện phần mềm phải bắt

1. Tách **SKU/biến thể, số lượng một gói, nước kho xuất và nước nhận**; xác minh tồn ở đúng biến thể, không dùng tồn tổng của product hoặc tồn nhà máy để bảo đảm giao từ Mỹ.
2. Tách **giá hàng, phí vận chuyển, phí bổ sung, phương thức nhận, tiền tệ, ngày đọc và nguồn**. Mức giá pickup không được dùng trong tính lãi cho ship-to-customer. Dữ liệu thiếu giữ là chưa biết; một giá listing không phải giá giao.
3. So hàng tương đương về công năng và cấu hình, ghi khác biệt; nếu nhiều giá, giữ phạm vi đúng biến thể và đối chiếu tại một thời điểm đủ gần.
4. Hệ thống phải trả được **0 ứng viên đáng thử** ngay cả khi tìm thấy nhiều sản phẩm có nguồn. Chỉ chốt kiểm mẫu khi có giá đến tay khách đủ rõ, biên sau phí có dư địa và một khác biệt người mua kiểm chứng được.

Nguồn CJ có triển vọng cho pilot riêng nếu chủ shop chọn nhà cung cấp này: [Product List V2](https://developers.cjdropshipping.com/en/api/api2/api/product.html#_1-2-product-list-v2-get) theo danh mục với warehouse country US, rồi kiểm tồn đúng biến thể. Chưa có quyền chạy thật và không dùng các ca này để đánh dấu đạt mốc shortlist tự động.

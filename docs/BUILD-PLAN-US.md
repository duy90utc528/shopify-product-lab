# OneLab: kế hoạch xây và nghiệm thu theo thứ tự

**Mục tiêu:** vận hành một cửa hàng Shopify bán một sản phẩm, bắt đầu tại Mỹ. Ưu tiên cơ hội mới nổi, kiểm tra bằng organic và chỉ cân nhắc ads sau khi có lãi đóng góp thực. Không cần cửa hàng hay keyword ở bước tìm hàng. OneLab hỗ trợ quyết định; Shopify vẫn phụ trách storefront, thanh toán và đơn hàng.

**Đang ở mốc 1.** Đã viết adapter và giao diện Radar; chưa có phản hồi thật từ tài khoản FastMoss, chưa phát hành V4. Các phần Marketing Lab, CSV bản nháp và sổ vận hành đã có mã nhưng chưa thay thế việc nghiệm thu mốc trước. Không mở thêm tính năng bán, đồng bộ đơn hoặc quảng cáo cho tới khi mốc 1 có kết quả live.

## 1. App tự tìm sản phẩm cho thị trường Mỹ

**Thiết kế.** Mở Market Radar không cần keyword, CSV, SKU hay Shopify. Nguồn chính đầu tiên là [FastMoss REST API](https://developers.fastmoss.com/api/overview). Hai luồng riêng: mới niêm yết để tìm ứng viên sớm; bán nhiều để đối chiếu, không coi mặc định là mới nổi. Worker giữ khóa ở server, yêu cầu chủ tài khoản xác nhận trước mỗi lượt tốn quota, giới hạn lượt và không gọi lại ngầm. Người dùng chỉ thấy các trường được phép hiển thị. Không sao chép bảng nguồn vào repo hoặc hồ sơ tải xuống nếu chưa có quyền.

**Thứ tự triển khai và kiểm tra:**

1. Xác nhận một tài khoản có quyền REST, quota và quyền hiển thị nội bộ. Nếu chưa có, dùng [đường đăng ký thử REST chính thức](https://developers.fastmoss.com/api/free-trial) khi chủ tài khoản chọn; quyền thử MCP/CLI không thay cho quyền REST. Không mua gói tự động. Nếu không được phép dùng FastMoss, tìm một nguồn bảng sản phẩm US tương đương có quyền sử dụng; dữ liệu nhập tay chỉ hỗ trợ nghiên cứu và không tính là đạt mốc.
2. Chạy một lượt thật cho mỗi bảng trên bản private, phạm vi US, ngày đã kết thúc và có độ trễ theo tài liệu. Kiểm tra ngày, bộ lọc, đơn vị, phân trang, phản hồi thiếu trường và trường hợp rỗng. Nếu trả lỗi quyền, quota hoặc format, app ghi rõ chưa có dữ liệu; không bật bảng mẫu vào màn hình kết quả.
3. Lọc tên thương hiệu, sản phẩm nội dung số, biến thể trùng và dòng không xác định được là sản phẩm vật lý. Không mặc định sản phẩm chưa rõ nhãn hiệu là hàng có thể bán. Đọc lại với người bán trước khi đưa vào shortlist.
4. Mở lại từ một phiên private mới và tái hiện quy trình ngay trên giao diện. Biên bản nghiệm thu ghi phiên bản, ngày truy xuất, phạm vi, loại tín hiệu, số ứng viên trước và sau lọc, lý do loại. Chỉ lưu những gì điều khoản nguồn cho phép; không ghi khóa, payload hoặc dữ liệu khách.

**Đạt khi:** từ app không có đầu vào keyword, có ít nhất ba nhóm sản phẩm vật lý khác nhau ở US lấy từ phản hồi thật, có nguồn và kỳ dữ liệu; mỗi nhóm có lý do giữ, loại hoặc chưa đủ dữ liệu. Nếu lần chạy không đủ ba nhóm, vẫn báo kết quả và nguyên nhân, chưa đánh dấu đạt. Kết quả mốc 1 là **ứng viên**, chưa phải đề xuất nên mua hàng.

## 2. Chọn một ứng viên đáng kiểm mẫu

- Đọc ít nhất một nguồn nhu cầu ngoài TikTok cho ứng viên, ưu tiên Google US có quyền truy cập. Gợi ý autocomplete chỉ mở rộng truy vấn. Nếu có dữ liệu theo tháng, xem tối thiểu hai cửa sổ liền nhau, kiểm tra nền nhỏ, mùa vụ, ngày thiếu và một đợt bùng đột biến. Không coi lượt tìm, CPC, GMV TikTok hoặc giá niêm yết là doanh số hay lợi nhuận của shop.
- Tách cụm nhu cầu, ý định mua, phiên bản sản phẩm và công dụng người mua cần. Xem cạnh tranh, ít nhất một cách sản phẩm khác đang giải quyết vấn đề, quyền bán/nhãn hiệu và khả năng quảng bá bằng demo thật.
- Nếu có nguồn video/creator theo sản phẩm được cấp quyền, ghi mức độ tập trung: nhiều người bán tạo kết quả hay chỉ một clip. Chưa có dữ liệu thì ghi chưa biết, không cấp điểm vì clip có nhiều view.
- **Đạt khi:** mỗi ứng viên shortlist có hồ sơ bằng chứng và lý do loại/giữ; chọn tối đa một ứng viên để kiểm mẫu, hoặc kết luận chưa có ứng viên đáng thử. Không tuyên bố winning.

## 3. Có hàng giao được và còn lãi

- Đối chiếu tối thiểu hai báo giá đến tay khách Mỹ, gồm giá vốn, ship, thuế/phí liên quan, thời gian, MOQ và chính sách lỗi/hoàn. Không hỏi nhà cung cấp hoặc đặt mẫu khi chưa được phép. Kiểm mẫu thực theo checklist đúng biến thể, an toàn, chất lượng, đóng gói và khả năng demo.
- Tính lãi đóng góp theo kịch bản cơ sở và kịch bản xấu: giá thực thu trừ giá vốn, vận chuyển, phí giao dịch, dự phòng hoàn và sai lệch. Phân biệt dự kiến với lãi đã đối soát; tính trước giới hạn chi phí đưa về một đơn.
- **Đạt khi:** mẫu đạt, chính sách phục vụ được, số liệu có nguồn và vẫn còn lãi đóng góp có dư địa trong kịch bản xấu. Không đạt thì dừng hoặc quay lại mốc 2.

## 4. Bán một sản phẩm, bắt đầu organic

- Từ bằng chứng nhu cầu tạo ba góc riêng biệt, kịch bản demo và trang mobile: vấn đề, cơ chế, bằng chứng, những gì nhận được, giá, giao/hoàn, câu hỏi thường gặp. Không dùng đánh giá/ảnh trước-sau giả.
- **Đến đây mới cần Shopify:** chuyển trang đã duyệt thành bản nháp, kiểm hình ảnh thật, giá, tồn, thuế/ship và thử checkout. Chỉ phát hành sau khi người bán duyệt. Dùng UTM riêng cho nội dung organic.
- **Đạt khi:** Shopify nhận đúng SKU/giá, checkout thử thành công, link đo lường đúng và có thể theo dõi đơn thật đến giao/hoàn. Giữ cửa hàng là nguồn sự thật, không gán đơn không rõ nguồn cho video.

## 5. Đo lợi nhuận thật rồi mới xem xét ads

- Đối soát đơn Shopify, tiền thu/hoàn, phí, giá vốn và tình trạng giao. Fulfilled chưa đồng nghĩa đã giao. Theo dõi đơn organic theo clip, ngày; nếu kênh chưa xác định, để unknown.
- Ngưỡng nội bộ ban đầu: ít nhất 10 đơn organic còn lại sau hoàn toàn bộ, từ ít nhất ba ngày và hai nội dung, trong đó ít nhất ba đơn đã giao; không có vấn đề chưa xử lý và lãi dương sau phí, hoàn và khoản đệm. Đây là cửa để cân nhắc, không phải chứng minh tăng ngân sách sẽ thắng. Nếu mở ads, người bán duyệt hạn mức, CPA tối đa, quy tắc dừng lỗ.
- **Đạt khi:** người bán đối chiếu được chỉ số và ra quyết định giữ organic, thử ads với giới hạn nhỏ, hoặc dừng sản phẩm. OneLab không tự bật quảng cáo.

## Kiến trúc và nhịp triển khai

- **Giao diện:** Radar → hồ sơ ứng viên → quyết định mẫu → nội dung và shop → lãi/giao. Mỗi màn hình hiển thị mục tiêu, nguồn dữ liệu, việc còn thiếu và hành động kế tiếp.
- **Tầng nguồn và phân tích:** adapter theo từng nhà cung cấp, chuẩn hóa đơn vị/ngày/khu vực, giữ nguyên khác biệt giữa gợi ý, ước lượng của hãng, giao dịch thị trường và đơn của chính shop. Thiếu không phải 0. Lỗi nguồn không được che bằng dữ liệu giả.
- **Lưu trữ và quyền:** xác thực owner, tách hồ sơ, lịch sử sửa và sao lưu. Lưu đánh giá của người bán và metadata được phép; không đồng bộ dữ liệu cá nhân khi không cần. Các hành động ghi/shop/chi tiêu không chạy ngầm.
- **Thứ tự phát hành:** một mốc đang làm, một nhánh review; mỗi mốc có kiểm thử kỹ thuật, bằng chứng hoạt động trên đúng môi trường và nút dừng. Kiểm thử mô phỏng phục vụ hồi quy, không dùng để đánh dấu tích hợp đã chạy thật. Không lên lịch hoàn thành khi quyền truy cập, báo giá hoặc đơn hàng chưa có.

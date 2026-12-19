# P0 · OneLab lấy được dữ liệu sản phẩm thật mỗi ngày

**Bản kế hoạch ngày 17/12/2026 · OneLab local · Thị trường Mỹ · Chưa triển khai các thay đổi bên dưới**

**Quyết định đầu tiên** là thử một vòng khép kín ở ngách dụng cụ dọn lông thú. OneLab phải tự tìm được ID sản phẩm từ trang ngành, lưu đúng số của từng sản phẩm, ngày sau tìm lại chính ID đó và mở được đường dẫn gốc để người bán kiểm tra. Thử riêng vòng tương tự cho video TikTok. Chỉ mở thêm ngành sau khi biết có thể lấy lại dữ liệu. Chưa đầu tư vào điểm AI, giao diện xếp hạng mới hoặc mua FastMoss.

| Đọc theo thứ tự | Dùng để làm gì |
|---|---|
| [Nghiên cứu và bằng chứng](NGHIEN-CUU.md) | Mốc thật trong SQLite, thí nghiệm với bộ đọc hiện tại, khảo sát 4 trang Shop, ứng dụng cùng loại, quyền và repo GitHub |
| [Danh sách công việc](TASKS.md) | Thứ tự, phụ thuộc, thời lượng, vị trí sửa, đầu ra và điều kiện đóng từng task |
| [Kịch bản nghiệm thu](NGHIEM-THU.md) | Cách chạy thử, cách tính tỷ lệ, ca lỗi bắt buộc, mẫu biên bản và điều kiện dừng |

Kế hoạch này ưu tiên phần **thu thập dữ liệu** theo yêu cầu mới. Mục P0 trong [kế hoạch social cũ](../SOCIAL-DISCOVERY-UPGRADE.md) đo trải nghiệm nghiên cứu. Kết quả pilot cũ vẫn hữu ích để so sánh sau khi có dữ liệu.

## Điểm xuất phát

Lượt local lúc **12 giờ 59 ngày 17/12/2026, giờ Việt Nam** có 57 video YouTube từ 49 kênh, 26 nhóm tên do máy ghép, **0 listing TikTok Shop, 0 video TikTok, 0 chuỗi đủ hai ngày**. Lịch đã bật trong SQLite. Chưa có bằng chứng lịch đã chạy liên tiếp. Nhật ký hiện tại cũng chưa cho biết chính xác bao nhiêu trang TikTok đã được mở.

Mức đích đầu tiên là **10 listing US có ID và link, ít nhất 5 số bán nguyên đúng phạm vi sản phẩm, 5 video TikTok có ID và tài khoản**. Đây là ngưỡng thử kỹ thuật do OneLab đề xuất. Nếu Shop đạt và TikTok Video chưa đạt, báo riêng từng nguồn. YouTube vẫn giúp tìm ý tưởng, nhưng không được dùng để đánh dấu TikTok đã chạy.

**Hai phát hiện thay đổi thứ tự làm việc**

- Trong [mẫu trang web đã lập chỉ mục](NGHIEN-CUU.md#3-trang-thị-trường-có-gì-để-đọc), ba trang ngành có 39/71 nhãn sold đủ chữ số. Bảng bán chạy có 0/19. Chọn trang ngành để thử tìm ID có thể đo lại.
- Trong [thử nghiệm DOM ngoại tuyến](NGHIEN-CUU.md#2-thử-trực-tiếp-trên-mã-hiện-tại), khi thẻ sản phẩm thiếu số bán, bộ đọc có thể nhặt số của cửa hàng. Phải khóa lỗi này trước khi mở rộng số trang.

## Kết quả người bán sẽ nhìn thấy

Người bán mở Discovery, bấm **Tìm sản phẩm** một lần sau bước cấp quyền cần thiết. Không phải nghĩ sẵn tên sản phẩm, chép cURL, đưa cookie hoặc nhấn icon trên từng trang. OneLab khởi đầu bằng nhóm hàng đã cấu hình. Nếu nguồn yêu cầu người dùng đăng nhập hoặc xác minh, hiển thị đúng nguồn và chờ trong thời gian giới hạn. Tự động chạy hằng ngày là một lựa chọn riêng, có thể tắt.

Mỗi dòng có tên, loại sản phẩm, link gốc, thị trường, nguồn, thời điểm quan sát, giá nếu rõ, nội dung bộ đếm đúng như nguồn hiển thị và lần gần nhất đọc lại được. Có thể mở danh sách video, xem người đăng và căn cứ gắn với sản phẩm. Tách ba câu hỏi.

1. **Có sản phẩm nào đáng xem?** Có listing cụ thể và bằng chứng sản phẩm tồn tại. Tìm kiếm theo tên chỉ tạo liên hệ cùng chủ đề.
2. **Có dấu hiệu tăng?** So cùng ID, cùng nghĩa chỉ số và cùng thị trường qua các mốc hợp lệ. Khi thiếu mốc, trả lời “Chưa đủ dữ liệu”. Nhãn rút gọn vẫn giúp tìm sản phẩm.
3. **Có thể thử nội dung organic?** Video có liên kết sản phẩm hoặc người bán đã đối chiếu đúng mẫu là bằng chứng mạnh hơn video cùng từ khóa. Để nguồn traffic ở trạng thái chưa rõ nếu thiếu thông tin về quảng cáo. P0 chưa xác nhận doanh thu, lợi nhuận, số đơn hay khả năng bán bằng organic.

## Lộ trình theo kết quả

| Mốc | Công việc | Quyết định sau mốc |
|---|---|---|
| 0–2 giờ kỹ thuật | Xác nhận khả năng dùng nguồn, ghi mốc gốc, thử tối thiểu một trang ngành, một sản phẩm và một trang video trong phạm vi được phép. So màn hình với kết quả bộ đọc. | Nếu thiếu quyền, dừng riêng nhánh đó và chuyển ngay sang kiểm tệp được phép cùng kiểm thử ngoại tuyến. Nếu chỉ thấy trang xác minh, chưa có bằng chứng để viết bộ quét lớn. |
| Ngày kỹ thuật 1 | Sửa lỗi lấy nhầm số shop, giữ nguyên ID, ghi lý do rơi từng thẻ, lưu mẫu đầu vào kho thử. Chọn nhóm ID cố định để đo lại. | Chỉ sang tự động hóa khi trích và lưu đúng. Bắt đầu đồng hồ D0 ngay khi có mẫu thật đầu tiên. |
| D1 và D2 sau D0 | Đọc lại danh sách cố định vào cùng giờ, kể cả ID biến mất khỏi trang ngành. So hai khoảng liên tiếp, thử khởi động lại và lỗi nguồn độc lập. | Nếu thiếu số nguyên, giữ chức năng tìm ứng viên và công khai tỷ lệ đo được. Nếu thiếu ID, sửa đường lấy dữ liệu trước. |
| Sau khi lặp được | Mở thêm sắp xếp nhà cửa và bộ thủ công. Chạy một lệnh từ Discovery rồi thử lịch tự động khi máy đang mở. | Chỉ bật mặc định cho nguồn được phép và đã qua nghiệm thu. Chạy thử 7 ngày liên tục, tính cả ngày ứng dụng tắt. |
| Cuối tuần thử | Lấy mẫu ngẫu nhiên, đối chiếu lại, kiểm tra mất dữ liệu, thao tác thủ công, chi phí và tỷ lệ đọc lại. | Chọn tiếp tục, giảm phạm vi, đổi nguồn hoặc dừng. Không chuyển sang chấm điểm nếu chưa qua cổng dữ liệu. |

Một ngày kỹ thuật tính 8 giờ làm việc. D0, D1, D2 là các ngày quan sát thật theo UTC. Thời gian chờ quyền và chờ mốc ngày không nằm trong giờ lập trình. Không thể rút gọn lịch sử thật bằng cách chạy liên tục trong vài phút.

## Phương án thu thập

| Thứ tự | Cách thử | Khi nào dùng |
|---|---|---|
| 1 | Kiểm tra trang ngành US và trang chi tiết bằng trình đọc hiện có. So kết quả hiển thị với một lần đọc HTML qua HTTPS nếu nguồn cho phép cả hai. | Ưu tiên đường đơn giản nhất trả đủ đúng ID. HTML thiếu thẻ, phản hồi xác minh và sai khu vực là ba tình huống khác nhau. |
| 2 | Dùng Chrome người bán có sẵn qua tiện ích Social khi nguồn cho phép tự động hóa và dữ liệu chỉ hiện sau khi hiển thị trang. | Xác minh tính khả thi trên một tab trước khi bổ sung quyền và hàng đợi. Không tự chuyển kênh để lách chặn. Playwright với hồ sơ riêng tiếp tục dùng cho kiểm thử. |
| 3 | Tự đọc tệp xuất được phép từ một thư mục riêng, hoặc nguồn catalog được đối tác cho phép. Đánh dấu rõ phạm vi shop của mình, affiliate hay danh mục nhà cung cấp. | Đường dự phòng khi trang không khả dụng. Cần mẫu thật và lịch cập nhật. Tệp người dùng tải thủ công chỉ đạt mức hỗ trợ nhập. Catalog chỉ cho biết hàng và giá. |
| 4 | Giữ nguồn YouTube đang có và bằng chứng cộng đồng hoạt động độc lập. | Cho phép nghiên cứu ý tưởng trong lúc chờ Shop. Không thêm API thương mại, không đổi luồng Google Ads, không mua dữ liệu. |

Điều khoản, phạm vi và tình trạng kiểm chứng từng đường nằm trong [nghiên cứu](NGHIEN-CUU.md#quyền-và-phương-án-thay-thế). Đăng nhập Chrome chỉ giải quyết việc hiển thị trang. Hiện chưa xác minh OneLab có quyền tự động thu thập TikTok US. Nếu cả đường đọc được phép và tệp hợp lệ đều vắng mặt, kết luận **P0 TikTok đang bị chặn ở nguồn**. Vẫn có thể hoàn thành bộ kiểm thử, ghi nhận lỗi và đường dữ liệu độc lập.

## Luồng kỹ thuật đề xuất

```mermaid
flowchart TD
    A["Một lần bấm hoặc lịch đã bật"] --> B["Tạo lượt, kiểm tra quyền và giới hạn từng nguồn"]
    B --> C["Danh mục Shop US và ID cần đo lại"]
    B --> D["Video TikTok theo ngành và ID đã thấy"]
    B --> E["YouTube hiện có hoặc tệp được phép"]
    C --> F{"Có dữ liệu đúng phạm vi?"}
    D --> F
    E --> F
    F -->|Có| G["Đọc từng thẻ, kiểm tra ID, đơn vị, thời gian và nguồn"]
    F -->|Thiếu| H["Ghi nguyên nhân và giữ mốc trước"]
    G --> I["SQLite local lưu bản quan sát và nguồn phát hiện"]
    I --> J["Đưa ID vào danh sách đo lại"]
    J --> B
    I --> K["Radar tách dữ liệu mới, cũ, chưa đo được và liên hệ chưa chắc"]
    H --> K
```

Mũi tên từ danh sách đo lại trở về lượt quét chỉ chạy khi đến hạn ngày sau. Giữ một tiến trình điều phối local và một cơ sở dữ liệu. Chưa có lý do đưa lên VPS, mua proxy, mở hàng loạt trình duyệt hay thay toàn bộ ứng dụng.

## Khi nào gọi là hoàn thành

- **Đọc được** khi mở được link nguồn, kiểm tra đúng ID, đúng đối tượng, lưu rồi mở lại được mẫu thật. Đo riêng Shop và Video.
- **Theo dõi được** khi đọc lại cùng ID qua ít nhất hai ngày, biết mẫu nào đã mất, đủ điều kiện tính chênh lệch và phân biệt được số 0 với thiếu dữ liệu.
- **Chạy tự động được** khi vượt [bài thử 7 ngày](NGHIEM-THU.md), không cần thao tác từng trang, không phát sinh phí và báo đúng mọi khoảng trống. Chỉ nhận P0 đầy đủ khi **cả Shop lẫn TikTok Video** qua bài thử nguồn thị trường. Dữ liệu của một tài khoản có nhãn nghiệm thu riêng.

**Việc mở đầu cho lần triển khai tiếp theo** là A01 → A02 trong [TASKS.md](TASKS.md). Nếu chưa có quyền chạy thật, làm B01 và B02 ngay trên dữ liệu thử, đồng thời xác định tệp nào có thể cung cấp dữ liệu thật. Chưa thay đổi ứng dụng hoặc lịch chạy trong lần lập kế hoạch này.

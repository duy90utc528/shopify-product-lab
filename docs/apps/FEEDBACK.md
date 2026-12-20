# Từ phản hồi đối thủ đến nhiệm vụ cho Codex

**Mục tiêu của Muse** là chọn một tác vụ mà khách hàng thực sự muốn cải thiện, kiểm tra cách đối thủ đang giải quyết và bàn giao một thay đổi có thể kiểm thử. Kết quả đầu tiên là đặc tả để xem xét. Quyết định phát triển còn phụ thuộc vào [bằng chứng từ khách hàng](README.md).

## Thử ngay với Android

Sau khi tải nhánh `app-intelligence`, mở [app-studio.html](../../app-studio.html) bằng Chrome hoặc Edge. Chọn **Ghi chú PDF bằng bút trên Android → Phản hồi đối thủ → Nạp 9 phản hồi mẫu**. Tìm **Khôi phục ghi chú sau gián đoạn**, bấm **Chọn để lập nhiệm vụ** và đọc nguồn E001. Kiểm tra ba yêu cầu, câu hỏi còn mở và các tệp dự kiến. Chọn **Lưu phiên** trước khi **Tải gói giao việc**.

Có thể tạo một trang HTML đã chọn sẵn tình huống bằng Node từ 22.13 trong thư mục repo. Không cần cài thêm gói. Dùng tên tệp mới mỗi lần.

```sh
node scripts/onelab-cli.mjs app-studio --demo --study reading --feedback demo --focus recovery --agent codex --html onelab-studio-reading.html
```

Xem [năm nhiệm vụ mẫu](EXAMPLE-TASKS.md). Trong [bài đăng về Acrobat trên Android](https://community.adobe.com/%EC%A3%BC%EC%9A%94-%EC%9D%B4%EC%8A%88-772/adobe-acrobat-android%EC%97%90%EC%84%9C-pdf-%EC%86%90%EA%B8%80%EC%94%A8-%ED%95%84%EA%B8%B0%EA%B0%80-%EC%A0%80%EC%9E%A5%EB%90%98%EC%A7%80-%EC%95%8A%EA%B3%A0-%EC%82%AC%EB%9D%BC%EC%A1%8C%EC%8A%B5%EB%8B%88%EB%8B%A4-1650998), người dùng mô tả phần viết tay mới nhất biến mất sau lỗi khi đóng tệp. Nguyên nhân chưa rõ. Đề xuất thử lưu bản nháp cục bộ là giả thuyết thiết kế của OneLab. Tiêu chí kiểm tra là mở lại ba lần vẫn có đúng hai nét ở trang 2, không nhân đôi, không sửa bản gốc. Giả lập thêm lỗi hết dung lượng và bản nháp hỏng.

## Đợt đọc nguồn ngày 20/12/2026

| Nhóm | Đã đọc | Vấn đề trong kỳ | Những việc cần xác minh |
| --- | ---: | ---: | --- |
| `pdfdesk` · PDF-XChange Editor trên Windows | 6 | 3 | [OCR bỏ sót một hàng số](https://forum.pdf-xchange.com/viewtopic.php?p=201669), khả năng chỉnh sửa sau OCR, thiếu ngôn ngữ |
| `reading` · Acrobat và Xodo trên Android | 9 | 4 | Khôi phục nét, [sửa từng nét](https://www.reddit.com/r/Acrobat/comments/1x21s5g/adobe_acrobat_on_android_tablet/), ẩn thanh công cụ, [độ trễ khi học](https://www.reddit.com/r/androidapps/comments/1tx0676/xodo_alternatives_free_or_1_time_purchase/) |
| `history` · [Clipper trên Android](https://play.google.com/store/apps/details?id=org.rojekti.clipper) | 3 | 2 | Trở lại công việc sau quảng cáo và trạng thái sau khi khởi động lại |

Tổng cộng 18 mục công khai trên 4 ứng dụng. Có 9 tín hiệu thuộc 9 chủ đề, mỗi chủ đề chỉ có một mục đạt điều kiện. Cả 9 đều có **bằng chứng mỏng**. Chín mục còn lại bao gồm phản hồi tích cực, trường hợp đã xử lý, quá cũ hoặc không khớp phạm vi. Ví dụ, [một lỗi khác ở cuối lượt OCR đã được xử lý sau cập nhật](https://forum.pdf-xchange.com/viewtopic.php?p=206493). Không thể từ đó kết luận việc bỏ sót chữ số đã được sửa.

Dữ liệu là [bản tóm tắt đã đọc thủ công](../../app-feedback-pilot.js), có ngày kiểm tra và URL. Trang cửa hàng có thể hiển thị nhóm đánh giá khác vào lần sau. Đây là mẫu chọn lọc, chưa tái hiện trên thiết bị. Mẫu này khác với danh mục 200 ứng dụng và các từ khóa gợi ý của bộ thu thập. Không có cơ sở tính tỷ lệ lỗi, thị phần hay doanh số. Tại thời điểm thử, cả ba nhóm có 0 khách trực tiếp đồng ý thử và 0 người chấp nhận giá. Kết quả tính theo ngày thực khi mở lại.

## Thu thập, đối chiếu và phân loại

1. Mở phiên đã xuất từ [nghiên cứu ứng dụng](../../app-intelligence.html). Trong **Phản hồi đối thủ → So sánh ứng dụng**, kiểm tra tên, nền tảng và mã cửa hàng. Dùng các liên kết tìm phàn nàn, tính năng còn thiếu và bản sửa. Khi bấm, trình duyệt mở Google với tên app công khai, hệ điều hành, mốc thời gian và từ khóa. Tự đọc trang gốc và kiểm tra quyền sử dụng. Xưởng không tự quét toàn bộ cửa hàng.
2. Chọn **+ Ghi** ở ứng dụng tương ứng hoặc **Nhập reviews.csv**. Kiểm tra ngày, phiên bản, cách tái hiện, việc khách muốn làm, cách khắc phục và phản hồi của nhà phát triển. Đọc cả đánh giá tích cực. Chỉ ghi tóm tắt đã loại danh tính. Trong **Đọc và phân loại**, đánh dấu phàn nàn, thiếu tính năng, tác vụ chưa giải quyết, hài lòng, đã xử lý hoặc loại trừ. Một mục có một vấn đề chính.
3. Xem lại gợi ý chủ đề dựa trên từ khóa. Có 14 nhóm dựng sẵn và lựa chọn **Vấn đề khác** để đặt tên tính năng riêng. Dùng cùng tên để nhóm các phản hồi liên quan. Với tính năng riêng, nhập cụ thể mục tiêu, giải pháp khác biệt, dữ liệu thử và tiêu chí chấp nhận trong **Phạm vi**. Những thông tin đó được dùng để soạn nhiệm vụ. Kiểm tra sự phù hợp của mẫu với tình huống thực tế.
4. Đối chiếu số nguồn, bản sửa, công sức và nhóm khách. Chọn một vấn đề để lập nhiệm vụ. Nếu từng duyệt trước đó, lưu phiên cũ trước khi đổi phạm vi hay phản hồi. Thay đổi này tạo phiếu mới và đưa công việc về bước đặc tả. Bằng chứng đã hết hạn có thể làm tạm dừng bàn giao.
5. Kiểm chứng trực tiếp với nhóm khách và dựa vào [quy trình khảo sát](README.md). Hỏi về lần gần nhất gặp vấn đề, cách đang dùng, tổn thất, lý do chuyển ứng dụng và người duyệt chi phí. Không tự nhắn người viết đánh giá. Chỉ ghi nhận phản hồi tự nguyện qua kênh phù hợp. Kết quả công khai không làm tăng số người thử hay trả tiền.

### Dữ liệu đầu vào

- `reviews.csv` theo Replica có các cột `source,url,date,rating,text`. Dùng CSV UTF-8, dấu phẩy, đặt phần có dấu phẩy hoặc xuống dòng trong dấu ngoặc kép. Cần `url` HTTPS và `text`. Chọn một mã cửa hàng khi nhập hoặc thêm cột `app` cho từng dòng. Ngày ở dạng `YYYY-MM-DD` hoặc `YYYY-MM`, điểm sao là số nguyên 1–5, có thể để trống. Tối đa 1.000 mục trong hồ sơ, 4 MB cho tệp CSV.
- Tất cả dòng CSV ban đầu đều **chờ đọc**. Dòng thiếu nội dung, sai URL, ngày hay sao bị bỏ và đếm. Nội dung trùng sau chuẩn hóa, cùng nguồn thảo luận hoặc cùng tóm tắt chỉ tính một lượt. Các đánh giá khác nhau trên cùng trang cửa hàng có thể dùng chung URL. Cần rà lại các trường hợp trùng giữa nhiều trang. Chỉ dùng tên miền để tính độ đa dạng nguồn. Trích đoạn văn bản dùng tạm trên giao diện. Bản lưu chỉ chứa thông tin nguồn, dấu nhận diện để loại trùng và tóm tắt đã nhập. Dòng lệnh bỏ trích đoạn sau khi đọc.
- **Xuất hồ sơ phản hồi** tạo JSON `onelab-feedback-1`. Dùng **Nhập JSON** để gộp hồ sơ cùng nhóm hoặc **Mở hồ sơ / phiên** để tiếp tục nguyên phiên cũ. Kiểm tra nguồn trước khi tin cờ đã đọc của tệp nhập. Giữ bản gốc, thông tin liên hệ, phiên và HTML riêng ở máy. Kiểm tra URL, ghi chú và nội dung ZIP trước khi chuyển.
- `features.csv` dùng các cột `feature,area,priority,original,clone,notes`. Lập ma trận cho một đối thủ tham chiếu mỗi lần, tối đa 180 dòng. Chỉ ghi `original=yes` nếu đã quan sát được chức năng. Ưu tiên `must/should/could` có trọng số 3/2/1. `clone=yes/partial/no` được 1/0,5/0 phần trọng số. `skip` cần lý do. Tính năng riêng và mục bỏ qua không tính vào mẫu số. Không có gì để đối chiếu thì hiển thị **chưa đo**. Đề xuất US1 chưa kiểm tra được ghi ngoài điểm. Trạng thái này chưa xác nhận bên nào có hoặc thiếu chức năng.

### Cách ưu tiên nghiên cứu

Tính trên phàn nàn, yêu cầu và nhu cầu chưa được đáp ứng đã đọc, đúng nhóm, trong 548 ngày. Nếu chỉ có tháng thì cả tháng phải nằm trong kỳ. Giữ phản hồi trái chiều và bản sửa để đối chiếu. Tín hiệu cũ hoặc thiếu ngày không mở nhiệm vụ. Mốc này tách biệt với kỳ 90 ngày đo nhu cầu mua.

Mỗi mức từ 1 đến 5 sao đóng góp lần lượt 1, 0,8, 0,6, 0,4 và 0,2 điểm. Thiếu sao dùng 0,6. Chia tổng cho công sức ước tính S = 1, M = 2, L = 3. Nhóm đạt ít nhất ba phản hồi từ hai tên miền được xếp trước, sau đó so điểm. Các ngưỡng và công sức là giả định của OneLab để sắp thứ tự tìm hiểu. Tên miền khác nhau vẫn có thể do cùng một người đăng.

## Bàn giao và kiểm tra

- `replica/feedback.md` liệt kê đối thủ, nhóm vấn đề, nguồn được chọn và bằng chứng trái chiều. `replica/features.csv` hỗ trợ đối chiếu chức năng. `replica/test-plan.md` liệt kê kiểm thử luồng chính, lỗi, hủy và kiểm tra lại bản sửa.
- `.specify/memory/constitution.md` nêu nguyên tắc dự án. Trong `specs/001-<chủ-đề>/` có `spec.md`, `research.md`, `plan.md`, `tasks.md` và `checklists/requirements.md`. Đặc tả đề xuất tách khỏi `SPEC.md` tại thư mục gốc do người nhận phiếu hoàn thiện. Làm rõ Q1–Q3 hoặc báo vướng mắc trước khi đề xuất viết mã.
- `TRACE.json` nối nguồn E với US1, từng yêu cầu FR, tệp đích, nhiệm vụ triển khai và kiểm thử. OneLab kiểm tra tham chiếu, trùng mã, thứ tự phụ thuộc và độ phủ kiểm thử trước khi xuất. `authorized` cho biết nhiệm vụ được giao trong phiếu hiện tại, `completed` chỉ cập nhật sau khi duyệt. Đối chiếu với `TASK.md`. Ở bước đặc tả, cả năm nhiệm vụ lập trình và kiểm thử đều là dự thảo.
- Với [quyền sản xuất nội bộ](REVIEWS.md), chủ dự án có thể duyệt lập trình và kiểm thử trên dữ liệu mẫu sau khi duyệt đặc tả một tính năng. Quyền này dừng trước khi thử với khách.
- Với luồng xét nhu cầu, cần đủ tín hiệu từ tối thiểu ba yêu cầu ở hai cộng đồng, ba người đúng nhóm xác nhận vướng mắc và đồng ý thử, hai người chấp nhận mức giá nghiên cứu, trong đó ít nhất một người qua kênh còn hợp lệ. Chủ dự án duyệt nguyên mẫu riêng. Đây là điều kiện thử, chưa phải đơn hàng.
- Khi đủ điều kiện, giao T001–T004 cho Codex theo thứ tự để viết kiểm thử, xử lý, giao diện và kiểm thử giao diện Flutter. Bước xác minh riêng chỉ giao T005. Trả `RESULT.json` theo mẫu kèm trạng thái `done` và `proof` cho mỗi mã được giao. Bước kiểm thử cần cả `QA.json` đúng phiếu. Chỉ chấp nhận sau khi đọc kết quả thực. Nếu trả về lập trình, các dấu hoàn thành bị đặt lại. Tệp JSON không xác thực danh tính hoặc tự chứng minh đã chạy kiểm thử.
- [Hướng dẫn vận hành](STUDIO.md) mô tả cách mở Codex, kiểm tra phiếu, giữ lại mã đã làm và tiếp tục với Antigravity. Chỉ chia sẻ thư mục `handoff/` đã rà soát. Không giải nén đè lên OneLab.

## Dòng lệnh cho Muse

Chạy từ thư mục repo. Lệnh đầu chỉ in kết quả cho Windows. Lệnh thứ hai tạo một thư mục mới cho phiếu Android. Nếu `.onelab-studio` đã tồn tại, dùng đầu ra con mới như `.onelab-studio/reading-02`.

```sh
node scripts/onelab-cli.mjs app-studio --demo --study pdfdesk --feedback demo --focus ocr
node scripts/onelab-cli.mjs app-studio --demo --study reading --feedback demo --focus recovery --out .onelab-studio
```

Với dữ liệu riêng, thay `--demo` bằng `--file research.json`. Dùng `--feedback reviews.csv --app com.adobe.reader` để nhập dữ liệu chờ đọc. Mở giao diện để duyệt và xuất `feedback.json`. Dùng `--feedback feedback.json --features features.csv` để xem `findings.themes`, rồi chọn `--focus` bằng ID tương ứng. Nếu đã có phiên thì dùng `--session session.private.json`. Chỉ dùng `--feedback demo` với nhóm phù hợp trong dữ liệu mẫu.

MCP `plan_app_handoff` chỉ tạo bản xem trước. Thử với tham số sau.

```json
{"demo":true,"study":"reading","feedback":"demo","focus":"recovery","agent":"codex"}
```

## Phạm vi tích hợp

OneLab triển khai bằng JavaScript dựa trên quy trình [Replica Skill](https://github.com/Jakeschincariol/replica-skill/tree/77c9436fb3d18c3d58169efb8caf4fe906b0dc51) và định dạng tài liệu của [GitHub Spec Kit](https://github.com/github/spec-kit/tree/ef49c03881f773da55019f50bc41156a6334ec43). Có thể trao đổi CSV và đọc tài liệu trực tiếp bằng Codex. Xưởng không cài hoặc gọi skill gốc hay CLI Specify, không tự kiểm tra giao diện ứng dụng đối thủ hoặc thu thập toàn bộ đánh giá. OneLab yêu cầu người đọc xác nhận, loại tín hiệu cũ khỏi đề xuất, tính thêm công sức, phân tách xét duyệt và giữ nguyên văn đánh giá ngoài gói bàn giao.

Thử tương thích cục bộ bằng ma trận giả lập gồm một mục must hoàn thành, một should làm một phần, một could còn thiếu, một đề xuất và một mục bỏ qua. OneLab và `replica-diff/parity.py` của bản trên cùng tính 4/6, tức 66,7%. Đây là phép thử trao đổi dữ liệu.

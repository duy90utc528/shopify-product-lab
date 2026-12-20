# Xưởng ứng dụng OneLab · Muse, Codex và Antigravity

Dùng [Xưởng ứng dụng](../../app-studio.html) sau khi tải repo. Giao diện chạy trực tiếp trên máy và có sẵn hồ sơ thử Windows, Android. Dữ liệu thực tế chỉ lấy từ hồ sơ bạn mở. Gói ZIP có thể đưa cho công cụ viết mã sau khi kiểm tra nội dung. Việc chuyển tệp, gửi lệnh và duyệt kết quả do người vận hành hoặc Muse thực hiện trong phạm vi được giao. Không có tác nhân chạy ngầm.

## Từ phản hồi đến nhiệm vụ

Trong **Phản hồi đối thủ**, đọc các phản hồi riêng theo nhóm khách hoặc nhập `reviews.csv` và `features.csv`. Chọn một vấn đề đã kiểm tra để xuất thêm báo cáo Replica, bộ tài liệu theo Spec Kit và `TRACE.json`. Gói này có các liên kết nguồn và tóm tắt đã duyệt. Xem [quy trình, dữ liệu thử và lệnh cho Muse](FEEDBACK.md) cùng [ví dụ năm nhiệm vụ Android](EXAMPLE-TASKS.md).

## Lần đầu

1. Trong [Nhu cầu ứng dụng](../../app-intelligence.html), chọn một công việc và bấm **Xuất phiên riêng**. Mở **Xưởng ứng dụng → Mở hồ sơ / phiên** và chọn JSON vừa xuất. Đường dẫn tên xưởng chỉ chọn nhóm trong bộ dữ liệu mẫu. Nếu mở riêng xưởng trước, bạn cũng có thể mở trực tiếp JSON đã lưu từ nghiên cứu.
2. Trong **Phạm vi**, chọn tối đa 5 app cùng chủ đề, ghi hành vi thấy được, vướng mắc và cách giải quyết riêng. Kiểm tra bản quyền sử dụng tài liệu, hình ảnh và mã trước khi dùng. Sửa phạm vi tạo phiếu mới và bắt đầu lại từ đặc tả. Lưu phiên cũ trước nếu cần.
3. Chọn **Codex** hoặc **Antigravity**. Chọn **Lưu phiên** và cất tệp riêng. Bấm **Tải gói giao việc**. ZIP có hướng dẫn, yêu cầu, so sánh đã chọn, số tổng hợp và lịch sử duyệt liên quan. Khi chọn một vấn đề, kiểm tra thêm báo cáo nguồn và các tài liệu đặc tả. Không đưa thông tin định danh vào mô tả, ghi chú hoặc minh chứng. Kiểm tra lại nội dung trước khi chia sẻ.
4. Giải nén vào thư mục riêng của ứng dụng. Giữ bản sao công việc trước đó. Ở lượt tiếp theo chỉ cập nhật các tệp bàn giao, giữ lại đặc tả, mã và bằng chứng đã làm. Không giải nén đè lên chính repo OneLab hoặc hướng dẫn sẵn có của dự án khác.
5. Mở thư mục bằng công cụ được giao. Dùng nội dung `PROMPT.txt` trong một cuộc trò chuyện mới. [Codex](https://developers.openai.com/codex/guides/agents-md/) và [Antigravity](https://antigravity.google/docs/rules/?tab=ide) đều đọc được `AGENTS.md`. Gói chứa `TASK.md`, `PRODUCT.json`, `MUSE.md` và `RESULT.template.json`. Khi cần có thể mở Codex tại thư mục đã giải nén bằng lệnh dưới đây.

```sh
codex -C . "Read AGENTS.md and PROMPT.txt. Complete only this ticket."
```

Với Antigravity IDE, chọn **File → Open Folder** rồi đưa nội dung `PROMPT.txt` cho tác nhân. Chọn một công cụ làm mỗi lượt. Có thể đổi công cụ ở bước kiểm thử. Đổi người thực hiện, cập nhật nghiên cứu hoặc yêu cầu sửa sẽ thay mã phiếu. Báo cáo cũ không còn hiệu lực.

6. Nhận `RESULT.json` đúng mã phiếu, bước và người nhận. Trong mục **Nghiệm thu**, nhập báo cáo, xem sản phẩm và bằng chứng rồi duyệt hoặc yêu cầu sửa. Ví dụ [bản đặc tả PDF cho Muse](SPEC-PDF.md). Tệp mẫu để trạng thái `blocked`. Chọn `done` sau khi hoàn thành, điền `summary` và `proof` trên một dòng. Mở lại phiên JSON đúng mã nếu đã đóng trình duyệt. Lưu phiên sau mỗi lần duyệt.

## Quy trình và giới hạn

| Bước | Bàn giao và điều kiện |
| --- | --- |
| Đặc tả | Có thể chuẩn bị SPEC.md từ giả thuyết. Phân biệt yêu cầu thực, phương án đề xuất và câu hỏi còn mở. |
| Nguyên mẫu | Sau khi duyệt đặc tả, chủ dự án chọn [quyền nội bộ](REVIEWS.md) cho một tính năng hoặc duyệt luồng đủ [bằng chứng 90 ngày](README.md). Giao một tác vụ có thể kiểm thử. |
| Kiểm thử | Chạy `node CHECK.mjs` tại thư mục gốc dự án Flutter đã xem xét. Kiểm tra đầu ra thật, nhập cả `RESULT.json` lẫn `QA.json`. Ba lệnh phải thành công cho đúng nền tảng và mã phiếu. |
| Dùng thử | Muse ghi nhận kết quả thực trên thiết bị, lỗi và phản hồi tổng hợp trong TRIAL.md. Không mời người dùng nếu chưa được phép. |
| Hồ sơ cửa hàng | Chuẩn bị STORE.md với tính năng đã kiểm tra, giới hạn, ảnh cần chụp và quyền truy cập. Đối chiếu chính sách hiện hành. Chưa ký hay tải lên cửa hàng. |

Phiên là JSON cục bộ. Phiếu và báo cáo kiểm thử giúp đối chiếu kết quả, không cung cấp xác thực người duyệt hay chữ ký số. Đọc lại dữ liệu mới khi có người rút đồng ý, khi đổi giá hoặc khi kênh hết hiệu lực. Chọn **Cập nhật từ nghiên cứu** để đưa dữ liệu mới vào. Dùng phiên mới nếu đổi nhóm, giá hay tác vụ. Không tự động đồng bộ qua mạng.

## Repo và công cụ cần cài

**Chỉ cần repo OneLab** để chạy xưởng. Giao diện dùng trình duyệt. Dòng lệnh dùng Node từ 22.13 và không cần `npm install`. Trước khi viết nguyên mẫu, lựa chọn mặc định là [Flutter SDK](https://docs.flutter.dev/install/manual). Với [Windows](https://docs.flutter.dev/platform-integration/windows/setup), kiểm tra Visual Studio và Desktop development with C++. Với [Android](https://docs.flutter.dev/platform-integration/android/setup), kiểm tra Android SDK, công cụ và thiết bị. Dùng `flutter doctor -v` xác minh máy phát triển. Có SDK chưa đảm bảo dự án sẽ build thành công.

| Repo tùy chọn | Công dụng |
| --- | --- |
| [replica-skill](https://github.com/Jakeschincariol/replica-skill) | OneLab đọc CSV, xếp nhóm vấn đề, so sánh độ phủ chức năng và lập kế hoạch kiểm thử theo quy trình Replica. |
| [RealWorld](https://github.com/realworld-apps/realworld) | Nhiều bản triển khai của một ứng dụng web để so sánh kiến trúc. |
| [Spec Kit](https://github.com/github/spec-kit) | OneLab sinh tài liệu đặc tả, kế hoạch, yêu cầu, nhiệm vụ và kiểm tra liên kết nguồn. |
| [Flutter samples](https://github.com/flutter/samples) | Tham khảo cách làm tính năng với Flutter. |
| [WinUI Gallery](https://github.com/microsoft/WinUI-Gallery) và [Compose samples](https://github.com/android/compose-samples) | Tham khảo hành vi điều khiển gốc của Windows và Android. |

[Danh mục](../../app-studio-sources.js) ghi phiên bản GitHub đã xem. Xưởng không tự tải mã, cài plugin hay trao quyền thực thi cho các repo trên. Kiểm tra điều khoản riêng của từng thành phần khi tái sử dụng.

## Lệnh cho Muse

Chạy tại thư mục gốc. Chọn đầu ra mới để không ghi đè. Lệnh đầu kiểm tra sơ bộ sự hiện diện của các công cụ từ PATH và các thư mục phổ biến.

```sh
node scripts/onelab-cli.mjs app-studio --doctor
node scripts/onelab-cli.mjs app-studio --repos
node scripts/onelab-cli.mjs app-studio --demo --study pdfdesk --agent codex --out .onelab-studio
node scripts/onelab-cli.mjs app-studio --session .onelab-studio/session.private.json --html .onelab-studio/onelab-studio.html
```

Nếu thư mục `.onelab-studio` đã có, dùng tên con mới, ví dụ `--out .onelab-studio/pdf-02`, rồi sửa đường dẫn phiên tương ứng. Thay `--demo` bằng `--file research.json` cho hồ sơ thật. Với Android có thể thử `--study photos --agent antigravity`. Lệnh `--out` tạo thư mục mới, tệp trạng thái, phiên riêng và thư mục `handoff/` khi được phép giao. Chỉ chuyển phần `handoff/` sau khi kiểm tra. Khi muốn thay người thực hiện, dùng `--session` với `--agent` mới. Để nhập lại bằng chứng dùng `--session` và `--sync research.json`.

Sau khi đọc kết quả thực, người phụ trách có thể ghi quyết định. Ví dụ yêu cầu chỉnh lại đặc tả của lượt đầu.

```sh
node scripts/onelab-cli.mjs app-studio --session .onelab-studio/session.private.json --result .onelab-studio/handoff/RESULT.json --decision revise --out .onelab-studio/revision-01
```

Các quyết định gồm `accept`, `revise` và `back` (trở lại bước lập trình từ kiểm thử trở đi). Duyệt kiểm thử cần thêm `--qa QA.json`. Nút duyệt nguyên mẫu của chủ dự án có trong giao diện. Lệnh không tự phê duyệt cho chủ dự án.

Nếu dùng MCP có sẵn của OneLab, công cụ `plan_app_handoff` nhận `{"demo":true,"study":"pdfdesk","agent":"codex"}` hoặc thay `demo` bằng `data` đã ẩn danh. MCP chỉ tạo bản xem trước đặc tả. Dùng CLI hoặc giao diện để giữ phiên thực tế và mã phiếu xuyên suốt. Chạy `node --test test/app-studio.test.mjs` để kiểm thử ngoại tuyến.

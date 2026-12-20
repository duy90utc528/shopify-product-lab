# Nhiệm vụ · Khôi phục ghi chú sau gián đoạn
Các nhiệm vụ lập trình là dự thảo. Không viết mã hoặc khởi chạy công cụ triển khai.

[Nguồn E001 trên diễn đàn Adobe](https://community.adobe.com/%EC%A3%BC%EC%9A%94-%EC%9D%B4%EC%8A%88-772/adobe-acrobat-android%EC%97%90%EC%84%9C-pdf-%EC%86%90%EA%B8%80%EC%94%A8-%ED%95%84%EA%B8%B0%EA%B0%80-%EC%A0%80%EC%9E%A5%EB%90%98%EC%A7%80-%EC%95%8A%EA%B3%A0-%EC%82%AC%EB%9D%BC%EC%A1%8C%EC%8A%B5%EB%8B%88%EB%8B%A4-1650998) · [Xem cách tạo gói cho Muse](FEEDBACK.md). Đây là đề xuất dựa trên một phản hồi trong kỳ. Chưa xác định nguyên nhân lỗi và chưa có khách trực tiếp đồng ý mua.

## User Story 1 (P1)
- [ ] T001 [US1] Tạo dữ liệu giả lập và viết kiểm thử thất bại trước khi sửa. Dùng PDF giả lập ba trang, thêm hai nét vào trang 2 và ngắt phiên sau lần lưu thứ hai. Tệp app/test/features/recovery/scenario_test.dart · FR-001, FR-003 · nguồn E001.
  - Phụ thuộc · Không · nghiệm thu · Kiểm thử chạy được và thất bại vì chưa có hành vi mong đợi. Ghi rõ kết quả mong muốn. Mở lại 3 lần vẫn thấy đúng 2 nét ở trang 2, không nhân đôi và không thay tệp đầu vào. Giả lập hết dung lượng hoặc bản nháp mới nhất bị hỏng. Báo chưa lưu, giữ bản tốt trước đó và cho thử lại.
- [ ] T002 [US1] Lưu từng phiên bản nét vẽ cục bộ theo tài liệu và mã trang. Xác nhận lưu sau khi ghi thành công. Khôi phục phiên hợp lệ gần nhất khi mở lại. Giả lập hết dung lượng hoặc bản nháp mới nhất bị hỏng. Báo chưa lưu, giữ bản tốt trước đó và cho thử lại. Tệp app/lib/features/recovery/controller.dart · FR-001, FR-003 · nguồn E001.
  - Phụ thuộc · T001 · nghiệm thu · Chạy flutter test test/features/recovery/scenario_test.dart từ app/. Mở lại 3 lần vẫn thấy đúng 2 nét ở trang 2, không nhân đôi và không thay tệp đầu vào.
- [ ] T003 [US1] Hiển thị đang lưu, đã lưu và chưa lưu. Cho xem trước, phục hồi hoặc bỏ bản nháp mà không sửa bản gốc. Nối vào điểm vào của ứng dụng trong app/lib/main.dart. Tệp app/lib/features/recovery/view.dart · FR-002 · nguồn E001.
  - Phụ thuộc · T002 · nghiệm thu · Hoàn thành bằng thao tác chạm trên Android, kể cả khi xoay màn hình.
- [ ] T004 [US1] Viết kiểm thử widget cho luồng chính, lỗi và hủy. Dùng PDF giả lập ba trang, thêm hai nét vào trang 2 và ngắt phiên sau lần lưu thứ hai. Tệp app/test/features/recovery/view_test.dart · FR-002, FR-003 · nguồn E001.
  - Phụ thuộc · T003 · nghiệm thu · Hoàn thành bằng thao tác chạm trên Android, kể cả khi xoay màn hình. Giả lập hết dung lượng hoặc bản nháp mới nhất bị hỏng. Báo chưa lưu, giữ bản tốt trước đó và cho thử lại.
- [ ] T005 [US1] Đối chiếu từng yêu cầu trên thiết bị mục tiêu và ghi kết quả, phiên bản, cách tái hiện và lỗi còn lại. Tệp replica/test-plan.md · FR-001, FR-002, FR-003 · nguồn E001.
  - Phụ thuộc · T004 · nghiệm thu · Mở lại 3 lần vẫn thấy đúng 2 nét ở trang 2, không nhân đôi và không thay tệp đầu vào. Giả lập hết dung lượng hoặc bản nháp mới nhất bị hỏng. Báo chưa lưu, giữ bản tốt trước đó và cho thử lại.

## Dependencies & Execution Order
T001 → T002 → T003 → T004 → T005. Chủ dự án duyệt nguyên mẫu trước T001. T005 là bước đánh giá riêng.

## Đối chiếu yêu cầu với mã và kiểm thử
- FR-001 · triển khai T002 · kiểm thử T001 · xác minh T005
- FR-002 · triển khai T003 · kiểm thử T004 · xác minh T005
- FR-003 · triển khai T002 · kiểm thử T001, T004 · xác minh T005

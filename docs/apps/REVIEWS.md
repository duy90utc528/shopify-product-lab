# OneLab · Thu thập đánh giá, kiểm chứng giá và cấp quyền viết app

Muse cần trả lời ba câu hỏi trước khi đề xuất đầu tư thêm.

- **Khách vướng gì?** Đọc đánh giá của đúng phiên bản và nền tảng. Kiểm tra cách xử lý của nhà phát triển.
- **Ai có thể quyết định mua?** Hỏi ngân sách trước khi báo giá. Đối chiếu lại sau khi người đó tự nguyện hoàn tất tác vụ mẫu.
- **Có đơn nào thực sự được trả tiền?** Tách đơn theo sản phẩm, loại dữ liệu thử, đơn trùng, hoàn tiền và tranh chấp. Đối chiếu với nhà cung cấp.

Xem [kết quả chạy thử trên danh mục 200 ứng dụng](REVIEW-RUN.md). Các biểu mẫu không tự gửi dữ liệu. Mỗi lần mở rộng thử nghiệm hoặc tiếp cận khách cần đúng quyền đã được cấp.

## 1. Bộ thu thập theo lô

Chạy từ thư mục gốc nhánh `app-intelligence`. Dùng Node từ 22.13 và Python từ 3.10. Lệnh đầu đọc phần đánh giá hiển thị trên các trang giới thiệu Google Play tại thị trường Mỹ. Mặc định dùng danh mục công khai của OneLab. Thêm `--catalog research.json` cho hồ sơ riêng. Giữ cùng hồ sơ và thư mục khi chạy tiếp.

```sh
python -B scripts/app_reviews.py --run .onelab-apps/my-run --collect android
```

Hai lệnh dưới dùng trình duyệt Chromium của Playwright. Nếu môi trường Python chưa có, dùng `python -m pip install playwright` và `python -m playwright install chromium` trong môi trường phát triển phù hợp. Lệnh thứ nhất mở hộp đánh giá công khai và ưu tiên ứng dụng có điểm sao. Lệnh thứ hai chỉ đọc thẻ hiển thị trên trang công khai Microsoft Store.

```sh
python -B scripts/app_reviews.py --run .onelab-apps/my-run --collect play-dialog --limit 29
python -B scripts/app_reviews.py --run .onelab-apps/my-run --collect windows --limit 100
```

Muốn kiểm tra sâu hơn, chọn đúng sản phẩm. `--batches` nhận 1–5 lượt nạp công khai, dừng khi danh sách không tăng và giới hạn 100 mục mỗi trang ứng dụng. Tùy chọn `--app` có thể lặp. Dùng các lệnh lần lượt để tránh hai tiến trình cùng ghi chỉ mục.

```sh
python -B scripts/app_reviews.py --run .onelab-apps/my-run --collect play-dialog --app com.adobe.reader --app com.xodo.pdf.reader --batches 5
```

- Bộ thu chỉ truy cập mã ứng dụng có trong danh mục bằng URL dựng lại cho đúng cửa hàng. Kiểm tra robots.txt, chờ giữa các trang và dừng đợt khi bị chặn, đòi xác minh hoặc quá nhiều lỗi liên tiếp. Không đăng nhập, gửi đánh giá hay thực hiện giao dịch. Chỉ chạy khi có quyền dùng nguồn.
- Hệ thống lưu dấu nhận diện nội dung, ngày, sao nếu đáng tin, mã ứng dụng, nhóm vấn đề và tín hiệu giá. Không lưu tên, hồ sơ người viết hay nguyên văn vào cơ sở dữ liệu. Cùng nội dung chuẩn hóa trong cùng app chỉ ghi một lần. Các nhận xét ngắn giống nhau có thể bị gộp. Đánh giá đã sửa có thể được nhận diện như mục mới.
- Các lần truy cập thành công, trống và 404 đã ghi trong ngày UTC được bỏ qua khi chạy lại cùng chế độ. Lần chạy sâu dùng mốc riêng. SQLite tích lũy qua các ngày. Dùng thư mục mới nếu cần ảnh chụp riêng của một đợt. Không chạy lại để né giới hạn truy cập.
- Đây là mẫu do cửa hàng hiển thị. Khu vực, thứ tự, thiết bị và thời điểm có thể làm thay đổi kết quả. Mục trống hoặc không đọc được không chứng minh ứng dụng không có đánh giá. Với Microsoft Store, khi điểm hiển thị không khớp thuộc tính của thẻ, OneLab để trống điểm.
- [Google Play Developer API](https://developers.google.com/android-publisher/reply-to-reviews) yêu cầu quyền ứng dụng. [Microsoft Store Analytics API](https://learn.microsoft.com/en-us/windows/uwp/monetize/get-app-reviews) yêu cầu quyền truy cập dữ liệu nhà phát hành. Không dùng API của nhà phát hành để suy diễn toàn bộ dữ liệu đối thủ.

## 2. Nhập tệp lớn và xử lý hàng chờ

Dùng CSV UTF-8 đã được phép sử dụng, tối đa 1.000.000 dòng mỗi tệp. Chuẩn hóa thành các cột `app,date,rating,text`. `app` là mã cửa hàng đúng trong danh mục. Ngày dùng `YYYY-MM-DD` hoặc `YYYY-MM`. Điểm là số nguyên 1–5 nếu có. Đặt nội dung có dấu phẩy hay xuống dòng trong ngoặc kép. Không đưa tên, email hoặc số điện thoại vào tệp. Tệp nguồn do người vận hành quản lý riêng. Lệnh xử lý theo dòng và xuất tối đa 1.000 mục mỗi lô.

```sh
python -B scripts/app_reviews.py --run .onelab-apps/my-run --csv .onelab-apps/reviews.csv --batch 500
python -B scripts/app_reviews.py --run .onelab-apps/my-run
```

Lệnh cuối chỉ tạo lại báo cáo từ dữ liệu đã có. Mở `index.html` trong thư mục chạy để lọc theo cửa hàng, chủ đề, điểm thấp hoặc nhận xét về giá. `index.json` cung cấp số liệu cho Muse. Trong [Xưởng ứng dụng](../../app-studio.html), chọn nhóm khách và **Phản hồi đối thủ → Nhập JSON**. Chọn tệp `queue-<nhóm>-0001.json` trong chỉ mục. Để mở sẵn một lô cụ thể, có thể tạo trang HTML riêng.

```sh
node scripts/onelab-cli.mjs app-studio --demo --study reading --feedback .onelab-apps/my-run/queue-reading-0001.json --html onelab-studio-queue.html
```

Mỗi lô là hàng chờ. Lưu từng phiên, sau đó chỉ gộp các mục có liên quan vào bộ nghiên cứu cần dùng. Không cộng số liệu các nhóm dùng chung một nguồn. Tạo thêm nhóm đúng nền tảng và chủ đề cho những mục chưa ánh xạ, rồi xuất lại với `--catalog`. Lô mới có thể được sắp lại theo ngày. Dùng danh sách tệp trong chỉ mục mới nhất.

Các nhãn giá dùng từ khóa tiếng Anh và tiếng Việt. Mỗi đánh giá có tối đa một nhãn ưu tiên. Xem lại câu phủ định, điều kiện, loại thuê bao và tác vụ được mua. Bấm **Xem nguồn liên quan giá** để kiểm tra ngày, sản phẩm và cách xử lý. Không tìm lại được nhận xét thì giữ ở trạng thái chờ. Đánh giá cũ, thiếu ngày, đã xử lý hoặc bị loại không được tính là đầu mối giá trong 548 ngày. [Hai trường hợp đã đọc lại](PRICE-SIGNALS.json) có thể nhập vào nhóm `history`. Chỉ thay bản ghi chờ nếu mã ứng dụng, nguồn, ngày, sao và dấu nhận diện khớp.

## 3. Kiểm tra nhu cầu trả tiền qua hai lần hỏi

Tại [Nhu cầu ứng dụng](../../app-intelligence.html), chọn **Kết nối**. Kiểm tra đúng đối tượng, kênh đang cho phép khảo sát và quy định hiện hành. Chỉ chia sẻ biểu mẫu được người vận hành duyệt. Không gửi cả hồ sơ nghiên cứu. Có thể tạo trước biểu mẫu bằng CLI nếu kênh vẫn hợp lệ.

```sh
node scripts/onelab-cli.mjs app-study --demo --study reading --route sample --format survey --out survey-reading.html
node scripts/onelab-cli.mjs app-study --demo --study reading --route sample --format followup --out survey-followup-reading.html
```

1. **Hỏi ngân sách và giá**. Người tham gia nêu tình huống, công cụ hiện tại, quyền duyệt chi và số tiền tối đa trước khi thấy giá. Nhập 0 nếu chỉ muốn miễn phí, để trống nếu chưa biết. Bước kế tiếp mới hiển thị giá mua một lần và lựa chọn tham gia lần sau. Giá 6,99 USD cho `reading` và 29 USD cho `pdfdesk` là giả thuyết.
2. **Nhập phản hồi**. Người tham gia tự giữ mã và chọn có chuyển tệp hay không. Kiểm tra họ đúng đối tượng và chưa được đếm dưới mã khác. Đối với mẫu mới, chỉ tính người đúng nhóm, có vấn đề, muốn thử, chấp nhận giá, có quyền chi và ngân sách ban đầu đủ. Câu trả lời cũ chỉ là lời khai, không được tính vào chỉ số đủ ngân sách hay xác nhận lại.
3. **Hỏi lại sau dùng thử**. Chỉ thực hiện sau khi đủ quyền thử với khách, người đó đã đồng ý tham gia lần hai và có trải nghiệm thật. Người tham gia nhập mã cũ, cho biết có hoàn thành tác vụ và chọn mua, giữ giải pháp cũ hoặc chưa chắc. Dùng lại **Nhập phản hồi** để đối chiếu. Mỗi mã nhận một lần xác nhận. Kiểm tra cùng kênh, tính năng, giá, ngày và kết quả trước khi duyệt. Nếu họ đổi ý hoặc chưa hoàn thành, không tính vào nhóm vẫn chọn mua. Rút đồng ý bằng trạng thái từ chối trong nhật ký.
4. **Quyết định** hiển thị số ban đầu, đúng ngân sách, vẫn chọn mua sau dùng thử và đổi ý. Lưu JSON riêng sau mỗi lần duyệt. Trong xưởng, dùng **Cập nhật từ nghiên cứu** để đồng bộ. Phản hồi cho `recovery` không tăng số đồng ý giá cho `ink`. Không dùng khảo sát làm bằng chứng đã thanh toán.

## 4. Đối soát đơn của chính sản phẩm

Mở **Quyết định → Đối soát đơn hàng đã thanh toán**. Nhập SKU rồi chọn bản xuất đã loại danh tính. Cũng có thể dùng CLI. Không nhập khóa API, địa chỉ người mua hoặc số thẻ.

```sh
node scripts/onelab-cli.mjs app-study --demo --study reading --format orders --sku MY_PDF_SKU --orders .onelab-apps/orders.csv
```

CSV UTF-8 tối đa 4 MB, 25.000 dòng, đúng tám cột `order_id,sku,platform,date,currency,amount,status,environment`. Mỗi mã ẩn danh ứng với một dòng hàng duy nhất. Giữ cùng mã cho mọi sự kiện và gồm cả các điều chỉnh, hoàn tiền, hủy và tranh chấp. Dùng `android` hoặc `windows`, ngày `YYYY-MM-DD`, số tiền dùng dấu chấm.

Chỉ đếm đơn `live` đúng SKU và nền tảng, USD dương, có đúng một sự kiện `paid` hợp lệ trong kỳ. Bản sao giống hệt được gộp. Loại `refunded`, `partial_refund`, `disputed`, `chargeback` và `canceled`. Các trạng thái chưa rõ được tách riêng. Chỉ xuất số tổng hợp, không giữ mã đơn trong kết quả. Cần tự kiểm tra tính đầy đủ và nguồn gốc bản xuất với hệ thống bán hàng. Số đơn không phải số người mua duy nhất và không được dùng để tự cấp quyền.

## 5. Cấp quyền sản xuất

Chủ dự án có hai đường duyệt trong [Xưởng ứng dụng](STUDIO.md).

- Với một tính năng đã chọn có nguồn còn hiệu lực và đặc tả đã nghiệm thu, **Duyệt sản xuất và kiểm thử nội bộ** cho phép Codex thực hiện T001–T004 trên dữ liệu mẫu. Chỉ giao T005 khi đã duyệt phần lập trình. Quyền này không tạo phản hồi khách hàng. Sau xác minh, hệ thống dừng ở bước dùng thử cho đến khi đủ bằng chứng và được chủ dự án duyệt riêng. Chưa ký, thu tiền, gửi lời mời hay phát hành.
- Có thể tiếp tục duyệt nguyên mẫu theo luồng đủ điều kiện nhu cầu thông thường. CLI và MCP không tự xác nhận thay chủ dự án. Thay đổi phạm vi hoặc nhập phản hồi đối thủ tạo phiên duyệt mới. Nghiên cứu các lô mới ở phiên riêng để giữ nguyên phiếu đang lập trình.

Phiếu ZIP cho Codex không chứa sổ liên hệ. Giữ `SPEC.md` trong thư mục dự án khi cập nhật gói. Không ghi đè lên repo OneLab. `session.private.json` và HTML chứa phiên làm việc chỉ dành cho người điều phối. Phiếu và quyết định lưu cục bộ chưa có xác thực danh tính bằng chữ ký số.

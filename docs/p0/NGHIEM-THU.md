# P0 · Cách kiểm tra OneLab có thực sự lấy được dữ liệu

[Kế hoạch](README.md) · [Nghiên cứu](NGHIEN-CUU.md) · [Task](TASKS.md)

**Ngày lập 17/12/2026.** Các ngưỡng bên dưới là mục tiêu thử nghiệm đề xuất, chưa đạt. Lượt local đã lưu chỉ có một ngày YouTube. Không dùng mẫu HTML, dữ liệu lịch sử nhập tay, kết quả tìm kiếm web hay ảnh màn hình để thay cho lượt tự động thật.

## 1. Ghi mốc trước và sau

Trong PowerShell ở thư mục dự án, kiểm kê bản hiện tại bằng truy vấn chỉ đọc sau. Dùng cho schema 0017 và bản vẫn còn bảng tương thích. Nếu đã chuyển sang bảng mới, đối chiếu thêm sổ lượt, số ID và lần đo ở C01–C02. Không mở server chỉ để kiểm kê vì server có thể bắt đầu quét khi lịch đang bật.

```powershell
@'
import { DatabaseSync } from 'node:sqlite'
import { homedir } from 'node:os'
import { join } from 'node:path'
const dir = process.env.ONELAB_LOCAL_DATA_DIR || join(homedir(), '.onelab')
const db = new DatabaseSync(join(dir, 'workspace.sqlite'), {readOnly:true})
console.table(db.prepare('SELECT enabled, last_day, last_attempt, lease_until FROM product_radar_schedule').all())
console.table(db.prepare(
  "SELECT s.day, CASE s.source WHEN 'related' THEN 'youtube' ELSE s.source END AS platform, " +
  "COUNT(*) AS rows_seen, COUNT(DISTINCT json_extract(j.value,'$.id')) AS unique_ids, " +
  "COUNT(DISTINCT CASE WHEN json_type(j.value,'$.counter')='integer' " +
  "THEN json_extract(j.value,'$.id') END) AS ids_with_integer " +
  "FROM product_radar_scans s, json_each(s.records) j " +
  "GROUP BY s.day, platform ORDER BY s.day DESC, platform LIMIT 30"
).all())
console.table(db.prepare(
  "SELECT j.key AS job, json_extract(j.value,'$.state') AS state, " +
  "json_extract(j.value,'$.count') AS n FROM product_radar_schedule s, json_each(s.last_status) j"
).all())
db.close()
'@ | node --input-type=module -
```

Kết quả tham chiếu 17/12 trước triển khai là YouTube 61 dòng, 57 ID, 57 ID có số nguyên. Truy vấn không trả hàng cho nguồn chưa lưu dữ liệu. Cần xem cả bảng trạng thái trước khi kết luận. Không in cookie, thông tin đăng nhập, nội dung phiên, chuỗi mở workspace hoặc header xác thực.

## 2. Ca bắt buộc

Các ca ngoại tuyến dùng kho tạm hoàn toàn tách biệt, đồng hồ thử và trang HTML cục bộ. Mỗi dòng phải có kết quả đạt hoặc lỗi, phiên bản bộ đọc và mã task phụ trách.

| Ca | Dữ liệu hoặc thao tác | Kết quả bắt buộc |
|---|---|---|
| T01 · B02 | Một sản phẩm không có sold, bên cạnh là shop 550 Sold, 60+ Followers | Giữ ID, bộ đếm sản phẩm trống, không lấy 550 |
| T02 · B02 | Sản phẩm có 314 sold, cửa hàng 550 Sold | Sản phẩm ghi 314. Không cộng, không tráo |
| T03 · B02 | Ảnh alt Free shipping, tiêu đề thật trên liên kết, có hai giá | Đúng tiêu đề, giá trống nếu chưa xác định rõ giá hiện hành |
| T04 · B02 | Hai thẻ, liên kết trùng ID, một thẻ ẩn, một thẻ tải muộn | Đúng ID duy nhất của từng thẻ hiện, không rò số sang thẻ kế bên |
| T05 · B03 | ID 19 chữ số, slug đổi, có tracking, host giả, URL thiếu ID | ID không mất chữ số, bỏ tracking, khử trùng cùng ID, chặn host giả và URL thiếu ID |
| T06 · B03 | `0`, `1,234`, `2.1K`, `500+`, trống, âm, sai dấu phân cách | Hai số đầu đủ chữ số. Các ca còn lại giữ loại phù hợp hoặc từ chối, không suy ra giá trị nguyên |
| T07 · B02 | Video có likes, comments và tài khoản nhưng thiếu views | Giữ link và tài khoản. Lượt xem trống |
| T08 · C01 | Trang đầu yêu cầu xác minh, hai trang còn lại chưa mở | Một job bị chặn, hai job bỏ qua. Nguồn khác tiếp tục |
| T09 · D01 | HTTP 200 trả trang xác minh, hoặc trang không có thẻ hay thông báo rỗng | Tách xác minh với lỗi cấu trúc. Không ghi lần thành công có 0 sản phẩm |
| T10 · D01 | US chuyển sang vùng khác, hoặc PDP ID A chuyển sang PDP ID B | Ghi sai khu vực hoặc sai định danh. Không nối vào chuỗi cũ |
| T11 · C02 | A+B, rồi A+C, sau đó nhận lại chính batch thứ hai | Ba ID trong ngày. Lịch sử có nguồn gốc, không nhân bản lần gửi lại |
| T12 · C02 | Đã ghi thành công, lượt sau bị timeout hoặc hủy trong giao dịch | Không mất mốc trước, không thêm mốc 0, không thành công một phần ngoài dự kiến |
| T13 · C03 | Nâng cấp từ 0017, chạy lại, khôi phục bản sao | Giữ ID, thời gian và phạm vi cũ. Planner, Discovery và dữ liệu ngoài Radar còn nguyên |
| T14 · D02 | Origin sai, instance cũ, tab khác cửa sổ, payload quá lớn hoặc job hết hạn | Không ghi. Tiện ích không gửi dữ liệu vào workspace khác |
| T15 · D02 | Tab bị đóng, đổi URL, quyền bị thu hồi, worker ngủ, hủy khi chờ | Không đọc ngoài trang cho phép. Không đóng tab người dùng. Kết thúc hoặc phục hồi có kiểm soát |
| T16 · E01 | A vắng trong trang ngành D1, PDP A đo lại được | A có mốc D1 với nguồn PDP. Nếu PDP cũng vắng thì giữ D0 và lý do |
| T17 · E02 | Khởi động hai server, máy tắt một ngày, xuất hiện lỗi 429 | Một lượt giữ khóa. Không bù dữ liệu giả. Tôn trọng thời gian chờ. Ngày thiếu vẫn có trong mẫu số |
| T18 · E03 | Bộ đếm tích lũy đã xác nhận là 100 rồi 108 sau 24 giờ | Chênh lệch +8 của bộ đếm cùng ID. Không gọi là 8 đơn đã giao |
| T19 · E03 | 100 rồi 100, 97, 1.2K, trống, khác kỳ hoặc cách 10 phút | Lần lượt không đổi, giảm, làm tròn, thiếu, khác kỳ, quá gần. Chỉ trường hợp đầu là chênh lệch 0 hợp lệ nếu đủ thời gian |
| T20 · E03 | 100, trống, 120 qua ba ngày, cùng ID và nghĩa tích lũy | Nếu hợp lệ, chỉ nêu +20 giữa hai đầu và thiếu mốc giữa. Không gắn tăng liên tiếp |
| T21 · E03 | Cùng từ khóa nhưng một video demo găng tay, listing là con lăn | Chỉ cùng chủ đề. Không kết luận video bán được sản phẩm hay là organic |
| T22 · F02 | Hai báo cáo tuần chồng lấn, tệp nhập lặp và báo cáo cùng kỳ đã sửa | Không cộng trùng, không trừ thành số bán một ngày, giữ lịch sử điều chỉnh |
| T23 · F02 | Tệp đang ghi, ID dạng khoa học mất chính xác, header đổi, có công thức | Chờ hoàn tất hoặc từ chối có lý do. Không thực thi nội dung tệp và không ghi một phần |
| T24 · E04 | Python bị chặn, Chrome lưu được 10 ID, hôm sau chưa có mốc | Phân biệt lỗi Python, lần thành công Chrome và độ cũ của dữ liệu. Số cũ không trở thành số mới |

Mẫu tối thiểu để tái hiện T01, chỉ dùng trong trình duyệt thử có mạng bị chặn và origin Shop giả lập.

```html
<main>
  <section>
    <a href="/us/pdp/roller/1234567890123456789">Pet hair roller</a>
    <div>$27.24</div>
  </section>
  <aside>
    <a href="/us/store/demo">Demo Store</a>
    <div>550 Sold</div><div>60+ Followers</div>
  </aside>
</main>
```

Kiểm tra đang có bằng `node --test test/product-radar.test.mjs`. Sau khi làm B01 chạy thêm `python scripts/qa-radar-cards.py`. Trước khi ra bản thử chạy `npm.cmd test`, QA giao diện và phục hồi trên kho tạm. Ca liên quan nhánh không được triển khai ghi “không áp dụng” kèm lý do. Ca bắt buộc của nguồn đã chọn mà chưa thử thì vẫn để mở.

## 3. Cách đo trên dữ liệu thật

1. **D0.** Ghi danh sách đầu vào trước khi đọc tự động. Trên cùng trang, cùng lần hiển thị và cùng thị trường, người kiểm tra lập danh sách thẻ hợp lệ trong vùng thử, tối đa 24 ID đầu mỗi trang. Đối chiếu bằng mắt 10 thẻ Shop và 5 thẻ video đầu tiên, sau đó kiểm thêm các ID cần để đủ 5 số nguyên. Đánh dấu mẫu chọn thêm. Không thay đổi mẫu để làm đẹp tỷ lệ.
2. **Khóa danh sách đo lại.** Chọn 5 listing có số đầy đủ đầu tiên, 5 listing khác theo thứ tự xuất hiện, ưu tiên có cả dạng rút gọn, và 5 video đầu. Ghi các ID bị loại và lý do. Đủ số nguyên chưa chứng minh kỳ, nên ghi riêng loại chỉ số. Khi danh sách quá ít, ghi số thật và đánh dấu chưa đủ mẫu.
3. **D1 và D2.** Cùng khung giờ, thử lại các ID đã khóa. Việc xuất hiện ở ngành khác hoặc ở trang chi tiết chỉ được tính một lần. Ghi URL nguồn đã bỏ tracking, kết quả đọc, bộ đếm, độ chính xác và chênh giờ. Mẫu bị chặn, bị gỡ, không tìm thấy hoặc hết ngân sách vẫn nằm trong mẫu số. Ghi rõ lần nào phải can thiệp.
4. **Bảy ngày kế tiếp.** Khi D0–D2 đạt, mở ba ngành. Mỗi nguồn có ba tác vụ phát hiện/ngày, tổng 21 tác vụ/nguồn. Giữ nhóm đo lại 10 listing và 5 video để tính độ bền, ghi riêng các ID mới. Mỗi ngày kiểm tra ngẫu nhiên tối đa 5 ID mỗi nguồn, ưu tiên rút từ phần chưa kiểm. Ghi danh sách đã chọn trước khi so với trang gốc. Mỗi ngành cần ít nhất một mẫu kiểm. Có thể dùng cùng màn hình lúc thu thập để tránh sai khác do thời gian.

| Chỉ tiêu | Tử số | Mẫu số |
|---|---|---|
| Khả năng truy cập | Số tác vụ đúng trang, đúng vùng, đã thấy dữ liệu hoặc thông báo rỗng rõ | Số tác vụ đã thực sự thử |
| Tỷ lệ lấy đủ ID | ID hợp lệ khớp mẫu người kiểm tra | ID thật trong vùng thử đã xác định trước |
| Độ đúng | Dòng có ID, URL, chủ thể, tiêu đề và trường đã ghi đúng như nguồn | Số dòng rút kiểm. Ghi thiếu trường có thể đọc rõ cũng tính lỗi |
| Độ phủ số nguyên | ID có số hiển thị đầy đủ đúng đối tượng | Mọi ID hợp lệ đã nhận, kể cả ID thiếu số |
| Tỷ lệ tìm lại | ID gốc có mốc mới đúng đối tượng trong ngày | Toàn bộ ID gốc tới hạn |
| Tỷ lệ đo được | ID có đủ cặp mốc và ngữ nghĩa phù hợp | Toàn bộ ID gốc tới hạn. Báo thêm kết quả riêng trên nhóm số nguyên D0 |
| Hoàn thành lịch | Tác vụ có kết quả hợp lệ đúng ngày và không cần can thiệp | Toàn bộ tác vụ dự kiến, kể cả bỏ qua và máy tắt |
| Chi phí và thao tác | Số lần xác minh, lần bấm lại, lượt mở trang, số lần gọi nguồn tính phí và chi phí thực | Báo tổng theo ngày và theo nguồn, không tính kiểm tra QA là thao tác vận hành |

Mẫu số bằng 0 ghi “không đo được”. Không gộp ba nền tảng thành một tỷ lệ. Việc người kiểm tra bấm mở lại trang để đối chiếu khác với thao tác cần thiết để collector chạy.

## 4. Cổng nghiệm thu

| Mức | Điều kiện đề xuất | Nếu không đạt |
|---|---|---|
| G0 · Có đường vào | Phương thức và quyền phù hợp, mở đúng thị trường, thu được ít nhất một ID từ nguồn thật, ghi rồi đọc lại từ SQLite | Ghi rõ nguồn thiếu điều kiện. Kiểm thử ngoại tuyến tiếp tục |
| G1 · Phát hiện | D0 có ít nhất 10 listing và 5 video TikTok với link gốc, tỷ lệ lấy đủ ID từng nguồn ít nhất 80%, không gán nhầm ID hay số của shop. Ít nhất 5 listing có số nguyên để thử bước đo | Nếu thiếu số nhưng đúng ID thì ghi chỉ phát hiện. Nếu sai ID hoặc lẫn chủ thể thì chặn hiển thị số |
| G2 · Theo dõi | Cả D1 và D2 tìm lại ít nhất 8/10 listing và 4/5 video mỗi ngày. Mỗi khoảng 18–30 giờ có ít nhất 3/5 listing trong nhóm nguyên và 2/5 video có cặp chỉ số tương thích, đủ chữ số. Số không đổi là một cặp đo được | Ghi riêng nguồn chỉ theo dõi sự hiện diện hoặc nhãn rút gọn. Không đưa vào bảng tăng trưởng |
| G3 · Vận hành | Trong 7 ngày, mỗi nguồn hoàn thành tự động ít nhất 18/21 tác vụ phát hiện. Có dữ liệu thật ít nhất 6/7 ngày và cả ba ngành có ID mới ghi nhận trong tuần. Tìm lại ít nhất 56/70 lượt listing và 28/35 lượt video. Kiểm tối thiểu 20 dòng mỗi nguồn với độ đúng từ 95%, không lỗi nghiêm trọng | Chỉ định lỗi theo ngày, nguồn, ngành và phiên bản. Không quảng bá đã chạy tự động nếu phải thao tác từng trang |
| G4 · Bàn giao | Qua G0–G3 cho cả hai nguồn thị trường, không phí dữ liệu mới, không lộ phiên, không sai danh tính, không số tăng giả, khôi phục được, có biên bản thiếu sót | Chốt đạt một phần hoặc bị chặn. Tách kết quả tệp sở hữu và YouTube |

G3 đo vận hành tự động. Nếu một ngày phải đăng nhập hoặc xác minh thủ công thì những tác vụ phụ thuộc hành động đó của ngày ấy không tính là tự động. Nếu có tác vụ cần trợ giúp, báo rõ số lượt và không mô tả là chạy hoàn toàn không người giám sát. Ngưỡng dựa trên bộ thử nhỏ để quyết định kỹ thuật, không dùng để suy rộng tỷ lệ bao phủ thị trường.

**Dừng ngay nguồn bị ảnh hưởng** nếu phát hiện gán nhầm shop cho sản phẩm, nhầm vùng, ghi vào sai workspace, mất quyền, phát sinh phí ngoài cấu hình hoặc lộ thông tin phiên. Đánh dấu dữ liệu nghi vấn theo phiên bản và lượt, ngừng sử dụng trong đánh giá, giữ khả năng phục hồi. Không sửa số thủ công để qua cổng.

## 5. Biên bản cho từng đợt

Lưu báo cáo triển khai trong kho local riêng theo ngày. Không commit dữ liệu tài khoản hay tệp nguồn. Mẫu trống dưới đây không phải kết quả đã chạy.

| Ngày UTC | Phiên bản | Nguồn / ngành / cách đọc | Dự kiến / đã thử / bỏ qua | ID đọc đúng / ID mẫu | Tìm lại / tới hạn | Cặp đo được | Can thiệp / phí | Lỗi chính |
|---|---|---|---|---|---|---|---|---|
| D0 | — | — | — | — | Chưa đến hạn | Chưa đến hạn | — | — |
| D1 | — | — | — | — | — | — | — | — |
| D2 | — | — | — | — | — | — | — | — |
| Ngày thử 1–7, một hàng mỗi ngày và nguồn | — | — | — | — | — | — | — | — |

Kèm mã run, tệp đối chiếu đã loại thông tin nhạy cảm, mẫu số trên từng trang, tỷ lệ số nguyên, tỷ lệ thiếu trường, thời gian lần thành công gần nhất, nguyên nhân mất mẫu, kết luận từng cổng và task cần mở lại. Một ngày có 0 ID mới vẫn có thể là ngày quan sát thành công nếu đo lại được các ID cũ.

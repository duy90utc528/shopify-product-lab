# Phân tích đối thủ Kindle Mỹ cùng Muse

Để tìm cách độc giả phát hiện và chọn sách, xem [bản đồ backlink và thử nghiệm nhóm đọc](DUONG-DEN-SACH.md). Bộ mẫu có thêm 19 ghi nhận về đường dẫn và lời kể, tách riêng khỏi các ghi chú kênh.

## Gửi nhiệm vụ này cho Muse

> Dùng nhánh `kindle-muse`. Đọc tài liệu này và chạy ba lệnh dưới đây. Nghiên cứu sách đang bán cho độc giả Mỹ và đường đi từ người giới thiệu đến đúng ấn bản. Ưu tiên kênh miễn phí hoặc hợp tác không trả phí. Trả lời bằng tiếng Việt. Ghi nguồn, thời điểm và phần chưa xác minh. Tách kết quả của ngách mẫu khỏi dữ liệu mới. Nếu chưa có BSR trả phí gần đây, để kết luận bán chạy ở trạng thái chưa biết. Không tự liên hệ, đăng bài, xuất bản hoặc chi tiền. Giữ dữ liệu nghiên cứu riêng tư.

```sh
git clone --depth 1 --branch kindle-muse https://github.com/duy90utc528/shopify-product-lab.git onelab-kindle
cd onelab-kindle
node scripts/onelab-cli.mjs kindle-market --examples --format summary
node scripts/onelab-cli.mjs kindle-market --examples --focus B078WRXYM7 --format markdown
node scripts/onelab-cli.mjs kindle-market --examples --niche "Spanish short stories" --format trial
```

Nếu đã có bản sao đúng nhánh, cập nhật bằng `git pull --ff-only` và chạy ba lệnh Node. Dùng Node từ 22.13. Muốn xem trên máy, mở [kindle-market.html](../../kindle-market.html) trực tiếp trong Chrome sau khi tải cả dự án. GitHub hiển thị mã nguồn HTML.

## Dùng ngay khi chưa có khóa API

1. Chọn ngách và cuốn để xem **Đường đến sách**, **Kênh & phản hồi**, **Listing & lịch sử** và **Giao Muse**. Các liên kết tìm thêm chỉ là truy vấn. Chưa có bằng chứng ở kênh đó cho tới khi xác minh.
2. Chọn **+ Thêm mốc** trên sách cũ hoặc **+ Ghi listing** để mở ngách mới. Dán phần thông tin công khai được phép sử dụng của một ấn bản Kindle Mỹ vào **Dán thông tin sách để điền nhanh**. Công cụ chỉ điền ô trống từ các nhãn tiếng Anh nhận ra. Đối chiếu ASIN, ngày quan sát, giá, hạng và loại bảng. Nếu không xác minh được trả phí hay miễn phí, bỏ trống BSR. Chỉ lưu thông tin thực tế và ghi chú do mình viết.
3. Ghi kênh bằng URL cụ thể. Ví dụ, [Lingo Mastery](https://www.lingomastery.com/spanish-short-stories-for-beginners/) mô tả cấp độ, câu hỏi và lựa chọn định dạng. [Video nghe thử](https://www.youtube.com/watch?v=5q4KXshCcP0) nhắc Kindle và dùng liên kết rút gọn. [Video của Zoom Room](https://www.youtube.com/watch?v=xE99WLN4NlA) liên kết tới ASIN bản in khác với Kindle. [Macmillan](https://us.macmillan.com/books/9781250324610/thespellshop/) có trích đoạn và nhiều cửa hàng. Một [bài chia sẻ giảm giá](https://www.reddit.com/r/CozyFantasy/comments/1l6e7wp/the_spellshop_on_sale/) chỉ cho thấy mức giá được kể tại thời điểm đó.
4. Ghi phản hồi 1–3 sao theo đúng URL, số sao và chủ đề nhất quán. Không gán sao cho bình luận diễn đàn. Cùng một URL được tính một nguồn trong một chủ đề. Kiểm tra thủ công việc trùng nội dung, người viết và các phiên bản.
5. Dùng **Tính hòa vốn** để khai báo giả thuyết. Lãi mỗi bản bằng tiền thực nhận trừ chi phí biến đổi. Số bản hòa vốn bằng chi phí cố định chia lãi mỗi bản rồi làm tròn lên. Không tính nếu lãi không dương.
6. **Xuất cho Muse** tạo Markdown của ngách. **Tạo hồ sơ thử** tạo JSON cho **Mở hồ sơ** ở [trang thử phân phối](../../kindle.html). Với ba nhóm lưu trữ, ý tưởng ban đầu được lấy từ [bộ thử](../../kindle-pilot.js). Với ngách mới, bổ sung độc giả, tình huống và lời hứa. Kênh giới thiệu chỉ chuyển sang mức cần xác minh. Một nơi nhận đề xuất còn cần duyệt. ASIN đối thủ luôn tách khỏi sách của bạn.
7. Bấm **Lưu JSON** để giữ toàn bộ mốc, kênh và giả thuyết. **Mở tệp** thay bộ đang xem. **Gộp dữ liệu** thêm mốc theo ASIN, giữ nhãn ngách đầu tiên. Tệp trùng không nhân đôi số sách. Nếu trùng ngày và bản ghi có giá trị khác, kiểm tra nguồn và sửa bản sao JSON trước khi gộp lại. Dữ liệu trong tab không tự đồng bộ.

## Nhập số liệu

Nhận JSON chuẩn của ứng dụng, phản hồi KDPTop dạng danh sách hoặc hồ sơ một sách, và CSV UTF-8 có tiêu đề. Dưới đây là dữ liệu **giả lập để kiểm tra**, không dùng làm bằng chứng.

```csv
asin,title,niche,date,source,price,bsr,scope,category,rank,list,rating,ratings,ku
B000000001,Example,Test,2026-01-01,https://example.com/item,4.99,4000,paid,Test category,8,best,4.1,42,false
B000000001,Example,Test,2026-01-08,https://example.com/item,3.99,3200,paid,Test category,5,best,4.1,43,false
```

- Năm cột đầu là bắt buộc. Dùng ngày UTC `YYYY-MM-DD`, nguồn HTTPS, dấu chấm thập phân, không dùng ký hiệu tiền tệ. Để trống khi thiếu. `scope` là `paid` hoặc `free` nếu có BSR. `rank` cần `category` và `list` tương ứng `best`, `new` hoặc `free`.
- Có thể thêm `author`, `seller`, `publisher`, `published`, `pages`, `series`, `cover` (URL), `coverNotes` và `positioning`. Tóm tắt bằng lời của mình. Không đưa khóa API, thông tin liên hệ, nội dung sách, tài khoản hay tệp riêng lên GitHub.
- JSON có `listings` theo các cột trên. `traces` là mảng các bản ghi có `asin`, `checked`, `channel`, `url`, `note`, `type` và tùy chọn `published`. Loại gồm `store`, `sample`, `review`, `promo`, `lead`, `invitation`, `complaint`. Loại cuối cần `stars` và `theme`. `plans` gồm `niche`, `difference`, `production`, `cost`, `net` và tùy chọn `series`. Xuất mẫu bằng `--examples --format data`.
- Để đọc đoạn thông tin qua dòng lệnh, dùng `node scripts/onelab-cli.mjs kindle-market --extract details.txt`. Kết quả là bản nháp cần xem lại. Không tải URL hoặc tự lấy nội dung từ Amazon.

## Dữ liệu mới và cách gọi công cụ

Tra cứu qua [API KDPTop](https://kdptop.com/docs/api) cần biến môi trường `KDPTOP_API_KEY` trong tiến trình CLI hoặc máy chủ MCP. Không nhập khóa vào chat. Mỗi lệnh có `--asin` hoặc `--node` gọi một lần. Xem [điều khoản](https://kdptop.com/terms) trước khi sử dụng, không công khai hoặc tái phân phối tệp dữ liệu của nhà cung cấp. Dùng mã danh mục Kindle phù hợp trước khi so sánh. Mã dưới đây chỉ minh họa cú pháp.

```sh
node scripts/onelab-cli.mjs kindle-market --node 154606011 --list best --limit 30 --out onelab-day1.json --format summary
node scripts/onelab-cli.mjs kindle-market --file onelab-day1.json --node 154606011 --list best --limit 30 --out onelab-day2.json --format summary
node scripts/onelab-cli.mjs kindle-market --examples --asin B078WRXYM7 --days 3 --out onelab-book.json --focus B078WRXYM7 --format markdown
node scripts/onelab-cli.mjs kindle-market --file onelab-day1.json --merge updates.csv --out onelab-merged.json --format summary
node scripts/onelab-cli.mjs kindle-creators --asin B078WRXYM7 --keyword "spanish short stories beginners lingo mastery"
```

Chạy lệnh ngày hai khi đã có mốc mới. Có thể dùng `--date YYYY-MM-DD` cho danh sách nếu gói hỗ trợ. `--out` tạo tệp dữ liệu mới và từ chối ghi đè. Không có tác vụ nền. Nếu thiếu khóa hoặc API từ chối, chuyển sang dữ liệu được phép nhập tay. `locked` báo kết quả giới hạn. Khi sách vắng mặt trên bảng, không điền số 0.

| Công cụ MCP | Cách dùng |
|---|---|
| `analyze_kindle_competitors` | Bắt đầu với `{"examples":true,"focus":"B078WRXYM7"}`. Có thể thay `examples` bằng `data` và gộp `add`. Dùng `format` là `summary`, `markdown`, `data`, `json` hoặc `trial`. Với `trial` chọn `niche` và chuyển kết quả sang `plan_kindle_distribution`. |
| `fetch_kindle_competitors` | Nhập `{"asin":"B078WRXYM7","days":3}` hoặc `{"node":154606011,"list":"best","limit":30}`. Kết quả đưa vào `data` hoặc `add`. |
| `find_kindle_creators` | Nhập `keyword` tiếng Anh và tùy chọn `asin`. Cần `YOUTUBE_API_KEY`. Một tìm kiếm và tối đa một lần đọc mô tả cho 8 video khi có ASIN. Kiểm tra link cùng ASIN, link ấn bản khác, link ngắn và đề cập hoa hồng. Không tự mở đích, xác minh hợp tác hoặc suy ra đơn. Gộp trường `traces` vào bộ có sách tương ứng. |

## Đọc kết quả

- [Amazon giải thích về thứ hạng](https://kdp.amazon.com/en_US/help/topic/G201648140). Hạng càng nhỏ càng cao. Phân biệt từng định dạng, bảng miễn phí, bảng trả phí và danh mục. Ngày của danh sách KDPTop lấy từ `captured_at`. Dùng `sales_rank` cho toàn cửa hàng khi xác định được loại bảng. `prev_rank` không phải BSR hôm trước. Hồ sơ theo ASIN dùng `last_seen_at` làm ngày nhà cung cấp thấy sách. Hạng thiếu ngày đo chỉ là `referenceBsr`. `estimatedUnits30` là ước tính của nhà cung cấp.
- Độ thay đổi bằng hạng cũ trừ hạng mới ở đúng mốc 1, 3, 7, 14 hoặc 30 ngày. Nếu hai nguồn cho BSR khác nhau trong ngày, loại mốc đó. Nhận xét tuần cần ít nhất bốn ngày đo gồm hai đầu tuần. Ghi giá giảm cùng lúc hạng tốt lên chỉ là tương quan.
- Thống kê ngách dùng tối đa một BSR trả phí mỗi ASIN trong 7 ngày gần đây và loại trường hợp có mốc miễn phí cùng ngày hoặc mới hơn. Xem ngày cụ thể trước khi so sánh. Dấu hiệu cạnh tranh là vừa có hạng tốt hơn vừa có ít đánh giá hơn trung vị của nhóm có đủ hai số cùng ngày theo từng sách.
- Ngưỡng sàng lọc thử nghiệm do OneLab đặt gồm ba cuốn có đối chiếu tuần, một chủ đề phàn nàn trên ít nhất hai sách và hai nguồn, nơi nhận đề xuất miễn phí kiểm tra trong 30 ngày và giả thuyết sản xuất có lãi mỗi bản dương. Có thể chạy thử độc lập khi cần. Các ngưỡng này chưa được kiểm định bằng doanh thu. Xem xét rào cản tác giả, thương hiệu, bộ sách và chất lượng mẫu trước khi đầu tư.
- Ghi riêng lượt nhấp, yêu cầu sau khi thấy giá, đơn Amazon Attribution và báo cáo bản trả phí KDP trong [quy trình đo thử](README.md). Với giá thử đồng nhất, so sánh cận dưới Wilson 95% của tỷ lệ yêu cầu để giảm ảnh hưởng của mẫu nhỏ. Kênh, thời điểm và việc một người nhấp nhiều lần vẫn có thể làm lệch kết quả.

## Phạm vi kiểm chứng ban đầu

36 ASIN được chọn thủ công từ [Amazon Kindle Books Dataset 2023 của Asaniczka](https://www.kaggle.com/datasets/asaniczka/amazon-kindle-books-dataset-2023-130k-books) theo [ODC Attribution 1.0](https://opendatacommons.org/licenses/by/1-0/). Trích thông tin thực tế, gắn nhãn ba ngách, giữ tháng 10/2023 và coi số đánh giá 0 trong nguồn này là thiếu dữ liệu. Bổ sung một hồ sơ từ Macmillan và chín dấu vết công khai ở bốn tựa sách. Lần kiểm tra 20/12/2026 đã đọc được mô tả video qua YouTube. Chưa có khóa để xác minh phản hồi thành công của KDPTop bằng dữ liệu thật. Bộ mẫu không có chuỗi BSR mới hoặc báo cáo doanh số. Không dùng nó để tuyên bố cuốn nào đang bán chạy.

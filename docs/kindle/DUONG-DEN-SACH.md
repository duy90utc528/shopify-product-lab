# Độc giả tìm thấy sách ở đâu và vì sao họ có thể mua?

## Nhiệm vụ dành cho Muse

> Trên nhánh `kindle-muse`, chọn một ngách và tìm đường đi đến bản Kindle Mỹ. Bắt đầu từ nhu cầu độc giả. Tìm bài viết, video, câu lạc bộ, trang tác giả hoặc bản tin có đường dẫn cụ thể. Đọc nguồn và đối chiếu từng bước đến đúng ASIN. Phân biệt quan sát, lời kể, giả thuyết và giao dịch. Báo cáo cả đường đi bị đứt. Chọn một thử nghiệm miễn phí để bác bỏ hoặc củng cố giả thuyết, nêu lợi ích đối tác và cách đo. Chưa tự liên hệ, đăng, chi tiền hoặc xuất bản.

Dùng Node từ 22.13. Nếu đã có mã nguồn ở đúng nhánh, cập nhật bằng `git pull --ff-only`. Nếu chưa có, tải bản mới rồi chạy hai ví dụ.

```sh
git clone --depth 1 --branch kindle-muse https://github.com/duy90utc528/shopify-product-lab.git onelab-kindle
cd onelab-kindle
node scripts/onelab-cli.mjs kindle-market --examples --focus B078WRXYM7 --format paths
node scripts/onelab-cli.mjs kindle-market --examples --focus B0CK72J9SS --format markdown
```

Trên máy, mở [kindle-market.html](../../kindle-market.html) sau khi tải cả dự án. Chọn sách rồi vào **Đường đến sách**. Nút **Tạo hồ sơ thử** xuất JSON để mở ở [trang phân phối](../../kindle.html). Các nguồn mới chỉ là đầu mối cần kiểm tra.

## Những đường đi đã quan sát

Kiểm tra ngày 20/12/2026. Có 19 ghi nhận ở 5 tựa trong bộ 37 hồ sơ. Chín trang nguồn khác nhau thuộc năm tên miền trỏ trực tiếp đến bốn ASIN Kindle. Ba trang khác có đường qua trung gian. Sáu liên kết còn lại trỏ tới bản khác, gian hàng hoặc đích rút gọn. Một chủ đề Reddit có lời kể. Các trang có thể thay đổi hoặc hết hạn. Không có báo cáo đơn của đối thủ.

| Điểm xuất phát | Dấu vết có thể kiểm tra | Câu hỏi cho người làm sách |
|---|---|---|
| Buổi luyện đọc | [Los Angeles](https://www.meetup.com/polyglots-and-language-lovers-of-los-angeles/events/prnxxtyjcmbcc/) và [Boston](https://www.meetup.com/language-lovers-boston/events/316068681/) cùng nêu sách Lingo Mastery để đọc, dịch và trỏ đến `B078WRXYM7`. Hai lịch có cùng người điều phối. | Tài liệu nào giúp người tổ chức chuẩn bị nhanh hơn và người học muốn đọc tiếp? |
| Blog tìm sách theo tâm trạng | [Curling Up by the Fire](https://curlingupbythefire.blogspot.com/2024/07/review-spellshop-by-sarah-beth-durst.html) nói đã nhận bản đọc từ NXB, mô tả nhu cầu đổi sang truyện nhẹ nhàng và đặt đường dẫn Kindle trên tên sách. | Người đánh giá nào có độc giả cùng nhu cầu và chấp nhận nội dung của mình? |
| Trang tuyển chọn và bài nhận xét | [Fresh Pick](https://freshfiction.com/pick.php?id=7194) và [bài đánh giá](https://freshfiction.com/review.php?id=87366) cùng trỏ đến `B0CK72J9SS`. Có lựa chọn đọc thử. | Độc giả có hiểu trong một đoạn ngắn cuốn này hợp với ai? |
| Khám phá theo tác giả hoặc bộ | [Trang tác giả](https://freshfiction.com/author.php?id=18944) và [trang bộ sách](https://freshfiction.com/series.php?id=8322) cùng dẫn qua [hồ sơ The Spellshop](https://freshfiction.com/book.php?id=129963) rồi đến Kindle. | Có lối rõ ràng từ cuốn đã đọc sang cuốn tiếp theo không? |
| Trích đoạn trước khi quyết định | [Macmillan](https://us.macmillan.com/books/9781250324610/thespellshop/) cho đọc thử rồi chọn cửa hàng. [Legends & Lattes](https://us.macmillan.com/books/9781250886095/legendslattes/) có nút Kindle, còn [blog cùng tên sách](https://curlingupbythefire.blogspot.com/2023/05/review-legends-lattes-by-travis-baldree.html) trỏ tới bản in. | Sau khi thích mẫu, người đọc có đến đúng phiên bản họ muốn không? |
| Tài liệu theo lộ trình | Chọn ebook từ [trang bản giấy](https://www.hachettebookgroup.com/titles/larry-kay/training-the-best-dog-ever/9780761168850/) mở [trang điện tử](https://www.hachettebookgroup.com/titles/larry-kay/training-the-best-dog-ever/9780761175025/) rồi đến `B0091LQJS6`. | Người nuôi chó có nhìn ra lộ trình năm tuần trước khi xem giá không? |
| Người đã biết sách nhưng chờ cơ hội | Trong [thảo luận về giá](https://www.reddit.com/r/CozyFantasy/comments/1l6e7wp/the_spellshop_on_sale/), có người kể đã bỏ lượt chờ thư viện khi thấy tin sách giảm còn 1,99 USD. | Đâu là lý do trì hoãn? Đây là giá được kể trong quá khứ. Không biết người đọc nhấp đường nào. |

Số trang và số tên miền không cho biết độ phủ, số người mua, ảnh hưởng SEO hay số đối tác. Một nhóm có thể đăng nhiều lịch. Xác nhận người điều phối trước khi lập danh sách liên hệ. Chưa xác minh những nguồn trên nhận cộng tác miễn phí, có quan hệ thương mại hay chấp nhận nội dung AI.

## Tìm backlink cho sách khác

1. Nhập hồ sơ Kindle theo [hướng dẫn listing](DOI-THU.md). Dùng truy vấn có sẵn theo ASIN, `amazon.com/dp/…`, `amazon.com/gp/product/…` và tên sách kèm từ chỉ nhóm đọc, nhận xét, bản tin. Mở nguồn gốc. Không đếm đoạn trích tìm kiếm.
2. Dùng **Đối chiếu backlink** để dán URL nguồn và URL đích. Có thể tách link từ đoạn đã sao chép. Ghi nhu cầu giả định, bằng chứng cụ thể và ngày. Nếu trang A dẫn tới B rồi B tới Amazon, ghi hai lần với cùng ASIN. Để nối, đích của A phải trùng URL nguồn của B. Công cụ xét tối đa ba trang trung gian. Không nối qua mã sách khác hay tự giải link ngắn.
3. Nếu người mua kể lý do, ghi riêng bằng **Ghi lời kể**. Với Amazon, phân biệt tìm kiếm tự nhiên, vị trí được tài trợ và mục gợi ý. Ghi từ khóa, vị trí, thời gian, thị trường và URL trang nguồn. Chỉ xác nhận từng lần nhìn thấy. Đề xuất có thể khác giữa các phiên.
4. Dùng **Gộp dữ liệu** để nhập CSV UTF-8. Ví dụ giả lập bên dưới dùng cột nguồn, đích và ngày kiểm tra. Có thể dùng tên cột `Referring page URL`, `Target URL` và `Last seen`. Hệ thống suy ASIN từ URL sản phẩm Mỹ nếu thiếu. Ghi rõ ASIN đối chiếu cho link khác ấn bản hoặc đích trung gian. Mọi dòng CSV vào nhóm chờ xác minh. Kiểm tra thực tế bằng nút **Đối chiếu nguồn**.

```csv
asin,source,target,checked,method
B078WRXYM7,https://example.org/reading-club,https://www.amazon.com/dp/B078WRXYM7,2026-12-01,club
```

### Đọc các link trên một trang

CLI trên máy hỗ trợ đọc HTML bằng Python 3 tiêu chuẩn. Chỉ dùng với trang bên ngoài được phép kiểm tra. Lệnh đọc robots.txt và một trang HTTPS, không theo chuyển hướng, không truy cập sản phẩm Amazon và không tự tìm mọi backlink trên Internet. Dùng `--focus` để xác định ASIN đã có trong hồ sơ. Với sách riêng thay `--examples` bằng `--file onelab-market.json`.

```sh
node scripts/onelab-cli.mjs kindle-market --examples --focus B0CK72J9SS --method review --inspect "https://curlingupbythefire.blogspot.com/2024/07/review-spellshop-by-sarah-beth-durst.html" --format paths
```

`foundOnPage` đếm URL Amazon hoặc đích rút gọn tìm thấy trong lần đọc. `direct` đếm số trang ngoài khác nhau có link đúng ASIN trong toàn hồ sơ. Đối chiếu ngữ cảnh để loại menu, phần chân trang và gợi ý không liên quan. Trang tạo link bằng JavaScript có thể không có đích trong HTML. Nếu đã có bản lưu hợp lệ, thêm `--html article.html --checked YYYY-MM-DD` với ngày thực tế để đọc ngoại tuyến. Thêm `--out onelab-paths.json` để lưu bộ dữ liệu mới. Không đưa tệp HTML, báo cáo riêng hoặc khóa API lên GitHub.

### Dùng MCP

Gọi `analyze_kindle_competitors` với `{"examples":true,"focus":"B078WRXYM7","format":"paths"}`. Dùng `data` thay `examples` khi có hồ sơ riêng. Truy vấn gợi ý ở `queries` dành cho công cụ tìm kiếm của Muse. MCP không tự mở trang tùy ý. Dùng `find_kindle_creators` với `keyword` và `asin` nếu có khóa YouTube. Gộp `paths` và `traces` bằng `add`. Đọc đầy đủ mô tả để biết link thuộc sách nào.

Bản ghi `paths` gồm `asin`, `source`, `target`, `checked`, `method`, `proof` và tùy chọn `channel`, `need`, `note`, `published`. Dùng `href` khi đã kiểm tra link, `html` hoặc `description` cho đường dẫn tách được, `report` cho đầu mối chưa xác minh. Lời kể `reader` hoặc nhắc tên `mention` cần `note` và không kèm đích. Các cách phát hiện có trong [kindle-paths.js](../../kindle-paths.js). Không chuyển link đối thủ thành quyền đăng.

## Thử miễn phí trước khi viết cả cuốn

**Giả thuyết ưu tiên** · Người học A2 muốn đọc tiếp một truyện trinh thám nếu họ vừa giải được một manh mối cùng nhóm. Buổi đọc giúp kiểm tra cả khả năng tiếp cận và nhu cầu trả tiền.

1. Chuẩn bị một hoạt động nguyên tác 15 phút, gồm một cảnh ngắn, năm từ khó, ba câu hỏi, đáp án và lời dẫn cho người điều phối. Nhờ người có năng lực tiếng Tây Ban Nha kiểm tra độ khó. Lợi ích của đối tác là có sẵn bài sinh hoạt không mất phí.
2. Tìm hai nhóm do hai người khác nhau quản lý. Đọc quy định về AI, tài liệu, đường dẫn và phí. Loại nơi yêu cầu trả tiền. Chỉ đề nghị khi được người dùng cho phép.
3. Nội dung đề nghị mẫu bằng tiếng Anh, dùng khi tài liệu đã sẵn sàng và đã bổ sung thông tin AI cần thiết.

> I put together a 15-minute Spanish mystery activity for A2 readers, with a short scene, vocabulary notes and a facilitator answer key. Would you like to preview it for a future reading session? The activity is free and works on its own. If your rules allow it, readers could also choose to see a sample of the next case and its planned price.

4. Dùng cùng mẫu và cùng mức giá thử ở cả hai nhóm, chẳng hạn 3,99 USD như một giả thuyết. Dùng đường dẫn riêng cho từng vị trí. Ghi lượt mở, lượt yêu cầu đọc tiếp sau khi thấy giá và phản hồi về độ khó. Điền báo cáo `pilot` ở trang thử phân phối.
5. Không có lượt mở thì kiểm tra quyền đặt link, cách giới thiệu và tính phù hợp của nhóm. Có lượt mở nhưng ít yêu cầu thì xem lại mẫu, giá hoặc lợi ích phần tiếp theo. Lặp lại ở nhóm khác trước khi đầu tư viết cả bộ. Sau xuất bản, dùng báo cáo Amazon Attribution khi đủ điều kiện và đối chiếu số bản trả phí trên KDP theo cùng kỳ. Không cộng yêu cầu nhận tin vào doanh số.

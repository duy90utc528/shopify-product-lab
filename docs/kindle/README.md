# OneLab · Chọn sách và thử phân phối Kindle cùng Muse

Mục tiêu là tìm đúng người **đang chọn cuốn sách tiếp theo** rồi đo xem kênh nào đem lại lượt mua. Bản đầu dùng Amazon.com, chỉ đề xuất kênh miễn phí và hợp tác không trả phí. Không giới hạn thể loại. Dữ liệu khởi động được nghiên cứu ngày 20/12/2026. Đây là giả thuyết để kiểm chứng, chưa phải khảo sát đại diện cho thị trường Mỹ.

## Muse bắt đầu tại đây

Nếu có danh mục sách và bộ SOP, dùng [quy trình theo từng tựa và phiên bản](SOP.md), sau đó mở [bảng nhu cầu và kênh phân phối](../../kindle-sop.html).

Đọc [kết quả 100 ASIN và nhiệm vụ hiện tại](THU-THAP-100.md) trước khi làm theo các ví dụ bên dưới. Mở [bảng nguồn](KET-QUA-100.md) để xem từng cuốn và [hồ sơ khảo sát](field-demand.json) để kiểm tra người đọc, kênh và điều kiện tiếp cận. Chưa viết bản thảo.

Xem [cách đối chiếu backlink, tìm đường đến sách và thử qua nhóm đọc](DUONG-DEN-SACH.md). Phần này chạy được khi chưa có KDPTop.

Để phân tích sách đang cạnh tranh, đọc [hướng dẫn đối thủ](DOI-THU.md) và mở [kindle-market.html](../../kindle-market.html). Dùng **Tạo hồ sơ thử** rồi mở tệp ở trang Kindle để chuyển đầu mối sang đợt kiểm tra nhu cầu.

Dùng Node.js từ 22.13.0. Chạy trong thư mục mới để dùng đúng nhánh Kindle. Không cần cài gói, đăng nhập Amazon hoặc chạy Autopilot Shopify.

```sh
git clone --depth 1 --branch kindle-muse https://github.com/duy90utc528/shopify-product-lab.git onelab-kindle
cd onelab-kindle
node --test test/kindle.test.mjs test/kindle-market.test.mjs test/kindle-paths.test.mjs
node scripts/onelab-cli.mjs kindle --examples
node -p "require('./kindle-core.js').discoveryPrompt()"
```

Lệnh cuối in yêu cầu nghiên cứu. Đọc và thực hiện bằng trình duyệt của Muse nếu có. Tìm yêu cầu mua sách từ các nhóm độc giả khác nhau, kiểm tra quy định của từng kênh miễn phí và lợi ích cho đối tác. Ghi nguồn công khai, ngày kiểm tra và những gì còn chưa biết. Không tự liên hệ, đăng bài, xuất bản hoặc chi tiền.

Trả về tệp `onelab-kindle.json` đúng cấu trúc trong yêu cầu và bản tóm tắt tiếng Việt. Kiểm tra tệp bằng `node scripts/onelab-cli.mjs kindle --file onelab-kindle.json`. Không đưa thông tin riêng hoặc bản thảo chưa công bố lên GitHub.

## Dùng ngay trên Windows

1. Mở [kindle.html](../../kindle.html) trực tiếp bằng Chrome. Chọn ý tưởng bên trái rồi xem **Độc giả** và **Kênh miễn phí**. Mỗi nguồn đều có liên kết để đọc và đánh giá lại. Dùng **Sửa ý tưởng** để điền ASIN khi đã có sách.
2. Nếu chưa có ngách, chọn **Tìm thêm ý tưởng với Muse**, sao chép yêu cầu cho Muse có quyền duyệt web, rồi **Mở hồ sơ** với JSON trả về. Tệp sẽ thay toàn bộ nội dung tab. Trước đó bấm **Lưu JSON** để lưu bản hiện tại. Muốn so trực tiếp với mẫu thì thêm ý tưởng vào hồ sơ hiện tại.
3. Chọn **Giao Muse**, sao chép hoặc tải Markdown để giao việc cho một cuốn. Đọc [kế hoạch thử, đề xuất đối tác và quy tắc quyết định](PILOT.md) cho ý tưởng đầu tiên.
4. Xác minh có thể thử miễn phí trên đúng kênh, đúng định dạng, được phép đặt liên kết và đáp ứng quy định AI. Sau khi đã có quyền, sửa trạng thái kênh để nhập báo cáo ở **Kết quả**. Nếu chỉ có dữ liệu tổng, ghi theo ASIN trên KDP. Xuất JSON riêng cho mỗi vòng.
5. Để tra YouTube ngay trong trang, dùng OneLab đang chạy với khóa YouTube, mở **Discovery → Sách Kindle → Kênh miễn phí**. Mỗi lần bấm tra là một truy vấn, dùng hạn mức chung với Keyword Lab. Khi mở tệp trực tiếp chỉ có đường dẫn tra thủ công. Ở cả hai chế độ, truy vấn tìm kiếm là gợi ý, người dùng hoặc Muse đọc nguồn rồi mới ghi nhận.

Hồ sơ sách nằm trong tab và các tệp JSON tự lưu bằng nút tải xuống. Không đồng bộ vào SQLite, không tự chạy khi khởi động. Chỉ dùng URL công khai và số tổng hợp. Giao diện không truy cập tài khoản Amazon, tạo biểu mẫu thu email, tự liên hệ, tự đăng hoặc dùng ngân sách. Nút sao chép không gửi dữ liệu cho Muse.

## Ba hướng đã đối chiếu

| Ý tưởng | Dấu hiệu cụ thể | Vị trí thử và điểm yếu |
|---|---|---|
| Truyện kỳ ảo nhẹ nhàng ở thị trấn biển | [Có người kể đã mua hai cuốn sau khi hỏi](https://www.reddit.com/r/CozyFantasy/comments/1tjfukc/i_need_more_books_with_the_same_cozy_vibe_as_the/). Chưa rõ có mua Kindle hay không. | [Luồng giới thiệu tác phẩm](https://www.reddit.com/r/CozyFantasy/comments/1yjy7oc/selfpromo_sunday/) có điều kiện minh bạch AI. Sau xuất bản, [Louise Daerr](https://www.louisedaerr.com/get-featured) và [Arcane Tomes](https://www.arcanetomes.org/p/call-for-submissions.html) nhận đề xuất miễn phí. Chưa xác minh họ có nhận tác phẩm này. |
| Truyện trinh thám ngắn cho người học tiếng Tây Ban Nha | [Có người hỏi sách A2–B1](https://www.reddit.com/r/Spanish/comments/1ilplut/) và [chê một số truyện học ngôn ngữ thiếu hấp dẫn](https://www.reddit.com/r/dreamingspanish/comments/1vqwwku/whats_your_next_goal_and_i_cant_stand_the_olly/). | [Luồng riêng của r/Spanish](https://www.reddit.com/r/Spanish/comments/1yjmsrx/weekly_selfpromotion_mega_thread/) cho phép giới thiệu sách. Kiểm tra nội quy hiện hành và nhờ giáo viên thẩm định độ khó. |
| Chia ca chăm chó con trong tuần đầu | [Gia đình hỏi tài liệu trước khi đón chó](https://www.reddit.com/r/puppy101/comments/1t77ixq/seeking_advicereading_for_first_puppy/). Một bảng lịch miễn phí có thể đã đủ. | Thử đề nghị người quản lý [trang chuẩn bị đón chó](https://flyingdkennels.com/go-home-information-1) xem mẫu nếu họ nhận cộng tác miễn phí. [My Doodle Puppy](https://www.mydoodlepuppy.com/write-for-us) thu phí nên đã loại. |

Các luồng cộng đồng đã dẫn là ví dụ đã đọc. Tìm luồng mới trước mỗi lần thử. Có người theo dõi hay có mục nhận bài không chứng minh đã được duyệt, có người xem hoặc có đơn.

## Quyết định viết tiếp

- **Chưa có người hỏi mua hoặc tìm sách** — Kiểm tra nhu cầu định dạng sách. Một khó khăn có thể được giải quyết bằng bài viết ngắn. Với truyện, tìm nhu cầu đọc tiếp, cảm xúc, độ dài mong muốn và điều độc giả muốn tránh.
- **Có người muốn sách** — Tìm chỗ thử. Ưu tiên đề xuất có ích cho cả người giữ kênh lẫn độc giả của họ. Chẳng hạn một đoạn đọc ba phút có thể làm tiết mục cho kênh, một câu đố có thể dùng trong lớp học, một bảng chia ca có thể đính kèm hướng dẫn đón chó.
- **Được thử** — Đưa một mẫu ngắn có giá trị hoàn chỉnh, ghi rõ giá dự kiến của sách và đo một hành động quan tâm rõ ràng. Giữ giá và mẫu cố định khi so hai kênh. Ghi cả mẫu số. Nhiều người vào nhưng ít yêu cầu thì xem lại lời hứa và mức giá. Chưa có người vào thì kiểm tra khâu phân phối trước.
- **Có yêu cầu đọc tiếp** — Thử thêm một chương và một nhóm độc lập. Đừng sản xuất cả loạt dựa vào một tín hiệu. Sau khi xuất bản, kiểm tra phần [Read Sample](https://kdp.amazon.com/en_US/help/topic/G200644250) có thể hiện đúng lý do độc giả muốn mua không.
- **Có giao dịch** — So sánh bản trả phí theo đúng ASIN, thị trường và khoảng ngày. Muốn xem có thể bán đều, giữ lại hồ sơ từng tuần và đối chiếu việc lặp lại ở một kỳ khác, tiền bản quyền, chi phí sản xuất và công duy trì kênh. [Amazon giải thích thứ hạng](https://kdp.amazon.com/en_US/help/topic/G201648140) là tương đối, không dùng nó để ước tính số bản hoặc so khác thể loại.

Danh sách xếp theo giai đoạn bằng chứng. Ưu tiên có bản trả phí KDP, tiếp đến có đơn Attribution đã qua kỳ, yêu cầu đọc tiếp, khả năng thử đã xác nhận, mục giới thiệu công khai và nơi nhận đề xuất. Các trường hợp chờ báo cáo, cần sửa phép thử và thiếu kênh hoặc dữ liệu được xếp sau. Khi toàn bộ báo cáo KDP cùng ngày đầu và cuối, nhóm có bản trả phí được xếp theo số bản. Khi khác kỳ, không so số bản. Ở giai đoạn nghiên cứu, lời kể đã mua sách khác và khả năng gửi đề xuất giúp tách các ý tưởng ngang mức. Thứ tự chỉ hỗ trợ chọn việc tiếp theo. Chưa có phép đo độ lớn thị trường, khả năng bán chạy hay lợi nhuận.

## Muse và dòng lệnh

Trong nhóm có yêu cầu nhận tin, nếu tất cả cùng một giá thử, ưu tiên cận dưới Wilson 95% của tỷ lệ yêu cầu trên lượt vào trang để giảm ảnh hưởng của mẫu nhỏ. Nếu có nhiều mức giá, giữ thứ tự nhập trong nhóm này. Đối chiếu thời điểm và đối tượng trước khi kết luận.

Từ thư mục gốc chạy Node.js 22.13 trở lên. Lệnh lập kế hoạch chạy ngoại tuyến. Ví dụ cuối gọi YouTube nếu đã có khóa.

```powershell
node scripts/onelab-cli.mjs kindle --examples
node scripts/onelab-cli.mjs kindle --examples --pick 1 --format markdown
node scripts/onelab-cli.mjs kindle --topic "cozy fantasy seaside village"
node scripts/onelab-cli.mjs kindle --file "$HOME\Downloads\onelab-kindle.json"
node scripts/onelab-cli.mjs kindle-creators --keyword "cozy fantasy book recommendations low stakes indie authors"
```

Dùng cấu hình trong [MUSE.md](../../MUSE.md). Nếu Muse ở máy khác, cần bản OneLab có các tệp mới trên máy đó và nạp lại máy chủ MCP. Không cần chạy Autopilot Shopify cho luồng Kindle.

| Công cụ MCP | Đầu vào và kết quả |
|---|---|
| `analyze_kindle_competitors` | Phân tích hồ sơ đối thủ hoặc chạy mẫu với `{"examples":true}`. Xem [định dạng và cách nhập](DOI-THU.md). |
| `fetch_kindle_competitors` | Tra cứu KDPTop bằng ASIN hoặc mã danh mục. Cần khóa riêng của nhà cung cấp. |
| `compare_kindle_ideas` | Nhận `{ "books": [...] }` tối đa 30 ý tưởng. Trả thứ tự, căn cứ và việc tiếp theo. `index` là vị trí từ 0 trong mảng ban đầu. |
| `plan_kindle_distribution` | Nhận một phần tử của `books`. Chỉ bắt buộc `topic`. Trả truy vấn, quyết định, kết quả theo kênh và `instruction` để Muse thực hiện. |
| `find_kindle_creators` | Nhận `{ "keyword": "cozy fantasy book recommendations" }`. Tìm YouTube một lần, cụm tiếng Anh 2–80 ký tự, tối đa 10 từ. Thêm `asin` để đọc mô tả video qua tối đa một lượt gọi nữa và sinh đầu mối cần kiểm tra. |

Dùng **Lưu JSON** lấy hồ sơ có cấu trúc đầy đủ. `signals` có loại `need`, `book`, `gap`, `bought`. `routes` ghi từng vị trí một. `research` là cần kiểm tra, `pitch` là nhận đề xuất miễn phí, `open` là mục chia sẻ công khai, `ready` là quyền thử đã xác nhận, `blocked` là loại do phí hoặc điều kiện không phù hợp. Công cụ dựa trên phân loại và số liệu do người dùng hoặc Muse nhập, không tự chứng thực nội quy.

## Hiểu số liệu

| Mục | Cách nhập |
|---|---|
| `route.report.source = pilot` | `priceUsd` là giá dự kiến đã hiển thị bằng USD, `clicks` là số người vào trang thử, `requests` là số người trong nhóm này đề nghị nhận tin sau khi thấy giá. Tỷ lệ để trống khi chưa ai vào. |
| `outbound` | Chỉ có lượt nhấp ra ngoài. Số đơn để trống. |
| `attribution` | Nhập mã nhóm `reference` riêng, ASIN, ngày cuối kỳ nhấp `end`, ngày lấy báo cáo `asOf`, `clicks` và `purchases` nếu có. Dùng cùng múi giờ. Công cụ chờ hết ngày thứ 14 sau ngày cuối kỳ, ngày thứ 15 mới xét kết quả. |
| `book.kdp` | Một bản tổng hợp Amazon.com Kindle trong kỳ gồm `asin`, `start`, `end`, `paidUnits`. Không cộng số đơn từng kênh vào đây. |

[Amazon Attribution cho tác giả đủ điều kiện](https://advertising.amazon.com/resources/whats-new/amazon-attribution-kdp-authors) đo tác động từ bên ngoài. [Hướng dẫn của Amazon](https://advertising.amazon.com/library/guides/basics-of-amazon-attribution) mô tả cơ chế nhấp cuối trong 14 ngày. Dùng thẻ thật do Amazon cấp khi nơi đặt cho phép. Thẻ có thể bỏ sót các hành trình khác và không chứng minh số đơn tăng thêm do kênh. [KDP Reports](https://kdp.amazon.com/en_US/help/topic/G200641130) là nguồn đối chiếu cho bản trả phí, tách khỏi bản miễn phí. Một vị trí chỉ giữ báo cáo đang xem. Tải bản sao trước khi thay bằng kỳ mới.

Khi phát hành, kiểm tra [quy định AI của KDP](https://kdp.amazon.com/en_US/help/topic/G200672390). Amazon yêu cầu khai báo nội dung do AI tạo, gồm chữ, hình hoặc bản dịch, kể cả khi đã chỉnh sửa nhiều. Nơi cộng tác có thể áp dụng điều kiện riêng ngay cả ở khâu ý tưởng. Nếu chọn [KDP Select](https://kdp.amazon.com/en_US/help/topic/GD9PMU58BV24QFZ7), kiểm tra độc quyền bản điện tử. Dùng tài liệu quảng bá độc lập và phần đọc thử chính thức.

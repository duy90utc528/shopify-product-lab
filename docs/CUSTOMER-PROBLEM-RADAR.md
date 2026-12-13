# OneLab · Radar vấn đề khách hàng

Đường vào khác với danh mục: **vấn đề → bối cảnh/cách xử lý đang có → giả thuyết sản phẩm → đối chiếu nhu cầu Mỹ, nguồn hàng và chi phí → thử organic**. Mục tiêu là tìm nhóm nhu cầu, không thu hồ sơ cá nhân hay tự nhắn tin. Một câu hỏi công khai không chứng minh ý định mua.

## GitHub: đã xem gì và đã tích hợp gì

| Repo | Có thể dùng làm gì | Quyết định cho OneLab |
| --- | --- | --- |
| [Crawlee](https://github.com/apify/crawlee) | Framework crawl/thu thập trang được phép, quản lý hàng đợi và tự động hóa trình duyệt. | Không cài vào Worker hiện tại: thư viện không cấp quyền truy cập nội dung, không tự giải quyết trùng hay thống kê. Có thể dùng ở một tiến trình riêng nếu về sau có trang cho phép crawl mà không có API. |
| [Bluesky AT Protocol](https://github.com/bluesky-social/atproto), [Jetstream](https://github.com/bluesky-social/jetstream) | SDK/schema tìm kiếm và stream bản ghi công khai. | Chưa tích hợp. Lượt thử search công khai trước đó không được cấp truy cập; không thử vượt. Thu stream rộng không cần thiết cho ca nghiên cứu một ngách. |
| [PRAW](https://github.com/praw-dev/praw) | Wrapper cho Reddit API. | Không cài khi chưa có [thỏa thuận dùng thương mại của Reddit](https://redditinc.com/policies/data-api-terms). Mã mở không đồng nghĩa dữ liệu mở cho mục đích này. |
| [Discourse API Docs](https://github.com/discourse/discourse_api_docs) | Hợp đồng tìm bài công khai hoặc bài có quyền trên từng diễn đàn. | Ứng viên tốt khi chọn được diễn đàn phù hợp và chính sách của diễn đàn cho phép. Không dùng một URL hoặc cookie tùy ý do frontend gửi. |
| [Stack Exchange API](https://api.stackexchange.com/docs/advanced-search) | Tìm câu hỏi công khai theo site, truy vấn và kỳ. | **Đã tích hợp trực tiếp** bằng HTTP từ Worker, không phụ thuộc wrapper. Hai cộng đồng Lifehacks và Home Improvement. Không nhập mã của các repo ở trên. |

## Bản review

- Nút **Đọc thảo luận công khai** gọi `POST /api/research/community-issues` với `{"scope":"home_storage"}`. Worker lấy một trang tối đa 25 câu cho mỗi cộng đồng, dùng truy vấn `storage` và sort theo hoạt động. Hai lượt gọi tuần tự. Nếu nguồn yêu cầu backoff, không gọi nguồn thứ hai và UI ghi rõ độ phủ thiếu. Không có lịch tự chạy hoặc dò tài khoản tự động.
- Bộ lọc API chỉ lấy ID câu hỏi, tiêu đề và ngày. OneLab không trả tiêu đề, thân bài, tên, hồ sơ hay thông tin liên hệ. Tiêu đề chỉ xử lý trong bộ nhớ; D1 chỉ giữ hạn mức/backoff, không lưu bài hoặc gửi LLM. Giao diện ghi rõ hai nguồn và liên kết câu gốc, theo [yêu cầu ghi nguồn Stack Exchange](https://stackoverflow.com/legal/api-terms-of-use).
- Lọc ID trùng theo site và tiêu đề chuẩn hóa. Trong cùng chủ đề, tiêu đề gần trùng cũng được gộp nếu cả hai đủ 6 từ khác nhau, giao/hợp tập từ ≥85% và chuỗi số trùng nhau; giữ bài cũ hơn để bản đăng lại không làm bằng chứng mới thêm. Không thể cam kết nhận ra mọi bản viết lại và không đếm đây là số người độc lập. Câu nhập nhằng nhiều chủ đề thường bỏ; nhu cầu hẹp như không khoan ở nhà thuê được ưu tiên trước nhóm kệ chung.
- Mỗi nhóm trả số thảo luận sau lọc, số cộng đồng và ba nhóm ngày **tạo bài**: 90 ngày gần nhất, 90 ngày trước đó, cũ hơn. Tối thiểu 2 câu là lặp về chủ đề trong mẫu; xem tiêu chí ưu tiên duyệt mới bên dưới. Không lấy một bài cũ vừa có hoạt động làm bài mới. Lấy mẫu theo hoạt động nên số liệu **không phải chuỗi tăng trưởng, tỷ lệ thị trường, số người hay số đơn**.
- **Dò giải pháp sản phẩm** chỉ điền cụm giả thuyết sang Discovery; không gọi dịch vụ trả phí, không tự nhắn tin. Nếu không khớp nhóm nào, app trả chưa có căn cứ.

## Kết quả nguồn thật, 13/12/2026

Một lượt qua giao diện cục bộ lấy 50 câu (25 Lifehacks, 25 Home Improvement). Các nhóm lặp gồm kệ/lắp đặt chưa ổn định (3), nhu cầu sắp đồ không làm hỏng nhà thuê (2), và treo/làm khô đồ phòng tắm (2). Tất cả thuộc kỳ trước hoặc cũ hơn. **Không có nhóm đủ tiêu chí lặp gần đây ở hai cộng đồng.** Ví dụ “không khoan trong nhà thuê” đáng làm giả thuyết, chưa nên chọn hàng dựa vào mẫu này. Kiểm thử loại trùng được kiểm bằng fixture riêng vì lượt thật không có tiêu đề trùng rõ ràng.

## Trước khi dùng để quyết định sản phẩm

1. Mở câu gốc, xác nhận đúng bối cảnh/cách xử lý hiện tại. Chọn nhóm theo điều mình có thể giải quyết, không chỉ theo số câu nhiều.
2. Đối chiếu với dữ liệu tìm kiếm đúng thị trường Mỹ và sản phẩm/chi phí giao thật. Các cộng đồng tiếng Anh không xác nhận người hỏi ở Mỹ.
3. Chỉ thêm nền tảng sau khi xác minh quyền cho mục đích thực tế. Với YouTube kiểm kỹ [chính sách phân tích và lưu dữ liệu](https://developers.google.com/youtube/terms/derived-metrics-policy). Không né đăng nhập, rate limit, lưu hồ sơ người đăng hoặc tự gửi DM.

## Chất lượng nguồn: bài của seller không được tính là nhu cầu khách

**Quy tắc dự kiến và các công cụ được khảo sát.** Bản review hiện chỉ thực hiện phần tự động an toàn mô tả ở cuối tài liệu, chưa tích hợp model hoặc quy trình duyệt tay trong app.

| Công cụ | Dùng vào đâu | Không dùng để kết luận |
| --- | --- | --- |
| [Crawlee](https://github.com/apify/crawlee) | Thu thập từ website cho phép, nếu không có API thích hợp. Với Stack Exchange giữ API trực tiếp. | Không xác thực tác giả, độ tin cậy hay quyền phân tích/tái phân phối. |
| [Sentence Transformers](https://github.com/huggingface/sentence-transformers) | Ứng viên để tìm câu viết khác nhau nhưng cùng vấn đề và đề xuất cặp gần trùng. Chạy thử ngoại tuyến trên dữ liệu được phép và kiểm giấy phép từng model. | Không dùng độ giống về nghĩa làm bằng chứng cùng tác giả, trùng chiến dịch, hoặc review giả. |
| [BERTopic](https://github.com/MaartenGr/BERTopic) | Thử sau khi có tập lớn hơn; giúp đề xuất cụm và ví dụ đại diện cho người duyệt. | Cụm lớn không phải nhu cầu lớn. Chưa đưa Python/ML vào Worker hay thay bộ lọc hiện có. |
| [fake-reviews-data](https://github.com/bretthollenbeck/fake-reviews-data) ([nghiên cứu](https://pmc.ncbi.nlm.nih.gov/articles/PMC9704690/)) | Tham khảo cách nghiên cứu review được khuyến khích trong một bối cảnh Amazon. Nhãn kết hợp bằng chứng và phân loại. | Không dùng nó làm nguồn hiện tại hay đem nguyên model/nhãn sang mạng khác. Không nhập dataset vào app; quyền nguồn và điều khoản dataset kiểm riêng. |

### Quy tắc giữ bằng chứng

- **Seller / affiliate / quảng cáo** khi có bằng chứng rõ như tự xưng là nhãn hàng, có công bố tài trợ hoặc mã/đường dẫn affiliate được xác định. Giữ riêng để xem đối thủ và cách họ bán; **0 bài cho cột nhu cầu khách**. Dữ liệu cho phép mới xử lý; không lưu hồ sơ hay liên hệ. Bài ẩn động cơ hoặc không đủ ngữ cảnh ghi *chưa rõ*, không tự quy là giả hay tính là khách.
- **Trải nghiệm trực tiếp**: người viết mô tả mình gặp vấn đề gì, ở đâu, đã thử gì. Ghi riêng *vấn đề* và *ý định mua* (ví dụ hỏi mẫu để mua, so giá); bài hỏi sửa đồ không tự động có ý định mua. Việc thiếu dấu hiệu quảng cáo không xác thực người viết. Lượt thích, số bình luận và nhãn mua đã xác minh không đủ để tự nâng mức tin cậy.
- **Trùng chiến dịch**: gộp bài copy, cross-post hay nội dung cùng chiến dịch nếu có căn cứ; link thương mại giống nhau tự nó không đủ. Hai người độc lập mô tả cùng vấn đề bằng lời gần nhau vẫn là hai thảo luận, không gộp chỉ vì mô hình cho điểm giống. Nếu chưa phân biệt được, không tính là xác nhận độc lập giữa nguồn.
- **Màn hình**: theo từng vấn đề hiển thị số bài đã duyệt, số trải nghiệm trực tiếp phù hợp, số có ý định mua, số quảng cáo/trùng/chưa rõ và link gốc. Muốn so sánh theo thời gian thì cùng nguồn, cùng truy vấn, cửa sổ ngày tạo bằng nhau, báo độ phủ và thiếu mẫu. Nhiều nguồn vẫn không suy ra quốc gia; đối chiếu dữ liệu tìm kiếm ở Mỹ và thử organic trước khi cân nhắc gọi là winning.

### Kiểm thử trước khi tích hợp

Duyệt nhãn bằng tay trên tập bài được phép, gồm ca seller đăng dưới dạng hỏi, affiliate có công bố, bài xin sửa, bài chưa rõ và cặp copy/cặp mô tả giống nhưng độc lập. Giữ cả bài từ cùng chiến dịch trong một phía khi tách tập thử để không rò đáp án. Báo số bài bị đếm nhầm là nhu cầu thật, tỷ lệ bắt được trải nghiệm thật, lỗi gộp nhầm và cỡ mẫu theo nguồn. Mục tiêu thử ban đầu: precision ≥90% cho nhóm được tính là trải nghiệm độc lập trên tập kiểm tra đã gán nhãn, không nâng cơ hội chỉ từ bài seller rõ ràng. Nếu mẫu quá ít hoặc model không hơn quy tắc dễ kiểm tra, giữ duyệt tay/quy tắc.

**Ca kiểm chứng nguồn thật, không phải kết quả mới của app:** [câu DIY về thanh treo dán gạch](https://diy.stackexchange.com/questions/252441/self-adhesive-towel-bars-on-tiles) đúng là hỏi cách treo không khoan, nhưng không chứng minh tác giả thuê nhà hay cần thanh treo qua cửa. Trong một lượt kiểm tra API riêng trên hai cửa sổ 90 ngày UTC bằng nhau kết thúc ngày 13/12/2026, truy vấn tiêu đề `towel` và `towel rack` trả hai bài DIY ở kỳ trước và không có bài ở ba ô nguồn/kỳ còn lại. Hai bài là hỏi lắp lại hoặc lắp trong tường không có chỗ bắt vít, không chứng minh nhu cầu mua mẫu treo qua cửa. Mẫu quá ít, không kết luận tăng/giảm; bộ lọc hiện tại cũng không trả `has_more` để bảo đảm độ phủ.

## Thuật toán đang chạy trên nhánh review

1. `collectCommunitySample` thu thập tuần tự từ hai nguồn cố định. Mỗi nguồn có số hàng nhận, số câu hợp lệ theo ID/schema/ngày, lỗi/bỏ qua và cờ chạm trần 25; không coi trang ngắn là nguồn đã được đọc hết. Chỉ chuyển ID, nguồn, ngày tạo và tiêu đề nội bộ; không lưu bài, tác giả, thân bài hay URL do nguồn cung cấp. Vẫn là mẫu theo hoạt động, chưa có báo cáo xu hướng hai cửa sổ cân bằng.
2. `analyzeCommunitySample` loại tiêu đề chứa dữ liệu nhạy cảm hoặc dấu hiệu quảng bá rõ, phân nhóm vấn đề, loại trùng và giữ ngày bản sớm hơn. Một thảo luận có thể vừa kể trải nghiệm vừa hỏi mua. Tách mua sản phẩm khỏi mua linh kiện và hỏi sửa. Cụm từ về affiliate không tự biến một bài đang phản đối affiliate thành quảng cáo; giữ riêng trường hợp thương mại chưa rõ, không cộng vào nhu cầu. Đây là dấu hiệu từ từ ngữ, không xác thực người đăng, không phát hiện được mọi bài seller giả giọng, không gọi nhãn hỏi mua là đơn hàng. Mức ưu tiên duyệt chỉ xuất hiện với ≥3 bài gần đây mang dấu hiệu trải nghiệm ở ≥2 cộng đồng đã đọc, sau lọc trùng. Không tính dấu hiệu hỏi mua hoặc bài chưa rõ vào ngưỡng đó.
3. UI hiển thị lý do xếp nhóm, số mẫu và liên kết nguồn. Các tổng phải khớp: câu hợp lệ = đã phân nhóm + trùng + quảng bá rõ + quảng bá chưa rõ + nhạy cảm + không khớp. Trong nhóm một câu chỉ đếm một lần, nhưng tổng nhãn có thể lớn hơn số câu. Chỉ nối sang truy vấn sản phẩm khi người dùng bấm. Chưa đo precision trên tập gán nhãn thực, chưa đạt cổng chuẩn bị mua hàng.

**Kiểm tra lại qua Discovery trên Chromium mobile, 13/12/2026 13:04 UTC:** đọc 25 + 25 câu thật; 10 khớp nhóm, 40 không khớp, 0 trùng, 0 dấu hiệu quảng bá trong mẫu. Cả 10 câu khớp đều chưa đủ căn cứ từ tiêu đề để gắn nhãn trải nghiệm/hỏi mua/hỏi sửa. Đây là thiếu bằng chứng trong mẫu hiện tại chứ không phải không có nhu cầu. Các test dựng riêng kiểm nhánh quảng bá, lỗi nguồn, trùng, phân loại và ngưỡng ưu tiên.

**Ca hồi quy:** hỏi nơi mua giá đỡ thay thế để sửa thanh treo → mua linh kiện và hỏi sửa, không tính là hỏi mua thanh mới; yêu cầu không gửi link affiliate → không bỏ khỏi nhóm; vừa kể kệ tủ lung lay vừa hỏi mua phương án khác → giữ cả hai nhãn. Những ca dựng này không đo độ chính xác trên bài thực. Khi đánh giá thực, duyệt thủ công một mẫu nguồn riêng chưa dùng để chỉnh quy tắc; không tách các bản đăng lại của cùng một bài qua hai tập, báo tỷ lệ gắn đúng nhãn hỏi mua sản phẩm/nhãn đã gắn, số bài bị bỏ sót và số chưa rõ. Nếu không có bài được gắn nhãn hỏi mua, tỷ lệ đúng của nhãn đó chưa đo được.

## Radar → đối chiếu từ khóa tại Mỹ

- Bài chưa rõ ý định vẫn là **gợi ý thô**. Bấm **Đối chiếu với Google** ở bất kỳ nhóm nào, kể cả nhóm một bài. App điền từ khóa gợi ý (chỉnh được) và giữ số thảo luận làm bối cảnh riêng. Nhãn ưu tiên duyệt không khóa thao tác. Bài quảng bá không được cộng vào số thảo luận về nhu cầu.
- Dùng từ khóa đó trong [Google Trends](https://trends.google.com/trends/explore?geo=US) (Search term, Web Search, United States, 12 tháng; tải Interest over time CSV theo tuần) và [Keyword Planner](https://ads.google.com/home/tools/keyword-planner/) (Historical metrics, United States, Google, CSV/TSV tiếng Anh; xác nhận ngày đầu và cuối báo cáo). App đọc trong trình duyệt, không gửi file lên server, không lưu để tái sử dụng và không tự gọi API trả phí.
- Đối chiếu theo cụm từ giống nhau sau khi chuẩn hóa chữ hoa, chữ thường và khoảng trắng, không tự thay bằng từ gần nghĩa. Trends cần đủ 8 tuần hoàn tất, nhãn US và xác nhận loại tìm kiếm. Hoãn kết luận chiều hướng nếu mẫu cũ, nền thấp hay dồn vào một tuần. Keyword Planner giữ nguyên số hoặc khoảng ước tính và kỳ báo cáo; thiếu thị trường, ngày, volume, hoặc kỳ kết thúc đã quá 90 ngày thì không nâng kết luận. 0 không phải bằng chứng không có nhu cầu.
- Không gộp chỉ số tương đối 0–100 của [Trends](https://support.google.com/trends/answer/4365533) với lượt tìm trung bình của [Keyword Planner](https://support.google.com/google-ads/answer/3022575). Keyword Planner có thể gộp biến thể gần; hai báo cáo cùng thuộc Google, không phải hai xác nhận độc lập. Kết quả chỉ nói có căn cứ để nghiên cứu tiếp, cần xem bối cảnh, hay thiếu dữ liệu; không quyết định winning, mua hàng hay mở quảng cáo.
- Phép thử dùng dữ liệu thảo luận live ở Discovery; luồng nhập hai báo cáo Google dùng tệp kiểm thử, không phải báo cáo nhu cầu Mỹ thật.

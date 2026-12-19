# Nguồn tra cứu của Keyword Lab

**Mặc định không gọi dịch vụ bên ngoài.** Bản xem thử trên máy và Site chưa cấu hình chỉ nhập được tệp. Không cần mua gói để thử quy trình. [Hướng dẫn kiểm chứng](RESEARCH-TO-LANDING-REVIEW.md) phân biệt gợi ý, số lượt tìm kiếm, traffic của website và nguồn video.

## 1. Bật đúng nguồn cần dùng

1. Kiểm tra quyền Site: **chỉ chủ sở hữu**. Giữ cổng đăng nhập Sites, binding D1 `DB`, hai migration trong `drizzle/` và bản Worker V3. Không mở Worker trực tiếp bên ngoài cổng này.
2. Dùng chức năng **Secrets** của Site cho các biến dưới đây. Không dán giá trị vào chat, Git, ảnh chụp, HTML/JS, URL, `.openai/hosting.json` hoặc dữ liệu sản phẩm. Không dùng mật khẩu đăng nhập cá nhân.
3. Biến bắt buộc chung: `RESEARCH_OWNER_EMAIL` là email chủ Site. Máy chủ kiểm tra cả mã người dùng đã đăng nhập và email từ cổng Sites. Nếu thiếu một trong hai hoặc không khớp, nguồn ở trạng thái chưa kết nối.
4. Chỉ cấu hình nhà cung cấp cần dùng. Mở lại Keyword Lab và xem trạng thái. **Bật** chỉ có nghĩa là cấu hình có hình thức hợp lệ. Ứng dụng không tự kiểm tra token, số dư, quyền truy cập hay thực hiện lượt tra cứu khi mở trang.
5. Nhập một cụm tiếng Anh chung về sản phẩm, từ 2 đến 80 ký tự, tối đa 10 từ. Dùng chữ cái Latin không dấu, số, khoảng trắng, dấu gạch ngang hoặc nháy đơn. Không dùng dữ liệu khách hàng. Chọn nguồn rồi bấm tra cứu. Với hai nguồn trả phí, xác nhận dùng hạn mức **cho từng lần**. Không dùng kết quả làm điều kiện tự chi quảng cáo.

| Nguồn | Biến riêng trong Secrets | Kết quả | Trần của OneLab |
| --- | --- | --- | --- |
| Keyword Planner · ý tưởng | `GOOGLE_PLANNER_WEB_SESSION` | Tối đa 10 cụm Google Search · US · tiếng Anh, kèm kỳ đo và mã cạnh tranh khi có | 20 lần/ngày, cách nhau 10 giây |
| Keyword Planner · lịch sử API | Bộ biến Google Ads OAuth và customer ID theo [hướng dẫn cấu hình](GOOGLE-DIRECT-DEMAND.md#bật-riêng-phần-keyword-planner) | Một cụm Google Search · US · tiếng Anh, số trung bình và chuỗi tháng nếu có | 20 lần/ngày, cách nhau 10 giây |
| Keyword Tool | `KEYWORDTOOL_API_KEY` | Tối đa 30 gợi ý khác nhau; số liệu nếu nguồn có trả | 10 lần/ngày, cách nhau 6 giây |
| DataForSEO | `DATAFORSEO_LOGIN`, `DATAFORSEO_PASSWORD` (thông tin API, không phải mật khẩu web) | Một cụm hoặc tối đa 30 ý tưởng Google Ads đầu tiên | Hai chức năng dùng chung 10 lần/ngày, cách nhau 6 giây |
| YouTube | `YOUTUBE_API_KEY` (giới hạn cho YouTube Data API v3) | Tối đa 8 video theo thứ tự liên quan của YouTube | 20 lần/ngày, cách nhau 3 giây |
| Search Console | `GSC_SITE_URL`, `GSC_ACCESS_TOKEN` | Tối đa 30 truy vấn của đúng website đã xác minh | 30 lần/ngày, cách nhau 3 giây |

Các trần trên tính theo **UTC**, áp dụng chung cho Site, không thay thế hạn mức hay bảng giá của dịch vụ. Khi OneLab chặn lượt tra, giao diện báo số giây cần chờ hoặc thời điểm có thể tra lại theo UTC nếu đã hết lượt trong ngày. Mốc này dựa trên bộ đếm hiện tại, dùng chung giữa các tab. Bộ đếm tăng ngay trước khi gọi, gồm cả lỗi và hết thời gian chờ. API ngoài có thể đã tiêu credit ngay cả khi trình duyệt chưa nhận kết quả. Worker dừng chờ sau 22 giây, không tự gọi lại và không gọi thêm để lấy số liệu thiếu. Chỉ tra lại khi đã kiểm tra hạn mức. Có thể tắt một nguồn bằng cách bỏ secret tương ứng trong Site.

### Keyword Planner trong Keyword Lab

Chọn **ý tưởng** để tìm cụm liên quan hoặc **lịch sử API** để xem số liệu của một cụm. Hai lựa chọn dùng cùng hạn mức tương ứng với các nút trong Discovery. Chọn các dòng cùng cụm từ hai báo cáo để đối chiếu nguồn và kỳ đo. Phiên ý tưởng giữ kỳ Google trả về. Lịch sử API trình bày riêng các tháng có mặt trong phản hồi và chỉ so hai cửa sổ liền nhau khi có sáu tháng hoàn tất gần nhất.

Khi chuyển sang Marketing Lab, từng dòng giữ nguồn, thị trường, kỳ đo nếu có và ngày đọc. Số 0 được giữ riêng. Một cụm Google không báo cáo số liệu vẫn có thể dùng như gợi ý ngôn ngữ.

### Lưu phiên đối chiếu

**Lưu phiên JSON** giữ tối đa 20 báo cáo từ khóa trong phiên, các dòng đã chọn, báo cáo đang xem và bộ lọc. **Mở phiên JSON** kiểm tra tệp ngay trên thiết bị và khôi phục màn hình đối chiếu. Dùng **Xuất từ khóa đã chọn** khi cần tệp đầu vào cho Marketing Lab. Video YouTube được xem trong tab tra cứu. Các số liệu trong phiên đã lưu giữ ngày đọc và kỳ báo cáo gốc.

### Keyword Tool, khác với Keyword.io

Đây là [API gợi ý chính thức v2](https://keywordtool.io/api), không phải crawler hay bản sao toàn bộ Keyword Tool. Từng lần tra dùng một seed và một nhóm, chọn theo [bảng hỗ trợ OpenAPI](https://api.keywordtool.io/v2/openapi.json):

| Nền tảng | Mã ngôn ngữ tại Mỹ | Nhóm hợp lệ (`suggestionKind`) |
| --- | --- | --- |
| `google` | `en` | `suggestions`, `related`, `questions`, `prepositions` |
| `youtube` | `en` | `suggestions`, `questions`, `prepositions` |
| `amazon` | `en_US` | `suggestions`, `prepositions` |
| `ebay` | `en-US` | `suggestions`, `prepositions` |
| `tiktok` | `en` | `suggestions`, `shop` |

Gửi `POST /v2/search/suggestions/{platform}` với API key trong thân JSON, `country=US`, `metrics=true`, `complete=false`. Google dùng phạm vi 2840, tiếng Anh, mạng Google Search, USD. Các nền tảng khác có thể không có volume hoặc chỉ có số ước tính. Nguồn trả về nhiều nhóm, mỗi nhóm chứa một mảng: giữ thứ tự, bỏ trùng không phân biệt hoa thường. Điểm CMP trên thang 0–1 được nhân 100 cho cột cạnh tranh. Đây không phải độ khó SEO. Kết quả không đầy đủ có `notice` bị từ chối để tránh coi số liệu thiếu là đáng tin. Không tự động gọi endpoint volume.

**Keyword.io** là dịch vụ khác, chỉ hỗ trợ danh sách người dùng tự xuất. Danh sách đó không có volume mặc định.

### DataForSEO, Google Ads Mỹ

Dùng [xác thực API](https://docs.dataforseo.com/v3/auth/), gửi đúng một tác vụ tới [Search Volume Live](https://docs.dataforseo.com/v3/keywords_data/google_ads/search_volume/live/) hoặc [Keywords for Keywords Live](https://docs.dataforseo.com/v3/keywords_data/google_ads/keywords_for_keywords/live/). Chỉ Google Search, mã Mỹ 2840, tiếng Anh, không gồm đối tác. Gợi ý sắp theo độ liên quan, không tự xếp lại theo lượng tìm kiếm. Chỉ lấy tối đa 30 dòng đầu từ phản hồi có thể rất lớn.

Xem [giá nguồn](https://dataforseo.com/pricing/keywords-data/google-ads) trước khi xác nhận. `costUsd` là chi phí do API báo cho lần gọi, **khác** `cpc` là ước tính giá nhấp quảng cáo. `volume` là trung bình tháng; `monthly` từ lịch sử có sẵn, mặc định khoảng 12 tháng. Biến thể gần nhau có thể bị gộp. Không cộng cơ học các hàng để ước tính quy mô thị trường.

### Search Console, lượt truy cập thật của chính website

Cấp sẵn OAuth access token **chỉ đọc** với scope `https://www.googleapis.com/auth/webmasters.readonly` cho tài khoản có quyền đối với property. Một trong hai dạng property hợp lệ: `sc-domain:example.com` hoặc `https://www.example.com/` (giữ đúng đường dẫn và dấu gạch cuối như trong Search Console). Không đưa refresh token, thông tin client hoặc token quản trị Shopify vào đây. Worker **không** khởi động OAuth hay tự gia hạn. Thay access token đã hết hạn qua Secrets.

[Search Analytics query](https://developers.google.com/webmaster-tools/v1/searchanalytics/query) lọc tìm kiếm web Mỹ, mọi ngôn ngữ, truy vấn chứa cụm đã nhập. Khoảng 28 ngày theo giờ Thái Bình Dương, gồm hai đầu, kết thúc trước hôm nay 3 ngày, chỉ dữ liệu đã chốt. Nhóm theo truy vấn, tổng hợp theo property. CTR là tỷ lệ 0–1. Nguồn trả các dòng nổi bật chứ không phải mọi tìm kiếm. Bỏ qua chuỗi quá dài hoặc có dấu hiệu chứa thông tin riêng. Không dùng click hay hiển thị trên website để suy tổng volume của thị trường.

### YouTube, tài liệu tham khảo nội dung

Dùng [search.list](https://developers.google.com/youtube/data/reference/rest/v3/search/list) với video có thể xem tại Mỹ, ưu tiên tiếng Anh, lọc nội dung nghiêm ngặt. API key ở header [theo hướng dẫn Google](https://docs.cloud.google.com/docs/authentication/api-keys-best-practices), không nằm trong URL. Chỉ trả tiêu đề, kênh, ngày đăng, mã và liên kết video; không lấy thống kê lượt xem, không tải video, không dùng làm điểm đánh giá, không lưu ở D1 hoặc xuất cùng bảng từ khóa.

Trước khi bật, kiểm tra [quy định YouTube](https://developers.google.com/youtube/terms/developer-policies), [nhận diện nguồn](https://developers.google.com/youtube/terms/branding-guidelines), [điều khoản YouTube](https://www.youtube.com/t/terms) và [quyền riêng tư Google](https://policies.google.com/privacy) theo môi trường sử dụng. Không phát hành công khai bản dành riêng cho chủ Site.

## 2. Hợp đồng HTTP cho lập trình viên

Yêu cầu cùng nguồn từ trình duyệt đã đăng nhập. Chỉ chấp nhận thân JSON UTF-8 tối đa 1.024 byte cho POST. Cấu hình máy chủ ấn định endpoint, quốc gia, thời gian và khóa; client không thể chọn URL, property hay gắn thêm token. Các ví dụ dưới đây là **dữ liệu giả lập**, không phải khuyến nghị sản phẩm.

`GET /api/research/capabilities` không thực hiện cuộc gọi ngoài:

```json
{"dataforseo":false,"dataforseo_ideas":false,"keywordtool":false,"youtube":false,"gsc":false}
```

`POST /api/research/query` nhận `{provider, keyword}`. Hai nguồn trả phí cần thêm `acknowledgePaid:true` (gồm cả `dataforseo_ideas`). Chỉ Keyword Tool có hai trường bắt buộc thêm:

```json
{"provider":"keywordtool","keyword":"travel bottle","platform":"google","suggestionKind":"questions","acknowledgePaid":true}
```

Ví dụ hình dạng phản hồi rút gọn, giữ riêng số 0 và giá trị chưa biết:

```json
{
  "provider":"keywordtool","keyword":"travel bottle","runAt":"2026-03-10T06:59:01.000Z",
  "platform":"google","suggestionKind":"questions","currency":"USD",
  "rows":[{"keyword":"what is a travel bottle","volume":null,"cpc":null,"competition":null,
           "cmp":0.25,"competitionIndex":25,"monthly":[{"month":"2026-02","volume":0}]}],
  "limits":["Ví dụ giả lập."]
}
```

- DataForSEO: các trường tương tự, không có `cmp`, có `costUsd` nếu nguồn báo giá và `competition` nếu có nhãn. `monthly` sắp theo thời gian tăng dần. Không tự điền tháng thiếu.
- GSC: thêm `startDate`, `endDate`; dòng `{query,clicks,impressions,ctr,position}`.
- YouTube: dòng `{videoId,url,title,channel,publishedAt}`. Không gộp danh sách này với số liệu nhu cầu.
- Lỗi dạng `{"error":"..."}`: 400 định dạng sai, 401/403 thiếu đăng nhập hoặc sai nguồn, 413/415 thân quá lớn hoặc sai loại, 422 chưa xác nhận, 429 giới hạn nội bộ hoặc quota dịch vụ, 502 lỗi xác thực/nguồn/phản hồi, 503 chưa cấu hình hoặc chưa có DB, 504 hết thời gian. Không chuyển thông báo thô của dịch vụ về trình duyệt.

## 3. Dữ liệu lưu và kiểm thử

Các cuộc gọi chỉ gửi cụm từ, tham số định trước và thông tin xác thực của **chính dịch vụ được chọn**. Không chuyển cookie, email đăng nhập hay nội dung workspace. Dịch vụ ngoài có thể lưu nhật ký theo chính sách của họ. D1 chỉ ghi nhóm nguồn, ngày UTC, số lần thử, thời điểm thử gần nhất cho bộ đếm. Chức năng tra cứu không tự lưu từ khóa hay kết quả. Nếu chủ Site xuất tệp hoặc chủ động đưa bằng chứng vào workspace thì dữ liệu đã chọn trở thành một phần của tệp hoặc bản ghi tương ứng.

Chạy `node --test test/providers.test.mjs test/server.test.mjs` trên Node.js 22.13+ hoặc 24. Kiểm thử gọi bản Worker đóng gói với SQLite và HTTP giả lập, gồm nhiều tab, quota, kiểm tra quyền, dữ liệu tháng, mã vùng/ngôn ngữ, lỗi, timeout và ngăn lộ thông tin. **Không xác nhận được quyền tài khoản, hóa đơn, hạn mức thực tế, đường ra mạng của Site hay phản hồi live bằng bộ kiểm thử này.** Không có truy vấn trả phí tự chạy trong CI.

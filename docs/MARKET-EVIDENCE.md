# Đo nhu cầu, tìm nguồn hàng và so sánh cạnh tranh

[Xem kết quả thực tế](scans/2026-12-22-evidence.md) · [Đầu vào có thể chạy lại](../examples/market-evidence.json) · [Thu thập hằng ngày](DAILY-MARKET.md)

## Chạy thử không cần khóa

Dùng Node.js 22.13 trở lên. Hai lệnh dưới đọc dữ kiện công khai của lượt thử, giữ nguyên ngày quan sát và không ghi đè báo cáo đang dùng.

```bash
npm run demo:evidence
node scripts/collect-market.mjs --feed examples/market-evidence.json --preview
```

Lệnh đầu in bảng. Lệnh sau trả JSON đầy đủ. Trong lượt thu thập thật, mục **Discovery → Báo cáo hằng ngày → Đối chiếu sau khi tìm vấn đề** và `run.sources.discovery.daily.evidence` trong `npm run cli -- today` dùng cùng dữ liệu SQLite. Lượt ghi đầu tiên của ngày UTC được lưu lại. Chạy lại trong ngày trả bản đã lưu, kể cả khi đổi tệp. Dùng `--preview` để kiểm tra trước khi lưu.

## Ba lớp dữ liệu

1. **Lịch sử**. Với mỗi hoạt động, theo dõi URL thảo luận mới thấy riêng cho Reddit, Facebook, TikTok trong lịch sử tối đa 89 ngày. Hiển thị độ phủ ba kỳ 28 ngày đã kết thúc. Cần đủ hai kỳ để tính thay đổi và ba kỳ để tính gia tốc. Ngày lỗi hoặc chưa quét làm thiếu kỳ. Một liên kết xuất hiện nhiều lần trong khoảng theo dõi chỉ được tính lần đầu. Kết quả phụ thuộc phạm vi tìm kiếm. Đo nhu cầu tìm kiếm bằng chuỗi riêng của từ khóa tại Mỹ.
2. **Nguồn hàng**. Tìm theo cụm tự phát hiện hoặc truy vấn tiếng Trung đã chọn sau bước khám phá. Phân biệt liên kết sản phẩm với trang trung gian. Tách giá, ưu đãi, số lượng tối thiểu và phí trong Trung Quốc. Chỉ cộng phí nội địa cho một chiếc khi biết có thể mua một chiếc. Chưa tự suy ra giá giao tới Mỹ.
3. **Cạnh tranh**. Kiểm tra liên kết tin bán trên Amazon, Walmart, Temu và TikTok Shop. Gộp theo sàn, mã tin, ZIP và biến thể. Trích giá đơn giản từ kết quả tìm kiếm, để trống giá mơ hồ. Khoảng giá hiển thị theo từng sàn có thể gồm tin chưa rõ quy cách. Chỉ dùng tin trực tiếp còn hạn, khớp nhóm từ, bán một chiếc, có phí giao rõ ràng và chưa báo hết hàng để lấy tổng tham khảo. Tiêu đề chỉ hỗ trợ sàng lọc.

So sánh theo tháng dùng tổng ba tháng gần nhất chia tổng ba tháng trước rồi trừ 1. Gia tốc là hiệu hai tỷ lệ tăng liên tiếp theo điểm phần trăm. Nền bằng 0 trả `null`. Có ít nhất 13 tháng mới tính được thay đổi cùng kỳ của tháng cuối. Luôn đọc cả tháng cuối, độ trễ và khoảng cách tới đỉnh. Chuỗi Google Trends dùng ba kỳ bốn tuần, bỏ tuần chưa hoàn tất và không ghép các lần chuẩn hóa. Chỉ số Google Trends, số lượt tìm kiếm ước tính và lượng bán ước tính được lưu riêng.

## Thu thập từ máy hoặc VM

Lượt đầu luôn đi từ hoạt động và ngôn ngữ trong phản ánh. `--profiles` là tùy chọn cho lượt tra cứu sâu. Có thể bỏ tệp này để dùng cụm phát hiện tự động. Khi đó độ chính xác của tìm kiếm Trung Quốc có thể thấp và hệ thống giữ trạng thái chưa xác định cùng loại nếu thiếu tiêu chí.

```bash
# Thu thập bằng Brave và RSS như trước
npm run market:daily -- --search --watch

# Chỉ khi có quyền sử dụng API và chấp nhận hạn mức của nhà cung cấp
npm run market:daily -- --search --connect --profiles /private/profiles.json --watch
```

Chọn một lệnh. Các biến môi trường chỉ đặt tại tiến trình chạy, không thêm khóa vào tệp dữ liệu, Git hoặc tham số lệnh. Mỗi nhà cung cấp có thể tính phí.

| Dịch vụ | Điều kiện | Giới hạn một lượt |
|---|---|---|
| Brave Search | `--search` và `BRAVE_SEARCH_API_KEY` | 26 truy vấn cho tối đa ba hoạt động |
| [Google Trends qua SerpApi](https://serpapi.com/google-trends-api) | Thêm `--connect` và `SERPAPI_KEY` | Một truy vấn 12 tháng tại Mỹ cho mỗi hoạt động ưu tiên, tối đa hai |
| [1688](https://open.onebound.cn/help/api/1688.item_search.html) và [Taobao qua tglobal](https://open.onebound.cn/help/api/tglobal.item_search.html) | Thêm `--connect`, `ONEBOUND_KEY` và `ONEBOUND_SECRET` | Một trang tối đa 10 kết quả mỗi sàn cho mỗi hoạt động ưu tiên, tối đa bốn truy vấn |

OneBound và SerpApi là dịch vụ trung gian. Chỉ gọi sau khi phát hiện cụm lặp trên tối đa hai hoạt động. Các truy vấn gửi tới nhà cung cấp gồm từ khóa, thị trường và cấu hình công khai cần thiết. Không gửi nội dung thảo luận hay SQLite. Mỗi API dùng máy chủ cố định, không đi theo chuyển hướng và không tự thử lại trong lượt. Không ghi URL yêu cầu chứa khóa vào nhật ký. Thiếu khóa trả `missing_key`. Nguồn lỗi được đánh dấu riêng. Xem `evidence.providers` và `evidence.requests`. Lượt quét hằng ngày trong ChatGPT sử dụng web công khai riêng, không bật các API có phí.

Ví dụ tệp `/private/profiles.json` để đối chiếu sau khi đã phát hiện vấn đề.

```json
{
  "walking dogs in winter": {
    "query": "dog paw cleaner",
    "chinaQuery": "狗狗手动洗脚杯",
    "requireAll": [["paw"], ["cup", "mudbuster"]],
    "exclude": ["bundle", "automatic", "electric", "foam", "mat", "tray"]
  }
}
```

Một tiêu đề phải khớp ít nhất một cụm trong từng nhóm `requireAll`. `exclude` ưu tiên loại trừ. Không dùng cụm từ của cốc để đánh giá tính tương đương với khay.

## Dữ liệu công khai và đối chiếu theo ZIP

Bổ sung `research` vào mỗi phần tử `topics` trong [tệp quét](DAILY-MARKET.md). [Ví dụ](../examples/market-evidence.json) chỉ chứa phần đối chiếu để không công bố nội dung thảo luận. Người thu thập chọn từ khóa liên quan sau lượt đầu. Không nhập mật khẩu, liên hệ cá nhân, mã truy cập hay toàn bộ HTML.

| Trường trong `research` | Dữ liệu |
|---|---|
| `profile` | Một cấu hình như giá trị trong ví dụ trên. Có thể thêm `sku` và `destinations` là các mục gồm `zip`, `days`, `priceUsd` cho giá bán dự kiến gồm giao và thời gian giao của mình. |
| `series[]` | Mỗi chuỗi gồm `url`, `geo` là US, `query` trùng chính xác, `metric` là `searches` hoặc `amazonTop50Units`, `start` dạng YYYY-MM và `values` theo thứ tự 2–60 tháng liên tục đã kết thúc. Không điền 0 thay tháng thiếu. |
| `weeklyCsv` | Văn bản CSV tuần từ Google Trends. Cột đầu `Week`, cột thứ hai theo mẫu `dog paw cleaner: (US)`. |
| `pages[]` | Các trích đoạn lấy từ trang công khai. Bộ đọc hỗ trợ nhãn tháng KWS Trends, giá và mã 1688 của LoyalBond, giá Taobao qua TaoUQ, giá và phí giao của TikTok Shop Mỹ. Cần URL nguồn, trích đoạn, ngày quan sát và tiêu đề cho tin bán. Không tải URL do tệp cung cấp. Định dạng lạ tăng `skippedPages`. |
| `suppliers[]` | `site` là `ali1688` hoặc `taobao`, `url`, `day`, `title` và các trường biết chắc trong `variant`, `priceCny`, `promoCny`, `moq`, `domesticCny`, `sourceUrl`. |
| `offers[]` | Tin bán gồm `url`, `day`, `title`, `priceUsd`, `shippingUsd`, `units`. Thêm `sourceUrl` nếu đọc qua bên thứ ba. Chỉ cung cấp `variant`, `sku`, `zip`, `days`, `inStock`, `verified` sau khi kiểm tra. |

Đơn vị đầu vào là USD hoặc CNY, đầu ra là cent hoặc phân. Phí giao thiếu trả `null`. Chỉ nhập 0 nếu thực sự miễn phí. `verified` là xác nhận của người đánh giá sau khi kiểm tra biến thể. Nguồn trung gian, trích đoạn tìm kiếm và API danh mục không được tự xác nhận.

Kết quả `undercut` yêu cầu tin trực tiếp còn hàng, trong 30 ngày, đúng mẫu, một chiếc, cùng ZIP, có xác nhận và tổng tiền cùng thời gian giao đều bằng hoặc tốt hơn phương án của mình. `review` cho biết đã có cặp so sánh nhưng chưa gặp trường hợp này. `unconfirmed` cho biết còn thiếu bằng chứng. Cả ba trạng thái giữ nguyên [chín điều kiện kiểm mẫu](MARKET-GAP.md). Đánh giá nguồn, vốn giao và lợi nhuận vẫn cần hồ sơ cùng SKU đến ba ZIP khác nhau.

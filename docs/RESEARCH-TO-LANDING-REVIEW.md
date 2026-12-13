# V3 review: từ keyword thật đến trang bán một sản phẩm

## Nguồn và ý nghĩa

| Nguồn | Dữ liệu được dùng | Không được suy ra |
| --- | --- | --- |
| [Keyword.io](https://www.keyword.io/) | Danh sách autocomplete theo nền tảng, nhập CSV/TXT do người dùng xuất. | Volume, doanh số, hoặc thứ hạng. Không tích hợp endpoint nội bộ của trang. |
| [KeywordTool.io](https://keywordtool.io/api) | Gợi ý theo nền tảng và nhóm truy vấn từ API chính thức nếu được cấp khóa; nhập báo cáo xuất từ công cụ nếu có. | Một số nền tảng/loại gợi ý không có CPC, hoặc không hỗ trợ loại câu hỏi. Không cộng volume của hai nền tảng. |
| [DataForSEO](https://docs.dataforseo.com/v3/keywords_data/google_ads/search_volume/live/) | Google Ads US/en: cường độ tìm kiếm dự kiến, CPC, cạnh tranh Ads, tháng có dữ liệu. | Volume không phải số khách, cạnh tranh Ads không phải SEO difficulty. Không gọi API trả phí tự động. |
| [Google Search Console](https://developers.google.com/webmaster-tools/v1/searchanalytics/query) | Click, hiển thị, CTR, vị trí của property bạn sở hữu; API hoặc CSV. | Không đo nhu cầu toàn thị trường. Các dòng top có thể không đại diện mọi truy vấn. |
| [YouTube Data API](https://developers.google.com/youtube/data/reference/rest/v3/search/list) | Kết quả tham khảo nội dung. Cần khóa và quota để chạy API. | Không chấm nhu cầu hay xuất kết quả YouTube làm số liệu keyword. |
| [Google Trends](https://support.google.com/trends/answer/4365533?hl=en) | Đọc CSV 8 tuần trở lên để so nhịp tăng/giảm. | Điểm tương đối 0–100 không phải volume. |

Hai công cụ có tên gần giống là hai dịch vụ khác nhau. OneLab có luồng nghiên cứu tương tự, không sao chép giao diện hay khai thác điểm cuối không công khai. Trong Keyword Lab, nhóm câu hỏi/so sánh/bối cảnh là phân loại dựa trên chữ, cần kiểm tra lại. Mục đối chiếu chỉ ghép cụm từ giống nhau và giữ số theo từng nguồn/kỳ/thị trường.

## Bài nghiệm thu với hồ sơ Mỹ

1. Dùng cùng seed `beginner needlepoint bag charm kit`. Đặt khu vực Mỹ và ghi rõ nền tảng, ngày. Nhập báo cáo Keyword.io từ Google/YouTube; nếu muốn đo volume thị trường, dùng Keyword Planner hoặc API đã cấp phép.
2. Chọn một cụm hỏi cách làm, một cụm có bối cảnh (ví dụ quà cho người mới) và cụm có dấu hiệu muốn mua nếu xuất hiện. **Không bắt buộc phải có cả ba:** chưa thấy thì ghi thiếu dữ liệu, không tự tạo số hoặc truy vấn dưới nhãn nhà cung cấp.
3. So cùng cụm giữa hai nguồn khi phù hợp, nhưng không cộng các chỉ số. Click/impression của shop và search volume thị trường luôn có nghĩa khác nhau. Đối chiếu bằng Google Trends nếu có nguy cơ mùa lễ.
4. Xuất keyword đã chọn sang Marketing Lab. Bổ sung câu hỏi thật của khách, mô tả mẫu/ảnh đã kiểm, ưu đãi và phần chưa rõ. Xem góc, bằng chứng cần quay, chỉ số cần đo, rồi chọn một góc làm trang mobile đầu tiên.
5. Kiểm từng phần của trang: hero khớp hook, demo thật, trong hộp có gì, ưu đãi, giao/đổi trả, FAQ và CTA. Không công bố thời gian hoàn thành, giá, kết quả, đánh giá hay thông tin giao hàng chưa xác minh.
6. Thử trên cơ sở dữ liệu thật của chính bạn trước khi gọi bản này hoàn thành. Vòng offline không chứng minh quota, quyền, giá API, hay downstream Shopify. Bản V2 không bị thay thế; chưa phát hành app Shopify public, không tự đăng listing hoặc chạy quảng cáo.

## Vì sao không gộp thành “điểm winner”

Có hai kết luận riêng: (1) bằng chứng đủ mạnh để chọn một ngách đáng thử và (2) đủ điều kiện kinh tế để theo đuổi bằng traffic trả phí. Keyword giúp (1); đơn thật, giao hàng, hoàn trả và lãi mới giúp (2).

### Kiểm tra giao diện Keyword.io ngoài đời

Ngày 13/12/2026, tìm `beginner needlepoint kit` trên giao diện công khai Keyword.io, nền tảng Google, chọn `United States (en)`. Giao diện hiển thị 306 gợi ý; điều này **không** có nghĩa 306 lượt tìm. Hai ví dụ quan sát thủ công dùng cho bài kiểm tra giao dữ liệu là `what supplies do you need for needlepoint` và `beginner needlepoint kit bag charm`. Nút xuất báo yêu cầu tài khoản; không đăng ký, không qua mặt để xuất hàng loạt, không gọi API Keyword.io, không tự đoán volume. Hai ví dụ được nhập dưới dạng danh sách kiểm tra ngắn.

### Bảo toàn bằng chứng khi chuyển góc bán

Các báo cáo có cùng keyword vẫn giữ riêng theo mã báo cáo, nền tảng, thị trường và kỳ đo (nếu người dùng cung cấp). Chỉ bỏ trùng khi cùng dòng được chọn hai lần trong cùng báo cáo. Khoảng như 100–1K giữ hai cận, không biến thành 550 hoặc xếp hạng như volume chính xác. Ngày nhập không thay thế kỳ dữ liệu.

Với pilot charm, dùng `beginner needlepoint kit` làm từ khóa rộng để đối chiếu, không làm bằng chứng chính cho bộ đôi. Chạy cùng phạm vi cho `needlepoint bag charm kit`, `beginner needlepoint bag charm kit`, `self finishing needlepoint bag charm`, `needlepoint kit for two` và `needlepoint bag charm`. Đây là các giả thuyết truy vấn, không phải kết quả đã đo. Kiểm tra một cụm cụ thể và một cụm rộng đến tận bản nháp Marketing Lab trước khi nghiệm thu.

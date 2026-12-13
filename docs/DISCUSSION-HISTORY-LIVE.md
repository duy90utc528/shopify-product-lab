# Lịch sử thảo luận: nguồn bổ sung không cần Google Ads

## Quyết định cần hỗ trợ
Nếu một dạng hàng xuất hiện từ bài cũ, trước khi mất thời gian xin giá mẫu, kiểm xem gần đây người ta còn nhắc đến vấn đề hoặc hỏi mua hay không. Đây là bước sàng lọc, không thay thế lượng tìm kiếm tại Mỹ. Bắt đầu với nhóm nhà cửa nhỏ mà OneLab đang dò.

## Cách sử dụng
Discovery → **Chạy Radar** → **Kiểm nhu cầu Google US** → **Đọc hai kỳ từ diễn đàn**. App gợi ý một cụm mô tả vấn đề với một số ứng viên; có thể thay cụm trước khi bấm. Không cần đăng nhập hoặc gửi CSV cho bước này. Google Trending Now và Keyword Planner vẫn là các nguồn riêng.

- App gọi [Stack Exchange Advanced Search](https://api.stackexchange.com/docs/advanced-search) chính thức của Lifehacks và Home Improvement, đúng một trang tối đa 25 tiêu đề trên mỗi nguồn/kỳ, sắp theo **ngày đăng**, không theo ngày bài được trả lời. Mỗi kỳ 90 ngày UTC, không dùng ngày đang chạy. Tìm theo cụm trong tiêu đề, không tính mọi cách diễn đạt tương đương.
- Giữ nhãn vướng mắc, hỏi mua, sửa/linh kiện và chưa rõ riêng. Bỏ quảng bá rõ/rủi ro, dữ liệu liên hệ, tiêu đề không khớp và bản trùng; bài trùng ở hai kỳ chỉ giữ lần xuất hiện sớm hơn. Không lấy người đăng hoặc nội dung bài, chỉ hiện link gốc. Không biết vị trí người đăng.
- Có thể thiếu dữ liệu do giới hạn một trang hoặc do nguồn không trả. App ghi rõ. Không suy rằng số 0 trong mẫu là không có nhu cầu, không tự tính % tăng trưởng hoặc gán nhãn bán chạy. Hạn mức dùng chung với nút Radar; không tự thử lại.
- Để xem chuỗi Google US theo cụm: dùng liên kết Google Trends có sẵn hoặc nhập CSV từ Google. Không vượt giới hạn Google bằng endpoint nội bộ. Keyword Planner tự động còn cần quyền Google Ads API.

## Kiểm chứng với nguồn thật
Ngày 13/12/2026, endpoint Worker của OneLab được chạy với SQLite cục bộ và Stack Exchange **thật**; không dùng bộ mô phỏng để đếm số sau đây.

| Cụm | 16/06–13/09 UTC | 14/09–12/12 UTC | Quyết định |
| --- | --- | --- | --- |
| `towel rack` | 0 | 0 | Chưa đủ căn cứ từ truy vấn này. |
| `towel` | 2: [nguồn 1](https://diy.stackexchange.com/questions/331728), [nguồn 2](https://diy.stackexchange.com/questions/331668) | 0 | Cả hai tiêu đề chưa đủ dấu hiệu ý định mua; không kết luận nhu cầu giảm. |

Cả bốn trang nguồn/kỳ của mỗi truy vấn đều trả bình thường. Giá treo khăn vẫn chưa có bằng chứng thật để mua mẫu. Không dùng các con số trên thay cho báo cáo Trends/Keyword Planner US.

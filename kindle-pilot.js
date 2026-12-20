// Public examples checked 2026-12-20. Proposed concepts only. No placements or sales.
(function () {
'use strict';
const books = [
  {
    topic: 'Cozy fantasy seaside village',
    reader: 'Người thích truyện kỳ ảo ấm áp, ít xung đột, không muốn thêm một truyện phù thủy.',
    moment: 'Vừa đọc xong một truyện thư giãn và muốn tìm cuốn tiếp theo để đọc trước khi ngủ.',
    promise: 'Một thị trấn ven biển nơi người sửa chuông gió nghe được những lời cảm ơn chưa kịp gửi. Mỗi chương khép lại một câu chuyện nhỏ.',
    sample: 'Cảnh tiếng Anh độc lập về chiếc chuông mang lời cảm ơn tới người lái phà. Đo xem ai muốn đọc câu chuyện của chiếc chuông tiếp theo khi thấy giá dự kiến.',
    signals: [
      { type: 'book', note: 'Một độc giả tìm truyện kỳ ảo thư giãn sau khi đọc xong một cuốn cùng thể loại.',
        url: 'https://www.reddit.com/r/CozyFantasy/comments/1sa15wd/just_finished_legends_lattes_now_looking_for/' },
      { type: 'bought', note: 'Người hỏi muốn bối cảnh ấm áp, ít hành động rồi cập nhật rằng họ đã mua hai cuốn. Chưa biết định dạng hay nơi mua.',
        url: 'https://www.reddit.com/r/CozyFantasy/comments/1tjfukc/i_need_more_books_with_the_same_cozy_vibe_as_the/' },
      { type: 'gap', note: 'Một độc giả tìm truyện cùng cảm giác nhưng muốn chủ đề khác phù thủy.',
        url: 'https://www.reddit.com/r/CozyFantasy/comments/1x8gbfa/cosy_fantasy_thats_not_about_witches/' }
    ],
    routes: [
      { name: 'r/CozyFantasy · Self-Promo Sunday', channel: 'community', access: 'open',
        url: 'https://www.reddit.com/r/CozyFantasy/comments/1yjy7oc/selfpromo_sunday/',
        note: 'Đây là bài cũ để xem quy định. Tìm luồng Chủ nhật mới nhất. Công khai mọi phần dùng AI kể cả ý tưởng, ghi công họa sĩ. Không rút gọn link. Xác minh trước khi mời đọc thử.' },
      { name: 'Louise Daerr · Indie Author Spotlight', channel: 'partner', access: 'pitch',
        url: 'https://www.louisedaerr.com/get-featured',
        note: 'Sau xuất bản, có thể ứng tuyển phỏng vấn tác giả độc lập miễn phí qua biểu mẫu. Đề tài đề xuất là âm thanh của một thị trấn biển. Xác minh chính sách AI và liên kết. Chưa được chọn.' },
      { name: 'Arcane Tomes · Bookshelf', channel: 'partner', access: 'pitch',
        url: 'https://www.arcanetomes.org/p/call-for-submissions.html',
        note: 'Khi có sách, chuẩn bị giới thiệu, tiểu sử và bìa nhỏ cho danh mục indie fantasy miễn phí. Hỏi chính sách AI và quyền dùng link riêng. Chưa được duyệt.' },
      { name: "Rachel's Novel Adventure", channel: 'creator', access: 'research',
        url: 'https://www.youtube.com/watch?v=xuQOJRAjUzc',
        note: 'Kết quả YouTube ngày 20/12/2026 có video giới thiệu truyện kỳ ảo nhẹ nhàng đăng ngày 13/09/2026. Xem video và kiểm tra quy định nhận truyện mới dùng AI trước khi đề xuất một cảnh đọc độc lập.' },
      { name: 'Fine Reads', channel: 'creator', access: 'research',
        url: 'https://www.youtube.com/watch?v=n38ZWBu2xmU',
        note: 'Tiêu đề video ngày 16/12/2025 cho thấy từng giới thiệu fantasy độc lập. Xem hoạt động gần đây, độ phù hợp của độc giả và điều kiện nhận sách. Chưa biết phí hoặc chính sách AI.' },
      { name: 'Cozy Up With Fantasy', channel: 'partner', access: 'blocked',
        url: 'https://www.cozyupwithfantasy.com/for-authors/',
        note: 'Loại cho phương án Muse tạo nội dung hoặc bìa bằng AI tạo sinh theo quy định của chương trình.' }
    ]
  },
  {
    topic: 'Spanish A2 mystery short stories',
    reader: 'Người lớn nói tiếng Anh học tiếng Tây Ban Nha, muốn đọc truyện vừa sức.',
    moment: 'Vừa bỏ dở một cuốn quá khó hoặc quá nhạt và đang tìm sách khác trên Kindle.',
    promise: 'Một vụ mất đồ mỗi tối, manh mối lặp lại qua hội thoại. Độc giả thử đoán trước khi mở lời giải.',
    sample: 'Một câu đố tiếng Tây Ban Nha kèm bảng từ ngắn. Cần giáo viên kiểm tra ngôn ngữ và độ khó trước khi gắn nhãn A2.',
    signals: [
      { type: 'book', note: 'Có yêu cầu tìm sách trình độ A2–B1, kèm thảo luận về truyện phân cấp trên Kindle.',
        url: 'https://www.reddit.com/r/Spanish/comments/1ilplut/' },
      { type: 'gap', note: 'Một số độc giả chê truyện phân cấp thiếu hấp dẫn. Có người đọc qua gói thuê bao, chưa rõ có mua lẻ.',
        url: 'https://www.reddit.com/r/dreamingspanish/comments/1vqwwku/whats_your_next_goal_and_i_cant_stand_the_olly/' }
    ],
    routes: [
      { name: 'r/Spanish · Weekly Self-Promotion', channel: 'community', access: 'open',
        url: 'https://www.reddit.com/r/Spanish/comments/1yjmsrx/weekly_selfpromotion_mega_thread/',
        note: 'Tìm luồng mới, kiểm tra quy định hiện hành kể cả AI. Chỉ giới thiệu trong luồng dành riêng, minh bạch vai trò và tối đa một bình luận mỗi tuần.' },
      { name: 'Profe Lee · Graded readers', channel: 'partner', access: 'research',
        url: 'https://profelee.com/books/',
        note: 'Có danh mục sách theo độ khó. Xác minh còn hoạt động, có nhận đề xuất độc lập miễn phí và phù hợp với độc giả người lớn không.' }
    ]
  },
  {
    topic: 'First night new puppy sleep routine',
    reader: 'Hai người cùng đón chó con lần đầu, lịch làm việc khác nhau.',
    moment: 'Trước ngày đón chó, hai người chưa biết ai trực đêm và cách bàn giao buổi sáng.',
    promise: 'Tự lập lịch phân công bảy đêm theo ca làm việc, có cách đổi ca khi kế hoạch thay đổi.',
    sample: 'Bảng chia ca một đêm cho hai người, kèm một ví dụ điền sẵn. Chỉ tổ chức lịch gia đình, không đưa lời khuyên thú y.',
    signals: [
      { type: 'book', note: 'Một gia đình sắp đón chó hỏi sách, video và kinh nghiệm chuẩn bị. Chưa biết họ có mua sách riêng về chia ca không.',
        url: 'https://www.reddit.com/r/puppy101/comments/1t77ixq/seeking_advicereading_for_first_puppy/' },
      { type: 'need', note: 'Người nuôi trao đổi cách chia ca ngủ. Câu trả lời miễn phí có thể đã đủ.',
        url: 'https://www.reddit.com/r/puppy101/comments/1wi3a82/new_puppy_owners_on_no_sleep_looking_for_ideas/' }
    ],
    routes: [
      { name: 'McCann Dog Training', channel: 'creator', access: 'research',
        url: 'https://www.youtube.com/watch?v=_ukd2qld9lU',
        note: 'Video ngày 19/04/2025 nói về đêm đầu. Xem lại hoạt động mới và chính sách hợp tác trước khi đề xuất mẫu cho phần tài liệu đi kèm.' },
      { name: 'Flying D Kennels · Go Home Information', channel: 'partner', access: 'research',
        url: 'https://flyingdkennels.com/go-home-information-1',
        note: 'Trang hướng dẫn trước buổi đón chó. Kiểm tra nhu cầu bổ sung một bảng phân công độc lập và khả năng hợp tác miễn phí.' },
      { name: 'My Doodle Puppy', channel: 'partner', access: 'blocked',
        url: 'https://www.mydoodlepuppy.com/write-for-us',
        note: 'Loại vì trang công bố phí gửi bài 100 USD.' }
    ]
  }
];
if (typeof module !== 'undefined') module.exports = { books };
else globalThis.KindlePilot = { books };
})();

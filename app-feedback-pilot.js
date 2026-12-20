// Public summaries only. Dates from the discussion or review. No names, quotes or inferred ratings.
(function (root) {
  const rows = {
    pdfdesk: [
      {
        app: 'XPDF9VL4D5XR9W',
        url: 'https://forum.pdf-xchange.com/viewtopic.php?p=201669',
        date: '2026-03-03',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'complaint',
        theme: 'ocr',
        note: 'Bản Editor Plus 10.8.4.409 bỏ sót một hàng số. Người dùng thử cách hỗ trợ đề xuất nhưng vẫn không đọc được. Chất lượng tài liệu có thể ảnh hưởng kết quả.'
      },
      {
        app: 'XPDF9VL4D5XR9W',
        url: 'https://forum.pdf-xchange.com/viewtopic.php?p=205712',
        date: '2026-01-15',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'unmet',
        theme: 'editable',
        note: 'Có tệp sau OCR vẫn không chỉnh được chữ. Cần phân biệt văn bản tìm kiếm với văn bản chỉnh sửa và kiểm tra điều kiện của bản nâng cao.'
      },
      {
        app: 'XPDF9VL4D5XR9W',
        url: 'https://forum.pdf-xchange.com/viewtopic.php?p=204386',
        date: '2026-07-15',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'complaint',
        theme: 'language',
        note: 'Triển khai mới gặp lỗi nhận diện biểu mẫu với chế độ nâng cao, danh sách ngôn ngữ trống. Chuyển sang mặc định thì chạy được.'
      },
      {
        app: 'XPDF9VL4D5XR9W',
        url: 'https://forum.pdf-xchange.com/viewtopic.php?t=49404',
        date: '2026-04-21',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'resolved',
        theme: 'language',
        note: 'Người dùng xác nhận đã giải quyết xung đột môi trường cục bộ. Không coi đây là lỗi chung của mọi bản cài.'
      },
      {
        app: 'XPDF9VL4D5XR9W',
        url: 'https://forum.pdf-xchange.com/viewtopic.php?p=206493',
        date: '2026-11-07',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'resolved',
        theme: 'ocr',
        note: 'Chế độ nâng cao từng báo lỗi ở cuối lượt OCR. Người đăng xác nhận đã hoạt động lại sau cập nhật ngày 11 tháng 11.'
      },
      {
        app: 'XPDF9VL4D5XR9W',
        url: 'https://forum.pdf-xchange.com/viewtopic.php?p=201313',
        date: '2026-02-02',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'excluded',
        theme: 'ocr',
        note: 'Lỗi thuộc bộ công cụ phát triển phần mềm, khác phạm vi ứng dụng của nhân viên văn phòng.'
      }
    ],
    reading: [
      {
        app: 'com.adobe.reader',
        url: 'https://community.adobe.com/%EC%A3%BC%EC%9A%94-%EC%9D%B4%EC%8A%88-772/adobe-acrobat-android%EC%97%90%EC%84%9C-pdf-%EC%86%90%EA%B8%80%EC%94%A8-%ED%95%84%EA%B8%B0%EA%B0%80-%EC%A0%80%EC%9E%A5%EB%90%98%EC%A7%80-%EC%95%8A%EA%B3%A0-%EC%82%AC%EB%9D%BC%EC%A1%8C%EC%8A%B5%EB%8B%88%EB%8B%A4-1650998',
        date: '2026-10-13',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'complaint',
        theme: 'recovery',
        note: 'Acrobat Android báo lỗi tệp khi đóng. Người viết vẫn thấy ghi chú cũ nhưng mất phần viết tay mới nhất trên tệp cục bộ. Chưa xác nhận nguyên nhân.'
      },
      {
        app: 'com.adobe.reader',
        url: 'https://www.reddit.com/r/Acrobat/comments/1x21s5g/adobe_acrobat_on_android_tablet/',
        date: '2026-10-10',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'request',
        theme: 'ink',
        note: 'Người dùng bút Samsung muốn chỉnh nét đã vẽ sau khi lưu mà không cần xóa toàn bộ. Cũng phản ánh nét gốc bị thay đổi.'
      },
      {
        app: 'com.adobe.reader',
        url: 'https://play.google.com/store/apps/details?id=com.adobe.reader',
        date: '2026-04-17',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'complaint',
        theme: 'focus',
        note: 'Bảng tùy chọn làm gián đoạn đọc toàn màn hình. Hỗ trợ cho biết chạm một lần để ẩn thanh công cụ, cần kiểm tra khả năng tìm thấy thao tác.'
      },
      {
        app: 'com.xodo.pdf.reader',
        url: 'https://www.reddit.com/r/androidapps/comments/1tx0676/xodo_alternatives_free_or_1_time_purchase/',
        date: '2026-06-04',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'complaint',
        theme: 'latency',
        note: 'Người dùng Xodo phản ánh giật khi học, muốn giữ khả năng ghi thay đổi vào PDF. Chưa biết thiết bị hay kích thước tệp.'
      },
      {
        app: 'com.xodo.pdf.reader',
        url: 'https://www.reddit.com/r/pdf/comments/1gw7yhs',
        date: '2024-11-21',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'complaint',
        theme: 'recovery',
        note: 'Người dùng Lenovo P11 mở lại bài học và không thấy chú thích Xodo. Bài cũ, cần kiểm tra phiên bản mới.'
      },
      {
        app: 'com.adobe.reader',
        url: 'https://community.adobe.com/questions-15/highlighting-lost-in-android-acrobat-reader-8725',
        date: '2019-07-25',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'complaint',
        theme: 'recovery',
        note: 'Mất đánh dấu sau khi mở lại sách qua Dropbox trên Android. Đây là luồng đồng bộ cũ.'
      },
      {
        app: 'com.xodo.pdf.reader',
        url: 'https://play.google.com/store/apps/details?id=com.xodo.pdf.reader',
        date: '2024-11-21',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'complaint',
        theme: 'pricing',
        note: 'Đánh giá Xodo nhắc chi phí thuê bao khi chỉnh sửa PDF và muốn trả một lần. Không dùng để suy ra giá hiện tại.'
      },
      {
        app: 'com.adobe.reader',
        url: 'https://community.adobe.com/questions-15/can-i-restore-comments-and-notes-after-the-app-crashes-1555978',
        date: '2026-04-01',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'excluded',
        theme: 'recovery',
        note: 'Bị mất chú thích sau khi ứng dụng tự đóng. Chỉ xác định được thiết bị di động, chưa rõ nền tảng.'
      },
      {
        app: 'com.xodo.pdf.reader',
        url: 'https://www.reddit.com/r/pdf/comments/1nd9erc',
        date: '',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'excluded',
        theme: 'recovery',
        note: 'Bài viết đề cập iPad. Loại khỏi kết luận cho Android.'
      }
    ],
    history: [
      {
        app: 'org.rojekti.clipper',
        url: 'https://play.google.com/store/apps/details?id=org.rojekti.clipper',
        date: '2026-05-23',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'complaint',
        theme: 'interruption',
        note: 'Người dùng Clipper nói không thể đóng quảng cáo để quay về ứng dụng và đã gỡ cài đặt.'
      },
      {
        app: 'org.rojekti.clipper',
        url: 'https://play.google.com/store/apps/details?id=org.rojekti.clipper',
        date: '2026-04-15',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'request',
        theme: 'schedule',
        note: 'Mong tùy chọn kích hoạt sau khi khởi động lại điện thoại. Cần kiểm tra giới hạn hệ điều hành trước khi hứa tính năng.'
      },
      {
        app: 'org.rojekti.clipper',
        url: 'https://play.google.com/store/apps/details?id=org.rojekti.clipper',
        date: '2023-05-13',
        checked: '2026-12-20',
        rating: null,
        read: true,
        state: 'positive',
        theme: 'schedule',
        note: 'Phản hồi cũ ghi nhận sự tiện lợi khi giảm thao tác lặp. Không phải xác nhận về tính năng tự mở.'
      }
    ]
  };
  if (typeof module !== 'undefined') module.exports = rows;
  else root.FeedbackPilot = rows;
})(globalThis);

// Reference metadata only. A pin identifies a revision, not an audit or installation.
(function (root) {
  const sources = [
    {
      repo: 'Jakeschincariol/replica-skill',
      role: 'Đã tích hợp quy trình',
      note: 'Đọc reviews.csv và features.csv, đối chiếu vấn đề, ưu tiên và sinh kịch bản kiểm thử. Không cài kỹ năng từ ngoài.',
      platform: 'all',
      license: 'MIT',
      sha: '77c9436fb3d18c3d58169efb8caf4fe906b0dc51',
      checked: '2026-12-20'
    },
    {
      repo: 'realworld-apps/realworld',
      role: 'Ví dụ',
      note: 'Nhiều cách triển khai cùng một ứng dụng web. Hữu ích khi so sánh kiến trúc.',
      platform: 'all',
      license: 'NOASSERTION',
      sha: '4248dbe042138a357578c15a655a38c12abba353',
      checked: '2026-12-20'
    },
    {
      repo: 'github/spec-kit',
      role: 'Đã tích hợp quy trình',
      note: 'Khi chọn vấn đề, OneLab xuất đặc tả, kế hoạch, nhiệm vụ, danh sách kiểm tra và liên kết từng yêu cầu với nguồn.',
      platform: 'all',
      license: 'MIT',
      sha: 'ef49c03881f773da55019f50bc41156a6334ec43',
      checked: '2026-12-20'
    },
    {
      repo: 'flutter/flutter',
      role: 'SDK khi lập trình',
      note: 'Đề xuất Flutter cho nguyên mẫu Windows và Android. Cài SDK ổn định theo tài liệu chính thức khi bắt đầu lập trình.',
      platform: 'all',
      license: 'BSD-3-Clause',
      sha: 'c6699b11bc6ff92019980e85ed7bd9a493a8e928',
      checked: '2026-12-20'
    },
    {
      repo: 'flutter/samples',
      role: 'Ví dụ',
      note: 'Xem cấu trúc dự án, điều hướng, lưu trạng thái và cách viết kiểm thử với Flutter.',
      platform: 'all',
      license: 'NOASSERTION',
      sha: '6e54d9000b5d39be3e29c4938a248da570579347',
      checked: '2026-12-20'
    },
    {
      repo: 'microsoft/WinUI-Gallery',
      role: 'Ví dụ',
      note: 'Tham khảo bố cục Windows, điều hướng bằng bàn phím và trạng thái điều khiển. Không cần cài WinUI để dùng OneLab.',
      platform: 'windows',
      license: 'MIT',
      sha: '8ead97498abe4dceed7d37f32133c6e8bfad8155',
      checked: '2026-12-20'
    },
    {
      repo: 'android/compose-samples',
      role: 'Ví dụ',
      note: 'Tham khảo thao tác chạm và giao diện thích nghi trên Android. Không cần thêm Compose cho dự án Flutter.',
      platform: 'android',
      license: 'Apache-2.0',
      sha: '924e1b5587f54f1a8b48c39aee0f30c2f503f97d',
      checked: '2026-12-20'
    }
  ];
  if (typeof module !== 'undefined') module.exports = sources;
  else root.StudioSources = sources;
})(globalThis);

// Normalize public feedback into a private evidence ledger. No network, agents or installs.
(function (root) {
  'use strict';
  const R = typeof module !== 'undefined' ? require('./app-intelligence.js') : root.AppResearch;
  const version = 'onelab-feedback-1';
  const states = {
    pending: 'Chưa đọc',
    complaint: 'Phàn nàn',
    request: 'Thiếu tính năng',
    unmet: 'Tác vụ chưa giải quyết',
    positive: 'Hài lòng',
    resolved: 'Đã có cách xử lý',
    excluded: 'Loại trừ'
  };
  const signals = {
    none: 'Chưa rõ về giá',
    past: 'Kể đã trả tiền',
    conditional: 'Sẽ trả nếu phù hợp',
    once: 'Thích mua một lần',
    objection: 'Phàn nàn về giá',
    refusal: 'Không muốn trả',
    pricing: 'Nhắc tới giá'
  };
  const kinds = ['complaint', 'request', 'unmet'];
  // Each playbook is a proposed experiment. It never claims to describe a competitor's internals.
  const recipes = {
    ink: [
      'Sửa nét bút sau khi lưu',
      'M',
      /stylus|handwrit|drawn|inking|nét bút/i,
      'Có thể chọn và sửa một nét sau khi mở lại tài liệu mà không mất các nét khác.',
      'Vẽ ba nét mẫu trên trang 2, lưu, mở lại rồi di chuyển riêng nét thứ hai.',
      'Lưu tọa độ theo trang và mã nét. Mỗi thay đổi tạo một thao tác có thể hoàn tác, không làm phẳng toàn bộ trang khi lưu nháp.',
      'Cho chọn, di chuyển và hoàn tác từng nét bằng bút hoặc chạm. Báo rõ khi mở bản đã làm phẳng.',
      'Chỉ nét thứ hai đổi vị trí. Sau hoàn tác cả ba nét trở về vị trí cũ.',
      'Khi tệp không còn dữ liệu nét riêng lẻ, giữ nguyên trang và giải thích giới hạn chỉnh sửa.'
    ],
    latency: [
      'Giảm giật khi viết trên PDF',
      'L',
      /lagging|laggy|slow|delay|stutter|giật|chậm/i,
      'Tiếp tục viết khi ứng dụng đang xử lý một trang khác.',
      'Dùng tài liệu mẫu 30 trang, mô phỏng 50 thao tác bút trong lúc chuyển trang.',
      'Tách xử lý trang khỏi luồng nhận nét, giới hạn hàng chờ và bỏ kết quả cũ khi đổi trang.',
      'Hiển thị nét tạm thời tại vị trí bút và trạng thái xử lý rõ ràng.',
      'Ghi nhận đủ 50 thao tác theo thứ tự. Đo độ trễ p95 trên thiết bị mục tiêu trước và sau khi sửa.',
      'Giả lập kết quả xử lý về muộn. Không gắn nét lên trang khác hoặc chặn nút hủy.'
    ],
    editable: [
      'Phân biệt OCR tìm kiếm với chỉnh sửa',
      'M',
      /not editable|editable text|edit after ocr|không sửa được chữ/i,
      'Biết tệp sau nhận dạng có thể chỉnh sửa hay chỉ tìm kiếm được.',
      'Dùng hai PDF mẫu, một bản chỉ có lớp tìm kiếm và một bản có khối văn bản sửa được.',
      'Xác định khả năng theo từng trang. Tách thuộc tính cho phép tìm kiếm và cho phép sửa trong kết quả.',
      'Hiển thị khả năng có sẵn trước khi chạy và trong màn hình kết quả. Không hứa sửa chữ khi thiếu hỗ trợ.',
      'Cả hai tệp đều được gắn đúng nhãn. Chỉ bản đủ điều kiện có nút sửa.',
      'Nếu chưa biết khả năng, hiển thị chưa xác định và không ghi vào tệp gốc.'
    ],
    recovery: [
      'Khôi phục ghi chú sau gián đoạn',
      'L',
      /annotat|highlight|unsaved|lost (?:my |the )?(?:notes|work|data)|not sav|disappear|mất ghi chú|không lưu/i,
      'Giữ được phần ghi chú đã xác nhận lưu ngay cả khi đóng ứng dụng bất ngờ.',
      'Dùng PDF giả lập ba trang, thêm hai nét vào trang 2 và ngắt phiên sau lần lưu thứ hai.',
      'Lưu từng phiên bản nét vẽ cục bộ theo tài liệu và mã trang. Xác nhận lưu sau khi ghi thành công. Khôi phục phiên hợp lệ gần nhất khi mở lại.',
      'Hiển thị đang lưu, đã lưu và chưa lưu. Cho xem trước, phục hồi hoặc bỏ bản nháp mà không sửa bản gốc.',
      'Mở lại 3 lần vẫn thấy đúng 2 nét ở trang 2, không nhân đôi và không thay tệp đầu vào.',
      'Giả lập hết dung lượng hoặc bản nháp mới nhất bị hỏng. Báo chưa lưu, giữ bản tốt trước đó và cho thử lại.'
    ],
    ocr: [
      'Phát hiện trang OCR bỏ sót chữ',
      'L',
      /\bocr\b|recogniz.{0,6} text|text recognition|nhận dạng chữ/i,
      'Tìm lại được mã trên trang scan và biết trang nào cần tự kiểm tra.',
      'PDF mẫu có 3 trang, 1 trang scan mang mã DEMO-240, 1 trang đã có lớp chữ và 1 ảnh mờ.',
      'Tách kết quả nhận dạng theo mã trang, giữ lớp chữ cũ và đánh dấu kết quả rỗng hoặc độ tin cậy thấp. Dùng bộ nhận dạng giả lập cho kiểm thử lặp lại.',
      'Liệt kê trang cần kiểm tra, cho xem trước kết quả tìm kiếm và xuất sang tên tệp mới.',
      'Tìm DEMO-240 dẫn đến đúng trang scan, trang mờ được gắn cờ và tệp gốc còn nguyên.',
      'Mô phỏng bộ nhận dạng trả chuỗi rỗng hoặc lỗi giữa chừng. Không báo thành công toàn bộ hay để lại tệp xuất dở.'
    ],
    language: [
      'Báo thiếu ngôn ngữ OCR trước khi chạy',
      'M',
      /ocr.{0,28}language|no languages|language pack|ngôn ngữ ocr/i,
      'Biết bộ nhận dạng có hỗ trợ ngôn ngữ cần dùng trước khi mở tài liệu.',
      'Giả lập hai cấu hình có và không có bộ ngôn ngữ đã chọn.',
      'Truy vấn khả năng của bộ OCR khi bắt đầu và khi người dùng thay đổi ngôn ngữ. Phân biệt thiếu dữ liệu với không thể khởi tạo.',
      'Nêu ngôn ngữ còn thiếu, cho chọn bộ có sẵn hoặc thử kiểm tra lại.',
      'Không gọi OCR khi thiếu ngôn ngữ. Sau khi có bộ phù hợp, chỉ chạy đúng một lần.',
      'Nếu dịch vụ không phản hồi thì giữ nguyên tài liệu, hiển thị trạng thái lỗi và cho hủy.'
    ],
    focus: [
      'Chế độ đọc ít bị che khuất',
      'S',
      /full.?screen|toolbar|sidebar|options panel|toàn màn hình/i,
      'Đọc nội dung trọn trang mà vẫn mở lại được các điều khiển.',
      'Mở một PDF ba trang, ở trang 2 bật chế độ đọc tập trung rồi xoay thiết bị.',
      'Quản lý trạng thái thanh công cụ và vị trí đọc theo từng tệp.',
      'Cung cấp nút ẩn hiện có nhãn trợ năng, phục hồi điều khiển bằng thao tác chạm hoặc phím Esc.',
      'Sau 3 lần bật tắt vẫn ở trang 2 và không có thanh công cụ che vùng đọc.',
      'Khi mất tiêu điểm hoặc đổi kích thước, luôn khôi phục được điều hướng.'
    ],
    interruption: [
      'Thoát nội dung làm gián đoạn',
      'S',
      /\bads?\b|advertis|popup|quảng cáo/i,
      'Trở về tác vụ đang làm ngay khi một bảng phụ hiện lên.',
      'Mở bản nháp, hiển thị bảng thông tin giả lập, sau đó đóng bằng thao tác hệ thống.',
      'Quản lý lớp hiển thị cục bộ và bảo toàn dữ liệu đang nhập. Không tích hợp quảng cáo thật.',
      'Luôn có nút đóng hiển thị và hỗ trợ Back hoặc Esc mà không kích hoạt liên kết ngoài.',
      'Cả thao tác đóng và phím hệ thống đều trở về đúng bản nháp trong một bước.',
      'Nếu nội dung phụ lỗi tải, không che tác vụ chính và không tự mở trình duyệt.'
    ],
    pricing: [
      'Báo rõ giới hạn trước khi thao tác',
      'S',
      /subscription|pricing|paywall|monthly fee|one.time purchase|thuê bao|trả phí/i,
      'Biết trước tính năng nào có thể dùng trước khi nhập dữ liệu.',
      'Dùng hai cấu hình quyền giả lập miễn phí và có quyền xuất nâng cao.',
      'Tạo ma trận quyền cục bộ. Kiểm tra trước khi bắt đầu thao tác, không kết nối thanh toán.',
      'Hiển thị giới hạn bên cạnh thao tác và cho phép quay lại bản nháp.',
      'Cả hai cấu hình đều cho biết khả năng xuất trước bước nhập. Không có giao dịch.',
      'Khi không xác định được quyền, giữ dữ liệu và thông báo trạng thái, không tính phí.'
    ],
    rename: [
      'Đổi tên không ghi đè',
      'M',
      /rename|file name|overwrite|đổi tên|ghi đè/i,
      'Xem trước kết quả đổi tên và tránh mất tệp.',
      'Mười tệp thử có hai tên đích trùng và một tệp chỉ đọc.',
      'Lập danh sách tên đích, kiểm tra xung đột cả trong lô và trên thiết bị trước khi ghi.',
      'Hiển thị cặp tên cũ và mới, cho bỏ qua tệp lỗi hoặc hủy lô.',
      'Phát hiện đủ hai xung đột và tệp chỉ đọc, không ghi đè.',
      'Thu hồi quyền giữa lô. Nêu rõ từng tệp thành công hoặc chưa đổi và giữ dữ liệu.'
    ],
    selection: [
      'Chọn ảnh nên giữ',
      'M',
      /duplicate|similar photos|blurry|deleted photos|ảnh trùng/i,
      'So sánh ảnh gần giống trước khi quyết định giữ ảnh.',
      'Mười hai ảnh thử, trong đó có ba nhóm gần giống và hai ảnh có tên trùng.',
      'Nhóm theo định danh và độ tương tự trên dữ liệu thử. Lưu lựa chọn theo mã ảnh, không theo tên.',
      'Cho xem cạnh nhau, thay ảnh cần giữ, hoàn tác và chỉ xem trước hành động xóa.',
      'Cả ba nhóm giữ đúng ảnh đã chọn sau khi sắp xếp lại. Không xóa ảnh thật.',
      'Hủy hoặc mất quyền truy cập phải giữ đủ mười hai tệp đầu vào.'
    ],
    schedule: [
      'Trạng thái sau khi khởi động lại',
      'M',
      /start.*(?:boot|automatically)|restart|khởi động lại/i,
      'Biết khi nào tính năng đã sẵn sàng sau khi mở lại máy.',
      'Giả lập khởi động lại khi tùy chọn đang bật và tắt.',
      'Phục hồi lựa chọn người dùng. Dùng trạng thái hệ điều hành cho phép và yêu cầu thao tác chủ động khi cần.',
      'Hiển thị trạng thái hoạt động và lối mở lại. Không giám sát nội dung nền.',
      'Sau khi mở lại, cả hai cấu hình phản ánh đúng lựa chọn và quyền hiện tại.',
      'Khi quyền bị từ chối, không đọc dữ liệu hoặc khởi động ngầm.'
    ],
    offline: [
      'Tiếp tục công việc khi mất mạng',
      'M',
      /offline|upload|internet|privacy|ngoại tuyến|mất mạng/i,
      'Hoàn thành tác vụ cục bộ khi không có mạng.',
      'Tạo bản ghi mẫu khi ngoại tuyến, tắt ứng dụng rồi mở lại.',
      'Tách kho dữ liệu cục bộ, không gọi dịch vụ ngoài nếu chưa được đồng ý.',
      'Cho biết bản ghi đang ở thiết bị và cung cấp tùy chọn xóa bản nháp.',
      'Nội dung khớp sau ba lần mở lại, không có yêu cầu mạng ngoài.',
      'Khi ghi lỗi không đánh dấu đã lưu, vẫn cho sao chép dữ liệu mẫu.'
    ],
    stability: [
      'Phục hồi khi thao tác bị lỗi',
      'M',
      /crash|freez|hangs|stopped working|treo máy|bị văng/i,
      'Tiếp tục tác vụ mà không làm hỏng dữ liệu sau lỗi xử lý.',
      'Mô phỏng hai yêu cầu liên tiếp rồi lỗi xử lý ở yêu cầu thứ nhất.',
      'Tách trạng thái xử lý, lỗi, hủy và hoàn thành. Bỏ qua kết quả muộn của thao tác đã hủy.',
      'Cung cấp nút thử lại, phản hồi trạng thái và lựa chọn quay về bước trước.',
      'Thử lại một lần chỉ tạo một kết quả hợp lệ, không ghi trùng bản ghi.',
      'Đóng màn hình khi đang chạy không để lại tệp dở hoặc tiến trình treo.'
    ]
  };
  const themes = {
    ...Object.fromEntries(Object.entries(recipes).map(([k, v]) => [k, v[0]])),
    other: 'Vấn đề khác theo phạm vi đã nhập'
  };
  const ensure = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  function clean(value, max = 380, optional = false) {
    if (optional && (!value || value === '')) return '';
    ensure(
      typeof value === 'string' &&
        value.trim() &&
        value.length <= max &&
        !/[\u0000-\u001f]|@|(?:\d[\s()-]*){10,}|https?:|(?:token|password|secret|api.?key)\s*[:=]/i.test(value),
      'Cần ghi tóm tắt ngắn, không có đường dẫn hay thông tin cá nhân.'
    );
    return value.trim();
  }
  function day(day) {
    if (!day) return '';
    ensure(
      typeof day === 'string' && /^\d{4}-\d\d(-\d\d)?$/.test(day),
      'Ngày phải ở dạng YYYY-MM hoặc YYYY-MM-DD.'
    );
    const full = day.length === 7 ? day + '-01' : day;
    ensure(
      full <= R.today() && Number.isFinite(Date.parse(full)) && new Date(full).toISOString().slice(0, 10) === full,
      'Ngày sai hoặc trong tương lai.'
    );
    return day;
  }
  function classify(text) {
    const scores = Object.keys(recipes).filter((k) => recipes[k][2].test(text));
    if (scores.includes('language')) return 'language';
    if (scores.includes('recovery')) return 'recovery';
    if (scores.includes('focus')) return 'focus';
    return scores[0] || 'other';
  }
  function fingerprint(text) {
    // Non-security checksum for duplicate detection only. Do not store review text or author IDs.
    let v = 2166136261;
    for (const c of text
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ''))
      v = Math.imul(v ^ c.codePointAt(0), 16777619);
    return (v >>> 0).toString(16).padStart(8, '0');
  }
  function canonical(url, app) {
    R.identity(url);
    const u = new URL(url);
    ensure(
      !u.username &&
        !u.password &&
        !u.port &&
        u.protocol === 'https:' &&
        !/\b(?:token|password|api[_-]?key|access[_-]?token|sig|signature|email|session)=/i.test(u.search),
      'Chỉ dùng đường dẫn công khai.'
    );
    u.hash = '';
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    ensure(!host.endsWith('.'), 'Dùng tên miền nguồn chuẩn.');
    ensure(
      !/[\s<>@\\\x00-\x1f]/.test(decodeURIComponent(u.pathname)) && u.pathname.length <= 1000,
      'Đường dẫn nguồn không hợp lệ.'
    );
    for (const p of [...u.searchParams.keys()]) {
      if (!['id', 'p', 't', 'v', 'thread', 'reviewId'].includes(p)) u.searchParams.delete(p);
      else
        ensure(
          /^[\w.-]{1,160}$/.test(u.searchParams.get(p)) && u.searchParams.getAll(p).length === 1,
          'Mã nguồn không hợp lệ.'
        );
    }
    u.searchParams.sort();
    if (host === 'play.google.com')
      ensure(
        app.platform === 'android' && u.pathname === '/store/apps/details' && u.searchParams.get('id') === app.id,
        'Sai mã Google Play.'
      );
    if (host === 'apps.microsoft.com')
      ensure(
        app.platform === 'windows' && u.pathname.toUpperCase().split('/').includes(app.id),
        'Sai mã Microsoft Store.'
      );
    return u.href;
  }
  function topicId(r) {
    if (r.theme !== 'other' || !r.custom) return r.theme;
    const slug = r.custom
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replaceAll('đ', 'd')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 36);
    return 'custom-' + (slug || 'topic') + '-' + fingerprint(r.custom);
  }
  function normalize(raw, study) {
    ensure(
      raw?.version === version && raw.study === study.id && Array.isArray(raw.rows) && raw.rows.length <= 1000,
      'Sai hồ sơ phản hồi hoặc quá 1.000 dòng.'
    );
    const rows = [],
      seen = new Set();
    let duplicates = 0;
    for (const r of raw.rows) {
      const app = study.apps.find((a) => a.id === r.app);
      ensure(app, 'Đối thủ không khớp chủ đề và nền tảng của nhóm khách.');
      const url = canonical(r.url, app),
        date = day(r.date),
        checked = day(r.checked);
      const signal = r.signal ?? 'none';
      ensure(typeof signal === 'string' && Object.hasOwn(signals, signal), 'Sai loại tín hiệu giá.');
      const state = r.state,
        theme = r.theme;
      ensure(
        typeof state === 'string' &&
          Object.hasOwn(states, state) &&
          typeof theme === 'string' &&
          Object.hasOwn(themes, theme),
        'Sai loại phản hồi hoặc nhóm vấn đề.'
      );
      ensure(checked.length === 10 && date <= checked, 'Cần ngày kiểm tra nguồn hợp lệ.');
      const note = clean(r.note, 380, state === 'pending');
      const custom = theme === 'other' ? clean(r.custom, 80, !kinds.includes(state)) : '';
      ensure(!custom || /[\p{L}\p{N}]/u.test(custom), 'Nhập tên tính năng riêng.');
      const rating = r.rating ?? null;
      ensure(
        rating === null || (Number.isInteger(rating) && rating >= 1 && rating <= 5),
        'Điểm phải từ 1 đến 5 hoặc để trống.'
      );
      ensure(
        state === 'pending' || r.read === true,
        'Phải đọc nguồn và kiểm tra đúng sản phẩm trước khi đánh dấu.'
      );
      const src = new URL(url).hostname.replace(/^www\./, '');
      const isStore = ['play.google.com', 'apps.microsoft.com'].includes(src);
      const sig = r.sig || fingerprint(note);
      ensure(typeof sig === 'string' && /^[a-f0-9]{8}$/.test(sig), 'Sai dấu nhận diện phản hồi.');
      const origin = R.identity(url);
      const keys = [
        'body:' + sig,
        ...(note ? ['note:' + fingerprint(note)] : []),
        ...(!isStore || url.includes('reviewId=') ? ['url:' + origin] : [])
      ];
      if (keys.some((k) => seen.has(k))) {
        duplicates++;
        continue;
      }
      keys.forEach((k) => seen.add(k));
      rows.push({
        app: app.id,
        url,
        date,
        rating,
        state,
        signal,
        theme,
        custom,
        read: state !== 'pending',
        note,
        checked,
        sig
      });
    }
    const focus = raw.focus || '';
    ensure(
      !focus ||
        (typeof focus === 'string' && (Object.hasOwn(themes, focus) || rows.some((r) => topicId(r) === focus))),
      'Chủ đề chưa hợp lệ.'
    );
    const totals = {};
    for (const k of ['duplicates', 'dropped']) {
      const n = raw[k] ?? 0;
      ensure(Number.isSafeInteger(n) && n >= 0 && n <= 1e7, 'Sai số liệu nguồn.');
      totals[k] = n + (k === 'duplicates' ? duplicates : 0);
    }
    return { version, study: study.id, rows, focus, matrix: matrix(raw.matrix || []), ...totals };
  }

  function matrix(rows) {
    ensure(Array.isArray(rows) && rows.length <= 180, 'Ma trận tối đa 180 tính năng.');
    const seen = new Set();
    return rows.map((r) => {
      const feature = clean(r.feature, 180),
        area = clean(r.area, 100, true);
      const priority =
        { p0: 'must', p1: 'should', p2: 'could' }[String(r.priority).toLowerCase()] ||
        String(r.priority).toLowerCase();
      const original = String(r.original).toLowerCase(),
        clone = String(r.clone).toLowerCase();
      ensure(
        ['must', 'should', 'could'].includes(priority) &&
          ['yes', 'no'].includes(original) &&
          ['yes', 'partial', 'no', 'skip'].includes(clone),
        'Kiểm tra cột priority, original và clone của features.csv.'
      );
      const notes = clean(r.notes, 280, clone !== 'skip');
      const id = area.toLowerCase() + ' ' + feature.toLowerCase();
      ensure(!seen.has(id), 'Trùng tính năng trong cùng màn hình.');
      seen.add(id);
      return { feature, area, priority, original, clone, notes };
    });
  }
  function parity(rows) {
    let total = 0,
      points = 0;
    const gaps = [];
    for (const row of matrix(rows)) {
      if (row.original !== 'yes' || row.clone === 'skip') continue;
      const w = { must: 3, should: 2, could: 1 }[row.priority];
      total += w;
      points += w * { yes: 1, partial: 0.5, no: 0 }[row.clone];
      if (row.clone !== 'yes') gaps.push(row);
    }
    return { percent: total ? Math.round((points * 1000) / total) / 10 : null, total, gaps };
  }
  function featureCSV(data) {
    const cols = ['feature', 'area', 'priority', 'original', 'clone', 'notes'];
    const cell = (v) => '"' + (/^[=+\-@]/.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"';
    return [cols.join(','), ...matrix(data.matrix || []).map((x) => cols.map((k) => cell(x[k])).join(','))].join(
      '\r\n'
    );
  }
  function fromFeatures(text) {
    return matrix(csvRows(text.replace(/^\uFEFF/, ''), ['feature', 'priority', 'clone', 'original']));
  }
  // Count transactions, never people. An exported ledger remains operator-supplied evidence.
  function orders(text, study, sku, asOf = R.today(), days = 90) {
    ensure(typeof sku === 'string' && /^[a-zA-Z0-9._-]{1,120}$/.test(sku), 'Cần mã sản phẩm hợp lệ.');
    const required = ['order_id', 'sku', 'platform', 'date', 'currency', 'amount', 'status', 'environment'];
    const rows = csvRows(text.replace(/^\uFEFF/, ''), required, 25000);
    const byId = new Map();
    let unmatched = 0,
      duplicateRows = 0,
      reversed = 0,
      notSettled = 0,
      outOfPeriod = 0,
      paid = 0,
      atPrice = 0,
      otherCurrency = 0;
    for (const row of rows) {
      ensure(Object.keys(row).length === required.length, 'Chỉ dùng các cột đối soát, loại bỏ thông tin cá nhân.');
      if (row.environment !== 'live' || row.platform !== study.platform) {
        unmatched++;
        continue;
      }
      ensure(
        /^[\w.-]{1,120}$/.test(row.order_id) && row.sku && row.date.length === 10 && day(row.date) <= asOf,
        'Kiểm tra mã đơn ẩn danh, sản phẩm và ngày.'
      );
      const value = JSON.stringify(row);
      const events = byId.get(row.order_id) || new Map();
      if (events.has(value)) duplicateRows++;
      events.set(value, row);
      byId.set(row.order_id, events);
    }
    for (const list of byId.values()) {
      const events = [...list.values()];
      if (!events.some((r) => r.sku === sku)) {
        unmatched += events.length;
        continue;
      }
      ensure(
        events.every((r) => r.sku === sku),
        'Mã đơn bị dùng cho nhiều sản phẩm. Tách từng dòng hàng.'
      );
      if (
        events.some((r) => ['refunded', 'partial_refund', 'disputed', 'chargeback', 'canceled'].includes(r.status))
      ) {
        reversed++;
        continue;
      }
      const settlements = events.filter((r) => r.status === 'paid');
      if (settlements.length !== 1 || events.some((r) => !['pending', 'paid'].includes(r.status))) {
        notSettled++;
        continue;
      }
      const [r] = settlements;
      if (!R.inPeriod(r.date, asOf, days)) {
        outOfPeriod++;
        continue;
      }
      if (r.currency !== 'USD') {
        otherCurrency++;
        continue;
      }
      if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(r.amount) || Number(r.amount) <= 0) {
        notSettled++;
        continue;
      }
      paid++;
      if (Number(r.amount) === study.price) atPrice++;
    }
    return {
      source: 'operator-export',
      study: study.id,
      platform: study.platform,
      asOf,
      days,
      priceUSD: study.price,
      rows: rows.length,
      unmatched,
      duplicateRows,
      reversed,
      notSettled,
      outOfPeriod,
      otherCurrency,
      paid,
      atPrice,
      note: 'Dữ liệu do chủ dự án cung cấp. Cần đối chiếu lại với nhà cung cấp. Không cộng đơn vào số người trả lời.'
    };
  }
  function csvRows(text, required = ['url', 'text'], limit = 1000) {
    ensure(typeof text === 'string' && text.length <= 4000000, 'CSV quá lớn.');
    const rows = [];
    let fields = [],
      value = '',
      quote = false,
      end = false;
    function next() {
      fields.push(value.trim());
      value = '';
      end = false;
      ensure(fields.length <= 25, 'Quá nhiều cột CSV.');
    }
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quote) {
        if (c !== '"') value += c;
        else if (text[i + 1] === '"') {
          value += '"';
          i++;
        } else {
          quote = false;
          end = true;
        }
      } else if (c === ',') next();
      else if (c === '\n' || c === '\r') {
        next();
        if (fields.some(Boolean)) rows.push(fields);
        fields = [];
        if (c === '\r' && text[i + 1] === '\n') i++;
      } else if (c === '"' && !value && !end) quote = true;
      else {
        ensure(!end && c !== '"', 'Dấu nháy trong CSV không hợp lệ.');
        value += c;
      }
    }
    ensure(!quote, 'CSV còn thiếu dấu nháy đóng.');
    next();
    if (fields.some(Boolean)) rows.push(fields);
    ensure(rows.length > 1 && rows.length <= limit + 1, 'Cần 1 đến ' + limit + ' dòng CSV.');
    const header = rows.shift().map((c) => c.toLowerCase());
    ensure(
      required.every((k) => header.includes(k)) && new Set(header).size === header.length,
      'Kiểm tra các cột của tệp Replica ' + required.join(', ') + '.'
    );
    return rows.map((fields) => {
      ensure(fields.length === header.length, 'Số cột CSV không đồng nhất.');
      return Object.fromEntries(fields.map((v, i) => [header[i], v]));
    });
  }
  // Review-language hints only. Keep the precedence in sync with app_reviews.py.
  function priceSignal(text) {
    if (
      /\b(?:won.t|wouldn.t|can.t|cannot|not willing to|never|refuse to|don.t want to|will not|would not) (?:ever )?pay\b|không (?:muốn |thể )?trả/i.test(
        text
      )
    )
      return 'refusal';
    if (/too expensive|overpriced|rip.?off|too much money|not worth|quá đắt|quá mắc/i.test(text))
      return 'objection';
    if (
      /\bi (?:have |already |just )?(?:paid|bought|purchased|subscribed)\b|\bi.ve paid\b|đã (?:mua|trả tiền)/i.test(
        text
      )
    )
      return 'past';
    if (
      /\b(?:i (?:would|will|might)|i.d|i.m willing to|willing to) (?:gladly |happily |even )?pay\b|sẵn (?:lòng|sàng) trả/i.test(
        text
      )
    )
      return 'conditional';
    if (/one[ -]time (?:purchase|payment|fee)|pay once|mua một lần/i.test(text)) return 'once';
    return /\bpay(?:ing|wall)?\b|subscription|monthly fee|price|\$\d|trả tiền/i.test(text) ? 'pricing' : 'none';
  }
  function fromCSV(text, study, app) {
    const list = csvRows(text.replace(/^\uFEFF/, ''));
    let dropped = 0;
    const rows = [],
      snippets = new Map();
    for (const item of list) {
      if (!item.text || !item.url) {
        dropped++;
        continue;
      }
      const id = item.app || app;
      ensure(
        id && (!item.app || !app || item.app === app),
        'Chọn đúng đối thủ hoặc khai báo cột app cho từng dòng.'
      );
      const sig = fingerprint(item.text);
      const row = {
        app: id,
        sig,
        url: item.url,
        date: item.date || '',
        rating: item.rating ? Number(item.rating) : null,
        checked: R.today(),
        state: 'pending',
        signal: priceSignal(item.text),
        theme: classify(item.text)
      };
      try {
        ensure(
          study.apps.some((x) => x.id === id),
          'Sai ứng dụng.'
        );
        const valid = normalize({ study: study.id, version, rows: [row] }, study);
        rows.push(valid.rows[0]);
        if (!snippets.has(sig)) snippets.set(sig, item.text.slice(0, 900));
      } catch {
        dropped++;
      }
    }
    ensure(rows.length > 0, 'Không có dòng hợp lệ. Kiểm tra mã ứng dụng, URL, ngày và điểm sao.');
    const data = normalize({ study: study.id, version, rows, dropped }, study);
    return { data, snippets: new Map(data.rows.map((r) => [r.sig, snippets.get(r.sig)])) };
  }
  function merge(old, incoming, study) {
    const a = old || { rows: [] },
      b = normalize(incoming, study);
    // Upgrade only the exact pending record, never replace an operator decision.
    const key = (r) => JSON.stringify([r.app, r.url, r.date, r.rating, r.sig]);
    const pending = new Map(a.rows.flatMap((r, i) => (r.state === 'pending' ? [[key(r), i]] : [])));
    const merged = [...a.rows];
    for (const row of b.rows) {
      const pos = pending.get(key(row));
      if (pos !== undefined && row.read) merged[pos] = row;
      else merged.push(row);
    }
    return normalize(
      {
        version,
        study: study.id,
        rows: merged,
        matrix: b.matrix.length ? b.matrix : a.matrix,
        duplicates: (a.duplicates || 0) + b.duplicates,
        dropped: (a.dropped || 0) + b.dropped
      },
      study
    );
  }
  // Queries are suggestions, never evidence. Send only the public app title on a deliberate click.
  function searches(app) {
    const after = new Date(Date.parse(R.today()) - 548 * 86400000).toISOString().slice(0, 10);
    const product = '"' + app.title.replaceAll('"', ' ') + '" ' + R.systems[app.platform] + ' after:' + after;
    return [
      ['Tìm phàn nàn', '("problem" OR "unusable" OR "stopped working" OR "alternative")'],
      ['Tìm tính năng còn thiếu', '("feature request" OR "please add" OR "wish" OR "missing feature")'],
      ['Kiểm tra bản sửa', '("fixed" OR "resolved" OR "release notes" OR "workaround")']
    ].map(([name, term]) => ({
      name,
      url: 'https://www.google.com/search?q=' + encodeURIComponent(product + ' ' + term)
    }));
  }
  function report(data, study) {
    const d = normalize(data || { version, study: study.id, rows: [] }, study);
    const lookup = new Map();
    const entries = d.rows.map((r, i) => {
      const host = new URL(r.url).hostname.replace(/^www\./, '');
      const fresh = !!r.date && R.inPeriod(r.date, R.today(), 548);
      const relevant = kinds.includes(r.state);
      const reason = !relevant
        ? states[r.state]
        : !r.date
          ? 'Chưa rõ ngày'
          : !fresh
            ? 'Ngoài kỳ 548 ngày hoặc tháng chưa trọn'
            : 'Trong kỳ';
      const key = 'E' + String(i + 1).padStart(3, '0');
      const topic = topicId(r);
      const row = {
        ...r,
        key,
        host,
        reason,
        topic,
        label: r.custom || themes[r.theme],
        priceLead: fresh && r.signal !== 'none' && !['excluded', 'resolved'].includes(r.state),
        eligible: relevant && fresh
      };
      if (row.eligible) {
        const group = lookup.get(topic) || { theme: topic, name: row.label, items: [], weight: 0 };
        group.items.push(row);
        group.weight += r.rating === null ? 3 : 6 - r.rating;
        lookup.set(topic, group);
      }
      return row;
    });
    const groups = [...lookup.values()]
      .map((g) => {
        const apps = [...new Set(g.items.map((x) => x.app))];
        const domains = [...new Set(g.items.map((x) => x.host))];
        const confidence = g.items.length < 3 || domains.length < 2 ? 'thin' : 'repeated';
        const size = recipes[g.theme]?.[1] || 'M';
        return {
          ...g,
          apps,
          domains,
          confidence,
          size,
          score: Number((g.weight / (5 * { S: 1, M: 2, L: 3 }[size])).toFixed(2)),
          contrary: entries.filter((x) => x.topic === g.theme && ['positive', 'resolved'].includes(x.state))
        };
      })
      .sort(
        (a, b) =>
          Number(a.confidence === 'thin') - Number(b.confidence === 'thin') ||
          b.score - a.score ||
          b.items.length - a.items.length ||
          a.theme.localeCompare(b.theme)
      );
    const apps = study.apps
      .map((app) => {
        const items = entries.filter((e) => e.app === app.id);
        return {
          id: app.id,
          title: app.title,
          platform: app.platform,
          url: app.url,
          clues: app.clues,
          items: items.length,
          active: items.filter((e) => e.eligible).length,
          issues: [...new Set(items.filter((e) => e.eligible).map((e) => e.topic))],
          issueNames: [...new Set(items.filter((e) => e.eligible).map((e) => e.label))]
        };
      })
      .sort((a, b) => b.active - a.active || b.items - a.items || b.clues.length - a.clues.length);
    return {
      entries,
      groups,
      apps,
      chosen: groups.find((g) => g.theme === d.focus) || null,
      stats: {
        rows: entries.length,
        pending: entries.filter((x) => x.state === 'pending').length,
        verified: entries.filter((x) => x.eligible).length,
        priceLeads: entries.filter((x) => x.priceLead).length,
        priceSignals: Object.keys(signals)
          .filter((k) => k !== 'none')
          .map((k) => {
            const rows = entries.filter((x) => x.priceLead && x.signal === k);
            return {
              id: k,
              name: signals[k],
              pending: rows.filter((x) => !x.read).length,
              reviewed: rows.filter((x) => x.read).length
            };
          })
          .filter((x) => x.pending + x.reviewed > 0),
        excluded: entries.filter((x) => !x.eligible && x.state !== 'pending').length,
        duplicates: d.duplicates,
        dropped: d.dropped,
        competitors: apps.filter((a) => a.items).length
      }
    };
  }
  function blueprint(data, study, scope, analysis = report(data, study)) {
    const { chosen: g, entries } = analysis;
    if (!g) return null;
    const recipe = recipes[g.theme] || [
      g.name,
      'M',
      null,
      g.name + ' · ' + scope.goal,
      scope.accept,
      'Triển khai quy tắc xử lý cho “' + g.name + '”. ' + scope.different,
      'Tạo luồng nhập, xem trước, xác nhận và hủy cho “' + g.name + '”.',
      scope.accept,
      'Kiểm tra lỗi ghi hoặc hủy giữa bước. Giữ dữ liệu đầu vào và cho thử lại.'
    ];
    const [title, size, , outcome, fixture, logic, ui, accept, edge] = recipe;
    const root = 'app/lib/features/' + g.theme,
      tests = 'app/test/features/' + g.theme;
    const requirements = [
      { id: 'FR-001', what: logic, test: accept },
      {
        id: 'FR-002',
        what: ui,
        test:
          'Hoàn thành bằng ' +
          (study.platform === 'windows'
            ? 'bàn phím trên Windows với tiêu điểm rõ ràng.'
            : 'thao tác chạm trên Android, kể cả khi xoay màn hình.')
      },
      { id: 'FR-003', what: edge, test: 'Thử lại sau lỗi mà không ghi đè dữ liệu đầu vào.' }
    ];
    const tasks = [
      [
        'T001',
        [],
        ['FR-001', 'FR-003'],
        tests + '/scenario_test.dart',
        'Tạo dữ liệu giả lập và viết kiểm thử thất bại trước khi sửa. ' + fixture,
        'Kiểm thử chạy được và thất bại vì chưa có hành vi mong đợi. Ghi rõ kết quả mong muốn. ' +
          accept +
          ' ' +
          edge
      ],
      [
        'T002',
        ['T001'],
        ['FR-001', 'FR-003'],
        root + '/controller.dart',
        logic + ' ' + edge,
        'Chạy flutter test test/features/' + g.theme + '/scenario_test.dart từ app/. ' + accept
      ],
      [
        'T003',
        ['T002'],
        ['FR-002'],
        root + '/view.dart',
        ui + ' Nối vào điểm vào của ứng dụng trong app/lib/main.dart.',
        requirements[1].test
      ],
      [
        'T004',
        ['T003'],
        ['FR-002', 'FR-003'],
        tests + '/view_test.dart',
        'Viết kiểm thử widget cho luồng chính, lỗi và hủy. ' + fixture,
        requirements[1].test + ' ' + edge
      ],
      [
        'T005',
        ['T004'],
        ['FR-001', 'FR-002', 'FR-003'],
        'replica/test-plan.md',
        'Đối chiếu từng yêu cầu trên thiết bị mục tiêu và ghi kết quả, phiên bản, cách tái hiện và lỗi còn lại.',
        accept + ' ' + edge
      ]
    ].map(([id, after, req, path, action, done]) => ({
      id,
      stage: id === 'T005' ? 'verify' : 'build',
      after,
      req,
      path,
      action,
      done,
      story: 'US1'
    }));

    const evidence = g.items.map((x) => ({
      id: x.key,
      app: x.app,
      url: x.url,
      date: x.date,
      rating: x.rating,
      kind: x.state,
      summary: x.note
    }));
    return {
      feature: g.theme,
      folder: 'specs/001-' + g.theme,
      title,
      size,
      outcome,
      fixture,
      accept,
      edge,
      requirements,
      tasks,
      evidence,
      counter: g.contrary.map((x) => ({
        id: x.key,
        app: x.app,
        date: x.date,
        kind: x.state,
        url: x.url,
        summary: x.note
      })),
      confidence: g.confidence,
      domains: g.domains,
      apps: g.apps,
      questions: [
        'Phiên bản hiện tại còn tái hiện được lỗi nào với bộ mẫu này?',
        'Khách hàng có đổi công cụ chỉ vì cải tiến này không?',
        'Tác vụ này có khớp nhóm “' + study.segment + '” không?'
      ],
      historical: entries.filter((r) => r.topic === g.theme && !r.eligible && kinds.includes(r.state)).length
    };
  }
  const api = {
    signals,
    orders,
    version,
    searches,
    fromFeatures,
    featureCSV,
    parity,
    states,
    themes,
    kinds,
    recipes,
    normalize,
    fromCSV,
    merge,
    report,
    blueprint,
    classify
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.AppFeedback = api;
})(globalThis);

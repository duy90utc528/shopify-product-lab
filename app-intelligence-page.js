// Private in-memory worksheet. Only explicit downloads persist changes.
(function () {
  'use strict';
  const R = globalThis.AppResearch,
    $ = (id) => document.getElementById(id);
  const h = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const a = (url, label) =>
    '<a target="_blank" rel="noopener noreferrer" href="' + h(url) + '">' + h(label) + ' ↗</a>';
  const badge = (label, active = false) =>
    '<span class="badge' + (active ? ' active' : '') + '">' + h(label) + '</span>';
  const action = (name, label, key = '') =>
    '<button type="button" data-do="' + name + '" data-key="' + h(key) + '">' + h(label) + '</button>';
  const metric = (value, label) => '<div><strong>' + h(value) + '</strong><small>' + h(label) + '</small></div>';
  const options = (list, selected) =>
    Object.entries(list)
      .map(
        ([k, v]) => '<option value="' + h(k) + '"' + (k === selected ? ' selected' : '') + '>' + h(v) + '</option>'
      )
      .join('');
  const input = (name, label, val = '', type = 'text', extra = '') =>
    '<label>' +
    h(label) +
    '<input name="' +
    name +
    '" type="' +
    type +
    '" value="' +
    h(val) +
    '" ' +
    extra +
    ' required></label>';
  const select = (name, label, rows, val) =>
    '<label>' + h(label) + '<select required name="' + name + '">' + options(rows, val) + '</select></label>';
  const check = (name, label, required = false) =>
    '<label><input type="checkbox" name="' +
    name +
    '" ' +
    (required ? 'required' : '') +
    '>' +
    h(label) +
    '</label>';
  const area = (name, label, value = '') =>
    '<label>' + h(label) + '<textarea name="' + name + '" rows="3" required>' + h(value) + '</textarea></label>';
  const day = (name, label) => input(name, label, R.today(), 'date', 'max="' + R.today() + '"');
  const routeOptions = (rows) => Object.fromEntries(rows.map((r) => [r.id, r.name]));
  const platforms = R.systems;
  let state = globalThis.AppPilot,
    current,
    report,
    selected,
    tab = 'need',
    dirty = false,
    onSubmit;
  let label = 'Hồ sơ đang mở';
  function save(name, content, mime = 'text/plain') {
    const url = URL.createObjectURL(new Blob([content], { type: mime + ';charset=utf-8' }));
    const el = document.createElement('a');
    el.href = url;
    el.download = name;
    el.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function update(next, changed = true) {
    const result = R.analyze(next, R.today(), Number($('period').value));
    report = result;
    state = result.data;
    dirty = changed;
    const { stats, ranked } = report;
    current = ranked.find((s) => s.id === selected) || ranked[0];
    selected = current.id;
    if ($('studio')) {
      $('studio').href = './app-studio.html#' + selected;
      $('toStudio').onclick = () => {
        save(
          'onelab-studio-' + selected + '.json',
          JSON.stringify(globalThis.AppStudio.create(state, selected), null, 2),
          'application/json'
        );
        $('notice').textContent =
          'Phiên có dữ liệu riêng. Trong Xưởng ứng dụng, chọn Mở hồ sơ / phiên rồi chọn JSON vừa tải.';
      };
    }
    $('notice').textContent =
      (dirty ? 'Chưa lưu · ' : label + ' · ') +
      report.asOf +
      ' UTC · ' +
      stats.windows +
      ' app Windows, ' +
      stats.android +
      ' app Android · ' +
      stats.pending +
      ' bài chờ đọc. Mức giá là giả định.';
    $('stats').innerHTML =
      metric(stats.reviewed, 'Nguồn đã đọc, mọi kỳ') +
      metric(stats.requests, 'Bài tìm ứng dụng trong kỳ') +
      metric(stats.buyers, 'Bài nhắc mua hoặc ngân sách') +
      metric(stats.replies, 'Phản hồi tự nguyện') +
      metric(stats.recommend + ' / ' + ranked.length, 'Có thể xem xét nguyên mẫu');
    $('studies').innerHTML = ranked
      .map(
        (s, i) =>
          '<button aria-pressed="' +
          (s === current) +
          '" data-do="study" data-key="' +
          h(s.id) +
          '">' +
          h(i + 1 + '. ' + s.name) +
          '<small>' +
          platforms[s.platform] +
          ' · ' +
          s.requests +
          ' bài tìm app · ' +
          s.replies +
          ' phản hồi</small></button>'
      )
      .join('');
    $('focus').innerHTML =
      '<div class="split">' +
      badge(platforms[current.platform] + ' / ' + R.topics[current.topic], true) +
      badge(current.recommend ? 'Chờ duyệt nguyên mẫu' : 'Đang nghiên cứu') +
      '</div><h2>' +
      h(current.name) +
      '</h2><p>' +
      h(current.segment) +
      '</p><p class="muted">' +
      h(current.hypothesis) +
      '</p><p class="' +
      (current.recommend ? 'ok' : 'wait') +
      '">' +
      h(current.decision) +
      '</p>';
    for (const button of $('tabs').children) button.setAttribute('aria-pressed', button.dataset.tab === tab);
    $('work').innerHTML = { need: needs, connect: connections, apps: catalog, gate: decision }[tab](current);
    if (tab === 'apps') showApps();
    if (tab === 'need') showPending();
  }
  const flagNames = {
    author: 'Có thể là tác giả',
    price: 'Nhắc giá',
    question: 'Có thể đang tìm',
    closed: 'Đã đóng hoặc đã giải quyết'
  };
  function showPending() {
    const items = report.pending.filter(
      (x) => $('allPending').checked || x.topic === current.topic || current.topic === 'other'
    );
    $('pending').innerHTML =
      items
        .map(
          (x) =>
            '<div class="item"><div class="split">' +
            a(x.url, x.source + ' · ' + R.topics[x.topic] + ' · ' + (x.published || '?')) +
            action('read', 'Phân loại', report.pending.indexOf(x)) +
            '</div><div>' +
            x.flags.map((f) => badge(flagNames[f] || f)).join(' ') +
            ' ' +
            h(x.platforms.map((k) => platforms[k]).join(', ')) +
            '</div></div>'
        )
        .join('') || '<p>Chưa có bài mới trong nhóm này.</p>';
  }
  function needs(s) {
    const ordered = [...s.eligible, ...s.records.filter((r) => !s.eligible.includes(r))];
    return (
      '<div class="split"><h3>' +
      s.requests +
      ' bài tìm app · ' +
      s.venues.length +
      ' cộng đồng · ' +
      s.buyers +
      ' bài nêu ý định mua</h3>' +
      action('evidence', '+ Ghi nguồn') +
      '</div><div class="row">' +
      R.searches(s, report.asOf, report.days)
        .map((x) => a(x.url, x.name))
        .join(' &nbsp; ') +
      '</div>' +
      '<details><summary>Đọc và phân loại bài mới · ' +
      report.pending.length +
      ' bài toàn bộ chủ đề</summary>' +
      '<p class="muted">Kiểm tra bài gốc, thiết bị và vai trò trước khi ghi. Nhãn tự động có thể sai. Chỉ tính bài tìm ứng dụng đúng nhóm.</p>' +
      '<label><input type="checkbox" id="allPending"> Xem cả chủ đề khác</label><div class="list" id="pending"></div></details>' +
      ordered
        .map(
          (r) =>
            '<section class="card"><div class="split"><h3>' +
            h(r.buyer) +
            '</h3>' +
            a(r.url, R.venue(r.url)) +
            '</div><div class="row">' +
            badge(R.intents[r.intent], s.eligible.includes(r) && r.intent === 'request') +
            badge(R.money[r.budget]) +
            badge(r.date || 'Chưa rõ ngày') +
            (!s.eligible.includes(r) ? badge(r.duplicateOf ? 'Đăng lại' : 'Tham khảo') : '') +
            '</div><p>' +
            h(r.note) +
            '</p><div class="split"><small>Đã đọc ' +
            h(r.checked) +
            '</small>' +
            action('edit', 'Sửa phân loại', state.evidence.indexOf(r)) +
            '</div></section>'
        )
        .join('') +
      '<p class="muted">Một bài có thể được nhiều nơi chia sẻ. Ghi URL gốc khi gặp bản đăng lại. Bài chỉ có tháng phải nằm trọn trong kỳ. Lời phàn nàn không được tính là yêu cầu tìm app.</p>'
    );
  }
  function connections(s) {
    const ready = s.ready.length;
    return (
      '<div class="split"><h3>' +
      ready +
      ' kênh mở · ' +
      s.replies +
      ' phản hồi trong kỳ</h3>' +
      action('route', '+ Kênh hoặc đối tác') +
      '</div>' +
      '<p class="muted">Kênh mở cho đúng hoạt động, cần đọc lại quy định trước khi dùng. Kiểm tra mỗi 30 ngày. Không liên hệ người đăng chỉ vì họ từng nêu nhu cầu.</p>' +
      '<div class="row">' +
      action('survey', 'Tải 7 câu hỏi') +
      (ready ? action('contact', '+ Ghi nhận kết nối') + action('receive', 'Nhập phản hồi') : '') +
      '</div>' +
      '<p class="muted">Chỉ chia sẻ biểu mẫu tách riêng sau khi được phép. Người tham gia lưu câu trả lời vào tệp JSON và tự quyết định gửi lại theo cách đã thống nhất. Kiểm tra từng tệp trước khi ghi nhận.</p>' +
      '<details><summary>Nhật ký ẩn danh · ' +
      s.contacts.length +
      ' mã</summary>' +
      (s.contacts
        .map(
          (r) =>
            '<div class="item"><div class="split"><b>' +
            h(r.code) +
            ' · ' +
            h(R.steps[r.stage]) +
            '</b>' +
            (r.stage === 'declined' ? '' : action('contact', 'Cập nhật', r.code)) +
            '</div><small>' +
            h(r.date) +
            ' · ' +
            h(s.routes.find((x) => x.id === r.route).name) +
            (r.stage === 'reply'
              ? ' · ' +
                (r.target ? 'Đúng nhóm' : 'Chưa xác minh nhóm') +
                ' · Muốn thử ' +
                R.outcomes[r.trial] +
                ' · Chấp nhận giá ' +
                R.outcomes[r.pay] +
                (r.price ? ' $' + r.price : '') +
                (r.priceTest
                  ? ' · Ngân sách ' +
                    h(r.priceTest.budget ?? 'chưa rõ') +
                    ' USD · ' +
                    h(r.priceTest.authority) +
                    ' · ' +
                    (r.priceTest.follow
                      ? h(r.priceTest.follow.choice)
                      : r.priceTest.again
                        ? 'Đồng ý hỏi lại'
                        : 'Không hỏi lại')
                  : '')
              : '') +
            '</small>' +
            h(r.note) +
            '</div>'
        )
        .join('') || '<p>Chưa có phản hồi. Chỉ ghi câu trả lời thực tế đã được đồng ý sử dụng.</p>') +
      '</details>' +
      [...s.routes]
        .sort((x, y) => Number(R.openRoute(y)) - Number(R.openRoute(x)))
        .map((c) => {
          const open = R.openRoute(c);
          const replies = s.contacts.filter(
            (x) => x.route === c.id && x.stage === 'reply' && R.inPeriod(x.date, report.asOf, report.days)
          );
          return (
            '<section class="card"><div class="split"><h3>' +
            h(c.name) +
            '</h3>' +
            badge(
              open
                ? R.modes[c.mode]
                : ['interview', 'survey'].includes(c.mode)
                  ? 'Cần kiểm tra lại'
                  : R.modes[c.mode],
              open
            ) +
            '</div><p>' +
            h(c.note) +
            '</p><div class="row">' +
            a(c.url, 'Xem kênh') +
            a(c.rule, 'Quy định') +
            '<small>' +
            h(c.checked) +
            ' · ' +
            replies.length +
            ' phản hồi</small></div>' +
            '<div class="row">' +
            (open ? action('draft', 'Soạn lời mời', c.id) : '') +
            (open && c.mode === 'survey'
              ? action('public', 'Hỏi ngân sách và giá', c.id) + action('follow', 'Hỏi lại sau dùng thử', c.id)
              : '') +
            action('route', 'Xác minh lại', c.id) +
            '</div></section>'
          );
        })
        .join('')
    );
  }
  function catalog(s) {
    return (
      '<div class="split"><h3>' +
      s.apps.length +
      ' ứng dụng cùng nhóm</h3><select id="catalog" aria-label="Lọc cửa hàng">' +
      options({
        study: 'Cùng nhóm và nền tảng',
        windows: 'Microsoft Store',
        android: 'Google Play',
        all: 'Tất cả ứng dụng'
      }) +
      '</select></div>' +
      '<p class="muted">Ứng dụng liên quan theo truy vấn, có thể chỉ trùng một tính năng. Lượt tải là mốc công khai. Từ khóa trong đánh giá 1–3 sao chỉ gợi ý điều cần đọc lại. Không suy ra doanh số, khách trả tiền hay kênh bán từ các chỉ số này.</p>' +
      (state.coverage.length
        ? '<details><summary>Nhật ký thu thập theo nguồn</summary><p class="muted">Số lần truy vấn theo trạng thái, gồm cả lần không lấy được dữ liệu. Một truy vấn có thể trả nhiều hoặc không có ứng dụng.</p>' +
          state.coverage.map((c) => '<p>' + h(c.source + ' · ' + c.status + ' × ' + c.count) + '</p>').join('') +
          '</details>'
        : '') +
      '<input id="filter" placeholder="Tìm tên, mã ứng dụng" aria-label="Tìm ứng dụng"><div class="list" id="results"></div>'
    );
  }
  function showApps() {
    const choice = $('catalog').value,
      q = $('filter').value.trim().toLowerCase();
    const apps = (
      choice === 'study' ? current.apps : state.apps.filter((x) => choice === 'all' || x.platform === choice)
    ).filter((x) => (x.title + ' ' + x.id).toLowerCase().includes(q));
    const clues = {
      privacy: 'Riêng tư / ngoại tuyến',
      ads: 'Quảng cáo',
      subscription: 'Thuê bao',
      reliability: 'Độ ổn định'
    };
    $('results').innerHTML =
      '<small>' +
      apps.length +
      ' kết quả</small>' +
      apps
        .map(
          (x) =>
            '<div class="item"><div class="split">' +
            a(x.url, x.title) +
            '<span>' +
            h(
              [
                x.stars !== null ? Number(x.stars.toFixed(2)) + ' ★' : '',
                x.downloads ? x.downloads + ' lượt tải' : ''
              ]
                .filter(Boolean)
                .join(' · ')
            ) +
            '</span></div>' +
            '<small>' +
            h(platforms[x.platform] + ' · ' + R.topics[x.topic] + ' · ' + x.id + ' · ' + x.checked) +
            '</small>' +
            '<div>' +
            x.clues.map((k) => badge(clues[k] || k)).join(' ') +
            '</div></div>'
        )
        .join('');
  }
  function decision(s) {
    return (
      '<h3>Điều kiện đề xuất thử nguyên mẫu</h3><div class="metrics">' +
      metric(s.requests + ' / 3', 'Yêu cầu cùng vấn đề') +
      metric(s.venues.length + ' / 2', 'Cộng đồng khác nhau') +
      metric(s.ready.length + ' / 1', 'Kênh cho phép tiếp cận') +
      metric(s.replies, 'Phản hồi trong kỳ') +
      metric(s.trials + ' / 3', 'Đúng nhóm, có vấn đề và muốn thử') +
      metric(s.paying + ' / 2', 'Trong đó chấp nhận $' + s.price.toFixed(2) + ' một lần') +
      metric(s.priceEvidence.declared, 'Nói sẽ mua ở lần hỏi đầu') +
      metric(s.priceEvidence.budgetMatched, 'Có quyền mua và đủ ngân sách trước khi thấy giá') +
      metric(s.priceEvidence.repeatedAfterTrial, 'Vẫn chọn mua sau khi hoàn tất dùng thử') +
      metric(s.priceEvidence.changedMind, 'Đổi ý hoặc chưa chắc sau lần hỏi lại') +
      '</div>' +
      '<p class="' +
      (s.recommend ? 'ok' : 'wait') +
      '">' +
      h(s.decision) +
      '</p><p>Ít nhất một người chấp nhận mức giá phải đến từ kênh còn hiệu lực. Đối chiếu các mã để tránh đếm một người nhiều lần.</p>' +
      '<p class="muted">Ngưỡng thử nghiệm do OneLab đề xuất. Giá giả định và ý kiến trả lời chưa chứng minh giao dịch. Cần chủ dự án duyệt trước khi làm nguyên mẫu.</p>' +
      '<details><summary>Đối soát đơn hàng đã thanh toán</summary><p>Chỉ nhập bản xuất đã loại danh tính từ tài khoản bán hàng của bạn. CSV cần đúng các cột order_id, sku, platform, date, currency, amount, status, environment. Kèm cả hoàn tiền và tranh chấp. Báo cáo chỉ có số tổng hợp.</p>' +
      input('sku', 'Mã sản phẩm trên báo cáo', '') +
      action('orders', 'Chọn tệp CSV') +
      '<p id="orderStats"></p></details>' +
      action('survey', 'Tải câu hỏi bằng tiếng Anh') +
      '<details><summary>Xem câu hỏi</summary><pre>' +
      h(R.questionnaire(s)) +
      '</pre></details>'
    );
  }
  function edit(title, fields, submit, button = 'Ghi nhận') {
    $('dialog-title').textContent = title;
    $('fields').innerHTML = fields;
    $('error').textContent = '';
    $('submit').textContent = button;
    onSubmit = submit;
    $('editor').showModal();
  }
  function addStudy() {
    edit(
      'Thêm nhóm cần kiểm chứng',
      input('name', 'Công việc cần giải quyết') +
        select('platform', 'Nền tảng', platforms) +
        select('topic', 'Chủ đề', R.topics, 'other') +
        input('segment', 'Ai gặp vấn đề và ai chọn mua?') +
        area('hypothesis', 'Điều chưa biết cần kiểm chứng') +
        input('query', 'Cụm tìm kiếm tiếng Anh') +
        input('task', 'Hành động tiếng Anh, bắt đầu bằng động từ, ví dụ edit PDFs') +
        input('price', 'Giá thử một lần, USD', '', 'number', 'min="0.01" max="10000" step="0.01"'),
      (v) => {
        const study = { ...v, id: crypto.randomUUID(), price: Number(v.price) };
        const data = R.normalize({ ...state, studies: state.studies.concat(study) });
        selected = study.id;
        tab = 'need';
        update(data);
      }
    );
  }
  function evidence(candidate, at) {
    const old = state.evidence[at];
    const possible = state.evidence.filter((r) => r !== old && r.study === selected && !r.duplicateOf);
    edit(
      old ? 'Sửa phân loại' : 'Đọc và xác minh nguồn',
      '<p class="muted">' +
        h(current.name + ' · ' + platforms[current.platform]) +
        '</p>' +
        input('url', 'URL bài công khai', old?.url || candidate?.url, 'url') +
        '<label>Ngày gốc, có thể chỉ nhập YYYY-MM hoặc để trống<input name="date" value="' +
        h(old?.date || candidate?.published) +
        '"></label>' +
        input('buyer', 'Vai trò hoặc nhóm người, ẩn danh', old?.buyer) +
        select('intent', 'Phân loại', R.intents, old?.intent || 'pain') +
        select('budget', 'Tín hiệu về giá', R.money, old?.budget || 'unknown') +
        area('note', 'Tóm tắt tình huống, công cụ đang dùng và vướng mắc', old?.note) +
        '<label>Bản đăng lại của<select name="duplicateOf">' +
        options(
          {
            '': 'Bài độc lập',
            ...Object.fromEntries(possible.map((x) => [x.url, x.buyer + ' · ' + R.venue(x.url)]))
          },
          old?.duplicateOf
        ) +
        '</select></label>' +
        check(
          'opened',
          'Tôi đã đọc nguồn gốc, kiểm tra ngày, nền tảng và vai trò. Chỉ chọn “Tìm ứng dụng” nếu khớp nhóm này.',
          true
        ),
      (v) => {
        const rows = [...state.evidence];
        rows[old ? at : rows.length] = { ...v, study: selected, opened: v.opened === 'on', checked: R.today() };
        update({ ...state, evidence: rows });
      }
    );
  }
  function route(old) {
    const allowed = old?.studies || [selected];
    edit(
      old ? 'Xác minh lại kênh' : 'Thêm nơi có khách hàng',
      input('name', 'Tên cộng đồng hoặc đơn vị hợp tác', old?.name) +
        input('url', 'Trang công khai', old?.url, 'url') +
        input('rule', 'Liên kết quy định hoặc điều kiện hợp tác', old?.rule, 'url') +
        select('mode', 'Hoạt động được phép', R.modes, old?.mode || 'check') +
        area('note', 'Ai quản lý, gặp ai, cần xin phép gì?', old?.note) +
        day('checked', 'Ngày đọc quy định') +
        '<p class="muted">' +
        h(
          !old
            ? 'Áp dụng cho ' + current.name
            : allowed.length
              ? 'Giữ nguyên nhóm đã chọn.'
              : 'Áp dụng cho mọi giả thuyết.'
        ) +
        '</p>' +
        check('verified', 'Đã xác minh kênh cho phép đúng hoạt động trên') +
        check('noFee', 'Đã kiểm tra có thể tham gia miễn phí'),
      (v) => {
        const item = {
          ...v,
          id: old?.id || crypto.randomUUID(),
          studies: allowed,
          verified: v.verified === 'on',
          noFee: v.noFee === 'on'
        };
        update({
          ...state,
          routes: old ? state.routes.map((r) => (r.id === old.id ? item : r)) : state.routes.concat(item)
        });
      }
    );
  }
  function contact(old, reviewing = false) {
    const choices = old ? current.routes.filter((r) => r.id === old.route) : current.ready;
    const stage = old?.stage || 'reply';
    edit(
      'Ghi nhận kết nối thực tế',
      select('route', 'Nguồn tham gia', routeOptions(choices)) +
        input(
          'code',
          'Mã ẩn danh cố định cho mỗi người hoặc lần mời',
          old?.code || '',
          'text',
          old ? 'readonly' : 'placeholder="VD A001"'
        ) +
        day('date', 'Ngày ghi nhận') +
        select('stage', 'Trạng thái', R.steps, stage) +
        '<fieldset id="answers"><legend>Phản hồi đã nhận</legend>' +
        (old?.priceTest
          ? '<p>Ngân sách trước khi báo giá · ' +
            h(old.priceTest.budget ?? 'Không rõ') +
            ' USD · ' +
            h(old.priceTest.authority) +
            ' · ' +
            (old.priceTest.again ? 'Đồng ý lượt sau' : 'Không đăng ký lượt sau') +
            '</p>'
          : '') +
        area('note', 'Kể lại vấn đề, giải pháp hiện tại và lý do', old?.note) +
        check('target', 'Đã kiểm tra đúng vai trò, nền tảng và tác vụ') +
        ['pain', 'trial', 'pay']
          .map((name, i) =>
            select(
              name,
              ['Đã gặp vấn đề thực tế', 'Muốn dùng thử', 'Chấp nhận giá bên dưới'][i],
              R.outcomes,
              old?.[name]
            )
          )
          .join('') +
        input('price', 'Mức giá đã hỏi, USD', old?.price || current.price, 'number', 'step="0.01" min="0.01"') +
        check('consent', 'Người tham gia đã đồng ý cho sử dụng phản hồi ẩn danh', true) +
        '</fieldset>' +
        '<p class="muted">Cập nhật cùng mã sẽ thay bản ghi trước. Từ chối sẽ xóa câu trả lời và khóa mã này.</p>' +
        check('confirmed', 'Tôi xác nhận sự kiện đã xảy ra, đã được phép và đã kiểm tra trùng người.', true),
      (v) => {
        if ((!old || reviewing) && current.contacts.some((x) => x.code.toLowerCase() === v.code.toLowerCase()))
          throw Error('Mã đã có. Mở Nhật ký để cập nhật.');
        update(
          R.recordContact(state, {
            ...v,
            study: selected,
            priceTest: old?.priceTest,
            confirmed: v.confirmed === 'on',
            target: v.target === 'on',
            consent: v.consent === 'on',
            price: Number(v.price)
          })
        );
        $('work').querySelector('details').open = true;
      }
    );
    if (old?.priceTest) {
      $('entry').elements.date.value = old.date;
      $('entry').elements.date.readOnly = true;
      $('entry').elements.price.readOnly = true;
    }
    if (reviewing) {
      $('entry').elements.date.value = old.date;
      $('entry').elements.date.readOnly = true;
      $('dialog-title').textContent = 'Duyệt phản hồi ẩn danh';
    }
    const stageInput = $('entry').elements.stage;
    function refresh() {
      $('answers').hidden = $('answers').disabled = stageInput.value !== 'reply';
    }
    stageInput.onchange = refresh;
    refresh();
  }
  function draft(c) {
    edit(
      'Bản nháp · ' + c.name,
      '<p class="wait">' +
        h(c.note) +
        '</p>' +
        (c.mode === 'survey' ? input('form', 'Liên kết khảo sát ẩn danh đã kiểm tra', '', 'url') : '') +
        '<pre id="preview"></pre>' +
        check('reviewed', 'Tôi đã kiểm tra lại nội quy và sẽ duyệt trước khi chia sẻ.', true),
      (v) => save('invite-' + selected + '.txt', R.invitation(current, c, v.form)),
      'Tải nháp, không gửi'
    );
    const field = $('entry').elements.namedItem('form');
    function preview() {
      try {
        $('preview').textContent = R.invitation(current, c, field?.value);
      } catch {
        $('preview').textContent = 'Cần liên kết khảo sát HTTPS công khai.';
      }
    }
    if (field) field.oninput = preview;
    preview();
  }
  $('entry').onsubmit = (e) => {
    e.preventDefault();
    try {
      onSubmit(Object.fromEntries(new FormData(e.target)));
      $('editor').close();
    } catch (err) {
      $('error').textContent = err.message;
    }
  };
  $('close').onclick = () => $('editor').close();
  $('add').onclick = addStudy;
  $('period').onchange = () => update(state, dirty);
  $('work').oninput = (e) => {
    if (e.target.id === 'filter') showApps();
  };
  $('work').onchange = (e) => {
    if (e.target.id === 'catalog') showApps();
    if (e.target.id === 'allPending') showPending();
  };
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const { do: cmd, key, tab: to } = btn.dataset;
    if (to) {
      tab = to;
      update(state, dirty);
      return;
    }
    if (cmd === 'study') {
      selected = key;
      update(state, dirty);
      $('studies').querySelector('[aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    if (cmd === 'read') evidence(report.pending[Number(key)]);
    if (cmd === 'edit') evidence(null, Number(key));
    if (cmd === 'evidence') evidence();
    if (cmd === 'route') route(current.routes.find((r) => r.id === key));
    if (cmd === 'contact') contact(current.contacts.find((r) => r.code === key));
    if (cmd === 'survey') save('survey-' + selected + '.txt', R.questionnaire(current));
    if (cmd === 'receive') $('response').click();
    if (cmd === 'orders') $('orders').click();
    if (cmd === 'follow')
      save(
        'survey-followup-' + selected + '-' + key + '.html',
        globalThis.AppSurvey.followUp(
          current,
          current.ready.find((c) => c.id === key)
        ),
        'text/html'
      );
    if (cmd === 'public')
      save(
        'survey-' + selected + '-' + key + '.html',
        globalThis.AppSurvey.survey(
          current,
          current.ready.find((c) => c.id === key)
        ),
        'text/html'
      );
    if (cmd === 'draft') draft(current.ready.find((r) => r.id === key));
  });
  $('brief').onclick = () => save('Giao-Muse-apps.md', R.brief(report), 'text/markdown');
  $('save').onclick = () => {
    save('onelab-apps-' + R.today() + '.json', JSON.stringify(state, null, 2), 'application/json');
    dirty = false;
    $('notice').textContent = 'Đã yêu cầu tải hồ sơ JSON. Kiểm tra thư mục tải xuống và giữ tệp riêng tư.';
  };
  $('orders').onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const sku = document.querySelector('[name=sku]').value.trim(),
      study = current;
    try {
      if (file.size > 4000000) throw Error('Tệp quá lớn.');
      const raw = await file.text();
      if (study !== current || !$('orderStats')) return;
      const totals = globalThis.AppFeedback.orders(raw, study, sku, report.asOf, report.days);
      $('orderStats').textContent =
        totals.paid +
        ' đơn USD · ' +
        totals.atPrice +
        ' đúng giá · ' +
        totals.reversed +
        ' mã hoàn, hủy hoặc tranh chấp · ' +
        totals.notSettled +
        ' chưa xác định. ' +
        totals.note;
      save('onelab-orders-' + study.id + '.json', JSON.stringify(totals, null, 2), 'application/json');
    } catch (err) {
      if ($('orderStats')) $('orderStats').textContent = err.message;
    }
  };
  $('response').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    try {
      if (file.size > 12000) throw Error('Cần tệp phản hồi từ biểu mẫu.');
      const raw = JSON.parse(await file.text());
      if (raw.version === 'app-followup-1') {
        const entry = globalThis.AppSurvey.reviewFollowUp(state, current, raw);
        const f = entry.priceTest.follow;
        const choice = { buy: 'Chọn mua', stay: 'Giữ cách cũ', unsure: 'Chưa chắc' }[f.choice];
        if (
          confirm(
            'Mã ' +
              entry.code +
              ' · ' +
              f.offerId +
              ' · $' +
              f.price +
              ' · ' +
              choice +
              ' · ' +
              (f.finished ? 'Đã hoàn thành' : 'Chưa hoàn thành') +
              '. Đã đối chiếu đúng người, phiếu và kết quả dùng thử?'
          )
        ) {
          update(globalThis.AppSurvey.confirmFollowUp(state, current, raw, true));
        }
        return;
      }
      const entry = globalThis.AppSurvey.review(state, current, raw);
      contact(entry, true);
    } catch (err) {
      alert(err instanceof SyntaxError ? 'Tệp JSON không hợp lệ.' : err.message);
    }
  };
  $('import').onclick = () => $('file').click();
  $('file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = '';
    if (dirty && !confirm('Thay hồ sơ đang mở? Thay đổi chưa lưu sẽ bị mất.')) return;
    try {
      if (file.size > 12000000) throw Error('Tệp quá lớn.');
      const data = R.normalize(JSON.parse(await file.text()));
      selected = null;
      tab = 'need';
      label = 'Hồ sơ vừa nhập';
      update(data, false);
    } catch (error) {
      $('notice').textContent =
        'Không thể mở tệp. ' + (error instanceof SyntaxError ? 'Kiểm tra JSON.' : error.message);
    }
  };
  window.addEventListener('beforeunload', (e) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  try {
    update(state, false);
  } catch (err) {
    $('notice').textContent = 'Không thể nạp hồ sơ. ' + err.message;
  }
})();

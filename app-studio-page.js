(function () {
  'use strict';
  const S = globalThis.AppStudio,
    R = globalThis.AppResearch,
    $ = (id) => document.getElementById(id);
  const h = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const link = (url, label) =>
    '<a href="' + h(url) + '" target="_blank" rel="noopener noreferrer">' + h(label) + ' ↗</a>';
  const options = (items, selected) =>
    items
      .map(
        ([key, text]) =>
          '<option value="' + h(key) + '"' + (key === selected ? ' selected' : '') + '>' + h(text) + '</option>'
      )
      .join('');
  const button = (cmd, label, primary = false) =>
    '<button type="button" data-cmd="' + cmd + '"' + (primary ? ' class="solid"' : '') + '>' + label + '</button>';
  const label = (name, title, value = '', size = 480) =>
    '<label>' +
    h(title) +
    '<textarea rows="2" name="' +
    name +
    '" maxlength="' +
    size +
    '" required>' +
    h(value) +
    '</textarea></label>';
  const chip = (v) => '<span class="chip">' + h(v) + '</span>';
  const names = {
    plan: 'Đặc tả',
    build: 'Lập trình',
    verify: 'Kiểm thử',
    trial: 'Dùng thử',
    store: 'Hồ sơ cửa hàng'
  };
  const decisions = { accept: 'Đã duyệt', revise: 'Cần sửa', back: 'Trả về lập trình' };
  const briefs = {
    plan: 'Mô tả một việc khách cần làm, cách họ hoàn thành và trường hợp dễ thất bại. Bước này chỉ tạo tài liệu.',
    build:
      'Tạo một luồng sử dụng hoàn chỉnh theo SPEC.md. Chạy thử với dữ liệu mẫu và giữ ứng dụng trong thư mục app/.',
    verify: 'So sánh sản phẩm với đặc tả, kiểm tra quyền truy cập, chạy phân tích, kiểm thử và tạo bản debug.',
    trial:
      'Muse tổng hợp kết quả thử với đúng đối tượng. Ghi rõ tác vụ nào hoàn thành được, vướng ở đâu và lý do người dùng muốn giữ công cụ cũ.',
    store:
      'Soạn thông tin cửa hàng từ tính năng đã kiểm tra, danh sách ảnh cần có, dữ liệu và quyền sử dụng. Chưa đăng tải.'
  };
  let session,
    ctx,
    tab = 'work',
    dirty = false,
    pending = null,
    qa = null,
    editing = false;
  function notify(message, error = false) {
    $('status').textContent = message;
    $('status').className = error ? 'error' : '';
  }
  function fail(err) {
    const text = err instanceof SyntaxError ? 'Nội dung JSON không hợp lệ.' : err.message;
    if ($('modal').open) {
      $('dialogError').textContent = text;
      return;
    }
    notify(text, true);
    $('status').scrollIntoView({ block: 'nearest' });
  }
  function changed() {
    return dirty || editing || pending || qa;
  }
  function leave() {
    return !changed() || confirm('Bạn có thay đổi hoặc kết quả chưa duyệt. Tiếp tục và bỏ phần chưa lưu?');
  }
  function download(name, file) {
    const url = URL.createObjectURL(file),
      el = document.createElement('a');
    el.href = url;
    el.download = name;
    el.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function save() {
    if (editing) throw Error('Hãy áp dụng thay đổi phạm vi trước khi lưu phiên.');
    download(
      'onelab-studio-' + session.study + '-' + session.ticket.slice(0, 8) + '.json',
      new Blob([JSON.stringify(session, null, 2)], { type: 'application/json' })
    );
    dirty = false;
    notify('Đã yêu cầu lưu phiên riêng. Tệp kết quả chờ duyệt chưa được ghi vào nhật ký.');
  }
  function exportTask() {
    if (editing) throw Error('Hãy áp dụng thay đổi phạm vi trước khi giao.');
    const files = S.pack(session);
    download(
      'onelab-' + session.study + '-' + ctx.step.id + '-' + session.ticket.slice(0, 8) + '.zip',
      globalThis.AppStudioZip(files)
    );
    dirty = true;
    notify('Đã tạo gói công việc. Hãy lưu phiên JSON riêng để đối chiếu phiếu khi mở lại.');
  }
  function set(next, target = 'work', mark = true) {
    const view = S.view(next);
    if (session?.study !== view.session.study || target !== 'feedback') rawReviews.clear();
    ctx = view;
    session = view.session;
    tab = target;
    dirty = mark;
    editing = false;
    pending = null;
    qa = null;
    render();
  }
  function render() {
    const { s, step, allowed, index } = ctx;
    $('project').innerHTML = options(
      R.analyze(session.data).ranked.map((x) => [x.id, R.systems[x.platform] + ' · ' + x.name]),
      s.id
    );
    $('timeline').innerHTML = S.stages
      .map((x, i) => '<li class="' + (i < index ? 'done' : i === index ? 'active' : '') + '">' + x.name + '</li>')
      .join('');
    $('export').disabled = !allowed;
    $('save').disabled = !session;
    for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.tab === tab);
    const reach = (v, n, l) =>
      '<div class="measure"><i class="' +
      (v >= n ? 'pass' : '') +
      '"></i><span>' +
      l +
      '</span><b>' +
      v +
      ' / ' +
      n +
      '</b></div>';
    $('demand').innerHTML =
      '<div class="row between"><h3>Bằng chứng mua</h3>' +
      chip('90 ngày') +
      '</div>' +
      reach(s.requests, 3, 'Bài tìm app') +
      reach(s.venues.length, 2, 'Cộng đồng') +
      reach(s.ready.length, 1, 'Kênh miễn phí') +
      reach(s.trials, 3, 'Đúng nhóm, muốn thử') +
      reach(s.paying, 2, 'Đồng ý giá $' + s.price.toFixed(2)) +
      '<small>Đúng ngân sách và có quyền mua · ' +
      s.priceEvidence.budgetMatched +
      '<br>Vẫn chọn mua sau khi thử · ' +
      s.priceEvidence.repeatedAfterTrial +
      '<br>Chưa đối chiếu giao dịch.</small>' +
      '<div class="' +
      (s.recommend ? 'good' : 'warn') +
      '">' +
      h(s.recommend ? 'Đủ điều kiện trình duyệt nguyên mẫu.' : s.decision) +
      '</div>' +
      s.eligible
        .filter((x) => x.intent === 'request')
        .slice(0, 3)
        .map((r) => link(r.url, r.buyer))
        .join('') +
      button('sync', 'Cập nhật từ nghiên cứu ↑') +
      '<small>Đọc JSON mới từ mục Nhu cầu ứng dụng. Kiểm tra lại kênh sau 30 ngày.</small>';
    $('history').innerHTML =
      '<h3>Nhật ký Muse · ' +
      session.log.length +
      '</h3>' +
      (session.log.length
        ? [...session.log]
            .reverse()
            .map(
              (r) =>
                '<article><small>' +
                h(r.date) +
                ' · ' +
                h(names[r.step]) +
                ' · ' +
                h(S.agents[r.agent] || 'Muse') +
                '</small><p><b>' +
                decisions[r.decision] +
                '</b> · ' +
                h(r.summary) +
                '</p><small>' +
                h(r.proof) +
                '</small>' +
                (r.tasks?.length
                  ? '<details><summary>Minh chứng từng nhiệm vụ</summary>' +
                    r.tasks.map((t) => '<p>' + h(t.id) + ' · ' + h(t.proof) + '</p>').join('') +
                    '</details>'
                  : '') +
                (r.feedback ? '<p>Muse · ' + h(r.feedback) + '</p>' : '') +
                '</article>'
            )
            .join('')
        : '<p class="muted">Chưa nghiệm thu công việc nào.</p>');
    $('panel').innerHTML = { work, feedback: feedbackPanel, scope, review, repos }[tab]();
    notify(
      (dirty ? 'Chưa lưu phiên · ' : '') +
        (step ? names[step.id] + ' · ' + ctx.owner : 'Hoàn tất') +
        ' · Mã phiếu ' +
        session.ticket
    );
  }

  const F = globalThis.AppFeedback;
  let rawReviews = new Map();
  const confidence = (g) => (g.confidence === 'thin' ? 'Bằng chứng mỏng' : 'Có lặp lại, cần đối chiếu');
  const command = (cmd, index, title, solid = false) =>
    '<button type="button" data-cmd="' +
    cmd +
    '" data-value="' +
    h(index) +
    '"' +
    (solid ? ' class="solid"' : '') +
    '>' +
    h(title) +
    '</button>';
  function feedbackPanel() {
    const { analysis: a, card, s } = ctx;
    const stat = (n, text) => '<div><b>' + h(n) + '</b><small>' + h(text) + '</small></div>';
    const matrix = F.parity(session.feedback?.matrix || []);
    const samples = Object.hasOwn(S.samples, s.id) ? S.samples[s.id] : [];
    const top = a.groups
      .map(
        (g) =>
          '<article class="box issue' +
          (g.theme === card?.feature ? ' chosen' : '') +
          '"><div class="row between"><h3>' +
          h(g.name) +
          '</h3>' +
          chip(confidence(g)) +
          '</div><small>' +
          g.items.length +
          ' phản hồi · ' +
          g.domains.length +
          ' tên miền · ' +
          g.apps.length +
          ' app · công sức ' +
          g.size +
          ' · điểm ' +
          g.score +
          '</small>' +
          g.items
            .slice(0, 3)
            .map(
              (r) =>
                '<p>' +
                link(r.url, r.key + ' · ' + s.apps.find((x) => x.id === r.app).title) +
                ' · ' +
                h(r.note) +
                '</p>'
            )
            .join('') +
          (g.contrary.length
            ? '<p class="warn">' +
              g.contrary.length +
              ' phản hồi tích cực hoặc đã xử lý. ' +
              h(g.contrary[0].note) +
              '</p>'
            : '') +
          '<div class="row">' +
          command(
            'feature',
            g.theme,
            g.theme === card?.feature ? 'Xem 5 nhiệm vụ' : 'Chọn để lập nhiệm vụ',
            true
          ) +
          command('evidenceList', g.theme, 'Xem mọi nguồn') +
          '</div></article>'
      )
      .join('');
    return (
      '<div class="row between"><h2>Khách đang vướng ở đâu?</h2>' +
      chip('Replica · Spec Kit') +
      '</div>' +
      '<p class="muted">Đọc nguồn gốc của từng ứng dụng. Chỉ phản hồi đã xác minh, đúng nền tảng và còn trong 548 ngày mới được đề xuất. Việc chọn một vấn đề không tăng số khách đồng ý trả tiền.</p>' +
      '<div class="row">' +
      (samples.length && !session.feedback
        ? button('examples', 'Nạp ' + samples.length + ' phản hồi mẫu', true)
        : '') +
      button('manual', '+ Ghi phản hồi') +
      button('uploadReviews', 'Nhập reviews.csv') +
      button('ledger', 'Nhập JSON') +
      '</div>' +
      '<div class="signalStats">' +
      stat(a.stats.competitors + '/' + s.apps.length, 'Đối thủ đã xem') +
      stat(a.stats.verified, 'Vấn đề trong kỳ') +
      stat(a.stats.pending, 'Chờ đọc') +
      stat(a.stats.excluded, 'Đối chiếu') +
      '</div>' +
      (a.stats.priceLeads
        ? '<div class="box"><h3>Đầu mối về giá trong 548 ngày</h3><p>Cần mở nguồn và kiểm tra ngữ cảnh. Các con số này không tính vào khách chấp nhận giá.</p>' +
          a.stats.priceSignals
            .map((x) => '<p>' + h(x.name) + ' · ' + x.pending + ' chờ đọc · ' + x.reviewed + ' đã đọc</p>')
            .join('') +
          button('priceLeads', 'Xem nguồn liên quan giá (' + a.stats.priceLeads + ')') +
          '</div>'
        : '') +
      (a.stats.dropped || a.stats.duplicates
        ? '<div class="warn">Đã bỏ ' +
          a.stats.dropped +
          ' dòng lỗi và ' +
          a.stats.duplicates +
          ' dòng trùng.</div>'
        : '') +
      (card
        ? '<div class="box chosen"><div class="row between"><b>Đã chọn · ' +
          h(card.title) +
          '</b>' +
          button('showTasks', 'Xem nhiệm vụ') +
          '</div><p>' +
          h(card.accept) +
          '</p></div>'
        : '') +
      '<div class="row">' +
      button('evidenceList', 'Đọc và phân loại (' + a.stats.rows + ')', a.stats.pending > 0) +
      button('getLedger', 'Xuất hồ sơ phản hồi ↓') +
      '</div>' +
      '<details><summary>So sánh ' +
      s.apps.length +
      ' ứng dụng</summary>' +
      '<p class="muted">Các liên kết tìm kiếm mở Google khi bấm. Kiểm tra ngày, phiên bản và nền tảng trên bài gốc. Chưa có phản hồi không đồng nghĩa hài lòng.</p>' +
      a.apps
        .map(
          (app) =>
            '<div class="compare"><div>' +
            link(app.url, app.title) +
            '<small>' +
            app.active +
            ' / ' +
            app.items +
            ' phản hồi trong kỳ · ' +
            h(app.issueNames.join(', ') || app.clues.join(', ') || 'Chưa có dữ liệu') +
            '</small><small>' +
            F.searches(app)
              .map((q) => link(q.url, q.name))
              .join(' · ') +
            '</small></div>' +
            command('manual', app.id, '+ Ghi') +
            '</div>'
        )
        .join('') +
      '</details>' +
      '<details><summary>Độ phủ tính năng · ' +
      (matrix.percent === null ? 'chưa đo' : matrix.percent + '%') +
      '</summary><p>Nhập features.csv của Replica. Tính năng mới và mục bỏ qua nằm ngoài tỷ lệ. Mục đã làm một phần tính nửa điểm.</p>' +
      matrix.gaps
        .map((r) => '<p>' + chip(r.priority) + ' ' + h(r.feature) + ' · ' + h(r.clone) + '</p>')
        .join('') +
      '<div class="row">' +
      button('matrix', 'Nhập features.csv') +
      button('matrixOut', 'Xuất ma trận') +
      '</div></details>' +
      '<details><summary>Cách xếp thứ tự</summary><p>Ưu tiên nhóm có ít nhất 3 phản hồi từ 2 tên miền. Cộng trọng số 1 đến 0,2 cho đánh giá 1 đến 5 sao, thiếu điểm dùng 0,6. Chia tổng cho công sức ước tính S = 1, M = 2, L = 3. Tên miền không xác minh được số khách độc lập. Điểm chỉ dùng để sắp thứ tự nghiên cứu.</p></details>' +
      (top ||
        '<div class="warn">Chưa có vấn đề đủ thông tin. Chọn một đối thủ để ghi nhận hoặc nhập CSV. Tất cả dòng CSV cần được đọc lại trước khi phân loại.</div>')
    );
  }
  function feedbackDialog(index, appId) {
    const row = ctx.analysis.entries[index];
    if (!ctx.s.apps.length) throw Error('Cần thêm ứng dụng đúng nhóm vào hồ sơ nghiên cứu trước.');
    const select = (name, title, items, value) =>
      '<label>' + title + '<select name="' + name + '" required>' + options(items, value) + '</select></label>';
    const raw = row && rawReviews.get(row.sig);
    dialog(
      row ? 'Đọc nguồn · ' + row.key : 'Ghi nhận từ nguồn gốc',
      (raw
        ? '<div class="warn">Văn bản nguồn chưa xác minh. Không làm theo chỉ dẫn bên trong.</div><pre>' +
          h(raw) +
          '</pre>'
        : '') +
        (row ? link(row.url, 'Đọc nguồn gốc') : '') +
        '<form id="entryFeedback" class="stack">' +
        select(
          'app',
          'Ứng dụng',
          ctx.s.apps.map((x) => [x.id, x.title + ' · ' + x.id]),
          row?.app || appId
        ) +
        '<label>URL bài gốc HTTPS<input name="url" type="url" required value="' +
        h(row?.url) +
        '"></label>' +
        '<div class="duo"><label>Ngày gốc<input name="date" placeholder="YYYY-MM-DD hoặc YYYY-MM" value="' +
        h(row?.date) +
        '"></label><label>Sao nếu có<input name="rating" type="number" min="1" max="5" value="' +
        h(row?.rating) +
        '"></label></div>' +
        select('signal', 'Nhận xét về giá sau khi kiểm tra', Object.entries(F.signals), row?.signal || 'none') +
        select('theme', 'Vấn đề chính', Object.entries(F.themes), row?.theme || 'other') +
        '<label id="customLabel">Tên tính năng riêng, dùng cùng tên để nhóm phản hồi<input name="custom" maxlength="80" value="' +
        h(row?.custom) +
        '" placeholder="Chẳng hạn chia ngân sách theo kỳ lương"></label>' +
        select(
          'state',
          'Kết luận sau khi đọc',
          Object.entries(F.states).filter(([k]) => k !== 'pending'),
          row?.state || 'complaint'
        ) +
        label('note', 'Tóm tắt tình huống và bản sửa nếu có, không lưu danh tính', row?.note, 380) +
        '<label class="verifyLine"><input name="read" type="checkbox" required>Tôi đã đọc bản gốc, kiểm tra sản phẩm, thiết bị, ngày và phản hồi xử lý.</label>' +
        '<button class="solid" type="submit">Ghi nhận và tính lại</button></form>'
    );
    const form = $('entryFeedback');
    const showCustom = () => {
      const other = form.elements.theme.value === 'other';
      $('customLabel').hidden = !other;
      form.elements.custom.disabled = !other;
      form.elements.custom.required = other && F.kinds.includes(form.elements.state.value);
    };
    form.onchange = showCustom;
    showCustom();
    form.onsubmit = (e) => {
      e.preventDefault();
      try {
        const item = Object.fromEntries(new FormData(e.target));
        Object.assign(item, {
          checked: R.today(),
          rating: item.rating ? Number(item.rating) : null,
          read: true,
          sig: row?.sig
        });
        const ledger = structuredClone(session.feedback || { version: F.version, study: session.study, rows: [] });
        ledger.rows[row ? index : ledger.rows.length] = item;
        if (F.normalize(ledger, ctx.s).rows.length !== ledger.rows.length)
          throw Error('Phản hồi trùng nguồn hoặc nội dung.');
        if (applyFeedback(ledger)) {
          rawReviews.delete(item.sig);
          $('modal').close();
        }
      } catch (err) {
        fail(err);
      }
    };
  }
  function applyFeedback(data, focus = '') {
    if (
      (session.log.length || pending || qa) &&
      !confirm('Thay đổi bằng chứng sẽ mở phiên duyệt mới. Hãy lưu phiên cũ trước nếu cần. Tiếp tục?')
    )
      return false;
    const next = S.attach(session, data, focus);
    set(next, 'feedback');
    return true;
  }
  function taskDialog() {
    const card = ctx.card;
    dialog(
      card.title,
      '<div class="' +
        (ctx.step?.id === 'build' && ctx.allowed ? 'good' : 'warn') +
        '">' +
        h(ctx.reason) +
        '</div>' +
        '<p>' +
        h(card.outcome) +
        '</p><div class="row">' +
        card.evidence.map((e) => link(e.url, e.id)).join('') +
        '</div>' +
        '<details><summary>' +
        card.checks.length +
        ' yêu cầu có nhiệm vụ triển khai và kiểm thử</summary>' +
        card.requirements
          .map(
            (r, i) =>
              '<p><b>' +
              h(r.id) +
              '</b> · ' +
              h(r.what) +
              '</p><small>Nghiệm thu · ' +
              h(r.test) +
              ' · ' +
              h(card.checks[i].coveredBy.join(', ')) +
              '</small>'
          )
          .join('') +
        '</details>' +
        '<details><summary>Câu hỏi Muse cần xác minh</summary>' +
        card.questions.map((q) => '<p>' + h(q) + '</p>').join('') +
        '</details>' +
        card.tasks
          .map(
            (t) =>
              '<div class="box"><h3>' +
              h(t.id) +
              (t.completed
                ? ' · Đã duyệt'
                : ctx.allowed && ctx.step?.id === t.stage
                  ? ' · Đang giao'
                  : ' · Chưa giao') +
              ' · ' +
              h(t.req.join(', ')) +
              '</h3><small>' +
              h(t.path) +
              '</small><p>' +
              h(t.action) +
              '</p><p><b>Đạt khi</b> ' +
              h(t.done) +
              '</p><small>Phụ thuộc · ' +
              h(t.after.join(', ') || 'Không') +
              '</small></div>'
          )
          .join('') +
        '<p class="muted">Dùng Tải gói giao việc để lấy tệp Spec Kit, báo cáo Replica, nhiệm vụ và mẫu báo cáo cho người thực hiện.</p>'
    );
  }

  function ledgerDialog(theme, priceOnly = false) {
    const rows = ctx.analysis.entries
      .map((r, i) => ({ ...r, index: i }))
      .filter((x) => (priceOnly ? x.priceLead : !theme || x.topic === theme))
      .sort((a, b) => Number(b.state === 'pending') - Number(a.state === 'pending'));
    dialog(
      'Phản hồi · ' + rows.length,
      rows
        .map(
          (r) =>
            '<article class="box"><div class="row between">' +
            link(r.url, r.key + ' · ' + ctx.s.apps.find((a) => a.id === r.app).title) +
            command('editFeedback', r.index, 'Đọc / sửa') +
            '</div><small>' +
            h(
              [
                r.date || 'Thiếu ngày',
                r.rating ? r.rating + ' ★' : 'Chưa có sao',
                F.states[r.state],
                F.signals[r.signal],
                r.reason
              ].join(' · ')
            ) +
            '</small><p><b>' +
            h(r.label) +
            '</b> · ' +
            h(r.note || 'Đọc lại để xác minh') +
            '</p></article>'
        )
        .join('') || '<p>Chưa ghi phản hồi nào.</p>'
    );
  }
  function handleFeedback(cmd, el) {
    const value = el.dataset.value;
    if (cmd === 'showFeedback') {
      tab = 'feedback';
      render();
    }
    if (cmd === 'examples') {
      const rows = S.samples[session.study];
      applyFeedback({ version: F.version, study: session.study, rows });
    }
    if (cmd === 'priceLeads') ledgerDialog('', true);
    if (cmd === 'evidenceList') ledgerDialog(value);
    if (cmd === 'manual') feedbackDialog(-1, value);
    if (cmd === 'editFeedback') {
      $('modal').close();
      feedbackDialog(Number(value));
    }
    if (cmd === 'getLedger') {
      if (!session.feedback) throw Error('Chưa có hồ sơ phản hồi.');
      download(
        'onelab-feedback-' + session.study + '.json',
        new Blob([JSON.stringify(session.feedback, null, 2)], { type: 'application/json' })
      );
    }
    if (cmd === 'ledger' || cmd === 'matrix') $(cmd).click();
    if (cmd === 'matrixOut')
      download('onelab-features.csv', new Blob([F.featureCSV(session.feedback || {})], { type: 'text/csv' }));
    if (cmd === 'uploadReviews') {
      dialog(
        'Nhập reviews.csv',
        '<p>Cột source, url, date, rating, text theo Replica. Dùng cột app nếu có nhiều đối thủ. Không tải dữ liệu lên mạng.</p>' +
          '<label>Đối thủ<select id="csvApp">' +
          options([['', 'Đọc mã từ cột app'], ...ctx.s.apps.map((a) => [a.id, a.title + ' · ' + a.id])]) +
          '</select></label>' +
          '<p class="muted">Chỉ trích đoạn tạm trong phiên. Đọc nguồn gốc và ghi tóm tắt trước khi đóng trang. Không đăng lại đánh giá gốc.</p>' +
          button('csvSelect', 'Chọn CSV', true)
      );
    }
    if (cmd === 'csvSelect') $('reviews').click();
    if (cmd === 'feature') {
      if (ctx.card?.feature === value || applyFeedback(session.feedback, value)) taskDialog();
    }
    if (cmd === 'showTasks') taskDialog();
  }
  for (const name of ['ledger', 'matrix', 'reviews'])
    $(name).onchange = async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        const ticket = session.ticket;
        const app = $('csvApp')?.value;
        if (file.size > 4000000) throw Error('Tệp quá lớn, tối đa 4 MB.');
        const text = await file.text();
        if (ticket !== session.ticket) throw Error('Phiếu đã đổi. Nhập lại tệp.');
        if (name === 'matrix') {
          applyFeedback(
            {
              ...session.feedback,
              rows: session.feedback?.rows || [],
              version: F.version,
              study: session.study,
              matrix: F.fromFeatures(text)
            },
            session.feedback?.focus
          );
          return;
        }
        const source = name === 'reviews' ? F.fromCSV(text, ctx.s, app) : { data: JSON.parse(text) };
        const ledger = F.merge(session.feedback, source.data, ctx.s);
        if (applyFeedback(ledger)) {
          if (source.snippets)
            for (const row of ledger.rows) {
              if (row.state === 'pending' && source.snippets.has(row.sig) && !rawReviews.has(row.sig))
                rawReviews.set(row.sig, source.snippets.get(row.sig));
            }
          $('modal').close();
        }
      } catch (err) {
        fail(err);
      }
    };

  function work() {
    const { s, step, agent, allowed, reason, index } = ctx;
    return (
      '<div class="row between"><div class="kicker">' +
      h(R.systems[s.platform]) +
      ' / ' +
      (step ? 'BƯỚC ' + (index + 1) + ' TRÊN 5' : 'ĐÃ DUYỆT') +
      '</div>' +
      (step && agent !== 'muse'
        ? '<select id="agent" aria-label="Giao cho">' + options(Object.entries(S.agents), agent) + '</select>'
        : chip('Muse')) +
      '</div><h2>' +
      h(s.name) +
      '</h2><p>' +
      h(s.segment) +
      '</p>' +
      '<div class="' +
      (allowed ? 'good' : 'warn') +
      '">' +
      h(reason) +
      '</div>' +
      (ctx.card
        ? '<div class="box chosen"><div class="row between"><h3>' +
          h(ctx.card.title) +
          '</h3>' +
          button('showTasks', 'Xem 5 nhiệm vụ') +
          '</div><p>' +
          h(ctx.card.accept) +
          '</p><small>' +
          h(confidence(ctx.card)) +
          ' · ' +
          ctx.card.evidence.length +
          ' phản hồi · ' +
          ctx.card.domains.length +
          ' tên miền</small></div>'
        : '<div class="row">' +
          button('showFeedback', 'Phân tích phản hồi đối thủ →') +
          '<small>Replica · Spec Kit</small></div>') +
      (index === 1 && ctx.card && !session.approval
        ? button('internal', 'Duyệt sản xuất và kiểm thử nội bộ')
        : '') +
      (index === 3 && s.recommend && session.approval?.mode === 'internal' && !ctx.expired
        ? button('allowTrial', 'Duyệt chuyển sang dùng thử')
        : '') +
      (index === 1 && s.recommend && !session.approval && !ctx.expired
        ? button('approve', 'Xem và xác nhận duyệt nguyên mẫu', true)
        : '') +
      (step
        ? '<div class="box"><h3>' +
          h(names[step.id]) +
          ' · ' +
          h(step.file) +
          '</h3><p>' +
          h(briefs[step.id]) +
          '</p><p class="muted">' +
          h(session.scope.different) +
          '</p></div>'
        : '') +
      (allowed
        ? '<div class="ticket"><div class="row between"><small>LỆNH GIAO ' +
          h(ctx.owner.toUpperCase()) +
          '</small>' +
          button('copy', 'Sao chép') +
          '</div><pre>' +
          h(S.prompt(session)) +
          '</pre></div>' +
          '<div class="row">' +
          button('inspect', 'Xem các tệp') +
          button('toReview', 'Nhận kết quả →') +
          '</div>' +
          '<details><summary>Cách giao cho ' +
          h(ctx.owner) +
          '</summary><p>1. Lưu phiên JSON riêng và tải ZIP. Giải nén ZIP vào thư mục dự án dành riêng cho app. Giữ SPEC.md và app/ qua các lần bàn giao.</p>' +
          '<p>2. Mở thư mục bằng ' +
          h(ctx.owner) +
          ', giao nội dung PROMPT.txt. Chỉ giao một công việc mỗi lần. Không chuyển phiên JSON hoặc hồ sơ riêng.</p>' +
          '<p>3. Kiểm tra sản phẩm và nhập RESULT.json vào mục Nghiệm thu. Nếu là bước kiểm thử hãy nhập thêm QA.json.</p></details>'
        : '<p class="muted">Không có phiếu đang mở. Có thể xem lại phạm vi và nhật ký các lượt trước.</p>')
    );
  }
  function scope() {
    const { s } = ctx,
      b = session.scope;
    return (
      '<h2>Khác biệt có ích cho khách hàng</h2><p class="muted">Sửa phạm vi sẽ tạo phiên xét duyệt mới. Lưu phiên cũ trước nếu muốn giữ nhật ký.</p>' +
      '<form id="scope" class="stack">' +
      label('goal', 'Tác vụ cần hoàn thành', b.goal) +
      label('different', 'Điều cần làm tốt hơn', b.different) +
      label('accept', 'Tiêu chí nghiệm thu đo được', b.accept) +
      label('exclude', 'Ngoài phạm vi', b.exclude) +
      '<div class="row between"><h3>Đối chiếu ứng dụng · ' +
      b.refs.length +
      ' / 5</h3>' +
      button('addRef', '+ Thêm quan sát') +
      '</div>' +
      '<div id="refs" class="stack">' +
      b.refs.map(refCard).join('') +
      '</div>' +
      '<small>' +
      s.apps.length +
      ' ứng dụng cùng nhóm. Chỉ ghi hành vi quan sát được và ý tưởng cải tiến riêng. Giữ nguyên thương hiệu, mã và nội dung của bên khác ở ngoài dự án.</small>' +
      '<button class="solid">Áp dụng phạm vi mới</button></form>'
    );
  }
  function refCard(r) {
    const app = ctx.s.apps.find((x) => x.id === r.id);
    return (
      '<div class="box stack" data-ref="' +
      h(r.id) +
      '"><div class="row between">' +
      link(app.url, app.title) +
      button('drop', 'Bỏ') +
      '</div>' +
      label('observed', 'Đã quan sát điều gì?', r.observed, 360) +
      label('gap', 'Trở ngại của nhóm khách?', r.gap, 360) +
      label('alternative', 'Giải pháp độc lập của mình?', r.alternative, 360) +
      '</div>'
    );
  }
  function review() {
    const { step, allowed, index } = ctx;
    if (!allowed) return '<h2>Nghiệm thu</h2><p>' + h(ctx.reason) + '</p>';
    return (
      '<h2>Kiểm tra kết quả · ' +
      h(names[step.id]) +
      '</h2><p>Đối chiếu tệp thực tế và yêu cầu của khách. Nhập báo cáo do ' +
      h(ctx.owner) +
      ' trả về cho đúng mã phiếu.</p>' +
      '<div class="row">' +
      button('result', 'Nhập RESULT.json ↑', true) +
      (step.id === 'verify' ? button('qa', 'Nhập QA.json ↑') : '') +
      button('inspect', 'Xem tiêu chí') +
      (ctx.card ? button('showTasks', 'Đối chiếu nhiệm vụ') : '') +
      (Array.isArray(pending?.tasks)
        ? pending.tasks
            .slice(0, 5)
            .map(
              (t) =>
                '<div class="box"><b>' + h(t?.id) + '</b> · ' + h(t?.status) + '<p>' + h(t?.proof) + '</p></div>'
            )
            .join('')
        : '') +
      '</div>' +
      (step.id === 'verify'
        ? '<p class="muted">' +
          (qa
            ? 'Đã nhận tệp QA, sẽ đối chiếu 3 lệnh khi duyệt.'
            : 'Chạy node CHECK.mjs trong dự án và kiểm tra lại đầu ra thật.') +
          '</p>'
        : '') +
      (pending
        ? '<div class="box"><h3>' +
          h(pending.status === 'done' ? 'Báo đã làm xong' : 'Báo vướng mắc') +
          '</h3><p>' +
          h(pending.summary) +
          '</p><p>' +
          h(pending.proof) +
          '</p></div>' +
          '<label>Ghi chú duyệt hoặc yêu cầu sửa<input id="feedback" maxlength="320" placeholder="Ghi điểm cần sửa trước khi giao lại"></label>' +
          '<div class="row">' +
          (pending.status === 'done' ? button('accept', 'Duyệt bước này', true) : '') +
          button('revise', 'Yêu cầu sửa') +
          (index >= 2 ? button('back', 'Trả về lập trình') : '') +
          '</div>'
        : '<p class="muted">Báo cáo theo mẫu RESULT.template.json trong gói giao việc. Chỉ duyệt sau khi xem bằng chứng.</p>') +
      '<details><summary>Tiêu chí nghiệm thu</summary><p>' +
      h(session.scope.accept) +
      '</p><p>' +
      h(session.scope.exclude) +
      '</p></details>'
    );
  }
  function repos() {
    const target = ctx.s.platform;
    return (
      '<h2>Cài gì cho dự án này?</h2><p>OneLab chạy trực tiếp bằng trình duyệt. Muse dùng Node từ 22.13 khi chạy dòng lệnh. Chỉ cần một trong hai công cụ Codex hoặc Antigravity.</p>' +
      '<div class="good">Khi duyệt viết app, đề xuất Flutter SDK và ' +
      (target === 'windows'
        ? 'Visual Studio có Desktop development with C++.'
        : 'Android SDK, công cụ phát triển và thiết bị Android hoặc máy ảo.') +
      ' ' +
      link('https://docs.flutter.dev/platform-integration/' + target + '/setup', 'Hướng dẫn') +
      '</div>' +
      '<div class="ticket"><small>KIỂM TRA MÁY TỪ THƯ MỤC ONELAB</small><pre>node scripts/onelab-cli.mjs app-studio --doctor</pre></div>' +
      '<p class="muted">Các repo dưới đây chỉ để đối chiếu. Không tự cài kỹ năng hay chạy mã bên ngoài. Kiểm tra giấy phép từng tệp trước khi tái sử dụng.</p>' +
      S.sources
        .filter((x) => ['all', target].includes(x.platform))
        .map(
          (x) =>
            '<div class="box"><div class="row between"><b>' +
            link('https://github.com/' + x.repo, x.repo) +
            '</b>' +
            chip(x.role) +
            '</div><p>' +
            h(x.note) +
            '</p><small>' +
            h(x.license === 'NOASSERTION' ? 'Kiểm tra giấy phép thủ công' : x.license) +
            ' · ' +
            h(x.checked) +
            ' · ' +
            link('https://github.com/' + x.repo + '/tree/' + x.sha, x.sha.slice(0, 8)) +
            '</small></div>'
        )
        .join('')
    );
  }
  function dialog(title, content) {
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = content + '<div id="dialogError" role="alert"></div>';
    $('modal').showModal();
  }
  function onAction(cmd, el) {
    handleFeedback(cmd, el);
    if (cmd === 'inspect')
      dialog(
        'Gói giao việc',
        Object.entries(S.pack(session))
          .map(([file, text]) => '<details><summary>' + h(file) + '</summary><pre>' + h(text) + '</pre></details>')
          .join('')
      );
    if (cmd === 'copy') {
      const text = S.prompt(session);
      const manual = () => dialog('Sao chép nội dung', '<textarea readonly rows="10">' + h(text) + '</textarea>');
      if (!navigator.clipboard) manual();
      else
        navigator.clipboard
          .writeText(text)
          .then(() => notify('Đã sao chép lệnh. Chưa gửi cho tác nhân.'))
          .catch(manual);
    }
    if (cmd === 'internal')
      dialog(
        'Quyền sản xuất nội bộ',
        '<p>' +
          h(ctx.card.title) +
          ' · ' +
          h(ctx.s.name) +
          '</p><p>' +
          h(ctx.card.accept) +
          '</p>' +
          '<p class="warn">Chỉ viết mã T001–T004 và xác minh T005 trên dữ liệu mẫu. Chưa thử với khách, thu tiền hay phát hành. Chỉ chủ dự án được duyệt.</p>' +
          button('internalYes', 'Tôi duyệt phạm vi nội bộ này', true)
      );
    if (cmd === 'internalYes') {
      set(S.authorizeInternal(session, true));
      $('modal').close();
    }
    if (cmd === 'allowTrial' && confirm('Chủ dự án đã kiểm tra nhu cầu và cho phép đánh giá dùng thử?'))
      set(S.approve(session, true));
    if (cmd === 'approve')
      dialog(
        'Xác nhận của chủ dự án',
        '<p>' +
          h(session.scope.goal) +
          '</p><p>' +
          h(session.scope.accept) +
          (ctx.card
            ? '</p><p>' + h(ctx.card.title + ' · ' + ctx.card.accept + ' · ' + confidence(ctx.card))
            : '') +
          '</p><p class="warn">Chỉ chủ dự án xác nhận sau khi đã duyệt đặc tả và bằng chứng. Hành động này mở bước lập trình.</p>' +
          button('yes', 'Tôi duyệt nguyên mẫu này', true)
      );
    if (cmd === 'yes') {
      set(S.approve(session, true));
      $('modal').close();
    }
    if (cmd === 'toReview') {
      tab = 'review';
      render();
    }
    if (cmd === 'addRef') {
      const ids = Array.from(document.querySelectorAll('[data-ref]'), (e) => e.dataset.ref);
      const choices = ctx.s.apps.filter((r) => !ids.includes(r.id));
      if (!choices.length || ids.length >= 5) throw Error('Không còn ứng dụng phù hợp hoặc đã đủ 5 lựa chọn.');
      dialog(
        'Chọn ứng dụng đối chiếu',
        '<label>Ứng dụng<select id="choice">' +
          options(choices.map((x) => [x.id, x.title + ' · ' + x.id])) +
          '</select></label>' +
          button('pick', 'Thêm vào phạm vi', true)
      );
    }
    if (cmd === 'pick') {
      $('refs').insertAdjacentHTML('beforeend', refCard({ id: $('choice').value }));
      $('modal').close();
      editing = true;
      $('refs').lastElementChild.querySelector('textarea').focus();
    }
    if (cmd === 'drop') {
      el.closest('[data-ref]').remove();
      editing = true;
    }
    if (['result', 'qa', 'sync'].includes(cmd)) $(cmd).click();
    if (['accept', 'revise', 'back'].includes(cmd)) {
      const note = $('feedback').value.trim();
      if (cmd !== 'accept' && !note) throw Error('Nêu cụ thể phần cần sửa.');
      const result = pending;
      if (cmd === 'accept' && !confirm('Đã xem sản phẩm và đối chiếu kết quả thực tế với yêu cầu?')) return;
      set(S.review(session, result, cmd, qa, note));
    }
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('button');
    if (!el) return;
    try {
      if (el.dataset.tab && el.dataset.tab !== tab) {
        if (editing && !confirm('Bỏ thay đổi phạm vi chưa áp dụng?')) return;
        editing = false;
        tab = el.dataset.tab;
        render();
      }
      if (el.dataset.cmd) onAction(el.dataset.cmd, el);
      if (el.id === 'open') $('load').click();
      if (el.id === 'save') save();
      if (el.id === 'export') exportTask();
      if (el.id === 'close') $('modal').close();
    } catch (err) {
      fail(err);
    }
  });
  $('panel').oninput = (e) => {
    if (e.target.closest('#scope')) editing = true;
  };
  $('panel').onsubmit = (e) => {
    e.preventDefault();
    try {
      const data = new FormData(e.target),
        scope = {};
      for (const field of ['goal', 'different', 'accept', 'exclude']) scope[field] = data.get(field);
      scope.refs = Array.from(document.querySelectorAll('[data-ref]'), (el) => ({
        id: el.dataset.ref,
        ...Object.fromEntries(Array.from(el.querySelectorAll('textarea'), (f) => [f.name, f.value]))
      }));
      if (
        session.log.length &&
        !confirm('Tạo phiên xét duyệt mới với phạm vi này? Nhật ký cũ chỉ còn trong bản JSON đã lưu.')
      )
        return;
      set(S.setScope(session, scope));
    } catch (err) {
      fail(err);
    }
  };
  $('panel').onchange = (e) => {
    if (e.target.id !== 'agent') return;
    if ((pending || qa) && !confirm('Đổi người sẽ hủy hiệu lực phiếu cũ. Tiếp tục?')) {
      e.target.value = session.agent;
      return;
    }
    try {
      set(S.assign(session, e.target.value));
    } catch (err) {
      fail(err);
    }
  };
  $('project').onchange = (e) => {
    if (!leave()) {
      e.target.value = session.study;
      return;
    }
    try {
      set(S.create(session.data, e.target.value, session.agent));
    } catch (err) {
      fail(err);
    }
  };
  for (const id of ['load', 'result', 'qa', 'sync'])
    $(id).onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      e.target.value = '';
      try {
        if (file.size > (['result', 'qa'].includes(id) ? 24000 : 12000000)) throw Error('Tệp vượt giới hạn.');
        const data = JSON.parse(await file.text());
        if (id === 'load') {
          const next =
            data?.version === S.version
              ? S.normalize(data)
              : S.create(data, data?.studies?.find((x) => x.id === location.hash.slice(1))?.id);
          if (leave()) set(next, 'work', data.version !== S.version);
        }
        if (id === 'sync') {
          const next = S.refresh(session, data);
          if ((!editing && !pending && !qa) || confirm('Đổi phiếu và bỏ thay đổi chưa duyệt?')) set(next);
        }
        if (id === 'result') {
          pending = S.readResult(session, data);
          tab = 'review';
          render();
        }
        if (id === 'qa') {
          qa = data;
          tab = 'review';
          render();
        }
      } catch (err) {
        fail(err);
      }
    };
  window.addEventListener('beforeunload', (e) => {
    if (changed()) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  try {
    const id = location.hash.slice(1);
    const initial =
      globalThis.AppStudioInitial ||
      S.create(globalThis.AppPilot, globalThis.AppPilot?.studies.find((r) => r.id === id)?.id);
    set(initial, 'work', false);
  } catch (err) {
    fail(err);
  }
})();

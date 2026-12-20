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
                (r.feedback ? '<p>Muse · ' + h(r.feedback) + '</p>' : '') +
                '</article>'
            )
            .join('')
        : '<p class="muted">Chưa nghiệm thu công việc nào.</p>');
    $('panel').innerHTML = { work, scope, review, repos }[tab]();
    notify(
      (dirty ? 'Chưa lưu phiên · ' : '') +
        (step ? names[step.id] + ' · ' + ctx.owner : 'Hoàn tất') +
        ' · Mã phiếu ' +
        session.ticket
    );
  }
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
      (index === 1 && s.recommend && !session.approval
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
    if (cmd === 'approve')
      dialog(
        'Xác nhận của chủ dự án',
        '<p>' +
          h(session.scope.goal) +
          '</p><p>' +
          h(session.scope.accept) +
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

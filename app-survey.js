// Public, single-file questionnaire. It never embeds a workspace or transmits an answer.
(function (root) {
  'use strict';
  const R = typeof module !== 'undefined' ? require('./app-intelligence.js') : root.AppResearch;
  const h = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );

  // Only this function and the explicitly selected public fields enter the questionnaire.
  function answer(meta) {
    const form = document.getElementById('questions');
    const output = document.getElementById('message');
    const code = crypto.randomUUID();
    form.onsubmit = (e) => {
      e.preventDefault();
      const fields = Object.fromEntries(new FormData(form));
      if (fields.consent !== 'yes') {
        output.textContent = 'No response saved.';
        return;
      }
      const responses = ['role', 'tools', 'issue', 'keep'].map((key) => fields[key].replace(/\s+/g, ' ').trim());
      if (responses.some((x) => !x || /@|https?:|(?:\d[\s()-]*){9,}/i.test(x))) {
        output.textContent = 'Please complete all fields without links, phone numbers or contact details.';
        return;
      }
      const data = {
        ...meta,
        version: 'app-response-1',
        date: new Date().toISOString().slice(0, 10),
        code,
        consent: true,
        responses,
        pain: fields.pain,
        trial: fields.trial,
        pay: fields.pay
      };
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'onelab-response-' + code + '.json';
      link.click();
      output.textContent =
        'No answer was sent. Review your downloaded file. Share it only through the agreed channel if you choose. Your withdrawal code is ' +
        code +
        '.';
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    };
    form.onreset = () => {
      output.textContent = 'Cleared. No answer was sent.';
    };
  }

  function survey(s, c, asOf = R.today()) {
    if (!c || c.mode !== 'survey' || !R.openRoute(c, asOf) || (c.studies.length && !c.studies.includes(s.id)))
      throw Error('Kênh chưa cho phép khảo sát.');
    const meta = { study: s.id, route: c.id, price: s.price };
    const [title, intro, ...questions] = R.questionnaire(s).split('\n\n').map(h);
    const field = (name, idx) =>
      '<label>' + questions[idx] + '<textarea name="' + name + '" maxlength="96" required></textarea></label>';
    const choice = (name, label, yes = 'Yes', no = 'No') =>
      '<label>' +
      label +
      '<select required name="' +
      name +
      '"><option value="">Please choose</option>' +
      '<option value="no">' +
      no +
      '</option><option value="unknown">Unsure / prefer to skip</option><option value="yes">' +
      yes +
      '</option></select></label>';
    const script = '(' + answer.toString() + ')(' + JSON.stringify(meta).replaceAll('<', '\\u003c') + ');';
    return (
      '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'\">" +
      '<title>' +
      title +
      '</title><style>body{max-width:640px;margin:32px auto;padding:0 20px;color:#173531;background:#f4f6f1;font:16px/1.6 system-ui}' +
      'label{display:block;margin:18px 0;font-weight:600}textarea,select,button{font:inherit;padding:10px;border:1px solid #9ab7ab;border-radius:8px}' +
      'textarea,select{display:block;box-sizing:border-box;width:100%}button{background:#09655d;color:white;cursor:pointer}#message{overflow-wrap:anywhere}</style></head><body>' +
      '<h1>' +
      title +
      '</h1><p>' +
      intro +
      '</p><p>This form runs on your device. You may stop at any time. It saves a file for your review. No replies are uploaded. Return it only via a previously agreed channel. Keep the response code if you want to request removal. You can enter “skip” for text questions. Use short answers.</p>' +
      '<form id="questions" autocomplete="off">' +
      field('role', 0) +
      field('tools', 1) +
      field('issue', 2) +
      choice('pain', 'Did you personally encounter a problem doing this?') +
      field('keep', 3) +
      choice('trial', questions[4], 'I would try it', 'I would not try it') +
      choice('pay', questions[5], 'I would pay this amount once', 'I would not pay this amount') +
      '<label><input type="checkbox" name="consent" value="yes" required> ' +
      questions[6] +
      ' I agree.</label>' +
      '<button type="submit">Save my answers for review</button> <button type="reset">Clear</button></form><p id="message" role="status"></p>' +
      '<script>' +
      script +
      '<\/script></body></html>'
    );
  }

  // The participant cannot mark their own answer as reviewed or a verified match.
  function review(data, study, result, asOf = R.today()) {
    if (
      !result ||
      result.version !== 'app-response-1' ||
      result.study !== study.id ||
      result.price !== study.price ||
      result.consent !== true ||
      !Array.isArray(result.responses) ||
      result.responses.length !== 4 ||
      result.responses.some(
        (s) => typeof s !== 'string' || !s.trim() || s.length > 96 || /@|https?:|(?:\d[\s()-]*){9,}/i.test(s)
      ) ||
      !data.routes.some((c) => c.id === result.route && c.mode === 'survey' && R.openRoute(c, asOf)) ||
      data.contacts.some((r) => r.study === study.id && r.code.toLowerCase() === String(result.code).toLowerCase())
    )
      throw Error('Kiểm tra mã trùng, nhóm khách, kênh, giá và sự đồng ý.');
    const entry = {
      study: study.id,
      route: result.route,
      stage: 'reply',
      date: result.date,
      code: result.code,
      note: result.responses.join(' / '),
      pain: result.pain,
      trial: result.trial,
      pay: result.pay,
      price: result.price,
      consent: true,
      confirmed: false,
      target: false
    };
    // Validate in isolation. There is no write until the operator reviews it.
    R.recordContact(data, { ...entry, confirmed: true }, asOf);
    return entry;
  }
  const api = { survey, review };
  if (typeof module !== 'undefined') module.exports = api;
  else root.AppSurvey = api;
})(globalThis);

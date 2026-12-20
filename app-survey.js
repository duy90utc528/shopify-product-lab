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
    let first;
    const quote = document.getElementById('quote');
    const entry = document.getElementById('initial');
    form.onsubmit = (e) => {
      e.preventDefault();
      const fields = Object.fromEntries(new FormData(form));
      if (!first) {
        first = fields;
        entry.disabled = entry.hidden = true;
        quote.disabled = quote.hidden = false;
        document.getElementById('next').textContent = 'Save my answers for review';
        output.textContent = 'No payment is requested. You may decline or reset the form.';
        return;
      }
      if (fields.consent !== 'yes') {
        output.textContent = 'No response saved.';
        return;
      }
      const responses = ['role', 'tools', 'issue', 'keep'].map((key) => first[key].replace(/\s+/g, ' ').trim());
      if (responses.some((x) => !x || /@|https?:|(?:\d[\s()-]*){9,}/i.test(x))) {
        output.textContent = 'Please complete all fields without links, phone numbers or contact details.';
        return;
      }
      const data = {
        ...meta,
        version: 'app-response-2',
        authority: first.authority,
        budget: first.budget === '' ? null : Number(first.budget),
        again: fields.again === 'yes',
        date: new Date().toISOString().slice(0, 10),
        code,
        consent: true,
        responses,
        pain: first.pain,
        trial: first.trial,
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
      first = null;
      entry.disabled = entry.hidden = false;
      quote.disabled = quote.hidden = true;
      document.getElementById('next').textContent = 'Continue';
      output.textContent = 'Cleared. No answer was sent.';
    };
  }

  function survey(s, c, asOf = R.today()) {
    if (!c || c.mode !== 'survey' || !R.openRoute(c, asOf) || (c.studies.length && !c.studies.includes(s.id)))
      throw Error('Kênh chưa cho phép khảo sát.');
    const meta = { study: s.id, route: c.id, price: s.price, offerId: R.offer(s).id };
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
      '<p><strong>Proposed use case</strong> ' +
      h(R.offer(s).text) +
      '</p>' +
      '<form id="questions" autocomplete="off"><fieldset id="initial">' +
      field('role', 0) +
      field('tools', 1) +
      field('issue', 2) +
      choice('pain', 'Did you personally encounter a problem doing this?') +
      field('keep', 3) +
      choice('trial', questions[4], 'I would try it', 'I would not try it') +
      '<label>Who could approve the expense?<select required name="authority"><option value="">Choose one</option><option value="self">I pay myself</option><option value="approver">I approve this purchase for work</option><option value="recommend">Someone else decides</option><option value="unknown">Unsure</option></select></label>' +
      '<label>What is the most you could approve for this task as a one-time purchase in USD? Use 0 for free only or leave blank if unknown.<input name="budget" type="number" min="0" max="10000" step="0.01"></label></fieldset><fieldset id="quote" hidden disabled>' +
      choice('pay', questions[5], 'I would pay this amount once', 'I would not pay this amount') +
      '<label><input type="checkbox" name="consent" value="yes" required> ' +
      questions[6] +
      ' I agree.</label><label><input type="checkbox" name="again" value="yes"> I may choose to answer a second survey after trying the task. No contact information is requested.</label></fieldset>' +
      '<button id="next" type="submit">Continue</button> <button type="reset">Clear</button></form><p id="message" role="status"></p>' +
      '<script>' +
      script +
      '<\/script></body></html>'
    );
  }

  // The participant cannot mark their own answer as reviewed or a verified match.
  function review(data, study, result, asOf = R.today()) {
    if (
      !result ||
      !['app-response-1', 'app-response-2'].includes(result.version) ||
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
    if (result.version === 'app-response-2') {
      entry.priceTest = {
        offerId: result.offerId,
        price: result.price,
        authority: result.authority,
        budget: result.budget,
        again: result.again
      };
    }
    // Validate in isolation. There is no write until the operator reviews it.
    R.recordContact(data, { ...entry, confirmed: true }, asOf);
    return entry;
  }
  // Follow-up input is an anonymous, operator-reviewed update to the original response.
  function followUp(s, c, asOf = R.today()) {
    if (!c || c.mode !== 'survey' || !R.openRoute(c, asOf) || (c.studies.length && !c.studies.includes(s.id)))
      throw Error('Kênh chưa cho phép khảo sát.');
    const offer = R.offer(s);
    const meta = { study: s.id, route: c.id, price: s.price, offerId: offer.id };
    function saveFollowUp(data) {
      const form = document.querySelector('form');
      form.onsubmit = (e) => {
        e.preventDefault();
        const answers = Object.fromEntries(new FormData(form));
        if (!answers.consent) return;
        const response = {
          ...data,
          code: answers.code.trim(),
          date: new Date().toISOString().slice(0, 10),
          version: 'app-followup-1',
          choice: answers.choice,
          finished: answers.finished === 'yes',
          consent: true
        };
        const href = URL.createObjectURL(new Blob([JSON.stringify(response)], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = href;
        link.download = 'onelab-response-followup.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(href), 30000);
        document.getElementById('notice').textContent = 'Your file is ready. No response was sent.';
      };
    }
    return (
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'\">" +
      '<title>After the sample task</title><style>body{max-width:620px;margin:30px auto;padding:18px;font:17px/1.6 system-ui;color:#123b33}label,select,button{display:block;margin:14px 0}select,input,button{max-width:100%;padding:10px;font:inherit}</style>' +
      '<h1>After the sample task</h1><p>' +
      h(offer.text) +
      '</p><p>Only continue if you opted in to a follow-up. This is research. There is no charge or order. Return the file only via the agreed channel. You can ask to withdraw using the same code.</p>' +
      '<form><label>Your anonymous code from the first response<input name="code" pattern="[a-zA-Z0-9_\\-]{1,64}" required></label>' +
      '<label>Did you complete the sample task?<select required name="finished"><option value="">Select</option><option value="yes">Yes</option><option value="no">No</option></select></label>' +
      '<label>What would you choose today?<select required name="choice"><option value="">Select</option><option value="stay">Keep my current solution</option><option value="buy">Buy once for US$' +
      s.price.toFixed(2) +
      '</option><option value="unsure">Unsure</option></select></label>' +
      '<label><input type="checkbox" required name="consent"> I consent to anonymous analysis of this follow-up.</label><button>Save for review</button><p id="notice"></p></form>' +
      '<script>(' +
      saveFollowUp.toString() +
      ')(' +
      JSON.stringify(meta).replaceAll('<', '\\u003c') +
      ');<\/script></html>'
    );
  }
  function reviewFollowUp(data, study, result, asOf = R.today()) {
    const route = data.routes.find((c) => c.id === result?.route);
    const old = data.contacts.find(
      (r) => r.study === study.id && r.code.toLowerCase() === String(result?.code).toLowerCase()
    );
    if (
      result?.version !== 'app-followup-1' ||
      !old?.priceTest?.again ||
      old.priceTest.follow ||
      old.stage !== 'reply' ||
      !old.target ||
      old.pain !== 'yes' ||
      old.trial !== 'yes' ||
      result.study !== study.id ||
      result.route !== old.route ||
      route?.mode !== 'survey' ||
      !R.openRoute(route, asOf) ||
      !R.openRoute(route, result.date) ||
      !R.inPeriod(old.date, asOf, 90) ||
      result.consent !== true ||
      result.price !== old.priceTest.price ||
      result.offerId !== old.priceTest.offerId
    )
      throw Error(
        'Kiểm tra mã ban đầu, đồng ý tham gia, tính năng, kênh, ngày và giá. Mỗi mã chỉ có một lượt xác nhận.'
      );
    const { offerId, price, date, choice, finished } = result;
    const follow = { offerId, price, date, choice, finished, consent: true, reviewed: false };
    const update = { ...old, priceTest: { ...old.priceTest, follow } };
    R.normalize(
      {
        ...data,
        contacts: data.contacts.map((x) =>
          x === old ? { ...update, priceTest: { ...update.priceTest, follow: { ...follow, reviewed: true } } } : x
        )
      },
      asOf
    );
    return update;
  }
  function confirmFollowUp(data, study, result, approved, asOf = R.today()) {
    if (approved !== true) throw Error('Cần kiểm tra kết quả dùng thử và đối chiếu đúng người.');
    const update = reviewFollowUp(data, study, result, asOf);
    update.priceTest.follow.reviewed = true;
    return R.normalize(
      {
        ...data,
        contacts: data.contacts.map((x) => (x.study === update.study && x.code === update.code ? update : x))
      },
      asOf
    );
  }
  const api = { survey, review, followUp, reviewFollowUp, confirmFollowUp };
  if (typeof module !== 'undefined') module.exports = api;
  else root.AppSurvey = api;
})(globalThis);

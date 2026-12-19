'use strict';
const endpoint = 'https://ads.google.com/ga/_/AwKeywordPlanner/_/rpc/BatchService/Batch';
const home = '/aw/keywordplanner/home';
const filter = {urls: [endpoint + '*'], types: ['xmlhttprequest']};
const pendingBodies = new Map();
const pendingCaptures = new Map();
let installing = false;

async function start(sender) {
  const page = new URL(sender.url);
  if (!sender.tab || sender.frameId !== 0 || page.origin !== 'http://127.0.0.1:4174' ||
      !['/', '/index.html'].includes(page.pathname)) return {status: 'failed'};
  const {planner} = await chrome.storage.session.get('planner');
  if (planner?.receiver === sender.tab.id && planner.until > Date.now() && !planner.failed &&
      (!planner.submitted || Date.now() - planner.submitted < 25000)) {
    await chrome.tabs.update(planner.target, {active: true});
    return {status: planner.submitted ? 'searching' : planner.manual ? 'manual' : 'started'};
  }
  const target = await chrome.tabs.create({url: 'about:blank'});
  await chrome.storage.session.set({planner: {target: target.id, receiver: sender.tab.id, until: Date.now() + 10 * 60 * 1000}});
  await chrome.tabs.update(target.id, {url: 'https://ads.google.com' + home + '?hl=en'});
  return {status: 'started'};
}

async function plannerAction(type, sender) {
  const page = new URL(sender.url);
  if (sender.frameId !== 0 || !sender.tab || page.origin !== 'https://ads.google.com') return {};
  const {planner} = await chrome.storage.session.get('planner');
  if (planner?.target !== sender.tab.id || planner.until <= Date.now()) return {};
  if (type === 'planner-task') return {until: planner.until, submitted: planner.submitted};
  if (type === 'planner-open') {
    if (page.pathname !== '/aw/overview' || planner.reopened || planner.submitted) return {};
    await chrome.storage.session.set({planner: {...planner, reopened: true}});
    return {ok: true};
  }
  if (page.pathname.replace(/\/$/, '') !== home || planner.submitted) return {};
  const status = type === 'planner-submit' ? 'searching' : 'manual';
  const update = type === 'planner-submit' ? {submitted: Date.now()} : {manual: true};
  await chrome.storage.session.set({planner: {...planner, ...update}});
  await chrome.tabs.sendMessage(planner.receiver, {type: 'status', status}).catch(() => {});
  return {ok: true};
}
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.type === 'start') {
    start(sender).then(reply, () => reply({status: 'failed'}));
    return true;
  }
  if (['planner-task', 'planner-open', 'planner-submit', 'planner-manual'].includes(message?.type)) {
    plannerAction(message.type, sender).then(reply, () => reply({}));
    return true;
  }
});

chrome.webRequest.onBeforeRequest.addListener(details => {
  const url = new URL(details.url);
  if (details.method !== 'POST' || details.initiator !== 'https://ads.google.com' || details.tabId < 0 ||
      url.origin + url.pathname !== endpoint) return;
  const data = details.requestBody?.formData;
  const form = data ? new URLSearchParams(Object.entries(data).flatMap(([key, values]) => values.map(value => [key, value]))).toString() :
    (details.requestBody?.raw ?? []).map(part => part.bytes ? new TextDecoder().decode(part.bytes) : '').join('');
  const body = new URLSearchParams(form);
  if (!form || form.length > 30000 || body.get('previousPlace') !== home ||
      body.get('destinationPlace') !== '/aw/keywordplanner/ideas/new' || body.get('activityType') !== 'PLACE_CHANGE') return;
  if (pendingBodies.size >= 8) pendingBodies.delete(pendingBodies.keys().next().value);
  pendingBodies.set(details.requestId, chrome.storage.session.get('planner').then(({planner}) =>
    planner && planner.target === details.tabId && planner.until > Date.now() ? form : null, () => null));
}, filter, ['requestBody']);

chrome.webRequest.onBeforeSendHeaders.addListener(details => {
  const form = pendingBodies.get(details.requestId);
  pendingBodies.delete(details.requestId);
  if (!form) return;
  const headers = Object.fromEntries((details.requestHeaders ?? []).map(({name, value}) => [name.toLowerCase(), value]));
  const {cookie, 'x-framework-xsrf-token': xsrf, 'build-version': buildVersion} = headers;
  if (!cookie || !xsrf || !buildVersion) return;
  if (pendingCaptures.size >= 8) pendingCaptures.delete(pendingCaptures.keys().next().value);
  pendingCaptures.set(details.requestId, form.then(value => value ? {url: details.url, form: value, cookie, xsrf, buildVersion} : null));
}, filter, ['requestHeaders', 'extraHeaders']);

chrome.webRequest.onCompleted.addListener(details => {
  const pending = pendingCaptures.get(details.requestId);
  pendingCaptures.delete(details.requestId);
  if (!pending || details.statusCode !== 200) return;
  void (async () => {
    const capture = await pending;
    const {planner} = await chrome.storage.session.get('planner');
    if (!capture || !planner || planner.target !== details.tabId || planner.until <= Date.now() || installing) return;
    installing = true;
    try {
      const result = await chrome.tabs.sendMessage(planner.receiver, {type: 'install', capture});
      const current = await chrome.storage.session.get('planner');
      if (current.planner?.target !== planner.target) return;
      if (!result?.ok) {
        await chrome.storage.session.set({planner: {...current.planner, failed: true}});
        return;
      }
      await chrome.storage.session.remove('planner');
      const target = await chrome.tabs.get(planner.target).catch(() => null);
      if (target?.active) await chrome.tabs.update(planner.receiver, {active: true});
    } finally { installing = false; }
  })().catch(() => {});
}, filter);

chrome.webRequest.onErrorOccurred.addListener(({requestId}) => {
  pendingBodies.delete(requestId);
  pendingCaptures.delete(requestId);
}, filter);

chrome.tabs.onRemoved.addListener(tabId => {
  void chrome.storage.session.get('planner').then(({planner}) => {
    if (planner?.target === tabId || planner?.receiver === tabId) return chrome.storage.session.remove('planner');
  }).catch(() => {});
});

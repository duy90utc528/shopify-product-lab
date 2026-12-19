const supportedHosts = new Set([
  'tiktok.com', 'instagram.com', 'facebook.com', 'youtube.com', 'youtu.be', 'reddit.com',
  'lifehacks.stackexchange.com', 'diy.stackexchange.com', 'pets.stackexchange.com'
]);
const discoveryPage = 'http://127.0.0.1:4174/discovery.html';
const optionalOrigins = ['https://shop.tiktok.com/*', 'https://www.tiktok.com/*'];
const STORAGE_KEY = 'onelab_radar_chrome_run_v1';

const VERIFY_MARKERS = [
  'verify to continue', 'drag the puzzle', 'verify you are human', 'captcha', 'security check',
  'xác minh để tiếp tục', 'kéo mảnh ghép', 'kiểm tra bảo mật',
  'log in to search', 'log in to tiktok', 'đăng nhập để tìm kiếm', 'đăng nhập vào tiktok'
];

function discoveryLink(value) {
  try {
    const source = new URL(value);
    if (source.protocol !== 'https:' || source.username || source.password || source.port) return null;
    const host = source.hostname.replace(/^(www\.|m\.|old\.)/, '');
    if (!supportedHosts.has(host) || source.pathname.length > 512) return null;
    const video = source.pathname.replace(/\/+$/, '') === '/watch' &&
      (host === 'youtube.com' || host === 'facebook.com') ? source.searchParams.get('v') : null;
    source.search = '';
    source.hash = '';
    if (video && /^[\w-]{1,32}$/.test(video)) source.searchParams.set('v', video);
    const target = new URL(discoveryPage);
    target.hash = new URLSearchParams({ social: source.href }).toString();
    return target.href;
  } catch {
    return null;
  }
}

function canReceive(tab) {
  if (!tab.url || tab.pendingUrl || tab.discarded) return false;
  const page = new URL(tab.url);
  const fragment = new URLSearchParams(page.hash.slice(1));
  return page.origin + page.pathname === discoveryPage && !page.search &&
    [...fragment.keys()].every(key => key === 'social');
}

function isAllowedJobUrl(rawUrl, source) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return false;
    if (source === 'shop') {
      return u.hostname === 'shop.tiktok.com' &&
        (/^\/us\/k\/[a-z0-9-]{1,120}\/?$/i.test(u.pathname) ||
         /^\/us\/pdp\/(?:[a-z0-9-]{1,220}\/)?\d{10,25}\/?$/i.test(u.pathname));
    }
    if (source === 'tiktok') {
      return u.hostname === 'www.tiktok.com' &&
        (/^\/search(?:\/video)?\/?$/i.test(u.pathname) ||
         /^\/@[\w.-]{1,32}\/video\/\d{10,25}\/?$/.test(u.pathname));
    }
    return false;
  } catch {
    return false;
  }
}

async function openSocialTab(tab) {
  if (/^https:\/\/(?:shop\.tiktok\.com\/us\/(?:k\/|events\/ranking-list)|www\.tiktok\.com\/search(?:\/video)?\?)/i.test(tab.url)) {
    return sendVisibleCards(tab);
  }
  const listing = typeof tab.url === 'string' &&
    /^https:\/\/shop\.tiktok\.com\/us\/pdp\/(?:[a-z0-9-]{1,220}\/)?\d{10,25}\/?(?:[?#]|$)/i.test(tab.url);
  if (listing) {
    const url = new URL(tab.url);
    const target = new URL(discoveryPage);
    const {title = '', sold = '', price = ''} = await chrome.scripting.executeScript({
      target: {tabId: tab.id},
      func: () => {
        const heading = document.querySelector('main h1, h1');
        const title = heading?.innerText.trim() ?? '';
        const root = heading?.closest('main') ?? document.body;
        const skip = node => node.tagName === 'ASIDE' || node.tagName === 'FOOTER' ||
          !!node.querySelector?.('a[href*="/store/"],a[href*="/seller/"]') ||
          /\b(?:followers?|visit\s+store)\b/i.test((node.innerText || '').slice(0, 200));
        const parts = [];
        const walk = node => {
          if (node.nodeType === 3) {
            const v = node.nodeValue.trim();
            if (v) parts.push(v);
            return;
          }
          if (node.nodeType !== 1 || ['SCRIPT','STYLE','NOSCRIPT'].includes(node.tagName)) return;
          if (node !== root && (!heading || !node.contains(heading)) && skip(node)) return;
          for (const child of node.childNodes) walk(child);
        };
        walk(root);
        const main = parts.join('\n');
        const start = title ? main.indexOf(title) : -1;
        const after = start >= 0 ? main.slice(start + title.length, start + title.length + 1000) : '';
        const end = /\b(?:buy now|add to cart)\b/i.exec(after)?.index;
        const block = end === undefined ? after : after.slice(0, end);
        const counts = [...block.matchAll(/\b([\d,.]+[KM]?\+?)\s+sold\b/gi)];
        const prices = [...new Set([...block.matchAll(/(?:^|\n)\$([\d,]+\.\d{2})(?=\s|$)/g)].map(match => match[1]))];
        return {title: title.slice(0, 120), sold: counts.length === 1 ? counts[0][1] : '',
          price: prices.length === 1 ? prices[0].replace(/,/g, '') : ''};
      }
    }).then(([capture]) => capture?.result ?? {}, () => ({}));
    target.hash = new URLSearchParams({listing: url.origin + url.pathname.replace(/\/$/, ''), title, sold, price}).toString();
    await chrome.tabs.create({windowId: tab.windowId, url: target.href});
    return;
  }
  const target = discoveryLink(tab.url);
  if (!target) {
    await chrome.action.setBadgeText({ tabId: tab.id, text: 'LINK' });
    await chrome.action.setTitle({ tabId: tab.id, title: 'Mở đường dẫn đầy đủ của bài social rồi bấm lại' });
    return;
  }
  await chrome.action.setBadgeText({ tabId: tab.id, text: '' });
  await chrome.action.setTitle({ tabId: tab.id, title: 'Lưu bài vào OneLab' });
  const receivers = (await chrome.tabs.query({ windowId: tab.windowId })).filter(canReceive);
  if (receivers.length === 1) {
    try {
      const receiver = receivers[0];
      await chrome.tabs.update(receiver.id, receiver.url === target ? { active: true } : { url: target, active: true });
      return;
    } catch {
      // The receiver may have closed while the toolbar action was running.
    }
  }
  await chrome.tabs.create({ windowId: tab.windowId, url: target });
}

async function sendVisibleCards(tab) {
  const badge = async (text, title) => {
    await chrome.action.setBadgeText({tabId: tab.id, text});
    await chrome.action.setTitle({tabId: tab.id, title});
  };
  try {
    const tabs = await chrome.tabs.query({windowId: tab.windowId});
    const receiver = tabs.find(item => item.url && !item.discarded && !item.pendingUrl &&
      item.url.split('#')[0] === discoveryPage && !item.url.includes('asOf='));
    if (!receiver) return badge('MỞ', 'Mở Discovery của OneLab tại cổng 4174 trong cùng cửa sổ rồi bấm lại');
    const [{result: extracted}] = await chrome.scripting.executeScript({
      target: {tabId: tab.id}, files: ['read-cards.js']
    });
    const rows = Array.isArray(extracted) ? extracted : extracted?.rows;
    const parserVersion = Array.isArray(extracted) ? 'legacy/1.3.0' : extracted?.parserVersion || 'radar-cards/2.0.0';
    const stats = Array.isArray(extracted) ? null : extracted?.stats || null;
    if (!rows?.length) return badge('0', 'Chờ TikTok hiện kết quả rồi bấm lại');
    const source = new URL(tab.url).hostname === 'shop.tiktok.com' ? 'shop' : 'tiktok';
    const [{result: count}] = await chrome.scripting.executeScript({
      target: {tabId: receiver.id}, args: [source, rows, parserVersion, stats],
      func: async (source, rows, parserVersion, stats) => {
        if (location.origin !== 'http://127.0.0.1:4174' || location.pathname !== '/discovery.html') return 0;
        const response = await fetch('/workspace-instance.js', {cache: 'no-store'});
        const instance = /globalThis\.OneLabLocalWorkspace = "([a-f0-9]{48})";/.exec(await response.text())?.[1];
        if (!instance) return 0;
        const saved = await fetch('/_local/product-radar?action=cards', {
          method: 'POST', credentials: 'same-origin',
          headers: {'content-type':'application/json', 'x-onelab-workspace-instance':instance},
          body: JSON.stringify({source, adapter: 'chrome_manual', parserVersion, stats, rows})
        });
        if (!saved.ok) return 0;
        document.dispatchEvent(new Event('onelab-product-cards'));
        const body = await saved.json();
        return body.accepted ?? body.count ?? 0;
      }
    });
    if (!count) return badge('!', 'Mở lại phiên Discovery trên máy rồi thử lại');
    await badge(String(count), 'Đã lưu ' + count + ' kết quả vào Radar sản phẩm');
    await chrome.tabs.update(receiver.id, {active: true});
  } catch {
    await badge('!', 'Chưa lưu được kết quả. Kiểm tra trang TikTok và OneLab.');
  }
}

chrome.action.onClicked.addListener(tab => {
  void openSocialTab(tab).catch(() => console.error('Không mở được OneLab.'));
});

// --- D02: Optional one-click sequential Chrome runner (never touches unrelated user tabs) ---
let activeRun = null;
let abortFlag = false;

async function saveState(state) {
  if (!chrome.storage?.local) return;
  if (state) await chrome.storage.local.set({[STORAGE_KEY]: state});
  else await chrome.storage.local.remove(STORAGE_KEY);
}

async function loadState() {
  if (!chrome.storage?.local) return null;
  const data = await chrome.storage.local.get(STORAGE_KEY);
  return data?.[STORAGE_KEY] ?? null;
}

async function notifyOrigin(originTabId, progress, refresh = false) {
  try {
    await chrome.tabs.sendMessage(originTabId, {type: 'radar-chrome-progress', progress, refresh});
  } catch { /* Discovery tab may have closed. */ }
}

async function proxyPost(originTabId, action, body) {
  try {
    return await chrome.tabs.sendMessage(originTabId, {type: 'radar-proxy-post', action, body});
  } catch {
    return {ok: false, status: 0, data: {error: 'discovery_tab_lost'}};
  }
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function stopActiveRun(reason, {closeWorkerTab = false} = {}) {
  abortFlag = true;
  const current = activeRun || await loadState();
  activeRun = null;
  await saveState(null);
  if (!current) return {state: 'cancelled', reason};
  await proxyPost(current.originTabId, 'chrome-finish', {
    runId: current.runId,
    sessionId: current.sessionId,
    status: reason === 'completed' ? 'completed' : 'cancelled',
    reason
  });
  if (closeWorkerTab && current.workerTabId) {
    try {
      const t = await chrome.tabs.get(current.workerTabId);
      if (t?.url && isAllowedJobUrl(t.url, current.currentSource || 'shop')) {
        await chrome.tabs.remove(current.workerTabId);
      }
    } catch { /* Never touch or fail if tab already gone. */ }
  }
  await notifyOrigin(current.originTabId, {state: reason === 'completed' ? 'completed' : 'cancelled', reason}, true);
  return {state: reason === 'completed' ? 'completed' : 'cancelled', reason};
}

async function waitForTabLoad(tabId, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (abortFlag || !activeRun) return false;
    try {
      const tab = await chrome.tabs.get(tabId);
      if (tab.status === 'complete') return true;
    } catch {
      return false;
    }
    await delay(250);
  }
  return true;
}

async function inspectWorkerTab(tabId, job) {
  const deadline = Date.now() + 12000;
  let verifyDeadline = null;
  let lastSig = null;
  let lastExtracted = null;

  while (Date.now() < (verifyDeadline || deadline)) {
    if (abortFlag || !activeRun) return {status: 'cancelled', reason: 'cancelled', rows: []};
    const stillGranted = await chrome.permissions.contains({origins: optionalOrigins});
    if (!stillGranted) return {status: 'blocked', reason: 'permission_revoked', rows: []};

    let tab;
    try {
      tab = await chrome.tabs.get(tabId);
    } catch {
      return {status: 'cancelled', reason: 'tab_closed', rows: []};
    }
    const finalUrl = tab.url || '';
    if (!isAllowedJobUrl(finalUrl, job.source)) {
      return {status: 'cancelled', reason: 'user_navigated', finalUrl, rows: []};
    }

    const [{result: probe}] = await chrome.scripting.executeScript({
      target: {tabId},
      func: markers => {
        const text = (document.body?.innerText || '').toLowerCase();
        const title = (document.title || '').toLowerCase();
        const verify = markers.some(m => text.includes(m)) || title === 'security check';
        const empty = text.includes('no results found') || text.includes('no products found');
        return {verify, empty};
      },
      args: [VERIFY_MARKERS]
    }).catch(() => [{result: null}]);

    if (!probe) return {status: 'failed', reason: 'script_unavailable', finalUrl, rows: []};
    if (probe.verify) {
      if (!verifyDeadline) {
        verifyDeadline = Date.now() + 120000;
        await proxyPost(activeRun.originTabId, 'chrome-report', {
          runId: activeRun.runId, sessionId: activeRun.sessionId, jobId: job.jobId, status: 'waiting_verify'
        });
        await notifyOrigin(activeRun.originTabId, {
          state: 'waiting_verify', source: job.source, sector: job.sector, reason: 'verify_required'
        });
        try { await chrome.tabs.update(tabId, {active: true}); } catch { /* ignore */ }
      }
      await delay(750);
      continue;
    }

    const [{result: extracted}] = await chrome.scripting.executeScript({
      target: {tabId},
      files: ['read-cards.js']
    }).catch(() => [{result: null}]);

    const rows = Array.isArray(extracted) ? extracted : extracted?.rows || [];
    const stats = Array.isArray(extracted) ? {} : extracted?.stats || {};
    const parserVersion = Array.isArray(extracted) ? 'legacy/1.3.0' : extracted?.parserVersion || 'radar-cards/2.0.0';

    if (rows.length > 0) {
      const sig = JSON.stringify(rows.map(r => [r.id, r.counter, r.price]));
      if (sig === lastSig) {
        return {status: 'saved', reason: null, finalUrl, parserVersion, stats, rows};
      }
      lastSig = sig;
      lastExtracted = {finalUrl, parserVersion, stats, rows};
      await delay(650);
      continue;
    }
    if (probe.empty) {
      return {status: 'empty', reason: 'explicit_empty', finalUrl, parserVersion, stats, rows: []};
    }
    await delay(650);
  }

  if (lastExtracted) {
    return {status: 'saved', reason: null, ...lastExtracted};
  }
  return {
    status: verifyDeadline ? 'blocked' : 'failed',
    reason: verifyDeadline ? 'verify_required' : 'dom_changed',
    rows: []
  };
}

async function runChromeLoop() {
  while (activeRun && !abortFlag) {
    const next = await proxyPost(activeRun.originTabId, 'chrome-next', {
      runId: activeRun.runId,
      sessionId: activeRun.sessionId
    });
    if (!next?.ok) {
      await stopActiveRun(next?.data?.error || 'session_error', {closeWorkerTab: true});
      return;
    }
    if (next.data.done || !next.data.job) {
      await stopActiveRun('completed', {closeWorkerTab: true});
      return;
    }
    const job = next.data.job;
    if (!isAllowedJobUrl(job.url, job.source)) {
      await proxyPost(activeRun.originTabId, 'chrome-report', {
        runId: activeRun.runId, sessionId: activeRun.sessionId, jobId: job.jobId,
        status: 'failed', reason: 'invalid_host', rows: []
      });
      continue;
    }
    activeRun.currentJobId = job.jobId;
    activeRun.currentSource = job.source;
    activeRun.expectedUrl = job.url;
    await saveState(activeRun);
    await notifyOrigin(activeRun.originTabId, {
      state: 'running', source: job.source, sector: job.sector, jobId: job.jobId
    });

    try {
      await chrome.tabs.update(activeRun.workerTabId, {url: job.url});
    } catch {
      await stopActiveRun('tab_closed', {closeWorkerTab: false});
      return;
    }
    const loaded = await waitForTabLoad(activeRun.workerTabId);
    if (!loaded || abortFlag || !activeRun) return;

    const outcome = await inspectWorkerTab(activeRun.workerTabId, job);
    if (outcome.reason === 'user_navigated' || outcome.reason === 'tab_closed' || outcome.reason === 'permission_revoked') {
      // Never close the tab if the user navigated away — release control cleanly!
      await stopActiveRun(outcome.reason, {closeWorkerTab: false});
      return;
    }
    if (abortFlag || !activeRun) return;

    const reported = await proxyPost(activeRun.originTabId, 'chrome-report', {
      runId: activeRun.runId,
      sessionId: activeRun.sessionId,
      jobId: job.jobId,
      batchSeq: 0,
      status: outcome.status,
      reason: outcome.reason,
      finalUrl: outcome.finalUrl || job.url,
      parserVersion: outcome.parserVersion,
      stats: outcome.stats,
      rows: outcome.rows || []
    });
    if (!reported?.ok) {
      await stopActiveRun(reported?.data?.error || 'report_rejected', {closeWorkerTab: true});
      return;
    }
    await notifyOrigin(activeRun.originTabId, {
      state: 'running', source: job.source, sector: job.sector,
      accepted: reported.data.accepted ?? 0, remaining: reported.data.remaining ?? 0
    }, true);
  }
}

if (chrome.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const senderTab = sender?.tab;
    if (message?.type === 'radar-chrome-status') {
      void (async () => {
        const hasPermissions = chrome.permissions ? await chrome.permissions.contains({origins: optionalOrigins}) : false;
        const stored = activeRun || await loadState();
        sendResponse({hasPermissions, active: Boolean(stored)});
      })();
      return true;
    }
    if (message?.type === 'radar-chrome-open-options') {
      if (chrome.runtime.openOptionsPage) chrome.runtime.openOptionsPage();
      sendResponse({ok: true});
      return;
    }
    if (message?.type === 'radar-chrome-cancel') {
      void stopActiveRun('cancelled', {closeWorkerTab: true}).then(sendResponse);
      return true;
    }
    if (message?.type === 'radar-chrome-start') {
      void (async () => {
        if (!senderTab?.id || !senderTab.url) return sendResponse({state: 'failed', reason: 'invalid_origin'});
        let tabUrl;
        try { tabUrl = new URL(senderTab.url); } catch { return sendResponse({state: 'failed', reason: 'invalid_origin'}); }
        if (tabUrl.hostname !== '127.0.0.1' || tabUrl.pathname !== '/discovery.html') {
          return sendResponse({state: 'failed', reason: 'origin_rejected'});
        }
        const hasPermissions = chrome.permissions ? await chrome.permissions.contains({origins: optionalOrigins}) : false;
        if (!hasPermissions) {
          return sendResponse({state: 'blocked', reason: 'extension_permission_required'});
        }
        if (activeRun) return sendResponse({state: 'blocked', reason: 'already_running'});
        const started = await proxyPost(senderTab.id, 'chrome-start', {
          sources: message.sources,
          sectors: message.sectors
        });
        if (!started?.ok) {
          return sendResponse({state: 'blocked', reason: started?.data?.error || 'start_rejected'});
        }
        const workerTab = await chrome.tabs.create({
          windowId: senderTab.windowId,
          url: 'about:blank',
          active: false
        });
        abortFlag = false;
        activeRun = {
          runId: started.data.runId,
          sessionId: started.data.sessionId,
          originTabId: senderTab.id,
          originWindowId: senderTab.windowId,
          workerTabId: workerTab.id,
          currentJobId: null,
          currentSource: null,
          expectedUrl: null
        };
        await saveState(activeRun);
        sendResponse({state: 'running', runId: activeRun.runId, totalJobs: started.data.totalJobs});
        void runChromeLoop();
      })();
      return true;
    }
  });
}

if (chrome.tabs?.onRemoved) {
  chrome.tabs.onRemoved.addListener(tabId => {
    if (!activeRun) return;
    if (tabId === activeRun.workerTabId) {
      void stopActiveRun('tab_closed', {closeWorkerTab: false});
    } else if (tabId === activeRun.originTabId) {
      void stopActiveRun('discovery_closed', {closeWorkerTab: true});
    }
  });
}

if (chrome.tabs?.onUpdated) {
  chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (!activeRun || tabId !== activeRun.workerTabId || !changeInfo.url) return;
    if (changeInfo.url === 'about:blank') return;
    if (activeRun.currentSource && !isAllowedJobUrl(changeInfo.url, activeRun.currentSource)) {
      // User manually navigated the worker tab elsewhere — release control cleanly without closing!
      void stopActiveRun('user_navigated', {closeWorkerTab: false});
    }
  });
}

if (chrome.permissions?.onRemoved) {
  chrome.permissions.onRemoved.addListener(() => {
    if (activeRun) void stopActiveRun('permission_revoked', {closeWorkerTab: false});
  });
}

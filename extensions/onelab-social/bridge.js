'use strict';

// Strict local Discovery bridge. Never writes workspace tokens or card data into page DOM.
if (location.hostname === '127.0.0.1' && location.pathname === '/discovery.html') {
  const emit = (name, detail) => {
    document.dispatchEvent(new CustomEvent(name, {detail}));
  };

  async function readWorkspaceInstance() {
    const res = await fetch('/workspace-instance.js', {cache: 'no-store', credentials: 'same-origin'});
    if (!res.ok) return null;
    const text = await res.text();
    return /globalThis\.OneLabLocalWorkspace = "([a-f0-9]{48})";/.exec(text)?.[1] ?? null;
  }

  async function localRadarPost(action, body) {
    if (!['chrome-start', 'chrome-next', 'chrome-report', 'chrome-finish'].includes(action)) {
      return {ok: false, status: 400, data: {error: 'invalid_action'}};
    }
    const instance = await readWorkspaceInstance();
    if (!instance) return {ok: false, status: 412, data: {error: 'workspace_instance_missing'}};
    const res = await fetch('/_local/product-radar?action=' + encodeURIComponent(action), {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'content-type': 'application/json',
        'x-onelab-workspace-instance': instance
      },
      body: JSON.stringify(body || {})
    });
    let data = {};
    try { data = await res.json(); } catch { /* empty */ }
    return {ok: res.ok, status: res.status, data};
  }

  document.addEventListener('onelab-radar-chrome-start', async event => {
    const detail = event?.detail || {};
    try {
      const reply = await chrome.runtime.sendMessage({
        type: 'radar-chrome-start',
        sources: Array.isArray(detail.sources) ? detail.sources : ['shop', 'tiktok'],
        sectors: Array.isArray(detail.sectors) ? detail.sectors : undefined
      });
      emit('onelab-radar-chrome-update', reply || {state: 'failed', reason: 'no_response'});
    } catch {
      emit('onelab-radar-chrome-update', {state: 'failed', reason: 'extension_unavailable'});
    }
  });

  document.addEventListener('onelab-radar-chrome-cancel', async () => {
    try {
      const reply = await chrome.runtime.sendMessage({type: 'radar-chrome-cancel'});
      emit('onelab-radar-chrome-update', reply || {state: 'cancelled'});
    } catch {
      emit('onelab-radar-chrome-update', {state: 'cancelled'});
    }
  });

  document.addEventListener('onelab-radar-chrome-permissions', async () => {
    try {
      await chrome.runtime.sendMessage({type: 'radar-chrome-open-options'});
    } catch { /* ignore */ }
  });

  document.addEventListener('onelab-radar-chrome-ping', async () => {
    try {
      const reply = await chrome.runtime.sendMessage({type: 'radar-chrome-status'});
      emit('onelab-social-ready', {
        available: true,
        version: '1.4.0',
        hasOptionalHostPermissions: Boolean(reply?.hasPermissions),
        active: Boolean(reply?.active)
      });
    } catch {
      emit('onelab-social-ready', {available: false});
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id) return;
    if (message?.type === 'radar-proxy-post') {
      void localRadarPost(message.action, message.body)
        .then(sendResponse)
        .catch(() => sendResponse({ok: false, status: 500, data: {error: 'bridge_error'}}));
      return true;
    }
    if (message?.type === 'radar-chrome-progress') {
      emit('onelab-radar-chrome-update', message.progress || {});
      if (message.refresh) document.dispatchEvent(new Event('onelab-product-cards'));
    }
  });

  // Announce presence cleanly on load without leaking any token.
  void chrome.runtime.sendMessage({type: 'radar-chrome-status'}).then(reply => {
    emit('onelab-social-ready', {
      available: true,
      version: '1.4.0',
      hasOptionalHostPermissions: Boolean(reply?.hasPermissions),
      active: Boolean(reply?.active)
    });
  }).catch(() => {});
}

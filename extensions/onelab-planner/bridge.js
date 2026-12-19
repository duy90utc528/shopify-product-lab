'use strict';
if (location.origin === 'http://127.0.0.1:4174' && ['/', '/index.html'].includes(location.pathname)) {
  const status = value => document.dispatchEvent(new CustomEvent('onelab-planner-connect-status', {detail: value}));
  document.addEventListener('onelab-planner-connect', async () => {
    try {
      const result = await chrome.runtime.sendMessage({type: 'start'});
      status(result?.status ?? 'failed');
    } catch { status('failed'); }
  });
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender.id !== chrome.runtime.id) return;
    if (message?.type === 'status') {
      status(message.status);
      return;
    }
    if (message?.type !== 'install') return;
    (async () => {
      try {
        const script = await fetch('/workspace-instance.js', {cache: 'no-store'});
        const instance = /globalThis\.OneLabLocalWorkspace = "([a-f0-9]{48})";/.exec(await script.text())?.[1];
        if (!script.ok || !instance) throw Error();
        const response = await fetch('/_local/planner/install', {
          method: 'POST', credentials: 'same-origin',
          headers: {'content-type': 'application/octet-stream', 'x-onelab-workspace-instance': instance},
          body: JSON.stringify(message.capture)
        });
        status(response.ok ? 'installed' : 'retry');
        reply({ok: response.ok});
      } catch { status('failed'); reply({ok: false}); }
    })();
    return true;
  });
}

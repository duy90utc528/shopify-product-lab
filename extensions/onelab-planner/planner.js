'use strict';

const plannerHome = '/aw/keywordplanner/home';
const sampleKeyword = 'desk organizer';
const discoverLabel = /^(discover new keywords|khám phá (các )?từ khóa mới)$/i;
const resultsLabel = /^(get results|nhận kết quả|xem kết quả)$/i;
const keywordLabel = /^(keywords?|enter keywords?|add keywords?|enter products or services closely related to your business|từ khóa|nhập từ khóa|thêm từ khóa)$/i;
const controls = 'button, [role="button"], material-button, a';
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const isHome = () => location.pathname.replace(/\/$/, '') === plannerHome;
const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible';
const enabled = element => !element.closest('[disabled], [aria-disabled="true"], [inert]');
const label = element => (element.getAttribute('aria-label') || element.textContent).trim().replace(/\s+/g, ' ');
const find = (root, selector, match) => [...root.querySelectorAll(selector)].find(el => visible(el) && match(el));

function keywordInput(results) {
  const form = results.closest('[role="dialog"], dialog, form') || document;
  return find(form, 'input:not([type]), input[type="text"], input[type="search"], textarea', input => {
    const description = [input.getAttribute('aria-label'), input.placeholder, ...(Array.from(input.labels || [], label))]
      .filter(Boolean);
    return !input.readOnly && enabled(input) &&
      description.some(text => keywordLabel.test(text.trim()) || /^(try|thử)\s+/i.test(text.trim()));
  });
}

async function connectPlanner() {
  const task = await chrome.runtime.sendMessage({type: 'planner-task'});
  if (!task?.until || task.submitted) return;

  let readyUntil, opened = false;
  while (Date.now() < task.until) {
    if (location.pathname === '/aw/overview') {
      const permission = await chrome.runtime.sendMessage({type: 'planner-open'});
      if (permission?.ok && location.pathname === '/aw/overview') {
        const next = new URL(location.href);
        next.pathname = plannerHome;
        next.searchParams.set('hl', 'en');
        location.assign(next);
      }
      return;
    }
    if (isHome()) {
      readyUntil ??= Date.now() + 30000;
      if (Date.now() >= readyUntil) {
        await chrome.runtime.sendMessage({type: 'planner-manual'});
        return;
      }
      const results = find(document, controls, el => resultsLabel.test(label(el)));
      if (results) {
        const input = keywordInput(results);
        if (input && !input.value && !enabled(results)) {
          await submitKeyword(input, task.until);
          return;
        }
      } else if (!opened) {
        const discover = find(document, controls + ', h2, h3, [role="heading"]', el => discoverLabel.test(label(el))) ||
          find(document, 'material-card span, material-card div', el => discoverLabel.test(label(el)));
        if (discover && enabled(discover)) {
          opened = true;
          discover.click();
        }
      }
    }
    await delay(400);
  }
}

async function submitKeyword(input, until) {
  input.focus();
  const prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, sampleKeyword);
  input.dispatchEvent(new InputEvent('input', {bubbles: true, data: sampleKeyword, inputType: 'insertText'}));
  await delay(600);

  let committed = false;
  const deadline = Math.min(until, Date.now() + 5000);
  while (isHome() && Date.now() < deadline) {
    const results = find(document, controls, el => resultsLabel.test(label(el)) && enabled(el));
    if (results) {
      const permitted = await chrome.runtime.sendMessage({type: 'planner-submit'});
      if (permitted?.ok && isHome() && results.isConnected && enabled(results)) results.click();
      return;
    }
    if (!committed && input.isConnected && input.value === sampleKeyword) {
      committed = true;
      input.dispatchEvent(new KeyboardEvent('keydown', {bubbles: true, cancelable: true,
        key: 'Enter', code: 'Enter', keyCode: 13, which: 13}));
    }
    await delay(250);
  }
  if (isHome()) await chrome.runtime.sendMessage({type: 'planner-manual'});
}

void connectPlanner().catch(() => {});

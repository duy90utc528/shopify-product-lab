'use strict';

const ORIGINS = ['https://shop.tiktok.com/*', 'https://www.tiktok.com/*'];
const statusEl = document.getElementById('status');
const grantBtn = document.getElementById('grant');
const revokeBtn = document.getElementById('revoke');

async function refresh() {
  const granted = await chrome.permissions.contains({origins: ORIGINS});
  statusEl.textContent = granted
    ? 'Đã cấp quyền tùy chọn cho shop.tiktok.com và www.tiktok.com.'
    : 'Chưa cấp quyền tùy chọn. Chế độ bấm biểu tượng trên từng tab (activeTab) vẫn hoạt động bình thường.';
  grantBtn.disabled = granted;
  revokeBtn.disabled = !granted;
}

grantBtn.addEventListener('click', async () => {
  const granted = await chrome.permissions.request({origins: ORIGINS});
  statusEl.textContent = granted
    ? 'Đã cấp quyền tùy chọn.'
    : 'Người dùng chưa đồng ý cấp quyền.';
  await refresh();
});

revokeBtn.addEventListener('click', async () => {
  await chrome.permissions.remove({origins: ORIGINS});
  await refresh();
});

void refresh();

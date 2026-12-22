// Optional adapter for tool-exported public web search text. Never executed or
// trusted as instructions. A result timestamp may refer to a comment, not the OP.
export function parseSearchPages(pages) {
  if (!Array.isArray(pages) || pages.length > 10 || pages.some(p => typeof p !== 'string' || p.length > 150000)) {
    throw Error('invalid_search_pages');
  }
  const rows = [];
  let restricted = false;
  for (const page of pages) {
    if (/^Blocked by robots|^Access denied/i.test(page.trim())) {
      restricted = true;
      continue;
    }
    for (const block of page.split(/^-{20,}\s*$/m)) {
      const m = block.match(/^([^\n]{0,500}) \((https:\/\/[^\n]{1,1800})\)\s*\n【[^\n]+?】/m);
      if (!m) continue;
      const url = m[2];
      const title = m[1].trim() || url.match(/projects\/[^/]+\/([^/]+)/)?.[1]?.replaceAll('-', ' ') || '';
      const snippet = block.match(/Source query: .*?; (.*)/)?.[1] || '';
      const stamp = block.match(/\[[A-Za-z]+ ([A-Za-z]+ \d{1,2} \d{4})\]/);
      const timestamp = stamp ? Date.parse(stamp[1] + ' UTC') : NaN;
      const date = Number.isFinite(timestamp) ? new Date(timestamp).toISOString().slice(0,10) : null;
      const fragment = stamp ? block.slice(stamp.index).split(/\[\+\d+ votes?\]/)[1]?.split(/\n\s*\[[A-Z]/)[0] || '' : '';
      const text = (snippet + ' ' + fragment).replace(/SHARED URL/g, '').replace(/https?:\/\/\S+/g, ' ')
        .replace(/\s+/g, ' ').trim().slice(0,480);
      rows.push({title, url, text, date});
      if (rows.length >= 80) break;
    }
    if (rows.length >= 80) break;
  }
  const empty = pages.length > 0 && pages.every(page => /^Empty search results/i.test(page.trim()));
  return { rows, status: rows.length ? 'ok' : restricted ? 'restricted' : empty ? 'empty' : 'unavailable' };
}

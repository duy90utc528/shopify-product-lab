import { createReadStream, mkdtempSync, rmSync, rmdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';

export async function downloadLocalBackup(req, res, url, origin, db, directory, matchingWorkspace) {
  const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };
  if (req.method !== 'POST') {
    res.writeHead(405, { ...headers, Allow: 'POST' }).end();
    return;
  }
  if (req.headers.origin !== origin || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) {
    res.writeHead(403, headers).end();
    return;
  }
  if (url.search) {
    res.writeHead(400, headers).end();
    return;
  }
  if (!matchingWorkspace) {
    res.writeHead(412, headers).end();
    return;
  }
  let staging;
  try {
    staging = mkdtempSync(join(directory, '.backup-'));
    const file = join(staging, 'workspace.sqlite');
    db.snapshot(file);
    const stamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-') + 'Z';
    res.writeHead(200, { ...headers, 'Content-Type': 'application/octet-stream', 'Content-Length': statSync(file).size,
      'Content-Disposition': `attachment; filename="onelab-workspace-${stamp}.sqlite"` });
    await pipeline(createReadStream(file), res);
  } catch {
    if (res.destroyed) return;
    if (res.headersSent) res.destroy();
    else res.writeHead(503, headers).end();
  } finally {
    if (staging) {
      try {
        rmSync(join(staging, 'workspace.sqlite'), { force: true });
        rmSync(join(staging, 'workspace.sqlite-journal'), { force: true });
        rmdirSync(staging);
      } catch { /* Leave only the uniquely named staging folder if Windows holds a file open. */ }
    }
  }
}

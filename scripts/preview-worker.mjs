// Local-only QA. Not imported by the build, never packaged in the Worker.
// Browser and storage both use synthetic data. State ends with this process.
import { createServer } from 'node:http';
import { compileWorker } from './build-worker.mjs';
import { localD1 } from './local-d1.mjs';

const flag=process.argv.indexOf('--port');
const port = Number((flag>=0?process.argv[flag+1]:process.argv[2]) || process.env.PORT || 4173);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid port');
const address = '127.0.0.1:' + port;
const origin = 'http://' + address;
const source = Buffer.from(compileWorker()).toString('base64');
const { default: worker } = await import('data:text/javascript;base64,' + source);
const DB = localD1();
const server = createServer(async (req, res) => {
  try {
    if (req.headers.host !== address || !req.url.startsWith('/') || req.url.startsWith('//')) {
      res.writeHead(403).end();
      return;
    }
    const headers = new Headers(req.headers);
    headers.set('oai-authenticated-user-id', 'synthetic-local-preview');
    const init = { method: req.method, headers };
    if (['PUT', 'POST'].includes(req.method)) Object.assign(init, { body: req, duplex: 'half' });
    const request = new Request(origin + req.url, init);
    const response = await worker.fetch(request, { DB });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(400).end();
  }
});
server.on('close', () => DB.close());
server.listen(port, '127.0.0.1', () => console.log(origin + ' • local QA only • volatile SQLite'));

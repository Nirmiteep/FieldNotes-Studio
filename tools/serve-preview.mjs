import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import site from '../dist/server/index.js';

const port = Number(process.env.PORT ?? 4173);
const host = '127.0.0.1';

createServer(async (incoming, outgoing) => {
  try {
    const headers = new Headers(incoming.headers);
    // Local preview does not accept identity headers from the browser.
    for (const name of ['id', 'full-name', 'full-name-encoding', 'email']) {
      headers.delete('oai-authenticated-user-' + name);
    }
    const url = new URL(incoming.url ?? '/', `http://${host}:${port}`);
    const response = await site.fetch(new Request(url, {method: incoming.method, headers}));
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch (error) {
    console.error(error);
    if (outgoing.headersSent) outgoing.destroy();
    else {
      outgoing.writeHead(500, {'content-type': 'text/plain; charset=utf-8'});
      outgoing.end('Could not serve this preview.');
    }
  }
}).listen(port, host, () => {
  console.log(`Open http://${host}:${port}/#dashboard`);
});

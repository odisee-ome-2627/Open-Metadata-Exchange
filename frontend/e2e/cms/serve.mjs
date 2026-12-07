import { readFileSync } from 'node:fs';
import http from 'node:http';

const PORT = Number(process.env.E2E_PORT ?? 4102);
const NODE_URL = process.env.E2E_NODE_URL ?? 'http://localhost:4100/static/';
const NODE_ORIGIN = new URL(NODE_URL).origin;

// A strict CSP, as a careful library sets it: only the node may run scripts, add styles and be called
const CSP = [
  "default-src 'none'",
  `script-src ${NODE_ORIGIN}`,
  `style-src ${NODE_ORIGIN} 'nonce-e2e'`,
  `connect-src ${NODE_ORIGIN}`,
  `img-src ${NODE_ORIGIN} data: https:`,
].join('; ');

const page = readFileSync(new URL('./page.html', import.meta.url), 'utf8').replace('__NODE_URL__', NODE_URL);

http
  .createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    // Every path of the OME page shows the same page, as a CMS route like /library/ome/** does
    if (pathname !== '/library/ome' && !pathname.startsWith('/library/ome/')) {
      response.writeHead(404);
      response.end();
      return;
    }
    response.writeHead(200, { 'Content-Type': 'text/html', 'Content-Security-Policy': CSP });
    response.end(page);
  })
  .listen(PORT, () => console.log(`CMS page on http://localhost:${PORT}/library/ome`));

import { createReadStream, existsSync, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const PORT = Number(process.env.E2E_PORT ?? 4100);
const BUILD_DIR = path.resolve(process.env.E2E_BUILD_DIR ?? 'build');
const PUBLIC_PATH = '/static/';
// Only set while recording the fixtures: then /api/ goes to a running node.
const API_URL = process.env.E2E_API_URL;

if (!existsSync(path.join(BUILD_DIR, 'index.html'))) {
  console.error(`No build in ${BUILD_DIR}: run npm run build:prod first.`);
  process.exit(1);
}

const CONTENT_TYPES = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

function sendFile(response, file) {
  response.writeHead(200, {
    'Content-Type': CONTENT_TYPES[path.extname(file)] ?? 'application/octet-stream',
  });
  createReadStream(file).pipe(response);
}

function buildFile(urlPath) {
  const file = path.join(BUILD_DIR, urlPath.slice(PUBLIC_PATH.length));
  const insideBuild = file.startsWith(BUILD_DIR + path.sep);
  return insideBuild && existsSync(file) && statSync(file).isFile() ? file : null;
}

function proxyToApi(request, response) {
  const target = new URL(request.url, API_URL);
  const upstream = http.request(
    target,
    { method: request.method, headers: { ...request.headers, host: target.host } },
    (apiResponse) => {
      response.writeHead(apiResponse.statusCode, apiResponse.headers);
      apiResponse.pipe(response);
    },
  );
  upstream.on('error', (error) => {
    console.error(`The node at ${API_URL} did not answer ${request.url}: ${error.message}`);
    response.writeHead(502);
    response.end();
  });
  request.pipe(upstream);
}

http
  .createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    if (pathname.startsWith('/api/')) {
      if (API_URL) {
        proxyToApi(request, response);
        return;
      }
      response.writeHead(404);
      response.end();
      return;
    }
    if (!pathname.startsWith(PUBLIC_PATH)) {
      sendFile(response, path.join(BUILD_DIR, 'index.html'));
      return;
    }
    const file = buildFile(pathname);
    if (file) {
      sendFile(response, file);
      return;
    }
    response.writeHead(404);
    response.end();
  })
  .listen(PORT, () => console.log(`e2e server on http://localhost:${PORT}`));

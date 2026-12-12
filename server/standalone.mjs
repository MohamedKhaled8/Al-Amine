import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createApiMiddleware } from './api.mjs';
import { loadEnvFile, readConfig } from './config.mjs';
import { createAuthService } from './service.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadEnvFile(root);

const port = Number(process.env.PORT) || 8787;
// Links inside verification / reset emails must point at the URL this server is
// actually serving when no explicit origin was configured.
if (!process.env.AUTH_APP_ORIGIN && !process.env.VITE_APP_ORIGIN) {
  process.env.AUTH_APP_ORIGIN = `http://localhost:${port}`;
}

const config = readConfig(root);
const { service } = await createAuthService({ root, config });
const api = createApiMiddleware({ service, config });

const distDir = path.join(root, 'dist');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function serveStatic(req, res) {
  if (!fs.existsSync(distDir)) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('The production build is missing. Run `npm run build` first.');
    return;
  }
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';
  const target = path.resolve(distDir, `.${pathname}`);
  const safe = target === distDir || target.startsWith(distDir + path.sep);
  const file = safe && fs.existsSync(target) && fs.statSync(target).isFile()
    ? target
    : path.join(distDir, 'index.html');
  const ext = path.extname(file).toLowerCase();
  res.statusCode = 200;
  res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (ext === '.html') res.setHeader('Cache-Control', 'no-cache');
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer((req, res) => {
  if (String(req.url || '').startsWith('/api/')) {
    Promise.resolve(api(req, res)).catch((error) => {
      console.error('[alamin-auth] fatal request error', error);
      if (!res.headersSent) res.statusCode = 500;
      res.end('Internal Server Error');
    });
    return;
  }
  serveStatic(req, res);
});

server.listen(port, process.env.HOST || '127.0.0.1', () => {
  console.info(`[alamin] portal + auth API listening on http://localhost:${port}`);
});

const shutdown = () => {
  server.close(() => process.exit(0));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

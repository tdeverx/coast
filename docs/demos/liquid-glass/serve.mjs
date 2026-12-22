import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { build } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const host = process.env.COAST_MATERIAL_HOST ?? '127.0.0.1';
const port = Number(process.env.COAST_MATERIAL_PORT ?? 4360);
const entry = 'docs/demos/liquid-glass/index.html';
const result = await build({
  root, base: '/', configFile: false, publicDir: false, worker: { format: 'es' }, plugins: [svelte({ configFile: false })],
  build: { target: 'es2023', write: false, rollupOptions: { input: ['./index.html', './parity/index.html'].map((file) => fileURLToPath(new URL(file, import.meta.url))) } },
});
const files = new Map(result.output.map((item) => ['/' + item.fileName, item.type === 'chunk' ? item.code : item.source]));
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png' };
createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
  const [path, query] = (req.url ?? '/').split('?', 2);
  if (path === '/') return res.writeHead(302, { Location: '/' + entry + (query ? '?' + query : '') }).end();
  const payload = files.get(path);
  if (payload === undefined) return res.writeHead(404).end();
  res.writeHead(200, {
    'Content-Type': types[path.split('.').at(-1)] ?? 'application/octet-stream',
    'Cache-Control': 'no-cache',
    'Content-Security-Policy': "default-src 'self'; worker-src 'self' blob:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
  });
  res.end(req.method === 'HEAD' ? undefined : payload);
}).listen(port, host, () => console.log(`Liquid glass material: http://${host}:${port}/${entry}`));

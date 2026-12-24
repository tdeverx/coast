// NODE_PATH=$(npm root -g) node make-art.mjs   draws art/<id>.webp (wide) and art/<id>-s.webp (cover)
import { createRequire } from 'node:module'; import { writeFileSync, mkdirSync } from 'node:fs'; import { shader } from './scenes.mjs';
const { chromium } = createRequire(process.env.NODE_PATH + '/')('playwright');
const { universes, idOf } = await import('./library.mjs');
const rgb = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255), only = process.argv[2]?.split(',');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const page = await browser.newPage(); await page.setContent('x');
await page.evaluate(shader => {
  const v = document.createElement('canvas'), g = v.getContext('webgl', { preserveDrawingBuffer: true }), p = g.createProgram();
  for (const [t, s] of [[g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'], [g.FRAGMENT_SHADER, shader]]) { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); g.attachShader(p, o); }
  g.linkProgram(p); g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  const u = k => g.getUniformLocation(p, k);
  window.draw = (w, hh, q, a) => { v.width = w; v.height = hh; g.viewport(0, 0, w, hh); g.uniform2f(u('R'), w, hh); g.uniform1i(u('S'), a.scene); for (const k of 'EGP') g.uniform1f(u(k), a[k]); for (const k of 'ABCK') g.uniform3fv(u(k), a[k]); g.drawArrays(g.TRIANGLES, 0, 3); return v.toDataURL('image/webp', q); };
}, shader);
mkdirSync('art', { recursive: true }); let bytes = 0, count = 0;
for (const un of universes) for (const [i, t] of un.titles.entries()) {
  const id = idOf(un, t); if (only && !only.includes(String(id))) continue;
  const [A, B, C, K] = t.colours.map(rgb), a = { scene: t.scene, E: (i * .37 + .11) % 5, G: t.crowd, P: t.cape ? 1 : 0, A, B, C, K };
  for (const [end, w, h, q] of [['', 1200, 750, .74], ['-s', 220, 330, .76]]) { const b = Buffer.from((await page.evaluate(([w, h, q, a]) => draw(w, h, q, a), [w, h, q, a])).split(',')[1], 'base64'); writeFileSync(`art/${id}${end}.webp`, b); bytes += b.length; } count++;
}
console.log(count, 'titles', (bytes / 1e6).toFixed(1), 'MB'); await browser.close();

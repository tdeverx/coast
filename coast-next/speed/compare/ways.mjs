// What the glass costs a computer, taken apart: one build of For You that leaves out one thing at a time, timed in turns.
//   bun --bun coast-next/speed/compare/ways.mjs <folder>
// Any web server can show the folder. Nothing here ships, and most of these ways don't look right on purpose.
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import base from '../../vite.config.mjs';

const here = import.meta.dirname, out = resolve(process.argv[2] ?? join(here, '../../.speed/ways'));
const swap = (code, from, to) => {
  if (code.split(from).length !== 2) throw new Error(`ways: this is no longer in the glass once, so it cannot be left out: ${from}`);
  return code.replace(from, to);
};
const parts = [
  ['for-you/main.ts', (code) => `import ${JSON.stringify(join(here, 'way.ts'))};\nimport ${JSON.stringify(join(here, 'probe.ts'))};\n${code}`],
  ['effects/device.ts', (code) => swap(code, 'export const MOST = 2;', 'export const MOST = 0;')],
  ['ios/detect.ts', (code) => swap(code, 'return typeof navigator !== "undefined" && /\\bGecko', 'return WAY === "element" || typeof navigator !== "undefined" && /\\bGecko')],
  ['render/direct.ts', (code) => {
    code = swap(code, 'const metrics = renderer.render(frame);', `
      if (WAY === 'start') { FREE.on = true; meter(); FREE.on = false; }
      const metrics = WAY === 'nodraw' || WAY === 'off' ? { redrawn: 0, held: 0, surfaces: 0 } : renderer.render(frame);
      if (metrics.surfaces) (globalThis as any).speedPicture?.();`);
    return swap(code, '      showPictures(renderer.takePictures(), canvases);', "      if (WAY === 'nocopy') for (const { bitmap } of renderer.takePictures()) bitmap.close(); else showPictures(renderer.takePictures(), canvases);");
  }],
  ['render/measure.ts', (code) => {
    code = swap(code, 'if (this.aside?.ready &&', "if (WAY !== 'start' && this.aside?.ready &&");
    code = swap(code, 'if (!free &&', "if (!FREE.on && !free &&");
    return swap(code, '    this.sent();\n    this.gathering = false;\n', "    this.sent();\n    this.gathering = false;\n    if (WAY === 'noread') { this.ids = []; this.queued.length = 0; return; }\n");
  }],
];
const measure = {
  name: 'ways', enforce: 'pre',
  transform(code, id) {
    const part = parts.find(([end]) => id.endsWith(end));
    return part && `${part[1](code)}\nconst WAY = new URLSearchParams(location.search).get('way'), FREE = (globalThis as any).speedFree ??= { on: false };\n`;
  },
};
await build({ ...base, configFile: false, logLevel: 'error', plugins: [measure, ...base.plugins], build: { ...base.build, assetsInlineLimit: 10_000_000, emptyOutDir: true, outDir: join(out, 'page') } });
const index = join(out, 'page/index.html');
await writeFile(index, (await readFile(index, 'utf8')).replace(/<title>.*<\/title>/, '<title>Glass cost test</title>'));
await writeFile(join(out, 'index.html'), await readFile(join(here, 'ways.html'), 'utf8'));
console.log(out);

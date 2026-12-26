// For You twice, with the glass as it was in Firefox and as it is now, and a page that puts the two results side by side.
//   bun --bun coast-next/speed/compare/build.mjs <folder>
// Any web server can show the folder. Nothing here ships.
import { cp, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import base from '../../vite.config.mjs';

const out = resolve(process.argv[2] ?? join(import.meta.dirname, '../../.speed/compare'));
const probe = join(import.meta.dirname, 'probe.ts');
const swap = (code, from, to) => {
  if (!code.includes(from)) throw new Error(`compare: this is no longer in the glass, so it cannot be timed: ${from}`);
  return code.replace(from, to);
};
for (const [folder, which] of [['before', 'old'], ['after', 'new']]) {
  const measure = {
    name: 'measure', enforce: 'pre',
    transform(code, id) {
      if (id.endsWith('for-you/main.ts')) return `import ${JSON.stringify(probe)};\n${code}`;
      if (id.endsWith('render/direct.ts')) return swap(code, 'const metrics = renderer.render(frame);', 'const metrics = renderer.render(frame); if (metrics.surfaces) (globalThis as any).speedPicture?.();');
      if (which === 'old' && id.endsWith('ios/detect.ts')) return swap(code, '/\\bGecko\\/\\d/.test(navigator.userAgent ?? "")', 'false');
    },
  };
  await build({ ...base, configFile: false, logLevel: 'error', define: { ...base.define, WHICH: JSON.stringify(which) }, plugins: [measure, ...base.plugins],
    build: { ...base.build, assetsInlineLimit: 10_000_000, emptyOutDir: true, outDir: join(out, folder) } });
  const index = join(out, folder, 'index.html');
  await writeFile(index, (await readFile(index, 'utf8')).replace(/<title>.*<\/title>/, `<title>Glass speed test, ${folder}</title>`));
}
await cp(join(import.meta.dirname, 'index.html'), join(out, 'index.html'));
console.log(out);

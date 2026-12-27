// For You with the glass of older commits and of this checkout, and a page that times them in turns and puts the results side by side.
//   bun --bun coast-next/speed/compare/build.mjs <folder> [<older commit>[=<name>] ...]
// Without a commit it is the last one before the glass was made faster. Any web server can show the folder. Nothing here ships.
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'vite';

const here = import.meta.dirname, home = resolve(here, '../../..');
const out = resolve(process.argv[2] ?? join(here, '../../.speed/compare'));
const older = (process.argv.length > 3 ? process.argv.slice(3) : ['0df9f22b=As it was']).map((word) => word.split('=')).map(([commit, name = commit]) => ({ commit, name }));
const swap = (code, from, to) => {
  if (!code.includes(from)) throw new Error(`compare: this is no longer in the glass, so it cannot be timed: ${from}`);
  return code.replace(from, to);
};
const git = (...words) => execFileSync('git', ['-C', home, ...words], { stdio: 'pipe' });
const show = async (root, version) => {
  const { default: base } = await import(join(root, 'coast-next/vite.config.mjs'));
  const measure = {
    name: 'measure', enforce: 'pre',
    transform(code, id) {
      if (id.endsWith('for-you/main.ts')) return `import ${JSON.stringify(join(here, 'probe.ts'))};\n${code}`;
      // A slow device loses the blur where things scroll away, and keeps that in the browser. Every version has to draw the same, so here nothing is ever taken away.
      if (id.endsWith('effects/device.ts')) return swap(code, 'export const MOST = 2;', 'export const MOST = 0;');
      if (id.endsWith('render/direct.ts')) {
        // Older versions hand over the frame in another way.
        const [draws] = code.match(/const metrics = renderer\.render\(.*\);/) ?? ['const metrics = renderer.render('];
        return swap(code, draws, `${draws} if (metrics.surfaces) (globalThis as any).speedPicture?.();`);
      }
    },
  };
  await build({ ...base, configFile: false, logLevel: 'error', plugins: [measure, ...base.plugins],
    build: { ...base.build, assetsInlineLimit: 10_000_000, emptyOutDir: true, outDir: join(out, `v${version}`) } });
  const index = join(out, `v${version}`, 'index.html');
  await writeFile(index, (await readFile(index, 'utf8')).replace(/<title>.*<\/title>/, '<title>Glass speed test</title>'));
};
const room = await mkdtemp(join(tmpdir(), 'coast-compare-'));
for (const [version, { commit }] of older.entries()) {
  const old = join(room, `older-${version}`);
  git('worktree', 'add', '--detach', old, commit);
  try {
    for (const shared of ['node_modules', '.svelte-kit', 'coastal/node_modules']) await symlink(join(home, shared), join(old, shared)).catch(() => {});
    await show(old, version);
  } finally { git('worktree', 'remove', '--force', old); }
}
await show(home, older.length);
await writeFile(join(out, 'index.html'), swap(await readFile(join(here, 'index.html'), 'utf8'), "/*versions*/['As it was', 'Now']", JSON.stringify([...older.map(({ name }) => name), 'Now'])));
console.log(out);

// For You twice, with the glass of an older commit and of this checkout, and a page that puts the two results side by side.
//   bun --bun coast-next/speed/compare/build.mjs <folder> [<older commit>]
// Without a commit it is the last one before the glass was made faster. Any web server can show the folder. Nothing here ships.
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'vite';

const here = import.meta.dirname, home = resolve(here, '../../..');
const out = resolve(process.argv[2] ?? join(here, '../../.speed/compare'));
const commit = process.argv[3] ?? '0df9f22b';
const swap = (code, from, to) => {
  if (!code.includes(from)) throw new Error(`compare: this is no longer in the glass, so it cannot be timed: ${from}`);
  return code.replace(from, to);
};
const git = (...words) => execFileSync('git', ['-C', home, ...words], { stdio: 'pipe' });
const old = join(await mkdtemp(join(tmpdir(), 'coast-compare-')), 'older');
git('worktree', 'add', '--detach', old, commit);
try {
  for (const shared of ['node_modules', '.svelte-kit', 'coastal/node_modules']) await symlink(join(home, shared), join(old, shared)).catch(() => {});
  for (const [folder, which, root] of [['before', 'old', old], ['after', 'new', home]]) {
    const { default: base } = await import(join(root, 'coast-next/vite.config.mjs'));
    const measure = {
      name: 'measure', enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('for-you/main.ts')) return `import ${JSON.stringify(join(here, 'probe.ts'))};\n${code}`;
        if (id.endsWith('render/direct.ts')) return swap(code, 'const metrics = renderer.render(frame);', 'const metrics = renderer.render(frame); if (metrics.surfaces) (globalThis as any).speedPicture?.();');
      },
    };
    await build({ ...base, configFile: false, logLevel: 'error', define: { ...base.define, WHICH: JSON.stringify(which) }, plugins: [measure, ...base.plugins],
      build: { ...base.build, assetsInlineLimit: 10_000_000, emptyOutDir: true, outDir: join(out, folder) } });
    const index = join(out, folder, 'index.html');
    await writeFile(index, (await readFile(index, 'utf8')).replace(/<title>.*<\/title>/, `<title>Glass speed test, ${folder}</title>`));
  }
} finally { git('worktree', 'remove', '--force', old); }
await cp(join(here, 'index.html'), join(out, 'index.html'));
console.log(out);

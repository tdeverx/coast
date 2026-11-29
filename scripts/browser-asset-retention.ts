import { createHash, randomUUID } from 'node:crypto';
import { cp, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const gracePeriod = 7 * 24 * 60 * 60 * 1000;
const previousBuildLimit = 2;
const buildName = /^[a-f0-9]{64}$/;
const assetName = /^(?:[\w-]+\/)*[\w.-]+\.(?:css|js|mjs|wasm|png|jpe?g|webp|avif|gif|svg|woff2?|ttf|otf)$/;

function ignoreMissing(error: NodeJS.ErrnoException) {
  if (error.code !== 'ENOENT') throw error;
}

export async function retainBrowserAssets(
  buildDir: string,
  dataDir: string,
  appDir: string,
  base: string,
  now = Date.now,
) {
  const client = join(buildDir, 'client', appDir);
  const root = join(dataDir, 'runtime', 'browser-assets');
  const version = createHash('sha256').update(await readFile(join(client, 'version.json'))).digest('hex');
  const currentPath = join(root, version);
  await mkdir(root, { recursive: true, mode: 0o700 });

  if (!(await lstat(currentPath).catch(ignoreMissing))?.isDirectory()) {
    const staging = await mkdtemp(join(root, '.build-'));
    try {
      await cp(join(client, 'immutable'), staging, { recursive: true });
      // Publish only complete snapshots. Another process may have archived this same build.
      await rename(staging, currentPath).catch(error => {
        if (error.code !== 'ENOTEMPTY' && error.code !== 'EEXIST') throw error;
      });
    } finally {
      await rm(staging, { recursive: true, force: true });
    }
  }

  const marker = join(root, 'active');
  const previous = await readFile(marker, 'utf8').catch(ignoreMissing);
  if (previous !== version) {
    if (previous && buildName.test(previous)) {
      // Start the grace period at replacement, even for a build served for months.
      const retiredAt = new Date(now());
      await utimes(join(root, previous), retiredAt, retiredAt).catch(ignoreMissing);
    }
    const pendingMarker = join(root, `.active-${randomUUID()}`);
    try {
      await writeFile(pendingMarker, version, { mode: 0o600 });
      await rename(pendingMarker, marker);
    } finally {
      await rm(pendingMarker, { force: true });
    }
  }

  const entries = await readdir(root, { withFileTypes: true });
  const previousBuilds = entries.filter(entry => entry.isDirectory() && buildName.test(entry.name) && entry.name !== version);
  const snapshots = (await Promise.all(previousBuilds.map(async entry => {
    const path = join(root, entry.name);
    const stats = await lstat(path).catch(ignoreMissing);
    return stats && { path, expiresAt: stats.mtimeMs + gracePeriod };
  }))).filter(snapshot => snapshot !== undefined).sort((a, b) => b.expiresAt - a.expiresAt);
  const retained = snapshots.filter(snapshot => snapshot.expiresAt > now()).slice(0, previousBuildLimit);
  await Promise.all(snapshots.filter(snapshot => !retained.includes(snapshot)).map(snapshot =>
    rm(snapshot.path, { recursive: true, force: true })
  ));
  // A killed process can leave an unpublished copy or marker behind.
  await Promise.all(entries.filter(entry => /^\.(?:build|active)-/.test(entry.name)).map(async entry => {
    const path = join(root, entry.name);
    const stats = await lstat(path).catch(ignoreMissing);
    if (stats && stats.mtimeMs + gracePeriod <= now()) await rm(path, { recursive: true, force: true });
  }));

  const prefix = `${base === '/' ? '' : base}/${appDir}/immutable/`;
  return function retainedAsset(request: Request) {
    if (!retained.length || (request.method !== 'GET' && request.method !== 'HEAD')) return;
    const pathname = new URL(request.url).pathname;
    if (!pathname.startsWith(prefix)) return;
    const name = pathname.slice(prefix.length);
    if (!assetName.test(name) || name.split('/').some(part => part.startsWith('.'))) return;
    return findRetainedAsset(name, request.method);
  };

  async function findRetainedAsset(name: string, method: string) {
    for (const { path, expiresAt } of retained) {
      if (expiresAt <= now()) continue;
      const filename = join(path, name);
      const file = Bun.file(filename);
      const stats = await lstat(filename).catch(ignoreMissing);
      if (!stats?.isFile()) continue;
      return new Response(method === 'GET' ? file : null, {
        headers: {
          'cache-control': 'public, max-age=31536000, immutable',
          'content-length': String(stats.size),
          'content-type': /\.m?js$/.test(name) ? 'text/javascript; charset=utf-8' : file.type,
          'x-content-type-options': 'nosniff',
        },
      });
    }
  }
}

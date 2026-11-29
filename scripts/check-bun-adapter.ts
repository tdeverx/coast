import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Re-review runtime origin and retained asset serving before changing the adapter or patch.
export const bunAdapter = {
  version: '1.0.0',
  patch: 'patches/sveltejs-adapter-bun-1.0.0.patch',
  files: {
    'patches/sveltejs-adapter-bun-1.0.0.patch': '626317bbad12f81b9480353c376b7c9b8a6694fe5342de48bc992a6644abe031',
    'node_modules/@sveltejs/adapter-bun/src/env.js': '583a3702bd73aba8ec28aae7ebf1acb6f1c6c2048193612f5a0296a236e13807',
    'node_modules/@sveltejs/adapter-bun/src/handler.js': '7aafd22054999fb2238e2051ca0efda4d2fe24f41328bd1dd9e3e5c88a53c6ee',
  },
} as const;

export async function checkBunAdapter(root = resolve(import.meta.dir, '..')) {
  const manifest = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
  const installed = JSON.parse(await readFile(resolve(root, 'node_modules/@sveltejs/adapter-bun/package.json'), 'utf8'));
  if (manifest.devDependencies?.['@sveltejs/adapter-bun'] !== bunAdapter.version || installed.version !== bunAdapter.version)
    throw new Error('bun_adapter_version_changed');
  if (manifest.patchedDependencies?.[`@sveltejs/adapter-bun@${bunAdapter.version}`] !== bunAdapter.patch)
    throw new Error('bun_adapter_patch_registration_changed');
  await Promise.all(Object.entries(bunAdapter.files).map(async ([file, expected]) => {
    const bytes = await readFile(resolve(root, file));
    if (createHash('sha256').update(bytes).digest('hex') !== expected) throw new Error(`bun_adapter_source_changed: ${file}`);
  }));
}

if (import.meta.main) {
  await checkBunAdapter();
  console.log('Bun adapter: runtime patch and installed sources verified.');
}

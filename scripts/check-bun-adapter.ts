import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Re-review runtime origin and retained asset serving before changing the adapter or patch.
export const bunAdapter = {
  version: '1.0.3',
  patch: 'patches/sveltejs-adapter-bun-1.0.3.patch',
  files: {
    'patches/sveltejs-adapter-bun-1.0.3.patch': '18de3340d1952f8d1348cfa2c04f02cce161aa5b99caa7d36bccf5ee94a4ed47',
    'node_modules/@sveltejs/adapter-bun/src/env.js': 'c34acc3e01ceaefb891007c3eca0a27895b36be2bb4ea1721b3619a47d0f594c',
    'node_modules/@sveltejs/adapter-bun/src/handler.js': '95b841654b8040d3eb5bf81cd90dd07f01e5a5dd1e4f03a13788ac57a7b12a9a',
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

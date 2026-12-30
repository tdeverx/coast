import type { Plugin } from 'vite';

type Chunk = { type: 'chunk'; fileName: string; isEntry: boolean; imports: string[]; dynamicImports: string[]; moduleIds: string[]; viteMetadata?: { importedCss: Set<string>; importedAssets: Set<string> } };
export type Built = Record<string, Chunk | { type: 'asset' }>;

/** The router knows every page. Nothing it can go to counts, or the list would be all of Coast. */
const router = (chunk: Chunk) => chunk.moduleIds.some(id => /\/client-optimized\/app\.js$/.test(id));
/** What every page starts from: the start of the app, the router, and the outermost layout with its error page. */
const starts = (chunk: Chunk) => router(chunk) || /(?:^|\/)entry\/start\.[^/]+$/.test(chunk.fileName) || /(?:^|\/)nodes\/[01]\.[^/]+$/.test(chunk.fileName);

/** Every file that the pages in `folder` need, so that they open without a connection. */
export function filesOf(folder: string, built: Built): string[] {
  const chunks = Object.values(built).filter((one): one is Chunk => one.type === 'chunk'), needs = new Set<string>();
  const chunk = (name: string) => { const found = built[name]; return found?.type === 'chunk' ? found : undefined; };
  const add = (one: Chunk) => {
    if (needs.has(one.fileName)) return;
    needs.add(one.fileName);
    for (const file of [...one.viteMetadata?.importedCss ?? [], ...one.viteMetadata?.importedAssets ?? []]) needs.add(file);
    for (const next of [...one.imports, ...router(one) ? [] : one.dynamicImports]) { const found = chunk(next); if (found) add(found); }
  };
  const inFolder = (one: Chunk) => one.moduleIds.some(id => id.includes(folder));
  for (const one of chunks) if (starts(one) || inFolder(one) || one.isEntry && one.imports.some(next => { const found = chunk(next); return found && inFolder(found); })) add(one);
  return [...needs].sort();
}

/** Writes them down beside the app, for the service worker. See src/lib/offline/kept-page.ts. */
export const offlineFiles = (folder: string, fileName: string): Plugin => ({
  name: 'coast-offline-files',
  apply: 'build',
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      if (this.environment.name === 'client') this.emitFile({ type: 'asset', fileName, source: JSON.stringify(filesOf(folder, bundle as unknown as Built)) });
    }
  }
});

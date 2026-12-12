/** Research only. Current fixes plus normalized-public-metadata producer/consumer lookahead. */
import ts from 'typescript';
import {resolve,join} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
const source=resolve(process.argv[2]??''),destination=resolve(process.argv[3]??'');
const created=Bun.spawnSync([process.execPath,resolve(import.meta.dir,'cold-public-prefetch-candidate.ts'),source,destination,'serial'],{stdout:'pipe',stderr:'pipe',env:process.env});
if(created.exitCode)throw new Error(created.stderr.toString());
writeFileSync(join(destination,'src/lib/providers/tmdb/import-prefetch-experiment.server.ts'),readFileSync(resolve(import.meta.dir,'cold-normalized-prefetch-module.ts')));
let path=join(destination,'src/lib/providers/tmdb/adapter.server.ts'),text=readFileSync(path,'utf8');
text="import {memoTmdbImportDetails} from './import-prefetch-experiment.server';\n"+text;
const marker='  async details(kind: DiscoverKind, id: string, includeRecommendations = true, seasons: readonly number[] = []): Promise<Metadata> {';
if(!text.includes(marker))throw new Error('TMDB details changed; review this isolated transform.');
text=text.replace(marker,`  async details(kind: DiscoverKind, id: string, includeRecommendations = true, seasons: readonly number[] = []): Promise<Metadata> {
    if (seasons.length) return this.readDetails(kind,id,includeRecommendations,seasons);
    return memoTmdbImportDetails(this.cacheScope,this.language,this.region,kind,id,includeRecommendations,
      () => this.readDetails(kind,id,includeRecommendations));
  }
  private async readDetails(kind: DiscoverKind, id: string, includeRecommendations = true, seasons: readonly number[] = []): Promise<Metadata> {`);
writeFileSync(path,text);
path=join(destination,'src/lib/sync/trakt-staging.server.ts');text=readFileSync(path,'utf8');
const sf=ts.createSourceFile(path,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS),loops:ts.ForOfStatement[]=[];
function walk(node:ts.Node){if(ts.isForOfStatement(node)&&node.expression.getText(sf)==='pending'&&node.initializer.getText(sf)==='const record')loops.push(node);ts.forEachChild(node,walk);}
walk(sf);if(loops.length!==1)throw new Error('Expected one staged application loop.');
const loop=loops[0],body=loop.statement.getText(sf).slice(1,-1);
const replacement=`const coldWindow = await openTmdbImportWindow(pending.map(row=>row.record));
      let coldFailure: unknown;
      try {
        for (let coldIndex=0;coldIndex<pending.length;coldIndex++) {
          const record=pending[coldIndex];
          await coldWindow.before(coldIndex);
          ${body}
          coldWindow.after(coldIndex);
        }
      } catch(error) { coldFailure=error; throw error; }
      finally { await coldWindow.close(coldFailure instanceof JobYield?'yield':coldFailure?'failure':'done'); }`;
text=text.slice(0,loop.getStart(sf))+replacement+text.slice(loop.end);
writeFileSync(path,"import {openTmdbImportWindow} from '#lib/providers/tmdb/import-prefetch-experiment.server.js';\n"+text);
const manifestPath=join(destination,'cold-snapshot.json'),manifest=JSON.parse(readFileSync(manifestPath,'utf8'));
manifest.mode='normalized-public-prefetch';manifest.boundary='Research only. Four pinned normalized TMDB snapshots;8MiB soft watermark pauses production, no eviction before first serial application. Checkpoints unchanged; unused speculative fetches on yield are counted.';
writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
console.log('Isolated normalized metadata lookahead: '+destination);

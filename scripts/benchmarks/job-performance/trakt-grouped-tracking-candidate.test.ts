/** Pure research controls; no DB, provider network, or export tests. */
import { expect,test } from 'bun:test';
import ts from 'typescript';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {applyGroupedTrackingTransform,groupedTrackingWrapperSource} from './trakt-grouped-tracking-candidate';
const repo=resolve(import.meta.dir,'../../..');
function parse(source:string){return ts.createSourceFile('source.ts',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);}
function fn(source:string,name:string){const file=parse(source);return {file,node:file.statements.find((node):node is ts.FunctionDeclaration=>ts.isFunctionDeclaration(node)&&node.name?.text===name)!};}
function wrapper(refresh:(...args:unknown[])=>Promise<unknown>){
 const source=new Bun.Transpiler({loader:'ts'}).transformSync(groupedTrackingWrapperSource).replaceAll('export ','');
 return new Function('refreshAncestors',source+';return {run:withGroupedImportedAncestorBatch,contexts:groupedImportedAncestors}')(refresh);
}
test('one explicit transaction collects unique imported targets and flushes one original ancestor refresh after work',async()=>{
 const calls:unknown[][]=[],tx={},api=wrapper(async(...args)=>{calls.push(args);});
 expect(await api.run(tx,'user',async()=>{const context=api.contexts.get(tx);expect(context.userId).toBe('user');context.ids.add('a');context.ids.add('a');context.ids.add('b');expect(calls).toEqual([]);return 'result';})).toBe('result');
 expect(calls).toEqual([[tx,'user',['a','b'],{source:'trakt'}]]);expect(api.contexts.has(tx)).toBe(false);
 await api.run(tx,'user',async()=>{});expect(calls).toHaveLength(1);
});
test('work failure discards pending rollups; flush failure propagates and both release transaction context',async()=>{
 let calls=0;const tx={},api=wrapper(async()=>{calls++;});
 await expect(api.run(tx,'user',async()=>{api.contexts.get(tx).ids.add('a');throw Error('Stage callback failed');})).rejects.toThrow('Stage callback failed');
 expect(calls).toBe(0);expect(api.contexts.has(tx)).toBe(false);
 const failing=wrapper(async()=>{throw Error('Rollup failed');});
 await expect(failing.run(tx,'user',async()=>{failing.contexts.get(tx).ids.add('a');})).rejects.toThrow('Rollup failed');
 expect(failing.contexts.has(tx)).toBe(false);
});
test('distinct outer transactions stay isolated and nested opt-in is rejected',async()=>{
 const calls:unknown[][]=[],api=wrapper(async(...args)=>{calls.push(args);}),a={},b={};
 await Promise.all([api.run(a,'one',async()=>{api.contexts.get(a).ids.add('a');await Promise.resolve();}),api.run(b,'two',async()=>{api.contexts.get(b).ids.add('b');})]);
 expect(calls).toHaveLength(2);expect(calls.some(call=>call[0]===a&&call[1]==='one')).toBe(true);expect(calls.some(call=>call[0]===b&&call[1]==='two')).toBe(true);
 await api.run(a,'one',async()=>{await expect(api.run(a,'one',async()=>{})).rejects.toThrow('already owns');});
 expect(api.contexts.has(a)).toBe(false);expect(api.contexts.has(b)).toBe(false);
});
test('isolated transform retains leaf mutation, permission checks, webhook flow and original refresh implementation',()=>{
 const directory=mkdtempSync('/private/tmp/coast-grouped-tracking-');mkdirSync(join(directory,'src/lib/core/tracking'),{recursive:true});
 const path=join(directory,'src/lib/core/tracking/service.server.ts'),source=readFileSync(join(repo,'src/lib/core/tracking/service.server.ts'),'utf8');writeFileSync(path,source);
 try{
  const manifest=applyGroupedTrackingTransform(directory),output=readFileSync(path,'utf8');expect(manifest.inputSha256).not.toBe(manifest.outputSha256);
  const old=fn(source,'trackInTransaction'),updated=fn(output,'trackInTransaction');
  const statements=(value:typeof old)=>value.node.body!.statements.map(node=>node.getText(value.file));
  const before=statements(old),after=statements(updated);
  expect(after.filter(value=>!value.startsWith('const groupedAncestorContext')&&!value.startsWith('if(groupedAncestorContext')&&!value.startsWith('if (result.progressChanged')))
   .toEqual(before.filter(value=>!value.startsWith('if (result.progressChanged')));
  expect(fn(output,'refreshAncestors').node.getText(fn(output,'refreshAncestors').file)).toBe(fn(source,'refreshAncestors').node.getText(fn(source,'refreshAncestors').file));
  expect(output).toContain("input.source==='coast' || input.source==='playback'");expect(output).toContain('groupedAncestorContext.userId!==userId');
  expect(output).toContain("else await refreshAncestors(tx, userId, [input.mediaId], { source: input.source })");
  const parsed=parse(output) as ts.SourceFile&{parseDiagnostics:unknown[]};expect(parsed.parseDiagnostics).toEqual([]);
  expect(()=>applyGroupedTrackingTransform(directory)).toThrow('Frozen tracking source hash');expect(()=>applyGroupedTrackingTransform(repo)).toThrow('isolated /private/tmp');
 }finally{rmSync(directory,{recursive:true,force:true});}
});

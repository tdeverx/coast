/** Structural/transaction-wrapper checks only. No database, provider transport or exports. */
import { expect, test } from 'bun:test';
import ts from 'typescript';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { applyGroupedPrivateTransform } from './trakt-grouped-private-candidate';
const repo = resolve(import.meta.dir, '../../..');
function snapshot(values?: string, imports?: string) {
  const directory = mkdtempSync('/private/tmp/coast-grouped-private-'); mkdirSync(join(directory, 'src/lib/sync'), { recursive: true });
  for (const [file, text] of [['values.server.ts', values], ['trakt-import.server.ts', imports]] as const)
    writeFileSync(join(directory, 'src/lib/sync', file), text ?? readFileSync(join(repo, 'src/lib/sync', file), 'utf8'));
  return { directory, read: (file: string) => readFileSync(join(directory, 'src/lib/sync', file), 'utf8'), close: () => rmSync(directory, { recursive: true, force: true }) };
}
const parse = (text: string) => ts.createSourceFile('source.ts', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
function findNodes<T extends ts.Node>(node: ts.Node, select: (node: ts.Node) => node is T) {
  const found: T[] = []; const visit = (item: ts.Node) => { if (select(item)) found.push(item); ts.forEachChild(item, visit); }; visit(node); return found;
}
function fn(text: string, name: string) { const file = parse(text); return { file, value: findNodes(file, ts.isFunctionDeclaration).find(node => node.name?.text === name)! }; }
function applyClosure(text: string) {
  const { file, value } = fn(text, 'importTraktFromAdapter');
  return findNodes(value, ts.isVariableDeclaration).find(node => node.name.getText(file) === 'apply')!.initializer!.getText(file);
}

test('the extracted private closure is verbatim except its fourth transaction argument and two reconciliation options', () => {
  const f = snapshot();
  try {
    const valuesBefore = f.read('values.server.ts'), importsBefore = f.read('trakt-import.server.ts'), original = applyClosure(importsBefore);
    applyGroupedPrivateTransform(f.directory);
    const importsAfter = f.read('trakt-import.server.ts'); expect(importsAfter.startsWith(importsBefore)).toBe(true);
    const { file, value } = fn(importsAfter, 'createGroupedPrivateApplier');
    const extracted = findNodes(value, ts.isVariableDeclaration).find(node => node.name.getText(file) === 'apply')!.initializer!.getText(file);
    expect(extracted.replace(',\n    transaction?: GroupedPrivateTransaction', '').replaceAll('{ transaction,', '{')).toBe(original);
    expect(extracted.match(/transaction,/g)).toHaveLength(2);
    for (const guard of ['staged.commit(tx,item.id,decision)', 'staged.skipUnmatched()', 'isGeneratedProjection', 'removedTrackingSources', 'watchLink(tx', 'nearbyUnlinkedWatch(tx', 'trackInTransaction(tx', 'rewatch: true'])
      expect(extracted).toContain(guard);
    const before = fn(valuesBefore, 'reconcileProviderValue');
    const originalCallback = findNodes(before.value, ts.isArrowFunction)[0];
    const after = fn(f.read('values.server.ts'), 'reconcileProviderValue');
    const callback = findNodes(after.value, ts.isVariableDeclaration).find(node => node.name.getText(after.file) === 'reconcileInTransaction')!.initializer as ts.ArrowFunction;
    expect(callback.body.getText(after.file)).toBe(originalCallback.body.getText(before.file));
    expect(callback.body.getText(after.file)).toContain('lockFeaturePolicyInTransaction(tx,userId)');
    expect(callback.body.getText(after.file)).toContain('await assertJobLease(tx,true)');
    expect(callback.body.getText(after.file)).toContain('options.onReconciled?.(tx, decision)');
    expect(f.read('values.server.ts')).toContain('options.transaction ? reconcileInTransaction(options.transaction) : getDb().transaction(reconcileInTransaction)');
  } finally { f.close(); }
});

const stubValues = `
export type Transaction = { steps: string[] };
export const committed: string[][] = []; export let transactions = 0; export let deny = false;
export function reset(){ committed.length=0;transactions=0;deny=false; }
export function denyPolicy(){ deny=true; }
export function getDb(){ return { transaction: async <T>(work:(tx:Transaction)=>Promise<T>)=>{
  transactions++;const tx={steps:[] as string[]};const value=await work(tx);committed.push([...tx.steps]);return value;
} }; }
async function lockFeaturePolicyInTransaction(tx:Transaction){tx.steps.push('policy');if(deny)throw Error('Policy withdrawn');}
async function assertJobLease(tx:Transaction,_lock:boolean){tx.steps.push('lease');}
export async function reconcileProviderValue(userId:string,connectionId:string,mediaId:string,category:string,remote:unknown,
 options:{ apply?:(tx:Transaction)=>Promise<unknown>;onReconciled?:(tx:Transaction,decision:'remote')=>Promise<void> }={}){
 return getDb().transaction(async(tx)=>{
  await lockFeaturePolicyInTransaction(tx);await assertJobLease(tx,true);await options.apply?.(tx);
  await options.onReconciled?.(tx,'remote');return 'remote' as const;
 });
}
`;
const stubImports = `
import {getDb,reconcileProviderValue,type Transaction} from './values.server';
type TraktRecord={id:number;rating?:number};type StageCommit={generation:string;commit:(tx:Transaction,id:number,decision:string)=>Promise<void>;skipUnmatched:()=>Promise<void>};
function createTraktImportMatcher(_userId:string,_connectionId:string){return async(record:TraktRecord)=>({id:record.id});}
export async function importTraktFromAdapter(userId:string,connectionId:string,accountGeneration?:string){
 let imported=0,review=0,unmatched=0;const seen=new Set<string>();const match=createTraktImportMatcher(userId,connectionId);
 const apply=async(category:string,record:TraktRecord,staged?:StageCommit)=>{
  const item=await match(record);
  if(category==='ratings')return reconcileProviderValue(userId,connectionId,String(item.id),category,{value:record.rating},{
   onReconciled:staged?(tx,decision)=>staged.commit(tx,item.id,decision):undefined,apply:async(tx)=>{tx.steps.push('rating:'+item.id);}
  });
  return reconcileProviderValue(userId,connectionId,String(item.id),category,{value:true},{
   onReconciled:staged?(tx,decision)=>staged.commit(tx,item.id,decision):undefined,apply:async(tx)=>{tx.steps.push('watch:'+item.id);}
  });
 };
 return apply;
}
`;

test('a supplied transaction owns both personal writes and stage callbacks, including full rollback on callback failure', async () => {
  const f = snapshot(stubValues, stubImports);
  try {
    applyGroupedPrivateTransform(f.directory);
    const values = await import(pathToFileURL(join(f.directory, 'src/lib/sync/values.server.ts')).href);
    const imports = await import(pathToFileURL(join(f.directory, 'src/lib/sync/trakt-import.server.ts')).href);
    const helper = imports.createGroupedPrivateApplier('user', 'connection', 'generation', async (record: { id: number }) => ({ id: record.id }));
    const seen: unknown[] = [];
    await expect(values.getDb().transaction(async (tx: { steps: string[] }) => {
      for (const id of [1, 2]) await helper.apply('history', { id }, { generation: 'generation',
        commit: async (callbackTx: unknown) => { seen.push(callbackTx); if (id === 2) throw Error('Lost stage lease'); }, skipUnmatched: async () => {} }, tx);
    })).rejects.toThrow('Lost stage lease');
    expect(values.transactions).toBe(1); expect(values.committed).toEqual([]); expect(seen[0]).toBe(seen[1]);
    values.reset();
    await values.getDb().transaction(async (tx: { steps: string[] }) => {
      for (const [category, id] of [['history', 1], ['ratings', 2]] as const)
        await helper.apply(category, { id, rating: 4 }, { generation: 'generation', commit: async (callbackTx: { steps: string[] }) => { expect(callbackTx).toBe(tx); tx.steps.push('stage:'+id); }, skipUnmatched: async () => {} }, tx);
    });
    expect(values.transactions).toBe(1);
    expect(values.committed).toEqual([['policy', 'lease', 'watch:1', 'stage:1', 'policy', 'lease', 'rating:2', 'stage:2']]);
    expect(helper.counters()).toEqual({ imported: 0, review: 0, unmatched: 0 });
    values.reset(); values.denyPolicy();
    await expect(values.getDb().transaction((tx: unknown) => helper.apply('history', { id: 3 }, undefined, tx))).rejects.toThrow('Policy withdrawn');
    expect(values.committed).toEqual([]);
  } finally { f.close(); }
});

test('the ordinary non-grouped entrypoint still opens its own transaction', async () => {
  const f = snapshot(stubValues, stubImports);
  try {
    applyGroupedPrivateTransform(f.directory);
    const values = await import(pathToFileURL(join(f.directory, 'src/lib/sync/values.server.ts')).href);
    const imports = await import(pathToFileURL(join(f.directory, 'src/lib/sync/trakt-import.server.ts')).href);
    await imports.createGroupedPrivateApplier('user','connection').apply('history',{id:1});
    expect(values.transactions).toBe(1); expect(values.committed).toEqual([['policy','lease','watch:1']]);
  } finally { f.close(); }
});

test('unknown source shape and symlinks fail before either source file is mutated', () => {
  const f = snapshot();
  try {
    const original = f.read('values.server.ts');
    writeFileSync(join(f.directory, 'src/lib/sync/trakt-import.server.ts'), 'export const changed=true;');
    expect(() => applyGroupedPrivateTransform(f.directory)).toThrow('original importTraktFromAdapter');
    expect(f.read('values.server.ts')).toBe(original);
    rmSync(join(f.directory, 'src/lib/sync/trakt-import.server.ts'));
    symlinkSync(join(repo, 'src/lib/sync/trakt-import.server.ts'), join(f.directory, 'src/lib/sync/trakt-import.server.ts'));
    expect(() => applyGroupedPrivateTransform(f.directory)).toThrow('symlink elsewhere');
    expect(f.read('values.server.ts')).toBe(original);
    expect(() => applyGroupedPrivateTransform(repo)).toThrow('isolated /private/tmp');
  } finally { f.close(); }
});

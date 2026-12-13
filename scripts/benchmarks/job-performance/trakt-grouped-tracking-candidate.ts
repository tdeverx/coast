/** Research-only rollup deferral. Leaf mutations retain their original owner. */
import ts from 'typescript';
import { createHash } from 'node:crypto';
import { realpathSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join, sep } from 'node:path';
const frozen = 'e20d3ac344b995a0aa6242f54f31cde77a4711fe573b1668031eb4d4e307fe84';
const hash=(source:string)=>createHash('sha256').update(source).digest('hex');
export const groupedTrackingWrapperSource = `
/** Explicit research opt-in belongs to the supplied transaction, never a DB pool. */
const groupedImportedAncestors = new WeakMap<Transaction,{userId:string;ids:Set<string>}>();
export async function withGroupedImportedAncestorBatch<T>(tx:Transaction,userId:string,work:()=>Promise<T>):Promise<T> {
  if(groupedImportedAncestors.has(tx))throw new Error('An imported ancestor batch already owns this transaction.');
  const context={userId,ids:new Set<string>()};groupedImportedAncestors.set(tx,context);
  try {
    const result=await work();
    if(context.ids.size)await refreshAncestors(tx,userId,[...context.ids],{source:'trakt'});
    return result;
  } finally {groupedImportedAncestors.delete(tx);}
}
`;
export function applyGroupedTrackingTransform(snapshotDir:string) {
  const directory=realpathSync(resolve(snapshotDir));
  if(!directory.startsWith('/private/tmp/'))throw new Error('Tracking research requires an isolated /private/tmp snapshot.');
  const path=realpathSync(join(directory,'src/lib/core/tracking/service.server.ts'));
  if(!path.startsWith(directory+sep))throw new Error('Tracking research must not edit a symlink outside its snapshot.');
  const source=readFileSync(path,'utf8');
  if(hash(source)!==frozen)throw new Error('Frozen tracking source hash changed; review the isolated transform.');
  const file=ts.createSourceFile(path,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
  const fn=file.statements.find((node):node is ts.FunctionDeclaration=>ts.isFunctionDeclaration(node)&&node.name?.text==='trackInTransaction');
  if(!fn?.body)throw new Error('Original trackInTransaction missing.');
  const input=fn.body.statements.find((node):node is ts.VariableStatement=>ts.isVariableStatement(node)&&node.declarationList.declarations.some(value=>value.name.getText(file)==='input'));
  const rollup=fn.body.statements.find((node):node is ts.IfStatement=>ts.isIfStatement(node)&&node.expression.getText(file)==='result.progressChanged && !result.duplicate && !result.reviewRequired');
  if(!input||!rollup||rollup.thenStatement.getText(file)!=="await refreshAncestors(tx, userId, [input.mediaId], { source: input.source });")
    throw new Error('Tracking rollup shape changed; review the isolated transform.');
  const changes=[{start:input.end,end:input.end,text:`
  const groupedAncestorContext=groupedImportedAncestors.get(tx);
  if(groupedAncestorContext && (groupedAncestorContext.userId!==userId || input.source==='coast' || input.source==='playback' || input.action==='unwatch'))
    throw new Error('Grouped ancestor research accepts only one user and imported positive tracking.');`},
    {start:rollup.getStart(file),end:rollup.end,text:`if (result.progressChanged && !result.duplicate && !result.reviewRequired) {
    if(groupedAncestorContext)groupedAncestorContext.ids.add(input.mediaId);
    else ${rollup.thenStatement.getText(file)}
  }`}];
  let output=source;
  for(const change of changes.sort((a,b)=>b.start-a.start))output=output.slice(0,change.start)+change.text+output.slice(change.end);
  output+='\n'+groupedTrackingWrapperSource;
  writeFileSync(path,output);
  return {file:'src/lib/core/tracking/service.server.ts',inputSha256:hash(source),outputSha256:hash(output)};
}

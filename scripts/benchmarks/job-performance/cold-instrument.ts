/** Instrument only an isolated source snapshot; never rewrites the application checkout. */
import ts from 'typescript';
import {resolve,join} from 'node:path';
import {readFileSync,writeFileSync,cpSync,existsSync} from 'node:fs';
const source=resolve(process.argv[2]??''),destination=resolve(process.argv[3]??'');
if(!source.startsWith('/private/tmp/')||!destination.startsWith('/private/tmp/')||existsSync(destination))throw new Error('Use a fresh isolated source snapshot in /private/tmp.');
cpSync(source,destination,{recursive:true,dereference:false});
const files=[
 'src/lib/catalogue/trakt-identity.server.ts','src/lib/catalogue/tmdb-match.server.ts','src/lib/catalogue/service.server.ts',
 'src/lib/sync/values.server.ts','src/lib/core/tracking/service.server.ts','src/lib/providers/tmdb/connection.server.ts',
];
for(const file of files){
 const path=join(destination,file);let source=readFileSync(path,'utf8');
 const sf=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS),edits:{start:number;end:number;text:string}[]=[];
 for(const node of sf.statements){
  if(!ts.isFunctionDeclaration(node)||!node.body||!node.name||!node.modifiers?.some(x=>x.kind===ts.SyntaxKind.AsyncKeyword))continue;
  const label=file.split('/').at(-1)+'#'+node.name.text;
  edits.push({start:node.body.getStart(sf),end:node.body.end,text:'{ return await ((globalThis as any).__coastColdSpan??((_name:string,work:()=>unknown)=>work()))('+JSON.stringify(label)+',async()=>'+node.body.getText(sf)+'); }'});
 }
 for(const edit of edits.reverse())source=source.slice(0,edit.start)+edit.text+source.slice(edit.end);
 writeFileSync(path,source);
}
console.log('Instrumented isolated source: '+destination);

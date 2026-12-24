import { readFileSync } from 'node:fs';
import ts from 'typescript';

// Check the real Svelte script/props without requiring a production checkout build.
// Stub only the framework macro and the icon-name import; browser tests exercise the renderer.
const script = readFileSync(new URL('StrictButton.svelte',import.meta.url),'utf8')
  .split('<script lang="ts">')[1].split('</script>')[0]
  .replace(/^\s*import .+;\s*$/gm,'');
const file = new URL('button-contract.virtual.ts',import.meta.url).pathname;
const source = [
  "type IconName = 'play' | 'pause' | 'check' | 'refresh' | 'more';",
  'declare function $props<T>(): T;',
  'declare function $derived<T>(value:T): T;',
  'declare namespace $derived { function by<T>(read:()=>T): T; }',
  script,
  'declare function accepts(props: Props): void;',
  'accepts({contentSpec:{text:"Save"}});',
  'accepts({actionSize:"badge",finish:"clear",contentSpec:{text:"Preview"}});',
  'accepts({actionSize:"large",contentSpec:{icon:"play",label:"Play"}});',
  'accepts({actionSize:"regular",contentSpec:{text:"Play",icon:"play"},active:true,activeMode:"action",activeLabel:"Pause",activeIcon:"pause"});',
  'accepts({contentSpec:{text:"Save"},busy:true,busyIcon:"refresh",busyLabel:"Saving"});',
  'accepts({contentSpec:{text:"Options"},active:true,popup:"menu"});',
  '// @ts-expect-error layout belongs to a wrapper',
  'accepts({contentSpec:{text:"Save"},class:"local"});',
  '// @ts-expect-error no inline styles',
  'accepts({contentSpec:{text:"Save"},style:"padding:0"});',
  '// @ts-expect-error large is icon only',
  'accepts({actionSize:"large",contentSpec:{text:"Play"}});',
  '// @ts-expect-error icon only needs an accessible name',
  'accepts({contentSpec:{icon:"play"}});',
  '// @ts-expect-error toggle name must stay stable',
  'accepts({active:true,activeLabel:"Unmute",contentSpec:{text:"Mute"}});',
  '// @ts-expect-error a passive badge cannot activate',
  'accepts({static:true,onclick:()=>{},contentSpec:{text:"Year"}});',
  '// @ts-expect-error a passive badge cannot be an in-progress action',
  'accepts({static:true,busy:true,contentSpec:{text:"Year"}});',
  '// @ts-expect-error a link cannot submit a form',
  'accepts({href:"/help",type:"submit",contentSpec:{text:"Help"}});'
].join('\n');
const options = {strict:true,noEmit:true,target:ts.ScriptTarget.ESNext,types:[],skipLibCheck:true};
const host = ts.createCompilerHost(options);
const getSourceFile = host.getSourceFile.bind(host);
host.getSourceFile=(name,...args)=>name===file?ts.createSourceFile(name,source,ts.ScriptTarget.ESNext,true):getSourceFile(name,...args);
const errors=ts.getPreEmitDiagnostics(ts.createProgram([file],options,host));
if(errors.length)throw Error(ts.formatDiagnosticsWithColorAndContext(errors,{
  getCanonicalFileName:name=>name,getCurrentDirectory:()=>process.cwd(),getNewLine:()=>'\n'
}));
console.log('Strict Button prop contract checks passed');

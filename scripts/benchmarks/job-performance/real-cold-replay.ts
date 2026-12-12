import {createHash} from 'node:crypto';
import {readFile,appendFile} from 'node:fs/promises';
import {resolve} from 'node:path';

export type RecordedResponse={provider:string;key:string;filename:string;status:number;headers:Record<string,string>;repeat:number;observedAt:string;decodedBytes:number;sha256?:string;source?:'captured'|'derived-frozen-history'|'captured-post-baseline-exact-miss'};
export type ColdReplayManifest={version:1;baselineCommit:string;sourceDirectory:string;sourceBoundary:string;selected:Record<string,RecordedResponse>;versions:Record<string,RecordedResponse[]>;historyCensus?:{pages:number;records:number;verifiedAgainstCompletedStage:boolean;verification?:'completed-engine-receipt-and-captured-watched-fences'|'completed-durable-stage';startedAt:string;completedAt:string;historyDoneObservedAt?:string|null;derived250IdentityAndTimestampVerified?:boolean;identityAndTimeSha256?:string};};
export function logicalRequest(input:RequestInfo|URL,init?:RequestInit){
 const method=String(init?.method??(input instanceof Request?input.method:'GET')).toUpperCase();
 const url=new URL(input instanceof Request?input.url:String(input));
 const host=new Headers(init?.headers??(input instanceof Request?input.headers:undefined)).get('host');
 if(host)url.host=host;
 const tls=(init as any)?.tls?.serverName;
 if(tls&&url.hostname!==tls)throw new Error('Replay rejected an inconsistent TLS authority.');
 for(const name of ['api_key','access_token','token'])url.searchParams.delete(name);
 return {method,url,key:createHash('sha256').update(method+' '+url.href).digest('hex')};
}
export class ColdReplayMiss extends Error{
 constructor(readonly requestedUrl:string,readonly requestKey:string){super('The frozen dataset has no recorded response for this read.');this.name='ColdReplayMiss';}
}
export class ColdReplayIncomplete extends Error{
 constructor(readonly missingReads:number){super('Offline replay stopped because its frozen dataset is incomplete.');this.name='ColdReplayIncomplete';}
}
export async function createColdReplay(manifestPath:string,options:{mode?:'frozen'|'sequence';missFile?:string;delayMs?:number}={}){
 const path=resolve(manifestPath);
 if(!path.startsWith('/private/tmp/coast-real-cold/'))throw new Error('Use a private frozen-import manifest.');
 const manifestBytes=await readFile(path);const manifestSha256=createHash('sha256').update(manifestBytes).digest('hex');
 const manifest:ColdReplayManifest=JSON.parse(manifestBytes.toString('utf8'));
 if(manifest.version!==1)throw new Error('Unsupported frozen-import manifest.');
 const cursors=new Map<string,number>();let requests=0,misses=0,bytes=0,blockedAfterFailure=0;let terminalError:Error|undefined;
 const assertNoMisses=()=>{if(misses)throw new ColdReplayIncomplete(misses);if(terminalError)throw terminalError;};
 const fetch=async(input:RequestInfo|URL,init?:RequestInit)=>{
  const request=logicalRequest(input,init);
  if(!['GET','HEAD'].includes(request.method))throw new Error('Offline replay rejects all outgoing mutations.');
  if(terminalError){blockedAfterFailure++;assertNoMisses();}
  requests++;
  let selected=manifest.selected[request.key];
  if(options.mode==='sequence'){
   const versions=manifest.versions[request.key],next=cursors.get(request.key)??0;
   if(versions?.length){selected=versions[Math.min(next,versions.length-1)];cursors.set(request.key,next+1);}
  }
  if(!selected){
   misses++;
   if(options.missFile){const output=resolve(options.missFile);if(!output.startsWith('/private/tmp/coast-real-cold/'))throw new Error('Keep unrecorded read paths private.');await appendFile(output,JSON.stringify({at:new Date().toISOString(),provider:request.url.hostname,key:request.key,url:request.url.href,method:request.method})+'\n',{mode:0o600});}
   terminalError=new ColdReplayMiss(request.url.href,request.key);throw terminalError;
  }
  const file=resolve(manifest.sourceDirectory,selected.filename);
  if(!file.startsWith(resolve(manifest.sourceDirectory)+'/')){terminalError=new Error('Replay file escaped its frozen source.');throw terminalError;}
  const data=await readFile(file);
  if(selected.sha256&&createHash('sha256').update(data).digest('hex')!==selected.sha256){terminalError=new Error('A frozen response changed.');throw terminalError;}
  if(options.delayMs)await Bun.sleep(options.delayMs);
  bytes+=data.byteLength;
  return new Response(request.method==='HEAD'||[204,205,304].includes(selected.status)?null:data,{status:selected.status,headers:{...selected.headers,'content-length':String(data.byteLength)}});
 };
 return {manifest,fetch,assertNoMisses,async runChunk<T>(work:()=>Promise<T>):Promise<T>{try{return await work();}finally{assertNoMisses();}},metrics:()=>({requests,misses,bytes,blockedAfterFailure,terminalFailure:!!terminalError||misses>0,manifestSha256,networkRequests:0}),reset(){cursors.clear();requests=0;misses=0;bytes=0;blockedAfterFailure=0;terminalError=undefined;}};
}

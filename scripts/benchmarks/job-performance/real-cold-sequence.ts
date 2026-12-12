import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
const root='/private/tmp/coast-real-cold';
const followups=process.argv.includes('--trakt-followups');
const controlPaths=process.argv.slice(2).filter(path=>!path.startsWith('--')).map(path=>resolve(path));
if(![1,2].includes(controlPaths.length)||controlPaths.some(path=>!path.startsWith(root+'/')))throw new Error('Supply the prepared Trakt control and optionally the cancelled Jellyfin control.');
const [trakt,jellyfin]=await Promise.all(controlPaths.map(async path=>JSON.parse(await readFile(path,'utf8'))));
if(trakt.provider!=='trakt'||jellyfin&&jellyfin.provider!=='jellyfin')throw new Error('Unexpected benchmark controls.');
const report=join(root,'sequence.json');
const state:Record<string,unknown>={startedAt:new Date().toISOString(),phase:'waiting for full Trakt baseline',exclusiveBenchmarkWindow:'reserved',exclusiveBenchmarkWindowReleased:false,traktControl:controlPaths[0],jellyfinControl:controlPaths[1]??null,cancelled:['Full Jellyfin baseline: user changed benchmark scope. No Jellyfin source requests were started.'],completed:[]};
const retain=()=>writeFile(report,JSON.stringify(state,null,2)+'\n',{mode:0o600});
await retain();
const deadline=Date.now()+24*3600000;
async function waitForTrakt(){
  for(;;){
    const progress=JSON.parse(await readFile(join(trakt.runDirectory,'progress.json'),'utf8'));
    if(progress.status==='failed')throw new Error('The Trakt baseline stopped; its durable database and captured observations are retained.');
    if(progress.status==='finished'){
      if(!progress.completedJobs.some((job:any)=>job.kind==='trakt.import')||trakt.traktImport?.lists&&!progress.completedJobs.some((job:any)=>job.kind==='trakt.lists-import'))throw new Error('Trakt baseline completion receipt is incomplete.');
      if(progress.blockedWrites||progress.counts.outbound_jobs)throw new Error('The read-only import boundary needs review.');
      return;
    }
    if(Date.now()>deadline)throw new Error('Cold import monitor reached its bounded24-hour deadline.');
    await Bun.sleep(5000);
  }
}
async function run(controlPath:string,extra:string[],log:string){
  const output=await Bun.file(join(root,log)).writer();
  const child=Bun.spawn([process.execPath,'scripts/benchmarks/real-cold-case.ts',controlPath,...extra],{cwd:trakt.source,stdout:'pipe',stderr:'pipe'});
  const drain=async(stream:ReadableStream<Uint8Array>)=>{for await(const chunk of stream)output.write(chunk);};
  const [code]=await Promise.all([child.exited,drain(child.stdout),drain(child.stderr)]);await output.end();
  if(code)throw new Error('The isolated '+log.replace('.log','')+' run stopped; inspect its sanitized receipt.');
}
try{
  await waitForTrakt();(state.completed as string[]).push('trakt cold baseline');
  if(followups){
    state.phase='separate Trakt read-only follow-ups';await retain();console.log(JSON.stringify({phase:state.phase}));
    await run(controlPaths[0],['--followups'],'trakt-followups.log');(state.completed as string[]).push('separate Trakt follow-ups');
  }
  state.exclusiveBenchmarkWindow='released';state.exclusiveBenchmarkWindowReleased=true;
  state.releaseReason='Full Trakt baseline completed; Jellyfin baseline cancelled before starting.';
  state.phase='complete';state.finishedAt=new Date().toISOString();await retain();console.log(JSON.stringify({phase:state.phase,completed:state.completed}));
}catch(error){state.phase='stopped';state.error=error instanceof Error?error.message:'Unknown monitor error';state.finishedAt=new Date().toISOString();await retain();console.log(JSON.stringify({phase:state.phase,error:state.error}));process.exitCode=1;}

import {readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {createColdReplay} from './real-cold-replay';
const path=resolve(process.argv[2]??'');
if(!path.startsWith('/private/tmp/coast-real-cold/'))throw new Error('Offline imports require a private prepared control.');
const control=JSON.parse(await readFile(path,'utf8'));
const options=control.offlineReplay;
if(!options?.manifest||!['native','unpaced'].includes(options.pacing)||!['ordinary','grouped'].includes(options.engine))throw new Error('Missing explicit offline-only replay profile.');
let resume:any;
if(options.resumeFromControl){
 const previousPath=resolve(options.resumeFromControl);if(!previousPath.startsWith('/private/tmp/coast-real-cold/'))throw new Error('Keep diagnostic resume controls private.');
 const previous=JSON.parse(await readFile(previousPath,'utf8'));
 resume=JSON.parse(await readFile(join(previous.runDirectory,'progress.json'),'utf8'));
 if(previous.databaseUrl!==control.databaseUrl||previous.connectionId!==control.connectionId||previous.accountGeneration!==control.accountGeneration||previous.offlineReplay?.engine!==options.engine||resume.status!=='failed'||!['ColdReplayBudgetExceeded','ColdReplayIncomplete'].includes(resume.error?.name))throw new Error('Only the same failed bounded diagnostic may resume its durable cursor.');
 const identityPaths=['src/lib/catalogue/service.server.ts','src/lib/catalogue/trakt-identity.server.ts','src/lib/providers/trakt/adapter.server.ts','src/lib/sync/trakt-import.server.ts','src/lib/sync/trakt-staging.server.ts','src/lib/server/security/provider-fetch.ts','src/lib/server/security/request-priority.ts'];
 if(options.engine==='grouped')identityPaths.push('src/lib/sync/grouped-import-experiment.server.ts');
 const priorIdentity=createHash('sha256').update(JSON.stringify(await Promise.all(identityPaths.map(async path=>[path,createHash('sha256').update(await readFile(join(previous.source,path))).digest('hex')])))).digest('hex');
 if(options.sourceIdentity!==priorIdentity)throw new Error('Do not change algorithms while resuming diagnostic source stages.');
}
const replay=await createColdReplay(options.manifest,{mode:'frozen',missFile:options.missFile});
const shared=globalThis as any;shared.__coastColdReplayResume=resume;
shared.__coastColdReplayUnpaced=options.pacing==='unpaced';
const deadline=options.maxElapsedMs?Date.now()+options.maxElapsedMs:Infinity;
shared.__coastColdReplayAssert=()=>{replay.assertNoMisses();if(Date.now()>deadline){const error=new Error('Bounded offline readiness probe reached its application budget.');error.name='ColdReplayBudgetExceeded';throw error;}};
shared.__coastColdReplayMetrics=()=>({...replay.metrics(),fakeDnsCalls:shared.__coastColdReplayDnsCalls??0,resumedDiagnosticOnly:!!resume,budgetExceeded:Date.now()>deadline,pacing:options.pacing,engine:options.engine,boundary:options.pacing==='unpaced'?'Unpaced offline frozen-response application ceiling. Provider intervals and extra650ms are disabled only in this private snapshot. Filesystem reads/SHAchecks remain; not real HTTP or production latency.':'Offline frozen-response replay retaining native provider pacing, with no actual network latency. Not actual live transport.'});
globalThis.fetch=Object.assign(replay.fetch,{preconnect:()=>{}}) as typeof globalThis.fetch;

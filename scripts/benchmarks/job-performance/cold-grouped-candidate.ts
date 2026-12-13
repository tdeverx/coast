/** Build only isolated grouped import research, preserving the validated production overlay. */
import {resolve,join} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import {applyGroupedPrivateTransform} from './trakt-grouped-private-candidate';
import {applyGroupedTrackingTransform} from './trakt-grouped-tracking-candidate';
import {applyGroupedGenericTransform} from './trakt-grouped-generic-candidate';
const source=resolve(process.argv[2]??''),destination=resolve(process.argv[3]??'');
const created=Bun.spawnSync([process.execPath,resolve(import.meta.dir,'cold-public-prefetch-candidate.ts'),source,destination,'serial'],{stdout:'pipe',stderr:'pipe',env:process.env});
if(created.exitCode)throw new Error(created.stderr.toString());
applyGroupedPrivateTransform(destination);
if(process.env.COAST_GROUPED_PERSONAL_RUNTIME_FALLBACK==='1'){const file=join(destination,'src/lib/sync/trakt-import.server.ts'),source=readFileSync(file,'utf8'),at=source.indexOf('export function createGroupedPrivateApplier');if(at<0)throw new Error('Grouped private helper not found.');const head=source.slice(0,at),body=source.slice(at);if(!body.includes("const duration = (item.runtimeMinutes || 0) * 60;"))throw new Error('Private duration source changed.');writeFileSync(file,head+body.replace("const duration = (item.runtimeMinutes || 0) * 60;","const duration = (item.runtimeMinutes ?? record.movie?.runtime ?? record.episode?.runtime ?? 0) * 60;"));}

let generic:any,tracking:any;
if(process.env.COAST_GROUPED_DEFER_ANCESTORS==='1')tracking=applyGroupedTrackingTransform(destination);
if(process.env.COAST_GROUPED_GENERIC_ALIAS==='1'||process.env.COAST_GROUPED_GENERIC_IDENTITY_ONLY==='1'){const originalIdentity=readFileSync(join(destination,'src/lib/catalogue/trakt-identity.server.ts'),'utf8');generic=applyGroupedGenericTransform(destination);if(process.env.COAST_GROUPED_GENERIC_IDENTITY_ONLY==='1'){const count=originalIdentity.split('}, { mediaId: verified.saved.id });').length-1;if(count!==2)throw new Error('Trakt identity-only source changed.');writeFileSync(join(destination,'src/lib/catalogue/trakt-identity.server.ts'),originalIdentity.replaceAll('}, { mediaId: verified.saved.id });','}, { mediaId: verified.saved.id, identityOnly:true });'));}}
const planner=readFileSync(resolve(import.meta.dir,'trakt-grouped-plan.ts'),'utf8').replace("'../../../src/lib/providers/trakt/adapter.server'","'#lib/providers/trakt/adapter.server.js'");
writeFileSync(join(destination,'src/lib/sync/grouped-plan-experiment.ts'),planner);
let groupedModule=readFileSync(resolve(import.meta.dir,'cold-grouped-stage-module.ts'),'utf8');
if(tracking){groupedModule="import {withGroupedImportedAncestorBatch} from '#lib/core/tracking/service.server.js';\n"+groupedModule;groupedModule=groupedModule.replace('await db.transaction(async tx=>{\n     await lockFeaturePolicyInTransaction','await db.transaction(async tx=>withGroupedImportedAncestorBatch(tx,userId,async()=>{\n     await lockFeaturePolicyInTransaction').replace('\n    });\n    activeReady','\n    }));\n    activeReady');}
if(process.env.COAST_GROUPED_BATCH_RECEIPTS==='1'){
 groupedModule=groupedModule.replace('for(const source of batch){let acknowledged=false;',`const receipts:Array<{source:Source;mediaId:string|null;decision:string;unmatched:number}>=[];
     for(const source of batch){let acknowledged=false;`);
 const begin=groupedModule.indexOf('commit:async(store,mediaId,decision,unmatched=0)=>{');
 const finish=groupedModule.indexOf('\n      };',begin);
 if(begin<0||finish<0)throw new Error('Research receipt source changed.');
 groupedModule=groupedModule.slice(0,begin)+`commit:async(_store,mediaId,decision,unmatched=0)=>{receipts.push({source,mediaId,decision,unmatched});acknowledged=true;},
       skipUnmatched:async()=>{receipts.push({source,mediaId:null,decision:'unmatched',unmatched:1});acknowledged=true;},`+groupedModule.slice(finish);
 const fallback=`if(!acknowledged){await assertLease(tx,userId,connectionId);await tx.update(records).set({applied:true}).where(recordKey);}`;
 if(!groupedModule.includes(fallback))throw new Error('Research fallback changed.');
 groupedModule=groupedModule.replace(fallback,`if(!acknowledged)receipts.push({source,mediaId:null,decision:'skip',unmatched:0});`);
 const end=`\n    activeReady=undefined;`;
 const batchEnd=groupedModule.lastIndexOf(tracking?'\n    }));'+end:'\n    });'+end);
 if(batchEnd<0)throw new Error('Research batch end changed.');
 groupedModule=groupedModule.slice(0,batchEnd)+`
     await assertLease(tx,userId,connectionId);
     await tx.execute(sql\`update trakt_import_records target set applied=true,observed_media_id=input.media_id from (values \${sql.join(receipts.map(({source,mediaId})=>sql\`(\${source.stage.id}::uuid,\${source.row.ordinal}::integer,\${mediaId}::uuid)\`),sql\`,\`)}) as input(stage_id,ordinal,media_id) where target.stage_id=input.stage_id and target.ordinal=input.ordinal\`);
     const totals=new Map<string,{imported:number;review:number;unmatched:number}>();for(const receipt of receipts){const sum=totals.get(receipt.source.stage.id)??{imported:0,review:0,unmatched:0};sum.imported+=receipt.decision==='remote'?1:0;sum.review+=receipt.decision==='conflict'?1:0;sum.unmatched+=receipt.unmatched;totals.set(receipt.source.stage.id,sum);}
     await tx.execute(sql\`update trakt_import_stages target set imported=target.imported+input.imported,review=target.review+input.review,unmatched=target.unmatched+input.unmatched,updated_at=now() from (values \${sql.join([...totals].map(([stageId,sum])=>sql\`(\${stageId}::uuid,\${sum.imported}::integer,\${sum.review}::integer,\${sum.unmatched}::integer)\`),sql\`,\`)}) as input(stage_id,imported,review,unmatched) where target.id=input.stage_id\`);`+groupedModule.slice(batchEnd);
}
writeFileSync(join(destination,'src/lib/sync/grouped-import-experiment.server.ts'),groupedModule);
const path=join(destination,'src/lib/sync/trakt-staging.server.ts');let text=readFileSync(path,'utf8');
if(!text.includes('async function assertLease(')||!text.includes("if(stage.phase==='applying'){"))throw new Error('Staged import source changed; review the grouped transform.');
text=text.replace('async function assertLease(','export async function assertLease(').replace('async function acknowledgeConfirmedRecords(', 'export async function acknowledgeConfirmedRecords(').replace('apply:(record:TraktRecord, commit:StageCommit)=>Promise<boolean|void>;','apply:(record:TraktRecord, commit:StageCommit)=>Promise<boolean|void>;\n  fetchOnly?:boolean;');
text=text.replace("if(stage.phase==='applying'){", "if(stage.phase==='applying'){\n      if(options.fetchOnly)return {stageId:stage.id,generation:stage.accountGeneration,imported:stage.imported,review:stage.review,unmatched:stage.unmatched};");
writeFileSync(path,text);
const manifest=JSON.parse(readFileSync(join(destination,'cold-snapshot.json'),'utf8'));manifest.mode='grouped-research';manifest.genericAliasOnly=!!generic;manifest.genericStrategy=process.env.COAST_GROUPED_GENERIC_IDENTITY_ONLY==='1'?'existing-identityOnly+season-memo':generic?'custom-CAS+season-memo':'original';manifest.genericTransforms=generic;manifest.personalRuntimeFallback=process.env.COAST_GROUPED_PERSONAL_RUNTIME_FALLBACK==='1';manifest.batchReceipts=process.env.COAST_GROUPED_BATCH_RECEIPTS==='1';manifest.ancestorDeferral=!!tracking;manifest.trackingTransform=tracking;manifest.boundary='Research: full durable source fetch/organization, generic metadata4root groups, then canonical-root private batches20 using actual callbacks and original final census/list cleanup. Metadata-only mode retains original private application. No production architecture acceptance.';
writeFileSync(join(destination,'cold-snapshot.json'),JSON.stringify(manifest,null,2)+'\n');console.log('Isolated grouped import research: '+destination);

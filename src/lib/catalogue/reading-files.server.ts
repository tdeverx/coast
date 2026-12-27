import {and,eq,inArray,sql} from 'drizzle-orm';
import {getDb} from '#lib/server/db/index.js';
import {availability,providerItems,providerConnections,providerInstances,users,workEditions,readingWorks,workIdentifiers} from '#lib/server/db/schema.js';
import {assertJobLease,jobExecution,JobYield} from '#lib/server/queue/execution.js';
import {AppError} from '#lib/server/security/errors.js';
import {bookFormat,jellyfinComicVineId,jellyfinOpenLibraryId,type JellyfinBook} from '#lib/providers/jellyfin/reading.server.js';
import {jellyfinItemKey} from '#lib/providers/jellyfin/paging.js';
import {jellyfinAddedDate} from '#lib/providers/jellyfin/added-date.server.js';
import {readingWorkForEdition} from '#lib/providers/reading.server.js';
import type {ReadingIdentity} from '#lib/reading/model.js';

export class ReadingFileIdentityConflict extends AppError {
 constructor(public readonly newlyHeld: boolean) {
  super(409,'This file has conflicting title identifiers. Correct its Jellyfin metadata and rescan before reading.','reading_identity_conflict');
 }
}
/** The identifier Jellyfin gives for a file: an exact work or issue, or an edition that still needs a lookup. */
export function readingFileIdentifier(book:JellyfinBook):ReadingIdentity|string|null{
 const ids=Object.fromEntries(Object.entries(book.ProviderIds).map(([key,value])=>[key.toLowerCase(),value]));
 const comic=jellyfinComicVineId(ids.comicvine);if(comic)return {provider:'comic-vine',externalId:comic};
 const library=jellyfinOpenLibraryId(ids.openlibrary);
 if(library?.endsWith('W'))return {provider:'openlibrary',externalId:library};
 const edition=library??ids.isbn?.replace(/[ -]/g,'').toUpperCase();
 return edition&&/^(?:OL[1-9][0-9]{0,19}M|[0-9]{9}[0-9X]|[0-9]{13})$/.test(edition)?edition:null;
}
/** Resolve exact references before opening a transaction; edition lookups use the shared provider cache. */
export async function readingFileReference(book:JellyfinBook,resolveEdition=true):Promise<ReadingIdentity|null>{
 const edition=readingFileIdentifier(book);
 if(typeof edition!=='string')return edition;
 if(!resolveEdition)return null;
 const externalId=await readingWorkForEdition(edition);return externalId?{provider:'openlibrary',externalId}:null;
}
type ReadingAccount = {userId:string;connectionId:string;instanceId:string;generation:string;expectedResetId?:string|null};
type ReadingTx = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];
async function lockReadingAccount(tx:ReadingTx, {userId,connectionId,instanceId,generation,expectedResetId}:ReadingAccount) {
  const [account]=await tx.select({connection:providerConnections}).from(providerConnections).innerJoin(providerInstances,eq(providerInstances.id,providerConnections.instanceId)).innerJoin(users,eq(users.id,providerConnections.userId)).where(and(eq(providerConnections.id,connectionId),eq(providerConnections.userId,userId),eq(providerConnections.instanceId,instanceId),eq(providerConnections.accountGeneration,generation),eq(providerConnections.status,'connected'),eq(providerInstances.enabled,true),eq(users.disabled,false))).for('update',{of:providerConnections});
  if(!account)throw new AppError(410,'This connected account changed.');
  if(expectedResetId!==undefined&&(account.connection.settings.userSyncResetId??null)!==expectedResetId)throw new JobYield();
  await assertJobLease(tx,true);
}

function openLibraryEdition(book:JellyfinBook) {
 const id=jellyfinOpenLibraryId(Object.entries(book.ProviderIds).find(([key])=>key.toLowerCase()==='openlibrary')?.[1]);
 return id?.endsWith('M')?id:undefined;
}

/** Batch exact renewals and first files for unambiguous shared works.
 * Replacements, partial links and conflicting identifiers still require
 * observeReadingFile, including its durable quarantine. */
export async function renewReadingFiles(account:ReadingAccount, files:{book:JellyfinBook;version:string}[],
  access:boolean, scanId:string|undefined, kinds:string[]) {
 const {instanceId,userId,connectionId}=account;
 const incoming:{key:string;version:string;format:string;title:string;added?:string;editionId?:string;provider:string;external:string}[]=[];
 for (const {book,version} of files) {
  const format=bookFormat(book);
  if (!format) continue;
  const reference=await readingFileReference(book,false);
  if (!reference) continue;
  incoming.push({key:jellyfinItemKey(book.Id),version,format,title:book.Name??'',added:jellyfinAddedDate(book.DateCreated),
    editionId:openLibraryEdition(book),provider:reference.provider,external:reference.externalId});
 }
 if (!kinds.length || !incoming.length || new Set(incoming.map(row=>row.key)).size!==incoming.length) return new Set<string>();
 return getDb().transaction(async tx=>{
  const source=sql`jsonb_to_recordset(${JSON.stringify(incoming)}::jsonb)
    as i(key text,version text,format text,title text,added text,"editionId" text,provider text,external text)`;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${'reading-file:'+instanceId+':'}||i.key,0))
    from ${source} order by i.key`);
  await lockReadingAccount(tx,account);
  const candidates=await tx.execute<{key:string;id:string;fresh:boolean;work:string;kind:'book'|'comic';version:string;format:string}>(sql`
    select i.key,coalesce(p.id,gen_random_uuid()) as id,p.id is null as fresh,w.id as work,w.kind,i.version,i.format
    from ${source}
    join work_identifiers x on x.provider=i.provider and x.external_id=i.external
    join reading_works w on w.id=x.work_id and w.kind=x.kind
    left join provider_items p on p.instance_id=${instanceId} and p.external_id=i.key
    left join work_editions e on e.instance_id=${instanceId} and e.external_id=i.key
    where w.kind in (${sql.join(kinds.map(k=>sql`${k}`),sql`,`)})
      and ((p.id is null and e.id is null) or (
        p.media_id=w.id and p.kind=w.kind and e.work_id=w.id
        and e.metadata->>'version'=i.version and e.metadata->>'identityConflict'='false' and e.format=i.format
        and e.metadata->>'openLibraryEditionId' is not distinct from i."editionId"
        and p.snapshot->>'version'=i.version and p.snapshot->>'title'=i.title and p.snapshot->>'format'=i.format
        and (i.added is null or p.snapshot->>'addedAt'=i.added)))
      and not exists(select 1 from work_identifiers other where other.provider=i.provider and other.external_id=i.external
        and other.kind in ('book','comic') and other.work_id<>w.id)
      and not exists(select 1 from work_editions other where other.instance_id=${instanceId}
        and replace(lower(other.external_id),'-','')=i.key and other.id is distinct from e.id)
      and not exists(select 1 from provider_items other where other.instance_id=${instanceId}
        and replace(lower(other.external_id),'-','')=i.key and other.id is distinct from p.id)`);
  // A worker can yield at any gap. Publishing a later file's scan ID now
  // would make the resumed page look like a duplicate during validation.
  let matches=Array.from(candidates);
  if(access&&scanId&&jobExecution.getStore()&&matches.length<files.length){
   const known=new Set(matches.map(row=>row.key));
   const gap=files.findIndex(({book})=>!known.has(jellyfinItemKey(book.Id)));
   if(gap>=0){
    const prefix=new Set(files.slice(0,gap).map(({book})=>jellyfinItemKey(book.Id)));
    matches=matches.filter(row=>prefix.has(row.key));
   }
  }
  if(matches.length) {
   const known=matches.filter(row=>!row.fresh),fresh=matches.filter(row=>row.fresh);
   if(known.length)await tx.update(providerItems).set({lastSeenAt:new Date()}).where(inArray(providerItems.id,known.map(row=>row.id)));
   if(fresh.length){
    const filesByKey=new Map(incoming.map(file=>[file.key,file]));
    await tx.insert(workEditions).values(fresh.map(row=>({
     instanceId,workId:row.work,externalId:row.key,format:row.format,
     metadata:{version:row.version,identityConflict:false,openLibraryEditionId:filesByKey.get(row.key)!.editionId},
    })));
    await tx.insert(providerItems).values(fresh.map(row=>{
     const file=filesByKey.get(row.key)!;
     return {id:row.id,instanceId,mediaId:row.work,externalId:row.key,kind:row.kind,
      snapshot:{format:row.format,title:file.title,version:row.version,addedAt:file.added}};
    }));
   }
   if(access) {
    const source={reading:true,identityConflict:false};
    await tx.insert(availability).values(matches.map(row=>({userId,connectionId,mediaId:row.work,providerItemId:row.id,
      sourceId:'default',container:row.format,edition:row.version,state:'available' as const,scanId,source,verifiedAt:new Date()})))
      .onConflictDoUpdate({target:[availability.userId,availability.connectionId,availability.providerItemId,availability.sourceId],
       set:{mediaId:sql`excluded.media_id`,container:sql`excluded.container`,edition:sql`excluded.edition`,state:'available',scanId,source,verifiedAt:new Date()}});
   }
  }
  return new Set(matches.map(row=>row.key));
 });
}

/** Shared metadata is an exact file link; access observations always belong to an authenticated user. */
export async function observeReadingFile(input:{userId:string;connectionId:string;instanceId:string;generation:string;workId:string;book:JellyfinBook;edition:string;scanId?:string;access?:boolean;expectedResetId?:string|null;reference?:ReadingIdentity|null}){
 const {userId,connectionId,instanceId,generation,workId,book,edition,scanId}=input,format=bookFormat(book);
 if(!format)return;
 const key=jellyfinItemKey(book.Id);
 let reference=input.reference;
 if(reference===undefined){
  // An unchanged, verified file already has a durable work identity. Opening it
  // still checks Jellyfin access and direct IDs, but needs no metadata service.
  const [linked]=await getDb().select({id:workEditions.id}).from(workEditions).where(and(
   eq(workEditions.instanceId,instanceId),eq(workEditions.workId,workId),
   sql`replace(lower(${workEditions.externalId}),'-','')=${key}`,
   sql`${workEditions.metadata}->>'version'=${edition} and coalesce(${workEditions.metadata}->>'identityConflict','false')<>'true'`
  )).limit(1);
  reference=await readingFileReference(book,!linked);
 }
 const result=await getDb().transaction(async tx=>{
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`reading-file:${instanceId}:${key}`},0))`);
  await lockReadingAccount(tx,{userId,connectionId,instanceId,generation,expectedResetId:input.expectedResetId});
  const [work]=await tx.select({kind:readingWorks.kind}).from(readingWorks).where(eq(readingWorks.id,workId));if(!work)throw new AppError(404,'Reading work not found.');
  const editions=await tx.select().from(workEditions).where(and(eq(workEditions.instanceId,instanceId),sql`replace(lower(${workEditions.externalId}),'-','')=${key}`)).orderBy(workEditions.id);
  const mappings=await tx.select().from(providerItems).where(and(eq(providerItems.instanceId,instanceId),sql`replace(lower(${providerItems.externalId}),'-','')=${key}`)).orderBy(providerItems.id);
  const identities=reference?await tx.select().from(workIdentifiers).where(sql`(${workIdentifiers.workId}=${workId} and ${workIdentifiers.provider}=${reference.provider}) or (${workIdentifiers.provider}=${reference.provider} and ${workIdentifiers.externalId}=${reference.externalId} and ${workIdentifiers.kind} in ('book','comic'))`):[];
  const conflict=editions.some(row=>row.workId!==workId)||mappings.some(row=>row.mediaId!==workId)||!!reference&&(
   identities.some(row=>row.workId!==workId&&row.externalId===reference.externalId)||identities.some(row=>row.workId===workId)&&!identities.some(row=>row.workId===workId&&row.externalId===reference.externalId))
   ||editions.some(row=>row.metadata.identityConflict===true)&&(!reference||!identities.some(row=>row.workId===workId&&row.externalId===reference.externalId));
  if(conflict){
   // Commit the quarantine, then report the conflict. Throwing inside this
   // transaction would roll back the hold and leave the stale file playable.
   const availabilityHeld = mappings.length ? await tx.update(availability).set({state:'unknown',
    source:sql`${availability.source} || '{"reading":true,"identityConflict":true}'::jsonb`,verifiedAt:new Date()})
    .where(and(inArray(availability.providerItemId,mappings.map(item=>item.id)),
     sql`(${availability.state}<>'unknown' or ${availability.source}->'identityConflict' is distinct from 'true'::jsonb)`))
    .returning({id:availability.id}) : [];
   const needsHold = editions.filter(row=>row.metadata.identityConflict!==true);
   if(needsHold.length){
    const jobId=jobExecution.getStore()?.id;
    await tx.update(workEditions).set({metadata:sql`${workEditions.metadata} || ${{identityConflict:true,...(jobId?{identityConflictJobId:jobId}:{})}}::jsonb`})
     .where(inArray(workEditions.id,needsHold.map(row=>row.id)));
   }
   return {conflict:true as const,newlyHeld:!!needsHold.length||!!availabilityHeld.length||(!editions.length&&!mappings.length)};
  }
  const existing=editions[0],previous=mappings[0];
  const libraryId=openLibraryEdition(book);
  const editionMetadata={version:edition,identityConflict:false,...(libraryId?{openLibraryEditionId:libraryId}:{})};
  if(existing)await tx.update(workEditions).set({format,metadata:editionMetadata}).where(eq(workEditions.id,existing.id));
  else await tx.insert(workEditions).values({workId,instanceId,externalId:key,format,metadata:editionMetadata});
  const snapshot={format,title:book.Name??'',version:edition,addedAt:jellyfinAddedDate(book.DateCreated)??previous?.snapshot.addedAt};
  const [item]=previous?await tx.update(providerItems).set({snapshot,lastSeenAt:new Date()}).where(eq(providerItems.id,previous.id)).returning():await tx.insert(providerItems).values({instanceId,externalId:key,mediaId:workId,kind:work.kind,snapshot,lastSeenAt:new Date()}).returning();
  if(input.access!==false)await tx.insert(availability).values({userId,connectionId,mediaId:workId,providerItemId:item.id,sourceId:'default',container:format,edition,state:'available',scanId,source:{reading:true,identityConflict:false},verifiedAt:new Date()}).onConflictDoUpdate({target:[availability.userId,availability.connectionId,availability.providerItemId,availability.sourceId],set:{container:format,edition,state:'available',scanId,source:{reading:true,identityConflict:false},verifiedAt:new Date()}});
  return {item};
 });
 if(result.conflict)throw new ReadingFileIdentityConflict(result.newlyHeld);
 return result.item;
}

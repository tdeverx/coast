import {getConfig} from '#lib/server/config.js';
import {and,eq,sql} from 'drizzle-orm';
import {getDb} from '#lib/server/db/index.js';
import {workEditions,readingWorks,workIdentifiers} from '#lib/server/db/schema.js';
import {getFeatureConfig,sharedProviderFeatures} from '#lib/server/features.js';
import {bookFormat,type JellyfinBook} from '#lib/providers/jellyfin/reading.server.js';
import {notifyAdministrators} from '#lib/server/notifications/index.js';
import {comicSetupNotice} from '#lib/providers/comic-vine/adapter.server.js';
import {readingProviderDetails} from '#lib/providers/reading.server.js';
import {importReading} from '#lib/catalogue/reading.server.js';
import {renewReadingFiles,observeReadingFile,ReadingFileIdentityConflict,readingFileIdentifier,readingFileReference} from '#lib/catalogue/reading-files.server.js';
import {embeddedIsbns,isbnReference} from './jellyfin-epub.server';
import {sourceEdition} from '#lib/reading/sessions.server.js';
import {jellyfinItemKey} from '#lib/providers/jellyfin/paging.js';
import {AppError} from '#lib/server/security/errors.js';
import {DomainError} from '#lib/core/errors.js';
import {ProviderHttpError} from '#lib/server/security/provider-fetch.js';
import {logDiagnostic,diagnosticErrorCode,classifyFailure} from '#lib/server/diagnostics/index.js';
import {networkDiagnosticCodes} from '#lib/diagnostics.js';
import {ProviderQueueBusyError,ProviderQueueTimeoutError} from '#lib/server/security/request-priority.js';
import {jobFailureDetail,tagDiagnosticStage} from '#lib/server/queue/index.js';
import {jobExecution} from '#lib/server/queue/execution.js';
type Context=Awaited<ReturnType<typeof import('#lib/providers/jellyfin/connection.server.js').getJellyfin>>;
type MetadataProvider='openlibrary'|'comic-vine';
// Keep errors from the independent screen traversal out of the book's
// metadata/identity failure handling, including a screen-side 404.
class ScreenTraversalFailure {
 constructor(readonly cause:unknown){}
}
class ReadingMetadataFailure {
 constructor(readonly cause:unknown,readonly provider:MetadataProvider){}
}
/** Exact plugin identifiers, an ISBN inside the EPUB or the user's explicit file link; never a title/filename guess. */
export async function importJellyfinReading(context:Context,books:JellyfinBook[],options:{
 access:boolean;scanId?:string;expectedResetId?:string|null;
 metadataState?:{comicSetup?:boolean};
 beforeComicLookup?:()=>Promise<void>;
 preserveComic?:(id:string)=>Promise<void>;
 checkpoint?:(processed:number)=>Promise<void>;
 deferMetadata?:(book:JellyfinBook,provider:MetadataProvider)=>Promise<void>;
}){
 const state=options.metadataState??{};
 const userId=options.access ? context.connection.userId : null;
 const config=userId ? await getFeatureConfig(userId) : await sharedProviderFeatures(await getConfig());let imported=0;
 const embedded=embeddedIsbns(context);
 async function importBook(book:JellyfinBook):Promise<number>{
  book={...book,Id:jellyfinItemKey(book.Id)};
  const [edition]=await getDb().select({work:readingWorks,metadata:workEditions.metadata}).from(workEditions).innerJoin(readingWorks,eq(readingWorks.id,workEditions.workId)).where(and(eq(workEditions.instanceId,context.instance.id),sql`replace(lower(${workEditions.externalId}),'-','')=${book.Id}`));
  const version=sourceEdition(context.instance.serverIdentity??context.instance.id,book);
  const unchanged=edition?.metadata.version===version&&edition.metadata.identityConflict!==true;
  let reference;
  try{reference=await readingFileReference(book,!unchanged);}
  catch(cause){throw new ReadingMetadataFailure(cause,'openlibrary');}
  let work=edition?.work;
  if(!work){
   if(!reference&&config.experimentalBooks&&bookFormat(book)==='epub'&&!readingFileIdentifier(book)){
    const isbns=await embedded.find(book,version);
    if(isbns.length){
     try{reference=await isbnReference(isbns);}
     catch(cause){throw new ReadingMetadataFailure(cause,'openlibrary');}
     if(!reference)await embedded.unmatched(book,version,isbns);
    }
   }
   if(!reference)return 0;
   const {provider,externalId}=reference;
   const kind=provider==='comic-vine'?'comic':'book';
   if(kind==='comic'&&!config.experimentalComics||kind==='book'&&!config.experimentalBooks&&!config.experimentalComics)return 0;
   const [saved]=await getDb().select({work:readingWorks}).from(workIdentifiers)
     .innerJoin(readingWorks,eq(readingWorks.id,workIdentifiers.workId))
     .where(and(eq(workIdentifiers.provider,provider),eq(workIdentifiers.externalId,externalId)));
   work=saved?.work;
   if(!work){
    // Setup can block new remote lookups, never an exact local match.
    if(provider==='comic-vine'&&state.comicSetup){
     await options.preserveComic?.(book.Id);
     return 0;
    }
    if(provider==='comic-vine'&&options.beforeComicLookup){
     try{await options.beforeComicLookup();}
     catch(cause){throw new ScreenTraversalFailure(cause);}
    }
    let metadata;
    try{metadata=await readingProviderDetails(kind,externalId);}
    catch(cause){
     const setup=cause instanceof AppError&&['comic_vine_not_configured','comic_vine_authentication'].includes(cause.code)
       ||cause instanceof ProviderHttpError&&(cause.status===401||cause.status===403);
     if(provider!=='comic-vine'||!setup)throw new ReadingMetadataFailure(cause,provider);
     const missing=cause instanceof AppError&&cause.code==='comic_vine_not_configured';
     await notifyAdministrators({sourceKey:comicSetupNotice,kind:'external-action',level:'persistent',
      title:missing?'Comic Vine needs an API key':'Comic Vine rejected access',
      body:'Check the Comic Vine API key in Integrations, then rescan Jellyfin to import new comics.'});
     state.comicSetup=true;
     await options.preserveComic?.(book.Id);
     return 0;
    }
    if(metadata.kind==='book'&&!config.experimentalBooks||metadata.kind==='comic'&&!config.experimentalComics)return 0;
    work=await importReading(metadata,userId);
   }
  }
  if(work.kind==='book'&&!config.experimentalBooks||work.kind==='comic'&&!config.experimentalComics)return 0;
  await observeReadingFile({userId:context.connection.userId,connectionId:context.connection.id,instanceId:context.instance.id,generation:context.connection.accountGeneration,workId:work.id,book,reference,edition:version,access:options.access,scanId:options.scanId,expectedResetId:options.expectedResetId});return 1;
 }
 const renewed=books.length>1 ? await renewReadingFiles({
   userId:context.connection.userId,connectionId:context.connection.id,instanceId:context.instance.id,
   generation:context.connection.accountGeneration,expectedResetId:options.expectedResetId,
 },books.map(book=>({book,version:sourceEdition(context.instance.serverIdentity??context.instance.id,book)})),
 options.access,options.scanId,[...(config.experimentalBooks?['book']:[]),...(config.experimentalComics?['comic']:[])]) : new Set<string>();
 for(const [index,book] of books.entries()){
  if(renewed.has(jellyfinItemKey(book.Id))){
   imported++;
   if(index+1===books.length||!renewed.has(jellyfinItemKey(books[index+1].Id)))await options.checkpoint?.(index+1);
   continue;
  }
  try{imported+=await importBook(book);}
  catch(error){
   if(error instanceof ScreenTraversalFailure)throw error.cause;
   const cause=error instanceof ReadingMetadataFailure?error.cause:error;
   const provider=error instanceof ReadingMetadataFailure?error.provider:'jellyfin';
   if(error instanceof ReadingMetadataFailure){
    const stage=`${error.provider}-metadata`;
    tagDiagnosticStage(cause,stage);
    const code=diagnosticErrorCode(cause);
    const transient=cause instanceof ProviderHttpError&&(cause.status===429||cause.status>=500)
      ||cause instanceof ProviderQueueBusyError||cause instanceof ProviderQueueTimeoutError
      ||cause instanceof Error&&cause.name==='TimeoutError'
      ||networkDiagnosticCodes.some(known=>known===code);
    if(transient&&options.deferMetadata){
     await options.deferMetadata({...book,Id:jellyfinItemKey(book.Id)},error.provider);
     const job=jobExecution.getStore();
     await logDiagnostic('warn',job?'job.item-skipped':'application.failed',{operation:'library',stage,provider,actionId:job?.id,jobKind:job?.kind,
      failure:classifyFailure(cause),status:cause instanceof ProviderHttpError?cause.status:undefined,errorCode:jobFailureDetail(cause,false).code,count:1});
     await options.checkpoint?.(index+1);
     continue;
    }
   }
   const missing=cause instanceof ProviderHttpError&&cause.status===404||cause instanceof AppError&&cause.status===404&&cause.code==='not_found';
   const conflict=(cause instanceof AppError||cause instanceof DomainError)&&['reading_identity_conflict','identity_conflict'].includes(cause.code);
   if(!missing&&!conflict)throw cause;
   if(!(cause instanceof ReadingFileIdentityConflict)||cause.newlyHeld){
    const job=jobExecution.getStore();
    await logDiagnostic(missing?'info':'warn',job?'job.item-skipped':'application.failed',{
     operation:'library',stage:'item-import',provider,actionId:job?.id,jobKind:job?.kind,
     errorCode:conflict?'catalogue.identity-conflict':'provider.item-unavailable',count:1,
    });
   }
  }
  await options.checkpoint?.(index+1);
 }
 return imported;
}

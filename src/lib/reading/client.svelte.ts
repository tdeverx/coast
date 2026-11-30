import { api, message, refreshAfterChange, isFeatureDisabled, ApiError } from '#lib/ui/client.js';
import { readingFormat, readingFileLabel, sameReadingLocation, type ReadingLocation, type ReadingSessionView, type ReadingPrepareInput } from './model';
export const reader = $state({session:null as ReadingSessionView|null,file:null as File|null,visible:false,loading:false,rendering:false,syncing:false,unsaved:false,error:'',location:null as ReadingLocation|null});
let move:((location:ReadingLocation)=>Promise<void>)|null=null;
let exit:(()=>Promise<void>)|null=null;
export function setReadingExit(transition:typeof exit){exit=transition;}
export async function hideReading(){const id=reader.session?.id;await exit?.().catch(()=>{});if(reader.session?.id===id)reader.visible=false;}
let generation=0, opening:AbortController|null=null;
function cancelOpening(){generation++;opening?.abort();opening=null;reader.loading=false;}
export function setReadingNavigator(navigate:typeof move){move=navigate;}
export async function alignReading(location:ReadingLocation|null){
 if(!location||sameReadingLocation(location,reader.location))return;
 if(move)await move(location);else await recordReading(location);
}
let sharedPosition:{sessionId:string;roomId:string;location:ReadingLocation}|null=null,publishing:Promise<void>|null=null;
/** Serialize shared locations too: an older revision retry must not undo a newer page turn. */
export function publishReading(roomId:string,location:ReadingLocation){
 const session=reader.session;if(!session||session.shared)return;
 sharedPosition={sessionId:session.id,roomId,location};reader.syncing=true;
 if(!publishing)publishing=(async()=>{
  try{
   const {syncedPlayer,canControlPlayback,syncedCommand}=await import('#lib/playback/synced/client.svelte.js');
   while(sharedPosition){const next=sharedPosition;sharedPosition=null;
    if(reader.session?.id===next.sessionId&&syncedPlayer.room?.id===next.roomId&&syncedPlayer.room.mediaId===reader.session.workId&&syncedPlayer.room.edition===reader.session.edition&&canControlPlayback())await syncedCommand('location',{location:next.location});
   }
  }finally{publishing=null;reader.syncing=false;}
 })();
}
let renderedShareId:string|undefined;
export function sharedReaderRendered(session:ReadingSessionView) {
 if(session.shared)renderedShareId=session.id;
}
async function sharedReadingRequest(session:ReadingSessionView,action:'heartbeat'|'close',signal?:AbortSignal){
 const rendered=renderedShareId===session.id;
 const response=await fetch(`/api/share/reading/${encodeURIComponent(session.id)}/${action}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(rendered?{rendered:true}:{}),signal});
 const value=await response.json().catch(()=>null);
 if(!response.ok)throw new ApiError(typeof value?.error==='string'?value.error:'This reading invitation is unavailable.',response.status);
 if(rendered && renderedShareId===session.id)renderedShareId=undefined;
}
export async function touchReadingSession(session:ReadingSessionView,signal?:AbortSignal){
 if(session.shared)return sharedReadingRequest(session,'heartbeat',signal);
 await api(`reading/sessions/${session.id}/heartbeat`,{},'POST',{signal});
}
async function retireSession(session:ReadingSessionView){
 await (session.shared?sharedReadingRequest(session,'close'):api(`reading/sessions/${session.id}/close`,{})).catch(()=>{});
 if(renderedShareId===session.id)renderedShareId=undefined;
}
function install(session:ReadingSessionView,file:File|null){reader.session=session;reader.file=file;reader.location=session.location;reader.visible=true;reader.unsaved=false;reader.error='';}
export async function openReading(workId:string,input?:{file:File}|{connectionId:string;externalId:string},signal?:AbortSignal,fromBeginning=false){
 cancelOpening();const epoch=generation,abort=new AbortController();opening=abort;reader.loading=true;if(!reader.unsaved)reader.error='';
 const current=()=>epoch===generation&&!abort.signal.aborted;
 const cancel=()=>abort.abort();signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)abort.abort();
 let prepared:ReadingSessionView|undefined,installed=false;
 try{
  let body:ReadingPrepareInput;
  if(input&&'file' in input){
   const format=readingFormat(input.file.name);if(!format)throw new Error(`Choose ${readingFileLabel}.`);
   const {readingFileIdentity}=await import('./reader/file-identity');
   if(!current())return;
   body={source:'local',format,edition:await readingFileIdentity(input.file,abort.signal)};
  }else body=input?{source:'jellyfin',connectionId:input.connectionId,externalId:input.externalId}:{source:'linked'};
  if(fromBeginning)body={...body,fromBeginning:true};
  if(!current())return;
  const session=prepared=await api<ReadingSessionView>(`reading/${workId}/session`,body,'POST',{signal:abort.signal});
  if(!current())return;
  // Keep the old party source alive until the replacement has been handed over.
  if(reader.location&&!await recordReading(reader.location))throw new Error(reader.error);
  if(!current())return;
  const {stopPlayback}=await import('#lib/playback/client.svelte.js');
  if(!current())return;
  await stopPlayback();if(!current())return;
  const {syncedPlayer,canControlPlayback,syncedCommand}=await import('#lib/playback/synced/client.svelte.js');
  if(!current())return;
  if(syncedPlayer.room&&!syncedPlayer.joining&&!syncedPlayer.changing&&canControlPlayback())await syncedCommand('item',{readingSessionId:session.id});
  if(!current())return;
  if(reader.session)await closeReading(false);
  if(!current())return;
  install(session,input&&'file' in input?input.file:null);installed=true;
 }catch(cause){if(current()){reader.error=message(cause);throw cause;}}
 finally{signal?.removeEventListener('abort',cancel);if(prepared&&!installed)await retireSession(prepared);if(epoch===generation&&opening===abort){opening=null;reader.loading=false;}}
}
export async function attachReading(session:ReadingSessionView,signal?:AbortSignal){
 if(signal?.aborted){await retireSession(session);return;}
 cancelOpening();const epoch=generation;
 let installed=false;
 try{
  if(reader.session)await closeReading(false);
  if(epoch!==generation||signal?.aborted)return;
  const {stopPlayback}=await import('#lib/playback/client.svelte.js');
  if(epoch!==generation||signal?.aborted)return;
  await stopPlayback();if(epoch!==generation||signal?.aborted)return;
  install(session,null);installed=true;
 }finally{if(!installed)await retireSession(session);}
}
export async function closeReading(cancelPendingOpening=true,save=true){
 if(cancelPendingOpening)cancelOpening();
 const session=reader.session;
 if(!session)return;
 const flushed=save?(reader.location?await recordReading(reader.location):await writing):true;
 if(!save)pending=null;
 if(flushed===false){reader.visible=true;throw new Error(reader.error);}
 if(save&&reader.visible)await exit?.().catch(()=>{});
 if(reader.session?.id!==session.id)return;
 reader.visible=false;reader.session=null;reader.file=null;reader.location=null;reader.unsaved=false;move=null;exit=null;
 await retireSession(session);if(!session.shared)await refreshAfterChange('reading');
}
type BookmarkSnapshot={id:string;location:ReadingLocation};
let writing:Promise<boolean>|null=null,pending:BookmarkSnapshot|null=null,acknowledged:BookmarkSnapshot|null=null,saveError='';
/** One writer retains its newest failed bookmark for a page turn, close or explicit retry. */
export function recordReading(location:ReadingLocation):Promise<boolean>{
 const session=reader.session;if(!session)return Promise.resolve(true);
 reader.location=location;session.location=location;
 if(session.shared){reader.unsaved=false;return Promise.resolve(true);}
 if(!writing&&acknowledged?.id===session.id&&sameReadingLocation(acknowledged.location,location)){
  pending=null;reader.unsaved=false;if(reader.error===saveError)reader.error='';saveError='';return Promise.resolve(true);
 }
 pending={id:session.id,location};reader.unsaved=true;
 if(!writing)writing=(async()=>{
  try{
   while(pending){const next=pending;pending=null;
    if(acknowledged?.id===next.id&&sameReadingLocation(acknowledged.location,next.location))continue;
    try{await api(`reading/sessions/${next.id}/location`,next.location);acknowledged=next;}
    catch(cause){if(isFeatureDisabled(cause)||cause instanceof ApiError&&cause.status===410){if(reader.session?.id===next.id){pending=null;await closeReading(true,false);return false;}continue;}if(acknowledged?.id===next.id)acknowledged=null;pending=pending??next;if(reader.session?.id===next.id){saveError=`Bookmark could not be saved. ${message(cause)}`;reader.error=saveError;reader.unsaved=true;}return false;}
   }
   reader.unsaved=false;if(reader.error===saveError)reader.error='';saveError='';return true;
  }finally{writing=null;}
 })();
 return writing;
}
export async function retryReadingSave(){if(reader.location)await recordReading(reader.location);}

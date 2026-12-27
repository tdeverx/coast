import { api, refreshRouteDependencies } from '#lib/ui/client.js';
import { invalidateContentRevision } from '#lib/ui/content-revision.svelte.js';
import type { ActivityStatus, Busy, StatusPreference } from './status';
export const userStatus = $state<{preference:StatusPreference; status:ActivityStatus; busy:boolean; error:string; sharePresence:boolean;/** When they went Busy and until when, also once that is over. `busy` only says that a change is on its way. */quiet?:Busy|null}>({preference:'automatic',status:'offline',busy:false,error:'',sharePresence:true,quiet:null});
export function chooseStatus(preference:StatusPreference,until:string|null=null) {return updateStatus('status',{preference,until});}
export function sharePresence(enabled:boolean) {return updateStatus('presence',{enabled});}
async function updateStatus(action:string,body:unknown) {
 if(userStatus.busy)return;
 userStatus.busy=true;userStatus.error='';
 try {
  const result=await api<{preference:StatusPreference;status:ActivityStatus;sharePresence:boolean;quiet:Busy|null}>(`session/${action}`,body);
  Object.assign(userStatus,result);
  invalidateContentRevision(['social']);
  await refreshRouteDependencies(['session','social']);
 } catch(error) {userStatus.error=error instanceof Error?error.message:'Could not update your status.';}
 finally {userStatus.busy=false;}
}
/** `isWatching` says whether something is on here at all, paused or not: that is what a friend can join while this person is Open. */
export function startPresence(isPlaying:()=>boolean,refreshFriends:()=>boolean,isWatching:()=>boolean=isPlaying) {
 let lastInput=Date.now(),acknowledgedInput=0,inFlight=false,stopped=false,lastBeat=0;
 const controller=new AbortController();
 const input=()=>{lastInput=Date.now();};
 const events=['pointerdown','pointermove','keydown','scroll','touchstart'] as const;
 events.forEach(event=>window.addEventListener(event,input,{passive:true}));
 async function beat() {
  if(stopped||inFlight||document.visibilityState!=='visible'&&!isPlaying())return;
  inFlight=true;lastBeat=Date.now();
  const observedInput=lastInput;
  try {
   const {party,...result}=await api<{preference:StatusPreference;status:ActivityStatus;sharePresence:boolean;quiet:Busy|null;party?:string}>('session/heartbeat',{active:isPlaying()||observedInput>acknowledgedInput},'POST',{signal:controller.signal});
   if(stopped||controller.signal.aborted)return;
   acknowledgedInput=observedInput;
   if(!userStatus.busy)Object.assign(userStatus,result);
   // A friend joined what plays here: the party made of it is taken up without stopping the film.
   if(party)void import('#lib/playback/synced/client.svelte.js').then(synced=>synced.adoptSynced(party)).catch(()=>{/* The next check brings it again. */});
   if(refreshFriends()){invalidateContentRevision(['social']);await refreshRouteDependencies(['social']);}
  } catch { /* Presence expires naturally if a connection is interrupted. */ }
  finally {inFlight=false;}
 }
 const visible=()=>{if(document.visibilityState==='visible'){input();void beat();}};
 document.addEventListener('visibilitychange',visible);
 // Someone who is Open and has something on can be joined at any moment, so they check every five seconds instead of thirty.
 const timer=setInterval(()=>{if(Date.now()-lastBeat>=(userStatus.preference==='open'&&isWatching()?5_000:30_000)-500)void beat();},5_000);
 void beat();
 return ()=>{stopped=true;controller.abort();clearInterval(timer);events.forEach(event=>window.removeEventListener(event,input));document.removeEventListener('visibilitychange',visible);};
}

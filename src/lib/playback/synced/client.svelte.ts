import {reader,alignReading,attachReading,closeReading} from '#lib/reading/client.svelte.js';
import type { ReadingSessionView } from '#lib/reading/model.js';
import {api,message,ApiError,isFeatureDisabled} from '#lib/ui/client.js';
import {player,playMedia,playbackSnapshot,alignPlayback,stopPlayback} from '#lib/playback/client.svelte.js';
import {partyClock} from './clock';
import type {PlaybackQuality} from '#lib/playback/quality.js';
import {timelinePosition,canControl,compatibleSource,inSyncSeconds,tooFarSeconds,type RoomState,type PartySettings,type PartyTimeline,type PartyMessage,type PartyMessages} from './model';
import {openPartyLine,withMessage,type PartyLine} from './line';
export const syncedPlayer=$state({room:null as RoomState|null,userId:'',busy:false,notice:'',changing:false,joining:false,unavailableMediaId:null as string|null});
let unavailableSource:string|null=null;
function sourceKey(room:RoomState){return JSON.stringify([room.mediaId,room.mediaType,room.edition,room.durationSeconds,room.readingFormat??null]);}
function clearUnavailable(){unavailableSource=null;syncedPlayer.unavailableMediaId=null;}
const clock=partyClock();
let lastResponse=0,polling=false,generation=0;
/** The party's open line: timelines the moment they change, and its messages. The heartbeat stays for presence, buffering and the clock. */
export const partyLine=$state({up:false,messages:[] as PartyMessage[]});
let line:PartyLine|null=null,lineRoom='';
function followLine(){
  const id=syncedPlayer.room?.id??'';
  if(id===lineRoom)return;
  line?.close();line=null;lineRoom=id;partyLine.up=false;partyLine.messages=[];
  if(!id||typeof EventSource==='undefined')return;
  line=openPartyLine(id,{
    onchange:up=>{if(lineRoom===id)partyLine.up=up;},
    ontimeline:next=>{if(lineRoom===id)followTimeline(next);},
    onitem:({item})=>{const r=syncedPlayer.room;if(lineRoom===id&&r&&(item.mediaId!==r.mediaId||item.edition!==r.edition||item.durationSeconds!==r.durationSeconds))void pollSynced();},
    onmessage:next=>{if(lineRoom===id)keepMessage(next);},
    onremoved:removed=>{if(lineRoom===id)partyLine.messages=partyLine.messages.filter(message=>message.id!==removed);},
    onclosed:()=>{if(lineRoom===id)void pollSynced();}
  });
}
function keepMessage(next:PartyMessage){partyLine.messages=withMessage(partyLine.messages,next);}
/** Says something in the party, or feels something: about what is on, or about a message. It is there at once for whoever said it. */
export async function sayInParty(input:{text:string}|{emoji:string;target?:string}){
  const r=syncedPlayer.room;if(!r)return;
  const sent=await api<PartyMessage>(`synced/${r.id}/messages`,input);
  if(lineRoom===r.id)keepMessage(sent);
}
function followTimeline(next:PartyTimeline){
  const r=syncedPlayer.room;if(!r||syncedPlayer.changing||next.revision<r.revision)return;
  // Another item prepares its own source first, as a heartbeat does.
  if(next.mediaId!==r.mediaId){void pollSynced();return;}
  syncedPlayer.room={...r,revision:next.revision,hostId:next.hostId,positionSeconds:next.positionSeconds,paused:next.paused,bufferingPaused:next.bufferingPaused,updatedAt:next.updatedAt,serverTime:next.serverTime,...(next.reading===undefined?{}:{reading:next.reading})};
  // A chosen position is taken however small the jump.
  align(next.seek);
}
function matchesReading(room:RoomState){return room.mediaType==='reading'&&!!reader.session&&reader.session.workId===room.mediaId&&reader.session.edition===room.edition&&reader.session.format===room.readingFormat;}
function matchesPlayback(room:RoomState){return !!room.mediaId&&!!player.session&&compatibleSource({...room,mediaId:room.mediaId},{...player.session,mediaType:player.session.mediaType??'video',edition:player.session.edition??''});}
export function isSyncHost(){return !!syncedPlayer.room&&syncedPlayer.room.hostId===syncedPlayer.userId;}
export const syncPreferences=$state({offsetSeconds:0,keepPlaying:true});
function loadSyncPreferences(){
 try{const value=JSON.parse(localStorage.getItem(`coast:party-preferences:${syncedPlayer.userId}`)||'{}');syncPreferences.offsetSeconds=Number.isFinite(value.offsetSeconds)?Math.max(-5,Math.min(5,value.offsetSeconds)):0;syncPreferences.keepPlaying=value.keepPlaying!==false;}catch{syncPreferences.offsetSeconds=0;syncPreferences.keepPlaying=true;}
}
export function setSyncPreferences(patch:Partial<typeof syncPreferences>){
 if(patch.offsetSeconds!==undefined&&Number.isFinite(patch.offsetSeconds))syncPreferences.offsetSeconds=Math.max(-5,Math.min(5,patch.offsetSeconds));
 if(patch.keepPlaying!==undefined)syncPreferences.keepPlaying=patch.keepPlaying;
 try{localStorage.setItem(`coast:party-preferences:${syncedPlayer.userId}`,JSON.stringify(syncPreferences));}catch{/* Keep the current session preference when browser storage is unavailable. */}
 align(true);
}
/** An answer says what time it is at Coast. */
function heard(room:RoomState,asked:number){lastResponse=Date.now();clock.heard(Date.parse(room.serverTime),asked,lastResponse);}
export function localSyncDrift(){const r=syncedPlayer.room,snapshot=playbackSnapshot();return r&&snapshot&&matchesPlayback(r)?Math.abs(snapshot.positionSeconds-timelinePosition(r,Date.now()+clock.offset)-syncPreferences.offsetSeconds):null;}
export function canControlPlayback(){return !!syncedPlayer.room&&canControl(syncedPlayer.room,syncedPlayer.userId);}
export function canInviteToParty(){const r=syncedPlayer.room;return !r||r.settings.acceptInvites&&(isSyncHost()||r.settings.invitations==='everyone'&&r.participants.some(p=>p.userId===syncedPlayer.userId&&p.joined));}
export function canEditPartyQueue(){return !!syncedPlayer.room&&(isSyncHost()||syncedPlayer.room.settings.queue==='everyone');}
export function updatePartySettings(patch:Partial<PartySettings>){if(syncedPlayer.room)return syncedCommand('settings',{settings:{...syncedPlayer.room.settings,...patch}});}
export async function resyncNow(){await pollSynced();align(true);}
/** The player gave up on this one. Load it anew at the party's place; when that fails too, the party goes on without this person until they try again. */
let reload=false,reloadedAt=-Infinity;
const reloadEveryMs=60_000;
export function reloadSynced(){
  if(!syncedPlayer.room?.mediaId||performance.now()-reloadedAt<reloadEveryMs)return false;
  reload=true;reloadedAt=performance.now();void pollSynced();
  return true;
}
/** This person's line is too slow for what everyone gets: from now on they get a stream of their own with fewer bits. */
let lowered:{roomId:string;/** Nothing once they chose a picture themselves. */bitrate?:number}|null=null;
const lowestBitrate=700_000,lowerBitrate=4_000_000;
function takeLower(room:RoomState){
  const quality=player.session?.quality;
  if(!room.lower||room.mediaType!=='video'||lowered?.roomId===room.id||!quality?.allowTranscode||!matchesPlayback(room))return;
  const had=Math.min(quality.bitrate??Infinity,quality.selection.maxBitrate??Infinity,quality.bitrateLimit);
  // In tenths, as it stands among the choices of quality from now on.
  lowered={roomId:room.id,bitrate:Math.min(quality.bitrateLimit,Math.round(Math.max(lowestBitrate,Math.min(lowerBitrate,had/2))/100_000)*100_000)};
  reload=true;
}
/** What this person's own stream is asked to be. The film they already have keeps the sound and picture they chose. */
function qualityIn(room:RoomState,again=false){
  const chosen=again&&room.mediaType==='video'&&matchesPlayback(room)?player.session?.quality?.selection:undefined;
  const quality:PlaybackQuality={...chosen};
  if(lowered?.roomId===room.id&&lowered.bitrate&&room.mediaType==='video'){quality.maxBitrate=lowered.bitrate;if(quality.mode==='direct')delete quality.mode;}
  return Object.values(quality).some(value=>value!==undefined)?{quality}:{};
}
const pictureKeys=['mode','maxHeight','maxBitrate','videoCodec'] as const;
/** Another sound track or quality for this person alone. The party plays on, and they are back at its place once it is loaded. */
export async function changeSynced(quality:PlaybackQuality,save:()=>Promise<void>,subtitleIndex?:number){
  const room=syncedPlayer.room,session=player.session;
  if(!room||!session||syncedPlayer.busy||syncedPlayer.changing||!matchesPlayback(room))return;
  const epoch=generation,current=()=>epoch===generation&&syncedPlayer.room?.id===room.id;
  // Someone who chooses a picture themselves gets it, also after their line was found too slow.
  const picks=pictureKeys.some(key=>quality[key]!==session.quality?.selection[key]);
  const automatic=lowered?.roomId===room.id?lowered.bitrate:undefined;
  if(automatic&&picks&&quality.maxBitrate===automatic)quality={...quality,maxBitrate:undefined};
  syncedPlayer.changing=true;
  try{
    await save();
    if(!current())return;
    // Asked once the stream is there: the others went on meanwhile.
    const startSeconds=()=>{const now=syncedPlayer.room??room;return Math.max(0,timelinePosition(now,Date.now()+clock.offset)+syncPreferences.offsetSeconds);};
    await playMedia(room.mediaId!,{reconfigureSessionId:session.id,quality,subtitleIndex,sequence:session.sequence,startSeconds});
    if(!current()||!player.session||player.session.id===session.id)return;
    if(automatic&&picks)lowered={roomId:room.id};
    const attached=await attachPrepared(room.id,player.session.id).catch(cause=>{if(current())syncedPlayer.notice=message(cause);});
    if(attached&&current()){syncedPlayer.room=attached;clearUnavailable();}
  }finally{
    if(!syncedPlayer.busy)syncedPlayer.changing=false;
    // Closed while it loaded: that is leaving, as at any other time.
    if(current()&&!player.session)void (isSyncHost()?syncedCommand('stop'):leaveSynced(true));
    else if(current())void pollSynced();
  }
}
/** The player is where it was sent: look again at where the party is. */
export function realignSynced(){align();}
function remember(id:string|null){if(id)sessionStorage.setItem('coast:synced',id);else sessionStorage.removeItem('coast:synced');}
/** The timeline this player last followed, and whether it has been at the party's place since. */
let followed:RoomState|null=null,together=false,behindSince=0;
/** If nobody came back by then, this player goes to the party after all. */
const staysBehindMs=8_000;
function align(force=false){
  if(reader.session?.shared)return;
  const r=syncedPlayer.room;if(r?.mediaType==='reading'){if(matchesReading(r)&&!reader.syncing)void alignReading(r.reading??null).catch(cause=>syncedPlayer.notice=message(cause));return;}if(!r||syncedPlayer.changing||player.loading||!player.session||!matchesPlayback(r))return;
const now=Date.now()+clock.offset,place=timelinePosition(r,now),target=Math.max(0,Math.min(r.durationSeconds,place+syncPreferences.offsetSeconds)),waits=r.bufferingPaused&&!r.paused;
  const at=playbackSnapshot()?.positionSeconds??target;
  // Whether somebody chose another place, or this is only where the party has come to by itself.
  if(!followed||followed.id!==r.id||followed.mediaId!==r.mediaId||Math.abs(timelinePosition(followed,now)-place)>0.5)together=false;
  followed=r;
  if(Math.abs(at-target)<=inSyncSeconds){together=true;behindSince=0;}
  const mine=r.participants.find(person=>person.userId===syncedPlayer.userId);
  if(!force&&together&&!mine?.coming&&r.bufferingPolicy==='together'&&!r.paused&&!waits&&target-at>inSyncSeconds&&target-at<=tooFarSeconds){
    // Fallen behind: the others come back here, so nothing is missed. Coast hears of it with the next heartbeat.
    behindSince||=Date.now();
    if(Date.now()-behindSince<staysBehindMs){alignPlayback({positionSeconds:at,paused:false});void pollSynced();return;}
  }
  alignPlayback({positionSeconds:target,paused:r.paused||waits||place>=r.durationSeconds-0.1,force,close:waits});
}
export async function startSynced(){
  loadSyncPreferences();
  if(syncedPlayer.busy)return;
  const epoch=++generation;
  syncedPlayer.busy=true;syncedPlayer.notice='';
  try{const asked=Date.now(),room=await api<RoomState>('synced',{playbackId:reader.session?undefined:player.session?.id,readingSessionId:reader.session?.id,paused:player.paused,positionSeconds:playbackSnapshot()?.positionSeconds||0,...(player.session?.mediaType==='audio'?{queue:player.audioQueue.map(p=>p.id).slice(0,200),queueIndex:Math.max(0,player.audioIndex)}:{})});if(epoch!==generation)return;syncedPlayer.room=room;remember(syncedPlayer.room.id);followLine();heard(room,asked);align();}
  catch(cause){if(epoch===generation)syncedPlayer.notice=message(cause);}finally{syncedPlayer.busy=false;}
}
async function attachPrepared(id:string,playbackId:string,reading=false){
  for(let attempt=0;attempt<3;attempt++){
    const latest=await api<RoomState>(`synced/${id}`,undefined,'GET');
    try{return await api<RoomState>(`synced/${id}/join`,{...(reading?{readingSessionId:playbackId}:{playbackId}),revision:latest.revision});}
    catch(cause){if(!(cause instanceof ApiError)||cause.status!==409||attempt===2)throw cause;}
  }
  throw new Error('The session kept changing while joining. Try again.');
}
const adopted=new Set<string>();
/** A friend joined while this person was Open, and Coast made a party of what plays here. Take it up as its host without stopping. */
export async function adoptSynced(id:string){
  if(adopted.has(id)||syncedPlayer.room||syncedPlayer.busy||syncedPlayer.changing)return;
  adopted.add(id);loadSyncPreferences();
  const epoch=generation;
  try{
    const asked=Date.now(),room=await api<RoomState>(`synced/${id}`,undefined,'GET');
    if(epoch!==generation||syncedPlayer.room||room.ended||room.hostId!==syncedPlayer.userId||!matchesPlayback(room))return;
    // Coast only knew the last place this player reported. Everyone gets the exact one, and whether it is paused. Until then
    // nothing moves this player, so its film never jumps.
    syncedPlayer.changing=true;
    try{
      syncedPlayer.room=room;remember(id);followLine();heard(room,asked);
      const snapshot=playbackSnapshot();
      if(snapshot)await syncedCommand('seek',{positionSeconds:snapshot.positionSeconds});
      if(syncedPlayer.room?.id===id&&player.paused!==syncedPlayer.room.paused)await syncedCommand(player.paused?'pause':'play');
    }finally{syncedPlayer.changing=false;align();}
  }catch{adopted.delete(id);}
}
/** Where a party is by the time its page was read. A player that joins loads there, and does not load the start and then jump. */
function placeOf(room:RoomState){return timelinePosition(room,Date.parse(room.serverTime)||Date.parse(room.updatedAt));}
export async function joinSynced(room:RoomState){
  loadSyncPreferences();
  if(syncedPlayer.busy)return;
  const epoch=++generation;
  clearUnavailable();reload=false;syncedPlayer.busy=true;syncedPlayer.changing=true;syncedPlayer.joining=true;syncedPlayer.notice='';
  try{
    const previous=syncedPlayer.room;if(previous&&previous.id!==room.id)await api(`synced/${previous.id}/leave`,{});
    if(epoch!==generation)return;
    syncedPlayer.room=room;
    if(room.mediaId){if(room.mediaType==='reading'){if(!matchesReading(room))await attachReading(await api<ReadingSessionView>(`reading/${room.mediaId}/matching`,{edition:room.edition}));}else{if(reader.session)await closeReading();await playMedia(room.mediaId,{mediaType:room.mediaType,edition:room.edition,expectedDuration:room.durationSeconds,fromStart:true,startSeconds:placeOf(room),...qualityIn(room)});}}
    if(epoch!==generation)return;
    const asked=Date.now(),attached=room.mediaId?await attachPrepared(room.id,room.mediaType==='reading'?reader.session!.id:player.session!.id,room.mediaType==='reading'):await api<RoomState>(`synced/${room.id}/join`,{revision:room.revision});
    if(epoch!==generation)return;
    syncedPlayer.room=attached;
    player.audioQueue=attached.mediaType==='audio'?attached.queueItems:[];player.audioIndex=attached.mediaType==='audio'?attached.queueIndex:-1;
    remember(room.id);heard(attached,asked);
  }catch(cause){if(epoch!==generation)return;alignPlayback({positionSeconds:0,paused:true});syncedPlayer.room=null;remember(null);syncedPlayer.notice=message(cause);throw cause;}
  finally{syncedPlayer.busy=false;syncedPlayer.changing=false;syncedPlayer.joining=false;followLine();align();}
}
type PartyAction='play'|'pause'|'seek'|'policy'|'item'|'stop'|'end'|'kick'|'promote'|'settings'|'ready'|'queue'|'location';
const timelineActions:PartyAction[]=['play','pause','seek'];
let sending:Promise<void>|null=null,held:{action:PartyAction;extra:Record<string,unknown>}|null=null;
/** Play, pause and seek go one at a time, and only the newest one waits. */
export function syncedCommand(action:PartyAction,extra:Record<string,unknown>={}){
  if(!timelineActions.includes(action))return sendCommand(action,extra);
  if(sending){held={action,extra};return sending;}
  return sending=(async()=>{
    try{await sendCommand(action,extra);while(held){const next=held;held=null;await sendCommand(next.action,next.extra);}}
    finally{sending=null;held=null;}
  })();
}
async function sendCommand(action:PartyAction,extra:Record<string,unknown>={}){
  const r=syncedPlayer.room;if(!r)return;
  if(!isSyncHost()&&action!=='ready'&&!(action==='queue'?canEditPartyQueue():['play','pause','seek','item','stop','location'].includes(action)&&canControlPlayback())){syncedPlayer.notice='Playback is controlled by the host.';align();if(action==='item')throw new Error(syncedPlayer.notice);return;}
  const epoch=generation;
  try{
    let revision=r.revision;
    for(let attempt=0;attempt<3;attempt++){
      try{
        // With the item it was meant for, a play, pause or seek still counts after somebody else's.
        const asked=Date.now(),next=await api<RoomState>(`synced/${r.id}/command`,{action,revision,...(timelineActions.includes(action)&&r.mediaId?{expected:{mediaId:r.mediaId,edition:r.edition}}:{}),...extra});
        if(epoch!==generation||syncedPlayer.room?.id!==r.id)return;
        if(next.revision<syncedPlayer.room.revision)return;
        syncedPlayer.room=next;clearUnavailable();syncedPlayer.notice='';
        heard(next,asked);align();return;
      }catch(cause){
        // Item changes must survive a heartbeat revision race, but recheck authority before retrying.
        if(!['item','location','queue'].includes(action)||!(cause instanceof ApiError)||cause.status!==409||attempt===2)throw cause;
        const latest=await api<RoomState>(`synced/${r.id}`,undefined,'GET');
        if(epoch!==generation||syncedPlayer.room?.id!==r.id)return;
        // Another order goes on only over the one it was made from.
        if(latest.ended||(action==='queue'?latest.mediaId!==r.mediaId||JSON.stringify(latest.queue)!==JSON.stringify(r.queue):!canControl(latest,syncedPlayer.userId)))throw cause;
        syncedPlayer.room=latest;revision=latest.revision;
      }
    }
  }
  catch(cause){if(epoch!==generation||syncedPlayer.room?.id!==r.id)return;syncedPlayer.notice=message(cause);if(action==='item')throw cause;if(cause instanceof ApiError&&cause.status===409)await pollSynced();}
}
export async function leaveSynced(keepPlaying=syncPreferences.keepPlaying){
  generation++;
  const r=syncedPlayer.room;clearUnavailable();reload=false;syncedPlayer.room=null;remember(null);followLine();
  if(r)await api(`synced/${r.id}/leave`,{}).catch(()=>{});
  if(!keepPlaying){await stopPlayback();if(reader.session)await closeReading();}
}
let hurry:ReturnType<typeof setTimeout>|undefined;
/** This player began to load. The sooner Coast hears of it, the less the others go back. */
export function loadingInParty(){void pollSynced();}
/** It can play again. The others may be waiting for just this, and a heartbeat under way left too early to say it. */
let again=false;
export function readyInParty(){
  const r=syncedPlayer.room;if(!r?.bufferingPaused||r.paused)return;
  if(polling)again=true;else void pollSynced();
}
export async function pollSynced(){
  const r=syncedPlayer.room;if(!r||polling||syncedPlayer.busy||syncedPlayer.changing)return;
  polling=true;const started=Date.now(), epoch=generation;
  try{
    const snapshot=playbackSnapshot();
    const unavailable=!!r.mediaId&&(sourceKey(r)===unavailableSource||r.mediaType!=='reading'&&!!snapshot?.unavailable);
    const {chat,...next}=await api<RoomState&{chat?:PartyMessages}>(`synced/${r.id}/heartbeat`,{...(line&&!line.up?{after:line.last??0}:{}),buffering:!reader.session?.shared&&!!r.mediaId&&!unavailable&&(r.mediaType==='reading'?!matchesReading(r)||reader.loading||reader.rendering:!snapshot||snapshot.buffering),unavailable,...(snapshot&&r.mediaType!=='reading'&&matchesPlayback(r)?{positionSeconds:Math.max(0,snapshot.positionSeconds-syncPreferences.offsetSeconds),revision:r.revision,...(clock.known?{measuredAt:started+clock.offset}:{})}:{})});
    if(epoch!==generation||syncedPlayer.room?.id!==r.id||syncedPlayer.changing||next.revision<syncedPlayer.room.revision)return;
    heard(next,started);
    if(chat)line?.receive(chat);
    if(next.ended||!next.participants.some(p=>p.userId===syncedPlayer.userId&&p.joined)){
      alignPlayback({positionSeconds:snapshot?.positionSeconds||0,paused:true});syncedPlayer.notice=next.ended?'Synced session ended.':'You are no longer participating.';syncedPlayer.room=null;remember(null);return;
    }
    if(unavailableSource!==null&&unavailableSource!==sourceKey(next))clearUnavailable();
    syncedPlayer.room=next;
    takeLower(next);
    if(reader.session?.shared)return;
    if(!next.mediaId&&reader.session)await closeReading();
    if(!next.mediaId&&player.session){syncedPlayer.changing=true;try{await stopPlayback();}finally{syncedPlayer.changing=false;}}
    player.audioQueue=next.mediaType==='audio'?next.queueItems:[];player.audioIndex=next.mediaType==='audio'?next.queueIndex:-1;
    if(next.mediaId&&sourceKey(next)!==unavailableSource&&(next.mediaType==='reading'?!matchesReading(next):reload||!matchesPlayback(next))){
      const own=qualityIn(next,reload);
      syncedPlayer.changing=true;reload=false;
      try{
        if(next.mediaType==='reading'){
          const session=await api<ReadingSessionView>(`reading/${next.mediaId}/matching`,{edition:next.edition});
          await attachReading(session,epoch!==generation||syncedPlayer.room?.id!==r.id||reader.session?.shared?AbortSignal.abort():undefined);
        }
        else {if(reader.session)await closeReading();if(epoch!==generation||syncedPlayer.room?.id!==r.id||reader.session?.shared)return;await playMedia(next.mediaId,{mediaType:next.mediaType,edition:next.edition,expectedDuration:next.durationSeconds,fromStart:true,startSeconds:placeOf(next),...own});}
        if(reader.session?.shared)return;
        if(epoch!==generation||syncedPlayer.room?.id!==r.id)return;
        const attached=await attachPrepared(r.id,next.mediaType==='reading'?reader.session!.id:player.session!.id,next.mediaType==='reading');
        if(epoch!==generation||syncedPlayer.room?.id!==r.id)return;
        syncedPlayer.room=attached;clearUnavailable();
      }catch(cause){if(epoch!==generation||syncedPlayer.room?.id!==r.id)return;syncedPlayer.notice=`Cannot ${next.mediaType==='reading'?'read':'play'} the current item: ${message(cause)}`;syncedPlayer.unavailableMediaId=next.mediaId;unavailableSource=sourceKey(next);alignPlayback({positionSeconds:0,paused:true});}
      finally{syncedPlayer.changing=false;}
    }
    align();
  }catch(cause){if(epoch!==generation||syncedPlayer.room?.id!==r.id)return;syncedPlayer.notice=message(cause);if(isFeatureDisabled(cause)){await leaveSynced(true);return;}if(cause instanceof ApiError&&[401,403,404].includes(cause.status)){await leaveSynced(reader.session?.shared?true:syncPreferences.keepPlaying);alignPlayback({positionSeconds:0,paused:true});}else if(Date.now()-lastResponse>15000)alignPlayback({positionSeconds:playbackSnapshot()?.positionSeconds||0,paused:true});}
  finally{
    polling=false;followLine();
    const now=again;again=false;
    if(now)readyInParty();
    // While everyone waits, each moment until the next heartbeat is one they all sit through.
    if(syncedPlayer.room?.bufferingPaused&&!syncedPlayer.room.paused&&!hurry)hurry=setTimeout(()=>{hurry=undefined;void pollSynced();},500);
  }
}
export async function restoreSynced(){
  if(reader.session?.shared)return;
  const id=sessionStorage.getItem('coast:synced'),epoch=generation;if(!id)return;
  // Every refresh of the page's own data asks again. Someone who is already in would load the film anew.
  if(syncedPlayer.room?.id===id)return;
  try{const room=await api<RoomState>(`synced/${id}`,undefined,'GET');if(epoch!==generation||reader.session?.shared)return;if(room.ended){remember(null);return;}await joinSynced(room);}catch(cause){if(epoch!==generation)return;syncedPlayer.notice=message(cause);if(cause instanceof ApiError&&[401,403,404,410].includes(cause.status))remember(null);}
}

import { expect, test } from 'bun:test';
import { compileModule } from 'svelte/compiler';
const moduleUrl = (code:string)=>`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const apiSource=await Bun.file(new URL('../src/lib/ui/client.ts',import.meta.url)).text();
const featureError=new Bun.Transpiler({loader:'ts'}).transformSync(apiSource.slice(apiSource.indexOf('export function isFeatureDisabled'),apiSource.indexOf('export async function api<')));
const clientUrl = moduleUrl(`${featureError}export let respond=async()=>{}; export function delivery(fn){respond=fn;} export function api(...args){return respond(...args);} export const message=e=>e.message; export class ApiError extends Error {constructor(status,details){super('fixture');this.status=status;this.details=details;}}`);
const playbackUrl = moduleUrl(`export const player={session:{id:'playback',mediaId:'media',mediaType:'audio',edition:'',durationSeconds:100},audioQueue:[],audioIndex:0};export const alignments=[];export let stops=0;export const plays=[];export let play=async()=>{};export const playWith=fn=>play=fn;export const playMedia=async(...args)=>{plays.push(args);await play(...args);};let at=10;export const standAt=place=>{at=place;};export const playbackSnapshot=()=>({positionSeconds:at,buffering:false});export const alignPlayback=state=>alignments.push(state);export const stopPlayback=async()=>{stops++;};`);
const readingUrl = moduleUrl(`export const reader={session:null,location:null,loading:false,rendering:false,syncing:false}; export const alignments=[],retired=[];export const alignReading=async location=>alignments.push(location);export const attachReading=async(session,signal)=>{if(signal?.aborted)retired.push(session.id);else reader.session=session;};export const closeReading=async()=>{reader.session=null;};`);
const modelUrl = moduleUrl('export const inSyncSeconds=1.5,tooFarSeconds=30;export const compatibleSource=(r,p)=>r.mediaId===p.mediaId&&r.mediaType===p.mediaType&&r.edition===(p.edition||"")&&Math.abs(r.durationSeconds-p.durationSeconds)<=2;export const timelinePosition=()=>10;export const canControl=(r,u)=>r.hostId===u||r.participants.some(p=>p.userId===u&&p.joined)&&(r.settings.playback==="everyone"||r.settings.playback==="selected"&&r.settings.controllers.includes(u));');
const source = await Bun.file(new URL('../src/lib/playback/synced/client.svelte.ts',import.meta.url)).text();
const code = compileModule(new Bun.Transpiler({loader:'ts'}).transformSync(source),{filename:'client.svelte.js',generate:'client'}).js.code
 .replaceAll('svelte/internal/client',import.meta.resolve('svelte/internal/client'))
 .replaceAll('#lib/reading/client.svelte.js',readingUrl).replaceAll('#lib/ui/client.js',clientUrl).replaceAll('#lib/playback/client.svelte.js',playbackUrl).replaceAll('./model',modelUrl).replaceAll('./clock',import.meta.resolve('../src/lib/playback/synced/clock.ts')).replaceAll('./line',import.meta.resolve('../src/lib/playback/synced/line.ts'));
const client = await import(clientUrl);
const sync:typeof import('../src/lib/playback/synced/client.svelte') = await import(moduleUrl(code));
const stored = new Map<string,string>();
globalThis.sessionStorage = {getItem:key=>stored.get(key)??null,setItem:(key,value)=>{stored.set(key,value);},removeItem:key=>{stored.delete(key);},clear:()=>stored.clear(),key:i=>[...stored.keys()][i]??null,get length(){return stored.size;}};
const room:any = {id:'room',revision:0,edition:'',mediaId:'media',mediaType:'audio',hostId:'host',serverTime:new Date().toISOString(),durationSeconds:100,queueItems:[],queueIndex:0,settings:{playback:'host',controllers:[],queue:'host'},participants:[{userId:'host',joined:true}]};
test('a heartbeat delivered after leaving cannot resurrect a synced room',async()=>{
 sync.syncedPlayer.room=room; sync.syncedPlayer.userId='host';
 let complete!:(value:unknown)=>void;
 client.delivery((path:string)=>path.endsWith('/heartbeat')?new Promise(resolve=>{complete=resolve;}):Promise.resolve({}));
 const pending=sync.pollSynced(); await sync.leaveSynced(); complete(room); await pending;
 expect(sync.syncedPlayer.room).toBeNull(); expect(stored.has('coast:synced')).toBe(false);
});
test('a host command delivered after leaving cannot rejoin the room',async()=>{
 sync.syncedPlayer.room=room;
 let complete!:(value:unknown)=>void;
 client.delivery((path:string)=>path.endsWith('/command')?new Promise(resolve=>{complete=resolve;}):Promise.resolve({}));
 const pending=sync.syncedCommand('play'); await sync.leaveSynced(); complete(room); await pending;
 expect(sync.syncedPlayer.room).toBeNull();
});
test('temporary restore failure retains room identity, authoritative rejection removes it',async()=>{
 stored.set('coast:synced','room'); client.delivery(()=>Promise.reject(new TypeError('offline')));
 await sync.restoreSynced(); expect(stored.get('coast:synced')).toBe('room');
 client.delivery(()=>Promise.reject(new client.ApiError(403)));await sync.restoreSynced();expect(stored.has('coast:synced')).toBe(false);
});

test('a refresh of the page does not load the film again for someone who is in the party',async()=>{
 stored.set('coast:synced','room');sync.syncedPlayer.room=room;
 const asked:string[]=[];client.delivery((path:string)=>{asked.push(path);return Promise.resolve(room);});
 await sync.restoreSynced();expect(asked).toEqual([]);expect(sync.syncedPlayer.room).not.toBeNull();
 await sync.leaveSynced();
});

test('creating a party sends the current playback state',async()=>{
 const playback=await import(playbackUrl);
 for(const paused of [false,true]){
  playback.player.paused=paused;
  let payload:any;
  client.delivery((_path:string,body:unknown)=>{payload=body;return Promise.resolve({...room,paused});});
  await sync.startSynced();
  expect(payload.paused).toBe(paused);
 }
 await sync.leaveSynced();
});
test('resync forces alignment using the personal offset and leaving honors the playback preference',async()=>{
 const playback=await import(playbackUrl);
 sync.syncedPlayer.userId='host';sync.syncedPlayer.room=room;
 client.delivery((path:string)=>Promise.resolve(path.endsWith('/heartbeat')?room:{}));
 sync.setSyncPreferences({offsetSeconds:2,keepPlaying:false});
 await sync.resyncNow();expect(playback.alignments.at(-1)).toMatchObject({positionSeconds:12,force:true});
 const before=playback.stops;await sync.leaveSynced();expect(playback.stops).toBe(before+1);
 sync.setSyncPreferences({offsetSeconds:0,keepPlaying:true});
});

test('an item transition retries a revision race without losing the new medium',async()=>{
 sync.syncedPlayer.userId='host';sync.syncedPlayer.room={...room,revision:1};sync.syncedPlayer.changing=true;
 const revisions:number[]=[];
 client.delivery((path:string,body:any)=>{
  if(path.endsWith('/command')){revisions.push(body.revision);if(revisions.length===1)return Promise.reject(new client.ApiError(409));return Promise.resolve({...room,mediaId:'new-track',mediaType:'audio',revision:3});}
  return Promise.resolve({...room,revision:2});
 });
 await sync.syncedCommand('item',{playbackId:'new-playback'});
 expect(revisions).toEqual([1,2]);expect(sync.syncedPlayer.room?.mediaId).toBe('new-track');expect(sync.syncedPlayer.notice).toBe('');
 sync.syncedPlayer.changing=false;await sync.leaveSynced();
});
test('item retries stop when control is revoked and propagate failure',async()=>{
 sync.syncedPlayer.userId='host';sync.syncedPlayer.room={...room,revision:1};
 let calls=0;client.delivery((path:string)=>{if(path.endsWith('/command')){calls++;return Promise.reject(new client.ApiError(409));}return Promise.resolve({...room,hostId:'other',revision:2});});
 await expect(sync.syncedCommand('item',{playbackId:'new'})).rejects.toThrow();expect(calls).toBe(1);
 await sync.leaveSynced();
});
test('a delayed heartbeat cannot overwrite a successful video to audio transition',async()=>{
 sync.syncedPlayer.userId='host';sync.syncedPlayer.room={...room,mediaType:'video',revision:1};
 let complete!:(value:unknown)=>void;
 client.delivery((path:string)=>path.endsWith('/heartbeat')?new Promise(resolve=>{complete=resolve;}):Promise.resolve({...room,mediaId:'track',revision:3}));
 const pending=sync.pollSynced();sync.syncedPlayer.changing=true;
 await sync.syncedCommand('item',{playbackId:'new'});sync.syncedPlayer.changing=false;
 complete({...room,mediaType:'video',revision:2});await pending;
 expect(sync.syncedPlayer.room?.mediaType).toBe('audio');expect(sync.syncedPlayer.room?.mediaId).toBe('track');await sync.leaveSynced();
});

test('a denied item transition fails instead of silently leaving local playback unmatched',async()=>{
 sync.syncedPlayer.userId='guest';sync.syncedPlayer.room={...room,revision:1};
 let calls=0;client.delivery(()=>{calls++;return Promise.resolve(room);});
 await expect(sync.syncedCommand('item',{playbackId:'new'})).rejects.toThrow('host');expect(calls).toBe(0);
 await sync.leaveSynced();sync.syncedPlayer.userId='host';
});


test('reading parties use their own session and never overwrite a location while it is publishing',async()=>{
 const reading=await import(readingUrl);
 const session={id:'reading-session',workId:'book',edition:'edition',format:'epub'};
 const location={format:'epub',cfi:'epubcfi(/6/2!/4/2/1:0)',fraction:.25};
 const readingRoom={...room,mediaType:'reading',mediaId:'book',edition:'edition',readingFormat:'epub',reading:location};
 reading.reader.session=session;sync.syncedPlayer.userId='host';reading.reader.syncing=true;
 let payload:any;client.delivery((_path:string,body:unknown)=>{payload=body;return Promise.resolve(readingRoom);});
 try{
  const before=reading.alignments.length;
  await sync.startSynced();expect(payload.readingSessionId).toBe(session.id);expect(payload.playbackId).toBeUndefined();
  expect(reading.alignments).toHaveLength(before);
  reading.reader.syncing=false;await sync.resyncNow();expect(reading.alignments.at(-1)).toEqual(location);
 }finally{reading.reader.session=null;reading.reader.syncing=false;await sync.leaveSynced();}
});


test('party source failures suppress unchanged retries but retry a changed descriptor',async()=>{
 const playback=await import(playbackUrl),reading=await import(readingUrl);
 const joined={...room,hostId:'other',participants:[{userId:'guest',joined:true}],settings:{...room.settings,playback:'host'}};
 let next={...joined,edition:'unavailable'};sync.syncedPlayer.userId='guest';sync.syncedPlayer.room=next;
 playback.player.session=null;reading.reader.session=null;
 playback.playWith(async()=>{throw new Error('missing source');});
 client.delivery((path:string)=>Promise.resolve(path.endsWith('/heartbeat')?next:next));
 const before=playback.plays.length;
 await sync.pollSynced();expect(playback.plays.length).toBe(before+1);expect(sync.syncedPlayer.unavailableMediaId).toBe('media');
 await sync.pollSynced();expect(playback.plays.length).toBe(before+1);
 next={...next,edition:'available',revision:next.revision+1};
 playback.playWith(async(id:string,options:any)=>{playback.player.session={id:'replacement',mediaId:id,mediaType:options.mediaType,edition:options.edition,durationSeconds:options.expectedDuration};});
 await sync.pollSynced();expect(playback.plays.length).toBe(before+2);expect(playback.plays.at(-1)[1].edition).toBe('available');expect(sync.syncedPlayer.unavailableMediaId).toBeNull();
 await sync.leaveSynced();sync.syncedPlayer.userId='host';playback.playWith(async()=>{});
});

test('a player that gave up is loaded anew once at the party\'s place, and not again right after',async()=>{
 const playback=await import(playbackUrl),reading=await import(readingUrl);
 const joined={...room,hostId:'other',participants:[{userId:'guest',joined:true}]};
 sync.syncedPlayer.userId='guest';sync.syncedPlayer.room=joined;reading.reader.session=null;
 playback.player.session={id:'broken',mediaId:'media',mediaType:'audio',edition:'',durationSeconds:100};
 playback.playWith(async(id:string,options:any)=>{playback.player.session={id:'again',mediaId:id,mediaType:options.mediaType,edition:options.edition,durationSeconds:options.expectedDuration};});
 const attached:unknown[]=[];
 client.delivery((path:string,body:any)=>{if(path.endsWith('/join'))attached.push(body.playbackId);return Promise.resolve(joined);});
 const before=playback.plays.length;
 await sync.pollSynced();expect(playback.plays.length).toBe(before);
 expect(sync.reloadSynced()).toBe(true);
 for(let i=0;i<20;i++)await Promise.resolve();
 await new Promise(done=>setTimeout(done,0));
 expect(playback.plays.length).toBe(before+1);expect(playback.plays.at(-1)[1].startSeconds).toBe(10);expect(attached).toEqual(['again']);
 expect(sync.reloadSynced()).toBe(false);
 await sync.pollSynced();expect(playback.plays.length).toBe(before+1);
 await sync.leaveSynced();expect(sync.reloadSynced()).toBe(false);
 sync.syncedPlayer.userId='host';playback.playWith(async()=>{});
});

test('reading failure descriptors distinguish format and duration without retrying every heartbeat',async()=>{
 const reading=await import(readingUrl),playback=await import(playbackUrl);
 for(const patch of [{readingFormat:'epub'},{durationSeconds:10}]){
  let next:any={...room,hostId:'other',mediaType:'reading',mediaId:'book',edition:'edition',readingFormat:'pdf',participants:[{userId:'guest',joined:true}]};
  sync.syncedPlayer.userId='guest';sync.syncedPlayer.room=next;reading.reader.session=null;playback.player.session=null;
  let matching=0;
  client.delivery((path:string)=>{if(path.includes('/matching')){matching++;return Promise.reject(new Error('no matching copy'));}return Promise.resolve(next);});
  await sync.pollSynced();await sync.pollSynced();expect(matching).toBe(1);
  next={...next,...patch,revision:next.revision+1};await sync.pollSynced();expect(matching).toBe(2);
  await sync.pollSynced();expect(matching).toBe(2);await sync.leaveSynced();
 }
 sync.syncedPlayer.userId='host';
});

test('feature withdrawal ends party polling without stopping admitted standalone playback',async()=>{
 const playback=await import(playbackUrl);sync.syncedPlayer.userId='host';sync.syncedPlayer.room=room;
 sync.setSyncPreferences({offsetSeconds:0,keepPlaying:false});const before=playback.stops;
 client.delivery((path:string)=>path.endsWith('/heartbeat')?Promise.reject(new client.ApiError(403,{code:'feature_disabled'})):Promise.resolve({}));
 await sync.pollSynced();expect(sync.syncedPlayer.room).toBeNull();expect(playback.stops).toBe(before);
});

const sharedBook=()=>({id:'shared-reader',shared:true,workId:'book',edition:'edition',format:'pdf'});
const bookRoom={...room,mediaType:'reading',mediaId:'book',edition:'edition',readingFormat:'pdf',reading:{format:'pdf',page:9,total:30}};
const settle=async()=>{for(let index=0;index<20;index++)await Promise.resolve();};

test('party heartbeats retain membership without aligning or replacing a disposable reader for any source',async()=>{
 const reading=await import(readingUrl),playback=await import(playbackUrl);
 for(const descriptor of [{},{mediaId:'different-book'},{edition:'different-edition'},{mediaType:'video'},{mediaId:null}]){
  const next={...bookRoom,...descriptor,revision:1};sync.syncedPlayer.room=bookRoom;sync.syncedPlayer.userId='host';
  const session=sharedBook();reading.reader.session=session;const calls:{path:string;body:any}[]=[];
  client.delivery((path:string,body:any)=>{calls.push({path,body});return Promise.resolve(next);});
  const aligned=reading.alignments.length,played=playback.plays.length;
  try{
   await sync.pollSynced();sync.setSyncPreferences({offsetSeconds:1});
   expect(calls.map(call=>call.path)).toEqual(['synced/room/heartbeat']);expect(calls[0].body.buffering).toBe(false);
   expect(sync.syncedPlayer.room?.revision).toBe(1);expect(reading.reader.session).toBe(session);
   expect(reading.alignments).toHaveLength(aligned);expect(playback.plays).toHaveLength(played);
  }finally{reading.reader.session=null;await sync.leaveSynced(true);}
 }
 sync.setSyncPreferences({offsetSeconds:0});
});

test('a late party heartbeat cannot replace an intervening shared reader and normal polling recovers after close',async()=>{
 const reading=await import(readingUrl);reading.reader.session=null;sync.syncedPlayer.userId='host';sync.syncedPlayer.room=bookRoom;
 let complete!:(value:unknown)=>void,matching=0;
 client.delivery((path:string)=>path.endsWith('/heartbeat')?new Promise(resolve=>{complete=resolve;}):Promise.resolve({}));
 const pending=sync.pollSynced();const session=sharedBook();reading.reader.session=session;
 const next={...bookRoom,mediaId:'different-book',revision:1};complete(next);await pending;
 expect(reading.reader.session).toBe(session);
 reading.reader.session=null;
 client.delivery((path:string)=>{if(path.includes('/matching')){matching++;return Promise.resolve({id:'party-reader',workId:next.mediaId,edition:next.edition,format:'pdf'});}return Promise.resolve(next);});
 try{await sync.pollSynced();expect(matching).toBe(1);expect(reading.reader.session.id).toBe('party-reader');expect(reading.alignments.at(-1)).toEqual(next.reading);}
 finally{reading.reader.session=null;await sync.leaveSynced(true);}
});

test('late party preparation retires its owner session rather than replacing a new disposable reader',async()=>{
 const reading=await import(readingUrl);reading.reader.session=null;sync.syncedPlayer.userId='host';sync.syncedPlayer.room=bookRoom;
 let complete!:(value:unknown)=>void,joins=0;
 client.delivery((path:string)=>{if(path.includes('/matching'))return new Promise(resolve=>{complete=resolve;});if(path.endsWith('/join'))joins++;return Promise.resolve(bookRoom);});
 const pending=sync.pollSynced();await settle();expect(complete).toBeDefined();
 const session=sharedBook();reading.reader.session=session;complete({id:'late-party-reader',workId:'book',edition:'edition',format:'pdf'});await pending;
 expect(reading.reader.session).toBe(session);expect(reading.retired.at(-1)).toBe('late-party-reader');expect(joins).toBe(0);
 reading.reader.session=null;await sync.leaveSynced(true);
});

test('a late automatic party restore cannot replace a disposable reader or discard its remembered room',async()=>{
 const reading=await import(readingUrl);reading.reader.session=null;stored.set('coast:synced','room');let complete!:(value:unknown)=>void;
 const paths:string[]=[];client.delivery((path:string)=>{paths.push(path);return new Promise(resolve=>{complete=resolve;});});
 const pending=sync.restoreSynced();const session=sharedBook();reading.reader.session=session;complete(bookRoom);await pending;
 expect(paths).toEqual(['synced/room']);expect(reading.reader.session).toBe(session);expect(stored.get('coast:synced')).toBe('room');
 reading.reader.session=null;stored.clear();
});

test('a rejected party membership does not close a standalone disposable reader even when keep-playing is disabled',async()=>{
 const reading=await import(readingUrl);const session=sharedBook();reading.reader.session=session;sync.syncedPlayer.userId='host';sync.syncedPlayer.room=bookRoom;
 sync.setSyncPreferences({keepPlaying:false});client.delivery(()=>Promise.reject(new client.ApiError(403)));
 await sync.pollSynced();expect(sync.syncedPlayer.room).toBeNull();expect(reading.reader.session).toBe(session);
 reading.reader.session=null;sync.setSyncPreferences({keepPlaying:true});
});

test('party preparation settling after leaving retires without replacing a successor reader',async()=>{
 const reading=await import(readingUrl);reading.reader.session=null;sync.syncedPlayer.userId='host';sync.syncedPlayer.room=bookRoom;
 let complete!:(value:unknown)=>void;
 client.delivery((path:string)=>path.includes('/matching')?new Promise(resolve=>{complete=resolve;}):Promise.resolve(bookRoom));
 const pending=sync.pollSynced();await settle();await sync.leaveSynced(true);
 const successor={id:'successor',workId:'other',edition:'other',format:'pdf'};reading.reader.session=successor;
 complete({id:'retired-party-preparation',workId:'book',edition:'edition',format:'pdf'});await pending;
 expect(sync.syncedPlayer.room).toBeNull();expect(reading.reader.session).toBe(successor);expect(reading.retired.at(-1)).toBe('retired-party-preparation');reading.reader.session=null;
});
test('play, pause and seek name the item they were meant for, go one at a time, and only the newest waits',async()=>{
 sync.syncedPlayer.room={...room,revision:4}; sync.syncedPlayer.userId='host';
 const sent:any[]=[];let complete!:(value:unknown)=>void;
 client.delivery((path:string,body:any)=>{if(!path.endsWith('/command'))return Promise.resolve({});sent.push(body);return sent.length===1?new Promise(resolve=>{complete=resolve;}):Promise.resolve({...room,revision:6});});
 const first=sync.syncedCommand('seek',{positionSeconds:10});
 void sync.syncedCommand('seek',{positionSeconds:40});
 void sync.syncedCommand('seek',{positionSeconds:70});
 expect(sent).toHaveLength(1);
 complete({...room,revision:5});
 await first;
 expect(sent.map(body=>body.positionSeconds)).toEqual([10,70]);
 expect(sent[0].expected).toEqual({mediaId:'media',edition:''});
 expect(sent[1].revision).toBe(5);
 client.delivery((_path:string,body:any)=>{sent.push(body);return Promise.resolve({...room,revision:7});});
 await sync.syncedCommand('settings',{settings:{}});
 expect(sent.at(-1).expected).toBeUndefined();
 await sync.leaveSynced();
});
test('a timeline from the open line moves the party at once, and a chosen place is taken however small the jump',async()=>{
 const playback=await import(playbackUrl);
 playback.player.session={id:'playback',mediaId:'media',mediaType:'audio',edition:'',durationSeconds:100};
 const lines:{url:string;hear:Map<string,(event:{data:string})=>void>;closed:boolean}[]=[];
 (globalThis as any).EventSource=class{hear=new Map<string,(event:{data:string})=>void>();closed=false;constructor(public url:string){lines.push(this);}addEventListener(name:string,act:(event:{data:string})=>void){this.hear.set(name,act);}close(){this.closed=true;}};
 try{
  sync.syncedPlayer.userId='guest';
  const joined={...room,revision:2,paused:false,bufferingPaused:false,positionSeconds:10,updatedAt:new Date().toISOString(),participants:[{userId:'host',joined:true},{userId:'guest',joined:true}]};
  const asked:any[]=[];
  client.delivery((path:string,body:any)=>{if(path.endsWith('/heartbeat'))asked.push(body);return Promise.resolve(joined);});
  playback.plays.length=0;
  await sync.joinSynced(joined);
  // The player loads where the party is. Loading the start and then jumping is how a joining player got lost.
  expect(playback.plays.at(-1)[1]).toMatchObject({fromStart:true,startSeconds:10});
  expect(lines).toHaveLength(1);
  expect(lines[0].url).toBe('/api/v1/synced/room/events');
  // Until the line is up, the heartbeat asks for the messages too.
  await sync.pollSynced();
  expect(asked.at(-1).after).toBe(0);
  const say=(name:string,data:unknown)=>lines[0].hear.get(name)!({data:JSON.stringify(data)});
  say('messages',{messages:[{id:'m1',number:3,kind:'message',text:'hello'}],last:3,more:false});
  expect(sync.partyLine.up).toBe(true);
  expect(sync.partyLine.messages.map(message=>message.id)).toEqual(['m1']);
  await sync.pollSynced();
  expect(asked.at(-1).after).toBeUndefined();
  sync.setSyncPreferences({offsetSeconds:0});
  playback.alignments.length=0;
  const at=new Date().toISOString();
  say('timeline',{revision:3,hostId:'host',mediaId:'media',positionSeconds:10.5,paused:true,bufferingPaused:false,updatedAt:at,serverTime:at,seek:true,start:false});
  expect(sync.syncedPlayer.room?.revision).toBe(3);
  expect(playback.alignments.at(-1)).toMatchObject({positionSeconds:10,paused:true,force:true});
  // An older one changes nothing.
  say('timeline',{revision:2,hostId:'host',mediaId:'media',positionSeconds:90,paused:false,bufferingPaused:false,updatedAt:at,serverTime:at,seek:true,start:false});
  expect(sync.syncedPlayer.room?.positionSeconds).toBe(10.5);
  say('message',{id:'m1',number:3,kind:'message',text:'hello'});
  say('message',{id:'m2',number:4,kind:'reaction',text:'🎉'});
  expect(sync.partyLine.messages.map(message=>message.id)).toEqual(['m1','m2']);
  say('removed',{id:'m1'});
  expect(sync.partyLine.messages.map(message=>message.id)).toEqual(['m2']);
  await sync.leaveSynced();
  expect(lines[0].closed).toBe(true);
  expect(sync.partyLine.messages).toEqual([]);
 }finally{delete (globalThis as any).EventSource;}
});
test('a party made of what plays here is taken up once, as its host, with the exact place and without moving this player',async()=>{
 const playback=await import(playbackUrl);
 sync.syncedPlayer.userId='host';playback.player.paused=false;
 const made={...room,id:'made',revision:1,paused:true,positionSeconds:20},sent:any[]=[],moved=playback.alignments.length;
 client.delivery((path:string,body:any)=>{if(path==='synced/made')return Promise.resolve(made);if(path.endsWith('/command')){sent.push(body);return Promise.resolve({...made,revision:made.revision+sent.length,paused:body.action==='play'?false:made.paused});}return Promise.resolve({});});
 await sync.adoptSynced('made');
 expect(sync.syncedPlayer.room?.id).toBe('made');expect(stored.get('coast:synced')).toBe('made');
 expect(sent.map(body=>body.action)).toEqual(['seek','play']);
 expect(playback.alignments.slice(moved).every((one:any)=>!one.force)).toBe(true);
 // Somebody else's party, or one that is over, is left alone; a party that was left is not taken up again.
 await sync.leaveSynced();sent.length=0;
 await sync.adoptSynced('made');expect(sync.syncedPlayer.room).toBeNull();
 client.delivery(()=>Promise.resolve({...made,id:'other',hostId:'someone'}));
 await sync.adoptSynced('other');expect(sync.syncedPlayer.room).toBeNull();expect(sent).toHaveLength(0);
});

test('a player that falls behind stays there and tells Coast, and one that comes along goes to the party',async()=>{
 const playback=await import(playbackUrl);
 playback.player.session={id:'playback',mediaId:'media',mediaType:'audio',edition:'',durationSeconds:100};
 sync.syncedPlayer.userId='guest';
 const people=(coming:boolean)=>[{userId:'host',joined:true},{userId:'guest',joined:true,coming}];
 let answer:any={...room,revision:5,paused:false,bufferingPaused:false,bufferingPolicy:'together',participants:people(false)};
 const told:any[]=[];
 client.delivery((path:string,body:any)=>{if(path.endsWith('/heartbeat'))told.push(body);return Promise.resolve(answer);});
 sync.syncedPlayer.room=answer;
 try{
  await sync.pollSynced();
  expect(told.at(-1)).toMatchObject({positionSeconds:10,revision:5});
  playback.standAt(6);await sync.pollSynced();
  expect(told.at(-1)).toMatchObject({positionSeconds:6});
  expect(playback.alignments.at(-1)).toEqual({positionSeconds:6,paused:false});
  // While everyone waits, they come close together.
  answer={...answer,revision:6,bufferingPaused:true};await sync.pollSynced();
  expect(playback.alignments.at(-1)).toMatchObject({positionSeconds:10,paused:true,close:true});
  answer={...answer,revision:7,bufferingPaused:false,participants:people(true)};await sync.pollSynced();
  expect(playback.alignments.at(-1)).toMatchObject({positionSeconds:10,paused:false});
  // So far back that nobody should have to see it again.
  playback.standAt(-40);answer={...answer,revision:8,participants:people(false)};await sync.pollSynced();
  expect(playback.alignments.at(-1)).toMatchObject({positionSeconds:10});
 }finally{playback.standAt(10);sync.syncedPlayer.room=null;}
});

test('whoever can play again says so at once while everyone waits, also when a heartbeat is under way',async()=>{
 sync.syncedPlayer.userId='guest';
 const waits:any={...room,revision:5,paused:false,bufferingPaused:true,bufferingPolicy:'together',participants:[{userId:'host',joined:true},{userId:'guest',joined:true}]};
 const answers:(()=>void)[]=[];let told=0;
 client.delivery(()=>{told++;return new Promise(resolve=>answers.push(()=>resolve(waits)));});
 sync.syncedPlayer.room={...waits,bufferingPaused:false};
 try{
  // Nobody waits, so the ordinary heartbeat is soon enough.
  sync.readyInParty();expect(told).toBe(0);
  sync.syncedPlayer.room=waits;
  const under=sync.pollSynced();expect(told).toBe(1);
  // That one left before the picture was there.
  sync.readyInParty();sync.readyInParty();expect(told).toBe(1);
  answers.shift()!();await under;await Bun.sleep(1);expect(told).toBe(2);
  answers.shift()!();await Bun.sleep(1);expect(told).toBe(2);
  sync.readyInParty();expect(told).toBe(3);
  sync.syncedPlayer.room=null;answers.shift()!();await Bun.sleep(1);expect(told).toBe(3);
 }finally{sync.syncedPlayer.room=null;}
});
test('someone whose line is too slow loads the film once more with fewer bits, and keeps that for the party',async()=>{
 const playback=await import(playbackUrl);
 const video={...room,id:'slow-room',revision:5,mediaType:'video',paused:false,bufferingPaused:false,lower:true,participants:[{userId:'host',joined:true},{userId:'guest',joined:true}]};
 const have=(allowTranscode:boolean,mediaId='media')=>{playback.player.session={id:'playback',mediaId,mediaType:'video',edition:'',durationSeconds:100,quality:{bitrate:6_000_000,bitrateLimit:20_000_000,allowTranscode,selection:{audioTrack:2}}};};
 sync.syncedPlayer.userId='guest';sync.syncedPlayer.room=video;
 client.delivery(()=>Promise.resolve(video));
 playback.plays.length=0;have(false);
 try{
  await sync.pollSynced();expect(playback.plays).toEqual([]);
  have(true);
  // The film keeps the sound they chose.
  await sync.pollSynced();expect(playback.plays.map((play:any)=>play[1].quality)).toEqual([{audioTrack:2,maxBitrate:3_000_000}]);
  await sync.pollSynced();expect(playback.plays).toHaveLength(1);
  // The next title is asked for the same way.
  have(true,'another');
  await sync.pollSynced();expect(playback.plays.at(-1)[1].quality).toEqual({maxBitrate:3_000_000});
 }finally{sync.syncedPlayer.room=null;}
});

test('another sound track is one person\'s own, and a picture they choose beats a line that was found too slow',async()=>{
 const playback=await import(playbackUrl);
 const video={...room,id:'own-room',revision:5,mediaType:'video',paused:false,bufferingPaused:false,participants:[{userId:'host',joined:true},{userId:'guest',joined:true}]};
 const asked:[string,any][]=[],wrote=()=>asked.filter(([path])=>!path.endsWith('/heartbeat')&&!/own-room$/.test(path));
 client.delivery((path:string,body:unknown)=>{asked.push([path,body]);return Promise.resolve(sync.syncedPlayer.room??video);});
 const session=(id:string,selection:any)=>({id,mediaId:'media',mediaType:'video',edition:'',durationSeconds:100,quality:{bitrate:6_000_000,bitrateLimit:20_000_000,allowTranscode:true,selection}});
 let during:boolean|undefined,count=0;
 playback.playWith(async(_id:string,options:any)=>{during=sync.syncedPlayer.changing;playback.player.session=session(`own-${++count}`,options.quality);});
 sync.syncedPlayer.userId='guest';sync.syncedPlayer.room=video;playback.player.session=session('first',{});playback.plays.length=0;
 try{
  await sync.changeSynced({audioTrack:3},async()=>{},4);
  const [id,options]=playback.plays[0];
  expect([id,options.reconfigureSessionId,options.quality,options.subtitleIndex,options.startSeconds()]).toEqual(['media','first',{audioTrack:3},4,10]);
  // While it loads nothing here is meant for the party, so it is no other title for everyone.
  expect(during).toBe(true);expect(sync.syncedPlayer.changing).toBe(false);
  expect(wrote()).toEqual([['synced/own-room/join',{playbackId:'own-1',revision:5}]]);
  await Bun.sleep(0);
  sync.syncedPlayer.room={...video,lower:true} as any;await sync.pollSynced();
  expect(playback.plays.at(-1)[1].quality).toEqual({audioTrack:3,maxBitrate:3_000_000});
  // Another sound keeps that, another picture does not, and it isn't lowered a second time.
  await sync.changeSynced({audioTrack:1,maxBitrate:3_000_000},async()=>{});await Bun.sleep(0);
  expect(playback.plays.at(-1)[1].quality.maxBitrate).toBe(3_000_000);
  await sync.changeSynced({audioTrack:1,maxBitrate:3_000_000,maxHeight:1080},async()=>{});await Bun.sleep(0);
  expect(playback.plays.at(-1)[1].quality).toEqual({audioTrack:1,maxBitrate:undefined,maxHeight:1080});
  const before=playback.plays.length;await sync.pollSynced();expect(playback.plays).toHaveLength(before);
  // What can't be saved changes nothing.
  await expect(sync.changeSynced({audioTrack:2},async()=>{throw new Error('not saved');})).rejects.toThrow('not saved');
  expect([playback.plays.length,sync.syncedPlayer.changing]).toEqual([before,false]);
  // Closed while it loads: they leave.
  await Bun.sleep(0);playback.playWith(async()=>{playback.player.session=null;});
  await sync.changeSynced({audioTrack:2},async()=>{});expect(sync.syncedPlayer.room).toBeNull();
 }finally{sync.syncedPlayer.room=null;playback.playWith(async()=>{});}
});

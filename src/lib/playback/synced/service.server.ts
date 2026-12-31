import { requireFeature } from '#lib/server/features.js';
import { ownedReadingSession } from '#lib/reading/sessions.server.js';
import { readingLocationSchema } from '#lib/reading/model.js';
import * as v from 'valibot';
import {getSql} from '#lib/server/db/index.js';
import {requireEnabledCategory} from '#lib/server/experimental.js';
import {AppError} from '#lib/server/security/errors.js';
import {requireFriend} from '#lib/social/service.server.js';
import {notify} from '#lib/server/notifications/index.js';
import {closeOthers,closePerson,closeRoom,publishRoom,publishState,roomFacts,seenPerson} from './lines.server';
import {forgetRoom,leftOtherParties,leftParty,seenInParty} from './transcodes.server';
import {cameIn,comingAlong,forgetGathering,gather,heardFrom,movedParty,needsLower,startAfresh,wentOut,type Gathered} from './gathering.server';
import {compatibleSource,defaultPartySettings} from './model';
import type {RoomState,PartySettings} from './model';
const uuid=v.pipe(v.string(),v.uuid());
const position=v.pipe(v.number(),v.minValue(0),v.maxValue(604800));
const settingsSchema=v.object({playback:v.picklist(['host','everyone','selected']),controllers:v.pipe(v.array(uuid),v.maxLength(16)),invitations:v.picklist(['host','everyone']),acceptInvites:v.boolean(),readyCheck:v.boolean(),hostDisconnect:v.picklist(['wait','continue','transfer']),queue:v.picklist(['host','everyone']),chat:v.optional(v.boolean())});
type PartyPermissions={host_id:string;settings:PartySettings};
function controls(r:PartyPermissions,userId:string,p:{joined:boolean}|undefined){return r.host_id===userId||p?.joined&&(r.settings.playback==='everyone'||r.settings.playback==='selected'&&r.settings.controllers.includes(userId));}
function permitted(r:PartyPermissions,userId:string,joined:boolean,action:string){
 return r.host_id===userId||joined&&!['policy','end','kick','promote','settings'].includes(action)&&(action==='ready'||(action==='queue'?r.settings.queue==='everyone':controls(r,userId,{joined})));
}
/** A host can only be someone who is friends with everybody else: `joined` leaves out who was invited and never came. */
async function validOwner(sql:ReturnType<typeof getSql>,id:string,userId:string,joined=false){
 const [unconnected]=await sql`SELECT 1 FROM synced_participants p WHERE p.room_id=${id} AND p.user_id<>${userId} AND (p.joined OR NOT ${joined}) AND NOT EXISTS(SELECT 1 FROM friendships f WHERE f.user_a=least(p.user_id,${userId}::uuid) AND f.user_b=greatest(p.user_id,${userId}::uuid) AND f.state='accepted') LIMIT 1`;
 return !unconnected;
}
/** Gives a party whose host is gone to someone who is in it, or to nobody when none of them knows all the others. */
async function handOver(sql:ReturnType<typeof getSql>,id:string,hostId:string):Promise<Record<string,any>|undefined>{
  const people:{user_id:string}[]=await sql`SELECT p.user_id FROM synced_participants p JOIN users u ON u.id=p.user_id WHERE p.room_id=${id} AND p.user_id<>${hostId} AND p.joined AND NOT u.disabled AND p.heartbeat_at>NOW()-INTERVAL '15 seconds' ORDER BY p.unavailable,p.buffering,u.username,p.user_id`;
  for(const joined of [false,true])for(const person of people)if(await validOwner(sql,id,person.user_id,joined)){
    const [room]=await sql`UPDATE synced_rooms SET host_id=${person.user_id},revision=revision+1 WHERE id=${id} RETURNING *`;
    return room;
  }
}
async function enabled(userId:string){await requireFeature(userId,'parties');}
/** Recheck actual item and both participants in the committing snapshot. Idle parties need no playback capability. */
async function requirePartyUse(sql:ReturnType<typeof getSql>,userId:string,workId:string|null,mediaType:string,hostId=userId){
 const [policy]=await sql`select coast_feature_enabled(${userId}::uuid,'parties') and coast_feature_enabled(${hostId}::uuid,'parties')
   and (${workId}::uuid is null or exists(select 1 from works where id=${workId}::uuid
     and coast_category_enabled(${userId}::uuid,category) and coast_category_enabled(${hostId}::uuid,category)
     and coast_feature_enabled(${userId}::uuid,case when ${mediaType}='reading' then 'reader' else 'playback' end)
     and coast_feature_enabled(${hostId}::uuid,case when ${mediaType}='reading' then 'reader' else 'playback' end))) as allowed`;
 if(!policy.allowed)throw new AppError(403,'This party or its medium is disabled.','feature_disabled');
}
export async function authorized(userId:string,id:string,cleanup=false){
  if(!cleanup)await enabled(userId);
  const [room]=await getSql()`SELECT r.*,p.joined AS viewer_joined,viewer.username AS viewer_name,viewer.settings->'social'->>'keepPartyMessages' AS viewer_keeps FROM synced_rooms r JOIN synced_participants p ON p.room_id=r.id
    JOIN users h ON h.id=r.host_id JOIN users viewer ON viewer.id=p.user_id WHERE r.id=${v.parse(uuid,id)} AND p.user_id=${userId} AND NOT h.disabled AND NOT viewer.disabled`;
  if(!room)throw new AppError(404,'Synced session not found.');
  if(!cleanup&&room.media_id&&room.media_type!=='reading')requireEnabledCategory(await requireFeature(userId,'playback'),room.media_type==='audio'?'music':'screen');
  if(!cleanup&&room.media_type==='reading'&&room.media_id){const [work]=await getSql()`SELECT kind FROM works WHERE id=${room.media_id}`;if(!work)throw new AppError(404,'Reading work not found.');requireEnabledCategory(await requireFeature(userId,'reader'),work.kind);}
  if(!cleanup)await requireFeature(room.host_id,'parties');
  if(!cleanup&&room.host_id!==userId)await requireFriend(userId,room.host_id);
  return room;
}
async function playback(userId:string,id:string){
  const [p]=await getSql()`SELECT p.* FROM playback_sessions p JOIN provider_connections c ON c.id=p.connection_id JOIN provider_instances i ON i.id=c.instance_id
    WHERE p.share_id IS NULL AND p.id=${v.parse(uuid,id)} AND p.user_id=${userId} AND p.expires_at>NOW() AND p.state<>'stopped' AND c.account_generation=p.account_generation AND c.status='connected' AND i.enabled`;
  if(!p)throw new AppError(409,'Prepare your own playable source before joining.');
  requireEnabledCategory(await requireFeature(userId,'playback'),p.media_type==='audio'?'music':'screen');
  return p;
}
function descriptor(p:Record<string,any>){return {mediaId:p.media_id,mediaType:p.media_type,edition:p.edition||'',durationSeconds:Number(p.duration_seconds)};}
type Left={ended:string[];handed:Record<string,any>[]};
async function leaveOthers(sql:ReturnType<typeof getSql>,userId:string,except:string):Promise<Left>{
  const hosted:{id:string}[]=await sql`SELECT id FROM synced_rooms WHERE host_id=${userId} AND id<>${except} AND ended_at IS NULL ORDER BY id FOR UPDATE`;
  await sql`UPDATE synced_participants SET joined=FALSE,buffering=FALSE,playback_id=NULL,reading_session_id=NULL WHERE user_id=${userId} AND room_id<>${except}`;
  const left:Left={ended:[],handed:[]};
  for(const {id} of hosted){
    const handed=await handOver(sql,id,userId);
    if(handed){left.handed.push(handed);continue;}
    await sql`UPDATE synced_rooms SET ended_at=NOW(),revision=revision+1 WHERE id=${id}`;
    left.ended.push(id);
  }
  return left;
}
/** Once the move to another party is committed. */
function closeLeft(userId:string,except:string,left:Left){
  for(const room of left.ended){closeRoom(room,'ended');forgetRoom(room);forgetGathering(room);}
  for(const room of left.handed){wentOut(room.id,userId);publishRoom(roomFacts(room));}
  closeOthers(userId,except);
  leftOtherParties(userId,except);
}
/** What a queue may hold next to what is on: songs beside a song, movies and episodes beside either. */
const queued={audio:['track'],video:['movie','episode']} as const;
async function requireQueue(sql:ReturnType<typeof getSql>,mediaType:string,queue:string[]){
  if(!queue.length)return;
  const kinds=[...queued[mediaType==='audio'?'audio':'video']];
  const [invalid]=await sql`SELECT count(*)::int AS count FROM unnest(${getSql().array(queue,'TEXT')}::uuid[]) q(id) LEFT JOIN works w ON w.id=q.id WHERE w.kind IS NULL OR NOT w.kind=ANY(${getSql().array(kinds,'TEXT')}::text[])`;
  if(invalid.count)throw new AppError(400,mediaType==='audio'?'Choose music tracks for the shared queue.':'Choose movies and episodes for the shared queue.');
}
export async function createRoom(userId:string,input:unknown){
  await enabled(userId);
  const data=v.parse(v.object({playbackId:v.optional(uuid),readingSessionId:v.optional(uuid),positionSeconds:v.optional(position,0),paused:v.optional(v.boolean(),true),queue:v.optional(v.pipe(v.array(uuid),v.maxLength(200)),[]),queueIndex:v.optional(v.pipe(v.number(),v.integer(),v.minValue(0),v.maxValue(199)),0)}),input);
  if(data.playbackId&&data.readingSessionId)throw new AppError(400,'Choose one party medium.');
  const reading=data.readingSessionId?await ownedReadingSession(userId,data.readingSessionId):null;
  const p=data.playbackId?await playback(userId,data.playbackId):null;
  if(p&&!(p.duration_seconds>0))throw new AppError(409,'This source has no duration and cannot be synchronized.');
  const queue=p?data.queue:[];
  if(queue.length && queue[data.queueIndex]!==p?.media_id)throw new AppError(400,'What plays must belong to the shared queue.');
  if(p)await requireQueue(getSql(),p.media_type,queue);
  const id=crypto.randomUUID();let left:Left={ended:[],handed:[]};
  await getSql().begin(async sql=>{
    await requirePartyUse(sql,userId,reading?.workId??p?.media_id??null,reading?'reading':p?.media_type??'video');
    await sql`SELECT pg_advisory_xact_lock(hashtextextended(${`synced-user:${userId}`},0))`;
    left=await leaveOthers(sql,userId,id);
    await sql`INSERT INTO synced_rooms (id,host_id,media_id,media_type,edition,duration_seconds,position_seconds,paused,queue,queue_index,reading,reading_format,settings)
      VALUES (${id},${userId},${reading?.workId??p?.media_id??null},${reading?'reading':p?.media_type??'video'},${reading?.edition??p?.edition??''},${p?.duration_seconds??0},${Math.min(data.positionSeconds,p?.duration_seconds??0)},${p?data.paused:true},${queue}::jsonb,${data.queueIndex},${reading?.location??null}::jsonb,${reading?.format??null},${defaultPartySettings}::jsonb)`;
    await sql`INSERT INTO synced_participants (room_id,user_id,playback_id,reading_session_id,joined,heartbeat_at) VALUES (${id},${userId},${p?.id??null},${reading?.id??null},TRUE,NOW())`;
  });
  closeLeft(userId,id,left);
  return roomState(userId,id);
}
export async function inviteParticipant(userId:string,id:string,input:unknown,told=true){
  const room=await authorized(userId,id);
  if(room.ended_at)throw new AppError(409,'This session has ended.');
  const {friendId}=v.parse(v.object({friendId:uuid}),input);await requireFriend(userId,friendId);
  await getSql().begin(async sql=>{
    const [r]=await sql`SELECT * FROM synced_rooms WHERE id=${id} AND ended_at IS NULL AND created_at>NOW()-INTERVAL '24 hours' FOR UPDATE`;
    if(!r)throw new AppError(409,'This session has ended.');
    await requirePartyUse(sql,userId,r.media_id,r.media_type,r.host_id);
    await requirePartyUse(sql,friendId,r.media_id,r.media_type,r.host_id);
    const [member]=await sql`SELECT joined FROM synced_participants WHERE room_id=${id} AND user_id=${userId}`;
    if(!r.settings.acceptInvites)throw new AppError(409,'Invitations are closed for this party.');
    if(r.host_id!==userId&&(!member?.joined||r.settings.invitations!=='everyone'))throw new AppError(403,'Only the host can invite friends to this party.');
    if(r.host_id!==userId)await requireFriend(r.host_id,friendId);
    const [count]=await sql`SELECT count(*)::int AS total FROM synced_participants WHERE room_id=${id}`;
    if(count.total>=16)throw new AppError(409,'This session already has 16 participants.');
    await sql`INSERT INTO synced_participants (room_id,user_id) VALUES (${id},${friendId}) ON CONFLICT DO NOTHING`;
    // Someone who joins an Open friend asked for it themselves, and needs no invitation in their notifications.
    if(!told)return;
    await sql`DELETE FROM notifications WHERE user_id=${friendId} AND source_key=${`synced:${id}`}`;
    await notify({userId:friendId,kind:'synced-invite',title:'Join a party',sourceKey:`synced:${id}`,data:{actorId:userId,subjectId:id,workId:room.media_id,destination:`/synced/${id}`}},sql);
  });return {invited:true};
}
export async function joinRoom(userId:string,id:string,input:unknown){
  const room=await authorized(userId,id);
  const {playbackId,readingSessionId,revision}=v.parse(v.object({playbackId:v.optional(uuid),readingSessionId:v.optional(uuid),revision:v.pipe(v.number(),v.integer())}),input);
  const p=playbackId?await playback(userId,playbackId):null;
  const reading=readingSessionId?await ownedReadingSession(userId,readingSessionId):null;
  if(playbackId&&readingSessionId)throw new AppError(400,'Choose one party medium.');
  if(room.media_id&&room.media_type==='reading'&&(!reading||reading.workId!==room.media_id||reading.edition!==room.edition||reading.format!==room.reading_format))throw new AppError(409,'Open your own copy of the same reading edition before joining.');
  if(room.media_type!=='reading'&&reading)throw new AppError(409,'This party changed to playback.');
  if(room.media_id&&room.media_type!=='reading'&&(!p||!compatibleSource(descriptor(room),descriptor(p))))throw new AppError(409,'Your source has a different edition or duration. Choose a matching version to join.');
  let midway=false;let left:Left={ended:[],handed:[]};
  await getSql().begin(async sql=>{
    await requirePartyUse(sql,userId,room.media_id,room.media_type,room.host_id);
    await sql`SELECT pg_advisory_xact_lock(hashtextextended(${`synced-user:${userId}`},0))`;
    const [r]=await sql`SELECT revision,settings,host_id,media_id,paused FROM synced_rooms WHERE id=${id} AND ended_at IS NULL AND created_at>NOW()-INTERVAL '24 hours' FOR UPDATE`;
    if(!r||r.revision!==revision)throw new AppError(409,'The session changed while preparing. Refresh and try again.');
    const [member]=await sql`SELECT joined,playback_id IS NOT NULL OR reading_session_id IS NOT NULL AS has_source,
      EXISTS(SELECT 1 FROM synced_participants o WHERE o.room_id=${id} AND o.user_id<>${userId} AND o.joined AND o.heartbeat_at>NOW()-INTERVAL '15 seconds') AS others FROM synced_participants WHERE room_id=${id} AND user_id=${userId}`;
    // The next title is prepared by everybody at once, and they start it together.
    midway=!!r.media_id&&!r.paused&&!!member?.others&&!(member?.joined&&!member.has_source);
    if(r.host_id!==userId&&!member?.joined&&!r.settings.acceptInvites)throw new AppError(409,'This party is closed to new members.');
    left=await leaveOthers(sql,userId,id);
    await sql`UPDATE synced_participants SET playback_id=${p?.id??null},reading_session_id=${reading?.id??null},joined=TRUE,ready=ready OR ${midway},buffering=FALSE,unavailable=FALSE,heartbeat_at=NOW() WHERE room_id=${id} AND user_id=${userId}`;
  });
  cameIn(id,userId,midway);
  closeLeft(userId,id,left);
  return roomState(userId,id);
}
export async function roomState(userId:string,id:string,input?:unknown):Promise<RoomState>{
  try{
    const room=await readRoom(userId,id,input);
    seenPerson(userId,id);
    publishState(room);
    seenInParty(userId,room,room.participants.some(person=>person.userId===userId&&person.joined));
    return room;
  }catch(error){
    // Whatever refuses this person's heartbeat also ends what they are sent.
    if(error instanceof AppError&&[403,404].includes(error.status)){closePerson(userId,id,'access');leftParty(userId,id);wentOut(id,userId);}
    throw error;
  }
}
async function readRoom(userId:string,id:string,input?:unknown):Promise<RoomState>{
  await authorized(userId,id);
  const heartbeat=input===undefined?null:v.parse(v.object({buffering:v.boolean(),unavailable:v.optional(v.boolean(),false),positionSeconds:v.optional(position),measuredAt:v.optional(v.pipe(v.number(),v.finite())),revision:v.optional(v.pipe(v.number(),v.integer()))}),input);
  return getSql().begin(async sql=>{
    const [r]=await sql`SELECT * FROM synced_rooms WHERE id=${id} FOR UPDATE`;
    await requirePartyUse(sql,userId,r.media_id,r.media_type,r.host_id);
    if(heartbeat)await sql`UPDATE synced_participants SET heartbeat_at=NOW(),buffering=${heartbeat.buffering},unavailable=${heartbeat.unavailable} WHERE room_id=${id} AND user_id=${userId} AND joined`;
    // Friendship removal and disabled accounts revoke session participation too.
    await sql`UPDATE synced_participants p SET joined=FALSE,buffering=FALSE WHERE p.room_id=${id} AND p.joined AND p.user_id<>${r.host_id} AND (EXISTS(SELECT 1 FROM users u WHERE u.id=p.user_id AND u.disabled) OR NOT EXISTS(SELECT 1 FROM friendships f WHERE f.user_a=least(p.user_id,${r.host_id}::uuid) AND f.user_b=greatest(p.user_id,${r.host_id}::uuid) AND f.state='accepted'))`;
    await sql`UPDATE synced_participants p SET joined=FALSE,buffering=FALSE WHERE p.room_id=${id} AND p.joined AND p.playback_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM playback_sessions b JOIN provider_connections c ON c.id=b.connection_id JOIN provider_instances i ON i.id=c.instance_id
      WHERE b.id=p.playback_id AND b.user_id=p.user_id AND b.expires_at>NOW() AND c.account_generation=b.account_generation AND c.status='connected' AND i.enabled)`;
    await sql`UPDATE synced_participants p SET joined=FALSE,buffering=FALSE WHERE p.room_id=${id} AND p.joined AND p.reading_session_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM reading_sessions b JOIN users u ON u.id=b.user_id LEFT JOIN provider_connections c ON c.id=b.connection_id LEFT JOIN provider_instances i ON i.id=c.instance_id
      WHERE b.id=p.reading_session_id AND b.user_id=p.user_id AND NOT u.disabled AND b.share_id IS NULL AND b.closed_at IS NULL AND b.expires_at>NOW() AND (b.connection_id IS NULL OR c.status='connected' AND i.enabled AND c.account_generation=b.account_generation))`;
    const members:RoomState['participants']=await sql`SELECT p.user_id AS "userId",u.username,CASE WHEN social_visible(u.id,${userId}::uuid,'details') THEN u.settings->'profile'->>'avatar' END AS avatar,p.joined,p.buffering,p.ready,p.unavailable,(p.heartbeat_at>NOW()-INTERVAL '15 seconds') AS online FROM synced_participants p JOIN users u ON u.id=p.user_id WHERE p.room_id=${id} ORDER BY (p.user_id=${r.host_id}) DESC,u.username,p.user_id`;
    const controllers=r.settings.controllers.filter((user:string)=>members.some(member=>member.userId===user&&member.joined));
    if(controllers.length!==r.settings.controllers.length){
      r.settings={...r.settings,controllers};r.revision++;
      await sql`UPDATE synced_rooms SET settings=${r.settings}::jsonb,revision=${r.revision} WHERE id=${id}`;
    }
    const queueItems= r.media_type==='audio' ? await sql`SELECT q.id,coalesce(m.title,'Unknown track') AS title,CASE WHEN EXISTS(SELECT 1 FROM availability a JOIN provider_connections c ON c.id=a.connection_id JOIN provider_instances i ON i.id=c.instance_id WHERE a.media_id=q.id AND a.user_id=${userId} AND a.state='available' AND c.status='connected' AND i.enabled) THEN 'available' ELSE 'unknown' END AS availability
      FROM unnest(${sql.array(r.queue,'TEXT')}::uuid[]) WITH ORDINALITY q(id,ordinal) LEFT JOIN music_works m ON m.id=q.id ORDER BY q.ordinal` : [];
    if(heartbeat&&members.some(person=>person.userId===userId&&person.joined))heardFrom(id,userId,heartbeat);
    let hostOnline=members.some(p=>p.userId===r.host_id&&p.joined&&p.online);
    if(!hostOnline&&r.settings.hostDisconnect==='transfer'&&!r.ended_at){
      // A host who closes one book to open the next has no source for a moment, and is still the host.
      const away=!members.some(p=>p.userId===r.host_id&&p.online);
      const handed=away?await handOver(sql,id,r.host_id):undefined;
      if(handed)Object.assign(r,handed);
      // With nobody to take it, the party plays on as it is until the host is back.
      hostOnline=!!handed||members.some(p=>p.joined&&p.online);
    }
    let grace=false;
    if(!hostOnline&&r.settings.hostDisconnect==='continue'){
      const [host]=await sql`SELECT heartbeat_at FROM synced_participants WHERE room_id=${id} AND user_id=${r.host_id}`;
      grace=!!host?.heartbeat_at&&Date.now()-new Date(host.heartbeat_at).getTime()<60000;
    }
    const now=new Date();
    const clock=Math.min(r.duration_seconds,r.position_seconds+(!r.paused&&!r.buffering_paused?Math.max(0,now.getTime()-new Date(r.updated_at).getTime())/1000:0));
    // Someone whose player gave up may never come back, so the others don't wait for them, unless nobody is left who can play.
    const here=members.filter(p=>p.joined&&p.online);
    const gathered:Gathered=r.buffering_policy==='together'&&r.media_id?gather(id,here,{revision:r.revision,positionSeconds:clock,paused:r.paused,waiting:r.buffering_paused}):{waits:false};
    for(const person of members)person.coming=person.joined&&comingAlong(id,person.userId);
    const blocked=(!hostOnline&&!grace)||(r.settings.readyCheck&&members.some(p=>p.joined&&!p.ready))||gathered.waits;
    for(const person of members)person.awaited=blocked&&(!!gathered.awaited?.includes(person.userId)||r.settings.readyCheck&&person.joined&&!person.ready||!hostOnline&&!grace&&person.userId===r.host_id);
    if(!r.ended_at&&(blocked!==r.buffering_paused||new Date(r.created_at).getTime()<Date.now()-86400000)){
      const pos=gathered.positionSeconds??clock;
      const expired=new Date(r.created_at).getTime()<Date.now()-86400000;
      await sql`UPDATE synced_rooms SET position_seconds=${pos},buffering_paused=${blocked},updated_at=${now},revision=revision+1,ended_at=${expired?now:null} WHERE id=${id}`;
      Object.assign(r,{position_seconds:pos,buffering_paused:blocked,updated_at:now,revision:r.revision+1,ended_at:expired?now:null});
    }
    return {id:r.id,createdAt:new Date(r.created_at).toISOString(),hostId:r.host_id,mediaId:r.media_id,mediaType:r.media_type,reading:r.reading,readingFormat:r.reading_format,edition:r.edition,durationSeconds:r.duration_seconds,positionSeconds:r.position_seconds,paused:r.paused,bufferingPaused:r.buffering_paused,bufferingPolicy:r.buffering_policy,settings:r.settings,queue:r.queue,queueIndex:r.queue_index,queueItems,revision:r.revision,updatedAt:new Date(r.updated_at).toISOString(),serverTime:new Date().toISOString(),ended:!!r.ended_at,participants:members.map(p=>({...p,online:!!p.online})),lower:needsLower(id,userId)} as RoomState;
  });
}
export async function commandRoom(userId:string,id:string,input:unknown){
  const room=await authorized(userId,id);
  const data=v.parse(v.object({revision:v.pipe(v.number(),v.integer()),action:v.picklist(['play','pause','seek','policy','item','stop','end','kick','promote','settings','ready','queue','location']),readingSessionId:v.optional(uuid),location:v.optional(readingLocationSchema),userId:v.optional(uuid),ready:v.optional(v.boolean()),settings:v.optional(settingsSchema),positionSeconds:v.optional(position),policy:v.optional(v.picklist(['together','catch-up'])),playbackId:v.optional(uuid),queueIndex:v.optional(v.pipe(v.number(),v.integer(),v.minValue(0),v.maxValue(199))),queue:v.optional(v.pipe(v.array(uuid),v.maxLength(200))),expected:v.optional(v.object({mediaId:uuid,edition:v.pipe(v.string(),v.maxLength(1000))}))}),input);
  if(!permitted(room,userId,room.viewer_joined,data.action))throw new AppError(403,'Playback is controlled by the host.');
  const reading=data.action==='item'&&data.readingSessionId?await ownedReadingSession(userId,data.readingSessionId):null;
  if(data.playbackId&&data.readingSessionId)throw new AppError(400,'Choose one party medium.');
  const p=data.action==='item'&&data.playbackId?await playback(userId,data.playbackId):null;
  if(data.action==='item'&&!p&&!reading)throw new AppError(400,'Prepare the next item first.');
  if(!room.media_id&&['play','pause','seek'].includes(data.action))throw new AppError(409,'Choose something to play first.');
  // Without one of its own, what comes next keeps the queue it is in. A movie or an episode that is in none starts without.
  const queue:string[]=p?data.queue??(room.media_type===p.media_type&&room.queue.includes(p.media_id)?room.queue:p.media_type==='audio'?[p.media_id]:[]):[];
  const queueIndex=p?.media_type==='audio'?(data.queueIndex??Math.max(0,queue.indexOf(p.media_id))):Math.max(0,queue.indexOf(p?.media_id));
  if(p&&(!(p.duration_seconds>0)||queue.length>0&&queue[queueIndex]!==p.media_id))throw new AppError(409,'Choose a compatible item in this shared queue.');
  if(p)await requireQueue(getSql(),p.media_type,queue);
  // The row as this command left it; nothing when it changed nothing.
  let changed:Record<string,any>|undefined;
  await getSql().begin(async sql=>{
    const [r]=await sql`SELECT * FROM synced_rooms WHERE id=${id} FOR UPDATE`;
    const [actor]=await sql`SELECT joined FROM synced_participants WHERE room_id=${id} AND user_id=${userId}`;
    if(!actor)throw new AppError(403,'You are no longer participating.');
    if(!permitted(r,userId,actor?.joined??false,data.action))throw new AppError(403,'Playback is controlled by the host.');
    // Two people at once: the later play, pause or seek still means the same while the item they saw is on.
    const late=['play','pause','seek'].includes(data.action)&&data.revision<r.revision&&data.expected?.mediaId===r.media_id&&data.expected?.edition===r.edition;
    if(r.ended_at||new Date(r.created_at).getTime()<=Date.now()-86400000||r.revision!==data.revision&&!late)throw new AppError(409,'The session changed. Refresh before changing playback.');
    await requirePartyUse(sql,userId,reading?.workId??p?.media_id??r.media_id,reading?'reading':p?.media_type??r.media_type,r.host_id);
    let restoreReadingHost=false;
    if(reading){
      const [source]=await sql`SELECT b.id FROM reading_sessions b JOIN users u ON u.id=b.user_id LEFT JOIN provider_connections c ON c.id=b.connection_id LEFT JOIN provider_instances i ON i.id=c.instance_id WHERE b.id=${reading.id} AND b.user_id=${userId} AND b.share_id IS NULL AND b.closed_at IS NULL AND b.expires_at>NOW() AND NOT u.disabled AND (b.connection_id IS NULL OR c.status='connected' AND i.enabled AND c.account_generation=b.account_generation) FOR SHARE OF b`;
      if(!source)throw new AppError(410,'This reading session has ended.');
      if(!actor.joined&&r.host_id===userId){
        // A room read may have observed our deliberate source close during handover.
        // Only that still-live host membership can recover, never a removed/expired source.
        const [handover]=await sql`SELECT p.user_id FROM synced_participants p JOIN reading_sessions b ON b.id=p.reading_session_id JOIN users u ON u.id=p.user_id LEFT JOIN provider_connections c ON c.id=b.connection_id LEFT JOIN provider_instances i ON i.id=c.instance_id WHERE p.room_id=${id} AND p.user_id=${userId} AND p.heartbeat_at>NOW()-INTERVAL '15 seconds' AND b.user_id=p.user_id AND b.share_id IS NULL AND b.closed_at IS NOT NULL AND b.expires_at>NOW() AND NOT u.disabled AND (b.connection_id IS NULL OR c.status='connected' AND i.enabled AND c.account_generation=b.account_generation)`;
        restoreReadingHost=!!handover;
        if(!restoreReadingHost)throw new AppError(403,'Rejoin the party before changing its reading source.');
      }
    }
    if(data.policy!==undefined&&data.action!=='policy'||data.positionSeconds!==undefined&&data.action!=='seek')throw new AppError(400,'Use the matching playback action.');
    if(data.action==='policy'&&!data.policy)throw new AppError(400,'Choose a buffering policy.');
    if(data.action==='seek'&&data.positionSeconds===undefined)throw new AppError(400,'Choose a playback position.');
    if(p&&data.queue&&r.host_id!==userId&&r.settings.queue!=='everyone'&&JSON.stringify(data.queue)!==JSON.stringify(r.queue))throw new AppError(403,'Only the host can change this queue.');
    if(r.media_type==='reading'&&['play','pause','seek'].includes(data.action))throw new AppError(400,'Reading parties synchronize locations, not playback seconds.');
    if(data.location!==undefined&&data.action!=='location')throw new AppError(400,'Use the reading location action.');
    if(data.action==='location'){
      const location=data.location;
      const [member]=await sql`SELECT b.* FROM synced_participants p JOIN reading_sessions b ON b.id=p.reading_session_id JOIN users u ON u.id=b.user_id LEFT JOIN provider_connections c ON c.id=b.connection_id LEFT JOIN provider_instances i ON i.id=c.instance_id WHERE p.room_id=${id} AND p.user_id=${userId} AND p.joined AND b.share_id IS NULL AND b.closed_at IS NULL AND b.expires_at>NOW() AND NOT u.disabled AND (b.connection_id IS NULL OR c.status='connected' AND i.enabled AND c.account_generation=b.account_generation)`;
      if(r.media_type!=='reading'||!location||!member||member.work_id!==r.media_id||member.edition!==r.edition||member.format!==location.format||r.reading_format!==location.format||location.format!=='epub'&&location.page>location.total)throw new AppError(409,'Choose a valid location in your joined reading edition.');
      if(r.reading&&r.reading.format!==location.format||r.reading&&location.format!=='epub'&&r.reading.total!==location.total)throw new AppError(409,'This file has a different reading layout.');
      [changed]=await sql`UPDATE synced_rooms SET reading=${location}::jsonb,updated_at=NOW(),revision=revision+1 WHERE id=${id} RETURNING *`;return;
    }
    if(data.action==='ready'){
      if(data.ready===undefined)throw new AppError(400,'Choose your ready state.');
      await sql`UPDATE synced_participants SET ready=${data.ready} WHERE room_id=${id} AND user_id=${userId} AND joined`;
      [changed]=await sql`UPDATE synced_rooms SET revision=revision+1 WHERE id=${id} RETURNING *`;return;
    }
    if(data.action==='settings'){
      if(!data.settings)throw new AppError(400,'Choose party settings.');
      const [invalid]=await sql`SELECT 1 FROM unnest(${sql.array(data.settings.controllers,'TEXT')}::uuid[]) c(id) WHERE NOT EXISTS(SELECT 1 FROM synced_participants p WHERE p.room_id=${id} AND p.user_id=c.id AND p.joined) LIMIT 1`;
      if(invalid)throw new AppError(400,'Controllers must be joined participants.');
      // Everyone is asked once it is turned on, also those who came while the film was running.
      if(data.settings.readyCheck&&!r.settings.readyCheck)await sql`UPDATE synced_participants SET ready=FALSE WHERE room_id=${id}`;
      // A browser that does not know about chat leaves it as it is.
      [changed]=await sql`UPDATE synced_rooms SET settings=settings||${data.settings}::jsonb,revision=revision+1 WHERE id=${id} RETURNING *`;return;
    }
    if(data.action==='queue'){
      if(!['audio','video'].includes(r.media_type)||!data.queue||data.queueIndex===undefined||data.queue[data.queueIndex]!==r.media_id)throw new AppError(400,r.media_type==='audio'?'Keep the playing track in the music queue.':'Keep what plays in the queue.');
      // A movie or an episode is in it once, so its place is known without counting.
      if(r.media_type==='video'&&new Set(data.queue).size!==data.queue.length)throw new AppError(400,'That is in the queue already.');
      await requireQueue(sql,r.media_type,data.queue);
      [changed]=await sql`UPDATE synced_rooms SET queue=${data.queue}::jsonb,queue_index=${data.queueIndex},revision=revision+1 WHERE id=${id} RETURNING *`;return;
    }
    if(data.action==='kick'||data.action==='promote'){
      if(!data.userId||data.userId===r.host_id)throw new AppError(400,'Choose another party participant.');
      const [target]=await sql`SELECT p.joined,u.disabled FROM synced_participants p JOIN users u ON u.id=p.user_id WHERE p.room_id=${id} AND p.user_id=${data.userId} FOR UPDATE OF p`;
      if(!target)throw new AppError(404,'Participant not found.');
      if(data.action==='kick'){
        await sql`DELETE FROM synced_participants WHERE room_id=${id} AND user_id=${data.userId}`;
        await sql`UPDATE synced_rooms SET settings=jsonb_set(settings,'{controllers}',${r.settings.controllers.filter((user:string)=>user!==data.userId)}::jsonb) WHERE id=${id}`;
      }
      else {
        if(!target.joined||target.disabled)throw new AppError(409,'The new owner must have joined the party.');
        if(!await validOwner(sql,id,data.userId))throw new AppError(409,'The new owner must be friends with everyone invited to this party.');
        await sql`UPDATE synced_rooms SET host_id=${data.userId} WHERE id=${id}`;
      }
      [changed]=await sql`UPDATE synced_rooms SET revision=revision+1 WHERE id=${id} RETURNING *`;
      return;
    }
    if(data.action==='pause'&&r.paused||data.action==='play'&&!r.paused)return;
    const now=new Date();let pos=Math.min(r.duration_seconds,r.position_seconds+(!r.paused&&!r.buffering_paused?Math.max(0,now.getTime()-new Date(r.updated_at).getTime())/1000:0));
    if(data.positionSeconds!==undefined)pos=Math.min(r.duration_seconds,data.positionSeconds);
    if(data.action==='stop'){pos=0;await sql`UPDATE synced_participants SET playback_id=NULL,reading_session_id=NULL,buffering=FALSE WHERE room_id=${id}`;}
    if(reading){pos=0;await sql`UPDATE synced_participants SET ready=FALSE,unavailable=FALSE,playback_id=NULL,reading_session_id=NULL,buffering=joined WHERE room_id=${id}`;await sql`UPDATE synced_participants SET reading_session_id=${reading.id},joined=joined OR ${restoreReadingHost},buffering=FALSE WHERE room_id=${id} AND user_id=${userId}`;}
    if(p){pos=0;await sql`UPDATE synced_participants SET ready=FALSE,unavailable=FALSE WHERE room_id=${id}`;await sql`UPDATE synced_participants SET playback_id=NULL,reading_session_id=NULL,buffering=TRUE WHERE room_id=${id} AND user_id<>${userId} AND joined`;await sql`UPDATE synced_participants SET playback_id=${p.id},reading_session_id=NULL WHERE room_id=${id} AND user_id=${userId}`;}
    [changed]=await sql`UPDATE synced_rooms SET position_seconds=${pos},paused=${reading||data.action==='pause'||data.action==='stop'?true:data.action==='play'||p?false:r.paused},buffering_policy=${data.policy||r.buffering_policy},
      reading=${data.action==='stop'||p?null:reading?reading.location:r.reading}::jsonb,reading_format=${data.action==='stop'||p?null:reading?reading.format:r.reading_format},media_type=${reading?'reading':p?.media_type??r.media_type},queue=${reading?[]:p?queue:r.queue}::jsonb,queue_index=${reading?0:p?queueIndex:r.queue_index},media_id=${data.action==='stop'?null:reading?.workId??p?.media_id??r.media_id},edition=${reading?.edition??(p?p.edition||'':r.edition)},duration_seconds=${reading?0:p?.duration_seconds??r.duration_seconds},updated_at=${now},revision=revision+1,ended_at=${data.action==='end'?now:null} WHERE id=${id} RETURNING *`;
  });
  if(changed){
    if(data.action==='kick'){closePerson(data.userId!,id,'kicked');leftParty(data.userId!,id);wentOut(id,data.userId!);}
    if(data.action==='item')startAfresh(id);
    if(['seek','item'].includes(data.action))movedParty(id);
    if(data.action==='end')forgetGathering(id);
    // Before the state below is read, so the others hear of it as soon as it is true.
    publishRoom(roomFacts(changed),['seek','item','stop'].includes(data.action));
  }
  return roomState(userId,id);
}
export async function leaveRoom(userId:string,id:string){
  await authorized(userId,id,true);
  // A host who leaves gives the party to someone else. It only ends when nobody can have it.
  const {ended,handed}=await getSql().begin(async sql=>{
    const [r]=await sql`SELECT host_id,ended_at FROM synced_rooms WHERE id=${id} FOR UPDATE`;
    await sql`UPDATE synced_participants SET joined=FALSE,buffering=FALSE,playback_id=NULL,reading_session_id=NULL WHERE room_id=${id} AND user_id=${userId}`;
    if(r.host_id!==userId||r.ended_at)return {ended:!!r.ended_at};
    const handed=await handOver(sql,id,userId);
    if(!handed)await sql`UPDATE synced_rooms SET ended_at=NOW(),revision=revision+1 WHERE id=${id}`;
    return {ended:!handed,handed};
  });
  if(ended){closeRoom(id,'ended');forgetRoom(id);forgetGathering(id);return {left:true};}
  closePerson(userId,id,'left');leftParty(userId,id);wentOut(id,userId);
  if(handed)publishRoom(roomFacts(handed));
  return {left:true};
}

export async function declineInvitation(userId:string,id:string){
  const room=await authorized(userId,id,true);
  if(room.host_id===userId)throw new AppError(409,'The host cannot decline their own session.');
  await getSql().begin(async sql=>{
    const [participant]=await sql`SELECT joined FROM synced_participants WHERE room_id=${id} AND user_id=${userId} FOR UPDATE`;
    if(participant?.joined)throw new AppError(409,'Leave the session before declining an invitation.');
    await sql`DELETE FROM synced_participants WHERE room_id=${id} AND user_id=${userId}`;
    await sql`UPDATE notifications SET dismissed_at=NOW(),read_at=coalesce(read_at,NOW()) WHERE user_id=${userId} AND kind='synced-invite' AND data->>'subjectId'=${id}`;
  });
  return {declined:true};
}

export async function listRooms(userId:string):Promise<{id:string;createdAt:string;host:string;hostId:string;mediaId:string|null;mediaType:'audio'|'video'|'reading';reading?:RoomState['reading'];joined:boolean;progress:number|null;durationSeconds:number;positionSeconds:number;paused:boolean;bufferingPaused:boolean;updatedAt:string;participants:{userId:string;username:string;avatar:string|null;joined:boolean}[]}[]>{
  await enabled(userId);
  const rows=await getSql()`SELECT r.id,r.created_at AS "createdAt",u.username AS host,r.host_id AS "hostId",r.media_id AS "mediaId",r.media_type AS "mediaType",r.reading,p.joined,r.duration_seconds AS "durationSeconds",r.position_seconds AS "positionSeconds",r.paused,r.buffering_paused AS "bufferingPaused",r.updated_at AS "updatedAt",
    CASE WHEN r.media_id IS NOT NULL AND r.duration_seconds>0 THEN least(1.0,greatest(0.0,(r.position_seconds+CASE WHEN NOT r.paused AND NOT r.buffering_paused THEN greatest(0,extract(epoch from now()-r.updated_at)) ELSE 0 END)/r.duration_seconds)) END::real AS progress,
    (SELECT coalesce(jsonb_agg(jsonb_build_object('userId',member.id,'username',member.username,'joined',participant.joined,'avatar',CASE WHEN social_visible(member.id,${userId}::uuid,'details') THEN member.settings->'profile'->>'avatar' END) ORDER BY (member.id=r.host_id) DESC,member.username),'[]'::jsonb)
     FROM synced_participants participant JOIN users member ON member.id=participant.user_id
     WHERE participant.room_id=r.id AND NOT member.disabled AND coast_feature_enabled(member.id,'parties') AND
     (member.id=r.host_id OR EXISTS(SELECT 1 FROM friendships f WHERE f.user_a=least(member.id,r.host_id) AND f.user_b=greatest(member.id,r.host_id) AND f.state='accepted'))) AS participants FROM synced_rooms r
    JOIN synced_participants p ON p.room_id=r.id JOIN users u ON u.id=r.host_id
    WHERE p.user_id=${userId} AND NOT u.disabled AND r.ended_at IS NULL
    AND coast_feature_enabled(r.host_id,'parties')
    AND (r.media_id is null or exists(select 1 from works w where w.id=r.media_id and coast_category_enabled(${userId}::uuid,w.category) and coast_category_enabled(r.host_id,w.category) and coast_feature_enabled(${userId}::uuid,case when r.media_type='reading' then 'reader' else 'playback' end) and coast_feature_enabled(r.host_id,case when r.media_type='reading' then 'reader' else 'playback' end)))
    AND r.created_at>NOW()-INTERVAL '24 hours'
    AND (r.host_id=${userId} OR EXISTS(SELECT 1 FROM friendships f WHERE f.user_a=least(r.host_id,${userId}::uuid) AND f.user_b=greatest(r.host_id,${userId}::uuid) AND f.state='accepted'))
    ORDER BY r.updated_at DESC LIMIT 60`;
  return rows;
}

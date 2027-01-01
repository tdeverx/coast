import { requireFeature,lockFeaturePolicyInTransaction } from '#lib/server/features.js';
import * as v from 'valibot';
import {and,eq,sql} from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/bun-sql';
import { requireReadableWord } from './word-access.server';
import {collectionCTE,collectionRead} from '#lib/collection/query.server.js';
import {getSql,getDb} from '#lib/server/db/index.js';
import {socialRecommendations,friendships,notifications,works} from '#lib/server/db/schema.js';
import {trackInTransaction} from '#lib/core/tracking/service.server.js';
import {enqueueTraktChangeInTransaction,enqueueCollectionProjectionInTransaction} from '#lib/sync/changes.server.js';
import {notify,notifyMany,resolveNotification} from '#lib/server/notifications/index.js';
import {AppError} from '#lib/server/security/errors.js';
import {emojis} from './model';
import {friendLastActiveSql,friendOpenSql,friendStatusSql} from './status.server';
import {categoryEnabled} from '#lib/experimental.js';
import {enabledCategories} from '#lib/server/experimental.js';
const uuid=v.pipe(v.string(),v.uuid());
/** Someone of the same home, where one of the two has no account. Everywhere else such a profile isn't there. */
const atHome=(userId:string)=>getSql()`coast_home_friends(u.id,${userId}::uuid)`;
/** A profile has no username of its own to go by, and at home people go by the name they have there. */
const homeName=()=>getSql()`coalesce(nullif(u.settings->>'homeNickname',''),nullif(u.settings#>>'{profile,displayName}',''),u.username)`;
/** `home`: also those a managed profile is friends with. Only the new interface knows them. */
export async function incomingFriendRequests(userId:string,home=false){
 const [row]=await getSql()`select count(*)::int as count from friendships f join users u on u.id=f.requested_by where (coast_feature_enabled(u.id,'social') and coast_feature_enabled(${userId}::uuid,'social') or ${home} and ${atHome(userId)}) and f.state='pending' and f.requested_by<>${userId}::uuid and (${userId}::uuid=f.user_a or ${userId}::uuid=f.user_b) and not u.disabled`;
 return Number(row.count);
}
export async function friends(userId:string,page=1,state:'all'|'accepted'|'pending'='all',userIds?:string[],home=false):Promise<import('./model').FriendEntry[]> {
 return await getSql()`select f.id,f.state,f.requested_by as "requestedBy",f.created_at as "createdAt",u.id as "userId",near.home,case when near.home then ${homeName()} else u.username end as username,
 case when not near.home or u.password_hash is null and exists(select 1 from home_profiles h where h.member_id=u.id) then u.username end as page,
 case when near.home or social_visible(u.id,${userId}::uuid,'details') then u.settings->'profile'->>'avatar' end as avatar, (not near.home and coast_feature_enabled(u.id,'personalisation') and coast_feature_enabled(${userId}::uuid,'personalisation') and social_visible(u.id,${userId}::uuid,'insights')) as "canCompare", ${friendStatusSql(userId)} as "activityStatus", (f.state='accepted' and ${friendOpenSql(userId)}) as open,
 ${friendLastActiveSql(userId)} as "lastActiveAt",
 case when not near.home and social_visible(u.id,${userId}::uuid,'details') then case when u.settings->'profile'->>'backgroundMediaId' is null or u.settings->'profile'->>'backgroundMode'='activity' then
 (select a.work_id::text from social_activity a join works w on w.id=a.work_id where a.user_id=u.id and a.date_known and a.event_kind in ('watch','listen','play','played','session','reading-reading','reading-completed') and a.occurred_at<=now() and social_visible(u.id,${userId}::uuid,a.section,w.category) order by a.occurred_at desc,a.id desc limit 1)
 else (select w.id::text from works w where w.id = (u.settings->'profile'->>'backgroundMediaId')::uuid
   and social_visible(u.id, ${userId}, 'details', w.category)
   and (u.settings->'profile'->'top' is null or social_visible(u.id, ${userId}, 'favourites', w.category)))
 end end as "backgroundWorkId"
 from friendships f join users u on u.id=case when f.user_a=${userId}::uuid then f.user_b else f.user_a end left join user_presence up on up.user_id=u.id
 cross join lateral (select ${home} and ${atHome(userId)} as home) near
 where (f.user_a=${userId}::uuid or f.user_b=${userId}::uuid) and (near.home or coast_feature_enabled(u.id,'social') and coast_feature_enabled(${userId}::uuid,'social')) and not u.disabled and f.state in ('pending','accepted') and (${state}='all' or f.state=${state}) and (${userIds===undefined} or u.id=any(${getSql().array(userIds??[],'TEXT')}::uuid[])) order by f.state desc,username,f.id limit 61 offset ${(page-1)*60}`;
}
/** Whoever someone can ask because they live together: a managed profile, or for one of those everyone else there. */
export async function homePeople(userId:string):Promise<import('./model').HomePerson[]> {
 return getSql()`select u.id as "userId",${homeName()} as name,u.settings->'profile'->>'avatar' as avatar from users u
  where u.id in (select owner_id from home_profiles where member_id=${userId} union all select member_id from home_profiles where owner_id=coalesce((select owner_id from home_profiles where member_id=${userId}),${userId}))
   and not u.disabled and ${atHome(userId)} and not exists(select 1 from friendships f where f.user_a=least(u.id,${userId}::uuid) and f.user_b=greatest(u.id,${userId}::uuid) and f.state in ('pending','accepted'))
  order by name,u.id`;
}
export async function requestFriend(userId:string,raw:unknown) {
 // Someone at home is asked by who they are, anyone else by their username.
 const input=v.parse(v.union([v.object({userId:uuid}),v.object({username:v.pipe(v.string(),v.trim(),v.minLength(1),v.maxLength(100))})]),raw);
 if('username' in input)await requireFeature(userId,'social');
 return getSql().begin(async db=>{
  if('username' in input)await requireFeature(userId,'social',db);
  else await lockFeaturePolicyInTransaction(db,userId);
  const [other]='userId' in input?await db`select id,username from users where id=${input.userId} and not disabled and coast_home_friends(id,${userId}::uuid)`:await db`select id,username from users where lower(username)=lower(${input.username}) and not disabled and coast_feature_enabled(id,'social')`;
  if(!other)throw new AppError(404,'username' in input?'Username not found.':'They are not in your home.');
  if(other.id===userId)throw new AppError(400,'Choose another user.');
  const [a,b]=[userId,String(other.id)].sort();
  await db`select pg_advisory_xact_lock(hashtextextended(${a+':'+b},0))`;
  const [existing]=await db`select * from friendships where user_a=${a} and user_b=${b} for update`;
  if(existing&&['pending','accepted'].includes(existing.state))return {id:existing.id,state:existing.state};
  const [row]=await db`insert into friendships(user_a,user_b,requested_by) values(${a},${b},${userId}) on conflict(user_a,user_b) do update set requested_by=excluded.requested_by,state='pending',created_at=now(),updated_at=now() returning id,state`;
  return row;
 });
}
export async function changeFriend(userId:string,id:string,raw:unknown) {
 const {action}=v.parse(v.object({action:v.picklist(['accept','decline','cancel','remove'])}),raw);
 return getSql().begin(async db=>{
  const [identity]=action==='accept'?await db`select user_a,user_b from friendships where id=${id} and (${userId}::uuid=user_a or ${userId}::uuid=user_b)`:[];
  const participants=identity?[identity.user_a,identity.user_b].sort():[];
  for(const subject of participants)await lockFeaturePolicyInTransaction(db,subject);
  const [f]=await db`select * from friendships where id=${id} and (${userId}::uuid=user_a or ${userId}::uuid=user_b) for update`;
  if(!f)throw new AppError(404,'Friend request not found.');
  const target=action==='accept'?'accepted':action==='decline'?'declined':action==='cancel'?'cancelled':'removed';
  if(f.state===target)return {state:target};
  if(action==='remove'?f.state!=='accepted':f.state!=='pending'||(action==='cancel'?f.requested_by!==userId:f.requested_by===userId))throw new AppError(409,'This action is no longer available.');
  if(action==='accept'&&(!identity||f.user_a!==identity.user_a||f.user_b!==identity.user_b||!participants.includes(f.requested_by)))throw new AppError(409,'This action is no longer available.');
  await db`update friendships set state=${target},updated_at=now() where id=${id}`;
  const recipient=f.requested_by===f.user_a?f.user_b:f.user_a;
  await resolveNotification(recipient,'friend-request:'+id,db);
  const [near]=action==='accept'?await db`select coast_home_friends(${f.user_a},${f.user_b}) as home`:[];
  if(action==='accept'&&!near?.home){await requireFeature(userId,'social',db);await requireFeature(f.requested_by,'social',db);}
  // At home it is only in the list: the note is about someone with a page of their own.
  if(action==='accept'&&!near?.home)await notify({userId:f.requested_by,kind:'friend-accepted',title:'Friend request accepted',sourceKey:'friend-accepted:'+id,data:{actorId:userId,subjectId:id,destination:'/for-you?friends=true'}},db);
  return {state:target};
 });
}
/** Validate one bounded caller list in its input order on the supplied fresh read owner. */
export async function requireFriends(userId:string,otherIds:string[],database?:ReturnType<typeof getSql>) {
 if(!otherIds.length)return;
 const db=database??getSql();
 const [missing]=await db`select target.ordinal from unnest(${db.array(otherIds,'UUID')}::uuid[]) with ordinality target(id,ordinal)
 where not exists(select 1 from friendships f join users u on u.id=target.id
  where f.user_a=least(${userId}::uuid,target.id) and f.user_b=greatest(${userId}::uuid,target.id) and f.state='accepted' and not u.disabled
   and coast_feature_enabled(${userId}::uuid,'social') and coast_feature_enabled(target.id,'social'))
 order by target.ordinal limit 1`;
 if(missing)throw new AppError(403,'This action is available between friends.');
}
/** Whoever is in a club with someone can also come to an evening of theirs, friends or not. */
export async function requireFellows(userId:string,otherIds:string[],database?:ReturnType<typeof getSql>) {
 if(!otherIds.length)return;
 const db=database??getSql();
 const [missing]=await db`select other.id from unnest(${db.array(otherIds,'UUID')}::uuid[]) as other(id)
 where not exists(select 1 from users u where u.id=other.id and not u.disabled and coast_feature_enabled(${userId}::uuid,'social') and coast_feature_enabled(u.id,'social') and coast_fellows(${userId}::uuid,u.id)) limit 1`;
 if(missing)throw new AppError(403,'This action is available between friends, and in a club.');
}
export async function requireFriend(userId:string,otherId:string) {
 await requireFriends(userId,[otherId]);
}
export async function react(userId:string,raw:unknown) {
 const input=v.parse(v.object({targetKind:v.picklist(['work','activity','word']),targetId:uuid,emoji:v.nullable(v.picklist(emojis))}),raw);
 return getSql().begin(async db=>{
  const config=await requireFeature(userId,'social',db);
  let owner:string|undefined,workId:string;
  if (input.targetKind === 'word') {
    // Use the reaction's own transaction so that the target cannot disappear during the write.
    const target = await requireReadableWord(drizzle({ client: db }), userId, input.targetId);
    workId = target.workId;
  } else if(input.targetKind==='activity') {
   const [event]=await db`select a.*,w.category from social_activity a join works w on w.id=a.work_id where a.id=${input.targetId} and (a.user_id=${userId}::uuid or coast_feature_enabled(a.user_id,'social')) and social_visible(a.user_id,${userId}::uuid,a.section,w.category)`;
   if(!event||!categoryEnabled(config,event.category))throw new AppError(404,'Activity not found.');owner=event.user_id;workId=event.work_id;
  }else{
   const [work]=await db`select id,category from works where id=${input.targetId}`;
   if(!work||!categoryEnabled(config,work.category))throw new AppError(404,'Media not found.');workId=work.id;
  }
  if(input.emoji===null)await db`delete from social_reactions where user_id=${userId} and target_kind=${input.targetKind} and target_id=${input.targetId}`;
  else await db`insert into social_reactions(user_id,target_kind,target_id,emoji) values(${userId},${input.targetKind},${input.targetId},${input.emoji}) on conflict(user_id,target_kind,target_id) do update set emoji=excluded.emoji,updated_at=now()`;
  if(owner&&owner!==userId) {
   const key=`reaction:${userId}:${input.targetId}`;
   if(input.emoji===null)await resolveNotification(owner,key,db);
   else if((await db`select social_visible(${userId}::uuid,${owner}::uuid,'reactions',(select category from works where id=${workId})) as allowed`)[0].allowed)
    await notify({userId:owner,kind:'reaction',title:`Reacted ${input.emoji} to your activity`,sourceKey:key,data:{actorId:userId,subjectId:input.targetId,workId,destination:'/for-you?section=activity'}},db);
  }
  return {emoji:input.emoji};
 });
}
export async function recommendations(userId:string,page=1,availableOnly=false,inbox=false) {
 const config=await requireFeature(userId,'social');
 const rows=await collectionRead(sql`${collectionCTE(userId,userId,'all','all','all',config.metadataSource)}
 select r.id,r.state,r.sender_id as "senderId",r.recipient_id as "recipientId",r.work_id as "workId",r.created_at as "createdAt",r.note,u.username
 from social_recommendations r join users u on u.id=case when r.sender_id=${userId} then r.recipient_id else r.sender_id end join works w on w.id=r.work_id
 where (r.recipient_id=${userId} or r.sender_id=${userId}) and coast_feature_enabled(u.id,'social') and not u.disabled and ${enabledCategories(sql`w.category`,config)}
 ${inbox ? sql`and r.recipient_id = ${userId} and r.state = 'pending'` : sql``}
 and exists(select 1 from friendships f where f.state='accepted' and f.user_a=least(r.sender_id,r.recipient_id) and f.user_b=greatest(r.sender_id,r.recipient_id))
 and (${!availableOnly} or exists(select 1 from assessments a where a.id=r.work_id and a.availability in ('available','partial')))
 order by r.created_at desc,r.id desc limit 61 offset ${(page-1)*60}`);
 return Array.from(rows).map(r=>({id:String(r.id),state:String(r.state),senderId:String(r.senderId),recipientId:String(r.recipientId),workId:String(r.workId),createdAt:new Date(r.createdAt),username:String(r.username),note:r.note===null?undefined:String(r.note)}));
}
export async function recommend(userId:string,raw:unknown) {
 const input=v.parse(v.object({recipientId:uuid,workId:uuid,note:v.optional(v.pipe(v.string(),v.trim(),v.maxLength(200)))}),raw),note=input.note||null;
 await requireFriend(userId,input.recipientId);
 return getSql().begin(async db=>{
  const config=await requireFeature(userId,'social',db);
  await requireFeature(input.recipientId,'social',db);
  // Lock friendship with delivery so removal cannot race a recommendation.
  const [f]=await db`select id from friendships where state='accepted' and user_a=least(${userId}::uuid,${input.recipientId}::uuid) and user_b=greatest(${userId}::uuid,${input.recipientId}::uuid) for update`;
  if(!f)throw new AppError(403,'This action is available between friends.');
  const [work]=await db`select id,category from works where id=${input.workId}`;if(!work||!categoryEnabled(config,work.category))throw new AppError(404,'Media not found.');
  const [r]=await db`insert into social_recommendations(sender_id,recipient_id,work_id,note) values(${userId},${input.recipientId},${input.workId},${note}) on conflict(sender_id,recipient_id,work_id) where state='pending' do update set note=coalesce(excluded.note,social_recommendations.note) returning id,state`;
  const [sender]=await db<{username:string}[]>`select username from users where id=${userId}`;
  await notify({userId:input.recipientId,kind:'recommendation',title:sender?`${sender.username} sent you a recommendation`:'New recommendation',sourceKey:'recommendation:'+r.id,data:{actorId:userId,subjectId:r.id,workId:input.workId,destination:'/for-you?notifications=true&notificationKind=recommendation',actions:['save','dismiss']}},db);
  return r;
 });
}
export async function respondRecommendation(userId:string,id:string,raw:unknown) {
 const {action}=v.parse(v.object({action:v.picklist(['save','dismiss'])}),raw);
 const config=await requireFeature(userId,'social');
 return getDb().transaction(async tx=>{
  const [identity]=await tx.select({senderId:socialRecommendations.senderId}).from(socialRecommendations).where(and(eq(socialRecommendations.id,id),eq(socialRecommendations.recipientId,userId)));
  if(!identity)throw new AppError(404,'Recommendation not found.');
  const [f]=await tx.select().from(friendships).where(and(eq(friendships.userA,[userId,identity.senderId].sort()[0]),eq(friendships.userB,[userId,identity.senderId].sort()[1]),eq(friendships.state,'accepted'))).for('update');
  if(!f)throw new AppError(403,'This recommendation is no longer available.');
  const [r]=await tx.select().from(socialRecommendations).where(and(eq(socialRecommendations.id,id),eq(socialRecommendations.recipientId,userId))).for('update');
  if(!r)throw new AppError(404,'Recommendation not found.');
  if(r.state!=='pending')return {state:r.state};
  if(action==='save'){
   const [work]=await tx.select({category:works.category}).from(works).where(eq(works.id,r.workId));
   if(!work||!categoryEnabled(config,work.category))throw new AppError(404,'Media not found.');
   const result=await trackInTransaction(tx,userId,{mediaId:r.workId,action:'watchlist',value:true});
   if(result.changed&&!result.reviewRequired){
    await enqueueTraktChangeInTransaction(tx,userId,{mediaId:r.workId,category:'watchlist',eventId:result.eventId??undefined});
    await enqueueCollectionProjectionInTransaction(tx,userId);
   }
  }
  await tx.update(socialRecommendations).set({state:action==='save'?'saved':'dismissed',updatedAt:new Date()}).where(eq(socialRecommendations.id,id));
  await tx.delete(notifications).where(and(eq(notifications.userId,userId),eq(notifications.sourceKey,'recommendation:'+id)));
  return {state:action==='save'?'saved':'dismissed'};
 });
}

/** The inviter grants consent by issuing the invite. Only act on fresh claims. */
export async function addInviterFriend(db:ReturnType<typeof getSql>, userId:string, inviterId:string) {
  if(userId===inviterId)return;
  const [a,b]=[userId,inviterId].sort();
  const [eligible]=await db`select count(*)::int as count from users where id in (${a},${b})
    and coast_feature_enabled(id,'social')`;
  if(eligible.count!==2)return;
  await db`select pg_advisory_xact_lock(hashtextextended(${a+':'+b},0))`;
  const [friend]=await db`insert into friendships(user_a,user_b,requested_by,state) values(${a},${b},${userId},'accepted')
    on conflict(user_a,user_b) do nothing returning id`;
  if(friend)await notifyMany([
    {userId:inviterId,kind:'friend-accepted',title:'Your invitee joined Coast',sourceKey:'friend-accepted:'+friend.id,
      data:{actorId:userId,subjectId:friend.id,destination:'/for-you?friends=true'}},
    {userId,kind:'friend-accepted',title:'You and your inviter are now friends',sourceKey:'friend-accepted:'+friend.id,
      data:{actorId:inviterId,subjectId:friend.id,destination:'/for-you?friends=true'}},
  ],db);
}

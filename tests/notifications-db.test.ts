import {beforeAll,afterAll,test,expect} from 'bun:test';
import {createFeedbackNotifications} from '../src/lib/ui/controls/feedback-notifications';
import {getSql,getDb} from '../src/lib/server/db';
import {sql} from 'drizzle-orm';
import {notificationInbox,notificationToasts,notificationUnread,markNotification,markNotificationsRead,markNotificationsSeen} from '../src/lib/server/notifications/inbox';
import {incomingFriendRequests} from '../src/lib/social/service.server';
import {notify,notifyMany,inbox,hideNotificationToasts,recordFeedbackNotifications} from '../src/lib/server/notifications';
import type {SessionUser} from '../src/lib/server/auth';
const run=process.env.COAST_DB_TEST==='1'?test:test.skip;
const user:SessionUser={id:crypto.randomUUID(),username:'notifications-'+crypto.randomUUID().slice(0,8),email:null,role:'user',settings:{}};
const other:SessionUser={...user,id:crypto.randomUUID(),username:user.username+'-other'};
const work=crypto.randomUUID();
beforeAll(async()=>{if(process.env.COAST_DB_TEST!=='1')return;const db=getSql();for(const u of [user,other])await db`insert into users(id,username) values(${u.id},${u.username})`;await db`insert into works(id,category,kind) values(${work},'screen','movie')`;await db`insert into media(id,kind,title) values(${work},'movie','Notification fixture')`;});
afterAll(async()=>{if(process.env.COAST_DB_TEST!=='1')return;const db=getSql();await db`delete from users where id in (${user.id},${other.id})`;await db`delete from media where id=${work}`;await db`delete from works where id=${work}`;});
run('transactional notices share uncommitted preferences and roll back with their owning page writes',async()=>{
 const key='transactional-notice-'+crypto.randomUUID();
 await expect(getDb().transaction(async tx=>{
  await tx.execute(sql`update users set settings='{"notificationsSilenced":true}'::jsonb where id=${user.id}`);
  await notify({userId:user.id,kind:'request',title:'Rolled back notice',sourceKey:key},tx);
  const [notice]=await tx.execute<{level:string}>(sql`select level from notifications where user_id=${user.id} and source_key=${key}`);
  expect(notice.level).toBe('normal');
  throw new Error('Synthetic page rollback');
 })).rejects.toThrow('Synthetic page rollback');
 expect((await getSql()`select id from notifications where user_id=${user.id} and source_key=${key}`).length).toBe(0);
 await getDb().transaction(async tx=>{
  const ids=await notifyMany([
   {userId:user.id,kind:'request',title:'Before',sourceKey:key},
   {userId:user.id,kind:'request',title:'Committed',sourceKey:key,data:{actorId:other.id,subjectId:other.id,destination:'/requests'}},
  ],tx);
  expect(ids).toHaveLength(2);expect(ids[0]).toBe(ids[1]);
 });
 const [notice]=await getSql()`select title,level,data from notifications where user_id=${user.id} and source_key=${key}`;
 expect(notice.title).toBe('Committed');expect(notice.level).toBe('normal');expect(notice.data).toEqual({actorId:other.id,subjectId:other.id,destination:'/requests'});
 await getSql()`delete from notifications where user_id=${user.id} and source_key=${key}`;
});
run('incoming friend requests belong to Friends, while acceptance remains in notifications',async()=>{
 const db=getSql(),[a,b]=[user.id,other.id].sort();
 await db`insert into friendships(user_a,user_b,requested_by,state) values(${a},${b},${other.id},'pending')`;
 await notify({userId:user.id,kind:'friend-request',title:'Legacy request',sourceKey:'legacy-request'});
 expect(await incomingFriendRequests(user.id)).toBe(1);
 expect(await incomingFriendRequests(other.id)).toBe(0);
 expect((await notificationInbox(user)).items).toHaveLength(0);
 expect(await notificationUnread(user)).toBe(0);
 expect(await inbox(user)).toHaveLength(0);
 await notify({userId:user.id,kind:'friend-accepted',title:'Accepted',sourceKey:'accepted-fixture'});
 expect((await notificationInbox(user)).items.map(item=>item.kind)).toEqual(['friend-accepted']);
 await db`delete from friendships where user_a=${a} and user_b=${b}`;
 await db`delete from notifications where user_id=${user.id}`;
});
run('toast reads include older unseen notices and re-present an escalated service failure',async()=>{
 const db=getSql();
 const sourceKey='toast-escalation-'+crypto.randomUUID();
 const input={userId:user.id,kind:'external-action',title:'Waiting for a service',sourceKey};
 const id=await notify(input);
 try{
  await db`update notifications set created_at=now()-interval '7 days' where id=${id}`;
  expect((await inbox(user,50,{toasts:true})).map(n=>n.id)).toContain(id);
  await hideNotificationToasts(user,{ids:[id]});
  expect((await inbox(user,50,{toasts:true})).map(n=>n.id)).not.toContain(id);
  expect((await inbox(user)).find(n=>n.id===id)?.readAt).toBeNull();
  await markNotification(user,id,'read');
  expect(await notify({...input,level:'persistent',title:'Service needs attention'})).toBe(id);
  await hideNotificationToasts(user,{ids:[id]});
  expect((await inbox(user,50,{toasts:true})).find(n=>n.id===id)).toMatchObject({level:'persistent',readAt:null,toastHiddenAt:null});
 }finally{
  await db`delete from notifications where id=${id}`;
 }
});
run('recommendations resolve their media and accepted notices reuse the friend entry',async()=>{
 const db=getSql(),[a,b]=[user.id,other.id].sort();
 await db`insert into friendships(user_a,user_b,requested_by,state) values(${a},${b},${other.id},'accepted')`;
 const [rec]=await db`insert into social_recommendations(sender_id,recipient_id,work_id) values(${other.id},${user.id},${work}) returning id`;
 try{
  await notify({userId:user.id,kind:'recommendation',title:'Recommended',sourceKey:'recommendation-fixture',data:{actorId:other.id,subjectId:rec.id,destination:'/for-you?notifications=true'}});
  await notify({userId:user.id,kind:'friend-accepted',title:'Accepted',sourceKey:'friend-card-fixture',data:{actorId:other.id,subjectId:rec.id,destination:'/for-you?friends=true'}});
  const feed=await notificationInbox(user);
  expect(feed.items.find(n=>n.kind==='recommendation')?.media?.card.id).toBe(work);
  expect(feed.items.find(n=>n.kind==='friend-accepted')?.friend?.username).toBe(other.username);
  const standardToasts=await notificationToasts(user);
  const toasts=await notificationToasts(user,true);
  expect(standardToasts).toEqual(toasts.map(({actor: _actor, media: _media, ...notice}) => notice));
  expect(toasts.find(n=>n.kind==='recommendation')).toMatchObject({
   actor:{username:other.username},media:{id:work,title:'Notification fixture'}
  });
  expect(toasts.find(n=>n.kind==='friend-accepted')?.media).toBeUndefined();
 }finally{
  await db`delete from notifications where user_id=${user.id}`;
  await db`delete from social_recommendations where id=${rec.id}`;
  await db`delete from friendships where user_a=${a} and user_b=${b}`;
 }
});
run('notification artwork prefers Thumb and falls back to backdrop',async()=>{
 const db=getSql();
 const [snapshot]=await db`insert into metadata_snapshots(media_id,provider,raw) values(${work},'tmdb',${{artwork:{thumb:'/fixture-thumb.jpg',backdrop:'/fixture-backdrop.jpg'}}}::jsonb) returning id`;
 try{
  await notify({userId:user.id,kind:'availability',title:'Available',sourceKey:'available:'+work});
  expect((await notificationInbox(user)).items[0].media?.artwork).toBe('/fixture-thumb.jpg');
  await db`update metadata_snapshots set raw=${{artwork:{backdrop:'/fixture-backdrop.jpg'}}}::jsonb where id=${snapshot.id}`;
  expect((await notificationInbox(user)).items[0].media?.artwork).toBe('/fixture-backdrop.jpg');
 }finally{
  await db`delete from metadata_snapshots where id=${snapshot.id}`;
  await db`delete from notifications where user_id=${user.id}`;
 }
});
run('true counts, deterministic cursors, filters before pagination and ownership',async()=>{
 const db=getSql();for(let i=0;i<65;i++)await notify({userId:user.id,kind:'administrator',title:`Notice ${i}`,sourceKey:'notice:'+i});
 await notify({userId:user.id,kind:'availability',title:'Now available',sourceKey:'available:'+work});
 expect(await notificationUnread(user)).toBe(66);
 const first=await notificationInbox(user);expect(first.items).toHaveLength(60);expect(first.hasMore).toBe(true);expect(first.unread).toBe(66);
 const next=await notificationInbox(user,first.next!);expect(next.items).toHaveLength(6);expect(next.hasMore).toBe(false);expect(new Set([...first.items,...next.items].map(n=>n.id)).size).toBe(66);
 const screen=await notificationInbox(user,{category:'screen'});expect(screen.items).toHaveLength(1);expect(screen.items[0].media?.title).toBe('Notification fixture');expect(screen.items[0].media?.availability).toBe('unknown');
 const requests=await notificationInbox(user,{segment:'requests'});expect(requests.items).toHaveLength(1);expect(requests.unread).toBe(1);
 await expect(markNotification(other,first.items[0].id,'read')).rejects.toThrow();expect((await notificationInbox(other)).items).toHaveLength(0);
 await markNotificationsRead(user,{segment:'requests',snapshot:requests.snapshot});expect(await notificationUnread(user)).toBe(65);
 expect((await notificationInbox(user,{segment:'requests',unread:true})).items).toHaveLength(0);
 await db`delete from notifications where user_id=${user.id}`;
});
run('Activity pages mix read history with unread notices on either side of the cursor',async()=>{
 const db=getSql();
 try{
  await db`insert into notifications(user_id,kind,title,created_at,read_at)
    select ${user.id},'administrator','Notice '||i,now()-i*interval '1 second',case when i not in (1,66,140) then now() end
    from generate_series(1,143) i`;
  // More than a page of newer answers that no longer exist must use no room.
  await db`insert into notifications(user_id,kind,title,data,read_at)
    select ${user.id},'word-reply','Gone',jsonb_build_object('subjectId',gen_random_uuid()),now()
    from generate_series(1,65)`;
  const first=await notificationInbox(user),second=await notificationInbox(user,first.next!);
  const last=await notificationInbox(user,second.next!),empty=await notificationInbox(user,last.next!);
  const pages=[first,second,last,empty];
  expect(pages.map(p=>[p.items.length,p.hasMore,p.unread])).toEqual([[60,true,3],[60,true,3],[23,false,3],[0,false,3]]);
  expect(pages.flatMap(p=>p.items.map(n=>n.title))).toEqual(Array.from({length:143},(_,i)=>`Notice ${i+1}`));
  const unread=await notificationInbox(user,{unread:true,...first.next});
  expect(unread.unread).toBe(3);
  expect(unread.items.map(n=>n.title)).toEqual(['Notice 66','Notice 140']);
 }finally{await db`delete from notifications where user_id=${user.id}`;}
});
run('reaction notices remain individual and read/dismiss affect only their target',async()=>{
 const db=getSql(),events:string[]=[];
 // Self reactions are valid visible activity, avoiding unrelated friendship dependencies.
 for(let i=0;i<23;i++){
  const id=crypto.randomUUID();events.push(id);
  await db`insert into social_activity(id,user_id,work_id,source_key,event_kind,section,source,occurred_at) values(${id},${user.id},${work},${'reaction-'+i},'watch','activity','coast',now())`;
  await db`insert into social_reactions(user_id,target_kind,target_id,emoji) values(${user.id},'activity',${id},'❤️')`;
  await notify({userId:user.id,kind:'reaction',title:'Reacted ❤️ to your activity',sourceKey:'reaction:'+id,data:{actorId:user.id,subjectId:id,workId:work,destination:'/for-you?section=activity'}});
 }
 const feed=await notificationInbox(user);expect(feed.items).toHaveLength(23);expect(feed.items[0].reaction).toBe('❤️');expect(feed.items[0].activity?.captionActivity?.kind).toBe('watch');
 expect((await markNotification(user,feed.items[0].id,'read')).updated).toBe(1);expect(await notificationUnread(user)).toBe(22);
 expect((await markNotification(user,feed.items[0].id,'dismiss')).updated).toBe(1);expect((await notificationInbox(user)).items).toHaveLength(22);
 await db`delete from notifications where user_id=${user.id}`;
});
run('read-all respects snapshot and cannot mark future notifications read',async()=>{
 const before=(await notificationInbox(user)).snapshot;await notify({userId:user.id,kind:'administrator',title:'New after snapshot',sourceKey:'snapshot-new'});
 await markNotificationsRead(user,{snapshot:before});expect(await notificationUnread(user)).toBe(1);
 await expect(notificationInbox(user,{before:'2026-01-01T00:00:00.000Z'})).rejects.toThrow();
});
run('individual notices enforce current reaction privacy',async()=>{
 const db=getSql();await db`delete from notifications where user_id=${user.id}`;
 const [a,b]=[user.id,other.id].sort();await db`insert into friendships(user_a,user_b,requested_by,state) values(${a},${b},${other.id},'accepted')`;
 const event=crypto.randomUUID();await db`insert into social_activity(id,user_id,work_id,source_key,event_kind,section,source,occurred_at) values(${event},${user.id},${work},'private-reaction','watch','activity','coast',now())`;
 await db`insert into social_reactions(user_id,target_kind,target_id,emoji) values(${other.id},'activity',${event},'🔥')`;
 await notify({userId:user.id,kind:'reaction',title:'Reacted 🔥',sourceKey:'privacy-reaction',data:{actorId:other.id,subjectId:event,workId:work,destination:'/for-you?section=activity'}});
 const feed=await notificationInbox(user);expect(feed.items).toHaveLength(1);expect(feed.items[0].actor?.username).toBe(other.username);
 await db`update users set settings=${{social:{sections:{reactions:'private'}}}}::jsonb where id=${other.id}`;
 expect(await notificationUnread(user)).toBe(0);expect((await notificationInbox(user)).items).toHaveLength(0);
 await expect(markNotification(user,feed.items[0].id,'dismiss')).rejects.toThrow();
});
run('request updates are separate and ordered by notification date',async()=>{
 const request=crypto.randomUUID();for(const state of ['pending','approved','available'])await notify({userId:user.id,kind:'request',title:`Request ${state}`,sourceKey:`request-fixture:${state}`,data:{actorId:user.id,subjectId:request,workId:work,destination:'/requests'}});
 const feed=await notificationInbox(user,{segment:'requests'});expect(feed.items).toHaveLength(3);expect(feed.items[0].title).toBe('Request available');
 expect(feed.items.map(n=>n.title)).toEqual(['Request available','Request approved','Request pending']);
 expect(feed.items.map(n=>n.destination)).toEqual(Array(3).fill('/for-you?view=watch'));
});
run('personal service failures stay individual and link to the user’s connection',async()=>{
 const db=getSql(),instance=crypto.randomUUID(),connection=crypto.randomUUID();
 await db`insert into provider_instances(id,provider,name,base_url) values(${instance},'jellyfin','Fixture Jellyfin','http://localhost:8096')`;
 await db`insert into provider_connections(id,user_id,instance_id) values(${connection},${user.id},${instance})`;
 try{
  for(let i=0;i<3;i++){
   const id=crypto.randomUUID();
   await db`insert into outbox_actions(id,user_id,connection_id,kind,payload,state) values(${id},${user.id},${connection},'jellyfin.sync',${{_jobFailure:{code:i===2?'connection':'permissions'}}}::jsonb,'failed')`;
   await notify({userId:user.id,kind:'external-action',title:'Needs attention',sourceKey:'outbox:'+id,
     data:{actorId:user.id,subjectId:id,destination:'/settings/jobs'}});
  }
  const feed=await notificationInbox(user,{kind:'external-action'});expect(feed.items).toHaveLength(3);
  expect(feed.items.every(n=>n.destination==='/settings/connections')).toBe(true);
  expect(feed.items.every(n=>n.sourceLabel?.startsWith('Fixture Jellyfin'))).toBe(true);
  const unreadBefore=await notificationUnread(user);
  await db`update outbox_actions set state='cancelled' where connection_id=${connection} and payload->'_jobFailure'->>'code'='permissions'`;
  expect((await notificationInbox(user,{kind:'external-action'})).items).toHaveLength(1);
  expect(await notificationUnread(user)).toBe(unreadBefore-2);
  await db`update outbox_actions set state='succeeded' where connection_id=${connection}`;
  expect((await notificationInbox(user,{kind:'external-action'})).items).toHaveLength(0);
  expect(await inbox(user,50,{kind:'external-action'})).toHaveLength(0);

  await expect(markNotification(user,feed.items[0].id,'read')).rejects.toThrow();
 }finally{await db`delete from provider_instances where id=${instance}`;}
});

run('visible-read batches affect only the specified accessible owned notifications',async()=>{
 const db=getSql();await db`delete from notifications where user_id in (${user.id},${other.id})`;
 for(const [owner,key] of [[user.id,'seen-one'],[user.id,'unseen-two'],[other.id,'other-seen']])await notify({userId:owner,kind:'administrator',title:key,sourceKey:key});
 const own=(await notificationInbox(user)).items,foreign=(await notificationInbox(other)).items;
 const result=await markNotificationsSeen(user,{ids:[own[0].id,foreign[0].id]});
 expect(result.ids).toEqual([own[0].id]);expect(await notificationUnread(user)).toBe(1);expect(await notificationUnread(other)).toBe(1);
 expect((await notificationInbox(user)).items.find(n=>n.id===own[1].id)?.readAt).toBeNull();
 await expect(markNotificationsSeen(user,{ids:Array(61).fill(own[0].id)})).rejects.toThrow();
});

run('closing any toast preserves its unread inbox row, with explicit persistent suppression and owner isolation',async()=>{
 const db=getSql(),normal=await notify({userId:user.id,kind:'administrator',title:'Temporary retained'}),important=await notify({userId:user.id,kind:'administrator',title:'Persistent retained',level:'persistent',locked:true});
 try{
  await hideNotificationToasts(user,{ids:[normal,important],includePersistent:false});
  expect((await inbox(user,50,{toasts:true})).map(row=>row.id)).toContain(important);
  await hideNotificationToasts(other,{ids:[important],includePersistent:true});
  expect((await inbox(user,50,{toasts:true})).map(row=>row.id)).toContain(important);
  await hideNotificationToasts(user,{ids:[important],includePersistent:true});
  const rows=await db<{id:string;read_at:Date|null;dismissed_at:Date|null;toast_hidden_at:Date|null}[]>`select id,read_at,dismissed_at,toast_hidden_at from notifications where id in (${normal},${important})`;
  expect(rows).toHaveLength(2);expect(rows.every(row=>row.read_at===null&&row.dismissed_at===null&&row.toast_hidden_at!==null)).toBe(true);
  expect((await notificationInbox(user)).items.map(row=>row.id)).toEqual(expect.arrayContaining([normal,important]));
 }finally{await db`delete from notifications where id in (${normal},${important})`;}
});
run('feedback is own-user idempotent plain text, already toast-hidden and visible to restricted owners',async()=>{
 const db=getSql(),id=crypto.randomUUID(),notice={id,text:'Saving progress…',kind:'info' as const,pending:true};
 const managed:SessionUser={...user,access:{libraryOnly:true}};
 try{
  const send=(...notices:unknown[])=>recordFeedbackNotifications(user,{viewerId:user.id,notices});
  const rows=()=>db`select * from notifications where user_id=${user.id} and kind='action-feedback' and dismissed_at is null`;
  await send(notice,{...notice,text:'Saved.',pending:false});
  expect(await rows()).toHaveLength(0);
  const failure={...notice,text:'Progress could not be saved.',kind:'error',pending:false};
  await send(failure);
  const [first]=await rows();
  const repeat={...failure,id:crypto.randomUUID()};
  await send(repeat);await send({...failure,resolved:true});
  const visible=await rows();
  expect(visible).toHaveLength(1);expect(visible[0].id).toBe(first.id);expect(visible[0].created_at).toEqual(first.created_at);
  expect(visible[0]).toMatchObject({kind:'action-feedback',title:failure.text,read_at:null,data:{feedback:{kind:'error',pending:false}}});
  expect(first.toast_hidden_at).not.toBeNull();expect((await notificationToasts(user)).some(row=>row.id===first.id)).toBe(false);
  expect((await notificationInbox(managed)).items.find(row=>row.id===first.id)?.title).toBe(failure.text);
  await send({...repeat,resolved:true});expect(await rows()).toHaveLength(0);
  await send({...failure,id:crypto.randomUUID()});expect((await rows())[0].id).not.toBe(first.id);
  await expect(recordFeedbackNotifications(other,{viewerId:user.id,notices:[notice]})).rejects.toMatchObject({status:409});
  await expect(recordFeedbackNotifications(user,{viewerId:user.id,notices:[{...notice,href:'https://actor.invalid'}]})).rejects.toThrow();
  await expect(recordFeedbackNotifications(user,{viewerId:user.id,notices:Array.from({length:21},()=>notice)})).rejects.toThrow();
  expect((await db`select id from notifications where user_id=${other.id} and kind='action-feedback'`)).toHaveLength(0);
 }finally{await db`delete from notifications where user_id=${user.id} and kind='action-feedback'`;}
});
run('dismissing feedback suppresses retries but leaves a new same-text failure unread without another toast',async()=>{
 const db=getSql(), text='Unable to save this change.';
 const first={id:crypto.randomUUID(),text,kind:'error',pending:false};
 const next={...first,id:crypto.randomUUID()};
 const send=(...notices:unknown[])=>recordFeedbackNotifications(user,{viewerId:user.id,notices});
 const visible=async()=>(await notificationInbox(user,{kind:'action-feedback'})).items.filter(item=>item.title===text);
 const before=await notificationUnread(user);
 try{
  await send(first);
  const [old]=await visible();
  await markNotification(user,old.id,'dismiss');
  await send(first,first);
  expect(await visible()).toHaveLength(0);
  expect(await notificationUnread(user)).toBe(before);
  await Promise.all([send(next),send(next)]);
  const current=await visible();
  expect(current).toHaveLength(1);
  expect(current[0].readAt).toBeNull();
  expect(await notificationUnread(user)).toBe(before+1);
  await send(first);
  await send({...first,resolved:true});
  expect(await visible()).toEqual(current);
  expect((await notificationToasts(user)).some(row=>row.title===text)).toBe(false);
  await markNotification(user,current[0].id,'read');
  await send(next);
  expect(await notificationUnread(user)).toBe(before);
  await send({...next,resolved:true});
  await send(next);
  expect(await visible()).toHaveLength(0);

  const third={...first,id:crypto.randomUUID()}, fourth={...first,id:crypto.randomUUID()};
  await send(third);
  const [previous]=await visible();
  await markNotification(user,previous.id,'dismiss');
  await send(fourth);
  await send({...third,resolved:true});
  const latest=await visible();
  expect(latest).toHaveLength(1);
  expect(latest[0].id).not.toBe(previous.id);
  expect(latest[0].readAt).toBeNull();
  expect((await notificationToasts(user)).some(row=>row.title===text)).toBe(false);
 }finally{await db`delete from notifications where user_id=${user.id} and kind='action-feedback' and title=${text}`;}
});
run('a lost response in one tab cannot replace or resolve a newer same-text failure in another', async () => {
  const db = getSql(), text = 'Could not update this list.';
  const first = {id:crypto.randomUUID(),text,kind:'error' as const,pending:false};
  const second = {...first,id:crypto.randomUUID()};
  const save = (...notices:unknown[]) => recordFeedbackNotifications(user,{viewerId:user.id,notices});
  const visible = async () => (await notificationInbox(user,{kind:'action-feedback'})).items.filter(row=>row.title===text);
  const lost = Promise.withResolvers<void>();
  let attempts = 0;
  const tab = createFeedbackNotifications({
    viewer:()=>user.id,
    save:async (_,batch)=>{
      await save(...batch);
      if (++attempts === 1) throw Error('Response lost after commit');
    },
    failure:()=>lost.resolve(), recovered:()=>{}, changed:()=>{},
  });
  const disconnect = tab.connect();
  try {
    tab.record(first);
    await lost.promise;
    const before = await visible();
    expect(before).toHaveLength(1);
    await save(second);
    expect(await tab.retry()).toBe(true);
    expect(tab.pending).toBe(0);
    await save({...first,resolved:true});
    expect(await visible()).toEqual(before);
    expect((await notificationToasts(user)).some(row=>row.title===text)).toBe(false);
    await save({...second,resolved:true});
    expect(await visible()).toHaveLength(0);
    await save(first,second);
    expect(await visible()).toHaveLength(0);
  } finally {
    disconnect();
    await db`delete from notifications where user_id=${user.id} and kind='action-feedback' and title=${text}`;
  }
});

run('concurrent batches retain all coalesced deliveries across dismissal and a new failure', async () => {
  const db = getSql(), text = 'Failed to update playback.';
  const reports = Array.from({length:4},()=>({id:crypto.randomUUID(),text,kind:'error',pending:false}));
  const save = (...notices:unknown[])=>recordFeedbackNotifications(user,{viewerId:user.id,notices});
  const active = () => db`select id,read_at,data#>>'{feedback,occurrence}' as current from notifications
    where user_id=${user.id} and kind='action-feedback' and title=${text} and dismissed_at is null`;
  try {
    await Promise.all([save(reports[0],reports[1]),save(reports[2],reports[3])]);
    const current = await active();
    expect(current).toHaveLength(1);
    expect([reports[1].id,reports[3].id]).toContain(current[0].current);
    const older = reports.filter(report=>report.id!==current[0].current);
    await Promise.all([save(...older),save(...older.map(report=>({...report,resolved:true})))]);
    expect(await active()).toEqual(current);
    await markNotification(user,current[0].id,'dismiss');
    await save(...older);
    expect(await active()).toHaveLength(0);
    const next = {...reports[0],id:crypto.randomUUID()};
    await save(next);
    await save(...reports);
    const fresh = await active();
    expect(fresh).toHaveLength(1);
    expect(fresh[0]).toMatchObject({current:next.id,read_at:null});
    expect(fresh[0].id).not.toBe(current[0].id);
    await save({...next,resolved:true});
    expect(await active()).toHaveLength(0);
  } finally {
    await db`delete from notifications where user_id=${user.id} and kind='action-feedback' and title=${text}`;
  }
});
run('feedback receipts stay bounded per viewer and text, including legacy active rows', async () => {
  const db = getSql(), text = 'Could not change the selection.';
  const reports = Array.from({length:220},()=>({id:crypto.randomUUID(),text,kind:'error',pending:false}));
  const save = (...notices:unknown[])=>recordFeedbackNotifications(user,{viewerId:user.id,notices});
  const rows = () => db`select data->'feedback' as feedback from notifications
    where user_id=${user.id} and kind='action-feedback' and title=${text}`;
  try {
    await save(reports[0]);
    await db`update notifications set data=data #- '{feedback,previous}'
      where user_id=${user.id} and kind='action-feedback' and title=${text}`;
    await save(reports[1],reports[0]);
    expect((await rows())[0].feedback).toMatchObject({occurrence:reports[1].id,previous:[reports[0].id]});
    for (let i=0;i<reports.length;i+=20) await save(...reports.slice(i,i+20));
    const stored = await rows();
    expect(stored).toHaveLength(1);
    expect(stored[0].feedback.occurrence).toBe(reports.at(-1)!.id);
    expect(stored[0].feedback.previous).toEqual(reports.slice(-200,-1).map(report=>report.id));
    await save(reports[20],reports[218]);
    expect(await rows()).toEqual(stored);
    await recordFeedbackNotifications(other,{viewerId:other.id,notices:[reports[20]]});
    expect((await notificationInbox(other,{kind:'action-feedback'})).items.some(item=>item.title===text)).toBe(true);
    await save({...reports[20],text:text+' Again.'});
    expect((await notificationInbox(user,{kind:'action-feedback'})).items.some(item=>item.title===text+' Again.')).toBe(true);
  } finally {
    await db`delete from notifications where user_id in (${user.id},${other.id}) and kind='action-feedback'
      and title in (${text},${text+' Again.'})`;
  }
});

run('toast stamps retain actual screen and canonical music destinations',async()=>{
 const db=getSql(),track=crypto.randomUUID(),key='stamp-href-'+crypto.randomUUID();
 await db`insert into works(id,category,kind) values(${track},'music','track')`;
 await db`insert into music_works(id,kind,title) values(${track},'track','Canonical stamp')`;
 const [setting]=await db`select value from system_settings where key='coast'`;
 try{
  await db`insert into system_settings(key,value) values('coast','{"experimentalMusic":true}'::jsonb)
    on conflict(key) do update set value=system_settings.value||excluded.value`;
  await notifyMany([{userId:user.id,kind:'administrator',title:'Screen stamp',sourceKey:key+'screen',data:{actorId:user.id,subjectId:user.id,destination:'/for-you',workId:work}},
   {userId:user.id,kind:'administrator',title:'Music stamp',sourceKey:key+'music',data:{actorId:user.id,subjectId:user.id,destination:'/for-you',workId:track}}]);
  const notices=await notificationToasts(user,true);
  expect(notices.find(row=>row.title==='Screen stamp')?.media?.href).toBe('/media/'+work);
  expect(notices.find(row=>row.title==='Music stamp')?.media?.href).toBe('/music/work/'+track);
 }finally{
  await db`delete from notifications where user_id=${user.id} and source_key like ${key+'%'}`;
  await db`delete from works where id=${track}`;
  if(setting)await db`update system_settings set value=${setting.value}::jsonb where key='coast'`;
  else await db`delete from system_settings where key='coast'`;
 }
});

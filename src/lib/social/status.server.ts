import { requireFeature } from '#lib/server/features.js';
import * as v from 'valibot';
import { getSql } from '#lib/server/db/index.js';
import { audiences } from './model';
import { activityStatus, storedStatusPreferences, type StatusPreference } from './status';

// social_visible also checks presence capability for both accounts.
function friendPresenceVisibleSql(viewerId: string) {
 return getSql()`social_visible(u.id,${viewerId}::uuid,'presence') and coalesce(u.settings->>'activityStatus','automatic')<>'invisible'`;
}

// u/up are the user and presence aliases in the status and friend roster queries.
export function friendStatusSql(viewerId: string) {
 return getSql()`case
 when up.heartbeat_at is null or up.heartbeat_at<=now()-interval '90 seconds' or not (${friendPresenceVisibleSql(viewerId)}) then 'offline'
 when u.settings->>'activityStatus' in ('away','busy') then u.settings->>'activityStatus'
 when up.active_at>now()-interval '5 minutes' then 'online' else 'away' end`;
}

/** Whether a friend can be joined without an invite: they chose Open, and the viewer may see that they are around. */
export function friendOpenSql(viewerId: string) {
 return getSql()`(u.settings->>'activityStatus'='open' and up.heartbeat_at>now()-interval '90 seconds' and social_visible(u.id,${viewerId}::uuid,'presence'))`;
}

export function friendLastActiveSql(viewerId: string) {
 return getSql()`case when f.state='accepted' and up.active_at is not null
 and up.heartbeat_at<=now()-interval '90 seconds' and ${friendPresenceVisibleSql(viewerId)}
 then up.active_at end`;
}

async function ownStatus(userId: string) {
 const [row] = await getSql()`select coalesce(u.settings->>'activityStatus','automatic') as preference,coast_feature_enabled(u.id,'presence') as enabled,u.settings,up.heartbeat_at,up.active_at
 from users u left join user_presence up on up.user_id=u.id where u.id=${userId}`;
 const preference = row.preference as StatusPreference;
 return { preference, sharePresence:(row.settings?.social?.sections?.presence??row.settings?.social?.audience??'friends')!=='private', status: row.enabled ? activityStatus(preference,row.heartbeat_at ? new Date(row.heartbeat_at).getTime() : null,row.active_at ? new Date(row.active_at).getTime() : null,Date.now()) : 'offline' as const };
}
export async function heartbeat(userId: string, raw: unknown) {
 await requireFeature(userId,'presence');
 const {active} = v.parse(v.object({active:v.boolean()}),raw);
 await getSql()`insert into user_presence(user_id,heartbeat_at,active_at) select ${userId}::uuid,now(),case when ${active} then now() end where coast_feature_enabled(${userId}::uuid,'presence')
 on conflict(user_id) do update set heartbeat_at=now(),active_at=case when ${active} then now() else user_presence.active_at end
 where coast_feature_enabled(${userId}::uuid,'presence') and (user_presence.heartbeat_at<now()-interval '10 seconds' or (${active} and (user_presence.active_at is null or user_presence.active_at<now()-interval '10 seconds')))`;
 return ownStatus(userId);
}
export async function setStatus(userId: string, raw: unknown) {
 const {preference} = v.parse(v.object({preference:v.picklist(storedStatusPreferences)}),raw);
 await getSql()`update users set settings=jsonb_set(settings,'{activityStatus}',to_jsonb(${preference}::text)) where id=${userId}`;
 return ownStatus(userId);
}

export async function statusesForUsers(viewerId: string, ids: string[]) {
 if(!ids.length)return {};
 const db=getSql();
 const rows=await db`select u.id,${friendStatusSql(viewerId)} as status from users u left join user_presence up on up.user_id=u.id
 where u.id in ${db([...new Set(ids)])} and not u.disabled`;
 return Object.fromEntries(rows.map((row:{id:string;status:import('./status').ActivityStatus})=>[row.id,row.status])) as Record<string,import('./status').ActivityStatus>;
}

export async function setPresenceSharing(userId: string, raw: unknown) {
 const {enabled}=v.parse(v.object({enabled:v.boolean()}),raw);
 await getSql().begin(async db=>{
  const [row]=await db`select settings from users where id=${userId} for update`;
  const settings=row.settings;
  const current=settings.social?.sections?.presence??settings.social?.audience??'friends';
  const remembered=v.safeParse(v.picklist(audiences),settings.presenceAudience);
  const audience=enabled?(remembered.success&&remembered.output!=='private'?remembered.output:current!=='private'?current:'friends'):'private';
  const social={...settings.social,sections:{...settings.social?.sections,presence:audience}};
  const patch={social,...(!enabled&&current!=='private'?{presenceAudience:current}:{})};
  await db`update users set settings=settings||${patch}::jsonb where id=${userId}`;
 });
 return ownStatus(userId);
}

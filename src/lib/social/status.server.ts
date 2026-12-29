import { getFeatureConfig, requireFeature } from '#lib/server/features.js';
import * as v from 'valibot';
import { getSql } from '#lib/server/db/index.js';
import { audiences } from './model';
import { activityStatus, storedStatusPreferences, type Busy, type StatusPreference } from './status';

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

/** Busy that had an end and is past it: they are what they were before. For one account, or all of them. */
export async function endBusy(userId?: string) {
 const db=getSql();
 await db`update users set settings=settings||jsonb_build_object('activityStatus',coalesce(settings#>>'{busy,was}','automatic'))
 where settings->>'activityStatus'='busy' and (settings#>>'{busy,until}')::timestamptz<=now() ${userId?db`and id=${userId}`:db``}`;
}
async function ownStatus(userId: string) {
 const [row] = await getSql()`select coalesce(u.settings->>'activityStatus','automatic') as preference,coast_feature_enabled(u.id,'presence') or coast_home_social(u.id) as enabled,u.settings,up.heartbeat_at,up.active_at
 from users u left join user_presence up on up.user_id=u.id where u.id=${userId}`;
 const preference = row.preference as StatusPreference;
 return { preference, quiet:(row.settings?.busy??null) as Busy|null, sharePresence:(row.settings?.social?.sections?.presence??row.settings?.social?.audience??'friends')!=='private', status: row.enabled ? activityStatus(preference,row.heartbeat_at ? new Date(row.heartbeat_at).getTime() : null,row.active_at ? new Date(row.active_at).getTime() : null,Date.now()) : 'offline' as const };
}
export async function heartbeat(userId: string, raw: unknown) {
 const config=await getFeatureConfig(userId);
 // A managed profile is only seen by its friends at home.
 if(!config.homeParts?.friends)await requireFeature(userId,'presence');
 const {active} = v.parse(v.object({active:v.boolean()}),raw);
 await endBusy(userId);
 const seen=getSql()`(coast_feature_enabled(${userId}::uuid,'presence') or coast_home_social(${userId}::uuid))`;
 await getSql()`insert into user_presence(user_id,heartbeat_at,active_at) select ${userId}::uuid,now(),case when ${active} then now() end where ${seen}
 on conflict(user_id) do update set heartbeat_at=now(),active_at=case when ${active} then now() else user_presence.active_at end
 where ${seen} and (user_presence.heartbeat_at<now()-interval '10 seconds' or (${active} and (user_presence.active_at is null or user_presence.active_at<now()-interval '10 seconds')))`;
 return ownStatus(userId);
}
export async function setStatus(userId: string, raw: unknown) {
 const {preference,until=null} = v.parse(v.object({preference:v.picklist(storedStatusPreferences),until:v.optional(v.nullable(v.pipe(v.string(),v.isoTimestamp())))}),raw);
 // Another end for the same time keeps when it began. Whoever leaves it early has it end now.
 await getSql()`update users set settings=settings||jsonb_build_object('activityStatus',${preference}::text)||case
  when ${preference}='busy' then jsonb_build_object('busy',jsonb_build_object('until',${until}::text)||case when settings->>'activityStatus'='busy' and settings#>>'{busy,since}' is not null
   then jsonb_build_object('since',settings#>'{busy,since}','was',settings#>'{busy,was}')
   else jsonb_build_object('since',${new Date().toISOString()}::text,'was',case when settings->>'activityStatus' in ('open','away','invisible') then settings->>'activityStatus' else 'automatic' end) end)
  when settings->>'activityStatus'='busy' and settings ? 'busy' then jsonb_build_object('busy',(settings->'busy')||jsonb_build_object('until',${new Date().toISOString()}::text))
  else '{}'::jsonb end where id=${userId}`;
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

import {getSql} from '#lib/server/db/index.js';
import {visibleTitles} from '#lib/server/auth/home-limits.server.js';
import {viewerIdleSeconds} from '#lib/sharing/policy.js';
export { startCheckin, cancelCheckin, finishCheckin, completeCheckin } from './checkins.server';
export async function presence(userId:string) {
 const live=await getSql()<{userId:string;username:string;workId:string;category:string;title:string;href:string;source:string;expiresAt:Date;progress:number|null}[]>`with candidates as (
 select user_id,media_id as work_id,'playback' as source,updated_at as observed_at,expires_at,0 as priority,position_seconds,duration_seconds from playback_sessions where share_id is null and state='active' and expires_at>now() and updated_at>now()-interval '2 minutes'
 union all select b.user_id,b.work_id,'reading',b.updated_at,b.expires_at,0,case when b.location->>'format'='epub' then (b.location->>'fraction')::real else (b.location->>'page')::real end,case when b.location->>'format'='epub' then 1 else (b.location->>'total')::real end from reading_sessions b left join provider_connections c on c.id=b.connection_id left join provider_instances i on i.id=c.instance_id where b.share_id is null and b.closed_at is null and b.expires_at>now() and b.updated_at>now()-interval '2 minutes' and (b.connection_id is null or c.status='connected' and i.enabled and c.account_generation=b.account_generation)
 union all select user_id,work_id,'checkin',created_at,expires_at,1,null,null from social_checkins where state='active' and expires_at>now()
 union all select s.owner_id,s.work_id,case when s.target='vrchat' then 'vrchat-share' else 'share' end,p.updated_at,p.expires_at,2,
   case when s.target='vrchat' then nullif(p.played_seconds,0) else p.position_seconds end,p.duration_seconds
 from playback_shares s join share_viewers v on v.share_id=s.id join playback_sessions p on p.id=v.playback_id
 join provider_connections c on c.id=s.connection_id and c.user_id=s.owner_id join provider_instances i on i.id=c.instance_id
 join users owner on owner.id=s.owner_id
 where s.track_progress and s.revoked_at is null and p.expires_at>now() and p.state='active'
   and p.updated_at>now()-interval '2 minutes' and v.ended_at is null and v.last_seen_at>now()-${viewerIdleSeconds}*interval '1 second'
   and coast_feature_enabled(s.owner_id,'sharing') and (not s.together or coast_feature_enabled(s.owner_id,'parties'))
   and coast_feature_enabled(owner.id,'sharing')
   and c.status='connected' and c.account_generation=s.account_generation and i.enabled
   and exists(select 1 from availability a where a.user_id=s.owner_id and a.connection_id=s.connection_id and a.media_id=s.work_id and a.state='available')
 union all select c.user_id,s.work_id,i.provider,s.checked_at,s.expires_at,3,null,null from social_live_state s join provider_connections c on c.id=s.connection_id join provider_instances i on i.id=c.instance_id where c.status='connected' and i.enabled and s.account_generation=c.account_generation and s.work_id is not null and (s.expires_at>now() or (s.checked_at>now()-interval '30 minutes' and exists(select 1 from outbox_actions a where a.connection_id=c.id and a.account_generation=c.account_generation and a.kind=i.provider||'.live' and a.state in ('pending','running')))))
 select distinct on (p.user_id) p.user_id as "userId",case when coast_home_friends(p.user_id,${userId}::uuid) then coalesce(nullif(u.settings->>'homeNickname',''),nullif(u.settings#>>'{profile,displayName}',''),u.username) else u.username end as username,p.work_id as "workId",w.category,
 case when e.media_id is not null then coalesce(show.title,m.title)||' — S'||lpad(e.season_number::text,greatest(2,length(e.season_number::text)),'0')||'E'||lpad(e.episode_number::text,greatest(2,length(e.episode_number::text)),'0') else coalesce(m.title,music.title,g.title,b.title) end as title,
 case when w.category='music' then '/music/work/'||w.id when w.category='game' then '/games/'||w.id else '/media/'||w.id end as href,p.source,p.expires_at as "expiresAt",
 case when p.duration_seconds>0 and social_visible(p.user_id,${userId}::uuid,'progress',w.category) then least(1.0,greatest(0.0,p.position_seconds/p.duration_seconds)) end::real as progress from candidates p join works w on w.id=p.work_id join users u on u.id=p.user_id left join media m on m.id=w.id left join music_works music on music.id=w.id left join games g on g.id=w.id left join reading_works b on b.id=w.id left join episodes e on e.media_id=w.id left join media show on show.id=e.show_id
 where (coast_feature_enabled(p.user_id,'presence') and coast_feature_enabled(${userId}::uuid,'presence') or coast_home_friends(p.user_id,${userId}::uuid)) and coast_category_enabled(${userId}::uuid,w.category) and (p.source<>'checkin' or coast_category_enabled(p.user_id,w.category)) and not u.disabled and (p.user_id=${userId}::uuid or coalesce(u.settings->>'activityStatus','automatic')<>'invisible') and (p.user_id=${userId} or exists(select 1 from friendships f where f.state='accepted' and f.user_a=least(p.user_id,${userId}::uuid) and f.user_b=greatest(p.user_id,${userId}::uuid))) and social_visible(p.user_id,${userId}::uuid,'presence',w.category)
 order by p.user_id,p.priority,p.observed_at desc`;
 // A managed profile hears that a friend is there, and only of a title it may see itself what they are on.
 const seen=new Set(await visibleTitles(userId,live.map(({workId})=>workId)));
 return live.filter(({workId})=>seen.has(workId));
}

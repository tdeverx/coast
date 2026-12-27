#!/bin/bash
# Runs inside the Coast image on the restored copy in /data. Times one question
# in its old and new wording and compares the answers. Coast never starts.
set -Eeuo pipefail
umask 077
bin=/usr/lib/postgresql/19/bin
source /usr/local/lib/coast-container-storage.sh
pg_data="$(bundled_postgres_directory /data)"
prepare_postgres_storage "$pg_data"
trap 'gosu postgres "$bin/pg_ctl" stop -D "$pg_data" -m fast -t 60 >/dev/null 2>&1 || true' EXIT
gosu postgres "$bin/pg_ctl" start -D "$pg_data" -w -t 120 -l "$pg_data/check.log" \
  -o '-c listen_addresses= -c unix_socket_directories=/var/run/postgresql -c jit=off' >/dev/null
gosu postgres "$bin/psql" -h /var/run/postgresql -U postgres -d coast -XAtq -v ON_ERROR_STOP=1 -c 'analyze'
gosu postgres "$bin/psql" -h /var/run/postgresql -U postgres -d coast -XAtq <<'SQL'
\set VERBOSITY terse
set temp_file_limit='6GB';
set statement_timeout='90s';
select u.id as viewer from users u order by (select count(*) from friendships f where f.state='accepted' and u.id in (f.user_a,f.user_b)) desc, u.created_at limit 1 \gset
create temp table picked as select e.show_id as id from tracking_state t join episodes e on e.media_id=t.media_id group by 1 order by count(*) desc limit 22;
analyze picked;
select 'Titles '||(select count(*) from picked)||', episodes under them '||(select count(*) from episodes where show_id in (select id from picked))||', tracked rows '||(select count(*) from tracking_state)||', friends '||(select count(*) from friendships f where f.state='accepted' and :'viewer' in (f.user_a::text,f.user_b::text));
create temp table a_new as select null::text as x where false;
create temp table a_old as select null::text as x where false;
select 'temp '||temp_bytes as s, clock_timestamp() as t0, temp_bytes as b0 from (select pg_stat_force_next_flush()) f, pg_stat_database where datname='coast' \gset
insert into a_new select q::text from (
with recursive roots as (select id from works where id in (select id from picked)),
 descendants(root,id) as (
   select id,id from roots
   union select d.root,child.id from descendants d cross join lateral (
     select child_id as id from media_relationships where parent_id=d.id and kind='contains'
     union all select media_id from episodes where show_id=d.id
     union all select media_id from episodes where season_id=d.id
     union all select media_id from seasons where show_id=d.id
   ) child
 ), ancestors(root,id) as (
   select id,id from roots
   union select a.root,parent.id from ancestors a cross join lateral (
     select parent_id as id from media_relationships where child_id=a.id and kind='contains'
     union all select show_id from episodes where media_id=a.id
     union all select season_id from episodes where media_id=a.id and season_id is not null
     union all select show_id from seasons where media_id=a.id
   ) parent
 ), friend as materialized (
 select id from (select case when user_a=:'viewer'::uuid then user_b else user_a end as id from friendships
  where state='accepted' and :'viewer'::uuid in (user_a,user_b)) friends where coast_feature_enabled(id,'social')
 ), shared as materialized (

 select friend.id as user_id,section,category from friend cross join unnest(array['collection','favourites','activity','progress','ratings']) section
  cross join (select distinct w.category from descendants d join works w on w.id=d.id) categories
  where social_visible(friend.id,:'viewer'::uuid,section,category)
 ), reasons as (
 select t.user_id,t.media_id as id,r.section,r.relationship from tracking_state t
 cross join lateral(values
 ('collection','collected',t.collected),('collection','watchlist',t.watchlist),('favourites','favourites',t.favourite),
 ('activity','consumed',t.watched or t.play_count>0),('activity','other',t.dropped),
 ('progress','progress',t.position_seconds>0 and not t.watched)
 ) r(section,relationship,enabled) where r.enabled and t.media_id in(select id from descendants) and t.user_id in (select id from friend)
 union select user_id,media_id,'collection','watchlist' from up_next where media_id in(select id from descendants) and user_id in (select id from friend)
 union select l.user_id,i.media_id,'collection','lists' from list_items i join lists l on l.id=i.list_id where i.media_id in(select id from descendants) and l.user_id in (select id from friend)
 union select user_id,work_id,'progress',case when state='completed' then 'consumed' when state='planned' then 'watchlist' when state='reading' then 'progress' else 'other' end from reading_progress where work_id in(select id from descendants) and user_id in (select id from friend)
 union select p.user_id,p.track_id,'progress',r.relationship from music_progress p cross join lateral(values('progress',p.position_seconds>0),('consumed',p.play_count>0)) r(relationship,enabled) where r.enabled and p.track_id in(select id from descendants) and p.user_id in (select id from friend)
 union select t.user_id,a.root,'collection','collected' from tracking_state t join ancestors a on a.id=t.media_id where t.collected and t.user_id in (select id from friend)
 union select user_id,media_id,'ratings','other' from ratings where media_id in(select id from descendants) and user_id in (select id from friend)
 union select user_id,track_id,'activity','consumed' from music_listens where track_id in(select id from descendants) and user_id in (select id from friend)
 union select p.user_id,p.game_id,'activity','consumed' from game_sessions session join game_playthroughs p on p.id=session.playthrough_id where p.game_id in(select id from descendants) and p.user_id in (select id from friend)
 union select user_id,game_id,case when status='in-progress' then 'progress' when status='planned' then 'collection' else 'activity' end,case when status='completed' then 'consumed' when status='in-progress' then 'progress' when status='planned' then 'watchlist' else 'other' end from game_playthroughs where game_id in(select id from descendants) and user_id in (select id from friend)), visible_related as materialized (
 select distinct d.root,r.user_id,w.category
 from descendants d join reasons r on r.id=d.id join works w on w.id=d.id
 join shared on shared.user_id=r.user_id and shared.section=r.section and shared.category=w.category
 ), visible_friends as (
 select distinct w.root as "workId",u.id as "userId",u.username,
 case when social_visible(u.id,:'viewer'::uuid,'details') then u.settings->'profile'->>'avatar' end as avatar,
 case when social_visible(u.id,:'viewer'::uuid,'ratings',w.category) then rating.value end as rating,
 case when w.category in ('book','comic') then social_visible(u.id,:'viewer'::uuid,'progress',w.category) and coalesce(rp.state='completed',false) when social_visible(u.id,:'viewer'::uuid,'activity',w.category) then coalesce(t.watched,false) else false end as watched,
 case when social_visible(u.id,:'viewer'::uuid,'progress',w.category) then case when w.category in ('book','comic') then coalesce(rp.page,0) else coalesce(t.position_seconds,0) end else 0 end as progress
 from visible_related w join users u on u.id=w.user_id
 left join ratings rating on rating.user_id=u.id and rating.media_id=w.root left join tracking_state t on t.user_id=u.id and t.media_id=w.root left join reading_progress rp on rp.user_id=u.id and rp.work_id=w.root
 ), ranked_friends as (
 select *,count(*) over(partition by "workId")::int as total,
 row_number() over(partition by "workId" order by username,"userId") as ordinal from visible_friends
 )
 select "workId","userId",username,avatar,rating,watched,progress,total
 from ranked_friends where ordinal<=3 order by "workId",ordinal
) q;
\echo 'new' done, error :ERROR
select pg_sleep(1.1) \g /dev/null
select 'new wording: '||round(extract(epoch from clock_timestamp()-:'t0'::timestamptz)-1.1,1)||' s, temporary files '||round((temp_bytes-:b0)/1048576.0)||' MiB' from pg_stat_database where datname='coast';
select 'temp '||temp_bytes as s, clock_timestamp() as t0, temp_bytes as b0 from (select pg_stat_force_next_flush()) f, pg_stat_database where datname='coast' \gset
insert into a_old select q::text from (
with recursive roots as (select id from works where id in (select id from picked)),
 descendants(root,id) as (
   select id,id from roots
   union select d.root,child.id from descendants d cross join lateral (
     select child_id as id from media_relationships where parent_id=d.id and kind='contains'
     union all select media_id from episodes where show_id=d.id
     union all select media_id from episodes where season_id=d.id
     union all select media_id from seasons where show_id=d.id
   ) child
 ), ancestors(root,id) as (
   select id,id from roots
   union select a.root,parent.id from ancestors a cross join lateral (
     select parent_id as id from media_relationships where child_id=a.id and kind='contains'
     union all select show_id from episodes where media_id=a.id
     union all select season_id from episodes where media_id=a.id and season_id is not null
     union all select show_id from seasons where media_id=a.id
   ) parent
 ), reasons as (
 select t.user_id,t.media_id as id,r.section,r.relationship from tracking_state t
 cross join lateral(values
 ('collection','collected',t.collected),('collection','watchlist',t.watchlist),('favourites','favourites',t.favourite),
 ('activity','consumed',t.watched or t.play_count>0),('activity','other',t.dropped),
 ('progress','progress',t.position_seconds>0 and not t.watched)
 ) r(section,relationship,enabled) where r.enabled and t.media_id in(select id from descendants)
 union select user_id,media_id,'collection','watchlist' from up_next where media_id in(select id from descendants)
 union select l.user_id,i.media_id,'collection','lists' from list_items i join lists l on l.id=i.list_id where i.media_id in(select id from descendants)
 union select user_id,work_id,'progress',case when state='completed' then 'consumed' when state='planned' then 'watchlist' when state='reading' then 'progress' else 'other' end from reading_progress where work_id in(select id from descendants)
 union select p.user_id,p.track_id,'progress',r.relationship from music_progress p cross join lateral(values('progress',p.position_seconds>0),('consumed',p.play_count>0)) r(relationship,enabled) where r.enabled and p.track_id in(select id from descendants)
 union select t.user_id,a.root,'collection','collected' from tracking_state t join ancestors a on a.id=t.media_id where t.collected
 union select user_id,media_id,'ratings','other' from ratings where media_id in(select id from descendants)
 union select user_id,track_id,'activity','consumed' from music_listens where track_id in(select id from descendants)
 union select p.user_id,p.game_id,'activity','consumed' from game_sessions session join game_playthroughs p on p.id=session.playthrough_id where p.game_id in(select id from descendants)
 union select user_id,game_id,case when status='in-progress' then 'progress' when status='planned' then 'collection' else 'activity' end,case when status='completed' then 'consumed' when status='in-progress' then 'progress' when status='planned' then 'watchlist' else 'other' end from game_playthroughs where game_id in(select id from descendants)), visible_related as materialized (
 select distinct d.root,r.user_id,w.category
 from descendants d join reasons r on r.id=d.id join works w on w.id=d.id
 join users u on u.id=r.user_id and coast_feature_enabled(u.id,'social')
 where exists(select 1 from friendships f where f.state='accepted' and f.user_a=least(:'viewer'::uuid,u.id) and f.user_b=greatest(:'viewer'::uuid,u.id))
   and social_visible(u.id,:'viewer'::uuid,r.section,w.category)
 ), visible_friends as (
 select distinct w.root as "workId",u.id as "userId",u.username,
 case when social_visible(u.id,:'viewer'::uuid,'details') then u.settings->'profile'->>'avatar' end as avatar,
 case when social_visible(u.id,:'viewer'::uuid,'ratings',w.category) then rating.value end as rating,
 case when w.category in ('book','comic') then social_visible(u.id,:'viewer'::uuid,'progress',w.category) and coalesce(rp.state='completed',false) when social_visible(u.id,:'viewer'::uuid,'activity',w.category) then coalesce(t.watched,false) else false end as watched,
 case when social_visible(u.id,:'viewer'::uuid,'progress',w.category) then case when w.category in ('book','comic') then coalesce(rp.page,0) else coalesce(t.position_seconds,0) end else 0 end as progress
 from visible_related w join users u on u.id=w.user_id
 left join ratings rating on rating.user_id=u.id and rating.media_id=w.root left join tracking_state t on t.user_id=u.id and t.media_id=w.root left join reading_progress rp on rp.user_id=u.id and rp.work_id=w.root
 ), ranked_friends as (
 select *,count(*) over(partition by "workId")::int as total,
 row_number() over(partition by "workId" order by username,"userId") as ordinal from visible_friends
 )
 select "workId","userId",username,avatar,rating,watched,progress,total
 from ranked_friends where ordinal<=3 order by "workId",ordinal
) q;
\echo 'old' done, error :ERROR
select pg_sleep(1.1) \g /dev/null
select 'old wording: '||round(extract(epoch from clock_timestamp()-:'t0'::timestamptz)-1.1,1)||' s, temporary files '||round((temp_bytes-:b0)/1048576.0)||' MiB' from pg_stat_database where datname='coast';
select 'Answers: new '||(select count(*) from a_new)||' rows, old '||(select count(*) from a_old)||' rows, different '||(select count(*) from (select * from a_new except select * from a_old) d);
SQL

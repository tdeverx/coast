import { wholesOf } from '#lib/server/queries/whole-show.js';
import { topicEvidence } from '#lib/catalogue/topics.server.js';
import { topicAt } from '#lib/topics.js';
import { homeScreenLimit } from '#lib/server/auth/home-limits.server.js';
import { getFeatureConfig } from '#lib/server/features.js';
import {categoryEnabled} from '#lib/experimental.js';
import {getSql} from '#lib/server/db/index.js';
import {AppError} from '#lib/server/security/errors.js';
import {workCards} from '#lib/collection/query.server.js';
import * as v from 'valibot';
import {pagination,PAGE_SIZE} from '#lib/server/queries/pagination.js';
import {publishedScoreRevisionSql,scoreRevision} from '#lib/social/taste-cache.server.js';
import {getDb} from '#lib/server/db/index.js';
import {sql as drizzleSql} from 'drizzle-orm';
import {interestWorks} from './interests.server';
import {browseRowTitle,genreRowTitle,relatedRowTitle,recommendationRowTitle} from './row-titles';
import {genreReason} from './row-ranking';
import {dynamicKinds,type GenreReason} from './model';
import {about,personTaste,workTraits} from '#lib/social/taste-said.server.js';
import {screenCredits} from '#lib/catalogue/screen-credits.server.js';
import {statedGenres,statedPeople,type TasteWork} from '#lib/social/taste-said.js';
import type {TasteMedium} from '#lib/social/taste-profile.js';
/** by hand: how much of what someone says about a title moves it among the others, the same as for what Coast learned. */
const SAID=.6;
/** Provider suggestions are read from cache; page reads never perform remote requests. */
export async function recommendationRows(userId:string,feature:string,url:URL){
 const config=await getFeatureConfig(userId);
 if(!config.features.personalisation)throw new AppError(403,'Personalisation is turned off.','feature_disabled');
 if(feature!=='row'&&feature!=='recommendations')throw new AppError(404,'Unknown recommendation source.');
 const category=v.parse(v.picklist(['screen','game','music','reading']),url.searchParams.get('category')??'screen');
 const workId=feature==='row'&&url.searchParams.has('work')?v.parse(v.pipe(v.string(),v.uuid()),url.searchParams.get('work')):null;
 const kind=url.searchParams.has('kind')?v.parse(v.picklist(dynamicKinds),url.searchParams.get('kind')):null;
 // Preserve the request's existing tie-break seed when its display name changes.
 const requestedGenre=feature==='row'&&!workId?v.parse(v.pipe(v.string(),v.minLength(1),v.maxLength(100)),url.searchParams.get('genre')):null;
 const genre=requestedGenre && topicAt(requestedGenre, url.searchParams);
 const reason=v.parse(v.picklist(['liked','watched','saved','explore']),url.searchParams.get('reason')??'saved') as GenreReason;
 const orderSeed=url.searchParams.has('seed')?v.parse(v.pipe(v.string(),v.minLength(1),v.maxLength(64),v.regex(/^[a-zA-Z0-9-]+$/)),url.searchParams.get('seed')):`${userId}:${new Date().toISOString().slice(0,10)}`;
 const available=url.searchParams.get('available')==='true';
 const requested=v.parse(v.pipe(v.number(),v.integer(),v.minValue(1),v.maxValue(10000)),Number(url.searchParams.get('page')??1));
 if(!categoryEnabled(config,category))return {items:[],total:0,page:1,pages:1,title:undefined as string|undefined};
 const interests=await interestWorks(userId,category);
 const positive=interests.filter(work=>work.weight>0&&(!workId||work.id===workId)).slice(0,100);
 const seeds=positive.map(({id,weight,genres})=>({id,weight,genres:genres.map(name=>name.toLowerCase())}));
 const negative=interests.filter(work=>work.weight<0).flatMap(work=>work.genres.map(name=>name.toLowerCase()));
 const [revision]=await getDb().execute<{revision:string}>(drizzleSql`select ${publishedScoreRevisionSql} as revision from users u where u.id=${userId}::uuid`);
 const {taste,statements,refused,mature}=await personTaste(userId),said=statements.length>0||refused.size>0;
 // What they love brings in titles that nothing they watched leads to.
 const loved=said&&!workId&&!genre ? statedGenres(statements) : [];
 const people = category === 'screen' && !workId && !genre ? statedPeople(statements) : [];
 const bring = !!(loved.length || people.length);
 const labels=await topicEvidence(category,[...seeds.flatMap(row=>row.genres),...negative,...loved],kind,genre);
 const sql=getSql(),fresh=!workId&&!genre&&!available;
 const readable=sql`concat_ws(':',split_part(ts.revision,':',1),split_part(ts.revision,':',2),split_part(ts.revision,':',-1))=${scoreRevision(revision?.revision??'')}`;
 const [result]=await sql`with topic_labels as (
  select unnest(ids) as id, genres from jsonb_to_recordset(${JSON.stringify(labels)}::text::jsonb) g(ids uuid[],genres text[])
 ), evidence as (
  select e.id,e.weight,e.genres,coalesce(b.authors,'{}'::text[]) as authors,b.series_title as series
  from jsonb_to_recordset(${JSON.stringify(seeds)}::text::jsonb) e(id uuid,weight float8,genres text[])
  left join reading_works b on b.id=e.id
 ), evidence_genres as materialized (
  select unique_genre.genre,sum(e.weight) as weight from evidence e
  cross join lateral(select distinct evidence_genre.genre from unnest(e.genres) as evidence_genre(genre)) unique_genre
  group by unique_genre.genre
 ), provider_matches as (
  select item.id,max(coalesce(e.weight,3)*(21-least(item.position,20))) as score
  from recommendation_sets s join provider_instances i on i.id=s.instance_id and i.enabled
  left join evidence e on e.id=s.seed_id left join provider_connections c on c.id=s.connection_id and c.status='connected' and c.account_generation=s.account_generation
  cross join lateral unnest(s.items) with ordinality item(id,position)
  where (s.connection_id is null and e.id is not null or ${workId}::uuid is null and c.user_id=${userId} and ${config.enableTrakt}) group by item.id
 ), available_works as (
  ${available ? sql`select whole.id from availability av ${sql.unsafe(wholesOf('av'))}
    join provider_connections pc on pc.id=av.connection_id join provider_instances pi on pi.id=pc.instance_id
    where whole.id is not null and av.user_id=${userId} and pc.user_id=${userId} and av.state='available' and pc.status='connected' and pi.enabled
      and (pi.provider='jellyfin' or (pi.provider='steam' and av.source_id='steam-owned'))` : sql`select null::uuid as id where false`}
 ), played as materialized (
  -- What someone plays is no title they keep track of, so it is looked up here. Only for what should be new to them.
  ${fresh ? category==='game' ? sql`select coast_game_root(g.game_id) as id from game_account_state g join provider_connections c on c.sync_account_id=g.account_id and c.user_id=${userId} where g.minutes_played>0`
   : category==='music' ? sql`select r.parent_id as id from media_relationships r where r.kind='contains' and r.child_id in (
     select track_id from music_listens where user_id=${userId} union select track_id from music_progress where user_id=${userId} and play_count>0)`
   : sql`select null::uuid as id where false` : sql`select null::uuid as id where false`}
 ), candidates as (
  select w.id,topics.genres as genres,coalesce(b.authors,'{}'::text[]) as authors,b.series_title as series,coalesce(p.score,0) as provider_score,case when ${readable} then ts.score end as learned,case when ${readable} then coalesce((ts.score-50)*ts.confidence/100*.6,0) else 0 end as taste_score,ts.confidence,
   case when w.category='music' then 'music' else w.kind end as medium,
   case when ${readable} then ts.breakdown->>'trained'='true' end as trained,
   case when ${readable} and ts.score is not null then coalesce((ts.breakdown->>'returnTieBreak')::double precision,0) else 0 end as return_tie_break
  from works w left join media m on m.id=w.id left join games g on g.id=w.id left join music_works a on a.id=w.id left join reading_works b on b.id=w.id ${genre ? sql`join` : sql`left join`} topic_labels topics on topics.id=w.id left join provider_matches p on p.id=w.id left join user_taste_scores ts on ts.user_id=${userId} and ts.work_id=w.id
  where (w.category=${category} or ${category}='reading' and w.kind in ('book','comic')) and (w.kind<>'book' or ${config.experimentalBooks}) and (w.kind<>'comic' or ${config.experimentalComics}) and w.kind in ('movie','show','game','album','book','comic') and (${kind}::text is null or w.kind=${kind})
  ${config.homeOwnerId ? sql`and ${homeScreenLimit(userId, sql`w.id`)}` : sql``}
  and not exists(select 1 from tracking_state t where t.media_id=w.id and t.user_id=${userId} and (t.watched or t.dropped or t.watchlist or t.collected))
  and not exists(select 1 from reading_progress r where r.work_id=w.id and r.user_id=${userId})
  and not exists(select 1 from ratings r where r.media_id=w.id and r.user_id=${userId} and r.value<2.5)
  and not exists(select 1 from game_playthroughs g where g.game_id=w.id and g.user_id=${userId} and g.status in ('completed','dropped','in-progress'))
  and not exists(select 1 from evidence e where e.id=w.id)
  and not exists(select 1 from played p where p.id=w.id)
  and (${genre}::text is not null or coalesce(p.score,0)>0
    or ${readable} and ts.score>50 and ts.confidence>0
    or topics.genres && array(select distinct unnest(e.genres) from evidence e)
    or coalesce(b.authors,'{}'::text[]) && array(select distinct unnest(e.authors) from evidence e)
    or b.series_title in (select e.series from evidence e where e.series is not null)
    ${people.length ? sql`or w.id in (select work_id from (${screenCredits({ids:people})}) people)` : sql``}
    or topics.genres && ${sql.array(loved,'TEXT')}::text[])
  and (not ${available} or w.id in(select id from available_works))
  and (m.release_date is null or m.release_date<=current_date) and (g.release_date is null or g.release_date<=current_date) and (a.release_date is null or a.release_date<=current_date) and (b.release_date is null or b.release_date<=current_date)
  order by coalesce(p.score,0)+case when ${readable} then coalesce((ts.score-50)*ts.confidence/100*.6,0) else 0 end desc,w.id limit 2000
 ), ranked as (
  -- The card scale varies by viewer. Give equal matches equal rank, within
  -- the candidates for this medium, without promoting missing or low scores.
  select *,case when taste_score>0 then greatest(taste_score,
    30*percent_rank() over(partition by medium,taste_score>0 order by learned)*confidence/100)
    else taste_score end as taste_rank from candidates
 ), scored as materialized (
  -- Worked out once for each candidate: read through, the filter below would work all of it out again. Only something to read has authors or a series.
  select c.id,c.learned,c.trained,c.medium,c.return_tie_break,c.provider_score+c.taste_rank+case when c.authors<>'{}' or c.series is not null then least(20,coalesce((select sum(e.weight*2) from evidence e where c.authors&&e.authors or c.series is not null and c.series=e.series),0)) else 0 end+least(30,coalesce((select sum(e.weight) from unnest(c.genres) as candidate_genre(genre) join evidence_genres e on e.genre=candidate_genre.genre),0))-3*(select count(*) from unnest(c.genres) genre where genre=any(${sql.array(negative,'TEXT')}::text[])) as score from ranked c
 ), selected as(select * from scored where score>0 or ${bring}), totals as(select count(*)::int as total from selected)
 select total,coalesce((select jsonb_agg(row_to_json(p)) from(select id,score,learned,trained,medium from selected order by score desc,return_tie_break desc,case when ${feature}='row' then md5(${orderSeed}||coalesce(${requestedGenre}::text,${workId}::text,'')||id::text) else id::text end,id limit ${said?2000:PAGE_SIZE} offset ${said?sql`0`:sql`(least(${requested},greatest(1,ceil(total::numeric/${PAGE_SIZE})::int))-1)*${PAGE_SIZE}`})p),'[]'::jsonb) as candidates from totals`;
 let candidates=result.candidates as {id:string;score:number;learned:number|null;trained:boolean|null;medium:TasteMedium}[],total=result.total as number;
 if(said){
  // A row that is about something says nothing about that: only what else a title is about counts there.
  const traits=statements.length?await workTraits(candidates.map(({id})=>id)):new Map<string,TasteWork>(),leave=about(genre);
  const open=candidates.flatMap((one,at)=>{
   if(refused.has(one.id))return [];
   const base = one.learned ?? 50;
   const match = taste.matchOf(traits.get(one.id) ?? {id:one.id, traits:[]}, one.learned, leave, one.trained ?? mature.has(one.medium));
   const score = one.score + ((match.score ?? 50) - base) * SAID;
   // Whoever asks for what is like one title gets it, but never what they hate.
   return match.hidden||(!workId&&(!taste.suggests(match)||score<=0))?[]:[{...one,score,at}];
  }).sort((a,b)=>b.score-a.score||a.at-b.at);
  total=open.length;
  const {page}=pagination(total,requested);
  candidates=open.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
 }
 return {...pagination(total,requested),total,title:workId&&positive[0]?relatedRowTitle(positive[0].title,genreReason(Number(positive[0].consumed),Number(positive[0].positive)),orderSeed):available&&kind?browseRowTitle(kind,'library',genre):genre?genreRowTitle(category,genre,kind??undefined,reason,orderSeed):recommendationRowTitle(category,orderSeed),items:await workCards(userId,userId,candidates.map(item=>item.id))};
}

/** What is like each of a few titles, in one answer: a page asks for the rows that come near together. Each is what `row` says for that title alone. */
export async function likeRows(userId:string,url:URL){
 const works=v.parse(v.pipe(v.array(v.pipe(v.string(),v.uuid())),v.minLength(1),v.maxLength(8)),[...new Set((url.searchParams.get('works')??'').split(',').filter(Boolean))]);
 const answers=await Promise.all(works.map(work=>{
   const one=new URL(url);
   one.searchParams.delete('works');
   one.searchParams.set('work',work);
   return recommendationRows(userId,'row',one);
 }));
 return {rows:Object.fromEntries(works.map((work,at)=>[work,answers[at]!.items]))};
}

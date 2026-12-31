import { jellyfinArtworkReference } from '#lib/providers/jellyfin/artwork-reference.js';
import type { MediaCardPresentation, MediaView } from '#lib/ui/types.js';
import type { HomePart, HomeParts } from '#lib/features.js';
import { getSql } from '../db';
import { getFeatureConfig, requireHomePart } from '../features';
import { homePage } from '#lib/profile/home.server.js';
import { visibleTitles } from './home-limits.server';
import { AppError } from '../security/errors';
import { is, pipe, string, uuid } from 'valibot';
import { libraryOnlySettings } from '#lib/settings/sections.js';

const validId = pipe(string(),uuid());
const pageSize = 60;
type ScreenKind='movie'|'show'|'season'|'episode';
type OtherKind='album'|'track'|'book'|'comic';
type LibraryCard = {
  id:string;title:string;year:number|null;kind:ScreenKind|OtherKind;poster:string|null;storedPoster:string|null;position:number;duration:number;
  showId:string|null;showTitle:string|null;seasonId:string|null;seasonNumber:number|null;episodeNumber:number|null;
  runtimeMinutes:number|null;certification:string|null;watched:boolean;
};
const libraryScope = (db:ReturnType<typeof getSql>,userId:string) => db`
  select c.*,exists(
    select 1 from home_profiles p join users m on m.id=p.member_id
    where p.member_id=${userId}::uuid and m.password_hash is null
  ) as needs_home_policy
  from coast_managed_catalogue(${userId}::uuid) c
`;
// coast_home_item_allowed grants the non-home branch unconditionally. Resolve it once per catalogue query.
const homeItemAllowed = (db:ReturnType<typeof getSql>,userId:string) => db`
  case when c.needs_home_policy then coast_home_item_allowed(${userId}::uuid,a.connection_id,a.provider_item_id) else true end
`;
const observation = (db:ReturnType<typeof getSql>, userId:string) => db`
  select a.media_id,a.provider_item_id,a.connection_id,p.external_id,p.instance_id,p.kind,a.duration_seconds
  from scope c
  join availability a on a.user_id=${userId} and a.connection_id=c.connection_id and a.state='available'
  join provider_items p on p.id=a.provider_item_id and p.instance_id=c.instance_id
  where coast_managed_observation(a.source,a.verified_at,c.access_after)
    and ${homeItemAllowed(db,userId)}
`;
const managedCertificate = (db: ReturnType<typeof getSql>, userId: string,
  instances = db`select instance_id from coast_managed_catalogue(${userId}::uuid)`) => db`(
  select ms.certificate from metadata_snapshots ms where ms.media_id=m.id
    and ms.region=coalesce((select settings->>'region' from users where id=${userId}), 'GB')
    and nullif(btrim(ms.certificate),'') is not null
    and (ms.provider='tmdb' or (ms.provider='jellyfin' and ms.instance_id in (${instances})))
  order by (ms.provider='jellyfin') desc,ms.updated_at desc,ms.id limit 1
) as certification`;

export async function managedLibrary(userId:string, search:URLSearchParams) {
  const db = getSql();
  const text = (search.get('q') ?? '').trim().slice(0,100);
  const continueOnly = search.get('view') === 'continue';
  const after = search.get('after');
  const cursor = is(validId,after) ? after : null;
  const rows = await db<LibraryCard[]>`
    with scope as materialized (${libraryScope(db,userId)}),
    gates as materialized (select coast_feature_enabled(${userId}::uuid,'screen') as screen,
      coast_feature_enabled(${userId}::uuid,'music') as music,coast_feature_enabled(${userId}::uuid,'book') as book,
      coast_feature_enabled(${userId}::uuid,'comic') as comic),
    observed as (${observation(db,userId)}),
    admitted as (
      select media_id as id from observed where kind in ('movie','episode','album','track','book','comic')
      union
      select e.show_id from observed o join episodes e on e.media_id=o.media_id where o.kind='episode' and not ${continueOnly}
    ), cursor_title as (
      select w.id,coalesce(m.title,audio.title,r.title) as title from works w
      left join media m on m.id=w.id left join music_works audio on audio.id=w.id left join reading_works r on r.id=w.id
      where w.id=${cursor}::uuid and exists(select 1 from admitted a where a.id=w.id)
        and coast_category_enabled(${userId}::uuid,w.category)
    ), titles as (
      select w.id,w.kind,coalesce(m.title,audio.title,r.title) as title,coalesce(m.year,audio.year,r.published_year) as year
      from admitted a join works w on w.id=a.id
      left join media m on m.id=w.id left join music_works audio on audio.id=w.id left join reading_works r on r.id=w.id
      cross join gates g
      where case w.category when 'screen' then g.screen when 'music' then g.music when 'book' then g.book when 'comic' then g.comic else false end
    ), page as materialized (
      select m.id,m.title,m.year,m.kind from titles m
      where (${text}='' or strpos(lower(m.title),lower(${text}))>0)
        and (${continueOnly} or m.kind<>'episode' or ${text}<>'')
        and (${cursor}::uuid is null or (lower(m.title),m.id)>(select lower(title),id from cursor_title))
        ${continueOnly ? db`and (
          exists(select 1 from tracking_state t where t.user_id=${userId} and t.media_id=m.id and t.position_seconds>0 and not t.watched)
          or exists(select 1 from music_progress mp where mp.user_id=${userId} and mp.track_id=m.id and mp.position_seconds>0)
          or exists(select 1 from reading_progress rp where rp.user_id=${userId} and rp.work_id=m.id and rp.state='reading')
        )` : db``}
      order by lower(m.title),m.id limit ${pageSize+1}
    )
    select page.*,e.show_id as "showId",parent.title as "showTitle",e.season_number as "seasonNumber",e.episode_number as "episodeNumber",
      case when e.season_id is not null and coast_managed_work_visible(${userId}::uuid,e.season_id) then e.season_id end as "seasonId",
      m.runtime_minutes as "runtimeMinutes",${managedCertificate(db,userId,db`select instance_id from scope`)},coalesce(t.watched,false) as watched,
      coalesce(t.position_seconds,mp.position_seconds,0) as position,coalesce(t.duration_seconds,mp.duration_seconds,0) as duration,
      case when image.external_id is not null then '/api/v1/artwork/'||image.instance_id||'/'||image.external_id||'/primary' end as poster,
      image.snapshot#>>'{artwork,primary}' as "storedPoster"
    from page
    left join media m on m.id=page.id
    left join episodes e on e.media_id=page.id
    left join media parent on parent.id=e.show_id
    left join tracking_state t on t.user_id=${userId} and t.media_id=page.id
    left join music_progress mp on mp.user_id=${userId} and mp.track_id=page.id
    left join lateral (
      select c.instance_id,a.provider_item_id from scope c
      join availability a on a.user_id=${userId} and a.media_id=page.id and a.connection_id=c.connection_id and a.state='available'
      where coast_managed_observation(a.source,a.verified_at,c.access_after)
        and ${homeItemAllowed(db,userId)} order by a.provider_item_id limit 1
    ) candidate on true
    left join provider_items image on image.id=candidate.provider_item_id and image.instance_id=candidate.instance_id
    order by lower(page.title),page.id`;
  const items:(MediaView|MediaCardPresentation)[]=rows.slice(0,pageSize).map(row=>{
    const reference = row.poster ? jellyfinArtworkReference(row.poster,row.storedPoster) : null;
    const poster = reference?.index === 0 ? reference.url : row.poster;
    const card={id:row.id,title:row.title,year:row.year,poster,available:true};
    if(row.kind==='album'||row.kind==='track'||row.kind==='book'||row.kind==='comic')
      return {...card,kind:row.kind,href:'/media/'+row.id};
    return {...card,kind:row.kind,showId:row.showId??undefined,showTitle:row.showTitle??undefined,seasonId:row.seasonId??undefined,
      seasonNumber:row.seasonNumber??undefined,episodeNumber:row.episodeNumber??undefined,runtimeMinutes:row.runtimeMinutes,certification:row.certification,
      progress:row.position,duration:row.duration,watched:row.watched,
      playCount:0,watchlist:false,favourite:false,collected:false,dropped:false,rating:null};
  });
  const [assigned]=items.length ? [] : await db`select managed_password is not null as saved from onboarding_provisioning where user_id=${userId} and state='complete'`;
  return {items,next:rows.length>pageSize ? rows[pageSize-1].id : null,query:text,continueOnly,managedReconnect:!!assigned?.saved};
}

export async function managedDetails(userId:string, workId:string, after:string|null) {
  const db=getSql();
  const [work]=await db<{id:string;title:string;year:number|null;kind:ScreenKind|OtherKind;overview:string|null;certification:string|null;position:number}[]>`
    select w.id,w.kind,coalesce(m.title,audio.title,r.title) as title,coalesce(m.year,audio.year,r.published_year) as year,
      coalesce(m.overview,audio.overview,r.overview) as overview,${managedCertificate(db,userId)},coalesce(t.position_seconds,mp.position_seconds,0) as position
    from works w left join media m on m.id=w.id left join music_works audio on audio.id=w.id left join reading_works r on r.id=w.id
    left join tracking_state t on t.user_id=${userId} and t.media_id=w.id
    left join music_progress mp on mp.user_id=${userId} and mp.track_id=w.id
    where w.id=${workId} and coast_category_enabled(${userId}::uuid,w.category) and coast_managed_work_visible(${userId}::uuid,w.id)`;
  if(!work)throw new AppError(404,'This title is unavailable in your library.');
  const cursor=is(validId,after) ? after : null;
  const episodes = work.kind!=='show'&&work.kind!=='season' ? [] : await db<{id:string;title:string;season:number;episode:number}[]>`
    with scope as materialized (${libraryScope(db,userId)}),
    observed as (${observation(db,userId)})
    select m.id,m.title,e.season_number as season,e.episode_number as episode
    from episodes e join media m on m.id=e.media_id left join seasons s on s.show_id=e.show_id and s.season_number=e.season_number
    where (e.show_id=${workId} or s.media_id=${workId}) and exists(select 1 from observed o where o.media_id=m.id and o.kind='episode')
      and (${cursor}::uuid is null or (e.season_number,e.episode_number,e.media_id)>(
        select season_number,episode_number,media_id from episodes
        where media_id=${cursor} and coast_managed_work_visible(${userId}::uuid,media_id)))
    order by e.season_number,e.episode_number,e.media_id limit ${pageSize+1}`;
  const tracks = work.kind!=='album' ? [] : await db<{id:string;title:string}[]>`
    select m.id,m.title from media_relationships r join music_works m on m.id=r.child_id and m.kind='track'
    where r.parent_id=${workId} and r.kind='contains' and coast_managed_work_visible(${userId}::uuid,m.id)
      and (${cursor}::uuid is null or (coalesce(r.position,0),m.id)>(
        select coalesce(position,0),child_id from media_relationships where parent_id=${workId} and kind='contains' and child_id=${cursor}
          and coast_managed_work_visible(${userId}::uuid,child_id)))
    order by coalesce(r.position,0),m.id limit ${pageSize+1}`;
  const list=work.kind==='album' ? tracks : episodes;
  return {work,episodes:episodes.slice(0,pageSize),tracks:tracks.slice(0,pageSize),next:list.length>pageSize ? list[pageSize-1].id : null};
}

const id = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
/** The pages of the new interface a managed profile gets to. Their classic namesakes stay closed. */
const nextPages = /^\/(?:for-you|requests|progress|search|profile\/[^/]+)$/;
/** What the page of a profile reads: its own, and that of another managed profile at home it is friends with. `homePage` says which. */
const pageReads = 'profile/(?:top|rows|lately|kept)', namedReads = new RegExp(`^(?:${pageReads}|progress/experiment)$`);
const nextReads = new RegExp(`^(?:library(?:/(?:types|shelf|people|where|cards|works|work-cards|recent))?|progress/experiment|${pageReads}|search|heroes|cards(?:/${id}/parents)?|media/${id}(?:/(?:episodes|next|playable|actions))?|playback/${id}(?:/(?:continuation|segments|queue))?|playback/queued|welcome/week`
  + `|requests/(?:mine|follows|moving|about|${id})|requests|artwork/[0-9a-f-]{36}/[0-9a-f-]{32,36}/[a-z]+|artwork/tmdb/[^/]+/[^/]+|artwork/fallback/${id}/[a-z]+)$`);
const nextWrites = new RegExp(`^(?:profile|welcome/(?:visit|skip)|requests/(?:follow|${id}(?:/bump)?))$`);
/** What each part a home gives a profile opens, and only that part. The rest of the address stays closed without it. */
const nextParts: { part:HomePart; reads?:RegExp; writes?:RegExp; changes?:RegExp }[] = [
  { part:'later', reads:/^lists\/later$/, writes:/^tracking$/ },
  { part:'ratings', writes:/^ratings$/ },
  { part:'lists', reads:new RegExp(`^(?:lists/(?:rows|cards|${id}/whole)|collection/${id}/lists)$`), writes:new RegExp(`^lists(?:/${id}/(?:items|arrange))?$`), changes:new RegExp(`^lists/${id}(?:/items)?$`) },
  { part:'trailers', reads:new RegExp(`^(?:media/${id}/trailers?|trailer/${id}(?:/(?:picture|crop))?)$`) },
  { part:'taste', reads:/^profile\/(?:taste(?:\/(?:find|not|less|answers))?|taste-match|card-taste)$/, writes:/^profile\/taste(?:\/(?:not|title))?$/ },
  { part:'friends', reads:/^social\/(?:friends|checkins)$/, writes:new RegExp(`^social/friends(?:/${id})?$`) },
  { part:'discover', reads:/^discover(?:\/(?:feed|row|recommendations|browse))?$/ },
  { part:'music', reads:new RegExp(`^(?:music/(?:rows|queue|${id}/(?:page|lyrics|queue)|artists/${id}/queue)|providers/${id}/music/[0-9a-f-]{32,36}/artwork)$`) },
  { part:'reading', reads:new RegExp(`^(?:reading/${id}(?:/(?:run|credits))?|audiobooks/(?:of/)?${id}|audiobooks/${id}/(?:cover|files/\\d{1,5}))$`), writes:new RegExp(`^audiobooks/${id}/place$`) },
];
const isRead = (method:string) => method==='GET'||method==='HEAD';
const partAt = (path:string, method:string) => nextParts.find(({reads,writes,changes}) => (isRead(method) ? reads : method==='POST' ? writes : ['PATCH','DELETE'].includes(method) ? changes : undefined)?.test(path))?.part;
/** What is open to a managed profile in the new interface, on top of `managedRoute`, with the `parts` its home gives it. Every one of these reads through `coast_home_may_see`: see `homeLimit`. */
export function managedNextRoute(path:string, method:string, parts?:HomeParts):'page'|'api'|undefined {
  const reads=isRead(method);
  if (parts && reads && /^\/people\/[1-9]\d{0,14}$/.test(path)) return 'page';
  if (parts && reads && /^\/api\/v1\/people\/[1-9]\d{0,14}(?:\/(?:credits|shelf))?$/.test(path)) return 'api';
  if (new RegExp(`^/music/work/${id}$`).test(path) && parts?.music || new RegExp(`^/audiobooks/${id}$`).test(path) && parts?.reading) return reads ? 'page' : undefined;
  if (nextPages.test(path) || path==='/lists' && (parts?.later || parts?.lists) || path==='/discover' && parts?.discover) return reads ? 'page' : undefined;
  if (!path.startsWith('/api/v1/')) return;
  const at=path.slice(8), part=partAt(at,method);
  return (reads ? nextReads.test(at) : method==='POST' && nextWrites.test(at)) || part && parts?.[part] ? 'api' : undefined;
}
/** A title named in an address is there for a managed profile only when its home lets it see that. Nobody else's things are. */
export async function guardManagedAddress(userId:string, path:string[], search:URLSearchParams, method='GET') {
  if (search.has('username') && !(method==='GET' && namedReads.test(path.join('/')) && await homePage(userId,search.get('username')!))) throw new AppError(404,'This page is unavailable for this profile.');
  const kept=path[0]==='progress' && ['watchlist','favourites'].includes(search.get('view') ?? ''), part=kept ? 'later' : partAt(path.join('/'),method);
  if (part) await requireHomePart(userId,part);
  // Discover also looks outside, so for a profile it stays with movies and shows, which its home's limits know.
  if (part==='discover' && !(['watch',null].includes(search.get('surface')) && ['screen',null].includes(search.get('category')))) throw new AppError(404,'This discovery medium is unavailable.','feature_disabled');
  const title=['media','cards','trailer','collection'].includes(path[0]!) ? path[1] : path[0]==='artwork'&&path[1]==='fallback' || path[0]==='music'&&path[1]==='artists' || path[0]==='audiobooks'&&path[1]==='of' ? path[2]
    : ['music','reading'].includes(path[0]!) && is(validId,path[1]) ? path[1] : undefined;
  if (title) await requireVisibleTitles(userId,[title]);
  if (part==='taste') await requireVisibleTitles(userId,[search.get('workId')]);
}
async function requireVisibleTitles(userId:string, titles:unknown[]) {
  const ids=[...new Set(titles.filter(title => is(validId,title)))];
  if ((await visibleTitles(userId,ids)).length<ids.length) throw new AppError(404,'This title is unavailable in your library.');
}
/** The same for a title someone sends along. Of everything that is kept about a title, a profile only gets to keep it for later and to like it. */
export async function guardManagedBody(userId:string, path:string[], body:Record<string,unknown>) {
  const top=path[0]==='profile' && path.length===1;
  if (!['tracking','ratings','lists'].includes(path[0]!) && !top && !(path[0]==='profile' && path[1]==='taste') || !(await getFeatureConfig(userId)).homeOwnerId) return;
  // Of its page it sets the top. Its name and its picture are set where everyone at home has theirs.
  if (top && body.action!=='top') throw new AppError(403,'This is unavailable for this profile.','feature_disabled');
  if (path[0]==='tracking' && !['watchlist','favourite'].includes(String(body.action))) throw new AppError(403,'This is unavailable for this profile.','feature_disabled');
  await requireVisibleTitles(userId,[body.mediaId,body.workId,...(Array.isArray(body.mediaIds) ? body.mediaIds : [])]);
}

/** Unknown surfaces stay closed for a restricted viewer, even when addressed directly. */
export function managedRoute(path:string, method:string) {
  if (['/','/library','/onboarding','/logout','/settings'].includes(path) ||
      libraryOnlySettings.some(section => path === `/settings/${section}`)) return true;
  if (path==='/personalise' || path==='/settings/personalise') return method==='GET' || method==='HEAD';
  if (path==='/api/v1/settings/card-layout') return method==='POST';
  if (path==='/api/v1/analytics/events') return method==='POST';
  // How much to report, and what went wrong in their browser. Reading the log itself asks for an admin.
  if (path==='/api/v1/diagnostics') return method==='GET' || method==='POST';
  if (path==='/api/v1/security' || path.startsWith('/api/v1/security/')) return true;
  if (path==='/api/v1/requests/options') return method==='GET';
  if (path==='/api/v1/requests') return method==='POST';
  if (path==='/api/v1/settings/sidebar') return method==='GET' || method==='HEAD';
  if (/^\/media\/[0-9a-f-]{36}$/.test(path)) return method==='GET' || method==='HEAD';
  if (!path.startsWith('/api/v1/')) return false;
  if (/^\/api\/v1\/notifications(?:\/(?:seen|toast-hidden|feedback|read-all|push(?:\/(?:off|told))?|[0-9a-f-]{36}))?$/.test(path))
    return method==='GET'||method==='POST';
  if (/^\/api\/v1\/reading\/(?:[0-9a-f-]{36}\/session|sessions\/[0-9a-f-]{36}\/(?:manifest|file|pages\/[^/]+|heartbeat|location|close))$/.test(path))return true;
  return /^(?:session(?:\/(?:presence|heartbeat))?|playback(?:\/[0-9a-f-]{36}\/(?:error|progress|stream)(?:\/.*)?)?|artwork\/[0-9a-f-]{36}\/[0-9a-f-]{32,36}\/primary|member-invites(?:\/(?:request|[0-9a-f-]{36}))?|settings(?:\/(?:account|preferences|password|reset|undo-reset))?|profile\/avatar\/[0-9a-f-]{36}\/[^/]+)$/.test(path.slice(8));
}


export async function managedReadingSource(userId:string,workId:string) {
  const db=getSql();
  const [source]=await db<{connectionId:string;externalId:string}[]>`
    select c.connection_id as "connectionId",p.external_id as "externalId" from coast_managed_catalogue(${userId}::uuid) c
    join availability a on a.connection_id=c.connection_id and a.user_id=${userId} and a.media_id=${workId} and a.state='available'
    join provider_items p on p.id=a.provider_item_id and p.instance_id=c.instance_id
    where p.kind in ('book','comic') and coast_managed_observation(a.source,a.verified_at,c.access_after)
      and coast_home_item_allowed(${userId}::uuid,a.connection_id,p.id)
    order by p.id limit 1`;
  if(!source)throw new AppError(404,'This edition is unavailable in your library.');
  return {source:'jellyfin',...source};
}

export async function requireManagedReadingSession(userId:string,id:string) {
  const db=getSql();
  const [source]=await db`select s.id from reading_sessions s
    join coast_managed_catalogue(${userId}::uuid) c on c.connection_id=s.connection_id
    join availability a on a.connection_id=c.connection_id and a.user_id=s.user_id and a.media_id=s.work_id and a.state='available'
    join provider_items p on p.id=a.provider_item_id and p.instance_id=c.instance_id
    where s.id=${id} and s.user_id=${userId} and s.share_id is null and replace(lower(p.external_id),'-','')=replace(lower(s.external_id),'-','')
      and coast_managed_observation(a.source,a.verified_at,c.access_after) and coast_home_item_allowed(${userId}::uuid,a.connection_id,p.id) limit 1`;
  if(!source)throw new AppError(404,'This reading session is no longer available.');
}

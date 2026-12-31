import { wholesOf } from '#lib/server/queries/whole-show.js';
import { homeScreenLimit } from '#lib/server/auth/home-limits.server.js';
import type {PersonDetails} from '#lib/media/details.js';
import {getSql} from '#lib/server/db/index.js';
import {trackReadQuery} from '#lib/server/db/read-cancellation.js';
import {getFeatureConfig} from '#lib/server/features.js';

type Filter = {ids?:readonly string[]; names?:readonly string[]};

const personId = /^[1-9]\d{0,14}$/;

/** A screen identity always comes from a typed TMDB credit. The database keeps
 * every credit of a movie or show in one list, written along with the metadata
 * and taste features it comes from, so no lookup has to unpack them again. Answers and searches only know who played
 * in it, directed it or created it, and not the rest of the crew. */
export function screenCredits({ids = [], names = []}: Filter) {
  const sql = getSql();
  return sql`
    select c.work_id, c.person_id::text as id, c.name, c.role, c.portrait, m.title
    from screen_credits c join media m on m.id=c.work_id and not m.catalogue_excluded
    where c.role<>'Crew' and (c.person_id=any(${sql.array(ids.filter(id => personId.test(id)),'BIGINT')}::bigint[])
      or lower(c.name)=any(${sql.array([...names],'TEXT')}::text[]))`;
}

/** A restricted viewer only sees credits on visible works. This also lets
 * an ordinary viewer open a saved actor while TMDB is offline. Never fetch a
 * remote biography or import a filmography on behalf of a home profile. */
export async function localPerson(userId:string, id:number):Promise<PersonDetails | undefined> {
  const sql = getSql();
  const rows = await trackReadQuery(() => sql<{
    name:string; portrait:string|null; role:string;
    work:string; kind:'movie'|'show'; title:string; released:string|null; genres:string[];
  }[]>`select distinct c.name, c.portrait, c.role, m.id as work, m.kind, m.title,
       m.release_date::text as released, m.genres
     from (${screenCredits({ids:[String(id)]})}) c join media m on m.id=c.work_id
     where coast_home_may_see(${userId},m.id)
     order by released desc nulls last, work, role, name`);
  if (!rows.length) return;
  const credits:PersonDetails['credits'] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const key = row.work + ':' + row.role;
    if (seen.has(key)) continue;
    seen.add(key);
    credits.push({
      role:row.role, department:row.role === 'Actor' ? 'acting' : 'crew', popularity:0,
      metadata:{provider:'coast', externalId:row.work, kind:row.kind, title:row.title,
        releaseDate:row.released ?? undefined, genres:row.genres},
    });
  }
  return {id, name:rows[0].name, portrait:rows.find(row => row.portrait)?.portrait ?? undefined,
    biography:'', credits};
}

type LocalPerson = {id:string; name:string; portrait:string|null; work:string; title:string; here:boolean; many:number};

/** The people Coast knows by part of their name, or the ones the sample names
 * most. A rated title counts for more. Membership, access and rank are worked
 * out per request, and only for the people who match. */
export async function localPeople(userId:string, options:{text?:string; sample?:string[]; limit:number}) {
  const config = await getFeatureConfig(userId);
  if (!config.features.screen) return [];
  const {text, sample, limit} = options;
  const sql = getSql();
  const part = text && '%' + text.replace(/[\\%_]/g, '\\$&') + '%';
  return Array.from(await trackReadQuery(() => sql<LocalPerson[]>`
    with found as materialized (
      select c.person_id, c.work_id, (array_agg(c.name order by (c.portrait is null), c.role, c.name))[1] as name, max(c.portrait) as portrait
      from screen_credits c where c.role<>'Crew' and ${part ? sql`lower(c.name) like ${part}` : sql`true`}
        ${sample ? sql`and c.work_id=any(${sql.array(sample,'UUID')}::uuid[])` : sql``}
      group by c.person_id, c.work_id
    ), mine as materialized (
      select distinct whole.id from availability a
      join provider_connections pc on pc.id=a.connection_id and pc.user_id=a.user_id and pc.status='connected'
      join provider_instances pi on pi.id=pc.instance_id and pi.enabled
      ${sql.unsafe(wholesOf('a'))} where a.user_id=${userId} and a.state='available'
    ), titles as materialized (
      select m.id, m.title, r.media_id is not null as rated, mine.id is not null as here
      from (select distinct work_id from found) named join media m on m.id=named.work_id and not m.catalogue_excluded
      left join mine on mine.id=m.id left join ratings r on r.user_id=${userId} and r.media_id=m.id
      where true ${config.homeOwnerId ? sql`and ${homeScreenLimit(userId, sql`m.id`)}` : sql``}
    ), people as (
      select f.person_id, (array_agg(f.name order by t.here desc, t.id))[1] as name,
        (array_agg(f.portrait order by t.here desc, t.id) filter (where f.portrait is not null))[1] as portrait,
        (array_agg(t.id order by t.here desc, t.id))[1] as work, (array_agg(t.title order by t.here desc, t.id))[1] as title,
        bool_or(t.here) as here, sum(case when t.rated then 5 else 1 end)::int as many
      from found f join titles t on t.id=f.work_id group by f.person_id
    )
    select person_id::text as id, name, portrait, work, title, here, many from people
    order by ${text ? sql`here desc, case when lower(name)=${text} then 0 when starts_with(lower(name),${text}) then 1 else 2 end,` : sql``}
      many desc, lower(name), person_id limit ${limit}`));
}

type Credit = {id:string; name:string; maker:boolean; visible:boolean; title:string|null};
/** Count namesakes before applying home limits. Hiding one of two people
 * must never turn an ambiguous old name into a confident ID. */
export async function knownPeople(userId: string, filter: Filter) {
  const config = await getFeatureConfig(userId);
  if (!config.features.screen) return [];
  const sql = getSql();
  return trackReadQuery(() => sql<Credit[]>`
    select id, name, bool_or(role in ('Director','Creator')) as maker, bool_or(allowed) as visible,
      min(title) filter(where allowed) as title
    from (
      select credits.*, ${config.homeOwnerId ? homeScreenLimit(userId, sql`credits.work_id`) : sql`true`} as allowed
      from (${screenCredits(filter)}) credits
    ) listed group by id, name order by id, name`);
}

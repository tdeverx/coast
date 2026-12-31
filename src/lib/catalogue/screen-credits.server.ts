import { homeScreenLimit } from '#lib/server/auth/home-limits.server.js';
import {BoundedStore} from '#lib/social/taste-store.js';
import type {CatalogueFacts, CastMember} from '#lib/providers/contracts.js';
import type {TasteFeature} from '#lib/social/taste-profile.js';
import type {PersonDetails} from '#lib/media/details.js';
import {getSql} from '#lib/server/db/index.js';
import {trackReadQuery} from '#lib/server/db/read-cancellation.js';
import {getFeatureConfig} from '#lib/server/features.js';

type Filter = {ids?:readonly string[]; names?:readonly string[]};

/** A screen identity always comes from a typed TMDB credit. Older titles may
 * only have their display cast and crew in the snapshot. ID lookups can use
 * the work_features GIN index without unpacking every cast in the catalogue. */
export function screenCredits({ids = [], names = []}: Filter) {
  const sql = getSql();
  const probes = ids.flatMap(id => [{cast:[{id:'tmdb:' + id}]}, {directors:[{id:'tmdb:' + id}]}]);
  const byId = ids.length && !names.length;
  return sql`
    select c.work_id, c.id, c.name, c.role, c.portrait, m.title from (
      select f.work_id, substring(p->>'id' from 6) as id, btrim(p->>'name') as name,
        case when d.kind='cast' then 'Actor' else 'Director' end as role, null::text as portrait
      from work_features f
      cross join lateral (values ('cast'), ('directors')) d(kind)
      cross join lateral jsonb_array_elements(nullif(f.features->d.kind, 'null'::jsonb)) p
      where f.provider='tmdb' and p->>'id' like 'tmdb:%'
        ${byId ? sql`and f.work_id in (select x.work_id from jsonb_array_elements(${JSON.stringify(probes)}::text::jsonb) probe
          join work_features x on x.features @> probe where x.provider='tmdb')` : sql``}
      union all
      select s.media_id, p->>'id', btrim(p->>'name'), coalesce(p->>'role', 'Actor'), p->>'portrait'
      from metadata_snapshots s
      cross join lateral jsonb_array_elements(
        coalesce(nullif(s.raw->'facts'->'credits','null'::jsonb),'[]'::jsonb)
        || coalesce(nullif(s.raw->'cast','null'::jsonb),'[]'::jsonb)) p
      where s.provider='tmdb' and (p->>'role' is null or p->>'role' in ('Director','Creator'))
    ) c join media m on m.id=c.work_id and m.kind in ('movie','show') and not m.catalogue_excluded
    where c.name<>'' and c.id ~ '^[1-9][0-9]{0,14}$'
      and (c.id=any(${sql.array([...ids],'TEXT')}::text[]) or lower(c.name)=any(${sql.array([...names],'TEXT')}::text[]))`;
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

type CreditRow = {
  work:string; title:string; here:boolean; rated:boolean; revision:string;
};
type One = {id:string; name:string; portrait:string|null};
/** What someone did in a title. One person can have done several of them. `other`: made it without having directed or created it. */
export const DID = {cast:1, maker:2, other:4} as const;
type DirectoryEntry = {revision:string; ids:Float64Array; /** For each of `ids`, see `DID`. */ did:Uint8Array; names:string; photos:Map<number,string>; bytes:number};
type LocalPerson = One & {work:string; title:string; here:boolean; many:number};
const directory = new BoundedStore<DirectoryEntry>(64*1024*1024, 10*60_000);

/** The directory stores catalogue data only. Membership, access and rank are
 * recomputed per request. Keep names in one searchable string per title, so
 * typing another letter does not expand whole casts into individual options. */
export async function readCredits(rows:readonly Pick<CreditRow,'work'|'revision'>[]) {
  const sql = getSql();
  const entries = new Map<string,DirectoryEntry>();
  const missing = new Map<string,string>();
  for (const {work,revision} of rows) {
    const cached = directory.get(work);
    if (cached && cached.revision === revision) entries.set(work,cached);
    else missing.set(work, revision);
  }
  if (missing.size) {
    const people = await trackReadQuery(() => sql<{
      work:string; actors:TasteFeature[]|null; directors:TasteFeature[]|null;
      crew:CatalogueFacts['credits']; cast:CastMember[]|null;
    }[]>`select m.id as work, f.features->'cast' as actors, f.features->'directors' as directors,
        s.raw->'facts'->'credits' as crew, s.raw->'cast' as cast
      from media m left join work_features f on f.work_id=m.id and f.provider='tmdb'
      left join lateral (select raw from metadata_snapshots where media_id=m.id and provider='tmdb'
        and raw ?| array['facts','cast'] order by updated_at desc,id limit 1) s on true
      where m.id=any(${sql.array([...missing.keys()],'UUID')}::uuid[])`);
    for (const row of people) {
      const found = new Map<string,One & {did:number}>();
      function add(did:number, id:string, name:string, portrait:string|null = null) {
        if (!/^[1-9]\d{0,14}$/.test(id) || !name?.trim()) return;
        const had = found.get(id);
        if (had) had.did |= did;
        else found.set(id,{id, name:name.trim(), portrait, did});
      }
      for (const p of row.cast ?? []) add(DID.cast, String(p.id), p.name, p.portrait ?? null);
      for (const p of row.crew ?? []) add(p.role === 'Director' || p.role === 'Creator' ? DID.maker : DID.other, p.id, p.name);
      for (const [did,list] of [[DID.maker,row.directors],[DID.cast,row.actors]] as const) {
        for (const p of list ?? []) if (p.id?.startsWith('tmdb:')) add(did, p.id.slice(5), p.name);
      }
      const people = [...found.values()];
      const ids = Float64Array.from(people, c => Number(c.id));
      const names = people.map(c => c.name.replace(/[\n\r]/g, ' ')).join('\n');
      const photos = new Map<number,string>();
      const did = Uint8Array.from(people, c => c.did);
      let bytes = 360 + names.length * 2 + ids.byteLength + did.byteLength;
      for (const p of people) if (p.portrait) {
        photos.set(Number(p.id), p.portrait);
        bytes += 80 + p.portrait.length * 2;
      }
      const entry = {revision:missing.get(row.work)!, ids, did, names, photos, bytes};
      directory.set(row.work,entry);
      entries.set(row.work,entry);
    }
  }
  return entries;
}

export async function localPeople(userId:string, options:{text?:string; sample?:string[]; limit:number}) {
  const config = await getFeatureConfig(userId);
  if (!config.features.screen) return [];
  const {text, sample, limit} = options;
  const sql = getSql();
  const titles = await trackReadQuery(() => sql<CreditRow[]>`
    select m.id as work, m.title, mine.id is not null as here, r.media_id is not null as rated,
      coalesce((select revision::text from content_revisions where scope='global' and domain='tracking'),'0') as revision
    from media m left join (
      select distinct coalesce(e.show_id,a.media_id) as id from availability a
      join provider_connections pc on pc.id=a.connection_id and pc.user_id=a.user_id and pc.status='connected'
      join provider_instances pi on pi.id=pc.instance_id and pi.enabled
      left join show_episodes e on e.media_id=a.media_id where a.user_id=${userId} and a.state='available'
    ) mine on mine.id=m.id
    left join ratings r on r.user_id=${userId} and r.media_id=m.id
    where m.kind in ('movie','show') and not m.catalogue_excluded
    ${sample ? sql`and m.id=any(${sql.array(sample,'UUID')}::uuid[])` : sql``}
    ${config.homeOwnerId ? sql`and ${homeScreenLimit(userId, sql`m.id`)}` : sql``}
    order by here desc, m.id`);
  const counts = new Map<number,number>();
  const best = new Map<number,LocalPerson>();
  const rank = (one:LocalPerson) => !text ? 0 : one.name.toLowerCase() === text ? 3 : one.name.toLowerCase().startsWith(text) ? 2 : 1;
  const order = (a:LocalPerson, b:LocalPerson) => (text ? Number(b.here)-Number(a.here) || rank(b)-rank(a) : 0)
    || b.many-a.many || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  let last:LocalPerson | undefined;
  // One numeric counter per performer. Keep title and portrait data only
  // for the few people who can make it onto this page.
  for (let start=0; start<titles.length; start+=300) {
    const batch = titles.slice(start,start+300);
    const entries = await readCredits(batch);
    for (const {work,title,here,rated} of batch) {
      const entry = entries.get(work);
      if (!entry || text && !entry.names.toLowerCase().includes(text)) continue;
      const people = entry.names.split('\n');
      for (const [index,id] of entry.ids.entries()) {
        // Answers and searches only know who played in it, directed it or created it.
        if (entry.did[index] === DID.other) continue;
        const name = people[index];
        if (text && !name.toLowerCase().includes(text)) continue;
        const many = (counts.get(id) ?? 0) + (rated ? 5 : 1);
        counts.set(id,many);
        const old = best.get(id);
        if (old) {
          old.many = many;
          old.portrait ??= entry.photos.get(id) ?? null;
          if (old !== last) continue;
        } else {
          if (!text && last && many < last.many) continue;
          const option = {id:String(id),name,portrait:entry.photos.get(id) ?? null,work,title,here,many};
          if (last && order(last,option) <= 0) continue;
          if (last) best.delete(Number(last.id));
          best.set(id,option);
        }
        if (best.size === limit) last = [...best.values()].sort(order).at(-1);
      }
    }
  }
  return [...best.values()].sort(order);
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

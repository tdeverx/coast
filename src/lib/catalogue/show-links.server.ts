// TMDB sometimes keeps a season as a show of its own. A link says which season of which show it also is.
// Episodes, files and history stay with the show TMDB gives them to. `show_episodes` and `show_seasons` read them as part of both.
import { and, eq, ne, or, sql, TransactionRollbackError, type SQL } from 'drizzle-orm';
import { getDb } from '#lib/server/db/index.js';
import { externalIds, showLinks, type ShowLinkShown } from '#lib/server/db/schema.js';
import type { TmdbAdapter } from '#lib/providers/tmdb/adapter.server.js';
import type { Metadata } from '#lib/providers/contracts.js';
import { ProviderHttpError } from '#lib/server/security/provider-fetch.js';
import { providerCache } from '#lib/server/utils/provider-cache.js';
import { linkedTrakt } from '#lib/sync/trakt-identity.server.js';
import { catalogueDetails, importTmdbTitle, loadSeries, type CatalogueTransaction } from './service.server.js';

export type Place = { showId: string; tmdbId: string; seasonNumber: number };
/** An episode of the season as the library has it. */
export type Sibling = { number: number; imdb?: string; tvdb?: string; aired?: string };
const missingIsNull = <T>(load: Promise<T>) => load.catch(error => {
  if (error instanceof ProviderHttpError && [404, 410].includes(error.status)) return null;
  throw error;
});

/** Where the episodes of this season really are, when a link says they are with another show. */
export async function linkedPlace(showId: string, seasonNumber: number | undefined): Promise<Place | undefined> {
  if (!seasonNumber || seasonNumber < 1) return;
  const [place] = await getDb().select({ showId: showLinks.partId, seasonNumber: showLinks.partSeason, tmdbId: externalIds.externalId })
    .from(showLinks).innerJoin(externalIds, and(eq(externalIds.mediaId, showLinks.partId), eq(externalIds.provider, 'tmdb'), eq(externalIds.mediaKind, 'show')))
    .where(and(eq(showLinks.rootId, showId), eq(showLinks.seasonNumber, seasonNumber), eq(showLinks.state, 'linked'),
      sql`not exists (select 1 from filled_seasons own where own.show_id=${showLinks.rootId} and own.season_number=${showLinks.seasonNumber})`)).limit(1);
  return place;
}

/** This show and the one it is a season of, for whoever follows that one: its new episodes are news to them too. Not once they dropped it. */
export const followedAs = (show: SQL, user: SQL | string) => sql`(select ${show} union all select l.root_id from show_links l where l.part_id=${show} and l.state='linked' and l.shown<>'own'
  and not exists(select 1 from tracking_state gone where gone.user_id=${user} and gone.media_id=l.root_id and gone.dropped))`;
/** The same the other way round, for a query over many shows: these, and those that are a season of one of them. `shows` has no brackets of its own. */
export const followedFrom = (shows: SQL, user: SQL | string) => sql`(${shows} union all select l.part_id from show_links l where l.root_id in (${shows}) and l.state='linked' and l.shown<>'own'
  and not exists(select 1 from tracking_state gone where gone.user_id=${user} and gone.media_id=l.root_id and gone.dropped))`;

const day = (value?: string) => value ? Date.parse(value.slice(0, 10)) / 86_400_000 : NaN;
/** Every known date of the library's episodes is the date TMDB has for that number, give or take a time zone. */
function sameDates(season: Metadata, library: readonly Sibling[]) {
  const dated = library.filter(({ aired }) => Number.isFinite(day(aired)));
  return dated.length > 1 && dated.every(({ number, aired }) => {
    const slot = season.children?.find(({ episodeNumber }) => episodeNumber === number);
    return Math.abs(day(slot?.releaseDate) - day(aired)) <= 1;
  });
}

/** Looks for the show TMDB keeps this season as. `certain`: every ID the library has for its episodes is an episode of that one season, at the same number. */
async function findPart(adapter: TmdbAdapter, root: Place, library: readonly Sibling[], title?: string) {
  const claims: { number: number; id: string; show: string }[] = [];
  let asked = 0;
  for (const { number, ...ids } of library) {
    // A few without an answer are enough to go by the dates. Once one says something, all have to agree.
    if (asked >= 6 && !claims.length) break;
    for (const source of ['tvdb', 'imdb'] as const) {
      const id = ids[source];
      if (!id || !(source === 'imdb' ? /^tt\d+$/ : /^\d+$/).test(id)) continue;
      asked++;
      const found = (await missingIsNull(adapter.findExternalId(source, id, 'episode'))) ?? [];
      // One ID that TMDB gives to several episodes says nothing.
      if (found.length === 1 && found[0]!.showId) claims.push({ number, id: found[0]!.id, show: found[0]!.showId });
    }
  }
  const owners = new Set(claims.map(({ show }) => show));
  if (owners.size > 1 || owners.has(root.tmdbId)) return;
  const [owner] = owners;
  if (owner) {
    const show = await missingIsNull(catalogueDetails(adapter, 'show', owner));
    if (!show || show.externalId !== owner) return;
    const guide = await loadSeries(adapter, show);
    const season = guide.find(({ seasonNumber, children }) => !!seasonNumber && claims.every(({ number, id }) =>
      children?.some(slot => slot.externalId === id && slot.episodeNumber === number)));
    if (season) return { show, guide, season: season.seasonNumber!, certain: true, reason: 'episode-ids' };
    return;
  }
  // Without a word from the IDs it is only a guess, from the shared series ID or the season's own name.
  if (library.filter(({ aired }) => Number.isFinite(day(aired))).length < 2) return;
  const candidates = new Set<string>();
  const series = (await getDb().select({ id: externalIds.externalId }).from(externalIds).where(and(
    eq(externalIds.mediaId, root.showId), eq(externalIds.provider, 'tvdb'), eq(externalIds.mediaKind, 'show'))).limit(1))[0]?.id;
  if (series && /^\d+$/.test(series))
    for (const { id } of (await missingIsNull(adapter.findExternalId('tvdb', series, 'show'))) ?? []) candidates.add(id);
  const first = Math.min(...library.flatMap(({ aired }) => Number.isFinite(day(aired)) ? [day(aired)] : []));
  if (title && !/^(season|series|staffel|saison|temporada|stagione)?\s*\d+$/i.test(title.trim()))
    for (const found of await adapter.search(title))
      if (found.kind === 'show' && Math.abs(day(found.releaseDate) - first) <= 31) candidates.add(found.externalId);
  candidates.delete(root.tmdbId);
  for (const id of [...candidates].slice(0, 3)) {
    const show = await missingIsNull(catalogueDetails(adapter, 'show', id));
    if (!show || show.externalId !== id) continue;
    const guide = await loadSeries(adapter, show);
    const season = guide.find(season => !!season.seasonNumber && sameDates(season, library));
    if (season) return { show, guide, season: season.seasonNumber!, certain: false, reason: 'dates' };
  }
}

// A gap that led nowhere isn't looked up again on every scan. New episodes make it a new question.
const nowhere = providerCache<boolean>(512, 6 * 60 * 60_000);

/** A season the library has and TMDB doesn't. Links it when that is certain, and keeps it as a suggestion when it is only likely. */
export async function discoverLink(adapter: TmdbAdapter, root: Place, library: readonly Sibling[], title?: string): Promise<Place | undefined> {
  if (root.seasonNumber < 1 || !library.length) return;
  const [settled] = await getDb().select({ id: showLinks.id }).from(showLinks).where(and(eq(showLinks.state, 'linked'), or(
    and(eq(showLinks.rootId, root.showId), eq(showLinks.seasonNumber, root.seasonNumber)), eq(showLinks.partId, root.showId)))).limit(1);
  // One that is empty, or hidden because TMDB doesn't have it, is no season of its own.
  const [own] = await getDb().execute(sql`select 1 from filled_seasons where show_id=${root.showId}::uuid and season_number=${root.seasonNumber} limit 1`);
  if (settled || own) return;
  const question = JSON.stringify([root, library, title]);
  if (adapter.cacheScope && nowhere.peek(question)) return;
  const found = await findPart(adapter, root, library, title);
  if (!found) {
    nowhere.store(question, true);
    return;
  }
  const part = await importTmdbTitle(adapter, 'show', found.show.externalId, { includeRecommendations: false }, found.show, found.guide);
  if (part.id === root.showId) return;
  return getDb().transaction(async tx => {
    const saved = await saveLink(tx, { rootId: root.showId, seasonNumber: root.seasonNumber, partId: part.id, partSeason: found.season },
      found.certain ? 'linked' : 'suggested', 'coast', found.reason);
    return saved && found.certain ? { showId: part.id, tmdbId: found.show.externalId, seasonNumber: found.season } : undefined;
  });
}

type Pair = { rootId: string; seasonNumber: number; partId: string; partSeason: number };
/** False when it can't be: the season is taken, one of the two is already the other kind, or an admin removed this very link. */
export async function saveLink(tx: CatalogueTransaction, pair: Pair, state: 'linked' | 'suggested', madeBy: 'coast' | 'admin', reason: string, shown?: ShowLinkShown) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('show-links',0))`);
  const pairIs = and(eq(showLinks.rootId, pair.rootId), eq(showLinks.seasonNumber, pair.seasonNumber), eq(showLinks.partId, pair.partId), eq(showLinks.partSeason, pair.partSeason));
  const [known] = await tx.select().from(showLinks).where(pairIs);
  if (madeBy === 'coast' && known && (known.state !== 'suggested' || state === 'suggested')) return known.state === 'linked';
  // A show is either the root or a part. Chains would leave no single place for an episode.
  const [clash] = await tx.select({ id: showLinks.id }).from(showLinks).where(and(eq(showLinks.state, 'linked'), known ? ne(showLinks.id, known.id) : undefined, or(
    and(eq(showLinks.rootId, pair.rootId), eq(showLinks.seasonNumber, pair.seasonNumber)),
    and(eq(showLinks.partId, pair.partId), eq(showLinks.partSeason, pair.partSeason)),
    eq(showLinks.partId, pair.rootId), eq(showLinks.rootId, pair.partId),
    // One show can be several seasons, but only of one root.
    and(eq(showLinks.partId, pair.partId), ne(showLinks.rootId, pair.rootId))))).limit(1);
  if (clash) return false;
  await tx.insert(showLinks).values({ ...pair, state, madeBy, reason, ...(shown ? { shown } : {}) }).onConflictDoUpdate({
    target: [showLinks.rootId, showLinks.seasonNumber, showLinks.partId, showLinks.partSeason],
    set: { state, madeBy, reason, ...(shown ? { shown } : {}), updatedAt: new Date() },
  });
  if (state === 'linked') {
    // The other guesses for this season are answered.
    await tx.delete(showLinks).where(and(eq(showLinks.state, 'suggested'), or(and(eq(showLinks.rootId, pair.rootId), eq(showLinks.seasonNumber, pair.seasonNumber)),
      and(eq(showLinks.partId, pair.partId), eq(showLinks.partSeason, pair.partSeason)))));
    // An ID TMDB gives both of them is the series', so it goes with the root. The part keeps those of its own.
    await tx.execute(sql`update external_ids x set media_id=${pair.rootId} from metadata_snapshots m where x.media_id=${pair.partId} and x.media_kind='show' and x.provider in ('tvdb','imdb')
      and m.media_id=${pair.rootId} and m.provider='tmdb' and m.instance_id is null and m.raw->'externalIds'->>x.provider=x.external_id
      and not exists(select 1 from external_ids own where own.media_id=${pair.rootId} and own.provider=x.provider and own.media_kind='show')`);
    await refreshLinkedTotals(tx, pair.rootId);
  }
  return true;
}

/** What everyone has seen of the root, counted again with the seasons it has now. */
export async function refreshLinkedTotals(tx: CatalogueTransaction, rootId: string) {
  await tx.execute(sql`select id from media where id=${rootId} for no key update`);
  await tx.execute(sql`
    with parts as (
      select e.media_id from show_episodes e join media m on m.id=e.media_id and not m.catalogue_excluded
      where e.show_id=${rootId} and not e.is_special and e.season_number>0
    ), people as (
      select user_id from tracking_state where media_id=${rootId}
      union select t.user_id from tracking_state t join parts p on p.media_id=t.media_id where t.watched
    ), totals as (
      select people.user_id,(select count(*) from parts) as total,count(t.media_id) filter(where t.watched) as completed,max(t.last_watched_at) as latest
      from people left join tracking_state t on t.user_id=people.user_id and t.media_id in (select media_id from parts) group by people.user_id
    )
    insert into tracking_state(user_id,media_id,total_episodes,completed_episodes,watched,last_watched_at)
      select user_id,${rootId}::uuid,total,completed,total>0 and total=completed,latest from totals
    on conflict(user_id,media_id) do update set total_episodes=excluded.total_episodes,completed_episodes=excluded.completed_episodes,
      watched=excluded.watched,updated_at=now()
      where (tracking_state.total_episodes,tracking_state.completed_episodes,tracking_state.watched)
        is distinct from (excluded.total_episodes,excluded.completed_episodes,excluded.watched)`);
}

/** A season of the root that is another show's, for whoever has to go to that show for it. */
export type LinkedSeason = { number: number; partId: string; partSeason: number };
export async function linkedSeasons(rootId: string): Promise<LinkedSeason[]> {
  const rows = await getDb().execute<{ number: number; partId: string; partSeason: number }>(sql`select s.season_number as number,l.part_id as "partId",l.part_season as "partSeason" from show_seasons s
    join show_links l on l.root_id=s.show_id and l.season_number=s.season_number and l.part_id=s.home_id and l.state='linked'
    where s.show_id=${rootId}::uuid and s.home_id<>s.show_id order by s.season_number`);
  return rows.map(row => ({ number: row.number, partId: row.partId, partSeason: row.partSeason }));
}
/** The seasons of a request `r` under the numbers the root has for them. */
export const rootSeasons = (db: Bun.SQL, root: Bun.SQL.Query<unknown>) => db`case when r.media_id = ${root} then r.seasons else array(select l.season_number from show_links l
  where l.root_id = ${root} and l.part_id = r.media_id and l.part_season = any(r.seasons) and l.state = 'linked') end`;

/** The seasons of a show that is also a season of another one, that are in someone's library with every episode that is out. Seerr can't know:
 * the files lie with the other show. `sharp`: in 4K. */
export async function heldSeasons(userId: string, showId: string) {
  return Array.from(await getDb().execute<{ number: number; sharp: boolean }>(sql`select e.season_number as number,bool_and(coalesce(has.sharp,false)) as sharp
    from show_links l join episodes e on e.show_id=l.part_id and e.season_number=l.part_season join media m on m.id=e.media_id and not m.catalogue_excluded
    left join lateral (select coalesce(bool_or(a.width>=3800),false) as sharp from availability a
      join provider_connections c on c.id=a.connection_id and c.user_id=a.user_id and c.status='connected' join provider_instances i on i.id=c.instance_id and i.enabled
      where a.media_id=e.media_id and a.user_id=${userId}::uuid and a.state='available' having count(*)>0) has on true
    where l.part_id=${showId}::uuid and l.state='linked' and m.release_date<=current_date
    group by e.season_number having bool_and(has is not null)`));
}

/** Two shows TMDB gives the same series ID are one series elsewhere, so the later one is likely a season of the first. A show that tells a new
 * story every season is certain: each of them has a single season and a date of its own. Everything else is for an admin to say.
 * `told`: the ID comes from TMDB or Trakt, not only from the files of a library. */
export async function linkSameSeries(showId: string, series: string | undefined, told = true) {
  if (!series || !/^\d+$/.test(series)) return;
  const [owner] = await getDb().select({ id: externalIds.mediaId }).from(externalIds)
    .where(and(eq(externalIds.provider, 'tvdb'), eq(externalIds.externalId, series), eq(externalIds.mediaKind, 'show'))).limit(1);
  if (!owner || owner.id === showId) return;
  await getDb().transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('show-links',0))`);
    const known = await tx.execute<{ root: string; part: string; state: string; madeBy: string; reason: string }>(sql`
      with near as (select root_id as root from show_links where ${owner.id}::uuid in (root_id,part_id) and state<>'removed')
      select root_id as root,part_id as part,state,made_by as "madeBy",reason from show_links
      where root_id in (select root from near) or part_id=${showId}::uuid or root_id=${showId}::uuid or ${owner.id}::uuid in (root_id,part_id)`);
    const linked = known.filter(link => link.state === 'linked');
    const members = new Set([owner.id, showId, ...linked.flatMap(link => [link.root, link.part])]);
    // Said already, one way or the other.
    if (known.some(link => (link.root === showId || link.part === showId) && members.has(link.root) && members.has(link.part))) return;
    const stories = await tx.execute<{ id: string; date: string | null; numbers: number[] }>(sql`select m.id,m.release_date::text as date,
      array(select season_number from seasons where show_id=m.id and season_number>0 order by season_number) as numbers
      from media m where m.id in (${sql.join([...members].map(id => sql`${id}::uuid`), sql`,`)}) and not m.catalogue_excluded order by m.release_date,m.id`);
    const itself = stories.find(({ id }) => id === showId), dates = stories.map(({ date }) => date);
    if (stories.length !== members.size || !itself?.numbers.length || dates.includes(null)) return;
    const anew = stories.length <= 12 && new Set(dates).size === dates.length && stories.every(({ numbers }) => numbers.length === 1 && numbers[0] === 1);
    const [first] = stories as [typeof itself];
    if (told && anew && !known.some(link => link.madeBy === 'admin' || link.state === 'removed' || link.reason !== 'series')) {
      // In the order they came out. An earlier one that turns up later moves the others on.
      const formerly = new Set(linked.map(link => link.root));
      for (const root of formerly) await tx.delete(showLinks).where(and(eq(showLinks.rootId, root), eq(showLinks.reason, 'series')));
      for (const [index, story] of stories.entries())
        if (index) await saveLink(tx, { rootId: first.id, seasonNumber: index + 1, partId: story.id, partSeason: 1 }, 'linked', 'coast', 'series');
      for (const root of formerly) if (root !== first.id) await refreshLinkedTotals(tx, root);
      return;
    }
    const rootId = linked[0]?.root ?? first.id, partId = rootId === showId ? owner.id : showId;
    const root = stories.find(({ id }) => id === rootId)!, part = stories.find(({ id }) => id === partId)!;
    const taken = await tx.execute<{ last: number }>(sql`select coalesce(max(season_number),0)::int as last from (
      select season_number from filled_seasons where show_id=${rootId}::uuid union all select season_number from show_links where root_id=${rootId}::uuid and state<>'removed') numbers`);
    if (!root.numbers.length || part.numbers.length > 12) return;
    for (const [index, partSeason] of part.numbers.entries())
      await saveLink(tx, { rootId, seasonNumber: taken[0]!.last + index + 1, partId, partSeason }, 'suggested', 'coast', 'series');
  });
}

/** The shows of a library that share their series with another one, for what was there before links were. Asked after each full scan. */
export async function linkLibrarySeries(instanceId: string) {
  const pairs = await getDb().execute<{ id: string; series: string; told: boolean }>(sql`
    select p.media_id as id,coalesce(m.raw->'externalIds'->>'tvdb',p.snapshot->'externalIds'->>'tvdb') as series,bool_or(m.raw->'externalIds'->>'tvdb' is not null) as told
    from provider_items p left join metadata_snapshots m on m.media_id=p.media_id and m.provider='tmdb' and m.instance_id is null
    join external_ids owner on owner.provider='tvdb' and owner.media_kind='show' and owner.media_id<>p.media_id
      and owner.external_id=coalesce(m.raw->'externalIds'->>'tvdb',p.snapshot->'externalIds'->>'tvdb')
    where p.instance_id=${instanceId}::uuid and p.kind='show' and not exists(select 1 from show_links l where l.part_id=p.media_id or l.root_id=p.media_id and l.part_id=owner.media_id)
    group by 1,2 order by 1 limit 500`);
  for (const { id, series, told } of pairs) await linkSameSeries(id, series, told);
}

/** A link an admin made, changed or took away. `false` when the season is taken or one of the two is already the other kind. */
export async function decideLink(pair: Pair, shown: ShowLinkShown, former?: string) {
  return getDb().transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('show-links',0))`);
    const [before] = former ? await tx.select().from(showLinks).where(eq(showLinks.id, former)) : [];
    const moved = !!before && (before.rootId !== pair.rootId || before.seasonNumber !== pair.seasonNumber || before.partId !== pair.partId || before.partSeason !== pair.partSeason);
    if (before && moved) await parted(tx, before);
    if (!await saveLink(tx, pair, 'linked', 'admin', before && !moved ? before.reason : 'admin', shown)) return tx.rollback();
    await tellAgain(tx, pair);
    return true;
  }).catch(error => {
    if (error instanceof TransactionRollbackError) return false;
    throw error;
  });
}
/** Stays taken away: neither a scan nor TMDB brings it back. */
export async function removeLink(id: string) {
  return getDb().transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended('show-links',0))`);
    const [link] = await tx.select().from(showLinks).where(and(eq(showLinks.id, id), ne(showLinks.state, 'removed')));
    if (!link) return;
    await parted(tx, link);
    return link;
  });
}
async function parted(tx: CatalogueTransaction, link: typeof showLinks.$inferSelect) {
  await tx.update(showLinks).set({ state: 'removed', madeBy: 'admin', updatedAt: new Date() }).where(eq(showLinks.id, link.id));
  if (link.state !== 'linked') return;
  await refreshLinkedTotals(tx, link.rootId);
  // What Jellyfin has under the root, and Trakt's numbers there, belong to nothing now. The next scan says so.
  await tx.execute(sql`update provider_items p set snapshot=p.snapshot-'catalogueMatch' from provider_items show
    where show.media_id=${link.rootId} and show.kind='show' and p.instance_id=show.instance_id and p.kind in ('season','episode')
      and p.media_id in (select media_id from seasons where show_id=${link.partId} and season_number=${link.partSeason}
        union all select media_id from episodes where show_id=${link.partId} and season_number=${link.partSeason})
      and left(p.snapshot->>'catalogueMatch',1)='[' and (p.snapshot->>'catalogueMatch')::jsonb->>1=show.external_id`);
  await tx.execute(sql`delete from external_ids x where x.provider=${linkedTrakt} and x.media_id in (
    select media_id from seasons where show_id=${link.partId} and season_number=${link.partSeason}
    union all select media_id from episodes where show_id=${link.partId} and season_number=${link.partSeason})`);
}
/** What Trakt has of this season was left out before. Its next sync reads it again. */
async function tellAgain(tx: CatalogueTransaction, { rootId, seasonNumber }: Pair) {
  const missed = await tx.execute(sql`delete from trakt_catalogue_issues i using media m where m.id=${rootId} and i.show_title in (m.title,m.original_title)
    and i.season_number=${seasonNumber} returning 1`);
  if (missed.length) await tx.execute(sql`delete from sync_checkpoints where kind like 'trakt-read-v1:%'`);
}

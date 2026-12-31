// Backstage's side of the shows TMDB splits up: which season is also a show of its own, how that is shown, and what still waits for a word.
// What a link does is in `catalogue/show-links.server.ts`.
import * as v from 'valibot';
import { eq } from 'drizzle-orm';
import { requireAdmin, type SessionUser } from './auth';
import { getDb, getSql } from './db';
import { showLinks, type ShowLinkShown } from './db/schema';
import { AppError } from '#lib/server/security/errors.js';
import { decideLink, removeLink } from '#lib/catalogue/show-links.server.js';
import { importTmdb, searchMedia } from '#lib/catalogue/service.server.js';

export type SplitSide = { id: string; title: string; year: number | null; season: number };
export type SplitShow = { id: string; state: 'linked' | 'suggested'; shown: ShowLinkShown; by: 'coast' | 'admin'; reason: string; root: SplitSide; part: SplitSide;
  episodes: number;
  /** How many seasons TMDB has for the part. With one there is nothing to choose. */
  seasons: number;
  /** The root has a season of this number itself, so that one is shown. */
  taken: boolean };
/** A season of the library that TMDB doesn't have under its show. */
export type LooseSeason = { showId: string; title: string; year: number | null; season: number; episodes: number };

export async function splitShows(actor: SessionUser | null): Promise<{ links: SplitShow[]; loose: LooseSeason[] }> {
  requireAdmin(actor, 'services', 'view');
  const db = getSql();
  const [links, loose] = await Promise.all([
    db<SplitShow[]>`select l.id, l.state, l.shown, l.made_by as by, l.reason,
        jsonb_build_object('id', r.id, 'title', r.title, 'year', r.year, 'season', l.season_number) as root,
        jsonb_build_object('id', p.id, 'title', p.title, 'year', p.year, 'season', l.part_season) as part,
        (select count(*)::int from episodes e where e.show_id = l.part_id and e.season_number = l.part_season) as episodes,
        (select count(*)::int from seasons e where e.show_id = l.part_id and e.season_number > 0) as seasons,
        exists(select 1 from filled_seasons own where own.show_id = l.root_id and own.season_number = l.season_number) as taken
      from show_links l join media r on r.id = l.root_id join media p on p.id = l.part_id
      where l.state <> 'removed' order by lower(r.title), r.id, l.season_number, l.created_at limit 500`,
    db<LooseSeason[]>`select i.show_id as "showId", m.title, m.year, i.season_number as season, count(distinct i.episode_number)::int as episodes
      from jellyfin_catalogue_issues i join media m on m.id = i.show_id
      where i.season_number > 0 and i.reason in ('missing-tmdb-season', 'episode-order')
        and not exists(select 1 from filled_seasons own where own.show_id = i.show_id and own.season_number = i.season_number)
        and not exists(select 1 from show_links l where l.root_id = i.show_id and l.season_number = i.season_number and l.state <> 'removed')
      group by 1, 2, 3, 4 order by lower(m.title), 1, 4 limit 200`,
  ]);
  return { links, loose };
}

export type SplitChoice = { id: string; title: string; year: number | null };
/** Shows by name, also those that aren't in the library. */
export async function splitSearch(actor: SessionUser | null, url: URL): Promise<{ items: SplitChoice[] }> {
  const user = requireAdmin(actor, 'services', 'change');
  const { items } = await searchMedia(user.id, url.searchParams.get('q') ?? '');
  const ids = items.filter(({ kind }) => kind === 'show').slice(0, 12).map(({ id }) => id);
  if (!ids.length) return { items: [] };
  // Each one as itself: a card can stand for the show it is a season of.
  const rows = await getSql()<SplitChoice[]>`select id, title, year from media where id = any(${`{${ids.join(',')}}`}::uuid[])`, byId = new Map(rows.map((row) => [row.id, row]));
  return { items: [...new Set(ids)].flatMap((id) => byId.get(id) ?? []) };
}

export type SplitSeason = { number: number; title: string; episodes: number; date: string | null };
const uuid = v.pipe(v.string(), v.uuid());
/** The seasons TMDB has for a show. One that was only found by name gets them first. */
async function seasonsOf(id: string): Promise<SplitSeason[]> {
  const db = getSql(), read = () => db<SplitSeason[]>`select s.season_number as number, m.title, count(em.id)::int as episodes, coalesce(m.release_date, min(em.release_date))::text as date
    from seasons s join media m on m.id = s.media_id left join episodes e on e.season_id = s.media_id left join media em on em.id = e.media_id and not em.catalogue_excluded
    where s.show_id = ${id}::uuid and s.season_number > 0 group by s.season_number, m.title, m.release_date order by s.season_number`;
  const seasons = await read();
  if (seasons.length) return seasons;
  const [show] = await db<{ tmdb: string }[]>`select external_id as tmdb from external_ids where media_id = ${id}::uuid and provider = 'tmdb' and media_kind = 'show' limit 1`;
  if (!show) return seasons;
  await importTmdb('show', show.tmdb);
  return read();
}
/** One that is empty, or hidden because TMDB doesn't have it, leaves its number free. */
const filled = ({ episodes }: SplitSeason) => episodes > 0;
export async function splitSeasons(actor: SessionUser | null, url: URL): Promise<{ seasons: SplitSeason[] }> {
  requireAdmin(actor, 'services', 'change');
  return { seasons: await seasonsOf(v.parse(uuid, url.searchParams.get('show'))) };
}

const number = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(999)), shown = v.picklist(['both', 'all', 'together', 'own']);
const making = v.object({ rootId: uuid, season: v.optional(number), partId: uuid, partSeason: v.optional(number, 1), shown: v.optional(shown, 'all') });
const taken = 'That can’t be linked. The season is taken, or one of the two is linked another way.';
export async function makeSplit(actor: SessionUser | null, input: unknown) {
  requireAdmin(actor, 'services', 'change');
  const wanted = v.parse(making, input);
  if (wanted.rootId === wanted.partId) throw new AppError(400, 'Choose two different shows.');
  const [root, part] = [(await seasonsOf(wanted.rootId)).filter(filled), await seasonsOf(wanted.partId)];
  if (!part.some(({ number }) => number === wanted.partSeason)) throw new AppError(409, 'TMDB has no such season for that show.');
  const season = wanted.season ?? await place(wanted.rootId, wanted.partId, wanted.partSeason, root, part);
  if (root.some(({ number }) => number === season)) throw new AppError(409, `TMDB has a season ${season} for that show itself.`);
  if (!await decideLink({ rootId: wanted.rootId, seasonNumber: season, partId: wanted.partId, partSeason: wanted.partSeason }, wanted.shown)) throw new AppError(409, taken);
  await scanAgain(actor!.id, [wanted.rootId, wanted.partId]);
}
/** Without a number it comes after the last season that was out before it, or at the end when that place is taken. */
async function place(rootId: string, partId: string, partSeason: number, root: SplitSeason[], part: SplitSeason[]) {
  const links = await getSql()<{ number: number; date: string | null; own: boolean }[]>`select l.season_number as number, m.release_date::text as date, l.part_id = ${partId}::uuid and l.part_season = ${partSeason} as own
    from show_links l join media m on m.id = l.part_id where l.root_id = ${rootId}::uuid and l.state <> 'removed'`;
  const mine = links.find(({ own }) => own);
  if (mine) return mine.number;
  const date = part.find(({ number }) => number === partSeason)?.date, all = [...root, ...links].toSorted((one, other) => one.number - other.number), used = new Set(all.map(({ number }) => number));
  const before = date ? all.filter((one) => one.date && one.date < date).at(-1)?.number : undefined, next = (before ?? 0) + 1;
  return before && !used.has(next) ? next : (all.at(-1)?.number ?? 0) + 1;
}

const changing = v.object({ season: v.optional(number), partSeason: v.optional(number), shown: v.optional(shown) });
export async function changeSplit(actor: SessionUser | null, id: string, input: unknown) {
  requireAdmin(actor, 'services', 'change');
  const wanted = v.parse(changing, input), [link] = await getDb().select().from(showLinks).where(eq(showLinks.id, id));
  if (!link || link.state === 'removed') throw new AppError(404, 'This link is no longer there.');
  const pair = { rootId: link.rootId, seasonNumber: wanted.season ?? link.seasonNumber, partId: link.partId, partSeason: wanted.partSeason ?? link.partSeason };
  if (pair.seasonNumber !== link.seasonNumber && (await seasonsOf(link.rootId)).some((one) => filled(one) && one.number === pair.seasonNumber)) throw new AppError(409, `TMDB has a season ${pair.seasonNumber} for that show itself.`);
  if (pair.partSeason !== link.partSeason && !(await seasonsOf(link.partId)).some(({ number }) => number === pair.partSeason)) throw new AppError(409, 'TMDB has no such season for that show.');
  if (!await decideLink(pair, wanted.shown ?? link.shown, id)) throw new AppError(409, taken);
  // How it is shown moves no files.
  if (link.state !== 'linked' || pair.seasonNumber !== link.seasonNumber || pair.partSeason !== link.partSeason) await scanAgain(actor!.id, [link.rootId, link.partId]);
}
export async function removeSplit(actor: SessionUser | null, id: string) {
  requireAdmin(actor, 'services', 'change');
  const link = await removeLink(id);
  if (link?.state === 'linked') await scanAgain(actor!.id, [link.rootId, link.partId]);
}

/** The files follow with the next look through the library, and then what each person may play of them. */
async function scanAgain(adminId: string, shows: string[]) {
  const { scheduleProviderMaintenance } = await import('#lib/providers/maintenance.server.js');
  const servers = await getSql()<{ id: string }[]>`select distinct i.id from provider_instances i join provider_items p on p.instance_id = i.id
    where i.provider = 'jellyfin' and i.enabled and p.kind = 'show' and p.media_id = any(${`{${shows.join(',')}}`}::uuid[])`;
  for (const { id } of servers) for (const [task, kind] of [['library', 'jellyfin.library'], ['users', 'jellyfin.sync']] as const)
    await scheduleProviderMaintenance({ instanceId: id, force: true, adminId, task, kind });
}

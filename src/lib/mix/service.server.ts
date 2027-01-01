// Someone's own mix: what is in it, what is on and what comes next. Everything in it was seen before, so nothing in here says where they are in a show.
import { and, eq, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { getDb, type Database } from '#lib/server/db/index.js';
import { mixes, mixTitles } from '#lib/server/db/schema.js';
import { requireFeature } from '#lib/server/features.js';
import { mediaViewsForIds } from '#lib/server/queries/media.js';
import { AppError } from '#lib/server/security/errors.js';
import type { MediaView } from '#lib/ui/types.js';
import { most, type Mix, type MixChoices, type Slot } from './model';
import { order } from './order';

/** by hand: how many are known ahead, about an evening */
const AHEAD = 12;
/** In minutes, for what says nothing of how long it is. by hand */
const LENGTH = { movie: 100, episode: 24 };
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
type Store = Transaction | Database;
type Saved = typeof mixes.$inferSelect;
/** What someone can have in theirs of a title: the movie, or the episodes of the seasons they have seen to the end, in order. */
type Kept = { id: string; kind: 'movie' | 'show'; parts: { id: string; minutes: number }[]; minutes: number; seen: boolean; waits?: number };

const uuid = v.pipe(v.string(), v.uuid());
const commandSchema = v.variant('action', [
  v.strictObject({ action: v.literal('add'), workId: uuid }),
  v.strictObject({ action: v.literal('remove'), workId: uuid }),
  v.strictObject({ action: v.literal('shuffle') }),
  v.strictObject({ action: v.literal('often'), often: v.picklist(['never', 'sometimes', 'often']) }),
  v.strictObject({ action: v.literal('tell'), on: v.boolean() }),
]);

/** One of these is a file they can play now. Who only has a library from someone else plays what that gives them today, as playback asks too. */
const plays = (userId: string, id: ReturnType<typeof sql>) => sql`((not coalesce((select access_defaults->>'libraryOnly' = 'true' from users where id = ${userId}), false) or coast_managed_work_visible(${userId}::uuid, ${id})) and exists(select 1 from availability a join provider_connections c on c.id = a.connection_id join provider_instances i on i.id = c.instance_id
  where a.media_id = ${id} and a.user_id = ${userId} and c.user_id = ${userId} and a.state = 'available' and c.status = 'connected' and i.enabled))`;
/** A season is seen to the end once every episode Coast knows of was seen, so one that still airs waits for its last. */
const seasonsOf = (userId: string, shows: ReturnType<typeof sql>) => sql`select e.show_id, e.season_number, bool_and(coalesce(t.watched, false)) as whole
  from show_episodes e join media m on m.id = e.media_id and not m.catalogue_excluded left join tracking_state t on t.user_id = ${userId} and t.media_id = e.media_id
  where e.show_id in (${shows}) and not e.is_special and e.season_number > 0 group by e.show_id, e.season_number`;

/** They have seen the movie, or a season of the show, to the end. */
async function seenTo(db: Store, userId: string, workId: string): Promise<boolean> {
  const [one] = await db.execute<{ seen: boolean }>(sql`select case when m.kind = 'movie' then coalesce(t.watched, false)
      when m.kind = 'show' then exists(select 1 from (${seasonsOf(userId, sql`${workId}::uuid`)}) s where s.whole) else false end as seen
    from media m left join tracking_state t on t.user_id = ${userId} and t.media_id = m.id where m.id = ${workId} and not m.catalogue_excluded`);
  return !!one?.seen;
}

async function keptOf(db: Store, userId: string): Promise<Kept[]> {
  type Row = Omit<Kept, 'waits' | 'parts'> & { waits: number | null; parts: Kept['parts'] | null };
  const rows = [...await db.execute(sql`with mine as (
      select w.work_id as id, w.added_at, m.kind, m.runtime_minutes from mix_titles w join media m on m.id = w.work_id where w.user_id = ${userId} and not m.catalogue_excluded
    ), parts as (${seasonsOf(userId, sql`select id from mine where kind = 'show'`)})
    select mine.id, mine.kind, coalesce(nullif(mine.runtime_minutes, 0), ${LENGTH.movie})::int as minutes,
      mine.kind = 'movie' and ${plays(userId, sql`mine.id`)} as seen,
      (select min(season_number) from parts where show_id = mine.id and not whole) as waits,
      (select jsonb_agg(jsonb_build_object('id', e.media_id, 'minutes', coalesce(nullif(e.runtime_minutes, 0), nullif(m.runtime_minutes, 0), nullif(mine.runtime_minutes, 0), ${LENGTH.episode})) order by e.season_number, e.episode_number, e.media_id)
        from show_episodes e join parts p on p.show_id = e.show_id and p.season_number = e.season_number and p.whole join media m on m.id = e.media_id and not m.catalogue_excluded
        where e.show_id = mine.id and not e.is_special and ${plays(userId, sql`e.media_id`)}) as parts
    from mine order by mine.added_at, mine.id`)] as unknown as Row[];
  return rows.map(({ waits, parts, ...one }) => ({ ...one, parts: parts ?? [], waits: waits ?? undefined }));
}

/** What is on stays as long as it can play. All after it that cannot any more goes, and new ones come in at the end. Says whether anything changed. */
function filled(saved: Saved, kept: Kept[], roll: () => number, again = false): boolean {
  const of = new Map(kept.map((one) => [one.id, one])), place = ({ of: id, part }: Slot) => of.get(id)?.parts.findIndex((one) => one.id === part) ?? -1;
  const can = (slot: Slot) => (slot.part ? place(slot) >= 0 : !!of.get(slot.of)?.seen), was = saved.list, first = was[0];
  const list = (again ? was.slice(0, 1) : was).filter(can);
  if (first && list[0]?.key !== first.key) { saved.positionSeconds = 0; saved.playedSeconds = 0; }
  const up: Record<string, number> = {};
  for (const { id, parts } of kept) up[id] = parts.findIndex((one) => one.id === saved.places[id]) + 1;
  for (const slot of list) if (slot.part) up[slot.of] = place(slot) + 1;
  const film = list.findLastIndex(({ part }) => !part), many = AHEAD - list.length;
  if (many > 0) for (const { id, part } of order({
    shows: kept.filter(({ kind }) => kind === 'show'), movies: kept.filter(({ seen }) => seen).map(({ id }) => id), often: saved.often, at: up, many, roll,
    before: [...saved.before, ...list.map(({ of: id }) => id)], since: film < 0 ? saved.since + list.length : list.length - 1 - film,
  })) list.push({ key: crypto.randomUUID(), of: id, part: part === undefined ? undefined : of.get(id)!.parts[part]!.id });
  const same = list.length === was.length && list.every(({ key }, i) => key === was[i]!.key);
  saved.list = list;
  return !same;
}
const locked = async (tx: Transaction, userId: string) => {
  await tx.insert(mixes).values({ userId }).onConflictDoNothing();
  return (await tx.select().from(mixes).where(eq(mixes.userId, userId)).for('update'))[0]!;
};
const keep = (tx: Transaction, { userId, ...saved }: Saved) => tx.update(mixes).set({ ...saved, updatedAt: new Date() }).where(eq(mixes.userId, userId));

async function shown(userId: string, saved: Saved, kept: Kept[]): Promise<Mix> {
  const of = new Map(kept.map((one) => [one.id, one]));
  const views = new Map((await mediaViewsForIds(userId, [...kept.map(({ id }) => id), ...saved.list.flatMap(({ part }) => part ?? [])], userId, false, undefined, true)).map((one) => [one.id, one]));
  return {
    often: saved.often, tells: saved.tells, at: saved.positionSeconds,
    list: saved.list.flatMap(({ key, of: id, part }) => { const item = views.get(part ?? id), one = of.get(id); return item && one ? [{ key, of: id, minutes: part ? one.parts.find((other) => other.id === part)!.minutes : one.minutes, item }] : []; }),
    titles: kept.flatMap(({ id, waits }) => { const title = views.get(id); return title ? [{ title, waits }] : []; }),
  };
}

async function requireMix(userId: string) { await requireFeature(userId, 'screen'); await requireFeature(userId, 'playback'); }

/** The mix as it is now. Nobody who never had one gets a row for asking. */
export async function mixOf(userId: string): Promise<Mix> {
  await requireMix(userId);
  const [any] = await getDb().select({ id: mixTitles.workId }).from(mixTitles).where(eq(mixTitles.userId, userId)).limit(1);
  const [had] = any ? [] : await getDb().select().from(mixes).where(eq(mixes.userId, userId));
  if (!any) return { often: had?.often ?? 'sometimes', tells: had?.tells ?? false, at: 0, list: [], titles: [] };
  const { saved, kept } = await getDb().transaction(async (tx) => {
    const saved = await locked(tx, userId), kept = await keptOf(tx, userId);
    if (filled(saved, kept, Math.random)) await keep(tx, saved);
    return { saved, kept };
  });
  return shown(userId, saved, kept);
}

export async function mixCommand(userId: string, raw: unknown): Promise<Mix> {
  const command = v.parse(commandSchema, raw);
  await requireMix(userId);
  const { saved, kept } = await getDb().transaction(async (tx) => {
    const saved = await locked(tx, userId), had = await keptOf(tx, userId);
    if (command.action === 'add') {
      if (had.length >= most.titles) throw new AppError(409, `Your mix holds ${most.titles} titles. Take one out first.`);
      if (!await seenTo(tx, userId, command.workId)) throw new AppError(409, 'Your mix only takes movies and seasons you have seen to the end.');
      await tx.insert(mixTitles).values({ userId, workId: command.workId }).onConflictDoNothing();
    }
    if (command.action === 'remove') await tx.delete(mixTitles).where(sql`user_id = ${userId} and work_id = ${command.workId}`);
    if (command.action === 'often') saved.often = command.often;
    if (command.action === 'tell') saved.tells = command.on;
    const kept = command.action === 'add' || command.action === 'remove' ? await keptOf(tx, userId) : had;
    // What is new comes up this evening, and not only after all that was known already.
    filled(saved, kept, Math.random, command.action !== 'tell' && command.action !== 'remove');
    await keep(tx, saved);
    return { saved, kept };
  });
  return shown(userId, saved, kept);
}

/** Whether a movie or a show is in it, or could be. For its menu, which says nothing of a mix otherwise. */
export async function mixHas(userId: string, workId: string): Promise<'in' | 'can' | undefined> {
  const [had] = await getDb().select({ id: mixTitles.workId }).from(mixTitles).where(and(eq(mixTitles.userId, userId), eq(mixTitles.workId, workId)));
  return had ? 'in' : await seenTo(getDb(), userId, workId) ? 'can' : undefined;
}

/** What someone has seen to the end and could add, what they saw last first. Of what is in it already too, so nothing moves while they pick. */
export async function mixChoices(userId: string, page: number, query = ''): Promise<MixChoices> {
  await requireMix(userId);
  const looks = query ? sql`and position(lower(${query}) in lower(m.title)) > 0` : sql``;
  const rows = [...await getDb().execute<{ id: string }>(sql`with shows as (select m.id, t.last_watched_at as at from tracking_state t join media m on m.id = t.media_id and m.kind = 'show' and not m.catalogue_excluded where t.user_id = ${userId} and t.completed_episodes > 0 ${looks}),
      parts as (${seasonsOf(userId, sql`select id from shows`)})
    select id from (
      select m.id, t.last_watched_at as at from tracking_state t join media m on m.id = t.media_id and m.kind = 'movie' and not m.catalogue_excluded where t.user_id = ${userId} and t.watched ${looks} and ${plays(userId, sql`m.id`)}
      union all
      select id, at from shows where exists(select 1 from parts p join show_episodes e on e.show_id = p.show_id and e.season_number = p.season_number and not e.is_special where p.show_id = shows.id and p.whole and ${plays(userId, sql`e.media_id`)})
    ) found order by at desc nulls last, id limit ${most.page + 1} offset ${(page - 1) * most.page}`)];
  const ids = rows.slice(0, most.page).map(({ id }) => id), views = new Map((await mediaViewsForIds(userId, ids)).map((one) => [one.id, one]));
  return { items: ids.flatMap((id): MediaView[] => { const one = views.get(id); return one ? [one] : []; }), more: rows.length > most.page };
}

/** Where it goes on when this is what is on. Nothing for anything else. */
export async function mixPlace(db: Store, userId: string, mediaId: string) {
  const [saved] = await db.select().from(mixes).where(eq(mixes.userId, userId)), on = saved?.list[0];
  return on && (on.part ?? on.of) === mediaId ? { positionSeconds: saved!.positionSeconds, playedSeconds: saved!.playedSeconds } : undefined;
}
/** What is on was heard of: where they are in it, or that it is over, and then the next one is on. Says whether what they watch is told elsewhere. */
export async function mixHeard(tx: Transaction, userId: string, { mediaId, over, positionSeconds, playedSeconds }: { mediaId: string; over: boolean; positionSeconds: number; playedSeconds: number }) {
  const [saved] = await tx.select().from(mixes).where(eq(mixes.userId, userId)).for('update'), on = saved?.list[0];
  if (!saved || !on) return false;
  if ((on.part ?? on.of) === mediaId) {
    if (over) Object.assign(saved, {
      list: saved.list.slice(1), positionSeconds: 0, playedSeconds: 0, since: on.part ? saved.since + 1 : 0,
      places: on.part ? { ...saved.places, [on.of]: on.part } : saved.places, before: [...saved.before, on.of].slice(-most.titles),
    });
    else Object.assign(saved, { positionSeconds, playedSeconds });
    await keep(tx, saved);
  }
  return saved.tells;
}

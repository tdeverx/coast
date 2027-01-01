import { sql, type SQL } from 'drizzle-orm';
import * as v from 'valibot';
import { getDb } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { requireFeature } from '#lib/server/features.js';
import { notify } from '#lib/server/notifications/index.js';
import { PAGE_SIZE } from '#lib/server/queries/pagination.js';
import { AppError } from '#lib/server/security/errors.js';
import { emojis } from '#lib/social/model.js';
import { currentPlace, placeLabel, placeOrder, placePart, reachedPlace, wordPlaces } from '#lib/social/word-place.server.js';
import type { Word, WordPlace } from '#lib/social/words.js';
import { lockClub, requireClub, rowsOf, speaker, type Store } from './access.server';
import type { Far, Said } from './model';

const id = v.pipe(v.string(), v.uuid()), text = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(2000));

/** What a club is or was on, as far as the reader has that medium at all. */
const tracked = (viewer: string, where: SQL) => sql`tracked as materialized (
  select t.id, t.club_id, t.work_id, t.finished_at, w.kind, w.category from club_tracks t join works w on w.id = t.work_id
  where ${where} and coast_category_enabled(${viewer}::uuid, w.category)
)`;

/**
 * Comments follow the rule of every conversation in Coast: you read what was said up to where you are.
 * What waits further on never leaves here, only how many there are. Answers go by the line they answer: `id` is that line, `line_id` the answer itself.
 */
const readable = (viewer: string, where: SQL) => sql`${tracked(viewer, where)},
  ${wordPlaces(viewer, sql`select distinct work_id as id, kind from tracked`)},
  roots as materialized (
    select w.*, ${reachedPlace(sql`w`)} as reached from (
      select w.id, w.track_id, t.work_id, t.kind as medium, 'comment'::text as kind, w.place_id, w.at, w.finished, w.created_at, w.body is null or u.disabled as erased,
        coalesce(w.edited_at, w.created_at) at time zone 'UTC' as said_at
      from club_words w join tracked t on t.id = w.track_id join users u on u.id = w.user_id where w.parent_id is null
    ) w
  ), lines as materialized (
    select l.id as line_id, l.user_id, l.parent_id, l.body, l.created_at as sent, r.id, r.track_id, r.work_id, r.medium, r.place_id, r.at, r.finished, r.created_at
    from roots r join club_words l on l.id = r.id or l.parent_id = r.id join users u on u.id = l.user_id
    where r.reached and l.body is not null and not u.disabled
  )`;

const line = (viewer: string) => sql`${speaker(viewer)} || jsonb_build_object(
  'id', a.line_id, 'kind', 'comment', 'workId', a.work_id, 'parentId', a.parent_id, 'body', a.body, 'sealed', false, 'canReply', true,
  'createdAt', a.sent, 'stars', null, 'place', ${placeLabel(sql`a`, sql`a.medium`)}, 'reactions', ${felt(viewer, sql`r.word_id = a.line_id`)})`;

/** What people felt about one line, the same shape as anywhere else in Coast. */
export const felt = (viewer: string, which: SQL) => sql`coalesce((select jsonb_agg(jsonb_build_object('emoji', s.emoji, 'count', s.count, 'mine', s.mine, 'by', s.by) order by s.emoji) from (
  select r.emoji, count(*)::int as count, bool_or(r.user_id = ${viewer}) as mine, (array_agg(${speaker(viewer)} order by r.updated_at, r.user_id))[1:3] as by
  from club_reactions r join users u on u.id = r.user_id where ${which} and not u.disabled group by r.emoji) s), '[]')`;

const through = (work: SQL, kind: SQL) => sql`coalesce((select bool_or(p.finished and (p.place_id is null or ${kind} in ('book','comic')) or p.until = 'infinity') from places p where p.work_id = ${work}), false)`;

export type Heard = {
  id: string; workId: string; here: WordPlace; through: boolean; waiting: number; opens: WordPlace | null; words: Word[];
  behind: { part: string | null; place: WordPlace; last: Word; count: number }[];
};
/** by hand: the last few words on a card, and as many places behind it as someone scrolls through */
const LAST = 3, BEHIND = 12;

/** Everything a page says about these tracks, out of one look at how far the reader is. */
export async function heardOn(viewer: string, where: SQL): Promise<Heard[]> {
  return rowsOf<Heard>(getDb(), sql`
    with ${readable(viewer, where)},
    here as materialized (
      select t.id, t.work_id, t.kind, p.place_id, p.at, coalesce(p.finished, false) as finished, ${through(sql`t.work_id`, sql`t.kind`)} as through
      from tracked t left join lateral (${currentPlace(sql`t.work_id`)}) p on true
    ), latest as materialized (
      select * from (select l.*, row_number() over (partition by l.track_id order by l.sent desc, l.line_id desc) as newest from lines l) l where newest <= ${LAST}
    ), stops as materialized (
      -- One card for each place behind: an episode, a song, and else exactly where it was said. A movie is one sitting.
      select l.*, row_number() over (partition by l.track_id, l.place_id, case when l.place_id is null then l.at end order by l.sent desc, l.line_id desc) as newest,
        count(*) over (partition by l.track_id, l.place_id, case when l.place_id is null then l.at end)::int as said
      from lines l join here h on h.id = l.track_id
      where l.medium not in ('movie','track') and (l.place_id is not null or l.at > 0)
        and (l.place_id is distinct from h.place_id or l.place_id is null and l.at is distinct from h.at)
    )
    select h.id, h.work_id as "workId", h.through, ${placeLabel(sql`h`, sql`h.kind`)} as here,
      (select count(*)::int from roots r where r.track_id = h.id and not r.reached and not r.erased) as waiting,
      (select jsonb_build_object('at', null, 'finished', false, 'unit', 'seconds', 'season', e.season_number, 'episode', e.episode_number, 'track', null)
        from roots r join show_episodes e on e.media_id = r.place_id and e.show_id = h.work_id
        where r.track_id = h.id and not r.reached and not r.erased order by e.season_number, e.episode_number limit 1) as opens,
      coalesce((select jsonb_agg(s.line order by s.pos) from (
        select ${line(viewer)} as line, row_number() over (order by ${placeOrder}, a.line_id <> a.id, a.sent, a.line_id) as pos
        from latest a join users u on u.id = a.user_id ${placePart(sql`a`, sql`a.work_id`)} where a.track_id = h.id) s), '[]') as words,
      coalesce((select jsonb_agg(jsonb_build_object('part', s.part, 'place', s.place, 'last', s.line, 'count', s.said) order by s.pos) from (
        select a.place_id as part, a.said, ${line(viewer)} as line,
          jsonb_build_object('at', case when a.place_id is null then a.at end, 'finished', false, 'unit', case when h.kind = 'game' then 'minutes' else 'pages' end,
            'season', episode.season_number, 'episode', episode.episode_number, 'track', track.position) as place,
          row_number() over (order by coalesce(episode.season_number, 0) desc, coalesce(episode.episode_number, track.position, 0) desc, a.at desc nulls last) as pos
        from stops a join users u on u.id = a.user_id ${placePart(sql`a`, sql`a.work_id`)} where a.track_id = h.id and a.newest = 1 order by pos limit ${BEHIND}) s), '[]') as behind
    from here h ${placePart(sql`h`, sql`h.work_id`)}`);
}

/** How far each of them is, of who lets the others see it. You always see your own. */
export async function farIn(viewer: string, club: string): Promise<(Far & { track: string })[]> {
  return rowsOf<Far & { track: string }>(getDb(), sql`
    -- Not m: where a person has been goes by that name for something else.
    with ${tracked(viewer, sql`t.club_id = ${club} and t.finished_at is null`)}
    select mate.user_id as id, far.* from club_members mate cross join lateral (
      with ${wordPlaces(sql`mate.user_id`, sql`select distinct work_id as id, kind from tracked`)}
      select h.track, h.through, case when h.begun then ${placeLabel(sql`h`, sql`h.kind`)} end as place,
        case when h.through then 1 when not h.begun then 0
          when h.kind = 'show' then (select greatest(0, count(*) filter (where (e.season_number, e.episode_number) <= (episode.season_number, episode.episode_number)) - (not h.finished)::int)::real / nullif(count(*), 0)
            from show_episodes e join media ep on ep.id = e.media_id and not ep.catalogue_excluded where e.show_id = h.work_id and not e.is_special and e.season_number > 0)
          when h.kind = 'album' then track.position::real / nullif((select count(*) from tracks t where t.work_id = h.work_id), 0)
          when h.kind = 'movie' then least(1, h.at::real / nullif((select runtime_minutes from media where id = h.work_id) * 60, 0))
          when h.kind in ('book','comic') and h.place_id is null then least(1, h.at::real / nullif((select page_count from reading_works where id = h.work_id), 0)) end as part
      from (select t.id as track, t.work_id, t.kind, p.place_id, p.at, coalesce(p.finished, false) as finished, p.finished is not null as begun, ${through(sql`t.work_id`, sql`t.kind`)} as through
        from tracked t left join lateral (${currentPlace(sql`t.work_id`)}) p on true) h
      ${placePart(sql`h`, sql`h.work_id`)}
    ) far
    where mate.club_id = ${club} and (mate.shares or mate.user_id = ${viewer}) and coast_in_club(mate.user_id, mate.club_id)
    order by far.through desc, far.part desc nulls last, mate.joined_at, mate.user_id`);
}

/** All of one conversation, in the order of the title, as far as the reader is. */
export async function clubWords(viewer: string, club: string, track: string, pages: number, signal?: AbortSignal): Promise<Said> {
  return withReadCancellation(signal, async () => {
    await requireFeature(viewer, 'social');
    await requireClub(getDb(), viewer, club);
    const limit = pages * PAGE_SIZE;
    const [row] = await rowsOf<Said>(getDb(), sql`
      with ${readable(viewer, sql`t.id = ${track} and t.club_id = ${club}`)}
      select t.id as track, t.work_id as "workId", ${placeLabel(sql`h`, sql`t.kind`)} as here,
        (select count(*)::int from roots r where not r.reached and not r.erased) as waiting, (select count(*) > ${limit} from lines) as more,
        coalesce((select jsonb_agg(s.line order by s.pos) from (
          select ${line(viewer)} as line, row_number() over (order by ${placeOrder}, a.line_id <> a.id, a.sent, a.line_id) as pos
          from lines a join users u on u.id = a.user_id ${placePart(sql`a`, sql`a.work_id`)} order by pos limit ${limit}) s), '[]') as words
      from tracked t left join lateral (${currentPlace(sql`t.work_id`)}) h on true ${placePart(sql`h`, sql`t.work_id`)}`);
    if (!row) throw new AppError(404, 'The club is not on this anymore.');
    return row;
  });
}

/** A line of this club the reader can see, for answering it, feeling something about it, or changing it. */
async function requireLine(db: Store, viewer: string, club: string, wordId: string) {
  const [found] = await db.execute<{ id: string; rootId: string; trackId: string; workId: string; authorId: string }>(sql`
    with ${readable(viewer, sql`t.club_id = ${club} and t.id = (select track_id from club_words where id = ${wordId})`)}
    select l.line_id as id, l.id as "rootId", l.track_id as "trackId", l.work_id as "workId", l.user_id as "authorId" from lines l where l.line_id = ${wordId}`);
  if (!found) throw new AppError(404, 'This message is unavailable.');
  return found;
}

const wordSchema = v.strictObject({ track: id, body: text, parentId: v.optional(id) });
/** Said where the writer is, as their progress has it. They don't get to say where. */
export async function sayInClub(viewer: string, club: string, raw: unknown) {
  const input = v.parse(wordSchema, raw);
  return getDb().transaction(async (tx) => {
    const seat = await lockClub(tx, viewer, club);
    if (input.parentId) {
      const to = await requireLine(tx, viewer, club, input.parentId);
      if (to.trackId !== input.track) throw new AppError(404, 'This message is unavailable.');
      const [saved] = await tx.execute<{ id: string }>(sql`insert into club_words(track_id, user_id, parent_id, body) values (${input.track}, ${viewer}, ${to.rootId}, ${input.body}) returning id`);
      if (to.authorId !== viewer) await notify({
        userId: to.authorId, kind: 'club-reply', sourceKey: `club-reply:${saved!.id}`, title: 'Someone answered your comment', body: seat.name,
        data: { actorId: viewer, subjectId: club, targetId: saved!.id, trackId: to.trackId, workId: to.workId, destination: `/clubs/${club}` },
      }, tx);
      return saved!;
    }
    const [saved] = await tx.execute<{ id: string }>(sql`
      with ${tracked(viewer, sql`t.id = ${input.track} and t.club_id = ${club}`)}, ${wordPlaces(viewer, sql`select work_id as id, kind from tracked`)}
      insert into club_words(track_id, user_id, body, place_id, at, finished)
      select t.id, ${viewer}, ${input.body}, here.place_id, here.at, coalesce(here.finished, false)
      from tracked t left join lateral (${currentPlace(sql`t.work_id`)}) here on true returning id`);
    if (!saved) throw new AppError(404, 'The club is not on this anymore.');
    return saved;
  });
}

/** Only the words change. Where they were said stays. */
export async function editInClub(viewer: string, club: string, wordId: string, raw: unknown) {
  const { body } = v.parse(v.strictObject({ body: text }), raw);
  return getDb().transaction(async (tx) => {
    await lockClub(tx, viewer, club);
    const [saved] = await tx.execute<{ id: string }>(sql`update club_words w set body = ${body}, edited_at = now() from club_tracks t
      where w.id = ${wordId} and w.user_id = ${viewer} and w.body is not null and t.id = w.track_id and t.club_id = ${club} returning w.id`);
    if (!saved) throw new AppError(404, 'This message is unavailable.');
    return saved;
  });
}

/** Takes the words back. While there are answers, the place they stand at stays. */
export async function unsayInClub(viewer: string, club: string, wordId: string) {
  return getDb().transaction(async (tx) => {
    await lockClub(tx, viewer, club);
    const [word] = await tx.execute<{ parentId: string | null; answered: boolean }>(sql`select w.parent_id as "parentId", exists(select from club_words l where l.parent_id = w.id) as answered
      from club_words w join club_tracks t on t.id = w.track_id where w.id = ${wordId} and w.user_id = ${viewer} and w.body is not null and t.club_id = ${club}`);
    if (!word) throw new AppError(404, 'This message is unavailable.');
    if (word.answered) {
      await tx.execute(sql`update club_words set body = null, edited_at = now() where id = ${wordId}`);
      await tx.execute(sql`delete from club_reactions where word_id = ${wordId}`);
    } else await tx.execute(sql`delete from club_words where id = ${wordId}`);
    if (word.parentId) await tx.execute(sql`delete from club_words w where w.id = ${word.parentId} and w.body is null and not exists (select from club_words l where l.parent_id = w.id)`);
    return { id: wordId };
  });
}

const feeling = v.strictObject({ kind: v.picklist(['word', 'message']), id, emoji: v.nullable(v.picklist(emojis)) });
/** The same few signs as everywhere. Nobody is told: it stands on the line. */
export async function feelInClub(viewer: string, club: string, raw: unknown) {
  const input = v.parse(feeling, raw), target = input.kind === 'word' ? sql`word_id` : sql`message_id`;
  return getDb().transaction(async (tx) => {
    await lockClub(tx, viewer, club);
    if (input.kind === 'word') await requireLine(tx, viewer, club, input.id);
    else if (!(await tx.execute(sql`select id from club_messages where id = ${input.id} and club_id = ${club}`)).length) throw new AppError(404, 'This message is unavailable.');
    if (input.emoji === null) await tx.execute(sql`delete from club_reactions where user_id = ${viewer} and ${target} = ${input.id}`);
    else await tx.execute(sql`insert into club_reactions(user_id, ${target}, emoji) values (${viewer}, ${input.id}, ${input.emoji})
      on conflict (${target}, user_id) do update set emoji = excluded.emoji, updated_at = now()`);
    return { emoji: input.emoji };
  });
}

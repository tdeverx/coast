// Clubs: who is in one, what it is on, what could come next, and what it finished. What is said in one is in `words.server.ts` and `chat.server.ts`.
import { drizzle } from 'drizzle-orm/bun-sql';
import { sql } from 'drizzle-orm';
import * as v from 'valibot';
import { workCardsById } from '#lib/collection/query.server.js';
import { getDb, getSql } from '#lib/server/db/index.js';
import { withReadCancellation } from '#lib/server/db/read-cancellation.js';
import { requireFeature } from '#lib/server/features.js';
import { notifyMany, type NotificationInput } from '#lib/server/notifications/index.js';
import { AppError } from '#lib/server/security/errors.js';
import { conversationTitle } from '#lib/social/word-access.server.js';
import { most as evening } from '#lib/planning/parties.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { lockClub, members, requireClub, rowsOf, speaker, type Store } from './access.server';
import { most, type ClubAsk, type ClubPage, type Clubs, type ClubTile, type Done, type Idea, type Member, type Near, type Round } from './model';
import { farIn, heardOn } from './words.server';

const uuid = v.pipe(v.string(), v.uuid()), once = <T>(all: T[]) => [...new Set(all)];
const name = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(most.name));
const friends = v.pipe(v.array(uuid), v.maxLength(most.people - 1), v.transform(once));
const newSchema = v.strictObject({ name, friends, titles: v.pipe(v.array(uuid), v.maxLength(most.tracks), v.transform(once)) });
const on = v.boolean(), why = v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(most.why), v.transform((text) => text || null))), null);
const commandSchema = v.variant('action', [
  v.strictObject({ action: v.literal('answer'), join: on }),
  v.strictObject({ action: v.literal('rename'), name }),
  v.strictObject({ action: v.literal('share'), on }),
  v.strictObject({ action: v.literal('show'), on }),
  v.strictObject({ action: v.literal('ask'), friends: v.pipe(friends, v.minLength(1)) }),
  v.strictObject({ action: v.literal('remove'), person: uuid }),
  v.strictObject({ action: v.literal('hand'), person: uuid }),
  v.strictObject({ action: v.literal('leave') }),
  v.strictObject({ action: v.literal('end') }),
  v.strictObject({ action: v.literal('begin'), workId: uuid }),
  v.strictObject({ action: v.literal('finish'), track: uuid }),
  v.strictObject({ action: v.literal('drop'), track: uuid }),
  v.strictObject({ action: v.literal('suggest'), workId: uuid, why }),
  v.strictObject({ action: v.literal('withdraw'), idea: uuid }),
  v.strictObject({ action: v.literal('vote'), idea: uuid, on }),
  v.strictObject({ action: v.literal('read') }),
]);
type Command = v.InferOutput<typeof commandSchema>;
type Cards = Awaited<ReturnType<typeof workCardsById>>;
const cardOf = (cards: Cards, id: string): ShelfItem[] => { const card = cards.get(id); return card ? [card] : []; };

type Row = { id: string; name: string; shared: boolean; owns: boolean; shares: boolean; fresh: number; members: Member[]; now: { id: string; work: string }[]; wall: string[] };
/** As many as the wall behind a card shows before it goes round again. by hand */
const WALL = 24;
async function seats(viewer: string, one?: string) {
  return rowsOf<Row>(getDb(), sql`
    select c.id, c.name, c.shared, mine.shares, own.id = ${viewer}::uuid as owns,
      (select count(*)::int from (select 1 from club_messages s where s.club_id = c.id and s.user_id <> ${viewer} and s.created_at > mine.chat_read_at limit 100) s) as fresh,
      (select jsonb_agg(${speaker(viewer)} || jsonb_build_object('owner', u.id = own.id) order by (u.id = own.id) desc, m.joined_at, u.id) from (${members(sql`c.id`)}) m join users u on u.id = m.user_id) as members,
      coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'work', t.work_id) order by t.started_at, t.id) from club_tracks t join works w on w.id = t.work_id
        where t.club_id = c.id and t.finished_at is null and coast_category_enabled(${viewer}::uuid, w.category)), '[]') as now,
      coalesce((select jsonb_agg(w.id order by w.place, w.at desc) from (select * from (
        select distinct on (id) id, place, at from (
          select work_id as id, (finished_at is not null)::int as place, started_at as at from club_tracks where club_id = c.id
          union all select work_id, 2, created_at from club_ideas where club_id = c.id) known order by id, place) known
        join lateral (select category from works where works.id = known.id) medium on coast_category_enabled(${viewer}::uuid, medium.category) order by place, at desc limit ${WALL}) w), '[]') as wall
    from clubs c join club_members mine on mine.club_id = c.id and mine.user_id = ${viewer}
    cross join lateral (select coast_club_owner(c.id) as id) own
    where coast_in_club(${viewer}::uuid, c.id) and (${one ?? null}::uuid is null or c.id = ${one ?? null}::uuid)
    order by mine.joined_at desc, c.id limit ${most.clubs}`);
}
const tileOf = ({ now, wall, ...row }: Row, cards: Cards): ClubTile => ({
  ...row, runs: row.owns || row.shared, now: now.flatMap(({ id, work }) => cardOf(cards, work).map((title) => ({ id: title.id, track: id, title }))), wall: wall.flatMap((id) => cardOf(cards, id)),
});

/** The clubs someone is in, and who asks them into another. */
export async function clubsOf(viewer: string, signal?: AbortSignal): Promise<Clubs> {
  return withReadCancellation(signal, async () => {
    await requireFeature(viewer, 'social');
    const [rows, asks] = await Promise.all([seats(viewer), rowsOf<ClubAsk>(getDb(), sql`
      select c.id, c.name, (select ${speaker(viewer)} - 'id' from users u where u.id = m.invited_by and not u.disabled) as by,
        (select count(*)::int from (${members(sql`c.id`)}) m) as people
      from club_members m join clubs c on c.id = m.club_id where m.user_id = ${viewer} and m.joined_at is null order by m.created_at desc, c.id`)]);
    const cards = await workCardsById(viewer, viewer, once(rows.flatMap(({ now, wall }) => [...now.map(({ work }) => work), ...wall])));
    return { clubs: rows.map((row) => tileOf(row, cards)), asks };
  });
}

type Finished = { id: string; work: string; by: string | null; startedAt: string; finishedAt: string; gave: (Omit<Done['gave'][number], 'sealed'> & { said: boolean })[] };
/** All of one club. `pages`: how far back into what it finished. */
export async function clubPage(viewer: string, id: string, pages = 1, signal?: AbortSignal): Promise<ClubPage> {
  return withReadCancellation(signal, async () => {
    await requireFeature(viewer, 'social');
    await requireClub(getDb(), viewer, id);
    const db = getDb(), many = Math.max(1, pages) * most.done;
    const [[row], asked, running, finished, ideas, far] = await Promise.all([
      seats(viewer, id),
      rowsOf<{ person: ClubPage['asked'][number] }>(db, sql`select ${speaker(viewer)} as person from club_members m join users u on u.id = m.user_id where m.club_id = ${id} and m.joined_at is null and not u.disabled order by m.created_at, u.id`),
      rowsOf<{ id: string; by: string | null; startedAt: string }>(db, sql`select t.id, u.username as by, t.started_at as "startedAt" from club_tracks t left join users u on u.id = t.added_by where t.club_id = ${id} and t.finished_at is null`),
      rowsOf<Finished>(db, sql`
        select t.id, t.work_id as work, picked.username as by, t.started_at as "startedAt", t.finished_at as "finishedAt",
          coalesce((select jsonb_agg(${speaker(viewer)} || jsonb_build_object('stars', r.value, 'words', case when u.id = ${viewer} or social_word_visible(u.id, ${viewer}, 'review', w.category) then s.body end) order by r.value desc, m.joined_at, u.id)
            from club_members m join users u on u.id = m.user_id join ratings r on r.user_id = u.id and r.media_id = t.work_id
            left join social_words s on s.user_id = u.id and s.work_id = t.work_id and s.kind = 'review'
            where m.club_id = t.club_id and (m.shares or u.id = ${viewer}) and coast_in_club(u.id, m.club_id)), '[]') as gave
        from club_tracks t join works w on w.id = t.work_id left join users picked on picked.id = t.added_by
        where t.club_id = ${id} and t.finished_at is not null and coast_category_enabled(${viewer}::uuid, w.category) order by t.finished_at desc, t.id limit ${many + 1}`),
      rowsOf<Omit<Idea, 'title'> & { work: string }>(db, sql`
        select i.id, i.work_id as work, i.why, ${speaker(viewer)} - 'id' as by, votes.all as votes, coalesce(votes.mine, false) as voted
        from club_ideas i join works w on w.id = i.work_id join users u on u.id = i.user_id
        cross join lateral (select coalesce(jsonb_agg(${speaker(viewer)} order by vote.created_at, u.id), '[]') as all, bool_or(u.id = ${viewer}) as mine, count(*) as many
          from club_votes vote join users u on u.id = vote.user_id where vote.idea_id = i.id and coast_in_club(u.id, i.club_id)) votes
        where i.club_id = ${id} and coast_category_enabled(${viewer}::uuid, w.category) order by votes.many desc, i.created_at, i.id`),
      farIn(viewer, id),
    ]);
    if (!row) throw new AppError(404, 'This club is gone, or you are not in it.');
    const past = finished.slice(0, many), all = [...row.now.map(({ id }) => id), ...past.map(({ id }) => id)];
    const heard = new Map(all.length ? (await heardOn(viewer, sql`t.club_id = ${id} and t.id in (${sql.join(all.map((one) => sql`${one}::uuid`), sql`, `)})`)).map((one) => [one.id, one]) : []);
    const parts = [...heard.values()].flatMap(({ behind }) => behind.flatMap(({ part, place }) => (part && place.episode !== null ? [part] : [])));
    const cards = await workCardsById(viewer, viewer, once([...row.now.map(({ work }) => work), ...row.wall, ...past.map(({ work }) => work), ...ideas.map(({ work }) => work), ...parts]));
    const started = new Map(running.map((one) => [one.id, one]));
    return {
      ...tileOf(row, cards), asked: asked.map(({ person }) => person),
      rounds: row.now.flatMap(({ id: track, work }): Round[] => {
        const it = heard.get(track), about = started.get(track);
        if (!it || !about) return [];
        const { words, waiting, opens, here, through } = it;
        return cardOf(cards, work).map((title) => ({
          id: track, title, by: about.by, startedAt: new Date(about.startedAt).toISOString(), words, waiting, opens, here, through,
          far: far.filter((one) => one.track === track).map(({ track: _, ...one }) => one),
          behind: it.behind.map(({ part, ...one }) => ({ ...one, item: part ? cards.get(part) ?? null : null })),
        }));
      }),
      ideas: ideas.flatMap(({ work, ...idea }) => cardOf(cards, work).map((title) => ({ ...idea, title }))),
      done: past.flatMap(({ work, gave, ...one }): Done[] => {
        const it = heard.get(one.id), through = !!it?.through;
        // Stars say nothing of how it ends. The words wait, as they do on the title itself.
        return cardOf(cards, work).map((title) => ({
          id: one.id, by: one.by, startedAt: new Date(one.startedAt).toISOString(), finishedAt: new Date(one.finishedAt).toISOString(), title, words: it?.words ?? [], waiting: it?.waiting ?? 0, through,
          gave: gave.map((given) => { const sealed = !!given.words && !through && !given.mine; return { ...given, words: sealed ? null : given.words, sealed }; }),
        }));
      }),
      earlier: finished.length > many,
    };
  });
}

type Tx = ReturnType<typeof getSql>;
/** Both ways of asking the one transaction: friends and notices speak in text, titles and places in pieces. */
const inOne = <T>(run: (tx: Tx, db: Store) => Promise<T>) => getSql().begin((tx) => run(tx as Tx, drizzle({ client: tx as Tx })));

/** Friends and friends of friends, who can take part. A profile that only belongs to a home has no part in this. */
const near = (viewer: string) => sql`not u.disabled and coast_near(${viewer}::uuid, u.id) and coast_feature_enabled(u.id, 'social')
  and not (u.password_hash is null and exists (select from home_profiles h where h.member_id = u.id))`;

/** A friend of a friend by their whole username. Whoever is no such thing gets the same answer as a name there is none of, so nobody is found out this way. */
export async function nearBy(viewer: string, raw: string | null): Promise<Near> {
  const called = v.parse(v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(100)), raw);
  await requireFeature(viewer, 'social');
  const [who] = await rowsOf<Near>(getDb(), sql`select u.id, u.username, case when social_visible(u.id, ${viewer}::uuid, 'details') then u.settings->'profile'->>'avatar' end as avatar
    from users u where lower(u.username) = lower(${called}) and ${near(viewer)}`);
  if (!who) throw new AppError(404, 'Nobody by that name');
  return who;
}

async function invite(tx: Tx, db: Store, viewer: string, club: { id: string; name: string }, people: string[]) {
  if (!people.length) return;
  const known = await rowsOf(db, sql`select u.id from users u where u.id in (${sql.join(people.map((one) => sql`${one}::uuid`), sql`, `)}) and ${near(viewer)}`);
  if (known.length < people.length) throw new AppError(403, 'Only friends and their friends can be asked in.');
  const [{ total } = { total: 0 }] = await tx<{ total: number }[]>`select count(*)::int as total from club_members where club_id = ${club.id}`;
  const fresh = await tx<{ id: string }[]>`insert into club_members(club_id, user_id, invited_by) select ${club.id}, asked.id, ${viewer} from unnest(${tx.array(people, 'UUID')}::uuid[]) as asked(id) on conflict do nothing returning user_id as id`;
  if (total + fresh.length > most.people) throw new AppError(409, `A club has room for ${most.people}.`);
  if (!fresh.length) return;
  const [me] = await tx<{ username: string }[]>`select username from users where id = ${viewer}`, sourceKey = `club:${club.id}:invite`;
  // Someone who is asked again hears it as new.
  await tx`delete from notifications where source_key = ${sourceKey} and user_id = any(${tx.array(fresh.map(({ id }) => id), 'UUID')}::uuid[])`;
  await notifyMany(fresh.map(({ id }): NotificationInput => ({ userId: id, kind: 'club-invite', sourceKey, title: `${me!.username} asks you into a club`, body: club.name, data: { actorId: viewer, subjectId: club.id, destination: '/for-you?view=friends' } })), tx);
}

/** What a club is on is the whole of it: a show and not an episode, an album and not a song of it. */
async function begin(tx: Tx, db: Store, viewer: string, club: { id: string; name: string }, asked: string, picked = viewer) {
  const { id: workId } = await conversationTitle(db, viewer, asked);
  const [{ total } = { total: 0 }] = await tx<{ total: number }[]>`select count(*)::int as total from club_tracks where club_id = ${club.id} and finished_at is null`;
  if (total >= most.tracks) throw new AppError(409, 'The club is on enough already. Finish something first.');
  const [track] = await tx<{ id: string }[]>`insert into club_tracks(club_id, work_id, added_by) values (${club.id}, ${workId}, ${picked}) on conflict do nothing returning id`;
  await tx`delete from club_ideas where club_id = ${club.id} and work_id = ${workId}`;
  if (!track) return;
  const others = await tx<{ id: string }[]>`select user_id as id from club_members where club_id = ${club.id} and user_id <> ${viewer} and coast_in_club(user_id, club_id)`;
  await notifyMany(others.map(({ id }): NotificationInput => ({ userId: id, kind: 'club-news', sourceKey: `club:${track.id}:begins`, title: `${club.name} is on something new`, data: { actorId: viewer, subjectId: club.id, targetId: track.id, trackId: track.id, workId, destination: `/clubs/${club.id}` } })), tx);
}

/** Starts a club with whoever is asked. They are in it once they say so. */
export async function startClub(viewer: string, raw: unknown) {
  const wanted = v.parse(newSchema, raw);
  const id = await inOne(async (tx, db) => {
    await requireFeature(viewer, 'social', tx);
    await tx`select pg_advisory_xact_lock(hashtextextended(${`clubs:${viewer}`}, 0))`;
    const [{ total } = { total: 0 }] = await tx<{ total: number }[]>`select count(*)::int as total from club_members where user_id = ${viewer} and joined_at is not null`;
    if (total >= most.clubs) throw new AppError(409, 'You are in as many clubs as there can be. Leave one first.');
    const [club] = await tx<{ id: string; name: string }[]>`insert into clubs(name, owner_id) values (${wanted.name}, ${viewer}) returning id, name`;
    await tx`insert into club_members(club_id, user_id, joined_at) values (${club!.id}, ${viewer}, now())`;
    // A profile that only belongs to a home has no part in this.
    await requireClub(db, viewer, club!.id);
    for (const title of wanted.titles) await begin(tx, db, viewer, club!, title);
    await invite(tx, db, viewer, club!, wanted.friends.filter((one) => one !== viewer));
    return club!.id;
  });
  return clubPage(viewer, id);
}

async function answer(tx: Tx, db: Store, viewer: string, id: string, join: boolean) {
  await requireFeature(viewer, 'social', tx);
  await tx`select id from clubs where id = ${id} for update`;
  const [asked] = await tx`select 1 from club_members where club_id = ${id} and user_id = ${viewer} and joined_at is null`;
  if (!asked) throw new AppError(404, 'This invitation is gone.');
  await tx`update notifications set dismissed_at = coalesce(dismissed_at, now()), read_at = coalesce(read_at, now()) where user_id = ${viewer} and source_key = ${`club:${id}:invite`}`;
  if (!join) return void (await tx`delete from club_members where club_id = ${id} and user_id = ${viewer}`);
  // What was said before they came is there to read, and not new.
  await tx`update club_members set joined_at = now(), chat_read_at = now() where club_id = ${id} and user_id = ${viewer}`;
  await requireClub(db, viewer, id);
  // The evenings that are already planned are theirs to come to as well.
  await tx`insert into media_plan_guests(plan_id, user_id) select p.id, ${viewer} from media_plans p
    where p.club_id = ${id} and p.state = 'scheduled' and p.starts_at > now() and p.user_id <> ${viewer} and (select count(*) from media_plan_guests g where g.plan_id = p.id) < ${evening.asked} on conflict do nothing`;
}

/** Someone goes. What they said stays, what they wanted next goes with them. */
async function leaves(tx: Tx, id: string, person: string) {
  await tx`delete from club_votes vote using club_ideas i where i.id = vote.idea_id and i.club_id = ${id} and vote.user_id = ${person}`;
  await tx`delete from club_ideas i where i.club_id = ${id} and i.user_id = ${person} and not exists (select 1 from club_votes vote where vote.idea_id = i.id)`;
  await tx`delete from media_plan_guests g using media_plans p where p.id = g.plan_id and p.club_id = ${id} and p.state = 'scheduled' and g.user_id = ${person}`;
  await tx`delete from club_members where club_id = ${id} and user_id = ${person}`;
}

/** Whatever happens to a club. Everyone in it votes, suggests and says what they share. What it is on and who is in it is for who runs it. */
const needs: Partial<Record<Command['action'], 'runs' | 'owns'>> = { rename: 'runs', ask: 'runs', remove: 'runs', begin: 'runs', finish: 'runs', drop: 'runs', share: 'owns', hand: 'owns', end: 'owns' };
export async function clubCommand(viewer: string, id: string, raw: unknown): Promise<ClubPage | { gone: true }> {
  v.parse(uuid, id);
  const data = v.parse(commandSchema, raw);
  await inOne(async (tx, db) => {
    if (data.action === 'answer') return answer(tx, db, viewer, id, data.join);
    const club = await lockClub(db, viewer, id, needs[data.action]);
    const found = (rows: { length: number }, what: string) => { if (!rows.length) throw new AppError(404, what); };
    switch (data.action) {
      case 'rename': return void (await tx`update clubs set name = ${data.name} where id = ${id}`);
      case 'share': return void (await tx`update clubs set shared = ${data.on} where id = ${id}`);
      case 'show': return void (await tx`update club_members set shares = ${data.on} where club_id = ${id} and user_id = ${viewer}`);
      case 'read': return void (await tx`update club_members set chat_read_at = now() where club_id = ${id} and user_id = ${viewer}`);
      case 'ask': return invite(tx, db, viewer, club, data.friends);
      case 'remove': {
        const [row] = await tx<{ owner: string }[]>`select coast_club_owner(${id}) as owner`;
        if (data.person === row!.owner || data.person === viewer) throw new AppError(403, 'Who looks after the club stays in it.');
        found(await tx`select 1 from club_members where club_id = ${id} and user_id = ${data.person}`, 'They are not in the club.');
        return leaves(tx, id, data.person);
      }
      case 'hand':
        found(await tx`update clubs set owner_id = ${data.person} where id = ${id} and coast_in_club(${data.person}::uuid, id) returning id`, 'They are not in the club.');
        return;
      case 'leave': return leaves(tx, id, viewer);
      case 'end':
        await tx`delete from notifications where kind in ('club-invite', 'club-news', 'club-reply') and data->>'subjectId' = ${id}`;
        return void (await tx`delete from clubs where id = ${id}`);
      case 'begin': return begin(tx, db, viewer, club, data.workId, (await tx<{ by: string }[]>`select i.user_id as by from club_ideas i where i.club_id = ${id} and i.work_id = ${data.workId} and coast_in_club(i.user_id, i.club_id)`)[0]?.by);
      case 'finish': return found(await tx`update club_tracks set finished_at = now() where id = ${data.track} and club_id = ${id} and finished_at is null returning id`, 'The club is not on this anymore.');
      case 'drop': return found(await tx`delete from club_tracks where id = ${data.track} and club_id = ${id} returning id`, 'The club is not on this anymore.');
      case 'suggest': {
        const { id: workId } = await conversationTitle(db, viewer, data.workId);
        if ((await tx`select 1 from club_tracks where club_id = ${id} and work_id = ${workId} and finished_at is null`).length) throw new AppError(409, 'The club is on this already.');
        const [{ total } = { total: 0 }] = await tx<{ total: number }[]>`select count(*)::int as total from club_ideas where club_id = ${id}`;
        if (total >= most.ideas) throw new AppError(409, 'There are enough suggestions already.');
        // Someone else thought of it first: then this is a vote for it.
        await tx`insert into club_ideas(club_id, work_id, user_id, why) values (${id}, ${workId}, ${viewer}, ${data.why}) on conflict(club_id, work_id) do update set why = case when club_ideas.user_id = excluded.user_id then excluded.why else club_ideas.why end`;
        return void (await tx`insert into club_votes(idea_id, user_id) select id, ${viewer} from club_ideas where club_id = ${id} and work_id = ${workId} on conflict do nothing`);
      }
      case 'withdraw': return found(await tx`delete from club_ideas where id = ${data.idea} and club_id = ${id} and (user_id = ${viewer} or ${club.runs}) returning id`, 'This is gone already.');
      case 'vote': {
        found(await tx`select 1 from club_ideas where id = ${data.idea} and club_id = ${id}`, 'This is gone already.');
        if (data.on) await tx`insert into club_votes(idea_id, user_id) values (${data.idea}, ${viewer}) on conflict do nothing`;
        else await tx`delete from club_votes where idea_id = ${data.idea} and user_id = ${viewer}`;
      }
    }
  });
  return data.action === 'leave' || data.action === 'end' || data.action === 'answer' && !data.join ? { gone: true } : clubPage(viewer, id);
}

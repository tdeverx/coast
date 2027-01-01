// Planning a party with friends: they are asked, answer, choose a moment or ask for another one. The room itself only comes once the host starts it.
import * as v from 'valibot';
import { workCardsById } from '#lib/collection/query.server.js';
import { categoryEnabled } from '#lib/experimental.js';
import { enabledCategories } from '#lib/server/experimental.js';
import { getDb, getSql } from '#lib/server/db/index.js';
import { requireFeature } from '#lib/server/features.js';
import { notify, notifyMany, resolveNotification, type NotificationInput } from '#lib/server/notifications/index.js';
import { hasPermittedCopy, permittedWorkSources } from '#lib/server/queries/media.js';
import * as s from '#lib/server/db/schema.js';
import { AppError } from '#lib/server/security/errors.js';
import { requireFellows } from '#lib/social/service.server.js';
import { inArray, sql } from 'drizzle-orm';
import { kinds, lets, most, reminders, type PartyAnswer, type PartyChoices, type PlannedParty } from './parties';

type Tx = ReturnType<typeof getSql>;
const YEAR = 365 * 86400000, LISTED = 24, ASKABLE = 100;
/** A party stays in the sidebar this long after it began, in hours: long enough for a whole night. */
const SHOWN = 12;
const uuid = v.pipe(v.string(), v.uuid());
const moment = v.pipe(v.string(), v.isoTimestamp(), v.transform((value) => new Date(value).toISOString()), v.check((value) => Date.parse(value) > Date.now() - 60000 && Date.parse(value) < Date.now() + YEAR, 'Plan within the next year.'));
const once = <T>(all: T[]) => [...new Set(all)];
const plan = {
  name: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(most.name), v.transform((name) => name || null))), null),
  titles: v.pipe(v.array(uuid), v.minLength(1), v.maxLength(most.titles), v.transform(once)),
  friends: v.pipe(v.array(uuid), v.minLength(1), v.maxLength(most.asked), v.transform(once)),
  pause: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(most.pause)), 15),
  note: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(most.note), v.transform((note) => note || null))), null),
  look: v.optional(v.nullable(uuid), null),
  lets: v.optional(v.strictObject({ bring: v.boolean(), suggest: v.boolean(), control: v.boolean(),
    // A browser from before these were there leaves them as every party has them.
    ready: v.optional(v.boolean(), lets.ready), waits: v.optional(v.boolean(), lets.waits), drops: v.optional(v.picklist(['wait', 'continue', 'transfer']), lets.drops) }), lets),
  remind: v.optional(v.picklist(reminders), 15),
  // Whose evening it is stays as it was planned, so a change says nothing of it.
  club: v.optional(uuid),
};
const planSchema = v.union([
  v.strictObject({ ...plan, startsAt: moment }),
  v.strictObject({ ...plan, slots: v.pipe(v.array(moment), v.minLength(2), v.maxLength(most.slots), v.transform((all) => once(all).sort())) }),
]);
type Wanted = v.InferOutput<typeof planSchema>;
const commandSchema = v.variant('action', [
  v.strictObject({ action: v.literal('change'), plan: planSchema }),
  v.strictObject({ action: v.literal('ask'), friendId: uuid }),
  v.strictObject({ action: v.literal('settle'), at: moment }),
  v.strictObject({ action: v.literal('move'), friendId: uuid }),
  v.strictObject({ action: v.literal('keep'), friendId: uuid }),
  v.strictObject({ action: v.literal('off') }),
  v.strictObject({ action: v.literal('answer'), answer: v.picklist(['yes', 'no']), slots: v.optional(v.pipe(v.array(v.pipe(v.string(), v.isoTimestamp())), v.maxLength(most.slots))) }),
  v.strictObject({ action: v.literal('wish'), at: v.nullable(moment) }),
  v.strictObject({ action: v.literal('bring'), friendId: uuid }),
  v.strictObject({ action: v.literal('like'), titleId: uuid, on: v.boolean() }),
  v.strictObject({ action: v.literal('take'), titleId: uuid }),
]);

async function enabled(userId: string, tx?: Tx) {
  const config = await requireFeature(userId, 'planning', tx);
  if (!config.experimentalParties || !config.features.parties) throw new AppError(403, 'Parties are turned off.', 'feature_disabled');
  return config;
}
const both = (id: string) => sql.raw(`coast_feature_enabled(${id},'parties') and coast_feature_enabled(${id},'planning')`);
async function requireAskable(tx: Tx, userId: string, friends: string[]) {
  await requireFellows(userId, friends, tx);
  const [other] = await tx`select id from unnest(${tx.array(friends, 'UUID')}::uuid[]) id where not (coast_feature_enabled(id,'parties') and coast_feature_enabled(id,'planning')) limit 1`;
  if (other) throw new AppError(409, 'Someone you picked can’t be asked to a party.');
}
/** An evening of a club is for the people in it. */
async function requireSameClub(tx: Tx, club: string, people: string[]) {
  const [other] = await tx`select id from unnest(${tx.array(people, 'UUID')}::uuid[]) id where coast_in_club(id,${club}::uuid) is not true limit 1`;
  if (other) throw new AppError(403, 'Everyone has to be in the club.');
}
async function requireTitles(tx: Tx, config: Awaited<ReturnType<typeof enabled>>, titles: string[]) {
  const works = await tx<{ id: string; category: string }[]>`select w.id,w.category from works w where w.id=any(${tx.array(titles, 'UUID')}::uuid[]) and w.kind=any(${tx.array([...kinds], 'TEXT')}) and not exists(select 1 from media m where m.id=w.id and m.catalogue_excluded)`;
  if (works.length !== titles.length || works.some(({ category }) => !categoryEnabled(config, category as Parameters<typeof categoryEnabled>[1]))) throw new AppError(404, 'Pick something that is in Coast.');
}

/** Who can be asked, and what is on the lists of those who are picked. With nobody picked it is your own list. `q` looks through everything that can be watched here instead. For someone who is asked to `party`, only friends of the host can be asked too. `club`: the people in that club. `unseen`: only movies you haven’t watched. */
export async function partyChoices(userId: string, url: URL, unseen = false): Promise<PartyChoices> {
  const config = await enabled(userId);
  const picked = once(v.parse(v.pipe(v.array(uuid), v.maxLength(most.asked)), url.searchParams.getAll('friend'))), db = getDb();
  const words = v.parse(v.pipe(v.string(), v.trim(), v.maxLength(100)), url.searchParams.get('q') ?? '');
  const party = url.searchParams.get('party'), host = party ? (await plannedParty(userId, party)).host.id : userId;
  const asked = url.searchParams.get('club'), club = asked ? v.parse(uuid, asked) : null;
  // Whoever is not in it finds nobody in it.
  const among = club ? sql`coast_in_club(${userId}::uuid,${club}::uuid) and coast_in_club(u.id,${club}::uuid) and u.id<>${userId}::uuid`
    : sql`exists(select 1 from friendships f where f.user_a=least(u.id,${userId}::uuid) and f.user_b=greatest(u.id,${userId}::uuid) and f.state='accepted')`;
  await requireFellows(userId, picked);
  const who = picked.length ? picked : [userId], ids = sql`array[${sql.join(who.map((id) => sql`${id}::uuid`), sql`,`)}]`;
  const like = (text: string) => sql`${text.replace(/[\\%_]/g, '\\$&')}`;
  // What is on a list: kept for later, and for a book or a comic also planned to read. Only what they let you see.
  const listed = sql`select k.user_id,k.media_id from (select user_id,media_id from tracking_state where watchlist and user_id=any(${ids})
    union select user_id,work_id from reading_progress where state='planned' and user_id=any(${ids})) k join works kept on kept.id=k.media_id
    where k.user_id=${userId}::uuid or social_visible(k.user_id,${userId}::uuid,'collection',kept.category)`;
  // Only what can be played or opened here, a show as a whole. A recording alone is no book to read together.
  const here = sql`${inArray(s.works.kind, kinds.filter((kind) => kind !== 'episode'))} and ${enabledCategories(sql`${s.works.category}`, config)} and not exists(select 1 from media m where m.id=${s.works.id} and m.catalogue_excluded) and ${hasPermittedCopy(userId)}${unseen ? sql` and ${s.works.kind}='movie' and not exists(select 1 from tracking_state t where t.user_id=${userId}::uuid and t.media_id=${s.works.id} and t.watched)` : sql``}`;
  const title = sql`coalesce((select m.title from media m where m.id=${s.works.id}),(select m.title from music_works m where m.id=${s.works.id}),(select r.title from reading_works r where r.id=${s.works.id}))`;
  const [friends, rows] = await Promise.all([
    db.execute<PartyChoices['friends'][number]>(sql`select u.id,u.username as name,case when social_visible(u.id,${userId}::uuid,'details') then u.settings->'profile'->>'avatar' end as avatar
      from users u where ${among} and not u.disabled and ${both('u.id')}
        and (${host}::uuid=${userId}::uuid or coast_fellows(u.id,${host}::uuid)) order by lower(u.username),u.id`),
    db.execute<{ id: string; wants: string[] }>(words
      ? sql`select ${s.works.id} as id,array(select l.user_id::text from (${listed}) l where l.media_id=${s.works.id} order by array_position(${ids},l.user_id)) as wants from ${s.works}
        where ${title} ilike '%'||${like(words)}||'%' and ${here} order by ${title} ilike ${like(words)}||'%' desc,${s.works.kind}='track',${title},${s.works.id} limit ${LISTED}`
      : sql`select ${s.works.id} as id,array_agg(l.user_id::text order by array_position(${ids},l.user_id)) as wants from ${s.works} join (${listed}) l on l.media_id=${s.works.id}
        where ${here} group by ${s.works.id} order by count(*) desc,exists(select 1 from tracking_state mine where mine.user_id=${userId}::uuid and mine.media_id=${s.works.id} and mine.watchlist) desc,${title},${s.works.id} limit ${LISTED}`),
  ]);
  const cards = await workCardsById(userId, userId, Array.from(rows, ({ id }) => id)), titles = Array.from(rows).flatMap(({ id }) => cardOf(cards, id));
  return { friends: Array.from(friends as Iterable<PartyChoices['friends'][number]>), titles, wants: Object.fromEntries(Array.from(rows, ({ id, wants }) => [id, wants])) };
}
/** Which of these titles each friend who can be asked has no copy of. Whoever has all of them is left out. They can be asked all the same, for the chat. */
export async function partyLacks(userId: string, url: URL): Promise<Record<string, string[]>> {
  await requireFeature(userId, 'parties');
  const titles = once(v.parse(v.pipe(v.array(uuid), v.minLength(1), v.maxLength(most.titles)), url.searchParams.getAll('title')));
  const friends = await getSql()<{ id: string }[]>`select u.id from users u where u.id in (select case when user_a=${userId}::uuid then user_b else user_a end from friendships where (user_a=${userId}::uuid or user_b=${userId}::uuid) and state='accepted'
      union select b.user_id from club_members a join club_members b on b.club_id=a.club_id and b.user_id<>a.user_id where a.user_id=${userId}::uuid and coast_in_club(a.user_id,a.club_id) and coast_in_club(b.user_id,b.club_id))
    and not u.disabled and coast_feature_enabled(u.id,'parties') order by u.id limit ${ASKABLE}`;
  const all: [string, string[]][] = [];
  // A few at a time, so that many friends don't take every connection.
  for (let at = 0; at < friends.length; at += 4) all.push(...await Promise.all(friends.slice(at, at + 4).map(async ({ id }): Promise<[string, string[]]> => {
    const has = await permittedWorkSources(id, titles, 'copy');
    return [id, titles.filter((one) => !has.has(one))];
  })));
  return Object.fromEntries(all.filter(([, lacks]) => lacks.length));
}
/** Music goes by the name its server gave it. Here everything goes by the one Coast knows it by. */
const cardOf = (cards: Awaited<ReturnType<typeof workCardsById>>, id: string): PlannedParty['titles'] => { const card = cards.get(id); return card ? ['href' in card ? { ...card, id, workId: id } : card] : []; };

type Row = { club: PlannedParty['club']; id: string; name: string | null; userId: string; host: string; avatar: string | null; startsAt: Date; titles: string[]; pause: number; slots: string[] } & Pick<PlannedParty, 'look' | 'note' | 'lets' | 'remind'> & { ideas: Record<string, string[]> };
type Guest = { planId: string; id: string; name: string; avatar: string | null; answer: PartyAnswer; slots: string[]; wish: Date | null };
/** Every party that is ahead, your own and those you are asked to. Once you said no, it is gone from your list. A club's own stay, so that whoever can come after all still finds it. */
export async function plannedParties(userId: string, one?: string): Promise<PlannedParty[]> {
  await enabled(userId);
  if (one) v.parse(uuid, one);
  const db = getSql();
  const rows = await db<Row[]>`select p.id,p.name,p.user_id as "userId",u.username as host,case when social_visible(u.id,${userId}::uuid,'details') then u.settings->'profile'->>'avatar' end as avatar,p.starts_at as "startsAt",p.titles,p.pause,p.slots,p.look,p.note,p.lets,p.remind,p.ideas,case when coast_in_club(${userId}::uuid,p.club_id) then (select jsonb_build_object('id',c.id,'name',c.name) from clubs c where c.id=p.club_id) end as club
    from media_plans p join users u on u.id=p.user_id
    where p.titles<>'[]'::jsonb and p.state='scheduled' and not u.disabled and (${one ?? null}::uuid is null or p.id=${one ?? null}::uuid)
      and coalesce((select max(slot::timestamptz) from jsonb_array_elements_text(p.slots) slot),p.starts_at)>now()-make_interval(hours=>${SHOWN})
      and (p.user_id=${userId} or exists(select 1 from media_plan_guests g where g.plan_id=p.id and g.user_id=${userId} and coast_fellows(g.user_id,p.user_id)
        and (g.answer<>'no' or ${!!one} or coast_in_club(${userId}::uuid,p.club_id))))
    order by p.starts_at,p.id limit 100`;
  if (!rows.length) return [];
  const [guests, cards] = await Promise.all([
    db<Guest[]>`select g.plan_id as "planId",u.id,u.username as name,case when social_visible(u.id,${userId}::uuid,'details') then u.settings->'profile'->>'avatar' end as avatar,g.answer,g.slots,g.wish
      from media_plan_guests g join users u on u.id=g.user_id where g.plan_id=any(${db.array(rows.map(({ id }) => id), 'UUID')}::uuid[]) and not u.disabled order by g.created_at,lower(u.username),u.id`,
    workCardsById(userId, userId, once(rows.flatMap(({ titles, ideas }) => [...titles, ...Object.keys(ideas)]))),
  ]);
  const card = (id: string) => cardOf(cards, id);
  return rows.map((row) => ({
    id: row.id, name: row.name, club: row.club, host: { id: row.userId, name: row.host, avatar: row.avatar }, pause: row.pause, slots: row.slots, startsAt: row.slots.length ? null : new Date(row.startsAt).toISOString(),
    titles: row.titles.flatMap(card), look: row.look && row.titles.includes(row.look) ? row.look : null, note: row.note, lets: { ...lets, ...row.lets }, remind: row.remind,
    ideas: Object.entries(row.ideas).filter(([id]) => !row.titles.includes(id)).toSorted(([, one], [, other]) => other.length - one.length).flatMap(([id, likes]) => card(id).map((title) => ({ title, likes }))),
    // Why someone would rather have another time is between them and the host.
    asked: guests.filter(({ planId }) => planId === row.id).map(({ planId: _, wish, ...guest }) => ({ ...guest, wish: wish && (row.userId === userId || guest.id === userId) ? new Date(wish).toISOString() : null })),
  }));
}
export async function plannedParty(userId: string, id: string) {
  const [party] = await plannedParties(userId, id);
  if (!party) throw new AppError(404, 'This party is over, or was called off.');
  return party;
}

/** The server's own words for a moment. The new interface reads it back on the clock of whoever sees it. */
export const said = (at: string | Date) => `${new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(at))} UTC`;
type Facts = { id: string; workId: string };
const about = ({ id, workId }: Facts, actorId: string) => ({ actorId, subjectId: id, workId, destination: `/planning?party=${id}` });
const nameOf = async (tx: Tx, userId: string) => (await tx<{ username: string }[]>`select username from users where id=${userId}`)[0]!.username;
/** What was said of it before no longer counts, so only the newest is new. */
async function replaces(tx: Tx, users: string[], id: string) {
  if (users.length) await tx`update notifications set dismissed_at=coalesce(dismissed_at,now()),read_at=coalesce(read_at,now()) where user_id=any(${tx.array(users, 'UUID')}::uuid[]) and kind='planning' and data->>'subjectId'=${id}`;
}
async function tellGuests(tx: Tx, users: string[], facts: Facts, hostId: string, what: string, say: Pick<NotificationInput, 'title' | 'body'>) {
  await replaces(tx, users, facts.id);
  // Someone asked again after they were taken off hears it as new.
  if (users.length) await tx`delete from notifications where user_id=any(${tx.array(users, 'UUID')}::uuid[]) and source_key=${`plan:${facts.id}:${what}`}`;
  await notifyMany(users.map((userId) => ({ userId, kind: 'planning', sourceKey: `plan:${facts.id}:${what}`, ...say, data: about(facts, hostId) })), tx);
}
async function remindAt(tx: Tx, userId: string, planId: string, at?: string, remind = 15) {
  const jobs = await tx<{ id: string }[]>`update outbox_actions set state='cancelled',updated_at=now() where user_id=${userId} and kind='planning.reminder' and payload->>'planId'=${planId} and state in ('pending','failed') returning id`;
  for (const job of jobs) await resolveNotification(userId, `outbox:${job.id}`, tx);
  if (at) await tx`insert into outbox_actions(user_id,kind,payload,next_attempt_at) values(${userId},'planning.reminder',${{ planId }}::jsonb,${new Date(Math.max(Date.now(), Date.parse(at) - remind * 60000))})`;
}
const startOf = (wanted: Wanted) => ('startsAt' in wanted ? wanted.startsAt : wanted.slots[0]!), slotsOf = (wanted: Wanted) => ('slots' in wanted ? wanted.slots : []);
const text = (value: unknown) => JSON.stringify(value);
const invited = (wanted: Pick<PlannedParty, 'slots'> & { at: string | Date }) => (wanted.slots.length ? 'Say which times you can make.' : said(wanted.at));

export async function planParty(userId: string, input: unknown) {
  await enabled(userId);
  const wanted = v.parse(planSchema, input), id = await getSql().begin(async (tx) => {
    const config = await enabled(userId, tx as Tx);
    await requireTitles(tx as Tx, config, wanted.titles);
    await requireAskable(tx as Tx, userId, wanted.friends);
    if (wanted.club) await requireSameClub(tx as Tx, wanted.club, [userId, ...wanted.friends]);
    await tx`select pg_advisory_xact_lock(hashtextextended(${userId},0))`;
    const [count] = await tx`select count(*)::int as total from media_plans where user_id=${userId} and state='scheduled'`;
    if (count.total >= 100) throw new AppError(409, 'Complete or cancel a plan before adding more.');
    const [row] = await tx<{ id: string }[]>`insert into media_plans(user_id,work_id,starts_at,party,name,titles,pause,slots,note,look,lets,remind,club_id)
      values(${userId},${wanted.titles[0]!},${startOf(wanted)}::timestamptz,true,${wanted.name},${text(wanted.titles)}::text::jsonb,${wanted.pause},${text(slotsOf(wanted))}::text::jsonb,${wanted.note},${wanted.look},${text(wanted.lets)}::text::jsonb,${wanted.remind},${wanted.club ?? null}) returning id`;
    await tx`insert into media_plan_guests(plan_id,user_id) select ${row!.id},unnest(${tx.array(wanted.friends, 'UUID')}::uuid[])`;
    if ('startsAt' in wanted) await remindAt(tx as Tx, userId, row!.id, wanted.startsAt, wanted.remind);
    await tellGuests(tx as Tx, wanted.friends, { id: row!.id, workId: wanted.titles[0]! }, userId, 'asked', { title: `${await nameOf(tx as Tx, userId)} asks you along`, body: invited({ slots: slotsOf(wanted), at: startOf(wanted) }) });
    return row!.id;
  });
  return plannedParty(userId, id);
}

/** Whatever happens to a party after it was planned. Only the host changes it, and only whoever is asked answers. */
export async function partyCommand(userId: string, id: string, input: unknown) {
  await enabled(userId);
  v.parse(uuid, id);
  const data = v.parse(commandSchema, input), db = getSql();
  await db.begin(async (raw) => {
    const tx = raw as Tx, config = await enabled(userId, tx);
    const [row] = await tx<{ id: string; workId: string; hostId: string; startsAt: Date; titles: string[]; slots: string[]; remind: number; lets: PlannedParty['lets']; ideas: Record<string, string[]> }[]>`select id,work_id as "workId",user_id as "hostId",starts_at as "startsAt",titles,slots,remind,lets,ideas from media_plans where id=${id} and state='scheduled' and titles<>'[]'::jsonb for update`;
    const guests = row ? await tx<{ id: string; answer: PartyAnswer; wish: Date | null }[]>`select user_id as id,answer,wish from media_plan_guests where plan_id=${id} for update` : [];
    const me = guests.find((one) => one.id === userId), facts = row && { id, workId: row.workId };
    if (!row || !facts || (row.hostId !== userId && !me)) throw new AppError(404, 'This party is over, or was called off.');
    const everyone = guests.map((one) => one.id), going = guests.filter(({ answer }) => answer !== 'no').map((one) => one.id);
    /** At one moment now. */
    const settles = async (at: string) => {
      await tx`update media_plans set starts_at=${at}::timestamptz,slots='[]'::jsonb where id=${id}`;
      await remindAt(tx, userId, id, at, row.remind);
    };
    const thinks = (ideas: Record<string, string[]>) => tx`update media_plans set ideas=${text(Object.fromEntries(Object.entries(ideas).filter(([, likes]) => likes.length)))}::text::jsonb where id=${id}`;
    if (data.action === 'answer' || data.action === 'wish' || data.action === 'bring' || data.action === 'like') {
      if (!me) throw new AppError(403, 'Only someone who is asked can answer.');
      await requireFellows(userId, [row.hostId], tx);
      const name = await nameOf(tx, userId), tell = (what: string, title: string, body?: string) => notify({ userId: row.hostId, kind: 'planning', sourceKey: `plan:${id}:${userId}:${what}`, title, body, data: about(facts, userId) }, tx);
      if (data.action === 'bring') {
        if (!row.lets.bring) throw new AppError(403, 'Only the host asks people to this party.');
        if (everyone.includes(data.friendId) || data.friendId === row.hostId) return;
        if (everyone.length >= most.asked) throw new AppError(409, 'That is as many as fit in a party.');
        // Whoever is in a party is a friend of its host, as in one that is on already.
        await requireFellows(userId, [data.friendId], tx);
        await requireAskable(tx, row.hostId, [data.friendId]);
        await tx`insert into media_plan_guests(plan_id,user_id) values(${id},${data.friendId})`;
        await tellGuests(tx, [data.friendId], facts, row.hostId, 'asked', { title: `${await nameOf(tx, row.hostId)} asks you along`, body: invited({ slots: row.slots, at: row.startsAt }) });
        return void (await tell(`bring:${data.friendId}`, `${name} brings ${await nameOf(tx, data.friendId)}`));
      }
      if (data.action === 'like') {
        const likes = row.ideas[data.titleId] ?? [], first = !likes.length;
        if (likes.includes(userId) === data.on) return;
        if (!data.on) return void (await thinks({ ...row.ideas, [data.titleId]: likes.filter((one) => one !== userId) }));
        if (!row.lets.suggest) throw new AppError(403, 'Only the host picks what is on.');
        if (row.titles.includes(data.titleId)) return;
        if (first && Object.keys(row.ideas).length >= most.ideas) throw new AppError(409, 'There are enough suggestions already.');
        await requireTitles(tx, config, [data.titleId]);
        await thinks({ ...row.ideas, [data.titleId]: [...likes, userId] });
        // Who else would like it stands on it. Only something new is worth a note.
        if (first) await tell(`idea:${data.titleId}`, `${name} suggests something`, (await tx<{ title: string }[]>`select title from media where id=${data.titleId} union all select title from music_works where id=${data.titleId} union all select title from reading_works where id=${data.titleId}`)[0]?.title);
        return;
      }
      if (data.action === 'wish') {
        if (row.slots.length) throw new AppError(409, 'You can choose out of several times.');
        if (data.at === null) { await tx`update media_plan_guests set wish=null,updated_at=now() where plan_id=${id} and user_id=${userId}`; return; }
        await tx`update media_plan_guests set wish=${data.at}::timestamptz,answer='asked',updated_at=now() where plan_id=${id} and user_id=${userId}`;
        await replaces(tx, [userId], id);
        return void (await tell(`wish:${data.at}`, `${name} asks for another time`, said(data.at)));
      }
      const chosen = data.answer === 'yes' ? once((data.slots ?? []).map((slot) => new Date(slot).toISOString())) : [];
      if (row.slots.length && data.answer === 'yes' && (!chosen.length || chosen.some((slot) => !row.slots.includes(slot)))) throw new AppError(400, 'Pick at least one of the times.');
      const answered = { answer: data.answer, slots: row.slots.length ? chosen : [] };
      await tx`update media_plan_guests set answer=${answered.answer},slots=${text(answered.slots)}::text::jsonb,wish=null,updated_at=now() where plan_id=${id} and user_id=${userId}`;
      if (data.answer === 'no') await thinks(Object.fromEntries(Object.entries(row.ideas).map(([title, likes]) => [title, likes.filter((one) => one !== userId)])));
      await replaces(tx, [userId], id);
      if (me.answer === data.answer && !row.slots.length) return;
      return void (await tell(data.answer, data.answer === 'no' ? `${name} can’t come` : row.slots.length ? `${name} chose when` : `${name} is coming`));
    }
    if (row.hostId !== userId) throw new AppError(403, 'Only the host can change this party.');
    const host = await nameOf(tx, userId);
    switch (data.action) {
      case 'off':
        await tx`update media_plans set state='cancelled' where id=${id}`;
        await remindAt(tx, userId, id);
        await replaces(tx, [userId], id);
        return tellGuests(tx, going, facts, userId, 'off', { title: `${host} called off the party`, body: undefined });
      case 'ask': {
        if (everyone.includes(data.friendId)) return;
        if (everyone.length >= most.asked) throw new AppError(409, 'That is as many as fit in a party.');
        await requireAskable(tx, userId, [data.friendId]);
        await tx`insert into media_plan_guests(plan_id,user_id) values(${id},${data.friendId})`;
        return tellGuests(tx, [data.friendId], facts, userId, 'asked', { title: `${host} asks you along`, body: invited({ slots: row.slots, at: row.startsAt }) });
      }
      case 'take': {
        if (row.titles.includes(data.titleId)) return;
        if (!row.ideas[data.titleId]) throw new AppError(409, 'Nobody suggests that anymore.');
        if (row.titles.length >= most.titles) throw new AppError(409, 'That is as much as fits in a night.');
        await requireTitles(tx, config, [data.titleId]);
        await tx`update media_plans set titles=${text([...row.titles, data.titleId])}::text::jsonb where id=${id}`;
        await thinks({ ...row.ideas, [data.titleId]: [] });
        await replaces(tx, [userId], id);
        return tellGuests(tx, going, facts, userId, `change:${crypto.randomUUID()}`, { title: `${host} changed what’s on`, body: invited({ slots: row.slots, at: row.startsAt }) });
      }
      case 'settle': {
        if (!row.slots.includes(data.at)) throw new AppError(400, 'Pick one of the times you offered.');
        await settles(data.at);
        // Whoever said they can make it comes. Whoever chose other times is asked once more, for this one.
        await tx`update media_plan_guests set answer=case when answer='no' then 'no' when slots @> ${text([data.at])}::text::jsonb then 'yes' else 'asked' end,updated_at=now() where plan_id=${id}`;
        return tellGuests(tx, going, facts, userId, `at:${data.at}`, { title: `${host} picked the time`, body: said(data.at) });
      }
      case 'move': case 'keep': {
        const guest = guests.find((one) => one.id === data.friendId);
        if (!guest?.wish) throw new AppError(409, 'Nobody asks for another time anymore.');
        await tx`update media_plan_guests set wish=null,answer=${data.action === 'move' ? 'yes' : 'asked'},updated_at=now() where plan_id=${id} and user_id=${guest.id}`;
        await replaces(tx, [userId], id);
        if (data.action === 'keep') return tellGuests(tx, [guest.id], facts, userId, `kept:${guest.wish.toISOString()}`, { title: `${host} keeps the time`, body: said(row.startsAt) });
        const at = new Date(guest.wish).toISOString();
        if (Date.parse(at) < Date.now()) throw new AppError(409, 'That time has passed.');
        await settles(at);
        return tellGuests(tx, going, facts, userId, `at:${at}`, { title: `${host} moved the party`, body: said(at) });
      }
      case 'change': {
        const wanted = data.plan, at = startOf(wanted), slots = slotsOf(wanted);
        await requireTitles(tx, config, wanted.titles);
        const fresh = wanted.friends.filter((one) => !everyone.includes(one)), left = everyone.filter((one) => !wanted.friends.includes(one)), stay = going.filter((one) => !left.includes(one));
        await requireAskable(tx, userId, wanted.friends);
        const otherTime = text(slots) !== text(row.slots) || (!slots.length && new Date(row.startsAt).toISOString() !== at), otherTitles = text(wanted.titles) !== text(row.titles);
        await tx`update media_plans set work_id=${wanted.titles[0]!},name=${wanted.name},titles=${text(wanted.titles)}::text::jsonb,pause=${wanted.pause},starts_at=${at}::timestamptz,slots=${text(slots)}::text::jsonb,note=${wanted.note},look=${wanted.look},lets=${text(wanted.lets)}::text::jsonb,remind=${wanted.remind} where id=${id}`;
        await remindAt(tx, userId, id, slots.length ? undefined : at, wanted.remind);
        if (left.length) await thinks(Object.fromEntries(Object.entries(row.ideas).map(([title, likes]) => [title, likes.filter((one) => !left.includes(one))])));
        if (left.length) await tx`delete from media_plan_guests where plan_id=${id} and user_id=any(${tx.array(left, 'UUID')}::uuid[])`;
        if (fresh.length) await tx`insert into media_plan_guests(plan_id,user_id) select ${id},unnest(${tx.array(fresh, 'UUID')}::uuid[])`;
        const now = { id, workId: wanted.titles[0]! }, key = crypto.randomUUID();
        // A yes was to that time, so with another one everyone answers again.
        if (otherTime) await tx`update media_plan_guests set answer='asked',slots='[]'::jsonb,wish=null,updated_at=now() where plan_id=${id}`;
        await tellGuests(tx, left.filter((one) => going.includes(one)), facts, userId, 'off', { title: `${host} called off the party`, body: undefined });
        await tellGuests(tx, fresh, now, userId, 'asked', { title: `${host} asks you along`, body: invited({ slots, at }) });
        if (otherTime) await tellGuests(tx, stay, now, userId, `change:${key}`, { title: `${host} moved the party`, body: invited({ slots, at }) });
        else if (otherTitles) await tellGuests(tx, stay, now, userId, `change:${key}`, { title: `${host} changed what’s on`, body: invited({ slots, at }) });
      }
    }
  });
  if (data.action === 'off' || (data.action === 'answer' && data.answer === 'no')) return { gone: true };
  return plannedParty(userId, id);
}

/** Whoever comes to a planned party, for its reminder. */
export async function comingTo(planId: string) {
  return (await getSql()<{ id: string }[]>`select g.user_id as id from media_plan_guests g join media_plans p on p.id=g.plan_id join users u on u.id=g.user_id
    where g.plan_id=${planId} and coast_fellows(g.user_id,p.user_id) and g.answer='yes' and not u.disabled and coast_feature_enabled(g.user_id,'parties')`).map(({ id }) => id);
}

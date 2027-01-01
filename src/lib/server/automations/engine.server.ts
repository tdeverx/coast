// What runs an automation. Something sets it off (a request, a time, someone watching), and from there its steps are walked one by
// one: a check takes one of its ways, a wait or a question puts the run down until it is time or someone answered, and what it does
// is done through what Coast already has (the queue for Seerr and for tasks, notes, exceptions). A run is kept in the database under
// a key of its own, so the same thing never starts twice, also not after a restart, and everything it does can be done again
// without doing it twice. It only writes down what it would do while it is in "Try out". A step that fails ends its run with the
// reason, and nothing else waits for it.
import { blockOf } from '#lib/automations/blocks.js';
import { hooked, runs as canRun } from '#lib/automations/hooked.js';
import type { Automation } from '#lib/automations/ready.js';
import { looks, sharers } from '#lib/automations/share.js';
import { askedBefore, find, flat, type Step } from '#lib/automations/steps.js';
import { serviceTasks } from '#lib/providers/tasks.js';
import { displayLabel } from '#lib/ui/labels.js';
import { classifyFailure, logDiagnostic } from '../diagnostics';
import { isAway, moveQuota, type Counts, type Outcome } from '#lib/providers/seerr/quotas.server.js';
import { levelOf, reaches, type AdminLevel } from '#lib/auth/admin-areas.js';
import { getConfig } from '../config';
import { getSql } from '../db';
import { notifyMany, type NotificationInput } from '../notifications';
import { AppError } from '../security/errors';
import type { SessionUser } from '../auth';
import { automations, paused } from './store.server';
import { acts, askable } from './acts.server';
import { checks, isDay, playableBy, titleOf, watchesNow } from './checks.server';
import { happened, moments } from './moments.server';
import { lookAtPace, slowAll, type Speed } from './pace.server';
import { runTask, watching } from './tasks.server';

type Sql = ReturnType<typeof getSql>;
export type About = {
  person?: string; title?: string; request?: string; ask?: string;
  /** What they watch, or watched: one viewing, however often its quality changed. */
  session?: string;
  /** They stopped, where it could also be that they began. */
  stopped?: boolean;
  /** How often it went back to asking. */
  round?: number;
  /** Several episodes that came together, in words, and their show. `title` is the first of them. */
  part?: { show: string; words: string };
  /** What failed, or what was asked for, in words. */
  what?: string;
  /** The right that was asked for, or an invitation. */
  right?: string;
  /** Quota left in Seerr when the request came in, and how much of it the request takes. Unknown later on. */
  quota?: number | null; units?: number;
  /** When a wait or a question began, by step. */
  since?: Record<string, string>;
  /** What was answered, by step. */
  answered?: Record<string, string>;
  /** An admin said yes to it going ahead, for one that asks each time. */
  cleared?: boolean;
  /** An automation let the request through. It goes once no other still looks at it. */
  passed?: boolean;
  reminded?: boolean;
  /** Which friends were asked along, and what each of them said. */
  asked?: string[]; came?: Record<string, 'in' | 'out'>;
  /** Requests of theirs this looks at for the first time, and how much of them they watched. They are counted once it is through. */
  lately?: { ids: string[]; watched: number };
};
export type Run = { id?: string; automationId: string; key: string; state: 'going' | 'waiting' | 'asking' | 'done' | 'would' | 'failed'; about: About; atStep: string | null; wakeAt: Date | null; title: string; line: string; ways: string[]; error?: string | null };
type Level = 'good' | 'reduced' | 'low';
const levels: Level[] = ['low', 'reduced', 'good'], levelWord = { good: 'Good', reduced: 'Reduced', low: 'Low' };
const minute = 60_000, hour = 60 * minute, day = 24 * hour;

/** What a walk has at hand. */
type Walk = { db: Sql; now: Date; auto: Automation; run: Run; tries: boolean; said: string[]; names: Map<string, string>; owner?: SessionUser;
  /** Others are still to look at the same thing, so what lets a request go is left to whoever started them all. */
  first?: boolean };
type Out = void | { way: string } | { wait: Date; held?: string } | { ask: Date } | { end: string } | { back: Step };

const nameOf = async (c: Walk, id: string | undefined, table: 'users' | 'media') => {
  if (!id) return table === 'users' ? 'someone' : 'a title';
  if (!c.names.has(id)) {
    const [row] = table === 'users' ? await c.db<{ name: string }[]>`select coalesce(nullif(settings#>>'{profile,displayName}', ''), username) as name from users where id = ${id}`
      : await c.db<{ name: string }[]>`select coalesce((select w.title || ' · S' || e.season_number || ' E' || e.episode_number from episodes e join media w on w.id = e.show_id where e.media_id = ${id}), ${titleOf(c.db, c.db`${id}::uuid`)}) as name`;
    c.names.set(id, row?.name ?? (table === 'users' ? 'someone' : 'a title'));
  }
  return c.names.get(id)!;
};
const who = (c: Walk) => nameOf(c, c.run.about.person, 'users'), what = async (c: Walk) => { const { title, part } = c.run.about; return part ? `${await nameOf(c, part.show, 'media')} · ${part.words}` : nameOf(c, title, 'media'); };
/** Whoever acts where a person has to: the owner. */
async function ownerOf(c: Pick<Walk, 'db' | 'owner'>): Promise<SessionUser> {
  if (c.owner) return c.owner;
  const [row] = await c.db<{ id: string; username: string; email: string | null; settings: SessionUser['settings'] }[]>`select id, username, email, settings from users where owner limit 1`;
  if (!row) throw new AppError(409, 'This server has no owner yet.');
  return (c.owner = { ...row, role: 'admin', owner: true });
}
const since = (c: Walk, step: Step) => new Date((c.run.about.since ??= {})[step.id] ??= c.now.toISOString());
/** Requests of theirs that are ready and that they have not begun. */
const unstarted = async (db: Sql, person: string) => Number((await db`select count(*)::int as many from media_requests r
  where r.user_id = ${person} and r.state = 'available' and not exists (select 1 from tracking_state t where t.user_id = r.user_id and t.media_id = r.media_id
    and (t.watched or t.position_seconds > 0 or t.completed_episodes > 0 or t.play_count > 0))`)[0]?.many ?? 0);
export const standingOf = async (db: Sql, person: string): Promise<Level> => (await db<{ level: Level }[]>`select coalesce(by_hand, level) as level from account_standing where user_id = ${person}`)[0]?.level ?? 'good';
/** How much they watched of what they asked for: the last so many requests that have been ready for long enough, where one episode counts as it is set. */
export async function habitOf(db: Sql, person: string, last: number, days: number, one: number) {
  const rows = await db<{ kind: string; watched: boolean | null; position: number | null; episodes: number | null }[]>`
    select m.kind, t.watched, t.position_seconds as position, t.completed_episodes as episodes from media_requests r join media m on m.id = r.media_id
    left join tracking_state t on t.user_id = r.user_id and t.media_id = r.media_id
    where r.user_id = ${person} and r.state = 'available' and r.ready_at <= now() - make_interval(days => ${days}) order by r.ready_at desc limit ${last}`;
  const watched = rows.reduce((sum, row) => sum + partOf(row, one), 0);
  return { watched, of: rows.length };
}
/** What they did with the requests nobody has counted yet. What others asked for already took none of theirs, so it doesn't count. A watched one counts right away, any other once it has been ready for so many days. */
export async function latelyOf(db: Sql, person: string, days: number, one: number) {
  const rows = await db<{ id: string; kind: string; due: boolean; watched: boolean | null; position: number | null; episodes: number | null }[]>`
    select r.id, m.kind, r.ready_at <= now() - make_interval(days => ${days}) as due, t.watched, t.position_seconds as position, t.completed_episodes as episodes from media_requests r join media m on m.id = r.media_id
    left join tracking_state t on t.user_id = r.user_id and t.media_id = r.media_id
    where r.user_id = ${person} and r.state = 'available' and r.ready_at is not null and r.counted_at is null and not r.joined`;
  const all = rows.map((row) => ({ ...row, part: partOf(row, one) })).filter(({ due, part }) => due || part === 1);
  return { ids: all.map(({ id }) => id), watched: all.reduce((sum, { part }) => sum + part, 0) };
}
/** How much of one request they watched, from nothing to 1. */
const partOf = (row: { kind: string; watched: boolean | null; position: number | null; episodes: number | null }, one: number) =>
  (row.kind === 'show' ? ((row.episodes ?? 0) >= 2 || row.watched ? 1 : row.episodes === 1 ? one : 0) : row.watched || (row.position ?? 0) > 0 ? 1 : 0);
/** What one episode counts for, as it is set. */
const episode = (step: Step) => ({ watched: 1, half: 0.5, 'not-watched': 0 }[`${step.set.one}`] ?? 0.5);
/** How many titles the friends of each of them watched this week, as far as those friends let them see. */
async function friendsWatched(db: Sql, people: string[]) {
  const rows = await db<{ id: string; many: number }[]>`with pairs as materialized (
      select r.id, u.id as friend from users r join friendships f on f.state = 'accepted' and r.id in (f.user_a, f.user_b) join users u on u.id = case when f.user_a = r.id then f.user_b else f.user_a end
      where r.id = any(${people}::uuid[]) and coast_feature_enabled(r.id, 'social') and coast_feature_enabled(u.id, 'social') and social_visible(u.id, r.id, 'activity', 'screen'))
    select p.id, count(distinct coalesce(e.show_id, t.media_id))::int as many from pairs p join tracking_events t on t.user_id = p.friend and t.action = 'watch' and t.applied and t.merged_into is null
      and t.occurred_at_known and t.occurred_at > now() - interval '7 days' and t.occurred_at <= now()
    join media m on m.id = t.media_id left join episodes e on e.media_id = t.media_id group by p.id`;
  return new Map(rows.map(({ id, many }) => [id, many]));
}
/** Which time it is asked, behind the key of what a step does, so that the next time does it again and the same time doesn't. */
const nth = ({ round }: About) => (round ? `~${round}` : '');
/** A note to people, kept under the run and the step so that sending it again changes nothing. */
async function tell(c: Walk, step: Step, to: string[], kind: string, title: string, body?: string, persistent = false, actor?: string) {
  const { about } = c.run, opens = about.part?.show ?? about.title, base = { kind, title, body, level: persistent ? 'persistent' as const : undefined };
  const notes: NotificationInput[] = to.map((userId) => ({ ...base, userId, sourceKey: `automation:${c.run.id}:${step.id}${nth(about)}`,
    data: { actorId: actor ?? about.person ?? userId, subjectId: c.run.id!, destination: opens ? `/media/${opens}` : '/for-you', ...(opens ? { workId: opens } : {}) } }));
  await notifyMany(notes, c.db);
}
/** The admins who get far enough into Automations: the owner, and the others when the owner lets admins that far. */
const admins = async (db: Sql, level: AdminLevel = 'view') => {
  const others = reaches((await getConfig()).adminAreas.automations, level);
  return (await db<{ id: string }[]>`select id from users where role = 'admin' and not disabled and coalesce(membership_expires_at > now(), true) and (owner or ${others})`).map(({ id }) => id);
};
/** Everyone with an account of their own that is open. */
const everyone = async (db: Sql) => (await db<{ id: string }[]>`select id from users where not disabled and coalesce(membership_expires_at > now(), true) and password_hash is not null`).map(({ id }) => id);
/** The friends of whoever the automation belongs to, which is the owner. */
const friendsOf = async (db: Sql, id: string) => (await db<{ id: string }[]>`select u.id from friendships f join users u on u.id = case when f.user_a = ${id} then f.user_b else f.user_a end
  where f.state = 'accepted' and ${id}::uuid in (f.user_a, f.user_b) and not u.disabled and coalesce(u.membership_expires_at > now(), true) and coast_feature_enabled(u.id, 'social') and coast_feature_enabled(${id}::uuid, 'social')`).map((one) => one.id);
const clock = (at: string, from: Date) => { const [h, m] = at.split(':').map(Number), next = new Date(from); next.setHours(h, m, 0, 0); if (next <= from) next.setDate(next.getDate() + 1); return next; };

const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
/** Limits in words. What has none is left out. */
const countsWords = ({ movie, tv }: Counts) => [movie && many(movie, 'movie', 'movies'), tv && many(tv, 'season', 'seasons')].filter(Boolean).join(' and ');
const within = (days: number) => (days ? ` every ${days === 1 ? 'day' : `${days} days`}` : ' in all');
const daysWords = (to: Counts, days: Counts) => (to.movie && to.tv && days.movie !== days.tv ? `${countsWords({ movie: to.movie, tv: 0 })}${within(days.movie)} and ${countsWords({ movie: 0, tv: to.tv })}${within(days.tv)}` : `${countsWords(to)}${within(to.movie ? days.movie : days.tv)}`);
/** Takes the step a block says, or only looks where it would lead. */
const toQuota = (c: Walk, { id, block, set }: Step, tries: boolean) => moveQuota(c.db, c.run.about.person!, { run: `${c.run.id ?? c.run.key}:${id}`, way: block === 'more-quota' ? 'more' : 'less', by: +set.by, to: +(block === 'more-quota' ? set.most : set.least),
  watched: c.run.about.lately?.watched ?? 0, of: c.run.about.lately?.ids.length ?? 0 }, tries);
/** Why nothing changed. */
const unmoved = async (c: Walk, step: Step, { is }: Outcome) => `${await who(c)} ${is === 'none' ? 'has no account in Seerr' : is === 'free' ? 'has no limit in Seerr' : is === 'hand' ? 'was set by hand, so nothing changes' : step.block === 'more-quota' ? 'has the most already' : 'has the least already'}`;
async function quotaStep(c: Walk, step: Step): Promise<Out> {
  let out: Outcome;
  try { out = await toQuota(c, step, false); }
  catch (cause) {
    // Seerr may be back in an hour. After a day it is said that it failed, and what they watched counts next time.
    if (!isAway(cause) || c.now.getTime() - since(c, step).getTime() >= day) throw isAway(cause) ? new AppError(502, 'Seerr did not answer for a day.') : cause;
    c.said.push('Waits until Seerr answers');
    return { wait: new Date(c.now.getTime() + hour) };
  }
  if (out.is !== 'moved') { c.said.push(await unmoved(c, step, out)); return; }
  const up = step.block === 'more-quota', { from, to, days } = out, by = Math.max(Math.abs(to.movie - from.movie), Math.abs(to.tv - from.tv)), { ids = [], watched = 0 } = c.run.about.lately ?? {};
  await tell(c, step, [c.run.about.person!], 'automation', up ? (by === 1 ? 'You get one more request' : `You get ${by} more requests`) : by === 1 ? 'You get one request less' : `You get ${by} requests less`,
    `${ids.length ? `You watched ${watched} of the last ${ids.length} you asked for. ` : ''}Now it’s ${daysWords(to, days)}.${up ? '' : ' Watch what you ask for and it goes up again.'}`);
  c.said.push(`${await who(c)} went from ${countsWords(from)} to ${countsWords(to)}`);
}

/** Whoever it is about, or the owner when it is about nobody. */
const subjectOf = async (c: Walk) => c.run.about.person ?? (await ownerOf(c)).id;
/** The checks that only look something up. */
const lookups = Object.fromEntries(Object.entries(checks).map(([id, check]) => [id, async (c: Walk, step: Step): Promise<Out> =>
  ({ way: await check({ db: c.db, now: c.now, about: c.run.about, person: await subjectOf(c), owner: (await ownerOf(c)).id }, step.set) ? 'yes' : 'no' })]));

/** What it does through what Coast has elsewhere. Without something chosen there is nothing to do it with. */
const doing = Object.fromEntries(Object.entries(acts).map(([id, act]) => [id, async (c: Walk, step: Step): Promise<Out> => {
  if (blockOf(id).options?.some((option) => option.kind === 'choice' && option.from && step.set[option.id] === 'none')) { c.said.push(`Left out: nothing is chosen for “${blockOf(id).label}”`); return; }
  const { about } = c.run, owner = await ownerOf(c), to = step.set.who;
  c.said.push(await act({ db: c.db, now: c.now, about, owner, auto: c.auto, person: await subjectOf(c), key: `${c.run.id}:${step.id}${nth(about)}`, began: since(c, step), who: () => who(c), what: () => what(c),
    people: async () => (to === 'everyone' ? everyone(c.db) : to === 'admins' ? admins(c.db) : to === 'me' ? [owner.id] : about.person ? [about.person] : []) }, step.set));
}]));

/** Where the question who is in leads, once that is clear. */
const enough = ({ asked = [], came = {} }: About, least: number): { way: string } | undefined => {
  const said = Object.values(came), yes = said.filter((one) => one === 'in').length;
  return yes >= least ? { way: 'enough-are-in' } : yes + asked.length - said.length < least ? { way: 'too-few' } : undefined;
};
/** What each block does when a run reaches it. `again` says the run was put down here before. What isn't here Coast can't do yet. */
const does: Record<string, (c: Walk, step: Step, again: boolean) => Promise<Out>> = {
  // Checks
  ...lookups,
  quota: async (c, step) => {
    const { quota, units = 1 } = c.run.about;
    return { way: quota === undefined || quota === null || quota >= Math.max(units, +step.set.least) ? 'yes' : 'no' };
  },
  started: async (c, step) => ({ way: (await unstarted(c.db, c.run.about.person!)) <= +step.set.open ? 'yes' : 'no' }),
  habit: async (c, step) => {
    const { watched, of } = await habitOf(c.db, c.run.about.person!, +step.set.last, +step.set.days, episode(step));
    const part = of ? watched / of : 1, way = part >= 0.7 ? 'most' : part >= 0.4 ? 'some' : 'few';
    await c.db`insert into account_standing(user_id, worked, watched, "of", worked_at) values(${c.run.about.person!}, ${{ most: 'good', some: 'reduced', few: 'low' }[way]}, ${watched}, ${of}, now())
      on conflict (user_id) do update set worked = excluded.worked, watched = excluded.watched, "of" = excluded."of", worked_at = now()`;
    return { way };
  },
  lately: async (c, step) => {
    const found = (c.run.about.lately = await latelyOf(c.db, c.run.about.person!, +step.set.days, episode(step))), part = found.watched / (found.ids.length || 1);
    return { way: !found.ids.length ? 'nothing-new' : part >= 0.7 ? 'watched-most' : part >= 0.4 ? 'watched-some' : 'watched-few' };
  },
  standing: async (c, step) => ({ way: levels.indexOf(await standingOf(c.db, c.run.about.person!)) >= levels.indexOf(step.set.level as Level) ? 'yes' : 'no' }),
  title: async (c, step) => {
    const [row] = await c.db<{ kind: string; minutes: number | null }[]>`select w.kind, m.runtime_minutes as minutes from works w left join media m on m.id = w.id where w.id = ${c.run.about.title!}`;
    const kinds = step.set.kinds as string[];
    return { way: row && (!kinds.length || kinds.includes(kindOf(row.kind))) && (row.minutes ?? 0) <= +step.set.long ? 'yes' : 'no' };
  },
  hours: async (c, step) => {
    const at = c.now.getHours() * 60 + c.now.getMinutes(), [from, to] = [step.set.from, step.set.to].map((one) => { const [h, m] = `${one}`.split(':').map(Number); return h * 60 + m; });
    return { way: (from <= to ? at >= from && at < to : at >= from || at < to) ? 'yes' : 'no' };
  },
  streams: async (c, step) => ({ way: (await watching(c.db)) <= +step.set.streams ? 'yes' : 'no' }),

  // Waits
  wait: async (c, step) => { const until = new Date(since(c, step).getTime() + +step.set.for * hour); return until > c.now ? { wait: until, held: 'wait' } : undefined; },
  until: async (c, step, again) => { const until = clock(`${step.set.at}`, since(c, step)); return !again || until > c.now ? { wait: until, held: 'wait' } : undefined; },
  'until-quiet': async (c, step) => (c.now.getTime() - since(c, step).getTime() < +step.set.latest * hour && (await watching(c.db)) > +step.set.streams ? { wait: new Date(c.now.getTime() + minute) } : undefined),
  'until-watched': async (c, step) => {
    const before = find(c.auto.steps, step.id)!.before.findLast(({ block }) => block === 'started'), open = before ? +before.set.open : 0;
    return (await unstarted(c.db, c.run.about.person!)) > open ? (since(c, step), { wait: new Date(c.now.getTime() + 10 * minute), held: 'watch' }) : undefined;
  },
  // Coast can't see their quota from here. So the first time it waits a little, and after that it lets the request go to Seerr,
  // whose "no" puts the run down here again. Requests of one person go in their turn.
  'until-quota': async (c, step, again) => {
    const { request, person } = c.run.about;
    if (!again) return since(c, step), { wait: new Date(c.now.getTime() + 30 * minute), held: 'quota' };
    const [ahead] = await c.db`select 1 from request_holds h join media_requests r on r.id = h.request_id where r.user_id = ${person!} and h.released_at is null and h.why = 'quota'
      and h.request_id <> ${request!} and (h.turn, h.request_id) < (select turn, request_id from request_holds where request_id = ${request!}) limit 1`;
    return ahead ? { wait: new Date(c.now.getTime() + 10 * minute), held: 'quota' } : undefined;
  },

  'until-day': async (c, step) => {
    if (isDay([`${step.set.day}`], c.now)) return;
    const next = new Date(c.now.getFullYear(), c.now.getMonth(), c.now.getDate() + 1);
    while (!isDay([`${step.set.day}`], next)) next.setDate(next.getDate() + 1);
    return { wait: next, held: 'wait' };
  },
  'until-there': async (c) => {
    const title = c.run.about.title!;
    if (await playableBy(c.db, await subjectOf(c), title)) return;
    return (await c.db`select 1 from works where id = ${title}`).length ? { wait: new Date(c.now.getTime() + 10 * minute), held: 'wait' } : { end: 'The title is gone' };
  },
  'until-done': async (c) => (await watchesNow(c.db, c.run.about.person!, c.now) ? { wait: new Date(c.now.getTime() + minute), held: 'wait' } : undefined),
  'until-back': async (c, step) => {
    const [seen] = await c.db`select 1 from users u where u.id = ${c.run.about.person!} and greatest((select active_at from user_presence where user_id = u.id), (select seen_at from visits where user_id = u.id)) > ${since(c, step)}`;
    return seen ? undefined : { wait: new Date(c.now.getTime() + 5 * minute), held: 'wait' };
  },

  // Questions
  question: async (c, step, again) => {
    const ends = new Date(since(c, step).getTime() + +step.set.days * day), { person, title } = c.run.about;
    if (!again) await tell(c, step, [person!], 'automation-ask', `${step.set.words}`.trim() || 'Yes or no?', title ? await what(c) : undefined, true);
    return c.now >= ends ? { way: 'no-answer' } : { ask: ends };
  },
  keep: async (c, step, again) => {
    const { person, title } = c.run.about, asked = since(c, step), name = await what(c);
    // Someone else in the middle of it gets as long again from when they last watched.
    const [other] = await c.db<{ at: Date }[]>`select max(last_watched_at) as at from tracking_state where user_id <> ${person!} and media_id = ${title!} and last_watched_at > ${asked} and last_watched_at <= ${c.now}`;
    const ends = new Date((other?.at ?? asked).getTime() + +step.set.days * day);
    if (!again) await tell(c, step, [person!], 'automation-keep', `Still want to watch ${name}?`, `Nobody has watched it yet. Say so or start it within ${step.set.days} days and it stays.`, true);
    const [seen] = await c.db`select 1 from tracking_state where user_id = ${person!} and media_id = ${title!} and last_watched_at > ${asked}`;
    if (seen && step.set.watched === 'keep-it') return { way: 'keep-it' };
    if (c.now >= ends) return { way: 'no-answer' };
    const last = new Date(ends.getTime() - +step.set.last * day);
    if (c.now >= last && !c.run.about.reminded) {
      c.run.about.reminded = true;
      await tell(c, { ...step, id: `${step.id}.last` }, [person!], 'automation-keep', `Still want to watch ${name}?`, `${step.set.last} days are left to say so.`, true);
    }
    return { ask: c.now < last ? last : ends };
  },
  // No answer is no "drop": it changes nothing.
  pick: async (c, step, again) => {
    const ends = new Date(since(c, step).getTime() + +step.set.days * day);
    if (!again) await tell(c, step, [await subjectOf(c)], 'automation-pick', `Keep, pause or drop ${await what(c)}?`, undefined, true);
    return c.now >= ends ? { end: 'Nobody answered' } : { ask: ends };
  },
  // It asks the owner's friends, each for themselves. Whoever doesn't answer isn't in.
  'who-is-in': async (c, step, again) => {
    const { about } = c.run, ends = new Date(since(c, step).getTime() + +step.set.days * day), least = +step.set.least;
    if (!again) {
      const owner = await ownerOf(c);
      about.came = {}; about.asked = await askable(c.db, owner.id);
      if (about.asked.length < least) { c.said.push(`Only ${many(about.asked.length, 'friend', 'friends')} can be asked`); return { way: 'too-few' }; }
      await tell(c, step, about.asked, 'automation-in', about.title ? `Who’s in for ${await what(c)}?` : 'Who’s in for a party?', `${await nameOf(c, owner.id, 'users')} asks`, true, owner.id);
      return { ask: ends };
    }
    // Someone may have answered just as the time ran out.
    about.came = (await c.db<{ came: About['came'] }[]>`select about->'came' as came from automation_runs where id = ${c.run.id!}`)[0]?.came ?? about.came;
    return enough(about, least) ?? (c.now >= ends ? { way: 'too-few' } : { ask: ends });
  },
  admin: async (c, step, again) => {
    const ends = new Date(since(c, step).getTime() + +step.set.days * day);
    if (!again) await tell(c, step, await admins(c.db, 'change'), 'automation-admin', `${c.auto.name}: ${await subject(c)}`, 'Approve or decline it in Automations.', true);
    return c.now >= ends ? { way: 'no-answer' } : { ask: ends };
  },
  still: async (c, step, again) => {
    const ends = new Date(since(c, step).getTime() + +step.set.for * minute), { session, person } = c.run.about;
    const [live] = session ? await c.db`select 1 from playback_sessions where coalesce(viewing_id, id) = ${session} and state = 'active' and updated_at > now() - interval '2 minutes' limit 1` : [];
    if (!live) return { end: 'They had stopped watching already' };
    if (!again) await tell(c, step, [person!], 'automation-still', 'Still watching?', undefined, true);
    return c.now >= ends ? { way: 'no-answer' } : { ask: ends };
  },

  // What it does
  ...doing,
  // Letting a request through is this automation's yes. It goes to Seerr once no other automation still looks at it.
  approve: async (c) => {
    c.run.about.passed = true;
    const sent = !c.first && await settle(c.db, c.run.about.request!, c.auto.id, c.run.id);
    c.said.push(sent ? `Sent to Seerr for ${await who(c)}` : c.first ? `Let through for ${await who(c)}` : `Let through for ${await who(c)}. Another automation still looks at it`);
  },
  decline: async (c, step) => {
    const { request, person } = c.run.about, name = await what(c);
    await c.db.begin(async (tx) => {
      await tx`update media_requests set state = 'declined', updated_at = now() where id = ${request!} and external_id is null and state = 'pending'`;
      await tx`update request_holds set released_at = now() where request_id = ${request!} and released_at is null`;
    });
    await tell(c, step, [person!], 'automation', `${name} was declined`, 'Whoever runs Coast said no to this request.');
    c.said.push(`Declined for ${await who(c)}`);
  },
  note: async (c, step) => {
    const to = step.set.who === 'admins' ? await admins(c.db) : step.set.who === 'me' ? [(await ownerOf(c)).id] : step.set.who === 'everyone' ? await everyone(c.db)
      : step.set.who === 'friends' ? await friendsOf(c.db, (await ownerOf(c)).id) : c.run.about.person ? [c.run.about.person] : [];
    if (!to.length && step.set.who === 'whoever-it-is-about') { c.said.push('This is about nobody, so nobody was told'); return; }
    const said = `${step.set.words}`.trim(), { title, stopped, person } = c.run.about, tells = happened[c.auto.steps[0].block];
    const about = c.run.about.what ?? tells?.(to.length === 1 && to[0] === person, await who(c), await what(c)) ?? (c.auto.steps[0].block === 'audience' ? `${await who(c)} ${stopped ? 'stopped watching' : 'started'} ${await what(c)}` : undefined);
    await tell(c, step, to, 'automation', said || about || (title ? `${await what(c)} is ready` : c.auto.name), said && title && c.auto.steps[0].block !== 'quiet' ? await what(c) : said && about ? about : undefined);
    c.said.push(step.set.who === 'admins' ? 'Told the admins' : step.set.who === 'me' ? 'Told the owner' : step.set.who === 'everyone' || step.set.who === 'friends' ? `Told ${to.length === 1 ? 'one person' : `${to.length} people`}` : `Told ${await who(c)}`);
  },
  set: async (c, step) => {
    const person = c.run.about.person!, now = await standingOf(c.db, person);
    const to = step.set.level === 'down' ? levels[Math.max(0, levels.indexOf(now) - 1)] : (step.set.level as Level);
    await c.db`insert into account_standing(user_id, level) values(${person}, ${to}) on conflict (user_id) do update set level = excluded.level`;
    c.said.push(`${await who(c)} is at ${levelWord[to]}`);
  },
  'more-quota': (c, step) => quotaStep(c, step),
  'less-quota': (c, step) => quotaStep(c, step),
  bitrate: async (c, step) => {
    const { settleAsk, setException } = await import('../auth/people.server'), owner = await ownerOf(c), { person, ask } = c.run.about;
    const until = new Date(since(c, step).getTime() + +step.set.days * day).toISOString(), value = +step.set.to;
    const [asked] = ask ? await c.db<{ right: string; open: boolean }[]>`select "right", settled_at is null as open from access_asks where id = ${ask}` : [];
    // An ask for something else isn't answered by more bitrate. It stays open.
    const open = asked?.right === 'bitrate' && asked.open;
    // What they asked for was answered by hand meanwhile. That answer stands.
    if (ask && !open && (!asked || asked.right === 'bitrate')) { c.said.push(`Someone answered ${await who(c)} already`); return; }
    if (open) await settleAsk(owner, ask!, { grant: true, value, until });
    else await setException(owner, person!, { right: 'bitrate', value, until });
    c.said.push(`${value} Mbps for ${await who(c)}, for ${step.set.days} days`);
  },
  job: async (c, step) => { const { queued } = await runTask(await ownerOf(c), `${step.set.which}`, step.set.speed as Speed); c.said.push(queued ? 'Started the task' : 'The task was running already'); },
  slow: async (c, step) => {
    await slowAll(step.set.to as 'slow' | 'a-stop', +step.set.for, c.auto.id, c.db, c.now);
    c.said.push(`${step.set.to === 'a-stop' ? 'Stopped' : 'Slowed'} all tasks until nobody watches, at most for ${many(+step.set.for, 'hour', 'hours')}`);
  },
  extend: async (c, step) => {
    const { manageAccount } = await import('../auth/account-management.server'), person = c.run.about.person!, kept = (c.run.about.since ??= {}), name = `${step.id}.to`;
    const [row] = await c.db<{ ends: Date | null }[]>`select membership_expires_at as ends from users where id = ${person}`;
    if (!row?.ends) { c.said.push(`${await who(c)}’s membership has no end`); return; }
    // The day is written down first, so that going on after a restart doesn't add it twice.
    if (!kept[name]) { kept[name] = new Date(Math.max(row.ends.getTime(), c.now.getTime()) + +step.set.days * day).toISOString(); await save(c.db, c.run); }
    await manageAccount(await ownerOf(c), person, { action: 'membership', expiresAt: kept[name] });
    c.said.push(`${many(+step.set.days, 'day', 'days')} more for ${await who(c)}`);
  },
  'sign-out': async (c) => {
    const { manageAccount } = await import('../auth/account-management.server');
    await manageAccount(await ownerOf(c), c.run.about.person!, { action: 'revoke-sessions' });
    c.said.push(`Signed ${await who(c)} out everywhere`);
  },
  mark: async (c, step) => {
    const { track } = await import('#lib/core/tracking/service.server.js'), as = `${step.set.as}`, mediaId = c.run.about.title!;
    await track(await subjectOf(c), { mediaId, acknowledged: true, ...(as === 'favourite' ? { action: 'favourite', value: true } : { action: ({ watched: 'watch', 'not-watched': 'unwatch', paused: 'pause' } as const)[as] ?? 'drop' }) });
    c.said.push(`Marked ${await what(c)} as ${blockOf('mark').options!.flatMap((one) => (one.kind === 'choice' ? one.options : [])).find(({ value }) => value === as)!.label.toLowerCase()}`);
  },
  // Only what Coast runs by itself. What someone did by hand is theirs to try again.
  again: async (c) => {
    const { retryAction } = await import('../queue/task-controls.server'), owner = await ownerOf(c);
    const failed = await c.db<{ id: string }[]>`select id from outbox_actions where state = 'failed' and payload ? '_jobPurpose' and kind <> 'benchmark.run' and updated_at > ${new Date(c.now.getTime() - day)} order by updated_at desc limit 20`;
    let going = 0;
    for (const { id } of failed) going += await retryAction(owner, id).then(() => 1, () => 0);
    c.said.push(going ? `Tries ${many(going, 'task', 'tasks')} again` : 'Nothing to try again');
  },
  // It stays for so many days, and then goes back to the question it came from.
  save: async (c, step) => {
    const { request, title } = c.run.about, kept = since(c, step), until = new Date(kept.getTime() + +step.set.days * day), back = askedBefore(c.auto.steps, step);
    if (!back) { c.said.push(`${await who(c)} wants to keep it`); return; }
    if (until > c.now) { c.said.push(`${await who(c)} wants to keep it. Asks again in ${many(Math.ceil((until.getTime() - c.now.getTime()) / day), 'day', 'days')}`); return { wait: until }; }
    if (request && !(await c.db`select 1 from media_requests where id = ${request} and state = 'available'`).length) return { end: 'It isn’t there any more' };
    if ((await c.db`select 1 from tracking_state where media_id = ${title!} and last_watched_at > ${kept} limit 1`).length) return { end: 'Somebody watched it' };
    return { back };
  },
  // One that asks first only looks: a yes to one stream is no yes to all that come after it.
  share: async (c, step) => { c.said.push(await divided(c, step, c.auto.how !== 'does')); },
  stop: async (c, step) => {
    const { endPlayback } = await import('#lib/playback/service.server.js'), { person, session } = c.run.about;
    const ended = await endPlayback(person!, { viewing: session, by: c.auto.id });
    if (!ended) { c.said.push(`${await who(c)} wasn’t watching any more`); return; }
    await tell(c, step, [person!], 'automation', 'Your stream was stopped', 'It goes on from where you were when you play it again.');
    c.said.push(`Stopped ${await who(c)}’s stream`);
  },
  'round-up': async (c, step) => {
    const of = step.set.of as string[];
    const [news] = await c.db<{ titles: number; requests: number }[]>`select (select count(*)::int from media where kind in ('movie', 'show') and created_at > now() - interval '7 days') as titles,
      (select count(*)::int from media_requests where state = 'available' and ready_at > now() - interval '7 days') as requests`;
    const parts = [of.includes('new-titles') && news.titles ? `${news.titles} new ${news.titles === 1 ? 'title' : 'titles'}` : '', of.includes('requests') && news.requests ? `${news.requests} ${news.requests === 1 ? 'request is' : 'requests are'} ready` : ''].filter(Boolean);
    const to = step.set.who === 'everyone' ? await everyone(c.db) : [(await ownerOf(c)).id];
    const friends = of.includes('what-friends-watched') ? await friendsWatched(c.db, to) : new Map<string, number>();
    // Everyone has friends of their own, so whoever is told the same hears it together.
    const told = Map.groupBy(to, (id) => { const many = friends.get(id), said = [...parts, ...(many ? [`friends watched ${many} ${many === 1 ? 'title' : 'titles'}`] : [])].join(', '); return said.replace(/^./, (first) => first.toUpperCase()); });
    told.delete('');
    for (const [said, people] of told) await tell(c, step, people, 'automation', 'This week on Coast', said);
    const many = [...told.values()].flat().length;
    c.said.push(many ? `Sent to ${many === 1 ? 'one person' : `${many} people`}` : 'Nothing new to tell');
  },
};
/** What a run is about, in a few words. */
const subject = async (c: Walk) => (c.run.about.title ? `${await what(c)}${c.run.about.person ? ` for ${await who(c)}` : ''}` : c.run.about.person ? await who(c) : c.run.about.what ?? c.auto.name);
/** What it would have done, for "Try out" and for what Coast can't do yet. */
async function would(c: Walk, step: Step): Promise<string> {
  const person = await who(c), { set, block } = step, lower = (words: string) => words.replace(/^./, (first) => first.toLowerCase());
  if (block === 'until-quota') return `Would have held it for ${person} until there is quota`;
  if (block === 'until-watched') return `Would have held it for ${person} until they start one`;
  if (block === 'approve') return `Would have sent it for ${person}`;
  if (block === 'decline') return `Would have declined it for ${person}`;
  if (block === 'set') return set.level === 'down' ? `Would have set ${person} one lower` : `Would have set ${person} to ${levelWord[set.level as Level]}`;
  if (block === 'limit') return `Would have set ${person}’s quota to ${lower(blockOf(block).options![0].kind === 'choice' ? `${set.share}`.replaceAll('-', ' ') : '')}`;
  if (block === 'more-quota' || block === 'less-quota') {
    const out = await toQuota(c, step, true).catch((cause: unknown) => { throw isAway(cause) ? new AppError(502, 'Seerr did not answer') : cause; });
    return out.is === 'moved' ? `Would have taken ${person} from ${countsWords(out.from)} to ${countsWords(out.to)}` : unmoved(c, step, out);
  }
  if (block === 'bitrate') return `Would have given ${person} ${set.to} Mbps for ${set.days} days`;
  if (block === 'save') return `Would have kept ${await what(c)} for ${person}`;
  if (block === 'remove') return `Would have removed ${await what(c)}`;
  if (block === 'share') return divided(c, step, true);
  if (block === 'slow') return `Would have ${set.to === 'a-stop' ? 'stopped' : 'slowed'} all tasks`;
  if (block === 'stop') return `Would have stopped ${person}’s stream`;
  if (block === 'who-is-in') return `Would have asked ${many((await askable(c.db, (await ownerOf(c)).id)).length, 'friend', 'friends')} who is in`;
  if (blockOf(block).as === 'Ask') return `Would have asked ${block === 'admin' ? 'an admin' : person}`;
  return `Would have: ${lower(blockOf(block).label)}`;
}
/** Who gets how much, in words, for "Try out" and for what it did. */
async function divided(c: Walk, step: Step, tries: boolean): Promise<string> {
  if (!sharers(c.auto.steps).some(({ id }) => id === step.id)) return 'Left out: nobody just started or stopped';
  const { divide, spread } = await import('./bandwidth.server'), all = (tries ? await divide(c.auto, c.db, c.now) : await spread(c.db, c.now)) ?? [];
  const parts = all.filter(({ gets }) => gets !== null), words = (bits: number) => `${Math.round(bits / 100_000) / 10} Mbps`;
  if (!all.length) return tries ? 'Nobody was watching' : 'Nobody is watching';
  if (!parts.length) return `${all.length} watching, nobody to share with`;
  const said = await Promise.all(parts.slice(0, 3).map(async ({ person, gets }) => `${await nameOf(c, person, 'users')} ${words(gets!)}`));
  return `${all.length} watching: ${tries ? 'would have given ' : ''}${said.join(', ')}${parts.length > 3 ? ` and ${parts.length - 3} more` : ''}`;
}

/** The automation that shares the bandwidth, when one is on and does it by itself. The first one counts. */
export const sharing = async (db: Sql = getSql()) => (await setOff(db, 'audience')).find((one) => one.how === 'does' && sharers(one.steps).length);
/** The step that shares the bandwidth with this person, when what they watch leads to it. */
export async function sharesWith(auto: Automation, about: About, db: Sql, now: Date): Promise<Step | undefined> {
  if (!await meant(db, auto, { ...about, stopped: auto.steps[0].set.when === 'they-stop' })) return undefined;
  const c: Walk = { db, now, auto, run: { automationId: auto.id, key: '', state: 'going', about, atStep: null, wakeAt: null, title: '', line: '', ways: [] }, tries: true, said: [], names: new Map() };
  const reach = async (list: Step[]): Promise<Step | undefined> => {
    for (const step of list) {
      if (step.block === 'share') return step;
      if (looks.has(step.block)) {
        const out = await does[step.block](c, step, false);
        return reach(step.ways?.find(({ id }) => out && 'way' in out && id === out.way)?.steps ?? []);
      }
      if (blockOf(step.block).as !== 'Then') return undefined;
    }
  };
  return reach(auto.steps.slice(1));
}

/** Lets a held request go to Seerr, once and for all that hold it. The job that sends it is the one Coast has always used. */
export async function release(db: Sql, request: string, by: string) {
  return db.begin(async (tx) => {
    const [held] = await tx`update request_holds set released_at = now(), automation_id = ${by} where request_id = ${request} and released_at is null returning request_id`;
    if (!held) return false;
    const [row] = await tx<{ userId: string; instanceId: string; state: string; sent: string | null }[]>`select user_id as "userId", instance_id as "instanceId", state, external_id as sent from media_requests where id = ${request} for update`;
    if (!row || row.sent || row.state !== 'pending') return false;
    const [connection] = await tx<{ id: string }[]>`select id from provider_connections where user_id = ${row.userId} and instance_id = ${row.instanceId} and status = 'connected' order by created_at limit 1`;
    if (!connection) throw new AppError(409, 'Their Seerr account is no longer connected.');
    await tx`insert into outbox_actions(user_id, connection_id, kind, payload, created_at) values(${row.userId}, ${connection.id}, 'seerr.request', ${JSON.stringify({ requestId: request })}::jsonb, clock_timestamp())`;
    return true;
  });
}

const save = async (db: Sql, run: Run) => {
  const [row] = await db<{ id: string }[]>`insert into automation_runs(automation_id, key, state, about, at_step, wake_at, title, line, ways, error)
    values(${run.automationId}, ${run.key}, ${run.state}, ${JSON.stringify(run.about)}::jsonb, ${run.atStep}, ${run.wakeAt}, ${run.title.slice(0, 160)}, ${run.line.slice(0, 300)}, ${run.ways}, ${run.error ?? null})
    on conflict (key) do update set state = excluded.state, about = excluded.about, at_step = excluded.at_step, wake_at = excluded.wake_at, title = excluded.title, line = excluded.line,
      ways = excluded.ways, error = excluded.error, updated_at = now() returning id`;
  run.id = row.id;
};
/** Why a held request waits, kept with the request so that lists of requests can say it. */
const hold = (db: Sql, c: Walk, why: string) => (c.run.about.request && !c.tries
  ? db`update request_holds set why = ${why}, automation_id = ${c.auto.id}, retry_at = ${c.run.wakeAt ?? c.now} where request_id = ${c.run.about.request} and released_at is null` : undefined);

/** Walks from a step on. Says whether the run was put down. */
async function walk(c: Walk, list: Step[], from = 0, again = false): Promise<boolean> {
  for (let at = from; at < list.length; at += 1) {
    const step = list[at], block = blockOf(step.block), resumed = again && at === from;
    if (block.as === 'When') continue;
    const acts = block.as === 'Then' || block.as === 'Ask' || block.as === 'Wait';
    if (c.tries && acts) {
      c.said.push(await would(c, step));
      // What a wait or a question leads to can't be known without waiting or asking.
      if (block.as !== 'Then') return false;
      continue;
    }
    if (!hooked.has(step.block)) { c.said.push(`Left out: Coast can’t do “${block.label}” yet`); continue; }
    // One that asks first puts the run down before the first thing it would do, until an admin says yes.
    if (c.auto.how === 'ask' && acts && !c.run.about.cleared) {
      const asked = `${step.id}?`, answer = c.run.about.answered?.[asked], ends = new Date(new Date((c.run.about.since ??= {})[asked] ??= c.now.toISOString()).getTime() + 3 * day);
      if (answer === 'accept') c.run.about.cleared = true;
      else if (answer || c.now >= ends) { c.said.push(answer ? 'An admin said no' : 'No admin answered'); return false; }
      else {
        if (!resumed) { await save(c.db, c.run); await tell(c, { ...step, id: asked }, await admins(c.db, 'change'), 'automation-admin', `${c.auto.name}: ${await subject(c)}`, 'It asks first. Approve or decline it in Automations.', true); }
        return put(c, step, 'asking', ends, 'ask');
      }
    }
    const answered = block.as === 'Ask' ? c.run.about.answered?.[step.id] : undefined;
    const out = answered ? { way: answered } : await does[step.block](c, step, resumed);
    if (out && 'end' in out) { c.said.push(out.end); return false; }
    if (out && 'back' in out) {
      // The question and all that came of it start afresh, as another round of the same run.
      const { list, at } = find(c.auto.steps, out.back.id)!, { about } = c.run, again = flat([list[at]]).map(({ id }) => id);
      for (const id of again) { delete about.since?.[id]; delete about.answered?.[id]; }
      c.run.ways = c.run.ways.filter((way) => !again.some((id) => way.startsWith(`${id}/`)));
      Object.assign(about, { reminded: false, round: (about.round ?? 0) + 1 });
      return walk(c, list, at);
    }
    if (out && 'wait' in out) return put(c, step, 'waiting', out.wait, out.held);
    if (out && 'ask' in out) return put(c, step, 'asking', out.ask, 'ask');
    if (out && 'way' in out) {
      c.run.ways.push(`${step.id}/${out.way}`);
      return walk(c, step.ways?.find(({ id }) => id === out.way)?.steps ?? []);
    }
  }
  return false;
}
/** Puts a run down at a step, to be picked up when it is time. */
async function put(c: Walk, step: Step, state: 'waiting' | 'asking', until: Date, held?: string): Promise<boolean> {
  Object.assign(c.run, { state, atStep: step.id, wakeAt: until });
  if (held) await hold(c.db, c, held);
  return true;
}
/** Goes on with a run from where it stands, to its end or to where it is put down next, and keeps what came of it. */
async function go(db: Sql, auto: Automation, run: Run, now: Date, quiet = false, first = false) {
  const c: Walk = { db, now, auto, run, tries: auto.how === 'try', said: [], names: new Map(), first };
  try {
    if (!run.id && auto.how !== 'try') await save(db, run);
    const at = run.atStep ? find(auto.steps, run.atStep) : undefined;
    // A step that is no longer there, because the automation was changed, ends what waited at it.
    const down = run.atStep && !at ? (c.said.push('It was changed while this waited'), false) : await walk(c, at ? at.list : auto.steps, at ? at.at : 0, !!at);
    if (!down) Object.assign(run, { state: c.tries ? 'would' : 'done', atStep: null, wakeAt: null });
    // Each request counts once, and only once what it led to is done. In "Try out" too, so that turning it on starts from there.
    if (!down && run.about.lately) {
      const { ids, watched } = run.about.lately;
      if (ids.length) {
        await db`update media_requests set counted_at = ${now} where id = any(${ids}::uuid[]) and counted_at is null`;
        c.said.push(`Watched ${watched} of ${ids.length}`);
      } else c.said.push('Nothing new to go by');
      delete run.about.lately;
    }
    run.title ||= await subject(c);
    run.line = c.said.filter(Boolean).slice(0, 3).join('. ') || run.line || (down ? '' : 'Nothing to do');
    if (down && !c.said.length) run.line = run.state === 'asking' ? 'Waits for an answer' : 'Waits';
  } catch (cause) {
    const message = cause instanceof AppError ? cause.message : 'Something went wrong';
    Object.assign(run, { state: 'failed', atStep: null, wakeAt: null, error: message, line: `Failed: ${message}` });
    run.title ||= auto.name;
    void logDiagnostic('warn', 'job.failed', { stage: 'automation', failure: classifyFailure(cause) });
  }
  // What only looks at people every day says something when it has something new to say.
  if (!(quiet && run.state !== 'failed' && run.state !== 'waiting' && run.state !== 'asking' && await same(db, run))) await save(db, run);
  return run;
}
const same = async (db: Sql, run: Run) => (await db<{ line: string }[]>`select line from automation_runs where automation_id = ${run.automationId} and about->>'person' is not distinct from ${run.about.person ?? null}
  order by created_at desc limit 1`)[0]?.line === run.line;

const kindOf = (kind: string) => ({ movie: 'films', artist: 'music', album: 'music', track: 'music', book: 'books', audiobook: 'books', comic: 'comics', game: 'games' }[kind] ?? 'series');
/** The right behind each thing someone can ask for. Without a choice it is a higher bitrate. */
const askedFor: Record<string, string> = { 'higher-bitrate': 'bitrate', 'managed-profiles': 'homeProfiles', 'an-invitation': 'invitation',
  'a-library': 'libraries', requests: 'requests', playing: 'playback', parties: 'parties', sharing: 'sharing', converting: 'convert', 'other-hours': 'hours' };
/** Whether what set it off is something this automation is for. */
async function meant(db: Sql, auto: Automation, about: About): Promise<boolean> {
  const { set } = auto.steps[0], { person, title } = about;
  if (person && auto.skips.people.includes(person)) return false;
  if (title && auto.skips.titles.includes(title)) return false;
  const whose = set.whose as string | undefined;
  if (person && whose && whose !== 'everyone') {
    const [row] = await db<{ managed: boolean; id: string }[]>`select password_hash is null as managed, id from users where id = ${person}`;
    if (whose === 'me' ? person !== (await ownerOf({ db })).id : (whose === 'managed-profiles') !== !!row?.managed) return false;
  }
  if (auto.steps[0].block === 'access' && (about.right ?? 'bitrate') !== askedFor[`${set.what ?? 'higher-bitrate'}`]) return false;
  if (auto.steps[0].block === 'audience' && set.when !== 'either' && (set.when === 'they-stop') !== !!about.stopped) return false;
  const kinds = set.kinds as string[] | undefined;
  if (title && kinds?.length) {
    const [row] = await db<{ kind: string }[]>`select kind from works where id = ${title}`;
    if (!row || !kinds.includes(kindOf(row.kind))) return false;
  }
  return true;
}
/** The automations something sets off, that are on and that Coast can run. */
async function setOff(db: Sql, trigger: string, only?: string) {
  const all = (await automations(db)).filter((one) => one.on && one.steps[0]?.block === trigger && canRun(one.steps) && (!only || one.id === only)), going: Automation[] = [];
  for (const one of all) if (!await paused(one, db)) going.push(one);
  return going;
}
/** Something happened that automations start from. Each one it means starts once for it, and goes as far as it gets right away. */
/** `only` names the one automation whose own time has come: each keeps its own clock. */
export async function fire(trigger: string, about: About, key: string, { db = getSql(), now = new Date(), title = '', quiet = false, only }: { db?: Sql; now?: Date; title?: string; quiet?: boolean; only?: string } = {}): Promise<Run[]> {
  const went: Run[] = [];
  for (const auto of await setOff(db, trigger, only)) {
    if (!await meant(db, auto, about)) continue;
    const full = `${auto.id}:${trigger}:${key}`;
    if ((await db`select 1 from automation_runs where key = ${full}`).length) continue;
    went.push(await go(db, auto, { automationId: auto.id, key: full, state: 'going', about: { ...about }, atStep: null, wakeAt: null, title, line: '', ways: [] }, now, quiet, trigger === 'request'));
  }
  return went;
}
/** Picks up the runs whose time has come. */
export async function wake(db: Sql = getSql(), now = new Date()) {
  // One that was under way when Coast stopped is picked up too, from where it last stood. What it did already is not done twice.
  const stale = new Date(now.getTime() - 5 * minute);
  const due = await db<Required<Run>[]>`select id, automation_id as "automationId", key, state, about, at_step as "atStep", wake_at as "wakeAt", title, line, ways from automation_runs
    where state in ('waiting', 'asking') and wake_at <= ${now} or state = 'going' and updated_at < ${stale} order by wake_at nulls first limit 50`;
  if (!due.length) return 0;
  const all = await automations(db);
  for (const run of due) {
    const auto = all.find(({ id }) => id === run.automationId);
    if (!auto) { await db`update automation_runs set state = 'done', line = 'Its automation is gone', wake_at = null, at_step = null where id = ${run.id}`; continue; }
    // While it stands still, what waits keeps waiting.
    if (!auto.on || await paused(auto, db)) { if (run.state !== 'going') await db`update automation_runs set wake_at = ${new Date(now.getTime() + 10 * minute)} where id = ${run.id}`; continue; }
    if (!await claim(db, run.id, stale)) continue;
    await go(db, auto, { ...run, state: 'going' }, now);
  }
  return due.length;
}
/** Takes a run for one walk, so that an answer and the round, or two answers, never go on with the same run together. */
const claim = async (db: Sql, id: string, stale?: Date) => (await db`update automation_runs set state = 'going', updated_at = now() where id = ${id}
  and (state in ('waiting', 'asking') ${stale ? db`or state = 'going' and updated_at < ${stale}` : db``}) returning id`).length > 0;
/** What one of several friends said. They answer on their own, also at the same moment, and the run only goes on once it is clear. */
async function comes(db: Sql, auto: Automation, run: Required<Run>, step: Step, person: string, way: string, now: Date) {
  if (!run.about.asked?.includes(person)) throw new AppError(403, 'This question is for someone else.');
  if (way !== 'in' && way !== 'out') throw new AppError(400, 'Choose one of the answers.');
  const [row] = await db<{ about: About }[]>`update automation_runs set about = about || jsonb_build_object('came', coalesce(about->'came', '{}'::jsonb) || jsonb_build_object(${person}::text, ${way}::text)) where id = ${run.id} and state = 'asking' returning about`;
  if (!row) throw new AppError(404, 'This was answered already.');
  const settled = enough(row.about, +step.set.least), key = `automation:${run.id}:${step.id}%`;
  // Once it is clear, nobody is asked any longer.
  await db`update notifications set kind = 'automation' where source_key like ${key} and kind = 'automation-in' and (${!!settled} or user_id = ${person})`;
  if (!settled || !await claim(db, run.id)) return { ok: true };
  (row.about.answered ??= {})[step.id] = settled.way;
  await go(db, auto, { ...run, about: row.about, state: 'going' }, now);
  return { ok: true };
}
/** An answer to a question a run asked. `way` is "accept" or "decline", or one of the question's own ways. */
export async function answer(actor: SessionUser, id: string, way: string, now = new Date()) {
  const db = getSql();
  const [run] = await db<Required<Run>[]>`select id, automation_id as "automationId", key, state, about, at_step as "atStep", wake_at as "wakeAt", title, line, ways from automation_runs where id = ${id} and state = 'asking'`;
  const auto = run && (await automations(db)).find((one) => one.id === run.automationId), at = auto && run.atStep ? find(auto.steps, run.atStep) : undefined;
  if (!run || !auto || !at) throw new AppError(404, 'This was answered already.');
  const step = at.list[at.at], block = blockOf(step.block), clearing = auto.how === 'ask' && !run.about.cleared;
  if (step.block === 'who-is-in' && !clearing) return comes(db, auto, run, step, actor.id, way, now);
  const admin = clearing || step.block === 'admin';
  if (admin ? levelOf(actor, (await getConfig()).adminAreas, 'automations') !== 'change' : actor.id !== (run.about.person ?? (await ownerOf({ db })).id)) throw new AppError(403, 'This question is for someone else.');
  const ways = (block.ways ?? []).map(({ value }) => value), chosen = clearing ? way : ways.includes(way) ? way : way === 'accept' ? ways[0] : way === 'decline' ? ways[1] : undefined;
  if (!chosen || chosen === 'no-answer' || (clearing && way !== 'accept' && way !== 'decline')) throw new AppError(400, 'Choose one of the answers.');
  if (!await claim(db, run.id)) throw new AppError(404, 'This was answered already.');
  run.state = 'going';
  (run.about.answered ??= {})[clearing ? `${step.id}?` : step.id] = chosen;
  // The question stays in their history. It only stops asking.
  await db`update notifications set kind = 'automation' where source_key like ${`automation:${run.id}:${step.id}%`}`;
  await go(db, auto, run, now);
  return { ok: true };
}

/** Whether a request passes an automation before it goes to Seerr. Without one that is on and really runs, requests go as they always did. */
export async function gated(db: Sql = getSql()) {
  return (await setOff(db, 'request')).some((one) => one.how !== 'try');
}
/** A held request that no run waits on any longer goes to Seerr. */
async function settle(db: Sql, request: string, by = 'coast', except: string | null = null) {
  const [waits] = await db`select 1 from automation_runs where about->>'request' = ${request} and state in ('waiting', 'asking', 'going') and id is distinct from ${except}::uuid limit 1`;
  return !waits && release(db, request, by);
}
/** A request was made. The automations for requests look at it, and if none keeps it, it goes on. */
export async function requested(about: About & { request: string }, db: Sql = getSql()) {
  await fire('request', about, about.request, { db });
  await settle(db, about.request);
}
/** Seerr had no quota for a request that was let go. It waits again, and is tried again in an hour. Says whether it was one that waits. */
export async function refused(request: string, db: Sql = getSql()) {
  const [row] = await db`update request_holds set released_at = null, why = 'quota', retry_at = now() + interval '1 hour' where request_id = ${request} returning request_id`;
  return !!row;
}
/** Held requests whose time has come and that no run looks after: new ones that were missed, and ones Seerr had no quota for. One person's go in their turn. */
async function retry(db: Sql, now: Date) {
  const due = await db<{ request: string; person: string; title: string; why: string }[]>`select distinct on (r.user_id) h.request_id as request, r.user_id as person, r.media_id as title, h.why
    from request_holds h join media_requests r on r.id = h.request_id where h.released_at is null and r.state = 'pending' and h.retry_at <= ${now}
    and not exists (select 1 from automation_runs a where a.about->>'request' = h.request_id::text and a.state in ('waiting', 'asking', 'going'))
    order by r.user_id, h.turn, h.request_id limit 20`;
  for (const { request, person, title, why } of due) {
    if (why === 'new') await requested({ request, person, title }, db).catch(() => {});
    else await release(db, request, 'coast').catch(() => {});
  }
}

const periods: Record<string, number> = { minute, '5-minutes': 5 * minute, '10-minutes': 10 * minute, '30-minutes': 30 * minute, hour, '6-hours': 6 * hour, day, week: 7 * day };
const dayOf = (now: Date) => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
/** Whether "at a set time" is now: the right day, and the time has come. The key says which day, so that it starts once. */
function setTime(step: Step, now: Date): string | undefined {
  const [h, m] = `${step.set.at ?? '00:00'}`.split(':').map(Number), on = now.getDay(), often = `${step.set.often}`;
  if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return undefined;
  const rest = on === 6 || on === 0, fits = often === 'day' || often === weekdays[on] || (often === 'weekend' && rest) || (often === 'weekday' && !rest) || (often === 'month' && now.getDate() === 1);
  return fits ? dayOf(now) : undefined;
}
/** When what goes by the clock starts next. Anything else starts with what happens. */
export function nextStart(step: Step | undefined, now = new Date()): Date | undefined {
  if (step?.block === 'every') { const period = periods[`${step.set.often}`] ?? hour; return new Date((Math.floor(now.getTime() / period) + 1) * period); }
  if (step?.block !== 'time') return undefined;
  const [h, m] = `${step.set.at ?? '00:00'}`.split(':').map(Number);
  for (let on = 0; on < 32; on++) {
    const then = new Date(now.getFullYear(), now.getMonth(), now.getDate() + on, h, m);
    if (then > now && setTime(step, then)) return then;
  }
}
/** Does something once for a day and an automation, also across restarts: the mark is kept before the work begins. */
const once = async (db: Sql, auto: Automation, now: Date, of = dayOf(now)) => (await db`insert into automation_runs(automation_id, key, state, title, line) values(${auto.id}, ${`${auto.id}:day:${of}`}, 'done', 'Daily look', '')
  on conflict (key) do nothing returning id`).length > 0;
/** A task as people know it: whose it is, and what Backstage calls it. */
const taskName = (kind: string, service: string | null) => {
  const [provider] = kind.split('.'), task = serviceTasks(provider).find(({ kinds }) => kinds.includes(kind));
  return `${service ?? displayLabel(provider)} · ${task?.title ?? displayLabel(kind.slice(provider.length + 1) || kind)}`;
};
/** The last time it was that day of the week, today included. */
const weekOf = (step: Step, now: Date) => { const back = new Date(now); back.setDate(back.getDate() - ((back.getDay() - weekdays.indexOf(`${step.set.day}`) + 7) % 7)); return dayOf(back); };
/** On its day, and later that week when it was missed. One that never ran waits for its day, unless it only tries: then it says right away what it would do. */
const isDue = async (db: Sql, auto: Automation, now: Date) => auto.how === 'try' || weekOf(auto.steps[0], now) === dayOf(now) || (await db`select 1 from automation_runs where automation_id = ${auto.id} and starts_with(key, ${`${auto.id}:day:`}) limit 1`).length > 0;
const looked = new Map<string, string>();
/** What each automation started with in the last round, so that it isn't looked up again in every one. */
const seen = new Map<string, Set<string>>();
type Began = { session: string; person: string; title: string };
let watched = new Set<string>(), left = new Set<string>();
/** What starts by itself: by the clock, once a day for each person, for requests nobody watched, for memberships that end, and for what failed. */
async function timed(db: Sql, now: Date) {
  const all = (await automations(db)).filter((one) => one.on && canRun(one.steps));
  const still = new Set<string>();
  for (const one of all) if (!await paused(one, db)) still.add(one.id);
  await lookAtPace((id) => still.has(id), db, now).catch(() => {});
  // Everyone's part follows who watches, and goes away with the automation that gave it.
  await import('./bandwidth.server').then(({ spread }) => spread(db, now)).catch((cause) => { void logDiagnostic('warn', 'job.failed', { stage: 'automation', failure: classifyFailure(cause) }); });
  // Who began to watch since the last round. Read here and not when playback starts, so that starting a film costs nothing more.
  if (all.some((one) => one.steps[0]?.block === 'audience')) {
    const live = await db<Began[]>`select coalesce(viewing_id, id) as session, user_id as person, media_id as title from playback_sessions where state = 'active' and share_id is null and updated_at > ${new Date(now.getTime() - 2 * minute)} limit 200`;
    for (const one of live) if (!watched.has(one.session)) await fire('audience', one, one.session, { db, now, quiet: true }).catch(() => {});
    watched = new Set(live.map(({ session }) => session));
    // Who stopped: it ended, or nothing was heard from it for five minutes. A pause isn't a stop, and neither is going on with something else, like the next episode.
    const ended = await db<(Began & { at: Date })[]>`select coalesce(p.viewing_id, p.id) as session, p.user_id as person, p.media_id as title, p.updated_at as at from playback_sessions p
      where p.updated_at > ${new Date(now.getTime() - 15 * minute)} and p.share_id is null and p.played_seconds > 0 and (p.state = 'stopped' and p.updated_at <= ${new Date(now.getTime() - minute / 2)} or p.state = 'active' and p.updated_at <= ${new Date(now.getTime() - 5 * minute)})
      and not exists (select 1 from playback_sessions o where o.user_id = p.user_id and o.share_id is null and o.id <> p.id
        and (o.created_at > p.created_at and (o.updated_at > p.updated_at or o.viewing_id = coalesce(p.viewing_id, p.id)) or o.state <> 'stopped' and o.updated_at > ${new Date(now.getTime() - 2 * minute)})) order by p.updated_at limit 200`;
    for (const { at, ...one } of ended) if (!left.has(`${one.session}:${at.getTime()}`)) await fire('audience', { ...one, stopped: true }, `${one.session}:stop:${at.getTime()}`, { db, now, quiet: true }).catch(() => {});
    left = new Set(ended.map(({ session, at }) => `${session}:${at.getTime()}`));
  }
  for (const auto of all) {
    const start = auto.steps[0], trigger = start?.block, daily = trigger === 'person' || trigger === 'weekly' || trigger === 'quiet' || trigger === 'member', mark = trigger === 'weekly' ? weekOf(start, now) : dayOf(now);
    const look = trigger && Object.hasOwn(moments, trigger) ? moments[trigger] : undefined;
    if (look) {
      if (await paused(auto, db)) continue;
      try {
        const found = await look(db, now, start.set, { id: (await ownerOf({ db })).id, automation: auto.id }), before = seen.get(auto.id);
        for (const { key, ...about } of found) if (!before?.has(key)) await fire(trigger!, about, key, { db, now, only: auto.id });
        seen.set(auto.id, new Set(found.map(({ key }) => key)));
      } catch (cause) { void logDiagnostic('warn', 'job.failed', { stage: 'automation', failure: classifyFailure(cause) }); }
      continue;
    }
    if (!trigger || !['every', 'time', 'person', 'weekly', 'quiet', 'member', 'fails'].includes(trigger)) continue;
    if (daily && looked.get(auto.id) === mark) continue;
    if (await paused(auto, db)) continue;
    try {
      if (trigger === 'weekly' && !await isDue(db, auto, now)) continue;
      if (trigger === 'every') {
        const period = periods[`${start.set.often}`] ?? hour;
        await fire('every', {}, `${Math.floor(now.getTime() / period)}`, { db, now, quiet: true, only: auto.id });
      } else if (trigger === 'time') {
        const key = setTime(start, now);
        if (key) await fire('time', {}, key, { db, now, only: auto.id });
      } else if (trigger === 'fails') {
        const what = (start.set.what as string[] | undefined) ?? [], any = !what.length, connections = what.includes('connections');
        // A service that no longer lets Coast in. Every task for it fails then, so it is said once a day.
        if (connections) for (const lost of await db<{ id: string; name: string }[]>`select distinct c.id, i.name from outbox_actions o join provider_connections c on c.id = o.connection_id join provider_instances i on i.id = c.instance_id
          where o.state = 'failed' and o.created_at > ${new Date(now.getTime() - day)} and o.updated_at > ${new Date(now.getTime() - 10 * minute)} and o.payload#>>'{_jobFailure,remedy}' = 'connection' limit 10`)
          await fire('fails', { what: `A connection failed: ${lost.name}` }, `connection:${lost.id}:${dayOf(now)}`, { db, now, only: auto.id });
        // One task can fail as many jobs, one for every page of changes. So it is said once a day for each service, not once for each job.
        if (any || what.includes('syncs')) for (const job of await db<{ kind: string; service: string | null; name: string | null }[]>`select distinct o.kind, i.id as service, i.name from outbox_actions o
          left join provider_connections c on c.id = o.connection_id left join provider_instances i on i.id = c.instance_id
          where o.state = 'failed' and o.created_at > ${new Date(now.getTime() - day)} and o.updated_at > ${new Date(now.getTime() - 10 * minute)} and o.payload ? '_jobPurpose'
          ${connections ? db`and (o.connection_id is null or o.payload#>>'{_jobFailure,remedy}' is distinct from 'connection')` : db``} order by o.kind, i.id limit 50`)
          await fire('fails', { what: `A task failed: ${taskName(job.kind, job.name)}` }, `task:${job.kind}:${job.service ?? 'coast'}:${dayOf(now)}`, { db, now, only: auto.id });
        if (any || what.includes('backups')) {
          const [job] = await db<{ state: string; at: string | null }[]>`select value->>'state' as state, coalesce(value->>'startedAt', updated_at::text) as at from system_settings where key = 'backup-job'`;
          if (job?.state === 'failed') await fire('fails', { what: 'A backup failed' }, `backup:${job.at}`, { db, now, only: auto.id });
        }
        // What was tried to the end. An email that had nothing left to say was never tried. The mail server is one thing that fails, so that is said once a day.
        if (any || what.includes('emails')) if ((await db`select 1 from email_sends where state = 'dropped' and attempts > 0 and created_at > ${new Date(now.getTime() - day)} limit 1`).length)
          await fire('fails', { what: 'An email couldn’t be sent' }, `emails:${dayOf(now)}`, { db, now, only: auto.id });
        if (any || what.includes('webhooks')) for (const hook of await db<{ id: string; name: string }[]>`select distinct h.id, h.name from server_webhook_sends s join server_webhooks h on h.id = s.webhook_id
          where s.state = 'dropped' and s.created_at > ${new Date(now.getTime() - day)} and h.wrong is not null limit 10`)
          await fire('fails', { what: `A webhook failed: ${hook.name}` }, `webhook:${hook.id}:${dayOf(now)}`, { db, now, only: auto.id });
      } else if (await once(db, auto, now, mark)) {
        looked.set(auto.id, mark);
        if (trigger === 'person' || trigger === 'weekly') {
          for (let after = '00000000-0000-0000-0000-000000000000'; ;) {
            const people = await db<{ id: string }[]>`select id from users where role = 'user' and not disabled and coalesce(membership_expires_at > now(), true) and id > ${after} order by id limit 500`;
            for (const { id } of people) await fire(trigger, { person: id }, `${mark}:${id}`, { db, now, quiet: true, only: auto.id });
            if (people.length < 500) break;
            after = people.at(-1)!.id;
          }
        } else if (trigger === 'quiet') {
          const rows = await db<{ request: string; person: string; title: string }[]>`select r.id as request, r.user_id as person, r.media_id as title from media_requests r
            where r.state = 'available' and r.ready_at <= now() - make_interval(days => ${+start.set.days})
            and not exists (select 1 from tracking_state t where t.media_id = r.media_id and (t.watched or t.position_seconds > 0 or t.completed_episodes > 0 or t.play_count > 0) and t.last_watched_at > r.ready_at)
            and not exists (select 1 from automation_runs a where a.key = ${auto.id} || ':quiet:' || r.id::text) order by r.ready_at limit 50`;
          for (const row of rows) await fire('quiet', row, row.request, { db, now, only: auto.id });
        } else {
          const rows = await db<{ id: string; ends: Date }[]>`select id, membership_expires_at as ends from users where not disabled and membership_expires_at > now() and membership_expires_at <= now() + make_interval(days => ${+start.set.days})`;
          for (const row of rows) await fire('member', { person: row.id }, `${row.id}:${row.ends.toISOString().slice(0, 10)}`, { db, now, only: auto.id });
        }
      } else looked.set(auto.id, mark);
    } catch (cause) {
      void logDiagnostic('warn', 'job.failed', { stage: 'automation', failure: classifyFailure(cause) });
    }
  }
}
/** The round, once a minute with Coast's own: what waited and is due, held requests, and what starts by itself. One part failing leaves the others. */
export async function round(db: Sql = getSql(), now = new Date()) {
  for (const part of [wake, retry, timed]) await part(db, now).catch((cause) => { void logDiagnostic('warn', 'job.failed', { stage: 'automation', failure: classifyFailure(cause) }); });
}

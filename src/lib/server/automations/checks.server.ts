// The checks that only look something up: what a title is, what someone has or did, and how things stand. What Coast doesn't know
// counts as "Otherwise", so nothing goes ahead on a guess.
import type { SQL } from 'bun';
import { statfs } from 'node:fs/promises';
import { sharers } from '#lib/automations/share.js';
import type { Step } from '#lib/automations/steps.js';
import type { getSql } from '../db';
import { dataDirectory } from '../security/credentials';
import type { About } from './engine.server';

type Sql = ReturnType<typeof getSql>;
/** `person` is whoever it is about, or the owner when it is about nobody. */
export type Asks = { db: Sql; now: Date; about: About; person: string; owner: string };
type Check = (c: Asks, set: Step['set']) => Promise<boolean>;
const minute = 60_000;
const list = (now: unknown) => (Array.isArray(now) ? (now as string[]) : []);
/** By the words of a genre here, the ones it has in TMDB and in Jellyfin. */
const genres: Record<string, string[]> = { action: ['action', 'action & adventure'], family: ['family', 'kids'], fantasy: ['fantasy', 'sci-fi & fantasy'], 'science-fiction': ['science fiction', 'sci-fi', 'sci-fi & fantasy'] };
const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
/** An episode or a season is what its show is. */
export const whole = (db: Sql, title: string) => db`(select coalesce((select show_id from episodes where media_id = ${title} limit 1), (select show_id from seasons where media_id = ${title} limit 1), ${title}::uuid))`;
/** What a title is called, whatever it is. */
export const titleOf = (db: Sql, id: SQL.Query<unknown>) => db`coalesce((select title from media where id = ${id}), (select title from games where id = ${id}), (select title from music_works where id = ${id}), (select title from reading_works where id = ${id}))`;
/** Whether someone can play it, or any episode of it. */
export const playableBy = async (db: Sql, person: string, title: string, uhd = false) => (await db`select 1 from availability a where a.user_id = ${person} and a.state = 'available'
  and (a.media_id = ${title} or a.media_id in (select media_id from show_episodes where show_id = ${title} or season_id = ${title})) ${uhd ? db`and (a.width >= 3200 or a.height >= 2000)` : db``} limit 1`).length > 0;
/** Whether they watch, also while it is paused for a moment. */
export const watchesNow = async (db: Sql, person: string, now: Date) => (await db`select 1 from playback_sessions where user_id = ${person} and share_id is null
  and (state = 'active' and updated_at > ${new Date(now.getTime() - 2 * minute)} or state = 'paused' and updated_at > ${new Date(now.getTime() - 10 * minute)}) limit 1`).length > 0;
export const isDay = (days: string[], now: Date) => !days.length || days.includes(weekdays[now.getDay()]);

export const checks: Record<string, Check> = {
  day: async ({ now }, { days }) => isDay(list(days), now),
  genre: async ({ db, about }, { of }) => {
    const wanted = list(of).flatMap((one) => genres[one] ?? [one]);
    return !wanted.length || (await db`select 1 from media m where m.id = ${whole(db, about.title!)} and exists (select 1 from unnest(m.genres) g where lower(g) = any(${wanted}::text[]))`).length > 0;
  },
  year: async ({ db, about }, { from, to }) => (await db`select 1 from media where id = ${whole(db, about.title!)} and year between ${+from} and ${+to}`).length > 0,
  // The same rating Coast shows: from TMDB, once enough people gave one.
  score: async ({ db, about }, { least }) => (await db`select 1 from metadata_snapshots where media_id = ${whole(db, about.title!)} and provider = 'tmdb'
    and (raw->'facts'->'audience'->>'votes')::int >= 100 and (raw->'facts'->'audience'->>'score')::float >= ${+least} limit 1`).length > 0,
  // Read the same way as for managed profiles, with the strictest of what is known.
  age: async ({ db, about, owner }, { most }) => {
    const [row] = await db<{ age: number | null }[]>`select max(coast_home_rating_age(certificate)) as age from metadata_snapshots
      where media_id in (${about.title!}, ${whole(db, about.title!)}) and region = coalesce((select settings->>'region' from users where id = ${owner}), 'GB')`;
    return row?.age !== null && row?.age !== undefined && row.age <= +most;
  },
  there: ({ db, about, person }, set) => playableBy(db, person, about.title!, set.in === '4k'),
  seen: async ({ db, about, person }) => (await db`select 1 from tracking_state where user_id = ${person} and media_id = ${about.title!} and watched`).length > 0,
  // An episode counts with its show, except in what they watched.
  'on-list': async ({ db, about, person }, { which }) => {
    const title = about.title!, both = db`(${title}::uuid, ${whole(db, title)})`;
    if (which === 'up-next') return (await db`select 1 from up_next where user_id = ${person} and media_id in ${both} limit 1`).length > 0;
    if (which === 'later') return (await db`select 1 from tracking_state where user_id = ${person} and media_id in ${both} and watchlist limit 1`).length > 0;
    if (which === 'watched') return (await db`select 1 from tracking_state where user_id = ${person} and media_id = ${title} and watched`).length > 0;
    return (await db`select 1 from list_items where list_id::text = ${`${which}`} and media_id in ${both} limit 1`).length > 0;
  },
  // Where Coast keeps its own things: the database's copies, artwork and backups. The library can be on another disk.
  storage: async (_, { free }) => {
    const { bavail, blocks } = await statfs(dataDirectory());
    return blocks > 0 && 100 * bavail / blocks >= +free;
  },
  // A movie has no seasons, and that is few.
  seasons: async ({ db, about }, { most }) => (await db`select 1 from media_requests where id = ${about.request!} and coalesce(cardinality(seasons), 0) <= ${+most}`).length > 0,
  waiting: async ({ db }, { most }) => Number((await db`select count(*)::int as many from media_requests where state = 'pending' and not joined`)[0].many) <= +most,
  away: async ({ db, about, person }) => {
    const [last] = await db<{ home: boolean }[]>`select at_home as home from playback_sessions where user_id = ${person} and share_id is null ${about.session ? db`and coalesce(viewing_id, id) = ${about.session}` : db`and expires_at > now()`} order by updated_at desc limit 1`;
    return !!last?.home;
  },
  friends: async ({ db, person, owner }) => person === owner || (await db`select 1 from friendships where state = 'accepted' and ${person}::uuid in (user_a, user_b) and ${owner}::uuid in (user_a, user_b)`).length > 0,
  group: async ({ db, person }, { of }) => {
    const [row] = await db<{ is: string }[]>`select case when role = 'admin' then 'admins' when password_hash is null then 'managed-profiles' else 'members' end as is from users where id = ${person}`;
    return !list(of).length || list(of).includes(row?.is);
  },
  // All of what is chosen.
  may: async ({ db, person }, { what }) => {
    const rights = list(what), names = rights.flatMap((one) => ({ playing: ['playback'], requests: ['requests'], parties: ['parties'], sharing: ['sharing'] }[one] ?? []));
    const [row] = await db<{ has: boolean; converts: boolean }[]>`select coalesce((select bool_and(coast_feature_enabled(${person}::uuid, f)) from unnest(${names}::text[]) f), true) as has,
      not exists (select 1 from onboarding_provisioning where user_id = ${person} and active_defaults#>>'{jellyfin,EnableVideoPlaybackTranscoding}' = 'false') as converts`;
    return row.has && (row.converts || !rights.includes('converting'));
  },
  // What the line can take is only known from "Share the bandwidth". Without that nothing limits it.
  bandwidth: async ({ db, now }, { free }) => {
    const { sharing } = await import('./engine.server'), auto = await sharing(db), cap = auto && sharers(auto.steps)[0].set.cap;
    if (!cap) return true;
    const [{ used }] = await db<{ used: number }[]>`select coalesce(sum(least(coalesce(p.wanted_bitrate, a.bitrate, 20000000), coalesce(p.max_bitrate, 2000000000))), 0)::float8 as used
      from playback_sessions p left join availability a on a.provider_item_id = p.provider_item_id and a.source_id = p.source_id and a.user_id = p.user_id and a.connection_id = p.connection_id
      where p.state = 'active' and not p.at_home and p.updated_at > ${new Date(now.getTime() - 2 * minute)}`;
    return 100 * (1 - used / (+cap * 1_000_000)) >= +free;
  },
};

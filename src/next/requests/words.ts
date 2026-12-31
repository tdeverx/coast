// What the pages about requests make of what Coast says: which seasons there are to ask for, how far a request is, and how that is said. Nothing is asked from here, and nothing is a look.
import type { Step } from 'coastal';
import { bumpHours, lastOut, type FollowMode, type RequestAbout, type RequestEntry, type RequestMoves, type RequestPerson } from '#lib/media/request-pages.js';
import type { RequestDestination } from '#lib/media/requests.js';
import type { MediaView } from '#lib/ui/types.js';
import { dateOf } from '../for-you/cards';
import { seasonsOf, serversFor, startOf, stateOf } from '../card/menu/request';
import { day, many, percent, time } from '../when';

/** Season 4. Seasons 4 and 5. Seasons 1 to 6, once naming each is more to read than it says. */
export function said(seasons: readonly number[]): string {
  const all = [...seasons].sort((a, b) => a - b), last = all.at(-1)!;
  if (!all.length) return 'Movie';
  if (all.length === 1) return `Season ${last}`;
  if (all.length > 2 && last - all[0]! === all.length - 1) return `Seasons ${all[0]} to ${last}`;
  return `Seasons ${all.slice(0, -1).join(', ')} and ${last}`;
}
export const whatOf = ({ seasons, is4k }: Pick<RequestEntry, 'seasons' | 'is4k'>) => `${said(seasons)}${is4k ? ', 4K' : ''}`;

/** Where a request is on its way, from asked to there. */
export const stages = ['Waiting for a yes', 'Waiting for release', 'Processing', 'Downloading', 'Available'] as const;
type Known = Pick<RequestEntry, 'state' | 'comes'>;
/** The day the first of it is out, while that is still ahead, or null when nobody knows one. Nothing once some of it is out. */
const aheadOf = ({ comes }: Known, now: Date) => { const out = comes ? dateOf(comes) : comes; return out && out <= now ? undefined : out; };
/** It only downloads when Seerr's own queue has it. What Seerr calls processing is no more than let through, so until then what counts is whether it is out. */
export const stageOf = (one: Known, moves?: RequestMoves, now = new Date()): 0 | 1 | 2 | 3 | 4 => (one.state === 'available' ? 4 : moves ? 3 : one.state !== 'approved' && one.state !== 'processing' ? 0 : aheadOf(one, now) === undefined ? 2 : 1);
/** Turned down, or it never got through. */
export const isOut = ({ state }: Known) => state === 'declined' || state === 'failed' || state === 'cancelled';
/** How sharp its picture is. by hand: each step is one anybody can see */
export const clearOf = (one: Known, moves?: RequestMoves) => (isOut(one) ? 0 : [0, 0.3, 0.45, 0.45 + (moves?.done ?? 0) * 0.4, 1][stageOf(one, moves)]!);

const dayOf = (at: Date) => new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime();
/** Just now. Today at 14:02. Yesterday at 9:10. 12 March. */
export function when(text: string, now = new Date()): string {
  const at = new Date(text), back = Math.round((dayOf(now) - dayOf(at)) / 86_400_000);
  if (Math.abs(now.getTime() - at.getTime()) < 60_000) return 'Just now';
  return back === 0 ? `Today at ${time(at)}` : back === 1 ? `Yesterday at ${time(at)}` : day(at, now);
}
/** About 20 minutes. About 3 hours. Rounded, since it is a guess. */
export function untilOf(ends: string | undefined, now = new Date()): string | undefined {
  const minutes = ends ? (Date.parse(ends) - now.getTime()) / 60_000 : NaN;
  if (!Number.isFinite(minutes)) return;
  if (minutes < 5) return 'a few minutes';
  if (minutes < 55) return `about ${Math.round(minutes / 5) * 5} minutes`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `about ${many(hours, 'hour')}` : `about ${many(Math.round(hours / 24), 'day')}`;
}
const movesSaid = (moves?: RequestMoves, now?: Date) => (moves ? [percent(moves.done), untilOf(moves.ends, now)].filter(Boolean).join(', ') : undefined);
/** Each step with who took it and when. */
export function stepsOf(one: RequestEntry, moves?: RequestMoves, now = new Date()): Step[] {
  const at = stageOf(one, moves, now), { answer } = one, out = aheadOf(one, now);
  return [
    { name: 'You asked', line: when(one.asked, now), icon: 'send' },
    { name: at < 1 ? 'An answer' : answer?.by ? `${answer.by} said yes` : 'Approved', line: at < 1 ? one.held === 'home' ? 'Whoever runs your home says yes first' : one.held ? 'Coast holds on to it for now' : undefined : answer && when(answer.at, now), icon: 'check' },
    { name: at > 1 ? 'Released' : stages[1], line: at === 1 ? out ? day(out, now) : 'No date yet' : undefined, icon: 'calendar' },
    { name: stages[2], line: at === 2 ? 'Coast is looking for it' : undefined, icon: 'search' },
    { name: stages[3], line: at === 3 ? movesSaid(moves, now) : undefined, icon: 'download' },
    { name: stages[4], line: at === 4 && one.ready ? when(one.ready, now) : undefined, icon: 'play' },
  ];
}
/** How far along those it stands: in the middle of a step, or as far as the download is. */
export const placeOf = (one: Known, moves?: RequestMoves) => { const at = stageOf(one, moves); return (at && at + 1) + (at === 4 ? 0.99 : at === 3 ? Math.min(0.99, moves!.done) : 0.5); };
const saidOf = (one: RequestEntry, at: number, moves?: RequestMoves) => [whatOf(one), at > 0 && at < 4 ? stages[at]!.toLowerCase() : ''].filter(Boolean).join(', ') + (at === 3 ? ` ${percent(moves!.done)}` : '');
/** One line for a list. */
export const lineOf = (one: RequestEntry, moves?: RequestMoves) => (one.state === 'failed' ? 'It never arrived' : isOut(one) ? one.answer?.reason ?? whatOf(one) : saidOf(one, stageOf(one, moves), moves));

/** Whether it can be bumped now, or from when on. Nothing while it comes in, or once it is there. */
export function bumpOf(one: RequestEntry, moves?: RequestMoves, now = new Date()): { can: boolean; line?: string } | undefined {
  if (!one.bumps || one.person || moves || isOut(one) || one.state === 'available') return;
  const from = new Date(one.bumps), out = aheadOf(one, now);
  if (out === null || out && out > from) return { can: false, line: `Not released yet. You can bump it ${out ? `from ${day(out, now)}` : 'once it is'}` };
  if (from <= now) return { can: true, line: `Says you still want it, once every ${bumpHours} hours` };
  return { can: false, line: `${one.bumped ? `Bumped ${low(when(one.bumped, now))}` : 'It’s new'}. You can bump it ${one.bumped ? 'again ' : ''}${dayOf(from) === dayOf(now) ? 'today' : 'tomorrow'} at ${time(from)}` };
}
/** Of your own requests, the one that shows how far a title is: whatever is furthest from done, and never one that was turned down. A season goes by what was asked for of its show, as far as that has the season in it. */
export function furthestOf(all: readonly RequestEntry[], { id, kind, showId, seasonNumber }: Pick<MediaView, 'id' | 'kind' | 'showId' | 'seasonNumber'>, moves: Record<string, RequestMoves> = {}): RequestEntry | undefined {
  const part = kind === 'season' || kind === 'episode', far = (one: RequestEntry) => stageOf(one, moves[one.id]) + (moves[one.id]?.done ?? 0);
  return all.filter((one) => !isOut(one) && (one.item.id === id || part && one.item.id === showId && (!one.seasons.length || one.seasons.includes(seasonNumber ?? -1)))).sort((one, other) => far(one) - far(other))[0];
}
const low = (text: string) => (/^(Just|Today|Yesterday)/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : `on ${text}`);
/** Ann. Ann and Ben. Ann and 3 others. */
export const everyone = (first: string, also: readonly RequestPerson[] = []) => (!also.length ? first : also.length === 1 ? `${first} and ${also[0]!.name}` : `${first} and ${also.length} others`);
/** How a show asks by itself. */
export const followed: Record<FollowMode, { title: string; line: string }> = {
  new: { title: 'Only new seasons', line: 'Each new one asks for itself' }, auto: { title: 'Automatic request', line: 'The next season, when you’re nearly there' },
};

/** Your own, by what can be done about them. What was just asked for stands on top. */
export function groupsOf(all: readonly RequestEntry[], fresh: readonly string[], moves: Record<string, RequestMoves> = {}) {
  const now = (one: RequestEntry) => fresh.includes(one.id) && !isOut(one), rest = all.filter((one) => !now(one)), at = (...stages: number[]) => rest.filter((one) => !isOut(one) && stages.includes(stageOf(one, moves[one.id])));
  return [
    { name: 'Now', big: true, all: [...all.filter(now), ...at(4)] }, { name: 'On its way', big: false, all: at(1, 2, 3) },
    { name: 'Waiting for a yes', big: false, all: at(0) }, { name: 'Not this time', big: false, all: rest.filter(isOut) },
  ].filter((group) => group.all.length);
}

/** Someone's whole question about a title: where it goes, in which quality, and which seasons. */
export type Wish = { server: string; sharp: boolean; seasons: number[] };
/** The seasons someone can still get from one server, one by one. `own` are in the request already, so they can stay. With `alone` without what others asked for, which can be joined but not moved into another request. */
export const openSeasons = (server: RequestDestination | undefined, sharp: boolean, own: readonly number[] = [], alone = false) => seasonsOf(server, sharp).filter(({ number, open, joins }) => open && !(alone && joins) || own.includes(number)).map(({ number }) => number);
/** What to answer to "How much?". */
export type Much = { id: 'all' | 'new' | 'auto' | 'one' | 'whole'; title: string; line: string; seasons: number[]; items?: string[]; /** The season its picture is of. Without one it is of the whole title or collection. */ art?: number; /** How the rest asks for itself from then on. */ follow?: FollowMode };
/** Someone else asked for it before. */
export const joined = 'Asked for already, you join in';
const numbers = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
/** The movies someone can still ask for: this one, and what isn't here yet of the collection it is part of. */
export const moviesOf = ({ item, collection }: RequestAbout, server: RequestDestination | undefined, sharp: boolean): string[] => {
  const open = stateOf(server, sharp, false, []).ready;
  return (collection?.items ?? [item]).filter(({ id, available }) => (id === item.id ? open : !available)).map(({ id }) => id);
};
export function answersOf(about: RequestAbout, server: RequestDestination | undefined, sharp: boolean): Much[] {
  const { item, seasons, collection } = about;
  if (item.kind !== 'show') {
    const open = stateOf(server, sharp, false, []).ready, missing = collection ? moviesOf(about, server, sharp) : [], others = missing.some((id) => id !== item.id);
    return [
      ...(open ? [{ id: 'one' as const, title: others ? 'Just this one' : 'This movie', line: server?.variants[sharp ? 'fourK' : 'standard']?.joins ? joined : ['Movie', item.year].filter(Boolean).join(', '), seasons: [] }] : []),
      ...(others && missing.length > 1 ? [{ id: 'whole' as const, title: missing.length === collection!.items.length ? `All ${numbers[missing.length] ?? missing.length}` : 'All I don’t have', line: `${collection!.title}, ${many(missing.length, 'request')}`, seasons: [], items: missing }] : []),
    ];
  }
  const open = openSeasons(server, sharp), episodes = (all: number[]) => all.reduce((sum, one) => sum + (seasons.find(({ number }) => number === one)?.episodes ?? 0), 0);
  const others = seasonsOf(server, sharp).filter(({ joins }) => joins).map(({ number }) => number), from = lastOut(seasons) + 1, first = about.needs !== undefined && open.includes(about.needs) ? about.needs : undefined;
  const line = (all: number[]) => [said(all), all.every((one) => others.includes(one)) ? 'asked for already' : episodes(all) ? many(episodes(all), 'episode') : ''].filter(Boolean).join(', ');
  // What Automatic begins with: the season someone needs, or the first one that comes after what is there.
  const has = seasonsOf(server, sharp).filter(({ number }) => !open.includes(number)).map(({ number }) => number), next = first ?? open.find((one) => one > Math.max(0, ...has)) ?? open[0];
  const last = seasons.at(-1)?.number, on = about.follows === 'new';
  return [
    ...(about.follows !== 'auto' ? [{ id: 'auto' as const, title: followed.auto.title, line: first ? `Season ${first} now, the next when you’re nearly there` : followed.auto.line, seasons: first ? [first] : [], art: next ?? last, follow: 'auto' as const }] : []),
    // All of a show is what comes later too, unless that asks for itself already.
    ...(open.length ? [{ id: 'all' as const, title: has.length ? 'All I don’t have' : 'All of it', line: on || open.every((one) => others.includes(one)) ? line(open) : `${said(open)}, and every new one`, seasons: open, follow: on ? undefined : 'new' as const }] : []),
    ...(!on ? [{ id: 'new' as const, title: followed.new.title, line: `From season ${from} on, each asks for itself`, seasons: [], art: last, follow: 'new' as const }] : []),
  ];
}
export { serversFor, startOf, stateOf };

/** What stands on a season, and under it. */
export function seasonLine(season: RequestAbout['seasons'][number], why: string | undefined, own: boolean, now = new Date(), joins = false): string {
  if (joins && !own) return season.by ? `${season.by.name} asked` : 'Asked for already';
  if (why && !own) return season.by && why.startsWith('Requested') ? `${season.by.name} asked` : why === 'Requested by you' ? 'You asked' : why === 'Requested by someone else' ? 'Asked for' : why;
  const airs = season.airs ? new Date(season.airs) : undefined;
  return airs && airs > now ? day(airs, now, 'short') : season.episodes ? many(season.episodes, 'episode') : 'No date yet';
}

/** 38 GB. 1.2 TB. */
export const room = (bytes: number) => (bytes >= 1e12 ? `${(bytes / 1e12).toFixed(1)} TB` : bytes >= 1e9 ? `${Math.round(bytes / 1e9)} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`);
export function roomSaid(each: Record<string, number> | undefined, free: number | undefined, seasons: readonly number[]) {
  const all = !each ? undefined : 'all' in each ? each.all : seasons.length && seasons.every((one) => each[one]) ? seasons.reduce((sum, one) => sum + each[one]!, 0) : undefined;
  return [all ? `About ${room(all)}` : '', free ? all ? `of ${room(free)}` : `${room(free)} free` : ''].filter(Boolean).join(' ') || undefined;
}
/** How someone's requests turned out before. */
export const watchedSaid = ({ watched, of, before }: { watched: number; of: number; before: boolean }) => (of ? watched === of && of > 1 ? `Watched all of the last ${of}` : `Watched ${watched} of the last ${of}` : before ? undefined : 'First request');
/** by hand: what is said most often, so nobody has to type it */
export const reasons = ['No room right now', 'You can watch it elsewhere', 'Ask again when it’s out', 'Not for this server'];
/** Whether the page that asks has anything to offer: something to ask for on one of the servers, or what asks by itself already. */
export const leftToAsk = (about: RequestAbout, servers: RequestDestination[]) => !!about.follows || servers.some((server) => [false, true].some((sharp) => answersOf(about, server, sharp).length > 0 || (about.item.kind === 'show' && openSeasons(server, sharp).length > 0)));

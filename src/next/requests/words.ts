// What the pages about requests make of what Coast says: which seasons there are to ask for, how far a request is, and how that is said. Nothing is asked from here, and nothing is a look.
import type { Step } from 'coastal';
import type { RequestAbout, RequestEntry, RequestMoves } from '#lib/media/request-pages.js';
import type { RequestDestination } from '#lib/media/requests.js';
import { seasonsOf, serversFor, startOf, stateOf } from '../card/menu/request';
import { day } from '../title/pages';

export const many = (count: number, of: string) => `${count} ${of}${count === 1 ? '' : 's'}`;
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
export const stages = ['Waiting for a yes', 'Approved', 'On its way', 'Ready to watch'] as const;
type Known = Pick<RequestEntry, 'state'>;
export const stageOf = ({ state }: Known, moves?: RequestMoves): 0 | 1 | 2 | 3 => (state === 'available' ? 3 : moves || state === 'processing' ? 2 : state === 'approved' ? 1 : 0);
/** Turned down, or it never got through. */
export const isOut = ({ state }: Known) => state === 'declined' || state === 'failed' || state === 'cancelled';
/** How sharp its picture is. by hand: each step is one anybody can see */
export const clearOf = (one: Known, moves?: RequestMoves) => (isOut(one) ? 0 : [0, 0.3, 0.45 + (moves?.done ?? 0) * 0.4, 1][stageOf(one, moves)]!);
export const percent = (done: number) => `${Math.floor(done * 100)}%`;

const clock = (at: Date) => at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const dayOf = (at: Date) => new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime();
/** Just now. Today at 14:02. Yesterday at 9:10. 12 March. */
export function when(text: string, now = new Date()): string {
  const at = new Date(text), back = Math.round((dayOf(now) - dayOf(at)) / 86_400_000);
  if (Math.abs(now.getTime() - at.getTime()) < 60_000) return 'Just now';
  return back === 0 ? `Today at ${clock(at)}` : back === 1 ? `Yesterday at ${clock(at)}` : day(at, now);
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
  const at = stageOf(one, moves), { answer } = one;
  return [
    { name: 'You asked', line: when(one.asked, now), icon: 'send' },
    { name: at < 1 ? 'An answer' : answer?.by ? `${answer.by} said yes` : 'Approved', line: at < 1 ? one.held ? 'Coast holds on to it for now' : undefined : answer && when(answer.at, now), icon: 'check' },
    { name: 'On its way', line: at === 2 ? movesSaid(moves, now) ?? 'Coast is looking for it' : undefined, icon: 'download' },
    { name: 'Ready to watch', line: at === 3 && one.ready ? when(one.ready, now) : undefined, icon: 'play' },
  ];
}
/** How far along those it stands: in the middle of a step, or as far as the download is. */
export const placeOf = (one: Known, moves?: RequestMoves) => { const at = stageOf(one, moves); return at + (at === 3 ? 0.99 : at === 2 && moves ? Math.min(0.99, moves.done) : 0.5); };
/** One line for a list. */
export const lineOf = (one: RequestEntry, moves?: RequestMoves) => (one.state === 'failed' ? 'It never arrived' : isOut(one) ? one.answer?.reason ?? whatOf(one) : [whatOf(one), stageOf(one, moves) === 2 && moves ? percent(moves.done) : ''].filter(Boolean).join(', '));

/** Your own, by what can be done about them. What was just asked for stands on top. */
export function groupsOf(all: readonly RequestEntry[], fresh: readonly string[], moves: Record<string, RequestMoves> = {}) {
  const now = (one: RequestEntry) => fresh.includes(one.id) && !isOut(one), rest = all.filter((one) => !now(one)), at = (...stages: number[]) => rest.filter((one) => !isOut(one) && stages.includes(stageOf(one, moves[one.id])));
  return [
    { name: 'Now', big: true, all: [...all.filter(now), ...at(3)] }, { name: 'On its way', big: false, all: at(1, 2) },
    { name: 'Waiting for a yes', big: false, all: at(0) }, { name: 'Not this time', big: false, all: rest.filter(isOut) },
  ].filter((group) => group.all.length);
}

/** Someone's whole question about a title: where it goes, in which quality, and which seasons. */
export type Wish = { server: string; sharp: boolean; seasons: number[] };
/** The seasons someone can still get from one server, one by one. `own` are in the request already, so they can stay. */
export const openSeasons = (server: RequestDestination | undefined, sharp: boolean, own: readonly number[] = []) => seasonsOf(server, sharp).filter(({ number, open }) => open || own.includes(number)).map(({ number }) => number);
/** What to answer to "How much?". */
export type Much = { id: 'next' | 'all' | 'on' | 'one' | 'whole'; title: string; line: string; seasons: number[]; items?: string[]; art?: number };
const numbers = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
export function answersOf(about: RequestAbout, server: RequestDestination | undefined, sharp: boolean): Much[] {
  const { item, seasons, collection } = about;
  if (item.kind !== 'show') {
    const open = stateOf(server, sharp, false, []).ready, missing = (collection?.items ?? []).filter(({ id, available }) => id === item.id ? open : !available), others = missing.some(({ id }) => id !== item.id);
    return [
      ...(open ? [{ id: 'one' as const, title: others ? 'Just this one' : 'This movie', line: ['Movie', item.year].filter(Boolean).join(', '), seasons: [] }] : []),
      ...(others && missing.length > 1 ? [{ id: 'whole' as const, title: missing.length === collection!.items.length ? `All ${numbers[missing.length] ?? missing.length}` : 'All I don’t have', line: `${collection!.title}, ${many(missing.length, 'request')}`, seasons: [], items: missing.map(({ id }) => id) }] : []),
    ];
  }
  const open = openSeasons(server, sharp), episodes = (all: number[]) => all.reduce((sum, one) => sum + (seasons.find(({ number }) => number === one)?.episodes ?? 0), 0);
  const line = (all: number[]) => [said(all), episodes(all) ? many(episodes(all), 'episode') : ''].filter(Boolean).join(', ');
  // The one after what there is already. Someone who starts at the beginning gets the first.
  const has = seasonsOf(server, sharp).filter(({ number }) => !open.includes(number)).map(({ number }) => number), next = open.find((one) => one > Math.max(0, ...has)) ?? open[0];
  return [
    ...(next !== undefined ? [{ id: 'next' as const, title: has.length ? 'Just the next one' : 'Just the first one', line: line([next]), seasons: [next], art: next }] : []),
    ...(open.length > 1 ? [{ id: 'all' as const, title: has.length ? 'All I don’t have' : 'All of it', line: line(open), seasons: open, art: open.at(-1) }] : []),
    ...(about.follows ? [] : [{ id: 'on' as const, title: open.length ? 'All of it, from now on' : 'From now on', line: 'New seasons ask for themselves', seasons: open, art: seasons.at(-1)?.number }]),
  ];
}
export { serversFor, startOf, stateOf };

/** What stands on a season, and under it. */
export function seasonLine(season: RequestAbout['seasons'][number], why: string | undefined, own: boolean, now = new Date()): string {
  if (why && !own) return season.by && why.startsWith('Requested') ? `${season.by.name} asked` : why === 'Requested by you' ? 'You asked' : why === 'Requested by someone else' ? 'Asked for' : why;
  const airs = season.airs ? new Date(season.airs) : undefined;
  return airs && airs > now ? airs.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: airs.getFullYear() === now.getFullYear() ? undefined : 'numeric' }) : season.episodes ? many(season.episodes, 'episode') : 'No date yet';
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

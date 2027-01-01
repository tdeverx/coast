// What is inside one title, whatever it is: its parts in groups. Everything on this page draws from this one shape, so a take that works for a show works for a record too.
import json from 'virtual:inside';
import type { Featured, IconName } from '../../coastal';

export type State = 'seen' | 'half' | 'new' | 'missing' | 'soon';
export type Part = { id: string; n: number; name: string; art?: string | null; mini?: string | null; tint?: string | null; tall?: string; story?: string | null; out?: string | null; minutes?: number; secs?: number; pages?: number; left?: number; state: State; /** Who made it, by what they did. */ makes?: Record<string, string[]>; cast?: Someone[] };
export type Someone = { name: string; line?: string; art?: string };
export type Group = { name: string; n: number; art?: string; wide?: string; parts: Part[] };
export type Thread = { name: string; ids: string[] };
export type Inside = { id: string; name: string; by?: string; back?: string; tall?: string; logo?: string; story?: string; tint?: string; year?: number; genres: string[]; kind: 'show' | 'album' | 'comic' | 'collection'; one: string; many: string; group: string; shape: 'wide' | 'square' | 'poster'; groups: Group[]; threads: Thread[]; /** Who is in all of it. */ cast?: Someone[] };
/** A part and where it stands. */
export type Place = { part: Part; group: Group; g: number; p: number; i: number };

const { row, ...all } = json as unknown as Record<string, Omit<Inside, 'id'>> & { row: { id: string; name: string; tall: string }[] };
export const shelf = row;
export const insides = Object.entries(all).map(([id, one]) => ({ ...(one as Omit<Inside, 'id'>), id })) as Inside[];
export const insideOf = (id: string) => insides.find((one) => one.id === id) ?? insides[0]!;
const places = new Map(insides.map((inside) => { let i = 0; return [inside.id, inside.groups.flatMap((group, g) => group.parts.map((part, p): Place => ({ part, group, g, p, i: i++ })))]; }));
export const placesOf = (inside: Inside) => places.get(inside.id)!;

const said: Record<Inside['kind'], { again: string; go: string; play: string; icon: IconName; seen: string; unseen: string }> = {
  show: { play: 'Play', go: 'Continue', again: 'Watch again', icon: 'play', seen: 'Seen it', unseen: 'Not seen yet' },
  album: { play: 'Play', go: 'Continue', again: 'Play again', icon: 'play', seen: 'Heard it', unseen: 'Not heard yet' },
  comic: { play: 'Read', go: 'Continue', again: 'Read again', icon: 'book', seen: 'Read it', unseen: 'Not read yet' },
  collection: { play: 'Play', go: 'Continue', again: 'Watch again', icon: 'play', seen: 'Seen it', unseen: 'Not seen yet' },
};
export const wordsOf = (inside: Inside) => said[inside.kind];

/** What someone did on this page. It lasts as long as the page is open. */
class Mine {
  /** Parts that were set to another state by hand. */
  states = $state<Record<string, State>>({});
  /** Nothing is hidden, whoever has not seen it. */
  shown = $state(false);
  /** The ones someone looked at although they have not seen them. */
  peeked = $state<Record<string, boolean>>({});
  state = (part: Part): State => this.states[part.id] ?? part.state;
  /** Its picture and its story would give something away. Only a story has that. */
  sealed = (inside: Inside, part: Part) => (inside.kind === 'show' || inside.kind === 'collection') && !this.shown && !this.peeked[part.id] && ['new', 'missing'].includes(this.state(part));
  flip = (part: Part) => { this.states[part.id] = this.state(part) === 'seen' ? 'new' : 'seen'; };
  /** Where someone is: halfway in one, or else the first they have not seen. */
  at = (inside: Inside) => { const list = placesOf(inside), half = list.findIndex(({ part }) => this.state(part) === 'half'), next = list.findIndex(({ part }) => this.state(part) !== 'seen'); return Math.max(0, half >= 0 ? half : next); };
  /** Stars somebody gave here. */
  stars = $state<Record<string, number>>({});
  forget = () => { this.states = {}; this.stars = {}; this.peeked = {}; };
}
export const mine = new Mine();

const large = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
export { large };
export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** `Season 2, episode 3`, or only `Episode 3` where there is one group. */
export const placeWords = (inside: Inside, { group, part }: Place) => { const which = `${inside.one} ${part.n}`; return inside.groups.length > 1 && inside.kind !== 'comic' ? `${group.name}, ${which}` : inside.kind === 'comic' ? `${group.name}, ${which}` : `${large(which)} of ${group.parts.length}`; };
export const shortWords = (inside: Inside, { group, part }: Place) => (inside.groups.length > 1 && inside.kind === 'show' ? `S${group.n} E${part.n}` : `${part.n}`);
const date = (out: string) => { const [year, month, day] = out.split('-').map(Number); return month ? new Date(year!, month - 1, day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : String(year); };
export { date as dateOf };
/** How long it is. */
export const lastsOf = (part: Part) => factsOf({ ...part, out: null })[0];
export const factsOf = (part: Part) => [part.out && date(part.out), part.minutes && `${part.minutes} min`, part.secs && `${Math.floor(part.secs / 60)}:${String(part.secs % 60).padStart(2, '0')}`, part.pages && `${part.pages} pages`].filter((fact): fact is string => !!fact);
export const stateWords = (inside: Inside, part: Part) => {
  const state = mine.state(part);
  if (state === 'missing') return 'Not in your library'; if (state === 'soon') return 'Not out yet'; if (state === 'seen') return inside.kind === 'comic' ? 'Read' : inside.kind === 'album' ? 'Heard' : 'Seen';
  if (state === 'half') return inside.kind === 'comic' ? `${part.left} pages left` : part.secs ? `${Math.floor(part.left! / 60)}:${String(part.left! % 60).padStart(2, '0')} left` : `${part.left} min left`;
  return wordsOf(inside).unseen;
};
export const storyOf = (inside: Inside, part: Part) => (mine.sealed(inside, part) ? undefined : part.story);

/** The top of its page. */
export const heroOf = (inside: Inside): Featured => ({
  id: inside.id, name: inside.name, logo: inside.logo ?? undefined, tint: inside.tint, story: inside.story, path: inside.by,
  ...(inside.kind === 'album' ? { cover: { art: inside.back!, as: 'record' as const } } : inside.kind === 'comic' ? { cover: { art: inside.back!, as: 'comic' as const } } : { art: inside.back }),
  facts: [inside.year ? String(inside.year) : '', ...inside.genres, inside.groups.length > 1 && inside.kind === 'show' ? count(inside.groups.length, 'season', 'seasons') : count(placesOf(inside).length, inside.one, inside.many)].filter(Boolean),
});

/** Lines through a title: the ones it came with, and what can be worked out from what the server has about every part already. */
export const threadsOf = (inside: Inside): (Thread & { own: boolean })[] => {
  const list = placesOf(inside), ids = (some: Place[]) => some.map(({ part }) => part.id), many = inside.groups.length > 1;
  const long = [...list].sort((a, b) => (b.part.minutes ?? b.part.secs ?? 0) - (a.part.minutes ?? a.part.secs ?? 0)).slice(0, Math.min(5, Math.ceil(list.length / 3))).sort((a, b) => a.i - b.i), varied = new Set(list.map(({ part }) => part.minutes ?? part.secs)).size > 4;
  const winter = list.filter(({ part }) => /^\d+-12-(0[5-9]|[12]\d)/.test(part.out ?? ''));
  const own = [
    { name: wordsOf(inside).unseen, ids: ids(list.filter(({ part }) => mine.state(part) === 'new')) },
    ...(many ? [{ name: 'How each one starts and ends', ids: ids(list.filter(({ group, p }) => p === 0 || p === group.parts.length - 1)) }] : []),
    ...(varied ? [{ name: 'The longest', ids: ids(long) }] : []),
    ...(winter.length > 2 && inside.kind === 'show' ? [{ name: 'Out in December', ids: ids(winter) }] : []),
  ];
  return [...inside.threads.map((one) => ({ ...one, own: false })), ...own.filter((one) => one.ids.length > 1).map((one) => ({ ...one, own: true }))];
};

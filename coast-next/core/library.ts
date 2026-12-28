// The one library: everything there is of every type, and what a part of it can be taken from. No looks in here.
import type { IconName } from '../../coastal';
import { byName } from '../../src/lib/screen-pages';
import type { Choice } from '../../src/next/narrow';
import type { Held, Shelved } from '../../src/next/library/sentence';
import type { Yours } from '../card/yours.svelte';
import * as pool from '../row-styles/pool';
import type { Title } from '../search/brain/library';
import { inPart } from '../see-all/data';
import { isHere } from './here';
import { houseOf } from './houses';
import { lists } from './lists';
import type { View } from '../progress/views';
import { shelved as screen, titleOf } from './data';
import { books, games, genreOf, going, runs, shelvedOf, works, type Kind, type Work } from './media';

export type Part = '' | 'movie' | 'show' | Kind | 'person';
/** Every type, in the order the menu has them. The library is always of one of them, never of all together. `held` is in which words it is asked for. */
export type Type = Exclude<Part, 'person'>;
export const parts: { value: Type; label: string; icon: IconName; held: Held }[] = [
  { value: 'movie', label: 'Movies', icon: 'film', held: 'movie' }, { value: 'show', label: 'Shows', icon: 'tv', held: 'show' },
  { value: 'album', label: 'Music', icon: 'music', held: 'music' }, { value: 'book', label: 'Books', icon: 'book', held: 'book' }, { value: 'comic', label: 'Comics', icon: 'comic', held: 'comic' }, { value: 'game', label: 'Games', icon: 'gamepad', held: 'game' },
];
/** Who is in all of it. They are only in the library. */
type Shelf = Omit<(typeof parts)[number], 'value'> & { value: Part };
const people: Shelf = { value: 'person', label: 'People', icon: 'friends', held: 'music' };
export const inLibrary: Shelf[] = [...parts, people];
export const partOf = (value: Part) => inLibrary.find((one) => one.value === value) ?? inLibrary[0]!;

const kinds = Object.keys(works) as Kind[], keyOf = (kind: Kind, id: string) => `${kind}:${id}`;
const own: Partial<Record<Kind, { id: string; genre?: string }[]>> = { book: books, comic: runs, game: games };
export const genres = [...new Set([...pool.screen.flatMap(({ genres }) => genres), ...Object.values(own).flatMap((list) => list.map(({ id }) => genreOf(list, id)))])].sort();
/** An album has no genre here. */
export const all: Shelved[] = [
  ...screen.filter(({ id }) => isHere('screen', id)).map((one) => ({ ...one, genres: titleOf(one.id)!.genres.map((name) => genres.indexOf(name)) })),
  ...kinds.flatMap((kind) => shelvedOf(kind).filter(({ id }) => isHere(kind, id)).map((one) => ({ ...one, id: keyOf(kind, one.id), genres: own[kind] ? [genres.indexOf(genreOf(own[kind], one.id))] : [] }))),
].sort(byName);

type Person = { name: string; line?: string; art?: string };
const castOf = (id: string): Person[] => pool.castOf(id).map(({ name, as, art }) => ({ name, line: as, art })), crewOf = (): Person[] => pool.some(4, 6).map(({ name, art }) => ({ name, line: 'Crew', art }));
const everyone = [...new Map([...castOf('avengers-age-of-ultron'), ...castOf('lanterns'), ...crewOf()].map((one) => [one.name, one])).values()];
const asShelf = (list: Person[]): Shelved[] => list.map(({ name }): Shelved => ({ id: `person:${name}`, name, kind: 'person', genres: [], seen: 0, added: '' })).sort(byName);

/** `short` is how it reads in the sentence. */
const views: (Choice<View> & { short: string })[] = [{ value: 'continue', label: 'Continue', short: 'in progress' }, { value: 'next', label: 'Next', short: 'up next' }, { value: 'paused', label: 'Paused', short: 'paused' }, { value: 'later', label: 'Later', short: 'saved for later' }, { value: 'favourites', label: 'Favourites', short: 'in your favourites' }];
const isView = (from: string): from is View => views.some(({ value }) => value === from);
/** Where it can be taken from. A studio or a person is only among them while it is the one, as there are too many to list. */
export const sources = (now: string): Choice[] => {
  const [what, name] = now.split(':');
  if (what === 'cast' || what === 'crew') { const of = titleOf(name!)?.name ?? ''; return [{ value: '', label: 'Everyone' }, { value: `cast:${name}`, label: `Cast of ${of}`, short: `in ${of}` }, { value: `crew:${name}`, label: `Crew of ${of}`, short: `behind ${of}` }]; }
  return [{ value: '', label: 'The whole library' }, ...views, ...lists.map(({ name }) => ({ value: `list:${name}`, label: name, short: `on ${name}` })), ...(what === 'studio' ? [{ value: now, label: name!, short: `by ${name}` }] : what === 'person' ? [{ value: now, label: name!, short: `with ${name}` }] : [])];
};
/** In an order of its own, and what that is called. */
export const orderOf = (from: string) => (isView(from) ? 'Latest first' : from.startsWith('list:') ? 'Your order' : undefined);
/** What is in there, by its id. */
function idsOf(from: string): string[] {
  if (isView(from)) return [...inPart(from).map(({ title }) => title.id), ...kinds.flatMap((kind) => (kind === 'album' || !(from in going[kind]) ? [] : going[kind][from as 'later'].map(({ id }) => keyOf(kind, id))))];
  if (from.startsWith('list:')) return (lists.find(({ name }) => `list:${name}` === from) ?? lists[0]!).titles.map(({ id }) => id);
  if (from.startsWith('studio:')) return houseOf(from.slice(7)).titles.map(({ id }) => id);
  return pool.pick(pool.roles.map(({ id }) => id), 60).map(({ id }) => id); // by hand: enough to scroll through
}
export function takenFrom(from: string, part: Part = ''): Shelved[] {
  if (part === 'person') return asShelf(from.startsWith('cast:') ? castOf(from.slice(5)) : from.startsWith('crew:') ? crewOf() : everyone);
  if (!from) return all;
  const kinds = new Map(all.map(({ id, kind }) => [id, kind])), ids = idsOf(from).filter((id) => !part || kinds.get(id) === part), at = new Map(ids.map((id, i) => [id, i + 1]));
  return all.filter(({ id }) => at.has(id)).map((one) => ({ ...one, place: at.get(one.id) }));
}

export type Entry = { title: Title; line?: string; facts?: Yours } | { work: Work } | { person: Person };
/** What to draw. In a part of the progress it says how far someone is. */
export function entryOf(id: string, from: string): Entry {
  const [kind, own] = [id.slice(0, id.indexOf(':')) as Kind, id.slice(id.indexOf(':') + 1)];
  if (id.startsWith('person:')) return { person: (from.startsWith('cast:') ? castOf(from.slice(5)) : from.startsWith('crew:') ? crewOf() : everyone).find(({ name }) => name === own)! };
  if (kind in works) { const has = (one: Work) => one.id === own; return { work: (isView(from) && kind !== 'album' && from in going[kind] && going[kind][from as 'later'].find(has)) || works[kind].find(has)! }; }
  const mine = isView(from) ? inPart(from).find(({ title }) => title.id === id) : undefined;
  return mine ? { title: mine.title, line: mine.line, facts: mine.facts } : { title: titleOf(id)! };
}

/** What a library page is of, as it stands in its address. */
export type Asked = { part: Part; from: string; genre: string };
export const idOf = ({ part = '', from = '', genre = '' }: Partial<Asked>) => [part || 'all', from, genre].map(encodeURIComponent).join('/').replace(/\/+$/, '');
/** Where nobody said of which type, it is the first that has something in it. */
export const askedOf = (id = ''): Asked => {
  const [part = '', from = '', genre = ''] = id.split('/').map(decodeURIComponent), asked = { from, genre: genres.includes(genre) ? genre : '' };
  if (inLibrary.some(({ value }) => value === part)) return { part: part as Part, ...asked };
  const found = takenFrom(from), at = genres.indexOf(asked.genre);
  return { part: (parts.find(({ value }) => found.some((one) => one.kind === value && (at < 0 || one.genres.includes(at)))) ?? parts[0]!).value, ...asked };
};

// The real search, with what it finds split by type, and a list to keep in the sidebar. Made-up titles only.
import type { CardBadge } from '../../coastal';
import { people as faces } from '../hub/people';
import { Bar, type Item } from '../search/brain/bar.svelte';
import { about, made, type Title } from '../search/brain/library';
import type { Made, Shape } from './looks';

/** One more of every kind the search has no made-up titles for yet. `line` is what stands under it. */
type More = Title & { line?: string };
const like = (id: string) => made.find((item) => item.id === id)!;
const more = (kind: string, medium: Title['medium'], ...all: [id: string, name: string, art: string, line: string, done?: number, minutes?: number][]) =>
  all.map(([id, name, art, line, done, minutes]): More => { const { tall, wide, large } = like(art); return { id, name, kind, medium, genres: [], here: true, tall, wide, large, line, done, minutes }; });
const extra = [
  ...more('episode', 'watch', ['paper-boats', 'Paper Boats', 'amber-route', 'The Amber Route, S3 E1', 0.3, 48], ['harbour-lights', 'Harbour Lights', 'low-sun', 'Low Sun, S1 E2'], ['the-long-shift', 'The Long Shift', 'kestrel-station', 'Kestrel Station, S2 E4', 0.6, 45]),
  ...more('book', 'read', ['paper-kingdom', 'Paper Kingdom', 'glasshouse-nine', 'Ada Finch', 0.8, 420], ['harbour-master', 'The Harbour Master', 'hollow-tide', 'Ivo Marsh']),
  ...more('comic', 'read', ['paper-fleet', 'Paper Fleet', 'winterkeep', 'Issue 3 of 6', 0.4], ['harbour-ghosts', 'Harbour Ghosts', 'saltglass', 'Issue 1 of 4']),
  ...more('audiobook', 'listen', ['paper-cities', 'Paper Cities', 'parallax-motel', 'Read by Ivo Marsh', 0.25, 480], ['harbour-songs', 'Harbour Songs', 'night-ferry', 'Read by June Alder']),
];
const titles: More[] = [...made, ...extra];

/** The types, each with one shape in it, so its names line up. */
const types: { name: string; shape: Shape; kind: string }[] = [
  { name: 'Films', shape: 'poster', kind: 'movie' },
  { name: 'Series', shape: 'poster', kind: 'show' },
  { name: 'Episodes', shape: 'wide', kind: 'episode' },
  { name: 'Music', shape: 'square', kind: 'album' },
  { name: 'Audiobooks', shape: 'square', kind: 'audiobook' },
  { name: 'Books', shape: 'poster', kind: 'book' },
  { name: 'Comics', shape: 'poster', kind: 'comic' },
  { name: 'Games', shape: 'wide', kind: 'game' },
];
const typeOf = (title: Title) => types.find(({ kind }) => kind === title.kind)!;
const time = (minutes: number) => (minutes < 100 ? `${minutes} min` : `${Math.round(minutes / 60)} hr`);
/** A title as the card takes it. */
export const cardOf = (title: More): Made => {
  const { shape } = typeOf(title), { done } = title;
  const badges: CardBadge[] = !done ? [] : done < 1 ? [{ id: 'left', sign: { value: done }, label: title.minutes ? time(Math.round(title.minutes * (1 - done))) : `${Math.round(done * 100)}%`, bare: 'tight' }] : [{ id: 'done', icon: 'checkCircle', label: 'Finished', bare: 'tight' }];
  return { id: title.id, name: title.name, shape, kind: '', art: (shape === 'poster' ? title.tall : title.wide) ?? undefined, line: title.line ?? (title.by || !title.year ? title.by ?? undefined : String(title.year)), done, badges };
};
export const personOf = ({ id, name, note }: Item): Made => ({ id, name, shape: 'circle', kind: '', line: note, art: faces.find((one) => one.name === name)?.face });

const pick = (...ids: string[]) => ids.map((id) => titles.find((item) => item.id === id)!);
/** What someone kept for later, of every type. */
const later = pick('night-ferry', 'parallax-motel', 'glasshouse-nine', 'saltglass', 'amber-route', 'the-long-shift', 'paper-boats', 'paper-kingdom', 'below-the-trees', 'slow-harbour', 'paper-cities', 'signal-lost', 'undertow');
const split = (all: More[]) => types.map((type) => ({ ...type, all: all.filter((title) => typeOf(title) === type) })).filter(({ all }) => all.length);
export const kept = split(later).map(({ name, all }) => ({ name, cards: all.map(cardOf) }));

/** How many of one type before the next one has its turn. */
const MANY = 3;
/** The search as it is, except that what it finds stands by type. The type with the best match goes first, and that match stays the big one on top. */
export class SplitBar extends Bar {
  override search(text: string): Item[] {
    const found = super.search(text);
    // "play" and a name is something to do, and already one short list.
    if (found.some(({ kind, id, title }) => kind === 'title' && title && id !== title.id)) return found;
    const hits = this.found(text, titles.filter(({ here }) => here)), best = found.find(({ fit }) => fit === 'banner');
    const named = (name: string, list: Item[]) => list.map((item, i): Item => ({ ...item, above: i ? undefined : name }));
    const order = (one: { all: Title[] }) => hits.indexOf(one.all[0]!);
    const byType = split(hits.filter(({ id }) => id !== best?.id)).sort((a, b) => order(a) - order(b)).flatMap(({ name, all }) => named(name, all.slice(0, MANY).map((title) => ({ ...this.asTitle(title), note: title.line ?? about(title) }))));
    const rest = found.filter(({ kind }) => kind !== 'title' && kind !== 'outside');
    return [...(best ? [best] : []), ...byType, ...named('People', rest.filter(({ kind }) => kind === 'person')), ...named('In Coast', rest.filter(({ kind }) => kind !== 'person')), ...found.filter(({ kind }) => kind === 'outside')];
  }
}
/** The card for something the search found. */
export const foundCard = (item: Item) => (item.title ? cardOf(titles.find(({ id }) => id === item.id) ?? item.title) : personOf(item));

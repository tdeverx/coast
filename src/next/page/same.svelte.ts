// The same story told in another way: the book of a movie, the comic of a show, the music of a game. By its name, in what the library knows. No looks in here.
import { api } from '#lib/ui/client.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { madeOf, shownOf } from '../titles';
import type { Hands, Spec } from './sheet';

const plain = (name: string) => name.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/^(?:the|a|an)\s+/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const said: Partial<Record<ReturnType<typeof madeOf>, string>> = { film: 'The movie', series: 'The show', book: 'The book', comic: 'The comic', album: 'The music', game: 'The game' };
/** The ones with this name that are something else than it is, one of each kind. A subtitle does not count, on either side. */
export function sameOf({ id, kind, title }: Pick<ShelfItem, 'id' | 'kind' | 'title'>, found: ShelfItem[]): ShelfItem[] {
  const names = (name: string) => new Set([plain(name), plain(name.split(/:\s| - | – /)[0]!)]), mine = names(title), kinds = new Set([kind]);
  return found.filter((one) => one.id !== id && !!said[madeOf(one.kind)] && [...names(one.title)].some((name) => name && mine.has(name)) && !kinds.has(one.kind) && !!kinds.add(one.kind));
}
export function sameStory(hands: Hands, of: () => Pick<ShelfItem, 'id' | 'kind' | 'title'> | undefined): { readonly row: Spec } {
  let found = $state.raw<ShelfItem[]>([]);
  const ask = (): Promise<void> | undefined => {
    const it = of();
    return it && api<{ items: ShelfItem[] }>(`search?${new URLSearchParams({ q: it.title.split(/:\s| - | – /)[0]!, scope: 'library' })}`, undefined, 'GET', { signal: hands.gone }).then(({ items }) => { found = sameOf(it, items); }, () => {});
  };
  const cards = $derived(found.map((one) => ({ title: { ...shownOf(one), line: said[madeOf(one.kind)] } })));
  return { get row(): Spec { return { key: 'same', name: 'The same story', as: 'cards', ask, cards }; } };
}

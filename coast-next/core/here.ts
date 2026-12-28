// What is in the library and what is not. The demo has no catalogue, so some of what nobody has begun, saved or put in a list counts as not there. No looks in here.
import * as pool from '../row-styles/pool';
import { inPart } from '../see-all/data';
import { lists } from './lists';
import { albums, books, games, going, runs, type Kind } from './media';

const views = ['continue', 'next', 'paused', 'later', 'favourites'] as const;
const known = new Set([...views.flatMap((view) => inPart(view).map(({ title }) => title.id)), ...lists.flatMap(({ titles }) => titles.map(({ id }) => id))]);
/** by hand: every third title, and every second of what there is less of, so both have enough to fill their rows */
const some = <One extends { id: string }>(list: One[], is: (one: One) => boolean, each = 2) => list.filter((one) => !is(one)).filter((_, i) => i % each === each - 2).map(({ id }) => id);
const used = (kind: Exclude<Kind, 'album'>) => new Set(going[kind].continue.map(({ id }) => id));
const missing: Record<'screen' | Kind, Set<string>> = {
  screen: new Set(some(pool.screen, ({ id }) => known.has(id), 3)), album: new Set(some(albums, () => false, 3)),
  book: new Set(some(books, ({ id, page }) => !!page || used('book').has(id))), comic: new Set(runs.filter(({ id }) => !used('comic').has(id)).map(({ id }) => id)), game: new Set(some(games, ({ id }) => used('game').has(id))),
};
export const isHere = (kind: 'screen' | Kind, id: string) => !missing[kind].has(id);

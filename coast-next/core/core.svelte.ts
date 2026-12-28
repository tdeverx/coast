// Where someone is, what each page is set to and how the demo is set. No looks in here.
import { getContext, setContext, tick } from 'svelte';
import { changed, kinds, wordsOf, type Setting } from '../../src/next/narrow';
import { answer, plain, settingsOf, type Said } from '../../src/next/library/sentence';
import { Picks } from '../card/picks.svelte';
import * as pool from '../row-styles/pool';
import { partsOf, viewsOf, type View as Part } from '../progress/views';
import { inPart } from '../see-all/data';
import { genres, say, shelved, titleOf, today } from './data';
import { pages, type PageId } from './pages';
import { albumOf, albums, bookOf, collectionOf, gameOf, going, heldOf, makerOf, runOf, shelvedOf, works, type Kind } from './media';

/** `id`: which one, for a page there are many of. */
export type At = { page: PageId; id?: string };
const many: PageId[] = ['title', 'album', 'artist', 'book', 'comic', 'game', 'prizes', 'collection', 'genre', 'progress'];
/** The name is large at its top. */
const pageOfOne: PageId[] = ['title', 'album', 'artist', 'book', 'comic', 'game', 'collection'];
/** What a library has at its foot: how it is ordered, which one it is, or all that is set as a sentence. */
export type LibraryFoot = 'order' | 'types' | 'sentence';
const read = (): At => {
  const said = location.hash.slice(1);
  if (said in pages && said !== 'title') return { page: said as PageId };
  const page = many.find((one) => said.startsWith(`${one}-`)), id = page && decodeURIComponent(said.slice(page.length + 1));
  return page && id && (page !== 'title' || titleOf(id)) ? { page, id } : { page: 'for-you' };
};
const hashOf = ({ page, id }: At) => (id ? `${page}-${encodeURIComponent(id)}` : page);
/** What each library page holds. */
const holds: Partial<Record<PageId, Kind>> = { music: 'album', books: 'book', comics: 'comic', games: 'game' };
const isKind = (kind: string): kind is Kind => kind in works;
/** A list someone made, in their order. */
const LIST = ['practical-magic', 'lake-house', 'heartstopper', 'the-gilded-age', 'ratatouille', 'stardust', 'casper', 'two-weeks'];
/** For You has everything in it, and so has the kind it can be set to. */
const more = [{ value: 'album', label: 'Music' }, { value: 'book', label: 'Books' }, { value: 'comic', label: 'Comics' }, { value: 'game', label: 'Games' }];
const begins: Said = { ...plain, order: 'title' };

export class Core {
  at = $state.raw<At>(read());
  trail = $state.raw<At[]>([]);
  #tops = new Map<string, number>();
  menu = $state(false); searching = $state(false); query = $state(''); hub = $state(false);
  party = $state(false); foot = $state<LibraryFoot>('order'); says = $state(true);
  picks = new Picks();
  /** Which part of a series or a collection is in view, when that is not where someone is. */
  look = $state<number>();

  nameOf = ({ page, id }: At) => { const found = page === 'title' ? titleOf(id ?? '') : page === 'album' ? albumOf(id) : page === 'artist' ? makerOf(id) : page === 'book' ? bookOf(id) : page === 'comic' ? runOf(id) : page === 'game' ? gameOf(id) : page === 'collection' ? collectionOf(id) : undefined; return found?.name ?? (page === 'genre' && id ? id : pages[page].name); };
  readonly page = $derived(pages[this.at.page]);
  readonly title = $derived(this.at.page === 'title' && this.at.id ? titleOf(this.at.id) : undefined);
  /** It is about one thing, whose name is large at its top. */
  readonly isOne = $derived(pageOfOne.includes(this.at.page));
  readonly before = $derived(this.page.menu ? undefined : this.trail.length ? this.nameOf(this.trail.at(-1)!) : 'For You');

  /** The two ways to see a page that has both. */
  whole = $state<Record<string, 'rows' | 'all'>>({});
  readonly wholeNow = $derived(this.whole[this.at.page] ?? 'rows');
  /** Which part of your progress, the same in its row and on its page. */
  part = $state<Part>('continue');
  /** What the progress row is about: one of the kinds that are read or played, or what is watched. */
  readonly goes = $derived.by((): Exclude<Kind, 'album'> | undefined => { const kind = this.medium ?? this.kindNow; return isKind(kind) && kind !== 'album' ? kind : undefined; });
  /** What is read or played has no next episode, so its parts are fewer. */
  readonly partNow = $derived<Part>(this.goes && !(this.part in going[this.goes]) ? 'continue' : this.part);
  readonly parts = $derived(partsOf(viewsOf(false).filter((view) => !this.goes || view in going[this.goes]), [], this.partNow).map((one) => ({ ...one, disabled: !this.goes && !inPart(one.value as Part).length })));
  crew = $state('cast');
  kind = $state<Record<string, string>>({});
  /** What the feed is set to stays as someone goes from one to the other, and to the guide. */
  /** The three that are one feed, each about something else. */
  readonly isFeed = $derived(['for-you', 'discover', 'later'].includes(this.at.page));
  readonly #kindOf = $derived(this.isFeed || this.at.page === 'guide' ? 'for-you' : this.at.page === 'progress' ? hashOf(this.at) : this.at.page);
  /** The guide only has what is on, so there it is everything while something else is chosen. */
  readonly kindNow = $derived.by(() => { const kind = this.kind[this.#kindOf] ?? (this.at.page === 'progress' ? this.at.id ?? this.kind['for-you'] : undefined) ?? ''; return this.at.page === 'guide' && isKind(kind) ? '' : kind; });
  said = $state<Record<string, Said>>({});
  readonly saidNow = $derived(this.said[this.at.page] ?? begins);
  say = (more: Partial<Said>) => { this.said = { ...this.said, [this.at.page]: { ...this.saidNow, ...more } }; };

  readonly isLibrary = $derived(this.at.page === 'movies' || this.at.page === 'shows');
  /** What the page is a library of, where that is no movies or shows. */
  readonly medium = $derived(holds[this.at.page]);
  readonly isGrid = $derived(this.isLibrary || (!!this.medium && this.wholeNow === 'all') || this.at.page === 'list' || ((this.at.page === 'genre' || this.at.page === 'studio' || this.at.page === 'person') && this.wholeNow === 'all'));
  readonly #all = $derived.by(() => {
    const { page } = this.at;
    if (this.medium) return shelvedOf(this.medium);
    if (this.isLibrary) return shelved.filter(({ kind }) => kind === (page === 'movies' ? 'movie' : 'show'));
    const ids = page === 'genre' ? pool.screen.filter(({ genres }) => genres.includes(this.at.id ?? 'Fantasy')).map(({ id }) => id) : page === 'studio' ? pool.pick(pool.houses[1]!.ids, 60).map(({ id }) => id) : page === 'person' ? pool.pick(pool.roles.map(({ id }) => id), 60).map(({ id }) => id) : pool.pick(LIST).map(({ id }) => id);
    return shelved.filter(({ id }) => ids.includes(id));
  });
  readonly held = $derived(this.medium ? heldOf[this.medium] : this.at.page === 'shows' ? 'show' as const : 'movie' as const);
  readonly inGrid = $derived(answer(this.#all, genres, this.saidNow, this.held));
  /** Everything the page can be set to, also what stands at its foot. */
  readonly settings = $derived.by((): Setting[] => {
    const { page } = this.at;
    if (this.isGrid) {
      const own = this.isLibrary ? genres.filter((name) => this.#all.some((one) => one.genres.includes(genres.indexOf(name)))) : [];
      return settingsOf({ said: this.saidNow, say: this.say, begins, kind: this.held }, { genres: own, parts: this.isLibrary || this.medium ? [] : kinds.slice(1) });
    }
    return this.isFeed || ['guide', 'progress'].includes(page) ? [{ key: 'kind', label: 'Kind', icon: 'film', value: this.kindNow, choices: this.isFeed ? [...kinds, ...more] : page === 'progress' ? [...kinds, ...more.filter(({ value }) => value !== 'album')] : kinds, set: (value) => { this.kind = { ...this.kind, [this.#kindOf]: value }; } }] : [];
  });
  /** What the filter has: what stands at the foot is not said twice. */
  readonly atFoot = $derived(!this.isLibrary || this.foot === 'types' ? [] : this.foot === 'order' ? ['order'] : this.settings.map(({ key }) => key).filter((key) => key !== 'long'));
  readonly narrow = $derived(this.settings.filter(({ key }) => !this.atFoot.includes(key)));
  readonly words = $derived(wordsOf(this.narrow));
  readonly set = $derived(changed(this.narrow).length > 0);
  clear = (all = this.narrow) => { for (const { choices, plain = choices[0]!.value, set } of changed(all)) set(plain); };

  /** Which day of the guide is in sight. */
  day = $state(today);
  /** Whether now is out of sight there, and the way back to it. */
  away = $state(false);
  toNow = () => {};
  /** What the menu says. A title says its own name, large, so there it is only the button. */
  readonly here = $derived(!this.says || (this.at.id && this.at.page !== 'genre' && this.at.page !== 'progress') || this.isOne ? undefined : this.at.page === 'guide' ? this.day === today ? 'Today' : say(this.day, { weekday: 'short', day: 'numeric', month: 'short' }) : this.at.page === 'studio' ? pool.houses[1]!.name : this.at.page === 'person' ? pool.person.name : this.nameOf(this.at));
  go = (at: At) => { location.hash = hashOf(at); };
  open = (id: string) => { if (titleOf(id)) this.go({ page: 'title', id }); };
  openWork = (kind: Kind, id: string) => this.go({ page: kind, id });
  /** What is only known by its name. */
  place = (page: 'collection' | 'album' | 'studio' | 'person', name: string) => this.go(page === 'collection' ? { page, id: name } : page === 'album' ? { page, id: (albums.find((one) => one.name === name) ?? albums[0]!).id } : { page });
  back = () => this.go(this.trail.at(-1) ?? { page: 'for-you' });
  /** The address changed, by a press here or by the browser. */
  hear = () => {
    const next = read(), last = this.trail.at(-1), from = hashOf(this.at);
    if (hashOf(next) === from) return;
    this.#tops.set(from, scrollY);
    const returns = !!last && hashOf(last) === hashOf(next);
    this.trail = pages[next.page].menu ? [] : returns ? this.trail.slice(0, -1) : [...this.trail, this.at];
    this.at = next; this.look = undefined; this.menu = this.searching = false; this.query = ''; this.picks.stop();
    if (matchMedia('(max-width: 816px)').matches) this.hub = false;
    const top = returns ? this.#tops.get(hashOf(next)) ?? 0 : 0;
    // by hand: a grid only knows how high its lines are once they stand there, so it is brought back once more after that
    void tick().then(() => { const there = () => scrollTo({ top, behavior: 'instant' }); there(); setTimeout(there, 32); });
  };
}
const key = Symbol('core');
export const provideCore = () => setContext(key, new Core());
export const useCore = () => getContext<Core>(key);

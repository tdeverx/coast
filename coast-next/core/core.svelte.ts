// Where someone is, what each page is set to and how the demo is set. No looks in here.
import { getContext, setContext, tick } from 'svelte';
import { changed, kinds, wordsOf, type Setting } from '../../src/next/narrow';
import { answer, plain, settingsOf, type Said } from '../../src/next/library/sentence';
import { Picks } from '../card/picks.svelte';
import * as pool from '../row-styles/pool';
import type { View as Part } from '../progress/views';
import { dateOf, genres, mondayOf, say, shelved, titleOf, today } from './data';
import { pages, type PageId } from './pages';

export type At = { page: PageId; title?: string };
export type Span = 'day' | 'week' | 'month';
/** What a library has at its foot: how it is ordered, which one it is, or all that is set as a sentence. */
export type LibraryFoot = 'order' | 'types' | 'sentence';
const read = (): At => { const page = location.hash.slice(1), title = page.startsWith('title-') ? page.slice('title-'.length) : ''; return title && titleOf(title) ? { page: 'title', title } : page in pages && page !== 'title' ? { page: page as PageId } : { page: 'for-you' }; };
const hashOf = ({ page, title }: At) => (title ? `title-${title}` : page);
/** A list someone made, in their order. */
const LIST = ['practical-magic', 'lake-house', 'heartstopper', 'the-gilded-age', 'ratatouille', 'stardust', 'casper', 'two-weeks'];
const begins: Said = { ...plain, order: 'title' };

export class Core {
  at = $state.raw<At>(read());
  trail = $state.raw<At[]>([]);
  #tops = new Map<string, number>();
  menu = $state(false); filter = $state(false); searching = $state(false); query = $state(''); hub = $state(false);
  party = $state(false); foot = $state<LibraryFoot>('order'); says = $state(true);
  picks = new Picks();

  nameOf = ({ page, title }: At) => (title && titleOf(title)?.name) || pages[page].name;
  readonly page = $derived(pages[this.at.page]);
  readonly title = $derived(this.at.title ? titleOf(this.at.title) : undefined);
  readonly before = $derived(this.page.menu ? undefined : this.trail.length ? this.nameOf(this.trail.at(-1)!) : 'For You');

  /** The two ways to see a page that has both. */
  whole = $state<Record<string, 'rows' | 'all'>>({});
  readonly wholeNow = $derived(this.whole[this.at.page] ?? 'rows');
  part = $state<Part>('continue');
  crew = $state('cast');
  kind = $state<Record<string, string>>({});
  readonly kindNow = $derived(this.kind[this.at.page] ?? '');
  said = $state<Record<string, Said>>({});
  readonly saidNow = $derived(this.said[this.at.page] ?? begins);
  say = (more: Partial<Said>) => { this.said = { ...this.said, [this.at.page]: { ...this.saidNow, ...more } }; };

  readonly isLibrary = $derived(this.at.page === 'movies' || this.at.page === 'shows');
  readonly isGrid = $derived(this.isLibrary || this.at.page === 'list' || ((this.at.page === 'genre' || this.at.page === 'studio' || this.at.page === 'person') && this.wholeNow === 'all'));
  readonly #all = $derived.by(() => {
    const { page } = this.at;
    if (this.isLibrary) return shelved.filter(({ kind }) => kind === (page === 'movies' ? 'movie' : 'show'));
    const ids = page === 'genre' ? pool.screen.filter(({ genres }) => genres.includes('Fantasy')).map(({ id }) => id) : page === 'studio' ? pool.pick(pool.houses[1]!.ids, 60).map(({ id }) => id) : page === 'person' ? pool.pick(pool.roles.map(({ id }) => id), 60).map(({ id }) => id) : pool.pick(LIST).map(({ id }) => id);
    return shelved.filter(({ id }) => ids.includes(id));
  });
  readonly inGrid = $derived(answer(this.#all, genres, this.saidNow, this.at.page === 'shows' ? 'show' : 'movie'));
  /** Everything the page can be set to, also what stands at its foot. */
  readonly settings = $derived.by((): Setting[] => {
    const { page } = this.at;
    if (this.isGrid) {
      const own = this.isLibrary ? genres.filter((name) => this.#all.some((one) => one.genres.includes(genres.indexOf(name)))) : [];
      return settingsOf({ said: this.saidNow, say: this.say, begins, kind: page === 'shows' ? 'show' : 'movie' }, { genres: own, parts: this.isLibrary ? [] : kinds.slice(1) });
    }
    return ['for-you', 'later', 'calendar', 'progress'].includes(page) ? [{ key: 'kind', label: 'Kind', icon: 'film', value: this.kindNow, choices: kinds, set: (value) => { this.kind = { ...this.kind, [page]: value }; } }] : [];
  });
  /** What the filter has: what stands at the foot is not said twice. */
  readonly atFoot = $derived(!this.isLibrary || this.foot === 'types' ? [] : this.foot === 'order' ? ['order'] : this.settings.map(({ key }) => key).filter((key) => key !== 'long'));
  readonly narrow = $derived(this.settings.filter(({ key }) => !this.atFoot.includes(key)));
  readonly words = $derived(wordsOf(this.narrow));
  readonly set = $derived(changed(this.narrow).length > 0);
  clear = (all = this.narrow) => { for (const { choices, plain = choices[0]!.value, set } of changed(all)) set(plain); };

  /** The calendar: how much of it is there at once, and a day in that. */
  span = $state<Span>('month');
  day = $state(today);
  readonly month = $derived.by(() => { const date = dateOf(this.day), first = this.day - date.getUTCDate() + 1; return { first, many: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate() }; });
  /** The days it is about. */
  readonly days = $derived(this.span === 'day' ? { from: this.day, many: 1 } : this.span === 'week' ? { from: mondayOf(this.day), many: 7 } : { from: this.month.first, many: this.month.many });
  readonly near = $derived(this.span === 'day' ? (this.day === today ? 'Today' : say(this.day, { weekday: 'short', day: 'numeric', month: 'short' })) : say(this.span === 'week' ? mondayOf(this.day) + 3 : this.day, { month: 'long' }));
  step = (by: number) => {
    if (this.span === 'month') { const next = by > 0 ? this.month.first + this.month.many : this.month.first - 1; this.day = next; if (by < 0) this.day = this.month.first; if (this.month.first <= today && today < this.month.first + this.month.many) this.day = today; }
    else this.day += by * (this.span === 'week' ? 7 : 1);
  };
  spans = (to: Span, day = this.day) => { this.day = day; this.span = to; scrollTo({ top: 0, behavior: 'instant' }); };

  /** What the menu says. A title says its own name, large, so there it is only the button. */
  readonly here = $derived(!this.says || this.at.title ? undefined : this.at.page === 'calendar' ? this.near : this.at.page === 'studio' ? pool.houses[1]!.name : this.at.page === 'person' ? pool.person.name : this.page.name);
  go = (at: At) => { location.hash = hashOf(at); };
  open = (id: string) => { if (titleOf(id)) this.go({ page: 'title', title: id }); };
  back = () => this.go(this.trail.at(-1) ?? { page: 'for-you' });
  /** The address changed, by a press here or by the browser. */
  hear = () => {
    const next = read(), last = this.trail.at(-1), from = hashOf(this.at);
    if (hashOf(next) === from) return;
    this.#tops.set(from, scrollY);
    const returns = !!last && hashOf(last) === hashOf(next);
    this.trail = pages[next.page].menu ? [] : returns ? this.trail.slice(0, -1) : [...this.trail, this.at];
    this.at = next; this.menu = this.filter = this.searching = false; this.query = ''; this.picks.stop();
    if (matchMedia('(max-width: 816px)').matches) this.hub = false;
    const top = returns ? this.#tops.get(hashOf(next)) ?? 0 : 0;
    // by hand: a grid only knows how high its lines are once they stand there, so it is brought back once more after that
    void tick().then(() => { const there = () => scrollTo({ top, behavior: 'instant' }); there(); requestAnimationFrame(() => requestAnimationFrame(there)); });
  };
}
const key = Symbol('core');
export const provideCore = () => setContext(key, new Core());
export const useCore = () => getContext<Core>(key);

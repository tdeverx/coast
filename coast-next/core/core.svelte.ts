// Where someone is, what each page is set to and how the demo is set. No looks in here.
import { getContext, setContext, tick } from 'svelte';
import { changed, wordsOf, type Setting } from '../../src/next/narrow';
import { answer, plain, settingsOf, type Order, type Said } from '../../src/next/library/sentence';
import { Picks } from '../card/picks.svelte';
import * as pool from '../row-styles/pool';
import { partsOf, viewsOf, type View } from '../progress/views';
import { inPart } from '../see-all/data';
import { Stage } from './backstage/stage.svelte';
import { say, titleOf, today } from './data';
import { askedOf, genres, idOf, inLibrary, orderOf, partOf, parts, sources, takenFrom, type Asked, type Part, type Type } from './library';
import { pages, type PageId } from './pages';
import { oneOf, type Inside } from './places';
import { houseOf } from './houses';
import { albumOf, albums, bookOf, collectionOf, gameOf, going, makerOf, runOf, works, type Kind } from './media';

/** `id`: which one, for a page there are many of. */
export type At = { page: PageId; id?: string; /** Which visit it is. Back to one is that same visit, so what draws the pages can have kept it. */ visit?: number; /** The side it came in from, by the switch. Any other page comes up from the foot. */ came?: 'left' | 'right' };
/** How someone got here: to the other way to see the same, one thing deeper, from one thing to the next, somewhere else altogether, or back. */
export type Went = 'side' | 'in' | 'next' | 'jump' | 'back';
/** These always have a type: the first, when nobody said which. */
const typed: PageId[] = ['discover'];
/** How the rows of each type are called in an address. */
const homes: Record<string, Type> = { movies: 'movie', shows: 'show', music: 'album', books: 'book', comics: 'comic', games: 'game' };
const many: PageId[] = [...typed, 'title', 'album', 'artist', 'book', 'comic', 'game', 'prizes', 'collection', 'genre', 'studio', 'library', 'automation'];
/** The name is large at its top. */
const pageOfOne: PageId[] = ['title', 'album', 'artist', 'book', 'comic', 'game', 'collection'];
const read = (): At => {
  const said = location.hash.slice(1).replace(/^suggestions/, 'discover');
  if (said === 'cast') return { page: 'library', id: idOf({ part: 'person', from: 'cast:avengers-age-of-ultron' }) };
  // The full page of the progress is the library too.
  if (/^progress(-|$)/.test(said)) return { page: 'library', id: idOf({ part: said.slice(9) as Type, from: 'continue' }) };
  if (said in homes) return { page: 'discover', id: homes[said] };
  // What had a page of its own before, and is part of one now.
  if (said === 'later' || said === 'lists') return { page: 'for-you' };
  if (said === 'discover') return { page: said, id: parts[0]!.value };
  if (said in pages && said !== 'title') return { page: said as PageId };
  const page = many.find((one) => said.startsWith(`${one}-`)), rest = page && said.slice(page.length + 1), id = page === 'library' ? rest : rest && decodeURIComponent(rest);
  return page && id && (page !== 'title' || titleOf(id)) && (!typed.includes(page) || parts.some(({ value }) => value === id)) ? { page, id } : { page: 'for-you' };
};
const hashOf = ({ page, id }: At) => (id ? `${page}-${page === 'library' ? id : encodeURIComponent(id)}` : page);
const isKind = (kind: string): kind is Kind => kind in works;
export class Core {
  at = $state.raw<At>({ ...read(), visit: 0 });
  trail = $state.raw<At[]>([]);
  /** How they got here last, and which way the switch at the top left went. */
  went: Went = 'jump'; heads = 1;
  /** Pages lie on each other, so back takes this one away to where it came from. Without it back points left. */
  lies = $state(false);
  readonly leaves = $derived(this.lies ? this.at.came ?? 'down' : 'left');
  #visits = 0; #sides = false; #backs = false;
  #tops = new Map<string, number>();
  /** Opens the search a step in: in one of its lists, or in a type. */
  find = (_: Inside) => {};
  searching = $state(false); query = $state('');
  /** Backstage, and the sidebar it opens in. */
  backstage = new Stage((id) => this.go({ page: 'automation', id }));
  get hub() { return this.backstage.open; }
  set hub(open) { this.backstage.open = open; }
  party = $state(false); says = $state(true);
  /** Whether the ways to see something are written out, or only their icons. */
  written = $state(false);
  /** Whether what isn't in the library is in black and white. */
  greys = $state(true);
  picks = new Picks();
  constructor() { if (location.hash === '#backstage') this.backstage.enter(); }
  /** Which part of a series or a collection is in view, when that is not where someone is. */
  look = $state<number>();

  nameOf = ({ page, id }: At) => { const found = page === 'title' ? titleOf(id ?? '') : page === 'album' ? albumOf(id) : page === 'artist' ? makerOf(id) : page === 'book' ? bookOf(id) : page === 'comic' ? runOf(id) : page === 'game' ? gameOf(id) : page === 'collection' ? collectionOf(id) : page === 'automation' ? this.backstage.hub.running.automations.one(id!) : undefined; return found?.name ?? (page === 'genre' && id ? id : page === 'studio' ? houseOf(id).name : page === 'library' ? partOf(askedOf(id).part).label : typed.includes(page) && id ? partOf(id as Type).label : pages[page].name); };
  readonly page = $derived(pages[this.at.page]);
  readonly title = $derived(this.at.page === 'title' && this.at.id ? titleOf(this.at.id) : undefined);
  /** It is about one thing, whose name is large at its top. */
  readonly isOne = $derived(pageOfOne.includes(this.at.page));
  readonly isLibrary = $derived(this.at.page === 'library');
  /** The two ways to see the same, at the top left: home as rows or what is upcoming, as the guide, and the library as rows or as the grid. */
  readonly ways = $derived.by(() => {
    const { page } = this.at;
    if (page === 'for-you' || page === 'guide') return [{ value: 'for-you', label: 'For You', icon: 'sparkle' as const }, { value: 'guide', label: 'Upcoming', icon: 'calendar' as const }];
    return this.isLibrary || (['discover', 'genre', 'studio', 'person'] as PageId[]).includes(page) ? [{ value: 'discover', label: 'Discover', icon: 'discover' as const }, { value: 'library', label: 'Library', icon: 'grid' as const }] : [];
  });
  readonly way = $derived(this.ways.some(({ value }) => value === this.at.page) ? this.at.page : this.ways[0]?.value);
  /** Where back goes. Whatever way someone came, it ends at home, and only there is nothing before it. */
  readonly before = $derived(this.at.page === 'for-you' || this.at.page === 'guide' ? undefined : this.trail.length ? this.nameOf(this.trail.at(-1)!) : pages['for-you'].name);

  /** Which part of your progress, the same in its row and on its page. */
  part = $state<View>('continue');
  /** What the progress row is about: one of the kinds that are read or played, or what is watched. */
  readonly goes = $derived.by((): Exclude<Kind, 'album'> | undefined => { const kind = this.kindNow; return isKind(kind) && kind !== 'album' ? kind : undefined; });
  /** What is read or played has no next episode, so its parts are fewer. */
  readonly partNow = $derived<View>(this.goes && !(this.part in going[this.goes]) ? 'continue' : this.part);
  readonly parts = $derived(partsOf(viewsOf(false).filter((view) => !this.goes || view in going[this.goes]), [], this.partNow).map((one) => ({ ...one, disabled: !this.goes && !inPart(one.value as View).length })));
  /** Of which type the rows are. */
  readonly kindNow = $derived.by((): Type => { return typed.includes(this.at.page) ? (this.at.id ?? '') as Type : this.at.page === 'genre' ? this.#inGenre : ''; });
  #inGenre = $state<Type>('');
  /** What the library is of. It stands in the address, so a link leads to the same. */
  readonly asked = $derived(askedOf(this.isLibrary ? this.at.id : undefined));
  /** How it is put, which is only for as long as someone is there. */
  #put = $state.raw<{ seen: Said['seen']; long: string; order?: Order }>({ seen: 'any', long: 'any' });
  readonly #order = $derived(orderOf(this.asked.from));
  readonly #begins = $derived<Said>({ ...plain, order: this.#order ? 'place' : 'title' });
  readonly saidNow = $derived<Said>({ seen: this.#put.seen, long: this.#put.long, order: this.#put.order ?? this.#begins.order, genre: this.asked.genre, part: this.asked.part });
  /** Another of its words. It is the same page, so there is nothing to go back to. */
  ask = (more: Partial<Asked>) => {
    this.at = { page: 'library', id: idOf({ ...this.asked, ...more }), visit: this.at.visit };
    history.replaceState(null, '', `#${hashOf(this.at)}`);
    // What only the one before had: how long a movie is, or the order of a list.
    if ('part' in more) this.#put = { ...this.#put, long: 'any', order: this.#put.order === 'long' ? undefined : this.#put.order };
    if ('from' in more) this.#put = { ...this.#put, order: undefined };
    scrollTo({ top: 0, behavior: 'instant' });
  };
  say = ({ genre, part: _, ...put }: Partial<Said>) => { if (genre !== undefined) this.ask({ genre }); else { this.#put = { ...this.#put, ...put }; scrollTo({ top: 0, behavior: 'instant' }); } };
  readonly held = $derived(partOf(this.asked.part).held);
  readonly inGrid = $derived(this.isLibrary ? answer(takenFrom(this.asked.from, this.asked.part), genres, this.saidNow, this.held) : []);
  /** What the library can be set to, in the order it is read: what, from where, of which genre, seen or not, how long, and in which order. The rows can't be set to anything. */
  readonly settings = $derived.by((): Setting[] => {
    if (!this.isLibrary) return [];
    const { part, from } = this.asked, own = part === 'album' || part === 'person' ? [] : genres.filter((_, at) => takenFrom('').some((one) => (!part || one.kind === part) && one.genres.includes(at)));
    const rest = settingsOf({ said: this.saidNow, say: this.say, begins: this.#begins, kind: this.held }, { genres: own, own: !!this.#order });
    const all: Setting[] = [
      { key: 'part', label: 'Kind', icon: partOf(part).icon, value: part, plain: part, choices: inLibrary, set: (to) => this.ask({ part: to as Part, ...((to === 'album' || to === 'person') && { genre: '' }), ...((to === 'person' || part === 'person') && { from: '' }) }) },
      { key: 'from', label: 'From', icon: 'library', value: from, choices: part === 'person' && !from ? sources('').slice(0, 1) : sources(from), set: (from) => this.ask({ from }) },
      ...rest.filter(({ key }) => part !== 'person' || key === 'order').map((one): Setting => (one.key === 'order' && this.#order ? { ...one, choices: one.choices.map((choice) => (choice.value === 'place' ? { ...choice, label: this.#order! } : choice)) } : one)).map((one) => (part === 'person' && one.key === 'order' ? { ...one, choices: one.choices.slice(0, 1) } : one)),
    ];
    return all.filter(({ choices }) => choices.length > 1);
  });
  /** What the search starts inside of here: the type, genre, studio or person this is about. */
  readonly inside = $derived.by((): Inside | undefined => {
    const { page, id } = this.at, { part, from, genre } = this.asked;
    if (this.isLibrary) return /^(studio|person):/.test(from) ? from as Inside : from || part === 'person' ? undefined : part || (genre ? `genre:${genre}` : undefined);
    return page === 'discover' ? (id as Type) || undefined : page === 'genre' ? `genre:${id ?? pages.genre.name}` : page === 'studio' ? `studio:${houseOf(id).name}` : page === 'person' ? `person:${pool.person.name}` : undefined;
  });
  /** What the menu beside the switch has: all but the type and where it is from, which are chosen where someone comes in. */
  readonly filters = $derived(this.settings.filter(({ key }) => key !== 'part' && key !== 'from'));
  /** What is set, in a few words, with the row or list someone came from. */
  readonly words = $derived(wordsOf(this.settings.filter(({ key }) => key !== 'part')).replace(/^./, (first) => first.toUpperCase()));
  /** The same without where it is from, for beside a name that says that. */
  readonly narrowed = $derived(wordsOf(this.filters.filter(({ key }) => !(key === 'genre' && this.inside?.startsWith('genre:')))));
  readonly set = $derived(changed(this.settings).length > 0);
  clear = () => { for (const { choices, plain = choices[0]!.value, set } of changed(this.settings)) set(plain); };

  /** The other way to see the same: that type, that genre, that studio. */
  turn = (to: string) => {
    const { page, id } = this.at;
    this.#sides = true; this.heads = this.ways[0]?.value === to ? -1 : 1;
    if (to === 'for-you' || to === 'guide') return this.go({ page: to });
    this.#turned = true;
    if (to === 'library') return this.library({ part: this.kindNow, ...(page === 'genre' ? { genre: id ?? 'Fantasy' } : page === 'studio' ? { from: `studio:${houseOf(id).name}` } : page === 'person' ? { from: `person:${pool.person.name}` } : {}) });
    const { part, from, genre } = this.asked, what = from.split(':')[0];
    if (what === 'studio') return this.go({ page: what, id: from.slice(7) });
    if (what === 'person') return this.go({ page: what });
    const kind = part === 'person' ? 'movie' : part;
    if (genre) { this.#inGenre = isKind(kind) ? '' : kind; return this.go({ page: 'genre', id: genre }); }
    this.go({ page: 'discover', id: kind });
  };
  #turned = false;

  /** Which day of the guide is in sight. */
  day = $state(today);
  /** Whether now is out of sight there, and the way back to it. */
  away = $state(false);
  toNow = () => {};
  /** Where someone is, for what can say so. A title says its own name, large. */
  readonly here = $derived(!this.says || this.at.page === 'for-you' || (this.at.id && this.at.page !== 'genre' && this.at.page !== 'studio' && !this.isLibrary && !typed.includes(this.at.page)) || this.isOne ? undefined : this.at.page === 'guide' ? this.day === today ? 'Today' : say(this.day, { weekday: 'short', day: 'numeric', month: 'short' }) : this.at.page === 'studio' ? houseOf(this.at.id).name : this.at.page === 'person' ? pool.person.name : (this.isLibrary && this.inside && oneOf(this.inside)?.name) || this.nameOf(this.at));
  /** All there is, or a part of it. */
  library = (asked: Partial<Asked> = {}) => this.go({ page: 'library', id: idOf(asked) });
  go = (at: At) => { location.hash = hashOf(at); };
  open = (id: string) => { if (titleOf(id)) this.go({ page: 'title', id }); };
  /** Whatever it is, by its id in the library. */
  openAny = (id: string) => { const [kind = '', ...own] = id.split(':'); if (kind === 'person') this.go({ page: 'person' }); else if (isKind(kind)) this.openWork(kind, own.join(':')); else this.open(id); };
  openWork = (kind: Kind, id: string) => this.go({ page: kind, id });
  /** What is only known by its name. */
  place = (page: 'collection' | 'album' | 'studio' | 'person', name: string) => this.go(page === 'collection' ? { page, id: name } : page === 'album' ? { page, id: (albums.find((one) => one.name === name) ?? albums[0]!).id } : page === 'studio' ? { page, id: houseOf(name).name } : { page });
  back = () => { this.#backs = true; this.go(this.trail.at(-1) ?? { page: 'for-you' }); };
  /** The address changed, by a press here or by the browser. */
  hear = () => {
    // Not a page, so whatever is there stays.
    if (location.hash === '#backstage') { history.replaceState(null, '', `#${hashOf(this.at)}`); this.backstage.enter(); return; }
    const asked = read(), last = this.trail.at(-1), from = hashOf(this.at), one = this.isOne;
    if (hashOf(asked) === from) return;
    this.#tops.set(from, scrollY);
    const returns = !!last && hashOf(last) === hashOf(asked), next: At = returns ? last : { ...asked, visit: ++this.#visits, came: this.#sides && !this.#backs ? this.heads > 0 ? 'right' : 'left' : undefined };
    this.went = returns || this.#backs ? 'back' : this.#sides ? 'side' : pages[next.page].menu || (this.searching && !pageOfOne.includes(next.page)) ? 'jump' : one && pageOfOne.includes(next.page) ? 'next' : 'in';
    this.#sides = this.#backs = false;
    this.trail = pages[next.page].menu || this.#turned ? [] : returns ? this.trail.slice(0, -1) : [...this.trail, this.at];
    if (next.page === 'library') { this.#put = { seen: 'any', long: 'any' }; history.replaceState(null, '', `#${hashOf(next)}`); }
    this.#turned = false; this.at = next; this.look = undefined; this.searching = false; this.query = ''; this.picks.stop();
    if (next.page === 'automation' || matchMedia('(max-width: 816px)').matches) this.hub = false;
    if (from.startsWith('automation-') && returns) this.backstage.returned();
    const top = returns ? this.#tops.get(hashOf(next)) ?? 0 : 0;
    // by hand: a grid only knows how high its lines are once they stand there, so it is brought back once more after that
    void tick().then(() => { const there = () => scrollTo({ top, behavior: 'instant' }); there(); setTimeout(there, 32); });
  };
}
const key = Symbol('core');
export const provideCore = () => setContext(key, new Core());
export const useCore = () => getContext<Core>(key);
/** The same for a page that is on its way out: it goes on saying what it said while someone was there. `here` is whether someone still is. */
export function holdCore(core: Core, here: () => boolean) {
  const said = new Map<string | symbol, unknown>();
  setContext(key, new Proxy(core, {
    get(core, name) {
      if (!here() && said.has(name)) return said.get(name);
      const now = Reflect.get(core, name, core) as unknown;
      if (here()) said.set(name, now);
      return now;
    },
    set: (core, name, to) => Reflect.set(core, name, to, core),
  }));
}

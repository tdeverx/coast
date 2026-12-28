// Where someone is, what each page is set to and how the demo is set. No looks in here.
import { getContext, setContext, tick } from 'svelte';
import { changed, chosen, type Setting } from '../../src/next/narrow';
import { answer, plain, settingsOf, type Order, type Said } from '../../src/next/library/sentence';
import { Picks } from '../card/picks.svelte';
import * as pool from '../row-styles/pool';
import { partsOf, viewsOf, type View } from '../progress/views';
import { inPart } from '../see-all/data';
import { Stage } from './backstage/stage.svelte';
import { say, titleOf, today } from './data';
import { askedOf, genres, idOf, inLibrary, orderOf, partOf, parts, sources, takenFrom, type Asked, type Part, type Type } from './library';
import { pages, type PageId } from './pages';
import { albumOf, albums, bookOf, collectionOf, gameOf, going, makerOf, runOf, works, type Kind } from './media';

/** `id`: which one, for a page there are many of. */
export type At = { page: PageId; id?: string };
/** The feed, of one type or of all of them. The guide only has what is on. */
const feeds: PageId[] = ['for-you', 'discover', 'later'], typed: PageId[] = [...feeds, 'guide'];
/** How the rows of each type are called in an address. */
const homes: Record<string, Type> = { movies: 'movie', shows: 'show', music: 'album', books: 'book', comics: 'comic', games: 'game' };
const many: PageId[] = [...typed, 'title', 'album', 'artist', 'book', 'comic', 'game', 'prizes', 'collection', 'genre', 'library', 'automation'];
/** The name is large at its top. */
const pageOfOne: PageId[] = ['title', 'album', 'artist', 'book', 'comic', 'game', 'collection'];
const read = (): At => {
  const said = location.hash.slice(1);
  if (said === 'cast') return { page: 'library', id: idOf({ part: 'person', from: 'cast:avengers-age-of-ultron' }) };
  // The full page of the progress is the library too.
  if (/^progress(-|$)/.test(said)) return { page: 'library', id: idOf({ part: said.slice(9) as Type, from: 'continue' }) };
  if (said in homes) return { page: 'for-you', id: homes[said] };
  if (said in pages && said !== 'title') return { page: said as PageId };
  const page = many.find((one) => said.startsWith(`${one}-`)), rest = page && said.slice(page.length + 1), id = page === 'library' ? rest : rest && decodeURIComponent(rest);
  return page && id && (page !== 'title' || titleOf(id)) && (!typed.includes(page) || parts.some(({ value }) => value === id)) ? { page, id } : { page: 'for-you' };
};
const hashOf = ({ page, id }: At) => (id ? `${page}-${page === 'library' ? id : encodeURIComponent(id)}` : page);
const isKind = (kind: string): kind is Kind => kind in works;
export class Core {
  at = $state.raw<At>(read());
  trail = $state.raw<At[]>([]);
  #tops = new Map<string, number>();
  menu = $state(false); searching = $state(false); query = $state('');
  /** Backstage, and the sidebar it opens in. */
  backstage = new Stage((id) => this.go({ page: 'automation', id }));
  get hub() { return this.backstage.open; }
  set hub(open) { this.backstage.open = open; }
  party = $state(false); says = $state(true);
  picks = new Picks();
  constructor() { if (location.hash === '#backstage') this.backstage.enter(); }
  /** Which part of a series or a collection is in view, when that is not where someone is. */
  look = $state<number>();

  nameOf = ({ page, id }: At) => { const found = page === 'title' ? titleOf(id ?? '') : page === 'album' ? albumOf(id) : page === 'artist' ? makerOf(id) : page === 'book' ? bookOf(id) : page === 'comic' ? runOf(id) : page === 'game' ? gameOf(id) : page === 'collection' ? collectionOf(id) : page === 'automation' ? this.backstage.hub.running.automations.one(id!) : undefined; return found?.name ?? (page === 'genre' && id ? id : page === 'library' ? askedOf(id).part ? partOf(askedOf(id).part).label : 'Library' : page === 'for-you' && id ? partOf(id as Type).label : pages[page].name); };
  readonly page = $derived(pages[this.at.page]);
  readonly title = $derived(this.at.page === 'title' && this.at.id ? titleOf(this.at.id) : undefined);
  /** It is about one thing, whose name is large at its top. */
  readonly isOne = $derived(pageOfOne.includes(this.at.page));
  readonly isLibrary = $derived(this.at.page === 'library');
  /** Rows or the grid. On a page about one thing neither, but it is still the way to both. */
  readonly way = $derived(this.isLibrary ? 'library' : this.page.menu || ['genre', 'studio', 'person'].includes(this.at.page) ? 'for-you' : '');
  readonly before = $derived(this.page.menu || (this.way && !this.trail.length) ? undefined : this.trail.length ? this.nameOf(this.trail.at(-1)!) : 'For You');

  /** Which part of your progress, the same in its row and on its page. */
  part = $state<View>('continue');
  /** What the progress row is about: one of the kinds that are read or played, or what is watched. */
  readonly goes = $derived.by((): Exclude<Kind, 'album'> | undefined => { const kind = this.kindNow; return isKind(kind) && kind !== 'album' ? kind : undefined; });
  /** What is read or played has no next episode, so its parts are fewer. */
  readonly partNow = $derived<View>(this.goes && !(this.part in going[this.goes]) ? 'continue' : this.part);
  readonly parts = $derived(partsOf(viewsOf(false).filter((view) => !this.goes || view in going[this.goes]), [], this.partNow).map((one) => ({ ...one, disabled: !this.goes && !inPart(one.value as View).length })));
  /** The three that are one feed, each about something else. */
  readonly isFeed = $derived(feeds.includes(this.at.page));
  /** Of which type the rows are. It stands in the address, and stays as someone goes from one to the other. */
  readonly kindNow = $derived.by((): Type => { const kind = typed.includes(this.at.page) ? (this.at.id ?? '') as Type : this.at.page === 'genre' ? this.#inGenre : ''; return this.at.page === 'guide' && isKind(kind) ? '' : kind; });
  #inGenre = $state<Type>('');
  focus = (page: PageId) => this.go({ page, id: this.kindNow || undefined });
  /** What the library is of. It stands in the address, so a link leads to the same. */
  readonly asked = $derived(askedOf(this.isLibrary ? this.at.id : undefined));
  /** How it is put, which is only for as long as someone is there. */
  #put = $state.raw<{ seen: Said['seen']; long: string; order?: Order }>({ seen: 'any', long: 'any' });
  readonly #order = $derived(orderOf(this.asked.from));
  readonly #begins = $derived<Said>({ ...plain, order: this.#order ? 'place' : 'title' });
  readonly saidNow = $derived<Said>({ seen: this.#put.seen, long: this.#put.long, order: this.#put.order ?? this.#begins.order, genre: this.asked.genre, part: this.asked.part });
  /** Another of its words. It is the same page, so there is nothing to go back to. */
  ask = (more: Partial<Asked>) => {
    this.at = { page: 'library', id: idOf({ ...this.asked, ...more }) };
    history.replaceState(null, '', `#${hashOf(this.at)}`);
    // What only the one before had: how long a movie is, or the order of a list.
    if ('part' in more) this.#put = { ...this.#put, long: 'any', order: this.#put.order === 'long' ? undefined : this.#put.order };
    if ('from' in more) this.#put = { ...this.#put, order: undefined };
    scrollTo({ top: 0, behavior: 'instant' });
  };
  say = ({ genre, part: _, ...put }: Partial<Said>) => { if (genre !== undefined) this.ask({ genre }); else { this.#put = { ...this.#put, ...put }; scrollTo({ top: 0, behavior: 'instant' }); } };
  readonly held = $derived(partOf(this.asked.part).held);
  readonly inGrid = $derived(this.isLibrary ? answer(takenFrom(this.asked.from, this.asked.part), genres, this.saidNow, this.held) : []);
  /** The words of the sentence, in the order it is read: what, from where, of which genre, seen or not, how long, and in which order. */
  readonly settings = $derived.by((): Setting[] => {
    const { page } = this.at;
    const kind: Setting = { key: 'part', label: 'Kind', icon: partOf(this.kindNow).icon, value: this.kindNow, choices: page === 'guide' || page === 'genre' ? parts.slice(0, 3) : parts, set: (kind) => { if (page === 'genre') this.#inGenre = kind as Type; else this.go({ page, id: kind || undefined }); } };
    if (page === 'genre') return [kind, { key: 'genre', label: 'Genre', icon: 'layers', value: this.at.id ?? '', choices: [{ value: '', label: 'Every genre' }, ...genres.map((name) => ({ value: name, label: name, short: `in ${name}` }))], set: (name) => this.go(name ? { page, id: name } : { page: 'for-you', id: this.kindNow || undefined }) }];
    if (!this.isLibrary) return this.isFeed || page === 'guide' ? [kind] : [];
    const { part, from } = this.asked, own = part === 'album' || part === 'person' ? [] : genres.filter((_, at) => takenFrom('').some((one) => (!part || one.kind === part) && one.genres.includes(at)));
    const rest = settingsOf({ said: this.saidNow, say: this.say, begins: this.#begins, kind: this.held }, { genres: own, own: !!this.#order });
    const all: Setting[] = [
      { key: 'part', label: 'Kind', icon: partOf(part).icon, value: part, choices: inLibrary, set: (to) => this.ask({ part: to as Part, ...((to === 'album' || to === 'person') && { genre: '' }), ...((to === 'person' || part === 'person') && { from: '' }) }) },
      { key: 'from', label: 'From', icon: 'library', value: from, choices: part === 'person' && !from ? sources('').slice(0, 1) : sources(from), set: (from) => this.ask({ from }) },
      ...rest.filter(({ key }) => part !== 'person' || key === 'order').map((one): Setting => (one.key === 'genre' ? { ...one, choices: one.choices.map((choice) => ({ ...choice, short: `in ${choice.label}` })) } : one.key === 'order' && this.#order ? { ...one, choices: one.choices.map((choice) => (choice.value === 'place' ? { ...choice, label: this.#order! } : choice)) } : one)).map((one) => (part === 'person' && one.key === 'order' ? { ...one, choices: one.choices.slice(0, 1) } : one)),
    ];
    return all.filter(({ choices }) => choices.length > 1);
  });
  /** The words that are always said. The others only once they are set. */
  readonly spoken = $derived(this.settings.filter((one) => ['part', 'order'].includes(one.key) || changed([one]).length));
  readonly unsaid = $derived(this.settings.filter((one) => !this.spoken.includes(one)));
  readonly sentence = $derived(this.spoken.map((one) => { const { short, label } = chosen(one); return short ?? label; }).join(', '));
  readonly set = $derived(changed(this.settings).length > 0);
  clear = () => { for (const { choices, plain = choices[0]!.value, set } of changed(this.settings)) set(plain); };

  /** The other way to see the same: that type, that genre, that studio. */
  turn = (to: 'for-you' | 'library') => {
    const { page, id } = this.at;
    this.#turned = true;
    if (to === 'library') return this.library({ part: this.kindNow, ...(page === 'genre' ? { genre: id ?? 'Fantasy' } : page === 'studio' ? { from: `studio:${pool.houses[1]!.name}` } : page === 'person' ? { from: `person:${pool.person.name}` } : page === 'later' ? { from: 'later' } : {}) });
    const { part, from, genre } = this.asked, what = from.split(':')[0];
    if (what === 'studio' || what === 'person') return this.go({ page: what });
    if (what === 'list') return this.go({ page: 'lists' });
    const kind = part === 'person' ? '' : part;
    if (genre) { this.#inGenre = isKind(kind) ? '' : kind; return this.go({ page: 'genre', id: genre }); }
    this.go({ page: from === 'later' ? 'later' : 'for-you', id: kind || undefined });
  };
  #turned = false;

  /** Which day of the guide is in sight. */
  day = $state(today);
  /** Whether now is out of sight there, and the way back to it. */
  away = $state(false);
  toNow = () => {};
  /** What the menu says. A title says its own name, large, so there it is only the button. */
  readonly here = $derived(!this.says || (this.at.id && this.at.page !== 'genre' && !this.isLibrary && !typed.includes(this.at.page)) || this.isOne ? undefined : this.at.page === 'guide' ? this.day === today ? 'Today' : say(this.day, { weekday: 'short', day: 'numeric', month: 'short' }) : this.at.page === 'studio' ? pool.houses[1]!.name : this.at.page === 'person' ? pool.person.name : this.nameOf(this.at));
  /** All there is, or a part of it. */
  library = (asked: Partial<Asked> = {}) => this.go({ page: 'library', id: idOf(asked) });
  go = (at: At) => { location.hash = hashOf(at); };
  open = (id: string) => { if (titleOf(id)) this.go({ page: 'title', id }); };
  /** Whatever it is, by its id in the library. */
  openAny = (id: string) => { const [kind = '', ...own] = id.split(':'); if (kind === 'person') this.go({ page: 'person' }); else if (isKind(kind)) this.openWork(kind, own.join(':')); else this.open(id); };
  openWork = (kind: Kind, id: string) => this.go({ page: kind, id });
  /** What is only known by its name. */
  place = (page: 'collection' | 'album' | 'studio' | 'person', name: string) => this.go(page === 'collection' ? { page, id: name } : page === 'album' ? { page, id: (albums.find((one) => one.name === name) ?? albums[0]!).id } : { page });
  back = () => this.go(this.trail.at(-1) ?? { page: 'for-you' });
  /** The address changed, by a press here or by the browser. */
  hear = () => {
    // Not a page, so whatever is there stays.
    if (location.hash === '#backstage') { history.replaceState(null, '', `#${hashOf(this.at)}`); this.backstage.enter(); return; }
    const next = read(), last = this.trail.at(-1), from = hashOf(this.at);
    if (hashOf(next) === from) return;
    this.#tops.set(from, scrollY);
    const returns = !!last && hashOf(last) === hashOf(next);
    this.trail = pages[next.page].menu || this.#turned ? [] : returns ? this.trail.slice(0, -1) : [...this.trail, this.at];
    if (next.page === 'library') { this.#put = { seen: 'any', long: 'any' }; history.replaceState(null, '', `#${hashOf(next)}`); }
    this.#turned = false; this.at = next; this.look = undefined; this.menu = this.searching = false; this.query = ''; this.picks.stop();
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

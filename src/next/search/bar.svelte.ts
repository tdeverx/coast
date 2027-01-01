// What the search knows and does. No looks in here, only what kind of cell something is.
import { getContext, setContext, tick } from 'svelte';
import { goto } from '$app/navigation';
import { worldSays } from '#lib/worlds/model.js';
import { page } from '$app/state';
import { lasts, type Turned } from 'coastal';
import { api, change } from '#lib/ui/client.js';
import { setRelationship } from '#lib/ui/relationships.js';
import type { RequestDestination } from '#lib/media/requests.js';
import type { MediaView } from '#lib/ui/types.js';
import { profilePath } from '#lib/profile/url.js';
import type { FriendEntry } from '#lib/social/model.js';
import type { ClubTile } from '#lib/clubs/model.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { LibraryType, LibraryTypeSummary } from '#lib/library-types.js';
import type { Maker, MakersAnswer } from '#lib/recommendations/your-rows.js';
import { people } from '../clubs/words';
import { historyPath } from '../history/words';
import { gathers, labelPath, searchWords, topicAt } from '#lib/topics.js';
import { genreOf, historyOf, shelfOf, worksOf, type Shelf } from '../library/shelf.svelte';
import { picturesOf } from '../pictures';
import { contentRevisionKey } from '#lib/ui/content-revision.svelte.js';
import { changed, wordsOf, type Narrow } from '../narrow';
import { homeOf, kindAt, nameAt, placeAt, placesFor, thingAt, type Place } from '../places';
import { plays } from '../plays.svelte';
import type { Value } from '../settings/kinds';
import { all, yours, type Found } from '../settings/list';
import { lines, parts } from '../settings/backstage/parts';
import type { Sets } from '../settings/sets';
import { surfaceEnabled } from '#lib/experimental.js';
import { searchSurface, searchSurfaces, type SearchSurface } from '#lib/search-selection.js';
import { Answers } from './answers.svelte';
import type { Door } from './doors';
import type { House } from './house.svelte';
import { pageOf, turnOf } from './turns';
import { about, answers, arrange, iconOf, inside, partOf, peopleOf, linesOf, lookOf, matches, noteOf, pathOf, personOf, ranked, sourceOf, titleOf, trailed, wayOf, type Control, type Item, type Person, type Step, type Title, type Way } from './found';

/** What `worlds` on Coast's server answers for each, with one title of it for a picture. */
export type WorldTile = { id: string; name: string; titles: number; have: number; seen: number; item: MediaView | null };
/** What became of asking for a title. With its `id` it can be taken back. */
type Ask = { state: 'busy' | 'asked' | 'closed' | 'failed'; id?: string; /** It went to Later along with this, so it leaves again with it. */ kept?: boolean };
const asks = { none: ['Request', 'plus'], busy: ['Asking', 'clock'], asked: ['Requested', 'check'], closed: ['Can’t be requested', 'close'], failed: ['Didn’t go through, try again', 'retry'] } as const;

/** Which of its options it is set to. */
const at = ({ value, options }: Control & { type: 'choice' }) => options.findIndex((option) => option.value === value);
const fine = () => matchMedia('(pointer: fine)').matches;
/** by hand: how many of a long list come at once */
const MOST = 40;
/** What was picked on the way, with what was typed and how much was there, to go back to. */
type Picked = Item & { typed?: string; many?: number };
/** The parts of music that are lists of their own beside the albums. */
const musicPages: Item[] = [{ id: 'all-artists', name: 'Artists', icon: 'user', kind: 'page', fit: 'row', to: '/library?kind=artist' }, { id: 'all-songs', name: 'Songs', icon: 'music', kind: 'page', fit: 'row', to: '/library?kind=track' }];

export class Bar {
  open = $state(false);
  query = $state('');
  cursor = $state(0);
  /** What was picked on the way. */
  path = $state.raw<Picked[]>([]);
  /** The answer to what was just done, for a moment, in the bar itself. */
  said = $state('');
  /** What the page can be sorted and filtered by. The page hands that over. */
  narrow = $state.raw<Narrow>();
  input = $state<HTMLInputElement>();
  /** The bar at rest, to hand the keys back to. */
  button = $state<HTMLElement>();
  /** How many of a long list are there. The next come as its end comes near. */
  #many = $state(MOST);
  /** The media there are for whoever looks. */
  readonly mediums = $derived(searchSurfaces.filter((one) => surfaceEnabled({ ...(page.data as Record<'experimentalMusic' | 'experimentalGaming' | 'experimentalBooks' | 'experimentalComics', boolean>), features: page.data.capabilities }, one)));
  /** What came in may stand elsewhere in the list than before. The keys stay on the one they were on. */
  readonly #answers = new Answers(() => this.mediums, (change) => {
    const on = this.cursor ? this.current?.id : undefined;
    change();
    if (on) this.cursor = Math.max(0, this.list.findIndex(({ id }) => id === on));
  });
  get busy() { return this.#answers.busy; }
  /** The search itself did not answer, and how often that was tried again. */
  get failed() { return this.#answers.failed; }
  get tries() { return this.#answers.tries; }
  #people = $state.raw<Person[]>([]);
  /** The settings, the same ones with the same names as in the sidebar, and what leads to where one stands. Handed over by whoever has them. */
  house?: House;
  sets: { yours: Sets & { now: (id: string) => Value }; leads: (path: string[]) => void; reaches: (path: string[]) => boolean; status: () => string; choose: (status: string) => void; statuses: { value: string; label: string }[] } | undefined;
  /** What someone did here, on top of what the server said. */
  #later = $state<Record<string, boolean>>({});
  #asked = $state<Record<string, Ask>>({});
  /** Where a series can be asked for, once someone wants to. */
  #ways = $state.raw<Record<string, Way | 'asked' | 'closed' | 'failed'>>({});
  #quiet: ReturnType<typeof setTimeout> | undefined;

  readonly step = $derived(this.path.at(-1));
  readonly list = $derived.by((): Item[] => {
    const text = this.query.trim(), next = this.step?.next?.() ?? [];
    if (this.step?.find) return text || !this.step.bare ? this.step.find(text).slice(0, this.#many) : [];
    if (this.step) return text ? next.filter((item) => answers(item, text)) : next;
    return text ? this.search(text) : [];
  });
  readonly current = $derived(this.list[Math.min(this.cursor, this.list.length - 1)]);
  readonly lines = $derived(linesOf(this.list));
  /** How many are still on their way. */
  readonly loading = $derived.by(() => {
    const { step } = this, text = this.query.trim();
    if (!text) return step && !step.bare && (step.enter && !this.list.length || this.#further) ? 3 : 0;
    return !step ? (this.#answers.settled() ? 0 : 3) : this.#further || step.medium && (!this.#answers.settled(step.medium) || this.#answers.goesOn(step.medium)) ? 3 : 0;
  });
  /** The place it is in has more than is there. */
  readonly #further = $derived(!!this.step?.find && this.list.length >= this.#many);
  /** The end of the list comes near, so what comes after it is brought: more of a place, or what is known outside. */
  further = () => {
    if (!this.open) return;
    if (this.#further) this.#many += MOST;
    else if (this.query.trim() && !this.failed && (!this.step || this.step.medium)) this.#answers.further(this.step?.medium);
  };

  show = async () => {
    if (this.open) return this.input?.focus();
    // On a type, a genre, a studio, a network or a person it looks in there first. One step back and it looks everywhere.
    const inside = this.inside();
    this.open = true; this.said = ''; this.path = inside ? [{ ...inside, bare: true }] : []; this.query = ''; this.cursor = 0; this.#many = MOST;
    inside?.enter?.(); this.house?.fresh();
    void this.#friends();
    void this.#charted();
    void this.count();
    void this.chart();
    await tick();
    // On a touch screen the keyboard would cover what just opened. There it waits for a tap on the field.
    if (fine()) this.input?.focus({ preventScroll: true });
  };
  hide = () => { this.open = false; this.path = []; this.type(''); this.input?.blur(); };
  /** Closed with a key, so the keys go back to the bar. */
  leave = async () => { this.hide(); await tick(); this.button?.focus({ preventScroll: true }); };
  /** One step out: what was typed there, then what was picked, then the bar. */
  out() { if (this.query && !(this.step?.keeps && this.query === this.step.typed)) this.type(''); else if (!this.back()) void this.leave(); }
  type = (text: string) => { this.query = text; this.cursor = 0; this.#many = MOST; this.#look(); if (text.trim() && !this.step) { this.#genres(); this.house?.ask(); } };
  #look = () => { if (!this.step || this.step.find) this.#answers.find(this.query.trim().slice(0, 200)); };
  isHere = (item: Item) => item.kind === 'page' && item.id === `page-${this.here?.id}`;

  /** The places there are for whoever looks. */
  readonly places = $derived(placesFor({
    ...(page.data as Record<'experimentalMusic' | 'experimentalGaming' | 'experimentalBooks' | 'experimentalComics', boolean>),
    features: { ...page.data.capabilities, social: page.data.capabilities.social && !page.data.user?.access?.libraryOnly },
    planning: page.data.experiments?.planning, limited: page.data.user?.access?.libraryOnly,
  }));
  /** A profile only has Discover when its home says so. */
  readonly #discovers = $derived(!page.data.user?.access?.libraryOnly || !!page.data.homeParts?.discover && 'screen');
  /** The one this page is, if it is one. */
  readonly here = $derived(placeAt(page.url, this.places));
  /** The ways to see Home or the part of the library this page is about. */
  readonly thing = $derived(thingAt(page.url, this.places, this.#discovers));
  /** What the title on the page is, said by the page once it knows. */
  kind = $state<string>();
  /** The world on the page, said by it once it knows. */
  world = $state.raw<{ name: string; logo?: string }>();
  /** The worlds someone has something of, those with most of it first. */
  worlds = $state.raw<WorldTile[]>([]);
  /** The place before a title's page, which stands until that says what it is. */
  #last = $state.raw<Place>();
  /** What the menu's button says: the place this is, or where the title on it lives. */
  readonly stands = $derived(this.here ?? homeOf(this.kind ?? kindAt(page.url.pathname), this.places) ?? (page.url.pathname.startsWith('/media/') ? this.#last : undefined));
  /** How many there are of each type and a picture for it, from the last time it was asked. */
  counts = $state.raw<Partial<Record<string, LibraryTypeSummary>>>({});
  #counted = '';
  /** Asked for when the menu opens, and again only once something changed. */
  count = async () => {
    const now = contentRevisionKey(page.data, ['tracking']);
    if (this.#counted === now) return;
    this.#counted = now;
    void this.#charted();
    try {
      const { types } = await api<{ types: LibraryTypeSummary[] }>('library/types', undefined, 'GET');
      this.counts = Object.fromEntries(types.map((one) => [one.type, one]));
    } catch { this.#counted = ''; /* The menu leads everywhere without them. */ }
  };

  /** The studios and networks someone has something of, the one with most first. */
  walls = $state.raw<{ studios: Maker[]; networks: Maker[] }>({ studios: [], networks: [] });
  #walled = '';
  /** Asked for when the search opens or a page shows them, and again only once something changed. */
  chart = async () => {
    const now = contentRevisionKey(page.data, ['tracking']);
    if (this.#walled === now || !page.data.capabilities?.screen || page.data.user?.access?.libraryOnly) return;
    this.#walled = now;
    const [studios, networks] = await Promise.allSettled((['studios', 'networks'] as const).map((of) => api<MakersAnswer>(`for-you/${of}`, undefined, 'GET')));
    if (studios.status === 'rejected' && networks.status === 'rejected') this.#walled = '';
    this.walls = { studios: studios.status === 'fulfilled' ? studios.value.makers : this.walls.studios, networks: networks.status === 'fulfilled' ? networks.value.makers : this.walls.networks };
  };
  readonly libraryKinds = $derived(this.places.flatMap(place => place.type ?? []));
  readonly #genreScope = $derived(contentRevisionKey(page.data, ['tracking']) + this.libraryKinds.join(','));
  #genred = $state.raw<{ scope: string; names: string[] }>();
  #askingFor = '';
  #genres = () => {
    const scope = this.#genreScope;
    if (this.#askingFor === scope || this.#genred?.scope === scope || !this.places.some(({ id }) => id === 'genres')) return;
    this.#askingFor = scope;
    void api<{ genres: string[] }>('library/topics', undefined, 'GET').then(({ genres }) => {
      if (this.#genreScope === scope) this.#genred = { scope, names: genres };
    }).catch(() => { /* Try again on the next search. */ }).finally(() => {
      if (this.#askingFor === scope) this.#askingFor = '';
    });
  };
  readonly genres = $derived(this.#genred?.scope === this.#genreScope ? this.#genred.names : []);
  #charted = async () => {
    if (!page.data.worlds) return;
    try { this.worlds = (await api<{ worlds: WorldTile[] }>('worlds', undefined, 'GET')).worlds; } catch { /* The ones from the last time stay. */ }
  };

  say(text: string) {
    this.said = text;
    clearTimeout(this.#quiet);
    this.#quiet = setTimeout(() => (this.said = ''), lasts.brief * 1000);
  }

  /** Where you came from, the last one at the end. */
  trail = $state.raw<Step[]>([]);
  /** Whatever way someone came, it ends at home, and only there is nothing before it. */
  readonly before = $derived(this.thing?.home ? undefined : this.trail.at(-1)?.name ?? this.places.find(({ id }) => id === 'for-you')?.name);
  #from?: Step;
  /** Where this page came in from, and so where it goes when someone goes back. */
  came = $state<Turned['side']>('down');
  /** Which page this is. */
  readonly page = $derived(pageOf(page.url.pathname + page.url.search, this.thing, this.here?.id));
  /** How this page comes, asked while it takes the place of the one before. */
  comes = (): Turned => {
    const from = this.#from, was = from && thingAt(new URL(from.href, page.url.origin), this.places, this.#discovers);
    return turnOf({ was, now: this.thing, to: page.url.pathname + page.url.search, trail: this.trail, came: this.came });
  };
  /** Another page is there. What the one before said of itself is over, though that one is still in sight for a moment. */
  turned = () => { this.kind = this.person = this.world = this.now = this.spot = this.narrow = undefined; this.away = false; };
  /** The other way to see the same. It is no step on the way, so back still leads where it did. */
  see = (value: string) => { const to = this.thing?.ways.find((way) => way.value === value); if (to && value !== this.thing?.way) void goto(to.href, { replaceState: true }); };
  /** Back to now in what is upcoming, handed over by that page, and whether now is out of sight. */
  now = $state.raw<() => void>();
  away = $state(false);
  /** How far along what is upcoming someone is, said by that page: a day, or that the hours are over. */
  spot = $state<string>();
  /** A place was picked whose list shows before anything is typed. */
  readonly listed = $derived(this.path.length > 0 && !this.path.at(-1)!.bare);
  /** Someone on the page, said by it once it knows who. */
  person = $state<string>();
  /** Whose history this page is. */
  readonly past = $derived(page.url.searchParams.get('view') === 'history' ? /^\/profile\/([^/]+)$/.exec(page.url.pathname)?.[1] : undefined);
  /** Where someone is, in words: the place, or the one genre, studio, network or person. A title's page says its own name. */
  readonly where = $derived(this.spot ? this.spot : this.thing?.home || this.here ? this.here?.name : this.thing ? nameAt(page.url.pathname, page.url.searchParams) ?? this.person : this.past ? 'History' : undefined);
  /** What the library is sorted and filtered by, when that is not how it comes. */
  readonly set = $derived(this.narrow && changed(this.narrow.settings).length ? wordsOf(this.narrow.settings) : '');
  /** Just before another page comes: what this one is called and how far down it is. */
  leaving = ({ shallow }: { shallow?: boolean } = {}) => {
    // A card over the page is no other page.
    if (shallow) return;
    const { pathname, search } = page.url;
    this.#from = { href: pathname + search, name: this.here?.name ?? document.title.replace(/ · Coast$/, ''), top: window.scrollY, came: this.came };
  };
  arrived = ({ shallow }: { shallow?: boolean } = {}) => {
    if (shallow) return;
    const from = this.#from, to = page.url.pathname + page.url.search;
    const was = from && thingAt(new URL(from.href, page.url.origin), this.places, this.#discovers), turn = this.comes();
    this.#from = undefined;
    if (this.here) this.#last = this.here;
    this.person = undefined;
    if (!from) return;
    if (pageOf(from.href, was, placeAt(new URL(from.href, page.url.origin), this.places)?.id) !== this.page) this.came = turn.back ? this.trail.at(-1)?.came ?? 'down' : turn.side;
    // Home is where every way back ends.
    if (this.thing?.home) this.trail = [];
    if (pathOf(from.href) === pathOf(to)) return;
    // The other way to see the same is no step.
    if (!(was && was.key === this.thing?.key)) this.trail = this.thing?.home ? [] : trailed(this.trail, from, to, []);
    if (this.open) this.hide();
  };
  go(href: string) { return goto(href); }
  /** One page back, as far down as you were. */
  return = async () => {
    const last = this.trail.at(-1);
    if (!last) return void this.go('/for-you');
    await this.go(last.href);
    await tick();
    window.scrollTo({ top: last.top });
  };

  /** Further in, to what can be done with it. */
  into = (item: Item | undefined) => {
    if (!item?.next && !item?.find) return false;
    this.path = [...this.path, { ...item, name: item.keeps ?? item.name, typed: this.query, many: this.#many }]; if (!item.keeps) this.query = ''; this.cursor = 0; this.#many = MOST;
    item.enter?.();
    if (fine()) this.input?.focus({ preventScroll: true });
    return true;
  };
  back = () => {
    if (!this.path.length) return false;
    const { id, typed = '', many = MOST } = this.step!;
    this.path = this.path.slice(0, -1); this.query = typed; this.#many = many; this.#look();
    this.cursor = Math.max(0, this.list.findIndex((item) => item.id === id));
    return true;
  };
  /** Enter, or a press. */
  pick = (item: Item | undefined) => {
    if (!item) return;
    const { control } = item;
    if (control?.type === 'switch') return control.set(!control.on);
    if (control?.type === 'choice') return control.set(control.options[(at(control) + 1) % control.options.length]!.value);
    if (control) return;
    if (item.href) return document.getElementById(`bar-${item.id}`)?.click();
    if (item.to) { this.hide(); return void this.go(item.to); }
    if (this.into(item) || !item.run) return;
    item.run();
    if (!item.stay) this.hide();
  };
  /** Left and right belong to what is set in place. Says whether it did anything. */
  turn(control: Control | undefined, by: number) {
    if (control?.type === 'slider') control.set(Math.max(0, Math.min(100, control.value + by * 10)));
    else if (control?.type === 'choice') control.set(control.options[Math.max(0, Math.min(control.options.length - 1, at(control) + by))]!.value);
    else if (control?.type === 'switch') control.set(by > 0);
    else return false;
    return true;
  }

  keydown = (event: KeyboardEvent) => {
    if (event.isComposing) return;
    // The caret keeps left and right until it stands at the end of what was typed.
    const free = event.target instanceof HTMLInputElement && event.target.selectionStart === this.query.length && event.target.selectionEnd === this.query.length;
    const x = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0, y = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    const now = Math.min(this.cursor, this.list.length - 1), row = this.lines.findIndex((line) => line.includes(now)), line = this.lines[row] ?? [], column = line.indexOf(now);
    if (y && this.lines.length) {
      event.preventDefault();
      const to = this.lines[(row + y + this.lines.length) % this.lines.length]!;
      this.cursor = to[Math.min(to.length - 1, Math.floor((column / line.length) * to.length))]!;
    } else if (x && free) {
      if (this.turn(this.current?.control, x)) event.preventDefault();
      else if (line[column + x] !== undefined) { event.preventDefault(); this.cursor = line[column + x]!; }
      else if (x > 0 ? this.into(this.current) : !this.query && this.back()) event.preventDefault();
    } else if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); this.pick(this.current); }
    else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.out(); }
    else if (event.key === 'Backspace' && !this.query && this.back()) event.preventDefault();
  };
  /** From anywhere on the page: a slash, or the usual command key with K. */
  shortcut = (event: KeyboardEvent) => {
    const typing = event.target instanceof HTMLElement && !!event.target.closest('input, textarea, [contenteditable]');
    if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) || event.key === '/' && !typing) { event.preventDefault(); if (this.open && !typing) this.input?.focus(); else if (this.open) void this.leave(); else void this.show(); }
    else if (event.key === 'Escape' && this.open && !typing) this.out();
    // Open, whatever you type belongs in the field, wherever the last press was.
    else if (this.open && !typing && event.key.length === 1 && event.key !== ' ' && !event.metaKey && !event.ctrlKey && !event.altKey) this.input?.focus({ preventScroll: true });
  };

  // Asking Coast's server.
  again = () => this.#answers.again();
  /** Everyone, as they are now. Without them the rest is still found. */
  async #friends() {
    if (!page.data.capabilities?.social && !page.data.homeParts?.friends) return;
    try {
      const all: Person[] = [];
      for (let number = 1; ; number++) {
        const rows = await api<FriendEntry[]>(`social/friends?${new URLSearchParams({ state: 'accepted', home: 'true', page: `${number}` })}`, undefined, 'GET');
        all.push(...rows.slice(0, 60).filter(({ page }) => page).map(personOf));
        if (rows.length <= 60) break;
      }
      this.#people = all;
    } catch { /* The ones from the last time stay. */ }
  }
  stop = () => { this.#answers.stop(); clearTimeout(this.#quiet); };
  /** A setting as something to find: set right here when that is one press, or else the way to where it stands. */
  asSetting = (setting: Found): Item[] => {
    const sets = this.sets, { id, label: name, icon, also, path } = setting;
    if (!sets?.reaches(path) || (path[0] === 'you' && !sets.yours.of([setting]).length)) return [];
    const mine = path[0] === 'you' ? sets.yours : undefined, now = mine?.value(setting), set = (value: Value) => mine!.set(setting, value);
    const control: Control | undefined = !mine || mine.off(setting) || setting.ask ? undefined : setting.kind === 'switch' ? { type: 'switch', on: now as boolean, set }
      : setting.kind === 'slider' && !setting.max ? { type: 'slider', value: now as number, set }
      : setting.kind === 'choice' && setting.options.length <= 3 ? { type: 'choice', value: now as string, options: setting.options, set } : undefined;
    return [{ id: `set-${path[0]}-${id}`, name, icon, also: `${also} ${setting.in}`, note: setting.near && control ? undefined : path[0] === 'server' ? `Backstage, ${setting.in}` : setting.in, control, kind: 'setting', fit: 'line', stay: !!control, run: control ? undefined : () => sets.leads(path) }];
  };
  /** The tabs the settings stand in, your status, and every setting whoever looks gets to. */
  settings = (): Item[] => {
    const sets = this.sets;
    if (!sets) return [];
    const tabs = [...yours.map(({ id, label, icon }) => ({ path: ['you', id], label, icon, note: 'Settings' })), ...parts.map(({ id, label, icon }) => ({ path: ['server', id], label, icon, note: 'Backstage' })), ...lines.map(({ id, part, label, icon }) => ({ path: ['server', ...id.split('/')], label, icon, note: parts.find((one) => one.id === part)!.label }))].filter(({ path }) => sets.reaches(path))
      .map(({ path, label, icon, note }): Item => ({ id: `tab-${path.join('-')}`, name: label, note, icon, also: path[0] === 'you' ? 'settings' : 'settings backstage', kind: 'setting', fit: 'line', run: () => sets.leads(path) }));
    const status: Item[] = sets.statuses.length ? [{ id: 'set-status', name: 'Status', icon: 'user', also: sets.statuses.map(({ label }) => label).join(' '), kind: 'setting', fit: 'line', stay: true, control: { type: 'choice', value: sets.status(), options: sets.statuses, set: sets.choose } }] : [];
    return [...tabs, ...status, ...all.flatMap(this.asSetting)];
  };
  /** What opens in the sidebar, the pages further into the settings and into Backstage, and what has a name there. */
  doors = (): Item[] => {
    const { house, sets } = this;
    if (!house || !sets) return [];
    const as = (side?: 'you' | 'server') => ({ id, name, note, icon, also, path, to, run }: Door): Item => ({ id: `door-${side ?? 'to'}-${id}`, name, note, icon, also: [also, note].filter(Boolean).join(' '), kind: 'setting', fit: 'line', to, run: path ? () => sets.leads([side!, ...path]) : run && (() => { this.hide(); run(); }) });
    const { yours, server, rest } = house.doors;
    return [...rest.map(as()), ...yours.map(as('you')), ...server.map(as('server'))];
  };

  // What can be done with a title.
  kept = (title: Title) => this.#later[title.id] ?? title.saved ?? false;
  async keep(title: Title) {
    const was = this.kept(title);
    this.#later[title.id] = !was;
    try { await setRelationship(title.id, 'watchlist', !was, change); this.say(was ? 'No longer kept' : 'Kept for later'); }
    catch { this.#later[title.id] = was; this.say('That wasn’t saved'); }
  }
  mayAsk = (title: Title) => title.asks && !!page.data.capabilities?.requests && page.data.asks !== false;
  async #way(title: Title) {
    const { destinations } = await api<{ destinations: RequestDestination[] }>(`requests/options?mediaId=${title.id}`, undefined, 'GET');
    return wayOf(destinations);
  }
  /** Asks for a film, or for one season, and keeps it for later like everywhere else. Pressed again it takes that back. */
  async request(title: Title, season?: number) {
    const key = season === undefined ? title.id : `${title.id} ${season}`, now = this.#asked[key];
    if (now?.state === 'busy' || now?.state === 'asked' && !now.id) return;
    this.#asked[key] = { state: 'busy' };
    try {
      if (now?.state === 'asked') { await change(`requests/${now.id}`, { action: 'cancel' }); delete this.#asked[key]; if (now.kept && this.kept(title)) await this.#leave(title); return this.say('Request taken back'); }
      const known = this.#ways[title.id], way = season !== undefined && typeof known === 'object' ? known : await this.#way(title);
      if (typeof way === 'string') { this.#asked[key] = { state: way }; return this.say(asks[way][0]); }
      const { id } = await change<{ id: string }>('requests', { mediaId: title.id, instanceId: way.instanceId, is4k: way.is4k, seasons: season === undefined ? [] : [season] }), kept = !this.#limited && !this.kept(title);
      if (kept) this.#later[title.id] = true;
      this.#asked[key] = { state: 'asked', id, kept }; this.say('Requested');
    } catch { this.#asked[key] = now?.state === 'asked' ? now : { state: 'failed' }; this.say('That didn’t go through'); }
  }
  /** Out of Later again, unless another season that was asked for here still wants it. */
  async #leave(title: Title) {
    const other = Object.keys(this.#asked).find((key) => key.startsWith(`${title.id} `) && this.#asked[key]?.state === 'asked');
    if (other) { this.#asked[other] = { ...this.#asked[other]!, kept: true }; return; }
    this.#later[title.id] = false;
    try { await setRelationship(title.id, 'watchlist', false, change); } catch { this.#later[title.id] = true; }
  }
  #seasons = async (title: Title) => {
    const { [title.id]: _, ...rest } = this.#ways;
    this.#ways = rest;
    let way: Way | 'asked' | 'closed' | 'failed';
    try { way = await this.#way(title); } catch { way = 'failed'; }
    this.#ways = { ...this.#ways, [title.id]: way };
  };
  #asks = (key: string) => { const [name, icon] = asks[this.#asked[key]?.state ?? 'none']; return { name, icon }; };
  /** A series is asked for by season, so that is a step further in. */
  asking = (title: Title): Item => {
    const base = { id: `ask-${title.id}`, kind: 'action', fit: 'half' } as const;
    if (title.kind !== 'show') return { ...base, ...this.#asks(title.id), stay: true, run: () => void this.request(title) };
    return {
      ...base, name: 'Request', icon: 'plus', enter: () => void this.#seasons(title),
      next: () => {
        const way = this.#ways[title.id];
        if (!way) return [];
        if (typeof way === 'string') { const [name, icon] = asks[way]; return [{ id: `none-${title.id}`, name, icon, kind: 'action', fit: 'line', stay: true, run: way === 'failed' ? () => void this.#seasons(title) : undefined }]; }
        return way.seasons.map(({ number, open, says }): Item => {
          const key = `${title.id} ${number}`, now = this.#asked[key];
          return { id: `season-${title.id}-${number}`, name: `Season ${number}`, note: now ? asks[now.state][0] : says, icon: now ? asks[now.state][1] : open ? 'plus' : 'check', kind: 'action', fit: 'line', stay: true, run: open || now ? () => void this.request(title, number) : undefined };
        });
      },
    };
  };

  // What there is to find.
  look = (title: Title, fit: Item['fit']): Item => ({ id: `look-${title.id}`, name: sourceOf(title.medium).name, icon: 'external', kind: 'outside', fit, href: lookOf(title) });
  actions = (title: Title): Item[] => {
    const kept = this.kept(title), keeps = title.saved !== undefined && (!this.#limited || !!page.data.homeParts?.later), asks = this.mayAsk(title), halves = [keeps, !!title.reads, asks].filter(Boolean).length;
    return [
      { id: `open-${title.id}`, name: 'Open page', note: noteOf(title), icon: iconOf[title.medium], kind: 'action', fit: 'banner', title, to: title.href },
      ...(keeps ? [{ id: `later-${title.id}`, name: kept ? 'Kept for later' : 'Keep for later', icon: kept ? 'check' : 'bookmark', kind: 'action', fit: 'half', stay: true, run: () => void this.keep(title) } satisfies Item] : []),
      ...(title.reads ? [{ id: `read-${title.id}`, name: 'Read', icon: 'book', kind: 'action', fit: 'half', run: () => plays.read({ workId: title.reads }) } satisfies Item] : []),
      ...(asks ? [this.asking(title)] : []),
      ...(this.#limited ? [] : [this.look(title, halves % 2 ? 'half' : 'line')]),
    ];
  };
  asTitle = (title: Title): Item => (title.kind === 'collection'
    ? { id: title.id, name: title.name, note: about(title), icon: 'collection', kind: 'collection', fit: 'row', title, to: title.href }
    : { id: title.id, name: title.name, note: noteOf(title), icon: iconOf[title.medium], kind: 'title', fit: 'row', title, next: () => this.actions(title) });
  asOutside = (title: Title): Item => {
    const base = { id: title.id, name: title.name, note: about(title), icon: 'external', kind: 'outside', fit: 'row', title } as const;
    if (/^https?:/.test(title.href)) return { ...base, href: title.href };
    const may = this.mayAsk(title), ask = this.asking(title), into = { id: `open-${title.id}`, name: 'Open page', icon: iconOf[title.medium], kind: 'action', fit: 'half', to: title.href } satisfies Item;
    const item: Item = { ...base, icon: iconOf[title.medium], to: title.href, next: () => [...(may ? [this.asking(title), into] : [into]), ...(this.#limited ? [] : [this.look(title, may ? 'line' : 'half')])] };
    return may ? { ...item, aside: { name: ask.name, icon: ask.icon, run: ask.run ?? (() => { this.into(item); this.into(ask); }) } } : item;
  };
  // Places to search in.
  #shelves = new Map<string, Shelf<ShelfItem>>();
  #shelf(type: LibraryType) {
    const who = page.data.user?.id ?? '', had = this.#shelves.get(`${who} ${type}`);
    if (had) return had;
    const shelf = (type === 'movie' || type === 'show' ? shelfOf(type, who) : worksOf(type, who)) as Shelf<ShelfItem>;
    this.#shelves.set(`${who} ${type}`, shelf);
    return shelf;
  }
  /** What of a list of the library has that name, as cells. Each is its card once that is there, and until then its name. */
  #held = (shelf: Shelf<ShelfItem>, text: string, icon: Item['icon'], mine = true): Item[] => [...new Map((shelf.all?.titles ?? []).filter(({ name }) => !text || matches(name, text)).map((one) => [one.work ?? one.id, one])).entries()].slice(0, text ? undefined : this.#many)
    .map(([id, { name, year }]): Item => { const card = shelf.cards.at(id); return card ? this.asTitle(titleOf(card, mine)) : { id, name, note: year ? String(year) : undefined, icon, kind: 'title', fit: 'row', needs: () => shelf.cards.want([id]) }; });
  /** What the server found that is not in the library, by medium. */
  #away = (medium?: SearchSurface) => this.#answers.away.filter(({ of }) => !medium || of === medium).map(({ titles }) => titles.map(this.asOutside));
  /** Everything of one part by that name. */
  #all = (text: string, part: string, held: Item[] = []) => {
    const found = this.#inside(text).filter((item) => partOf(item) === part), had = new Set(found.flatMap(({ id, title }) => [id, title?.work ?? id]));
    return ranked([...found, ...held.filter(({ id, title }) => !had.has(title?.work ?? id))], text);
  };
  #beyond = (text: string, part: string, medium: SearchSurface) => [...this.#away(medium).flat().filter((item) => partOf(item) === part), ...(this.#answers.settled(medium) && !this.#answers.goesOn(medium) && !this.#limited ? [this.onward(text, medium)] : [])];
  /** The way to all of one part, when there is more than it shows. What was typed goes along. */
  more = (part: string, many: number, out: boolean): Item => {
    const place = this.places.find((one): one is Place & { type: LibraryType } => !!one.type && one.name === part), medium = this.#mediumOf[part], base = { id: `more-${out ? 'out-' : ''}${part}`, name: part === 'In Coast' ? 'More in Coast' : `More ${part.toLowerCase()}`, note: out ? undefined : String(many), keeps: part, kind: 'page', fit: 'line' } as const;
    if (part === 'People') return { ...base, icon: 'user', bare: true, medium: 'watch', find: text => peopleOf(text, this.#all(text, part), this.#answers.fits(text) ? this.#answers.cast : []) };
    if (out && medium) return { ...base, name: `More ${part.toLowerCase()} not in your library`, icon: iconOf[medium], bare: true, medium, find: (text) => this.#beyond(text, part, medium) };
    if (place) return { ...this.inType(place), ...base, art: undefined };
    return { ...base, icon: medium ? iconOf[medium] : 'list', bare: true, medium, find: (text) => [...this.#all(text, part), ...(medium ? this.#beyond(text, part, medium) : [])] };
  };
  #mediumOf: Partial<Record<string, SearchSurface>> = { Movies: 'watch', Shows: 'watch', Seasons: 'watch', Episodes: 'watch', Collections: 'watch', Music: 'listen', Books: 'read', Comics: 'read', Games: 'play' };
  /** What someone did, as a place to look in. */
  inPast = (username: string): Item => {
    const shelf = historyOf(username, page.data.user?.id ?? '') as unknown as Shelf<ShelfItem>;
    return { id: `in-history-${username}`, name: 'History', icon: 'history', kind: 'page', fit: 'row', enter: () => { if (!shelf.all) void shelf.load(); }, find: (text) => this.#held(shelf, text, 'history', username === page.data.user?.username) };
  };
  /** A type, as a place to look in: the page of all of it first, then what the library has of it, and with a word also what it has not. */
  inType = (place: Place & { type: LibraryType }): Item => {
    const shelf = this.#shelf(place.type), sum = this.counts[place.type], medium = searchSurface(place.type === 'music' ? 'album' : place.type)!;
    return {
      id: `in-${place.id}`, name: place.name, icon: place.icon, also: place.also, note: sum?.total ? String(sum.total) : undefined, art: sum?.item && picturesOf(sum.item, true)[0], kind: 'page', fit: 'row', medium,
      enter: () => { if (!shelf.all) void shelf.load(); },
      find: (text) => (text ? [...this.#all(text, place.name, this.#held(shelf, text, place.icon)), ...this.#beyond(text, place.name, medium)] : [{ id: `all-${place.id}`, name: `All ${place.name.toLowerCase()}`, icon: place.icon, kind: 'page', fit: 'row', art: sum?.item && picturesOf(sum.item, true)[0], to: `/discover?kind=${place.type}` }, ...(place.type === 'music' ? musicPages : []), ...this.#held(shelf, text, place.icon)]),
    };
  };
  /** One genre, as a place to look in. */
  inGenre = (name: string): Item => {
    const shelf = genreOf(name, page.data.user?.id ?? '', this.libraryKinds);
    return { id: `in-genre-${name}`, name, icon: 'layers', kind: 'page', fit: 'row', enter: () => { if (!shelf.all) void shelf.load(); }, find: (text) => this.#held(shelf, text, 'film') };
  };
  /** What one studio, network or person has in the library, asked for once someone looks in there. */
  #made = $state.raw<Record<string, Title[]>>({});
  inMade = (id: string, name: string, icon: Item['icon'], path: string): Item => ({
    id: `in-${id}`, name, icon, kind: 'page', fit: 'row',
    enter: () => { if (!this.#made[id]) void api<{ items: ShelfItem[] }>(path, undefined, 'GET').then(({ items }) => { this.#made = { ...this.#made, [id]: items.map((item) => titleOf(item, true)) }; }, () => {}); },
    find: (text) => (this.#made[id] ?? []).filter(({ name }) => !text || matches(name, text)).map(this.asTitle),
  });
  /** The genres, the studios or the networks, as a list of places. Each leads to its page. */
  inList = (of: 'genres' | 'studios' | 'networks'): Item | undefined => {
    const screen = [...(this.counts.movie?.covers ?? []), ...(this.counts.show?.covers ?? [])], wide = (cover: Parameters<typeof picturesOf>[0] | undefined) => (cover ? picturesOf(cover, true)[0] : undefined);
    if (of === 'genres') return this.places.some(({ id }) => id === 'genres') ? { id: 'in-genres', name: 'Genres', icon: 'layers', also: 'genre theme mood', note: this.genres.length ? String(this.genres.length) : undefined, art: wide(screen[1] ?? screen[0]), kind: 'page', fit: 'row', enter: this.#genres, next: () => this.genres.map(this.asGenre) } : undefined;
    const all = this.walls[of], one = of === 'studios' ? 'studio' : 'network';
    return all.length ? { id: `in-${of}`, name: of === 'studios' ? 'Studios' : 'Networks', icon: of === 'studios' ? 'film' : 'tv', also: one, note: String(all.length), art: wide(all[0]!.covers[0]), kind: 'page', fit: 'row', next: () => all.map(this.asMaker(of)) } : undefined;
  };
  asMaker = (of: 'studios' | 'networks') => ({ name, many, covers }: Maker): Item => ({ id: `${of}-${name}`, name, note: `${many} ${of === 'studios' ? 'movies' : 'shows'}`, icon: of === 'studios' ? 'film' : 'tv', kind: 'page', fit: 'row', art: covers[0] && picturesOf(covers[0], true)[0], to: `/${of}/${encodeURIComponent(name)}` });
  asGenre = (name: string, at: number): Item => { const screen = [...(this.counts.movie?.covers ?? []), ...(this.counts.show?.covers ?? [])], cover = screen[at % Math.max(1, screen.length)]; return { id: `genre-${name}`, name, icon: 'layers', also: ['genre', 'theme', ...(gathers(name) ? [] : searchWords(name))].join(' '), names: gathers(name) ? searchWords(name) : undefined, kind: 'page', fit: 'row', art: cover && picturesOf(cover, true)[0], to: labelPath(name) }; };
  /** The library's places as cards: the genres, the studios and the networks, each with how many and a few posters. */
  readonly lists = $derived.by(() => {
    const tall = (covers: readonly Parameters<typeof picturesOf>[0][]) => covers.flatMap((cover) => picturesOf(cover, false).slice(0, 1)).slice(0, 6), movies = this.counts.movie?.covers ?? [], shows = this.counts.show?.covers ?? [];
    const walls = (['studios', 'networks'] as const).flatMap((of) => { const all = this.walls[of]; return all.length ? [{ id: `in-${of}`, name: of === 'studios' ? 'Studios' : 'Networks', line: `${all.length} ${of}`, arts: tall(all.flatMap(({ covers }) => covers.slice(0, 1))) }] : []; });
    const mixed = Array.from({ length: 3 }, (_, i) => [shows[i], movies[i]]).flat().filter((cover) => !!cover);
    return [...(this.places.some(({ id }) => id === 'genres') && mixed.length ? [{ id: 'in-genres', name: 'Genres', line: this.genres.length ? `${this.genres.length} genres` : undefined, arts: tall(mixed) }] : []), ...walls];
  });
  /** The place by the name `find` knows it by. */
  #place = (id: string): Item | undefined => {
    const type = this.places.find((place): place is Place & { type: LibraryType } => !!place.type && `in-${place.id}` === id);
    return type ? this.inType(type) : id === 'in-genres' || id === 'in-studios' || id === 'in-networks' ? this.inList(id.slice(3) as 'genres') : undefined;
  };
  /** Where someone is, as a place to look in, when it is one. */
  inside = (): Item | undefined => {
    const { thing, here } = this, { pathname } = page.url, [, of, name] = /^\/(genres|studios|networks|people)\/([^/]+)$/.exec(pathname) ?? [];
    if (this.past) return this.inPast(decodeURIComponent(this.past));
    if (!thing || thing.home) return undefined;
    if (here?.type) return this.inType({ ...here, type: here.type });
    if (!of || !name) return undefined;
    const said = decodeURIComponent(name);
    if (of === 'genres') return this.inGenre(topicAt(said, page.url.searchParams));
    if (of === 'people') return this.person ? this.inMade(`person-${said}`, this.person, 'user', `people/${said}/credits?${new URLSearchParams({ scope: 'library', roles: 'true', page: '1' })}`) : undefined;
    return this.inMade(`${of}-${said}`, said, of === 'studios' ? 'film' : 'tv', `for-you/${of === 'studios' ? 'studio' : 'network'}?${new URLSearchParams({ name: said })}`);
  };
  /** Opens the search a step in, with all of that place listed. */
  find = async (id: string) => {
    const item = this.#place(id);
    if (!item) return;
    await this.show();
    this.path = [item]; this.query = ''; this.cursor = 0;
    item.enter?.();
  };
  /** What a link to the classic search asks for, one type of it a step in. */
  seek = async (asks: Pick<URLSearchParams, 'get'>) => {
    const kind = asks.get('type') ?? asks.get('kind') ?? '', type = { album: 'music', artist: 'music', track: 'music' }[kind] ?? { listen: 'music', play: 'game' }[asks.get('view') ?? ''] ?? kind;
    const place = this.places.find((one): one is Place & { type: LibraryType } => !!one.type && one.type === type), item = place && this.inType(place);
    await this.show();
    this.path = item ? [{ ...item, bare: true }] : [];
    item?.enter?.();
    this.type(asks.get('q') ?? '');
  };
  /** Asks for the cards of what is listed by name only. */
  want = () => { for (const item of this.list) item.needs?.(); };

  /** Home, what is upcoming, every type and the other pages there are, each the same cell with its picture where it has one. */
  pages = (): Item[] => [...this.#places(), ...(page.data.user && !this.#limited ? [{ id: 'page-history', name: 'History', icon: 'history', also: 'watched seen heard listened read played activity', kind: 'page', fit: 'row', to: historyPath(page.data.user.username) } satisfies Item] : [])];
  #places = (): Item[] => this.places.filter(({ id }) => id !== 'genres').map(({ id, href, name, icon, also, type }) => { const sum = type && this.counts[type]; return { id: `page-${id}`, name, icon, also, note: sum?.total ? String(sum.total) : undefined, art: sum?.item && picturesOf(sum.item, true)[0], kind: 'page', fit: 'row', to: type ? `/discover?kind=${type}` : href }; });
  /** The lists of genres, studios and networks, a step in, and each one of them. */
  spots = (): Item[] => [
    ...(['genres', 'studios', 'networks'] as const).flatMap((of) => this.inList(of) ?? []),
    ...this.genres.map(this.asGenre), ...this.walls.studios.map(this.asMaker('studios')), ...this.walls.networks.map(this.asMaker('networks')),
  ];
  asClub = ({ id, name, now, members }: ClubTile): Item => ({ id: `club-${id}`, name, icon: 'friends', also: ['club', ...now.map(({ title }) => title.title)].join(' '), note: people(members.length), kind: 'page', fit: 'row', art: now[0] && picturesOf(now[0].title, true)[0], to: `/clubs/${id}` });
  asWorld = ({ id, name, titles, have, seen, item }: WorldTile): Item => ({ id: `world-${id}`, name, icon: 'orbit', also: 'world universe timeline watch order', note: worldSays({ titles, have, seen }), kind: 'page', fit: 'row', art: item ? picturesOf(item, true)[0] : undefined, to: `/worlds/${id}` });
  /** A direct path to your page, even before you have any friends. */
  profiles = (): Item[] => {
    const me = page.data.user;
    if (!me) return [];
    // A profile in someone's home only knows the name it has there.
    const self = this.asPerson({ id: me.id, name: this.#limited && me.settings.profile?.displayName || me.username, page: me.username, on: 'You', art: me.settings.profile?.avatar ?? undefined });
    return [{ ...self, also: 'me my profile your profile you' }, ...this.#people.map(this.asPerson)];
  };
  asPerson = (person: Person): Item => ({ id: `person-${person.id}`, name: person.name, note: person.on, icon: 'user', kind: 'person', fit: 'row', person, to: profilePath(person.page ?? person.name) });
  /** A way to go on looking outside, for what is not found here. */
  /** A limited profile isn't sent on to a site its home has no say in. */
  readonly #limited = $derived(!!page.data.user?.access?.libraryOnly);
  onward = (text: string, medium: SearchSurface): Item => { const { name, find } = sourceOf(medium); return { id: 'elsewhere', name: `Search ${name} for “${text}”`, icon: 'external', kind: 'outside', fit: 'line', href: find(text) }; };
  #knows = (text: string) => ({ known: [...this.pages(), ...this.spots(), ...this.worlds.map(this.asWorld), ...(this.house?.clubs() ?? []).map(this.asClub), ...this.profiles(), ...this.doors(), ...this.settings()], here: this.#answers.here.map(this.asTitle), before: !this.#answers.fits(text) });
  #inside = (text: string) => inside(text, this.#knows(text));
  search(text: string): Item[] {
    const [medium] = this.mediums;
    return arrange(text, { ...this.#knows(text), cast: this.#answers.fits(text) ? this.#answers.cast : [], away: this.#away(), more: this.more, onward: medium && !this.#limited && this.#answers.settled() ? this.onward(text, medium) : undefined });
  }
}

const key = Symbol('bar');
export const provideBar = (bar: Bar) => setContext(key, bar);
export const useBar = () => getContext<Bar>(key);

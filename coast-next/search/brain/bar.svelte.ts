// What the bar knows and does. No looks in here, only what kind of cell something is.
import { getContext, setContext, tick, type ComponentProps } from 'svelte';
import { rankSearch } from '../../../src/lib/search';
import { all, server, Settings, statuses, yours, type Found } from '../../settings/list.svelte';
import type { IconName, Segmented } from '../../../coastal';
import { about, iconOf, pageIcons, people, sourceOf, title, titles, universes, worlds, type Medium, type PageName, type Title } from './library';

type Option = ComponentProps<typeof Segmented>['options'][number];
export type Control =
  | { type: 'switch'; on: boolean; set: (on: boolean) => void }
  | { type: 'choice'; value: string; options: Option[]; set: (value: string) => void }
  | { type: 'slider'; value: number; set: (value: number) => void };
/** Which of its options it is set to. */
const at = ({ value, options }: Control & { type: 'choice' }) => options.findIndex((option) => option.value === value);
export type Item = {
  id: string; name: string; note?: string; icon: IconName;
  kind: 'title' | 'world' | 'page' | 'universe' | 'person' | 'action' | 'setting' | 'outside';
  /** How much room it takes: a quarter of the line, half of it, one line, a row with a picture, or the big one. */
  fit?: 'tile' | 'half' | 'line' | 'row' | 'banner';
  title?: Title; person?: Person;
  /** What else it answers to. */
  also?: string;
  /** Set right here, in the bar. */
  control?: Control;
  /** Where it leads outside Coast. */
  href?: string;
  /** A second thing to press, at the end of the cell. */
  aside?: { name: string; icon: IconName; run: () => void };
  /** Said once, above the first of its sort. */
  above?: string;
  /** What comes after it. */
  next?: () => Item[];
  /** What typing finds once this is picked. Without it, typing narrows down `next`. */
  within?: (text: string) => Item[];
  run?: () => void;
  /** Done without closing the bar. */
  stay?: boolean;
};
type Person = (typeof people)[number];
/** `path` is how deep, for a place with places in it. */
export type At = { world: string; page: string; title?: string; path?: string[] };

const spans = { tile: 1, half: 2, line: 4, row: 4, banner: 4 };
const verbs: Record<string, 'play' | 'later' | 'party'> = { play: 'play', watch: 'play', listen: 'play', read: 'play', resume: 'play', later: 'later', save: 'later', party: 'party' };

const home: At = { world: 'watch', page: 'For You' };
const same = (a: At, b: At) => a.world === b.world && a.page === b.page && a.title === b.title && `${a.path}` === `${b.path}`;
const named = ({ title: id, page }: At) => (id ? title(id)?.name : undefined) ?? page;

export class Bar {
  open = $state(false);
  query = $state('');
  cursor = $state(0);
  at = $state<At>(home);
  /** What was picked on the way. */
  path = $state<Item[]>([]);
  later = $state<string[]>([]);
  asked = $state<string[]>([]);
  /** The same ones, with the same names, as in the sidebar. */
  shared = new Settings();
  /** Whether whoever looks gets to a setting, and what goes there. A page that has the settings somewhere says so. */
  reaches = (path: string[]) => path[0] === 'you';
  leads: ((path: string[]) => void) | undefined;
  /** Opens the page of a friend. */
  meets: ((id: string) => void) | undefined;
  set = $state({ quiet: false, intros: false, quality: 'Auto', volume: 60 });
  playing = $state<Title>();
  /** The answer to what was just done, for a moment, in the bar itself. */
  said = $state('');
  input = $state<HTMLInputElement>();
  /** The bar at rest, to hand the keys back to. */
  button = $state<HTMLElement>();
  #quiet: ReturnType<typeof setTimeout> | undefined;

  readonly step = $derived(this.path.at(-1));
  readonly list = $derived.by(() => {
    const text = this.query.trim();
    if (!text) return this.step ? this.step.next?.() ?? [] : this.home();
    if (!this.step) return this.search(text);
    return this.step.within?.(text) ?? (this.step.next?.() ?? []).filter((item) => matches(`${item.name} ${item.also ?? ''}`, text));
  });
  readonly current = $derived(this.list[Math.min(this.cursor, this.list.length - 1)]);
  /** The lines as they stand on the screen, so up and down go where they look like they go. */
  readonly lines = $derived.by(() => {
    const lines: number[][] = []; let room = 0;
    this.list.forEach((item, i) => {
      const span = spans[item.fit ?? 'line'];
      if (span > room || item.above) { lines.push([]); room = 4; }
      lines.at(-1)!.push(i); room -= span;
    });
    return lines;
  });
  readonly here = $derived({ name: named(this.at), world: worlds.find((world) => world.id === this.at.world) ?? { name: this.at.world === 'yours' ? 'Automations' : 'Backstage' } });

  show = async () => {
    if (this.open) return this.input?.focus();
    this.open = true; this.said = ''; this.path = []; this.query = '';
    this.cursor = Math.max(0, this.list.findIndex((item) => item.id === `world-${this.at.world}`));
    await tick();
    // On a touch screen the keyboard would cover what just opened. There it waits for a tap on the field.
    if (matchMedia('(pointer: fine)').matches) this.input?.focus({ preventScroll: true });
  };
  hide = () => { this.open = false; this.query = ''; this.path = []; this.cursor = 0; this.input?.blur(); };
  /** Closed with a key, so the keys go back to the bar. */
  leave = async () => { this.hide(); await tick(); this.button?.focus({ preventScroll: true }); };
  /** One step out: what was typed, then what was picked, then the bar. */
  out() { if (this.query) this.type(''); else if (!this.back()) void this.leave(); }
  type = (text: string) => { this.query = text; this.cursor = 0; };
  isHere = (item: Item) => item.id === `page-${this.at.world}-${this.at.page}` && !this.at.title;

  say(text: string) {
    this.said = text;
    clearTimeout(this.#quiet);
    this.#quiet = setTimeout(() => (this.said = ''), 2400);
  }
  /** Where you came from, the last one at the end, and how far down you were. */
  trail = $state.raw<{ at: At; top: number }[]>([]);
  /** The page to go back to. */
  readonly from = $derived(this.trail.at(-1)?.at);
  readonly before = $derived(this.from && named(this.from));
  /** Going to where you came from is going back, and the page Coast opens with is where every way starts. */
  go(at: At) {
    if (same(at, this.at)) return void window.scrollTo({ top: 0 });
    if (same(at, home)) this.trail = [];
    else if (this.from && same(at, this.from)) this.trail = this.trail.slice(0, -1);
    // Another tab of the same page takes its place.
    else if (!(at.path?.length === 1 && this.at.path?.length === 1)) this.trail = [...this.trail, { at: this.at, top: window.scrollY }];
    this.at = at; window.scrollTo({ top: 0 });
  }
  /** One page back, as far down as you were. */
  return = () => {
    const last = this.trail.at(-1);
    if (!last) return;
    this.trail = this.trail.slice(0, -1); this.at = last.at;
    void tick().then(() => window.scrollTo({ top: last.top }));
  };

  /** Further in, to what can be done with it. */
  into = (item: Item | undefined) => {
    if (!item?.next) return false;
    this.path = [...this.path, item]; this.query = ''; this.cursor = Math.max(0, this.list.findIndex(this.isHere));
    if (matchMedia('(pointer: fine)').matches) this.input?.focus({ preventScroll: true });
    return true;
  };
  back = () => { if (!this.path.length) return false; const from = this.step!.id; this.path = this.path.slice(0, -1); this.cursor = Math.max(0, this.list.findIndex((item) => item.id === from)); return true; };
  /** Enter, or a press. */
  pick = (item: Item | undefined) => {
    if (!item) return;
    const { control } = item;
    if (control?.type === 'switch') return control.set(!control.on);
    if (control?.type === 'choice') return control.set(control.options[(at(control) + 1) % control.options.length].value);
    if (control) return;
    if (item.href) return document.getElementById(`bar-${item.id}`)?.click();
    if (this.into(item) || !item.run) return;
    item.run();
    if (!item.stay) this.hide();
  };
  /** Left and right belong to what is set in place. Says whether it did anything. */
  turn(control: Control | undefined, by: number) {
    if (control?.type === 'slider') control.set(Math.max(0, Math.min(100, control.value + by * 10)));
    else if (control?.type === 'choice') control.set(control.options[Math.max(0, Math.min(control.options.length - 1, at(control) + by))].value);
    else if (control?.type === 'switch') control.set(by > 0);
    else return false;
    return true;
  }

  keydown = (event: KeyboardEvent) => {
    if (event.isComposing) return;
    // The caret keeps left and right until it stands at the end of what was typed.
    const free = event.target instanceof HTMLInputElement && event.target.selectionStart === this.query.length && event.target.selectionEnd === this.query.length;
    const x = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0, y = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    const at = Math.min(this.cursor, this.list.length - 1), row = this.lines.findIndex((line) => line.includes(at)), line = this.lines[row] ?? [], column = line.indexOf(at);
    if (y && this.lines.length) {
      event.preventDefault();
      const to = this.lines[(row + y + this.lines.length) % this.lines.length];
      this.cursor = to[Math.min(to.length - 1, Math.floor((column / line.length) * to.length))];
    } else if (x && free) {
      if (this.turn(this.current?.control, x)) event.preventDefault();
      else if (line[column + x] !== undefined) { event.preventDefault(); this.cursor = line[column + x]; }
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

  // What there is to find.
  play(item: Title, who?: string) { this.playing = { ...item }; this.say(who ? `With ${who}` : 'Playing'); }
  keep(item: Title) { this.later = this.later.includes(item.id) ? this.later.filter((id) => id !== item.id) : [...this.later, item.id]; }
  request(item: Title) { this.asked = this.asked.includes(item.id) ? this.asked.filter((id) => id !== item.id) : [...this.asked, item.id]; }
  verb = (item: Title) => (item.done && item.done < 1 ? 'Resume' : { watch: 'Watch', listen: 'Listen', read: 'Read', play: 'Play' }[item.medium]);
  left = (item: Title) => (item.done && item.done < 1 && item.minutes ? `${Math.round(item.minutes * (1 - item.done))} min left` : about(item));

  actions = (item: Title): Item[] => {
    const kept = this.later.includes(item.id), source = sourceOf(item.medium);
    return [
      { id: `play-${item.id}`, name: this.verb(item), note: this.left(item), icon: 'play', kind: 'action', fit: 'banner', title: item, run: () => this.play(item) },
      { id: `later-${item.id}`, name: kept ? 'Kept for later' : 'Keep for later', icon: kept ? 'check' : 'bookmark', kind: 'action', fit: 'half', stay: true, run: () => this.keep(item) },
      ...(item.medium === 'watch' ? [{ id: `party-${item.id}`, name: 'Together', icon: 'party', kind: 'action', fit: 'half', next: () => this.friends((name) => this.play(item, name)) } satisfies Item] : []),
      { id: `open-${item.id}`, name: 'Open page', icon: iconOf[item.medium], kind: 'action', fit: 'half', run: () => this.go({ world: item.medium, page: 'For You', title: item.id }) },
      { id: `look-${item.id}`, name: source.name, icon: 'external', kind: 'outside', fit: item.medium === 'watch' ? 'half' : 'line', href: source.find(item.name, item) },
      ...this.pages('universes').filter((page) => universes.some(({ name, inside }) => name === page.name && inside.includes(item))),
    ];
  };
  friends = (run: (name: string) => void): Item[] => people.map((person) => ({ ...this.asPerson(person), id: `with-${person.name}`, fit: 'row', next: undefined, run: () => run(person.name) }));
  asPerson = (person: Person): Item => ({
    id: `person-${person.name}`, name: person.name, note: person.on, icon: 'user', kind: 'person', fit: 'row', person,
    next: () => [
      ...(person.doing ? [{ id: `join-${person.name}`, name: 'Join', note: person.doing.name, icon: 'party', kind: 'action', fit: 'banner', title: person.doing, run: () => this.play(person.doing!, person.name) } satisfies Item] : []),
      { id: 'invite', name: 'Watch together', icon: 'party', kind: 'action', fit: 'half', next: () => this.of('watch').slice(0, 6).map((item) => this.asTitle(item, () => this.play(item, person.name))), within: (text) => this.found(text, this.of('watch')).slice(0, 8).map((item) => this.asTitle(item, () => this.play(item, person.name))) },
      { id: 'profile', name: 'Profile', icon: 'user', kind: 'action', fit: 'half', run: () => { if (this.meets) this.meets(person.id); else this.say(person.name); } },
    ],
  });
  /** With `run`, picking it does that at once. Without it, it opens up to what can be done with it. */
  asTitle = (item: Title, run?: () => void): Item => ({ id: item.id, name: item.name, note: this.left(item), icon: iconOf[item.medium], kind: 'title', fit: 'row', title: item, next: run ? undefined : () => this.actions(item), run });
  asOutside = (item: Title): Item => {
    const source = sourceOf(item.medium), asked = this.asked.includes(item.id), ask = () => this.request(item);
    return {
      id: item.id, name: item.name, note: about(item), icon: 'external', kind: 'outside', fit: 'row', title: item, href: source.find(item.name, item),
      aside: { name: asked ? 'Requested' : 'Request', icon: asked ? 'check' : 'plus', run: ask },
      next: () => [
        { id: `ask-${item.id}`, name: this.asked.includes(item.id) ? 'Requested' : 'Request', icon: this.asked.includes(item.id) ? 'check' : 'plus', kind: 'action', fit: 'half', stay: true, run: ask },
        { id: `look-${item.id}`, name: source.name, icon: 'external', kind: 'outside', fit: 'half', href: source.find(item.name, item) },
      ],
    };
  };
  of = (medium: Medium) => titles.filter((item) => item.here && item.medium === medium);
  pages = (id: string): Item[] => {
    const world = worlds.find((entry) => entry.id === id)!, universe = id === 'universes';
    return world.pages.map((page) => ({
      id: `page-${id}-${page.name}`, name: page.name, note: universe && page.note ? `${page.note} in your library` : page.note, icon: pageIcons[page.name as PageName] ?? 'orbit', title: page.art, also: `${world.name} ${page.name}`,
      kind: universe ? 'universe' : 'page', fit: universe ? 'row' : 'half', run: () => this.go({ world: id, page: page.name }),
    }));
  };
  places = (): Item[] => worlds.map(({ id, name, icon }) => ({
    id: `world-${id}`, name, icon, kind: 'world', fit: 'tile',
    next: () => this.pages(id),
    within: id === 'universes' ? undefined : (text) => [...this.pages(id).filter((item) => matches(item.name, text)), ...this.media(text, id)],
  }));
  /** What takes a word, a number or a long list is set where it stands, and so is what asks first. */
  asSetting = (setting: Found): Omit<Item, 'kind' | 'fit'>[] => {
    const { id, label: name, icon, also, path } = setting, now = this.shared.now, set = (value: string | number | boolean) => (now[id] = value);
    if (!this.reaches(path)) return [];
    const control: Control | undefined = this.shared.off(setting) || setting.ask ? undefined : setting.kind === 'switch' ? { type: 'switch', on: now[id] as boolean, set }
      : setting.kind === 'slider' && !setting.max ? { type: 'slider', value: now[id] as number, set }
      : setting.kind === 'choice' && setting.options.length <= 3 ? { type: 'choice', value: now[id] as string, options: setting.options, set } : undefined;
    if (!control && !this.leads) return [];
    return [{ id, name, icon, also: `${also} ${setting.in}`, note: setting.near && control ? undefined : setting.in, control, run: control ? undefined : () => this.leads?.(path) }];
  };
  /** The tabs they stand in. */
  tabs = (): Item[] => (this.leads ? [...yours.map((tab) => ({ ...tab, side: 'you' })), ...server.map((tab) => ({ ...tab, side: 'server' }))] : []).filter(({ id, side }) => this.reaches([side, id]))
    .map(({ id, label, icon, side }) => ({ id: `${side}-${id}`, name: label, note: side === 'you' ? 'Settings' : 'Backstage', icon, also: 'settings', kind: 'setting', fit: 'line', run: () => this.leads?.([side, id]) }));
  /** Without `every`, only the ones at hand. */
  settings = (every = false): Item[] => {
    const flip = (key: 'quiet' | 'intros'): Control => ({ type: 'switch', on: this.set[key], set: (on) => (this.set[key] = on) });
    const list: Pick<Item, 'id' | 'name' | 'icon' | 'also' | 'control'>[] = [
      { id: 'status', name: 'Status', icon: 'user', also: statuses.map(({ label }) => label).join(' '), control: { type: 'choice', value: this.shared.status, options: statuses, set: (value) => (this.shared.status = value) } },
      { id: 'quiet', name: 'Quiet', icon: 'moon', also: 'do not disturb notifications silent mute', control: flip('quiet') },
      { id: 'volume', name: 'Volume', icon: 'volume', also: 'sound loud mute', control: { type: 'slider', value: this.set.volume, set: (value) => (this.set.volume = value) } },
      { id: 'quality', name: 'Quality', icon: 'hd', also: 'video resolution 4k 1080p streaming', control: { type: 'choice', value: this.set.quality, options: ['Auto', '1080p', '4K'].map((value) => ({ value, label: value })), set: (value) => (this.set.quality = value) } },
      { id: 'intros', name: 'Skip intros', icon: 'skip', also: 'credits recap', control: flip('intros') },
    ];
    return [...list, ...all.filter(({ near }) => every || near).flatMap(this.asSetting)].map((item): Item => ({ ...item, kind: 'setting', fit: 'line' }));
  };
  commands = (): Item[] => [
    { id: 'pick', name: 'Pick for me', icon: 'shuffle', kind: 'action', fit: 'half', also: 'random surprise shuffle', run: () => { const from = titles.filter((item) => item.large && item.here), item = from[Math.floor(Math.random() * from.length)]; this.go({ world: item.medium, page: 'For You', title: item.id }); this.say('How about this'); } },
    { id: 'party', name: 'Party', icon: 'party', kind: 'action', fit: 'half', also: 'start watch together friends invite', next: () => this.of('watch').slice(0, 6).map((item) => ({ ...this.asTitle(item), next: () => this.friends((name) => this.play(item, name)) })), within: (text) => this.found(text, this.of('watch')).slice(0, 8).map((item) => ({ ...this.asTitle(item), next: () => this.friends((name) => this.play(item, name)) })) },
    { id: 'settings', name: 'Settings', icon: 'settings', kind: 'action', fit: 'half', also: 'preferences account options', next: () => [...this.settings(), ...this.tabs()], within: (text) => [...this.tabs(), ...this.settings(true)].filter((item) => matches(`${item.name} ${item.also ?? ''}`, text)).slice(0, 12) },
  ];
  /** Open, before anything is typed: only the four places. Their pages are one step in, the rest a few letters away.
   *  Universes cut across all four places, so they are found by name and from the titles in them. */
  home = (): Item[] => [...this.places().filter((item) => item.id !== 'world-universes')];

  /** Titles by name or by who made them, best first. */
  found(text: string, from: Title[]) {
    return rankSearch(from.map((item) => ({ item, title: item.name, authors: item.by ? [item.by] : [] })), text).map(({ item }) => item).filter((item) => matches(`${item.name} ${item.by ?? ''}`, text));
  }
  /** What is here first, then what is not, and last a way to go on looking there. */
  media(text: string, medium?: Medium): Item[] {
    const fits = (item: Title) => !medium || item.medium === medium;
    const inside = this.found(text, titles.filter((item) => item.here && fits(item))).slice(0, 6).map((item) => this.asTitle(item));
    return [...big(inside), ...this.beyond(text, medium)];
  }
  beyond(text: string, medium?: Medium): Item[] {
    const source = sourceOf(medium ?? 'watch');
    const outside = this.found(text, titles.filter((item) => !item.here && (!medium || item.medium === medium))).slice(0, 3).map(this.asOutside);
    const list: Item[] = [...outside, { id: 'elsewhere', name: `Search ${source.name} for “${text}”`, icon: 'external', kind: 'outside', fit: 'line', href: source.find(text) }];
    list[0] = { ...list[0], above: 'Not in your library' };
    return list;
  }
  search(text: string): Item[] {
    // "play" and a name means what it says.
    const [first, ...rest] = text.toLowerCase().split(/\s+/), verb = verbs[first];
    if (verb && rest.length) {
      const list = this.found(rest.join(' '), titles.filter((item) => item.here)).slice(0, 6);
      if (list.length) return big(list.map((item) => { const act = this.actions(item).find((action) => action.id.startsWith(verb)) ?? this.actions(item)[0]; return { ...this.asTitle(item), id: act.id, note: act.name, next: act.next, run: act.run }; }));
    }
    const pool: Item[] = [
      ...this.places(), ...worlds.flatMap((world) => this.pages(world.id)), ...this.commands(), ...this.tabs(), ...this.settings(true), ...people.map(this.asPerson),
      ...titles.filter((item) => item.here).map((item) => this.asTitle(item)),
    ];
    const label = (item: Item) => ({ item, title: item.name, authors: item.kind === 'title' && item.title?.by ? [item.title.by] : [], captionSubtitle: item.also });
    const inside = rankSearch(pool.map(label), text).map(({ item }) => item)
      .filter((item) => matches([item.name, item.also, item.kind === 'title' && item.title?.by].filter(Boolean).join(' '), text))
      .map((item): Item => (item.kind === 'page' ? { ...item, fit: 'line', note: item.also!.split(' ')[0] } : item.fit === 'tile' || item.fit === 'half' ? { ...item, fit: 'line' } : item));
    // Going somewhere and setting something are quick to read, but they never crowd out what you own.
    const media = inside.filter((item) => item.kind === 'title').slice(0, 5), others = inside.filter((item) => item.kind !== 'title').slice(0, 4);
    const list = inside.filter((item) => media.includes(item) || others.includes(item));
    return [...big(list), ...this.beyond(text)];
  }
}
/** The best answer is the big one, when there is a picture to be big with. */
const big = (list: Item[]) => list.map((item, i): Item => (!i && item.kind === 'title' && item.title?.large ? { ...item, fit: 'banner' } : item));
/** Every word has to be there, at the start of a word, or nearly, for a slip of the finger. */
function matches(text: string, query: string) {
  const words = plain(text).split(' ');
  return plain(query).split(' ').every((term) => words.some((word) => word.startsWith(term) || term.length > 4 && near(word.slice(0, term.length + 1), term)));
}
const plain = (text: string) => text.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, '').trim();
function near(a: string, b: string) {
  if (a[0] !== b[0]) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + Number(a[i - 1] !== b[j - 1])); row = next; }
  return Math.min(...row.slice(-2)) <= 1;
}

const key = Symbol('bar');
export const provideBar = (bar: Bar) => setContext(key, bar);
export const useBar = () => getContext<Bar>(key);

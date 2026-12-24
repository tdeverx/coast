// What the bar knows and does, whatever it looks like. Every take runs on this one.
import { getContext, setContext, tick } from 'svelte';
import { rankSearch } from '../../../src/lib/search';
import type { IconName } from '../../../coastal/elements/Icon.svelte';
import { about, pageIcons, people, title, titles, universes, worlds, type PageName, type Title } from './library';

export type Item = {
  id: string; name: string; note?: string; icon: IconName;
  kind: 'title' | 'world' | 'page' | 'universe' | 'person' | 'action';
  title?: Title;
  /** What else it answers to. */
  also?: string;
  /** What can be done with it, for a take that goes further in. */
  next?: () => Item[];
  /** Left out when there is only further in. */
  run?: () => void;
};
export type At = { world: string; page: string; title?: string };

const verbs: Record<string, 'play' | 'later' | 'party'> = { play: 'play', watch: 'play', listen: 'play', read: 'play', resume: 'play', later: 'later', save: 'later', party: 'party' };

export class Bar {
  open = $state(false);
  query = $state('');
  cursor = $state(0);
  /** Which world is showing its pages. */
  world = $state('watch');
  at = $state<At>({ world: 'watch', page: 'For You' });
  /** What was picked on the way, for a take that goes further in. */
  path = $state<Item[]>([]);
  later = $state<string[]>([]);
  status = $state('Online');
  playing = $state<Title>();
  /** The answer to what was just done, for a moment, in the bar itself. */
  said = $state('');
  input = $state<HTMLInputElement>();
  /** The bar at rest, to hand the keys back to. */
  button = $state<HTMLElement>();
  /** What the arrow keys walk through while nothing is typed. A take may put its own here. */
  resting = $state.raw<() => Item[]>(() => []);
  /**
   * How a take is walked. flat: one list. side: one row, so left and right too. deep: picking goes further in.
   * cross: every item has its own line beside it, reached with left and right.
   */
  walk: 'flat' | 'side' | 'deep' | 'cross' = 'flat';
  /** Where on that line. Before it, on the item itself, is -1. */
  sub = $state(-1);
  /** A take that moves by itself with the arrows while nothing is typed. */
  steer: ((x: number, y: number) => void) | undefined;
  #quiet: ReturnType<typeof setTimeout> | undefined;

  readonly level = $derived(this.path.at(-1)?.next?.() ?? this.resting());
  readonly results = $derived.by(() => (this.path.length ? this.level.filter((item) => matches(item.name, this.query)) : this.search(this.query)));
  readonly list = $derived(this.query.trim() ? this.results : this.level);
  readonly current = $derived(this.list[Math.min(this.cursor, this.list.length - 1)]);
  readonly line = $derived(this.walk === 'cross' ? this.lineOf(this.current) : []);
  readonly here = $derived({ name: this.at.title ? title(this.at.title)?.name ?? '' : this.at.page, world: worlds.find((world) => world.id === this.at.world)! });

  show = async () => {
    if (this.open) return this.input?.focus();
    this.open = true; this.world = this.at.world; this.said = ''; this.path = []; this.query = ''; this.sub = -1;
    this.cursor = Math.max(0, this.resting().findIndex((item) => this.isHere(item)));
    await tick();
    // On a touch screen the keyboard would cover what just opened. There it waits for a tap on the field.
    if (matchMedia('(pointer: fine)').matches) this.input?.focus({ preventScroll: true });
  };
  hide = () => { this.open = false; this.query = ''; this.path = []; this.cursor = 0; this.input?.blur(); };
  /** Closed with a key, so the keys go back to the bar. */
  leave = async () => { this.hide(); await tick(); this.button?.focus({ preventScroll: true }); };
  type = (text: string) => { this.query = text; this.cursor = 0; this.sub = -1; if (!this.open) this.open = true; };
  isHere = (item: Item) => item.id === `page-${this.at.world}-${this.at.page}` && !this.at.title;

  say(text: string) {
    this.said = text;
    clearTimeout(this.#quiet);
    this.#quiet = setTimeout(() => (this.said = ''), 2400);
  }
  go(at: At) { this.at = at; this.world = at.world; window.scrollTo({ top: 0 }); }

  /** Enter, or a press. A take that goes further in does that first. */
  pick = (item: Item | undefined) => {
    if (!item) return;
    if (this.walk === 'deep' && item.next) { this.path = [...this.path, item]; this.query = ''; this.cursor = 0; this.input?.focus({ preventScroll: true }); return; }
    if (!item.run) return;
    item.run();
    if (item.kind !== 'world') this.hide();
  };
  /** What stands beside an item: a world's pages, or what you can do with a title. */
  lineOf(item: Item | undefined): Item[] { return item && (item.kind === 'world' || item.kind === 'title') ? item.next?.() ?? [] : []; }
  point = (index: number, sub = -1) => { this.cursor = index; this.sub = sub; };
  back = () => { if (!this.path.length) return false; this.path = this.path.slice(0, -1); this.cursor = 0; return true; };

  keydown = (event: KeyboardEvent) => {
    if (event.isComposing) return;
    const size = this.list.length, step = (by: number) => { event.preventDefault(); this.sub = -1; if (size) this.cursor = (Math.min(this.cursor, size - 1) + by + size) % size; };
    // The caret keeps left and right until it stands at the end of what was typed.
    const free = event.target instanceof HTMLInputElement && event.target.selectionStart === this.query.length;
    const x = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0, y = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (this.steer && !this.query && (x || y)) { event.preventDefault(); this.steer(x, y); }
    else if (y) step(y);
    else if (x && free && this.walk === 'side' && (x > 0 || this.cursor > 0)) step(x);
    else if (x && free && this.walk === 'cross' && (x > 0 ? this.sub < this.line.length - 1 : this.sub >= 0)) { event.preventDefault(); this.sub += x; }
    else if (x > 0 && free && this.walk === 'deep' && this.current?.next) { event.preventDefault(); this.pick(this.current); }
    else if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); this.pick(this.line[this.sub] ?? this.current); }
    else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (this.query) this.type(''); else if (!this.back()) this.leave(); }
    else if (event.key === 'Backspace' && !this.query && this.back()) event.preventDefault();
  };
  /** From anywhere on the page: a slash, or the usual command key with K. */
  shortcut = (event: KeyboardEvent) => {
    const typing = event.target instanceof HTMLElement && !!event.target.closest('input, textarea, [contenteditable]');
    if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) || event.key === '/' && !typing) { event.preventDefault(); if (this.open && !typing) this.input?.focus(); else if (this.open) this.hide(); else void this.show(); }
    else if (event.key === 'Escape' && this.open && !typing) void this.leave();
    // Open, whatever you type belongs in the field, wherever the last press was.
    else if (this.open && !typing && event.key.length === 1 && event.key !== ' ' && !event.metaKey && !event.ctrlKey && !event.altKey) this.input?.focus({ preventScroll: true });
  };

  // What there is to find.
  play(item: Title, who?: string) { this.playing = item; this.say(who ? `With ${who}` : 'Playing'); }
  keep(item: Title) {
    const had = this.later.includes(item.id);
    this.later = had ? this.later.filter((id) => id !== item.id) : [...this.later, item.id];
    this.say(had ? 'Off your Later list' : 'Saved for later');
  }
  verb = (item: Title) => (item.medium === 'read' ? 'Read' : item.medium === 'play' ? 'Play' : item.medium === 'listen' ? 'Listen' : 'Watch');
  actions = (item: Title): Item[] => [
    { id: `play-${item.id}`, name: this.verb(item), icon: 'watch', kind: 'action', run: () => this.play(item) },
    { id: `later-${item.id}`, name: this.later.includes(item.id) ? 'Remove from Later' : 'Later', icon: this.later.includes(item.id) ? 'check' : 'later', kind: 'action', run: () => this.keep(item) },
    ...(item.medium === 'watch' ? [{ id: `party-${item.id}`, name: 'Together', icon: 'party' as const, kind: 'action' as const, next: () => this.friends((name) => this.play(item, name)), run: () => this.play(item, 'friends') }] : []),
    { id: `open-${item.id}`, name: 'Open page', icon: 'right' as const, kind: 'action', run: () => this.go({ world: item.medium, page: 'For You', title: item.id }) },
  ];
  friends = (run: (name: string) => void): Item[] => people.map((person) => ({ id: `with-${person.name}`, name: person.name, note: person.on, icon: 'person', kind: 'person', run: () => run(person.name) }));
  asItem = (item: Title): Item => ({ id: item.id, name: item.name, note: about(item), icon: item.medium, kind: 'title', title: item, next: () => this.actions(item), run: () => this.go({ world: item.medium, page: 'For You', title: item.id }) });
  pages = (id: string): Item[] => {
    const world = worlds.find((entry) => entry.id === id)!;
    return world.pages.map((page) => ({
      id: `page-${id}-${page.name}`, name: page.name, note: page.note, icon: pageIcons[page.name as PageName] ?? 'universe', title: page.art, also: `${world.name} ${page.name}`,
      kind: id === 'universes' ? 'universe' : 'page', run: () => this.go({ world: id, page: page.name }),
    }));
  };
  worlds = (): Item[] => worlds.map((world) => ({ id: `world-${world.id}`, name: world.name, icon: world.icon, kind: 'world', title: world.art, next: () => this.pages(world.id), run: () => (this.world = world.id) }));
  commands = (): Item[] => [
    { id: 'pick', name: 'Pick for me', icon: 'shuffle', kind: 'action', also: 'random surprise shuffle', run: () => { const from = titles.filter((item) => item.large && item.here), item = from[Math.floor(Math.random() * from.length)]; this.go({ world: item.medium, page: 'For You', title: item.id }); this.say('How about this'); } },
    { id: 'party', name: 'Start a party', icon: 'party', kind: 'action', also: 'watch together friends invite', next: () => titles.filter((item) => item.medium === 'watch' && item.large).slice(0, 5).map((item) => ({ ...this.asItem(item), next: () => this.friends((name) => this.play(item, name)) })), run: () => this.say('Party started') },
    { id: 'status', name: 'Status', note: this.status, icon: 'person', kind: 'action', also: 'online away busy hidden', next: () => ['Online', 'Away', 'Busy', 'Hidden'].map((name) => ({ id: `status-${name}`, name, icon: this.status === name ? 'check' : 'person', kind: 'action', run: () => { this.status = name; this.say(name); } })), run: () => { this.status = this.status === 'Online' ? 'Busy' : 'Online'; this.say(this.status); } },
    { id: 'settings', name: 'Settings', icon: 'settings', kind: 'action', also: 'preferences account', run: () => this.say('Settings') },
  ];

  search(text: string): Item[] {
    const query = text.trim();
    if (!query) return [];
    // "play" and a name means what it says.
    const [first, ...rest] = query.toLowerCase().split(/\s+/), verb = verbs[first];
    if (verb && rest.length) {
      const found = rankSearch(titles.map((item) => ({ item, title: item.name })), rest.join(' ')).filter(({ item }) => matches(item.name, rest.join(' '))).slice(0, 5);
      if (found.length) return found.map(({ item }) => { const act = this.actions(item).find((action) => action.id.startsWith(verb)) ?? this.actions(item)[0]; return { ...this.asItem(item), id: act.id, note: act.name, icon: act.icon, next: act.next, run: act.run }; });
    }
    const pool: Item[] = [
      ...worlds.flatMap((world) => this.pages(world.id)), ...this.worlds(), ...this.commands(),
      ...people.map((person): Item => ({ id: `person-${person.name}`, name: person.name, note: person.on, icon: 'person', kind: 'person', next: () => [
        { id: 'profile', name: 'Profile', icon: 'person', kind: 'action', run: () => this.say(person.name) },
        { id: 'invite', name: 'Watch together', icon: 'party', kind: 'action', run: () => this.say(`Asked ${person.name}`) },
      ], run: () => this.say(person.name) })),
      ...titles.map(this.asItem),
    ];
    const label = (item: Item) => ({ item, title: item.name, authors: item.title?.by ? [item.title.by] : [], captionSubtitle: item.also });
    // The page you are in wins over the same page elsewhere.
    return rankSearch(pool.map(label), query).map(({ item }) => item).filter((item) => matches([item.name, item.also, item.title?.by].filter(Boolean).join(' '), query))
      .map((item) => (item.kind === 'page' ? { ...item, note: item.also!.split(' ')[0] } : item)).slice(0, 7);
  }
}
/** Every word has to be there, at the start of a word, or nearly, for a slip of the finger. */
function matches(text: string, query: string) {
  const words = plain(text).split(' ');
  return plain(query).split(' ').every((term) => words.some((word) => word.startsWith(term) || term.length > 3 && near(word.slice(0, term.length + 1), term)));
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
export { universes };

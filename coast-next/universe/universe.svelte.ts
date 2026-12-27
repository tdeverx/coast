// Which universe is open, in which order, and what you have seen of it. Every idea reads this and nothing else.
import { SvelteSet } from 'svelte/reactivity';
import type { CardBadge, Featured } from '../../coastal';
// @ts-expect-error a plain script without types, they are written down here
import { universes as all } from '../../ui-next/explorations/universe/library.mjs';
import { hours, reason, spell } from './lore';

export { hours, reason, spell };
export type Title = { id: string; name: string; kind: 'film' | 'series' | 'special'; out: string; strand: string; part: string; story: number; set: string; weight: 'essential' | 'recommended' | 'optional' | 'skippable'; colours: string[]; touches: string[] };
/** A part of the universe with its own story, like the X-Men films. */
export type Strand = { id: string; name: string; hue: string };
export type Universe = { id: string; name: string; tint: string; /** The main colour of its logo, as it is in the logo's own file. */ colour: string; star: string; story: string; partWord: string; titles: Title[]; strands: Strand[]; parts: [string, string][]; routes: [string, string][]; until: string; unseen: string; plus: string; missing: string };
export const universes = all as unknown as Universe[];
/** The data ends here. */
export const today = '2026-12-24';
export const kindWord = { film: 'Film', series: 'Series', special: 'Special' };
export const day = (date: string, how: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(`${date}T12:00`).toLocaleDateString('en-GB', how);
export const daysTo = (date: string) => Math.round((+new Date(date) - +new Date(today)) / 864e5);
const find = (u: Universe, ref: string) => { const [name, year] = ref.split('@'); return u.titles.find((title) => title.name === name && (!year || title.out.startsWith(year)))!; };
const posters = import.meta.glob('./art/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const tall = (title: Title) => posters[`./art/${title.id}.webp`]!, wide = (title: Title) => posters[`./art/${title.id}-w.webp`]!;
const brands = import.meta.glob('./brand/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
/**
 * The franchise's own logo. This repository is public, so the files are not in it: git leaves `brand/` out, and without them it is a drawn stand-in.
 * The app ships none either. It loads the logo picture of the Jellyfin collection when it is needed, or else the company's from TMDB.
 */
export const logoOf = (u: Universe) => brands[`./brand/${u.id}.svg`] ?? posters[`./art/logo-${u.id}.webp`]!;
/** A stretch of the line that belongs together, like a phase, an era or a decade. */
export type Part = { id: string; name: string; list: Title[] };
/** Another part of the universe that runs into a title, and what is in it by then. */
export type Join = { strand: Strand; list: Title[] };
export type State = 'seen' | 'ready' | 'away' | 'soon';

const many = (u: Universe, refs: string) => (refs ? refs.split(';').map((one) => find(u, one)) : []);
export const short = (title: Title) => day(title.out, { day: 'numeric', month: 'short' });
export const plural = (count: number, one: string, more = `${one}s`) => `${count} ${count === 1 ? one : more}`;
export const longOf = (list: Title[]) => list.reduce((sum, title) => sum + hours(title), 0);

export class Verse {
  seen = new SvelteSet<string>();
  asked = new SvelteSet<string>();
  #away = new Set<string>();
  /** Kept as it is, so a title is the same title everywhere. */
  u = $state.raw<Universe>(universes[0]!);
  /** `release`, `story`, `essential`, or a route as `r0`. */
  order = $state('release');
  /** What the side is about. */
  open = $state.raw<Title>();
  /** What an idea has in front, when that is not simply the next one. */
  at = $state.raw<Title>();
  /** The one part of the universe to look at. */
  strand = $state<string>();
  /** Only what is still to be seen. */
  left = $state(false);
  /** Every part of the universe has a line of its own down the timeline. */
  every = $state(false);
  /** One line or every one, and it stays that way for the next visit. */
  lines(every: boolean) { this.every = every; try { localStorage.setItem('universe-lines', every ? 'every' : 'one'); } catch { /* Nothing is kept there, so it is one line again next time. */ } }
  constructor() {
    try { this.every = localStorage.getItem('universe-lines') === 'every'; } catch { /* One line. */ }
    for (const u of universes) {
      const not = new Set(many(u, u.unseen));
      for (const title of [...u.titles.filter((one) => one.out < u.until && !not.has(one)), ...many(u, u.plus)]) this.seen.add(title.id);
      for (const title of many(u, u.missing)) this.#away.add(title.id);
    }
  }
  go(id: string) {
    this.u = universes.find((one) => one.id === id) ?? this.u;
    this.clear();
    // Star Wars holds together by era, the others as they came out.
    this.order = this.u.id === 'star-wars' ? 'story' : 'release';
  }

  clear() { this.open = this.at = this.strand = undefined; this.left = false; }

  /** Marvel has a main story with others beside it. The other two are all one. */
  main = $derived(this.u.id === 'marvel' ? this.u.strands.slice(0, 1) : this.u.strands);
  routes = $derived(this.u.routes.map(([name], at) => ({ value: `r${at}`, label: name, list: many(this.u, this.u.routes[at]![1]) })));
  orders = $derived([{ value: 'release', label: 'Release' }, { value: 'story', label: 'Story' }, { value: 'essential', label: 'Essential' }]);
  route = $derived(this.routes.find(({ value }) => value === this.order));
  /** The line in the order it is watched. */
  line = $derived.by(() => {
    if (this.route) return this.route.list;
    const main = new Set(this.main.map(({ id }) => id));
    const list = this.u.titles.filter((title) => main.has(title.strand) && (this.order !== 'essential' || title.weight === 'essential'));
    return this.order === 'release' ? list : list.sort((one, other) => one.story - other.story);
  });
  /** In phases or eras where those hold together in this order, and else in decades. */
  parts = $derived.by((): Part[] => {
    if (this.route) return [{ id: this.order, name: this.route.label, list: this.route.list }];
    const by = (name: (title: Title) => string) => {
      const runs: Part[] = [];
      for (const title of this.line) { const called = name(title), last = runs.at(-1); if (last?.name === called) last.list.push(title); else runs.push({ id: called, name: called, list: [title] }); }
      return runs;
    };
    const runs = by(this.partOf);
    if (new Set(runs.map(({ name }) => name)).size === runs.length) return runs;
    return this.order === 'release' ? by((title) => `${title.out.slice(0, 3)}0s`) : [{ id: this.order, name: this.orders.find(({ value }) => value === this.order)!.label, list: this.line }];
  });
  /** The first one you could watch tonight. */
  next = $derived.by(() => {
    const ready = this.line.filter((title) => this.state(title) === 'ready');
    return ready.find(({ weight }) => weight !== 'optional') ?? ready[0] ?? this.line.find((title) => this.state(title) !== 'seen') ?? this.line.at(-1)!;
  });
  /** How many hours of the line come before a title. */
  from = (title: Title) => longOf(this.line.slice(0, this.line.indexOf(title)));
  /** Where you are on the line, in hours: in the middle of the one that is next. */
  place = $derived(this.from(this.next) + hours(this.next) / 2);
  /** What is there on the line. */
  there = (hour: number) => this.line.findLast((title) => this.from(title) <= hour) ?? this.line[0]!;
  chapters = $derived(this.parts.map(({ name, list }) => ({ title: name, at: this.from(list[0]!) })));
  /** What is still to come, the first one first. */
  coming = $derived(this.u.titles.filter(({ out }) => out > today));

  partOf = (title: Title) => this.u.parts.find(([id]) => id === title.part)![1];
  strandOf = (title: Title) => this.u.strands.find(({ id }) => id === title.strand)!;
  state = (title: Title): State => (title.out > today ? 'soon' : this.seen.has(title.id) ? 'seen' : this.#away.has(title.id) ? 'away' : 'ready');
  done = (list: Title[]) => list.filter(({ id }) => this.seen.has(id)).length;
  joins = (title: Title): Join[] => title.touches.map((id) => this.u.strands.find((one) => one.id === id)!).filter((strand) => strand && !this.main.includes(strand))
    .map((strand) => ({ strand, list: this.u.titles.filter((one) => one.strand === strand.id && one.out < title.out) })).filter(({ list }) => list.length);
  /** When it plays in story order, when it came out in any other. */
  when = (title: Title) => (this.order === 'story' ? title.set : title.out.slice(0, 4));
  span = (list: Title[]) => { const [from, to] = [this.when(list[0]!), this.when(list.at(-1)!)]; return from === to ? from : `${from} to ${to}`; };

  toggle = (title: Title) => { if (this.seen.has(title.id)) this.seen.delete(title.id); else this.seen.add(title.id); };
  ask = (title: Title) => { if (this.asked.has(title.id)) this.asked.delete(title.id); else this.asked.add(title.id); };

  /** What a card says about it now. */
  badges = (title: Title): CardBadge[] => {
    const state = this.state(title), asked = this.asked.has(title.id), joined = this.joins(title);
    return [
      ...(state === 'seen' ? [{ id: 'state', label: 'Seen', icon: 'check', bare: true } as const] : []),
      ...(state === 'soon' ? [{ id: 'state', label: short(title), icon: asked ? 'bell' : 'calendar', on: asked } as const] : []),
      ...(state === 'away' ? [{ id: 'state', label: asked ? 'Requested' : 'Not in your library', icon: asked ? 'clock' : 'download', bare: true } as const] : []),
      ...(joined.length ? [{ id: 'joins', label: joined.map(({ strand }) => strand.name).join(', '), icon: 'orbit', bare: true } as const] : []),
    ];
  };
  facts = (title: Title) => [kindWord[title.kind], title.out.slice(0, 4), spell(hours(title)), ...(title.strand === this.main[0]!.id && title.part !== title.strand ? [this.partOf(title)] : [this.strandOf(title).name])];
  featured = (title: Title, more: Partial<Featured> = {}): Featured => ({ id: title.id, name: title.name, art: wide(title), tint: title.colours[0], facts: this.facts(title), story: reason(title), ...more });
}

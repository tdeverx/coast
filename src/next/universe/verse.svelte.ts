// Which universe is open, in which order, and where you are in it.
import { tints } from 'coastal/plain';
import type { StopLine } from 'coastal';
import type { UniverseAnswer, UniverseTitle } from '#lib/universes/model.js';
import { choicesOf, hours, joinsOf, lineOf, mainOf, nextOf, partsOf, stateOf, type Choice, type Join } from './lines';

const linesKey = 'coast-universe-lines', orderKey = (id: string) => `coast-universe-order-${id}`;
const kept = (key: string) => { try { return localStorage.getItem(key) ?? undefined; } catch { return undefined; } };
const keep = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* A browser that keeps nothing starts over each time. */ } };
/** Beside the main one, which is ink. In this order they are easy to tell apart. */
const colours = (['blue', 'amber', 'violet', 'green', 'pink', 'teal', 'orange', 'lavender', 'red'] as const).map((name) => tints[name]).map((colour) => (colour.startsWith('--') ? `var(${colour})` : colour));

export class Verse {
  /** Replaced as a whole when something changed. */
  u = $state.raw<UniverseAnswer>() as UniverseAnswer;
  #order = $state<string>();
  /** Every part of the universe has a line of its own down the page. One line until someone picks this. */
  every = $state(kept(linesKey) === 'every');
  readonly today = new Date().toISOString().slice(0, 10);
  constructor(u: UniverseAnswer) { this.u = u; this.#order = kept(orderKey(u.id)); }

  /** One line or every one, and it stays that way for the next visit. */
  lines(every: boolean) { this.every = every; keep(linesKey, every ? 'every' : 'one'); }
  choose(value: string) { this.#order = value; keep(orderKey(this.u.id), value); }

  readonly choices = $derived(choicesOf(this.u));
  readonly choice = $derived<Choice>(this.choices.find(({ value }) => value === this.#order) ?? this.choices[0]!);
  readonly orders = $derived(this.choices.filter(({ kind }) => kind === 'order'));
  /** A way through that only leads up to one title is said at that title. */
  readonly routes = $derived(this.choices.filter(({ kind }) => kind === 'route'));
  readonly route = $derived(this.choice.kind === 'route');
  readonly main = $derived(mainOf(this.u.strands));
  /** The titles on the one line, in the order they are watched. */
  readonly line = $derived(lineOf(this.choice, this.u.strands));
  readonly #at = $derived(new Map(this.line.map((title, at) => [title, at])));
  readonly #froms = $derived.by(() => { let sum = 0; return this.line.map((title) => { const from = sum; sum += hours([title]); return from; }); });
  readonly length = $derived(hours(this.line));
  readonly parts = $derived(partsOf(this.choice, this.line, this.choices.find(({ type }) => type === 'grouped')));
  readonly next = $derived(nextOf(this.line, this.today)!);
  /** Every one of them is seen. */
  readonly over = $derived(this.line.every(({ seen }) => seen));
  /** Where you are on the line, in hours: in the middle of the one that is next, or at its end. */
  readonly place = $derived(this.over ? this.length : this.from(this.next) + hours([this.next]) / 2);
  readonly chapters = $derived(this.parts.map(({ name, list }) => ({ title: name, at: this.from(list[0]!) })));
  readonly rails = $derived.by((): StopLine[] => { let other = 0; const alone = this.main.length === 1 ? this.main[0]!.id : undefined; return [...this.u.strands].sort((one, two) => Number(this.main.includes(two)) - Number(this.main.includes(one))).map(({ id }) => ({ id, colour: id === alone ? 'var(--ink)' : colours[other++ % colours.length]! })); });

  at = (title: UniverseTitle) => this.#at.get(title) ?? -1;
  has = (title: UniverseTitle) => this.#at.has(title);
  /** How many hours of the line come before a title. */
  from(title: UniverseTitle) { return this.#froms[this.#at.get(title) ?? -1] ?? 0; }
  /** The stretch of the line some of them take. */
  long = (list: readonly UniverseTitle[]) => ({ from: this.from(list[0]!), to: this.from(list.at(-1)!) + hours([list.at(-1)!]) });
  /** What is there on the line. */
  there = (hour: number) => this.line[Math.max(0, this.#froms.findLastIndex((from) => from <= hour))]!;
  after = (title: UniverseTitle) => this.line[this.at(title) + 1];
  state = (title: UniverseTitle) => stateOf(title, this.today);
  seen = (list: readonly UniverseTitle[]) => list.filter(({ seen }) => seen).length;
  strand = (id: string) => this.u.strands.find((one) => one.id === id);
  joins = (title: UniverseTitle): Join[] => (this.route ? [] : joinsOf(title, this.u.routes, this.choices, this.line));
  /** The lines that run into this one. */
  meets = (list: readonly UniverseTitle[]) => [...new Set(list.flatMap((title) => this.joins(title).flatMap(({ list }) => list.map(({ strand }) => strand)).filter((id) => id !== title.strand)))];
}

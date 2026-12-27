// One visit to For You: which rows it has, what is in each, and what comes after them. It never ends as long as there is anything to show. No looks in here.
import { api } from '#lib/ui/client.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { RowPlan } from '#lib/recommendations/your-rows.js';
import { Row } from '../rows.svelte';
import { Asks } from './asks';
import { ENOUGH, endings, type Choice, type Filled } from './cards';
import { keyOf, makes, onward, spread, type Fixed, type Own, type Spread } from './spread';

const isFixed = (one: Spread): one is Fixed => one.row === 'new' || one.row === 'across' || one.row === 'friends' || one.row === 'worth';

/** A row and what is in it. It outlives what draws it, so a row that was scrolled away and comes back is as it was. */
export class Line {
  readonly ends = endings();
  readonly chooses: boolean;
  readonly #first: Choice;
  /** What was chosen in its title: how many stars, until when, or which network or studio. */
  choice = $state<Choice>('');
  filled = $state.raw<Filled | 'none' | 'failed'>();
  /** What each choice holds, once it was looked at. */
  #given: Record<string, Filled> = {};
  #chosen = false;
  constructor(readonly key: string, readonly own: Own, private asks: Asks, readonly rated: number[], private round = 0, /** What stands further up, for a row that should have something new. */ private seen?: Set<string>, readonly large = false) {
    this.chooses = own.row === 'stars' || own.row === 'in-time' || makes(own);
    this.choice = this.#first = own.row === 'stars' ? rated[0] ?? 5 : own.row === 'in-time' ? this.ends.first : '';
  }
  get all() { return typeof this.filled === 'object' ? this.filled : undefined; }
  choose(which: Choice) { this.choice = which; if (which !== this.#first) this.#chosen = true; void this.load(); }
  async load() {
    const which = this.choice;
    if (this.#given[which]) { this.filled = this.#given[which]; return; }
    this.filled = undefined;
    try {
      let answer = await this.asks.fill(this.own, which, this.round);
      if (answer && this.seen && !answer.piles && !answer.next) { const cards = answer.cards.filter(({ title }) => !this.seen!.has(title.id)); answer = cards.length < ENOUGH ? undefined : { ...answer, cards }; }
      if (answer && this.chooses) this.#given[which] = answer;
      if (which !== this.choice) return;
      // Nothing for what it begins with is no row. Once someone chose, it says so.
      this.filled = answer && (this.#chosen || !this.chooses || answer.cards.length || answer.piles?.length) ? answer : 'none';
    } catch { if (which === this.choice) this.filled = 'failed'; }
  }
}
export type Item = { key: string; one: Fixed; line?: undefined } | { key: string; one: Own; line: Line };

/** by hand: how many rows are asked for at once, which of those further down is a larger one, and how long someone can be away and find the page as it was */
const AT_ONCE = 4, LARGE = 6, KEPT = 30 * 60000;

export class Visit {
  readonly seed = Math.random().toString(36).slice(2);
  readonly fresh = new Row<{ items: ShelfItem[] }>();
  readonly friends = new Row<{ items: ShelfItem[] }>();
  /** How high each row was, so the page is as long as it was for whoever comes back. */
  readonly heights = new Map<string, number>();
  readonly asks: Asks;
  plan = $state.raw<RowPlan>();
  planned = $state(false);
  /** There is nothing more, or nothing answers. */
  over = $state(false);
  #items = $state.raw<Item[]>([]);
  items = $derived(this.#items.filter(({ line }) => line?.filled !== 'none'));
  left = Date.now();
  #gone = new AbortController();
  #next: Spread[] = [];
  #round = $state(-1);
  #found = 0;
  #after = 0;
  #busy = $state(false);
  /** More rows are on their way to its end. */
  coming = $derived(this.#busy && this.#round >= 0);
  #again = false;
  #seen = new Set<string>();
  /** Rows that did not answer. They are not asked for again further down. */
  #broken = new Set<string>();
  constructor(readonly who: string, personal: boolean) { this.asks = new Asks(this.seed, this.#gone.signal, personal); }

  async start() {
    await this.#ask();
    this.#next = spread(this.plan);
    this.planned = true;
    void this.more();
  }
  #ask = () => api<RowPlan>('for-you/plan', undefined, 'GET', { signal: this.#gone.signal }).then((plan) => { this.plan = plan; }, () => {});
  /** Something was watched, rated or kept. What is new in what someone likes comes next, and what is there already stays. */
  async learn() {
    if (!this.planned) return;
    const had = new Set(this.plan?.seeds.map(({ item }) => item.id));
    await this.#ask();
    this.#next.unshift(...(this.plan?.seeds ?? []).filter(({ item }) => !had.has(item.id)).slice(0, 2).map((seed) => ({ row: 'like' as const, seed })));
  }
  /** The end of the page is near. */
  async more() {
    if (this.#busy) { this.#again = true; return; }
    if (this.over || !this.planned) return;
    this.#busy = true;
    try {
      do { this.#again = false; await this.#batch(); } while (this.#again && !this.over);
    } finally { this.#busy = false; }
  }
  async #batch() {
    const lines: Line[] = [], items: Item[] = [], had = new Set(this.#items.map(({ key }) => key));
    while (lines.length < AT_ONCE) {
      if (!this.#next.length) {
        // A whole round without anything to show: the next would have nothing either.
        if (lines.length) break;
        if (this.#round > 0 && !this.#found) { this.over = true; break; }
        this.#round += 1; this.#found = 0;
        if (this.#round) this.#seen.clear();
        const said = await this.asks.onward(this.#round).catch(() => []);
        this.#next = onward(this.plan, said, this.#round);
        if (!this.#next.length) { this.over = true; break; }
      }
      const one = this.#next.shift()!, round = Math.max(0, this.#round), key = this.#round > 0 ? `${keyOf(one)} ${round}` : keyOf(one);
      if (had.has(key) || this.#broken.has(keyOf(one))) continue;
      had.add(key);
      if (isFixed(one)) { items.push({ key, one }); continue; }
      const down = this.#round >= 0, line = new Line(key, one, this.asks, this.plan?.stars ?? [], round, down ? this.#seen : undefined, down && ++this.#after % LARGE === 0);
      lines.push(line); items.push({ key, one, line });
    }
    if (!items.length) return;
    // The first ones stand there while they are on their way. Further down only what has something comes, so nothing goes again.
    const down = this.#round >= 0;
    if (!down) this.#items = [...this.#items, ...items];
    // One after the other further down, so that none has what the one above it has.
    if (this.#round < 0) await Promise.all(lines.map((line) => line.load()));
    else for (const line of lines) { await line.load(); this.#keep(line); }
    if (this.#round < 0) for (const line of lines) this.#keep(line);
    const failed = lines.filter(({ filled }) => filled === 'failed');
    // Nothing answers any more: each of them says so and can be asked again. With only one or two, nobody misses what is not there yet.
    if (failed.length === AT_ONCE) this.over = true;
    else if (this.#round >= 0) for (const line of failed) { this.#broken.add(keyOf(line.own)); line.filled = 'none'; }
    if (down) this.#items = [...this.#items, ...items.filter(({ line }) => line?.filled !== 'none')];
    if (lines.length && lines.every(({ filled }) => filled === 'none')) this.#again = true;
  }
  #keep({ filled }: Line) {
    if (typeof filled !== 'object') return;
    this.#found += 1;
    for (const { title } of filled.cards) this.#seen.add(title.id);
  }
  /** One that did not load, once more. If it does, so may what comes after it. */
  async retry(line: Line) {
    await line.load();
    if (line.filled !== 'failed' && this.over) { this.over = false; void this.more(); }
  }
  stop() { this.#gone.abort(); this.fresh.stop(); this.friends.stop(); }
}

let last: Visit | undefined;
/** The visit someone was just on, or a new one. */
export function visitOf(who: string, personal: boolean): Visit {
  if (last && last.who === who && Date.now() - last.left < KEPT) return last;
  last?.stop();
  last = new Visit(who, personal);
  void last.start();
  return last;
}

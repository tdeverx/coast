// One visit to a page of rows: which it has, what is in each, and what comes after them. For You never ends as long as there is anything to show, and another page can have a few about one kind. No looks in here.
import { api } from '#lib/ui/client.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { RowPlan } from '#lib/recommendations/your-rows.js';
import { traitsOf } from '#lib/social/taste-said.js';
import { Row } from '../rows.svelte';
import { suggests, taste } from '../taste/taste.svelte';
import { Asks } from './asks';
import { MANY, doingsOf, endings, type Choice, type Filled } from './cards';
import { isOf } from '../narrow';
import { aboutOf, fixedFor, keyOf, mediumOf, onward, soon, spread, type Fixed, type Kind, type Own, type Spread } from './spread';

export const isFixed = (one: Spread): one is Fixed => one.row === 'new' || one.row === 'across' || one.row === 'friends' || one.row === 'worth';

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
  constructor(readonly key: string, readonly own: Own, private asks: Asks, readonly rated: number[], private round = 0, /** What stands further up, for a row that should have something new. */ private seen?: Set<string>, readonly large = false, /** What stands further up by now, for a row that begins with what does not. */ private above?: Set<string>) {
    this.chooses = own.row === 'stars' || own.row === 'in-time';
    this.choice = this.#first = own.row === 'stars' ? rated[0] ?? 5 : own.row === 'in-time' ? this.ends.first : '';
  }
  get all() { return typeof this.filled === 'object' ? this.filled : undefined; }
  choose(which: Choice) { this.choice = which; if (which !== this.#first) this.#chosen = true; void this.load(); }
  #fresh(answer: Filled): Filled {
    const old = ({ title }: Filled['cards'][number]) => !!this.above?.has(title.id);
    return this.above ? { ...answer, cards: [...answer.cards.filter((one) => !old(one)), ...answer.cards.filter(old)].slice(0, MANY) } : answer;
  }
  /** Asked for once more, without taking away what is there. */
  async again() { try { const answer = await this.asks.fill(this.own, this.choice, this.round); this.filled = answer ? this.#fresh(answer) : 'none'; } catch { /* What was there stays. */ } }
  /** It is about something they don't like after all. */
  drop() { this.filled = 'none'; }
  #asked?: Promise<Filled | undefined>;
  /** Only asks. What comes back is kept until the row is filled with it. */
  ask = () => (this.#asked ??= this.asks.fill(this.own, this.choice, this.round));
  async load() {
    const which = this.choice;
    if (this.#given[which]) { this.filled = this.#given[which]; return; }
    this.filled = undefined;
    try {
      const asked = this.ask();
      this.#asked = undefined;
      let answer = await asked;
      if (answer && this.seen && !answer.piles && !answer.next) { const cards = answer.cards.filter(({ title }) => !this.seen!.has(title.id)); answer = cards.length < this.asks.minimum || (this.own.row === 'mixed' && doingsOf(cards).length < 2) ? undefined : { ...answer, cards }; }
      if (answer && this.above) { this.above = new Set(this.above); answer = this.#fresh(answer); }
      if (answer && this.chooses) this.#given[which] = answer;
      if (which !== this.choice) return;
      // Nothing for what it begins with is no row. Once someone chose, it says so.
      this.filled = answer && (this.#chosen || !this.chooses || answer.cards.length || answer.piles?.length) ? answer : 'none';
    } catch { if (which === this.choice) this.filled = 'failed'; }
  }
}
/** A row that is only about something they said they don't like. */
const unwanted = (own: Own) => !('general' in own && own.general) && 'genre' in own && !!own.genre && traitsOf({ genres: [own.genre], manual: true }).some((trait) => (taste.how(trait) ?? 0) < 0);
export type Item = { key: string; one: Fixed; line?: undefined } | { key: string; one: Own; line: Line };

/** What a page of rows is about. Without anything it is all there is, and never ends. */
export type About = { /** In a catalogue even one matching title counts. */ minimum?: number; /** Only this. */ kind?: Kind; /** Not this one: the rows stand on its own page. */ but?: string; /** No more than this many rows. */ many?: number; /** These rows first, and then right on to those about its kind, once through and without the ones a page of its own begins with. */ first?: Own[]; /** Not made for whoever looks: the server isn't asked for a plan of theirs. */ plain?: boolean; /** It waits for `begin`. */ later?: boolean; /** Without these: they stand further up on the same page. */ leaves?: ReadonlySet<Spread['row']>; /** Only what is not out yet. That is not endless, so it goes through it once. */ ahead?: boolean; /** These rows and no others, in this order. */ own?: Own[]; /** These rows, made from what the server says someone has, and then no more. Each is asked for as it comes near. */ rows?: (plan: RowPlan | undefined) => Own[]; /** What comes after those, where that has to be asked for. They are filled one after the other. */ then?: () => Promise<Own[]> };
/** by hand: how many rows are asked for at once, which of those further down is a larger one, after how many others a row may come again, and how long someone can be away and find the page as it was */
const AT_ONCE = 4, LARGE = 6, APART = 8, KEPT = 30 * 60000;
/** by hand: how many pages of rows are held on to. Every title has some under it, and nobody goes back through all of those */
const HELD = 12;

/** by hand: how long the same plan does for another page */
const FRESH = 5 * 60000;
let plans: { who: string; at: number; plan?: Promise<RowPlan> } = { who: '', at: 0 };

export class Visit {
  readonly seed = Math.random().toString(36).slice(2);
  /** What Coast picks for someone out of everything there is, each kind on its own. Movies and shows are asked for together where a page has both. */
  readonly fresh = Object.fromEntries((['screen', 'movie', 'show', 'album', 'book', 'comic', 'game'] as const).map((of) => [of, new Row<{ items: ShelfItem[] }>()])) as Record<Kind | 'screen', Row<{ items: ShelfItem[] }>>;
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
  /** Rows about something else than what someone wants to see now. They come back once that is over. */
  #aside: Spread[] = [];
  #only: Kind | '' = '';
  #broke = false;
  #round = $state(-1);
  #found = 0;
  #after = 0;
  #busy = $state(false);
  /** More rows are on their way to its end. */
  coming = $derived(this.#busy && this.#round >= 0);
  #again = false;
  #seen = new Set<string>();
  /** What comes after its own rows was asked for. */
  #then = false;
  /** The rows right above the end. */
  #lately: string[] = [];
  #shown = 0;
  /** Rows that did not answer. They are not asked for again further down. */
  #broken = new Set<string>();
  constructor(readonly who: string, personal: boolean, readonly about: About = {}) { this.asks = new Asks(this.seed, this.#gone.signal, personal, about.minimum); }

  /** Whether anything was asked for yet. */
  begun = $state(false);
  begin() { if (this.begun) return; this.begun = true; void this.start(); }

  async start() {
    if (this.about.own) return this.#own(this.about.own);
    if (!this.about.plain) await this.#ask(true);
    const { kind, ahead } = this.about, first: Spread[] = this.about.rows ? this.about.rows(this.plan) : ahead ? [{ row: 'releases', kind: 'movie' }, { row: 'releases', kind: 'show' }] : spread(this.plan);
    // The rows that are only about movies and shows are on the page of either.
    this.#next = this.about.first ? [...this.about.first] : kind ? first.filter((one) => (isFixed(one) ? fixedFor(one, kind) : this.#fits(one, kind))) : first;
    this.planned = true;
    void this.more();
  }
  /** `soon`: one that was asked for just now will do, as every page of rows begins with it. */
  #ask = (soon = false) => {
    if (!soon || plans.who !== this.who || Date.now() - plans.at >= FRESH) { const plan = api<RowPlan>('for-you/plan', undefined, 'GET'); plans = { who: this.who, at: Date.now(), plan }; plan.catch(() => { plans.at = 0; }); }
    return plans.plan!.then((plan) => { this.plan = plan; }, () => {});
  };
  /** Each is only there with something in it, and one that does not answer is not missed. */
  async #own(own: Own[]) {
    const lines = own.map((one) => new Line(keyOf(one), one, this.asks, []));
    await Promise.all(lines.map((line) => line.load()));
    for (const line of lines) if (line.filled === 'failed') line.filled = 'none';
    this.#items = lines.map((line) => ({ key: line.key, one: line.own, line }));
    this.planned = this.over = true;
  }
  #known?: string;
  /** What is in its own rows as it is now, once `revision` is another. What is there stays until then. */
  async refresh(revision: string) {
    const first = this.#known === undefined;
    if (revision === this.#known) return;
    this.#known = revision;
    if (first) return;
    this.asks.forget();
    await Promise.all(this.#items.map(({ line }) => line?.again()));
  }
  #tasted?: number;
  /** Someone said something about their taste, so what Coast picked for them is picked again, from the top down. `revision`: how often they did. */
  async taste(revision: number) {
    const had = this.#tasted ?? revision;
    this.#tasted = revision;
    if (had === revision) return;
    this.asks.forget();
    const lines = this.#items.flatMap(({ line }) => (line && suggests.has(line.own.row) && typeof line.filled === 'object' ? [line] : []));
    for (let from = 0; from < lines.length && this.#tasted === revision && !this.#gone.signal.aborted; from += AT_ONCE) await Promise.all(lines.slice(from, from + AT_ONCE).map((line) => (unwanted(line.own) ? line.drop() : line.again())));
  }
  /** Something was watched, rated or kept. What is new in what someone likes comes next, and what is there already stays. */
  async learn() {
    if (!this.planned) return;
    const had = new Set(this.plan?.seeds.map(({ item }) => item.id));
    await this.#ask();
    this.#next.unshift(...(this.plan?.seeds ?? []).filter(({ item }) => !had.has(item.id)).slice(0, 2).map((seed) => ({ row: 'like' as const, seed })));
  }
  #fits = (one: Spread, kind: Kind) => one.row !== 'mixed' && aboutOf(one).includes(kind);
  /** Only rows about this from now on, or all of them again. What is there already stays, and the page shows what fits of it. */
  only(kind: Kind | '') {
    if (kind === this.#only) return;
    this.#only = kind; this.#next.unshift(...this.#aside.splice(0));
    if (!this.#broke) this.over = false;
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
  get #left() { return (this.about.many ?? Infinity) - this.#shown; }
  async #batch() {
    const lines: Line[] = [], items: Item[] = [], had = new Set(this.#items.map(({ key }) => key));
    while (lines.length < Math.min(AT_ONCE, this.#left)) {
      if (!this.#next.length) {
        // A whole round without anything to show: the next would have nothing either.
        if (lines.length || items.length) break;
        if (this.about.then && !this.#then) {
          this.#then = true;
          this.#next = await this.about.then();
          if (this.#next.length) continue;
        }
        if (this.about.rows) { this.over = true; break; }
        if ((this.#round > 0 && !this.#found) || ((this.about.ahead || this.about.first) && this.#round >= 0)) { this.over = true; break; }
        this.#round += 1; this.#found = 0;
        if (this.#round) this.#seen.clear();
        const said = await this.asks.onward(this.#round, this.about.kind ? [mediumOf(this.about.kind)] : (this.plan?.media ?? [{ medium: 'screen' as const }]).map(({ medium }) => medium));
        this.#next = this.about.ahead ? soon(this.plan, said) : onward(this.plan, said, this.#round);
        if (!this.#next.length) { this.over = true; break; }
      }
      // One that was there only just now waits until others were, as long as there are any.
      const one = this.#next.splice(Math.max(0, this.#next.findIndex((next) => !this.#lately.includes(keyOf(next)))), 1)[0]!;
      if (this.about.leaves?.has(one.row)) continue;
      if (this.about.kind && !isFixed(one) && !this.#fits(one, this.about.kind)) continue;
      if (this.#only && !isFixed(one) && !this.#fits(one, this.#only)) { this.#aside.push(one); continue; }
      const round = Math.max(0, this.#round), key = this.#round > 0 ? `${keyOf(one)} ${round}` : keyOf(one);
      // It stands further up in other words.
      if (one.row === 'like' && had.has(keyOf({ ...one, row: 'because' })) && round === 0) continue;
      if (had.has(key) || this.#broken.has(keyOf(one))) continue;
      had.add(key);
      if (isFixed(one)) { items.push({ key, one }); continue; }
      const down = this.#round >= 0, line = new Line(key, one, this.asks, this.plan?.stars ?? [], round, down ? this.#seen : undefined, down && ++this.#after % LARGE === 0 && aboutOf(one).every((kind) => kind === 'movie' || kind === 'show'), 'fresh' in one && one.fresh ? this.#seen : undefined);
      lines.push(line); items.push({ key, one, line });
    }
    if (!items.length) return;
    // The first ones stand there while they are on their way. Further down only what has something comes, so nothing goes again.
    const down = this.#round >= 0;
    if (!down) this.#items = [...this.#items, ...items];
    // One after the other further down, so that none has what the one above it has.
    if (this.#round < 0 && !this.#then) await Promise.all(lines.map((line) => line.load()));
    else {
      // They are asked for together all the same: what two of them ask for goes out once, and nobody waits for each in turn.
      await Promise.allSettled(lines.map((line) => line.ask()));
      for (const line of lines) { await line.load(); this.#keep(line); }
    }
    if (this.#round < 0 && !this.#then) for (const line of lines) this.#keep(line);
    const failed = lines.filter(({ filled }) => filled === 'failed');
    // Nothing answers any more: each of them says so and can be asked again. With only one or two, nobody misses what is not there yet.
    if (failed.length === AT_ONCE) this.over = this.#broke = true;
    else if (this.#round >= 0) for (const line of failed) { this.#broken.add(keyOf(line.own)); line.filled = 'none'; }
    if (down) this.#items = [...this.#items, ...items.filter(({ line }) => line?.filled !== 'none')];
    if (lines.length && lines.every(({ filled }) => filled === 'none')) this.#again = true;
    if (this.#left <= 0) this.over = true;
  }
  #keep(line: Line) {
    const { filled } = line, { kind } = this.about;
    if (typeof filled !== 'object') return;
    // Books and comics come together from the server. On the page of one of them the other does not make a row.
    if (kind && !filled.piles && filled.cards.filter(({ title }) => isOf(title.kind, kind)).length < this.asks.minimum) { line.filled = 'none'; return; }
    this.#shown += 1; this.#lately = [...this.#lately, keyOf(line.own)].slice(-APART);
    this.#found += 1;
    for (const { title } of filled.cards) this.#seen.add(title.id);
  }
  /** One that did not load, once more. If it does, so may what comes after it. */
  async retry(line: Line) {
    await line.load();
    if (line.filled !== 'failed' && this.over) { this.over = this.#broke = false; void this.more(); }
  }
  stop() { this.#gone.abort(); for (const row of Object.values(this.fresh)) row.stop(); this.friends.stop(); }
}

const visits = new Map<string, Visit>();
/** Whether someone was just on it, so its rows are still there. */
export const visited = (who: string, page: string) => { const had = visits.get(page); return !!had && had.who === who && Date.now() - had.left < KEPT; };
/** The visit someone was just on, or a new one. `page`: which page of rows, since each has its own. */
export function visitOf(who: string, personal: boolean, page = 'for-you', about?: About): Visit {
  for (const [id, one] of visits) if (one.who !== who || Date.now() - one.left >= KEPT) { one.stop(); visits.delete(id); }
  const had = visits.get(page);
  if (had) return had;
  if (visits.size >= HELD) { const [id, one] = [...visits].reduce((last, next) => (next[1].left < last[1].left ? next : last)); one.stop(); visits.delete(id); }
  const visit = new Visit(who, personal, about);
  visits.set(page, visit);
  if (!about?.later) visit.begin();
  return visit;
}

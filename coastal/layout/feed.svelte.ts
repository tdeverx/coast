import { flushSync, tick, untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import type { ChatLine } from '../elements/chat';
import type { Link } from '../materials/linked.svelte';
import { resized } from '../materials/resized';

/** How many are in sight at once, open and at rest, and how many seconds one stays at rest. Of several that came at once, each leaves so many ms after the one before. */
export const MOST = 10, FEW = 5, STAYS = 6, APART = 200;

/** Made while it is still one with the pill, out of it one step later, and gone once it is out at the top: it `rises` there. What nobody came to say flows back instead. */
export type Row = { line: ChatLine; out: boolean; up: boolean; still: boolean; rises: boolean };

/** What is still being written is not said yet, so it is neither old nor news. */
const saidOf = (all: ChatLine[]) => new Set(all.filter(({ writing }) => !writing).map(({ id }) => id));

type Of = {
  /** Everything said, the newest last. */
  lines: () => ChatLine[];
  /** There is a line to write in, so all of it can be scrolled back to. */
  open: () => boolean;
  /** Someone is at what is said, with the pointer or with an answer, and which one is being answered. */
  over: () => boolean;
  about: () => string | undefined;
  /** How many pieces of glass there may be. */
  many: () => number;
  link: Link;
};

/**
 * What is said in a `Chat`: which of it is in sight, how long it stays, how far someone has scrolled back, and where each line stands.
 * The `Chat` draws it and owns the pill it comes out of. Make it while the `Chat` is made, since it watches what is said from then on.
 */
export class Feed {
  #of: Of;
  // What has been said for long enough at rest, or was there from the start. Open, all of it counts as seen.
  old = $state.raw(new Set<string>());
  lingers = $state.raw(new Set<string>());
  unseen = $state(0);
  #since = new Map<string, number>();
  #known: Set<string>;
  /** From now on they are there for their whole time, and the oldest leaves first. */
  stay = (ids: string[], from = performance.now()) => ids.forEach((id, i) => this.#since.set(id, from + i * APART));
  fresh = $derived.by(() => this.#of.lines().filter(({ id }) => !this.old.has(id)));

  /** How high a line and the space under it are, also of one that is not there now. */
  highs = $state.raw<Record<string, number>>({});
  measure = (id: string): Attachment<HTMLElement> => (node) => resized(() => {
    const high = node.offsetHeight, had = this.highOf(id);
    if (this.highs[id] === high) return;
    this.highs = { ...this.highs, [id]: high };
    // One that comes up from below was only a guess until now. What stands over it stays where it is.
    if (this.back && !this.#stood.known.has(id) && this.rows.at(-1)?.line.id === id) this.back += high - had;
    this.#stood.known.add(id);
  }, node);
  /** Until it has been there, it counts as one line of words. */
  #single = $derived(Math.min(...Object.values(this.highs)));
  highOf = (id: string) => this.highs[id] ?? (Number.isFinite(this.#single) ? this.#single : 0);

  /** How high what is said can go, and how much of that is the way out at the top. */
  room = $state({ high: Infinity, last: 1 });
  reach: Attachment<HTMLElement> = (node) => resized(() => { this.room = { high: node.offsetHeight, last: (node.firstElementChild as HTMLElement).offsetHeight }; }, node);

  /** How far someone has scrolled back, in px from the newest. */
  back = $state(0);
  scroller = $state<HTMLElement>();
  /** Where every line stands over the newest one, and which have been measured. */
  #stood = { under: new Map<string, number>(), known: new Set<string>() };
  #unders = $derived.by(() => { const lines = this.#of.lines(), all = new Map<string, number>(); let sum = 0; for (let i = lines.length - 1; i >= 0; i--) { const { id } = lines[i]!; all.set(id, sum); sum += this.highOf(id); } return { all, sum }; });
  // The oldest one still comes down clear of the way out.
  most = $derived.by(() => (this.#of.open() ? Math.max(0, this.#unders.sum - (this.room.high - this.room.last)) : 0));
  // The scroller only says how far. Everything stands where `back` puts it, so words and glass are never apart.
  #put = 0;
  scrolls = () => {
    const scroller = this.scroller!;
    // Where it was put, or as near to that as it got since: that is no hand.
    if (Math.abs(scroller.scrollTop - Math.min(this.#put, scroller.scrollHeight - scroller.clientHeight)) <= 1) return;
    const to = Math.min(this.most, Math.max(0, this.most - scroller.scrollTop));
    if (!this.#of.open() || Math.abs(to - this.back) < 1 && to) return;
    flushSync(() => { this.back = to; });
    this.#of.link.run(() => false);
  };
  /** What there is to see, and how far the lowest of it has gone down into the pill. It is in it by halfway, so no words lie over the line. */
  sight = $derived.by(() => {
    const lines = this.#of.lines(), many = this.#of.many();
    if (!this.#of.open()) return { lines: this.fresh.filter(({ id }, i) => i >= this.fresh.length - FEW || this.lingers.has(id)).slice(-many), sunk: 0, lowest: 0 };
    const seen: ChatLine[] = [];
    let sunk = 0, lowest = 0;
    for (let i = lines.length - 1; i >= 0 && seen.length < many + Number(this.back > 0); i--) {
      const line = lines[i]!, under = this.#unders.all.get(line.id)! - this.back, high = this.highOf(line.id);
      if (under >= this.room.high) break;
      if (under + high <= 0 && this.back) continue;
      if (!seen.length) { sunk = Math.max(0, -under); lowest = high ? Math.min(1, 2 * sunk / high) : 0; }
      seen.unshift(line);
    }
    return { lines: seen, sunk, lowest };
  });
  wanted = $derived(this.sight.lines);
  said = $state<HTMLElement>();

  rows = $state.raw<Row[]>([]);
  #was = 0;
  joined = (id: string) => { this.rows = this.rows.filter(({ line, out }) => out || line.id !== id); };
  risen = (id: string) => { if (this.rows.some(({ line, rises }) => rises && line.id === id)) this.rows = this.rows.filter(({ line }) => line.id !== id); };
  /** Only one that does not stand yet: a row that already does would be written again, and with no motion that never ends. */
  stands = (id: string) => { if (this.rows.some((row) => row.line.id === id && row.up && !row.still)) this.rows = this.rows.map((row) => (row.line.id === id && row.up ? { ...row, still: true } : row)); };
  /** Something stands on its way out, or goes there. */
  tall = $derived(this.rows.some(({ rises }) => rises) || this.rows.reduce((sum, { line }) => sum + (this.highs[line.id] ?? 0), 0) - this.sight.sunk > this.room.high - this.room.last);

  /** What was in sight stays as long as anything that is said, when someone sends a line of their own. */
  sent() {
    const seen = (this.back ? this.#of.lines().slice(-FEW) : this.wanted).map(({ id }) => id);
    this.lingers = new Set(seen);
    this.stay(seen);
    this.old = new Set([...this.old].filter((id) => !this.lingers.has(id)));
  }

  constructor(of: Of) {
    this.#of = of;
    this.old = saidOf(untrack(of.lines));
    this.#known = saidOf(untrack(of.lines));
    $effect.pre(() => {
      const lines = of.lines(), news = lines.filter(({ id, writing }) => !writing && !this.#known.has(id)), here = of.open();
      untrack(() => {
        for (const { id, from } of news) { this.#known.add(id); this.stay([id], Math.max(performance.now(), Math.max(0, ...this.#since.values()) + APART)); if (from && !here) this.unseen += 1; }
        if (here) { this.unseen = 0; if (this.fresh.length) this.old = saidOf(lines); }
      });
    });
    $effect(() => {
      if (of.open() || of.over() || of.about()) return;
      const waits = this.fresh.filter(({ writing }) => !writing).map(({ id }) => setTimeout(() => { this.old = new Set([...this.old, id]); }, Math.max(0, STAYS * 1000 - (performance.now() - (this.#since.get(id) ?? 0)))));
      // Let go by the pointer, they are there for their whole time again.
      return () => { waits.forEach(clearTimeout); if (of.over() || of.about()) this.stay(this.fresh.map(({ id }) => id)); };
    });
    // What comes in or changes below does not move what someone is reading.
    $effect.pre(() => {
      const now = this.#unders.all;
      untrack(() => {
        const held = this.back ? this.rows.findLast(({ line, out }) => out && now.has(line.id) && (this.#stood.under.get(line.id) ?? 0) >= this.back)?.line.id : undefined;
        if (held && of.open()) this.back = Math.max(0, this.back + now.get(held)! - this.#stood.under.get(held)!);
        this.#stood.under = now;
      });
    });
    $effect.pre(() => { if (!of.open()) this.back = 0; else if (this.back > this.most) this.back = this.most; });
    // One that is answered comes down clear of the way out.
    $effect.pre(() => { const id = of.about(), top = id && of.open() ? (this.#unders.all.get(id) ?? 0) + this.highOf(id) - (this.room.high - this.room.last) : 0; untrack(() => { if (top > this.back) this.back = Math.min(top, this.most); }); });
    $effect(() => { const top = this.most - this.back, scroller = this.scroller; this.#put = top; if (scroller && Math.abs(scroller.scrollTop - top) > 1) scroller.scrollTo({ top, behavior: 'instant' }); });
    // Before anything else hears of it, so whoever flows into the pill knows how far that is.
    $effect.pre(() => { this.said?.style.setProperty('--down', `${this.sight.sunk.toFixed(2)}px`); this.scroller?.style.setProperty('--length', `${this.most}px`); });
    $effect.pre(() => {
      const now = this.wanted, all = of.lines(), at = this.back;
      untrack(() => {
        const open = of.open(), many = of.many();
        // Scrolled in or out of sight, it is simply there or not.
        const scrolled = open && at !== this.#was && (at > 0 || this.#was > 0);
        this.#was = at;
        const ids = new Set(now.map(({ id }) => id)), place = new Map(all.map((line, i) => [line.id, i]));
        let rows = this.rows;
        // Someone thought better of it: that one flows back from where it stands.
        rows.forEach(({ line }, i) => { if (!place.has(line.id)) place.set(line.id, i ? place.get(rows[i - 1]!.line.id)! + 0.5 : -1); });
        const kept = rows.filter(({ line }) => !scrolled || ids.has(line.id)).map((row) => ({ ...row, line: all[place.get(row.line.id) ?? -1] ?? row.line, out: row.out && (ids.has(row.line.id) || !row.line.writing), rises: row.out && !ids.has(row.line.id) && !row.line.writing }));
        const added = now.filter(({ id }) => !rows.some(({ line }) => line.id === id)).map((line) => ({ line, out: scrolled, up: scrolled, still: scrolled, rises: false }));
        rows = [...kept, ...added].sort((a, b) => (place.get(a.line.id) ?? -1) - (place.get(b.line.id) ?? -1));
        // Whatever would be one piece of glass too many is the oldest, which is out of sight by now.
        while (rows.length > many + 1 && rows.some(({ line }) => !ids.has(line.id))) { const oldest = rows.find(({ line }) => !ids.has(line.id)); rows = rows.filter((row) => row !== oldest); }
        this.rows = rows;
        if (now.length) void tick().then(() => {
          const ids = new Set(this.wanted.map(({ id }) => id));
          if (this.rows.some((row) => !row.out && ids.has(row.line.id))) this.rows = this.rows.map((row) => (ids.has(row.line.id) ? { ...row, out: true, up: true } : row));
        });
      });
    });
  }
}

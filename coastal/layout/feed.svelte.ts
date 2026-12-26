import { flushSync, tick, untrack } from 'svelte';
import { lasts, waits } from '../tokens/hands';
import type { Attachment } from 'svelte/attachments';
import type { ChatLine } from '../elements/chat';
import type { Link } from '../materials/linked.svelte';
import { resized } from '../materials/resized';
import { held, stack, togo, type Stack } from './hold';

/** How many are in sight at once, open and at rest. by hand: as many as the glass can draw, and a handful at rest. */
export const MOST = 10, FEW = 5;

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
  /** The one that keeps its place: the one that is answered, or that a finger is on right now. */
  holds: () => string | undefined;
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
  // What has been there for its whole time, open or not, or was there from the start.
  old = $state.raw(new Set<string>());
  lingers = $state.raw(new Set<string>());
  unseen = $state(0);
  #since = new Map<string, number>();
  #known: Set<string>;
  /** From now on they are there for their whole time, and the oldest leaves first. */
  stay = (ids: string[], from = performance.now()) => ids.forEach((id, i) => this.#since.set(id, from + i * waits.follows));
  /** How much of its time is left, in ms. */
  #left = (id: string) => Math.max(0, lasts.read * 1000 - (performance.now() - (this.#since.get(id) ?? 0)));
  fresh = $derived.by(() => this.#of.lines().filter(({ id }) => !this.old.has(id)));

  /** How high a line and the space under it are, also of one that is not there now. */
  highs = $state.raw<Record<string, number>>({});
  /** How high one was when it was answered. What there is to pick from is lower than most words, and nothing moves for that. */
  #kept = $state.raw<Record<string, number>>({});
  #nodes = new Map<string, HTMLElement>();
  measure = (id: string): Attachment<HTMLElement> => (node) => {
    this.#nodes.set(id, node);
    $effect(() => { const kept = this.#kept[id]; node.style.minHeight = kept === undefined ? '' : `${kept}px`; });
    const stop = resized(() => {
      const kept = this.#kept[id], glass = node.firstElementChild as HTMLElement;
      // Its words are back and stand as high as before. by hand: a px, for what is rounded
      if (kept !== undefined && this.#of.holds() !== id && glass.offsetHeight + parseFloat(getComputedStyle(node).paddingBottom) >= kept - 1) { const { [id]: _, ...others } = this.#kept; this.#kept = others; }
      const high = node.offsetHeight;
      if (this.highs[id] !== high) this.highs = { ...this.highs, [id]: high };
    }, node, node.firstElementChild!);
    return () => { stop(); if (this.#nodes.get(id) === node) this.#nodes.delete(id); };
  };
  /** Until it has been there, it counts as one line of words. */
  #single = $derived(Math.min(...Object.values(this.highs)));
  highOf = (id: string) => this.highs[id] ?? (Number.isFinite(this.#single) ? this.#single : 0);

  /** How high what is said can go, and how much of that is the way out at the top. */
  room = $state({ high: Infinity, last: 1 });
  reach: Attachment<HTMLElement> = (node) => resized(() => { this.room = { high: node.offsetHeight, last: (node.firstElementChild as HTMLElement).offsetHeight }; }, node);

  /** How far someone has scrolled back, in px from the newest. */
  back = $state(0);
  scroller = $state<HTMLElement>();
  /** Where every line stood over the newest one, before the last change. */
  #stood = stack([], () => 0);
  #unders = $derived.by((): Stack => stack(this.#of.lines().map(({ id }) => id), this.highOf));
  /** While one is answered what comes in waits below, also where all of it would still fit. */
  #waits = $state(0);
  // The oldest one still comes down clear of the way out.
  most = $derived.by(() => (this.#of.open() ? Math.max(0, this.#waits, this.#unders.sum - (this.room.high - this.room.last)) : this.#oldest ? this.#waits : 0));
  // The scroller only says how far. Everything stands where `back` puts it, so words and glass are never apart.
  #put = 0;
  /** The one that was answered last keeps its place, until a hand scrolls on from there. */
  #answered: string | undefined;
  /** Whoever answers one at the newest goes back there, and the way back while it is under way. */
  #returns = false;
  #glides: (() => void) | undefined;
  #holding = false;
  /** At rest it can be held as well, and then goes back to the newest in the same way. This is the oldest one that stood there. */
  #oldest = $state<string>();
  scrolls = () => {
    const scroller = this.scroller!, left = this.most - scroller.scrollTop, to = left < 1 ? 0 : Math.min(this.most, left);
    // Where it was put, or as near to that as it got since: that is no hand. But all the way down is the newest, however short the last step.
    if ((to || !this.back) && Math.abs(scroller.scrollTop - Math.min(this.#put, scroller.scrollHeight - scroller.clientHeight)) <= 1) return;
    if (!this.#of.open() && !this.#oldest || Math.abs(to - this.back) < 1 && to) return;
    if (!this.#glides) { this.#returns = !to; if (!this.#of.holds()) this.#answered = undefined; }
    flushSync(() => { this.back = to; });
    this.#of.link.run(() => false);
  };
  /** Scrolls there on its own. What it did last is taken in before it counts as a hand again. */
  #glide(to: () => number) {
    let done = false;
    const stop = this.#of.link.glideTo(this.scroller!, to, () => { this.scrolls(); done = true; this.#glides = undefined; });
    if (!done) this.#glides = stop;
  }
  /** What there is to see, and how far the lowest of it has gone down into the pill. It is in it by halfway, so no words lie over the line. */
  sight = $derived.by(() => {
    const lines = this.#of.lines(), many = this.#of.many();
    if (!this.#of.open() && !this.#oldest) return { lines: this.fresh.filter(({ id }, i) => i >= this.fresh.length - FEW || this.lingers.has(id)).slice(-many), sunk: 0, lowest: 0 };
    const seen: ChatLine[] = [];
    let sunk = 0, lowest = 0;
    for (let i = lines.length - 1; i >= 0 && seen.length < many + Number(this.back > 0); i--) {
      const line = lines[i]!, under = this.#unders.under.get(line.id)! - this.back, high = this.highOf(line.id);
      if (under >= this.room.high) break;
      if (under + high <= 0 && this.back) continue;
      if (!seen.length) { sunk = Math.max(0, -under); lowest = high ? Math.min(1, 2 * sunk / high) : 0; }
      seen.unshift(line);
      if (!this.#of.open() && line.id === this.#oldest) break;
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

  /** What is still on its way in, this one or under it, stops there: it counts as all there, and as far down in the pill as it had to go. So nothing in sight moves. */
  #halt(id: string) {
    const from = this.rows.findIndex(({ line }) => line.id === id), comes = new Set(this.rows.filter(({ still, rises }, i) => from >= 0 && i >= from && !still && !rises).map(({ line }) => line.id));
    if (!comes.size) return;
    for (const one of comes) {
      const node = this.#nodes.get(one);
      this.back += togo(this.#stood, one, node ? parseFloat(getComputedStyle(node.parentElement!).height) : 0);
      if (node) this.highs = { ...this.highs, [one]: node.offsetHeight };
    }
    this.rows = this.rows.map((row) => (comes.has(row.line.id) ? { ...row, out: true, up: true, still: true } : row));
  }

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
    let was = untrack(of.open);
    $effect.pre(() => {
      const lines = of.lines(), news = lines.filter(({ id, writing }) => !writing && !this.#known.has(id)), here = of.open();
      untrack(() => {
        for (const { id, from } of news) { this.#known.add(id); this.stay([id], Math.max(performance.now(), Math.max(0, ...this.#since.values()) + waits.follows)); if (from && !here) this.unseen += 1; }
        if (here) this.unseen = 0;
        // Closed, only what has had its time goes. The rest of what is in sight stays until its own is up, also where that is more than a handful.
        else if (was) {
          this.old = new Set([...this.old, ...this.fresh.filter(({ id, writing }) => !writing && !this.#left(id)).map(({ id }) => id)]);
          this.lingers = new Set([...this.lingers, ...this.rows.filter(({ line, out, rises }) => out && !rises && !this.old.has(line.id)).map(({ line }) => line.id)]);
        }
        was = here;
      });
    });
    $effect(() => {
      if (of.over() || of.holds()) return;
      const waits = this.fresh.filter(({ writing }) => !writing).map(({ id }) => setTimeout(() => { this.old = new Set([...this.old, id]); }, this.#left(id)));
      // Let go by the pointer, they are there for their whole time again.
      return () => { waits.forEach(clearTimeout); if (!of.open() && (of.over() || of.holds())) this.stay(this.fresh.map(({ id }) => id)); };
    });
    // Whoever answers one has it stay where it is, from the moment a finger is on it: it would be gone from under it before that is up again.
    // Once they are done it goes on as before: back to the newest, or not at all.
    $effect.pre(() => {
      const id = of.holds();
      untrack(() => {
        if (id) {
          if (!this.#holding) { this.#holding = true; this.#returns = !this.back || !!this.#glides; if (!of.open()) this.#oldest = this.rows.find(({ rises }) => !rises)?.line.id; }
          this.#glides?.(); this.#glides = undefined;
          this.#answered = id;
          this.#halt(id);
          this.#waits = Math.max(this.#waits, this.back);
          if (this.highs[id]) this.#kept = { ...this.#kept, [id]: this.highs[id] };
        } else if (this.#holding) {
          this.#holding = false;
          // What waited has not been seen yet, so all of it is there for its whole time.
          if (this.#oldest && !of.open()) this.stay(this.fresh.map((line) => line.id));
          if ((of.open() || this.#oldest) && this.#returns && this.back && this.scroller) this.#glide(() => this.most);
        }
      });
    });
    // What comes in or changes below does not move what someone is reading, or the one they answer.
    $effect.pre(() => {
      const now = this.#unders;
      untrack(() => {
        const was = this.#stood, answered = this.#answered;
        if ((of.open() || this.#oldest) && (this.back || of.holds())) {
          const reads = this.rows.findLast(({ line, out }) => out && now.under.has(line.id) && (was.under.get(line.id) ?? 0) >= this.back)?.line.id;
          this.back = answered && was.over.has(answered) && now.over.has(answered) ? held(this.back, was.over, now.over, answered) : held(this.back, was.under, now.under, reads);
          if (of.holds()) this.#waits = Math.max(this.#waits, this.back);
        }
        this.#stood = now;
      });
    });
    $effect.pre(() => { if (of.open() || !this.back && !of.holds()) this.#oldest = undefined; if (!this.back && !of.holds()) this.#waits = 0; });
    $effect.pre(() => { if (!of.open() && !this.#oldest) { this.#glides?.(); this.#glides = undefined; this.back = 0; } else if (this.back > this.most) this.back = this.most; });
    // On its way back the scroller goes first, and this hears of it after.
    $effect(() => { const top = this.most - this.back, scroller = this.scroller; this.#put = top; if (scroller && !this.#glides && Math.abs(scroller.scrollTop - top) > 1) scroller.scrollTo({ top, behavior: 'instant' }); });
    // One that was answered on its way in had not come clear of the pill yet. It does so now, and no further.
    $effect(() => {
      const id = of.about();
      untrack(() => { const under = id === undefined ? undefined : this.#unders.under.get(id); if (under !== undefined && this.back > under && this.scroller) this.#glide(() => this.most - (this.#unders.under.get(id!) ?? 0)); });
    });
    // Before anything else hears of it, so whoever flows into the pill knows how far that is.
    $effect.pre(() => { this.said?.style.setProperty('--down', `${this.sight.sunk.toFixed(2)}px`); this.scroller?.style.setProperty('--length', `${this.most}px`); });
    $effect.pre(() => {
      const now = this.wanted, all = of.lines(), at = this.back;
      untrack(() => {
        const open = of.open(), many = of.many();
        // Scrolled in or out of sight, it is simply there or not.
        const scrolled = at !== this.#was && (at > 0 || open && this.#was > 0);
        this.#was = at;
        const ids = new Set(now.map(({ id }) => id)), place = new Map(all.map((line, i) => [line.id, i]));
        let rows = this.rows;
        // Someone thought better of it: that one flows back from where it stands.
        rows.forEach(({ line }, i) => { if (!place.has(line.id)) place.set(line.id, i ? place.get(rows[i - 1]!.line.id)! + 0.5 : -1); });
        const kept = rows.filter(({ line, rises }) => !scrolled || rises || ids.has(line.id)).map((row) => ({ ...row, line: all[place.get(row.line.id) ?? -1] ?? row.line, out: row.out && (ids.has(row.line.id) || !row.line.writing), rises: row.out && !ids.has(row.line.id) && !row.line.writing }));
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

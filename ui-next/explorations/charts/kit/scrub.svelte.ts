// The one way to touch a chart. Point to look, press to keep, press again to let go.
export class Scrub {
  look = $state<number | null>(null);
  kept = $state<number | null>(null);
  held = $state(false);
  at = $derived(this.look ?? this.kept);
  clear() { this.look = this.kept = null; }
}
export type ScrubOptions = {
  scrub: Scrub; count: () => number;
  /** Which mark is nearest, from a position inside the plot. Nothing there is null. */
  find: (x: number, y: number, box: DOMRect) => number | null;
  /** Arrow keys move by one; charts with rows can answer up and down differently. */
  step?: (from: number, key: string) => number | null;
  /** The raw position, for charts whose shape follows the finger itself. */
  move?: (x: number, y: number, box: DOMRect) => void;
};
export const scrubbing = (o: ScrubOptions) => (node: HTMLElement) => {
  let x0 = 0, y0 = 0, moved = false, touch = false;
  const read = (e: PointerEvent) => { const b = node.getBoundingClientRect(); const x = e.clientX - b.left, y = e.clientY - b.top; o.move?.(x, y, b); o.scrub.look = o.find(x, y, b); };
  const on = {
    pointerdown(e: PointerEvent) {
      if (e.button || (e.target as Element).closest('[data-own-drag]')) return;
      touch = e.pointerType !== 'mouse'; x0 = e.clientX; y0 = e.clientY; moved = false; o.scrub.held = true; read(e);
    },
    pointermove(e: PointerEvent) {
      if ((e.target as Element).closest?.('[data-own-drag]') && !o.scrub.held) { o.scrub.look = null; return; }
      if (e.pointerType !== 'mouse' && !o.scrub.held) return;
      if (o.scrub.held && Math.hypot(e.clientX - x0, e.clientY - y0) > 6 && !moved) { moved = true; try { node.setPointerCapture(e.pointerId); } catch { /* already gone */ } }
      read(e);
    },
    pointerup() {
      if (!o.scrub.held) return; o.scrub.held = false;
      if (!moved && o.scrub.look !== null) o.scrub.kept = o.scrub.kept === o.scrub.look ? null : o.scrub.look;
      if (touch) o.scrub.look = null;
    },
    pointercancel() { o.scrub.held = false; o.scrub.look = null; },
    pointerleave(e: PointerEvent) { if (e.pointerType === 'mouse' && !(o.scrub.held && moved)) o.scrub.look = null; },
    keydown(e: KeyboardEvent) {
      if (e.target !== node || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') { if (o.scrub.kept !== null) { e.preventDefault(); o.scrub.clear(); } return; }
      const n = o.count(); if (!n) return;
      const from = o.scrub.at;
      let next: number | null = null;
      if (e.key === 'Home') next = 0; else if (e.key === 'End') next = n - 1;
      else if (/^Arrow/.test(e.key)) next = from === null ? (/(Right|Down)$/.test(e.key) ? 0 : n - 1) : o.step ? o.step(from, e.key) : from + (/(Right|Up)$/.test(e.key) ? 1 : -1);
      if (next === null) return;
      e.preventDefault(); o.scrub.look = null; o.scrub.kept = Math.min(n - 1, Math.max(0, next));
    }
  };
  for (const [k, f] of Object.entries(on)) node.addEventListener(k, f as EventListener);
  return () => { for (const [k, f] of Object.entries(on)) node.removeEventListener(k, f as EventListener); };
};

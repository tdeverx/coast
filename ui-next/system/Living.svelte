<!-- NEW. One living piece of glass for anything: a pill that is always as big as what it holds, and gets there on a spring.
     Give it the size its contents would like (`size`) and put the contents in as children, filling the shape.
     It stays a capsule until it grows past 68px high, then keeps a soft corner. `drop` is a second, round one that
     pulls off to the left like liquid when `split` is on. Where it sits is up to whoever uses it: pin the parent by the edge it should grow away from.
     Knows nothing about what is inside. Contents that take each other's place use `melting`. -->
<script lang="ts" module>
  import { reduced, type Feel, type Moves } from './feel';
  /** Everything it does is this one spring, a little livelier than a page change. Whatever is inside uses it too. */
  export const lively: Feel = { response: .46, bounce: .24, travel: 14, step: 24, page: 'push' };
  /** In: comes into focus. Out: gone before the next one is read. */
  export const melting = (moves: Moves) => (_: Element, { out = false }: { out?: boolean } = {}) => ({ duration: reduced() ? 0 : out ? 170 : moves.duration * .8, css: (t: number) => { const j = out ? 1 - t : 1 - moves.ease(t); return `opacity:${Math.min(1, t * 1.7)};filter:blur(${Math.max(0, j) * 9}px);transform:scale(${1 - j * .12})`; } });
  // The outline is drawn, not blurred together, so one piece of glass can follow it. Everything runs anticlockwise, or overlaps would cut holes.
  const D = 48, GAP = 8, ROOM = 80, f = (n: number) => n.toFixed(2);
  const box = (x: number, w: number, h: number, r: number) => `M${f(x + r)} 0A${f(r)} ${f(r)} 0 0 0 ${f(x)} ${f(r)}V${f(h - r)}A${f(r)} ${f(r)} 0 0 0 ${f(x + r)} ${f(h)}H${f(x + w - r)}A${f(r)} ${f(r)} 0 0 0 ${f(x + w)} ${f(h - r)}V${f(r)}A${f(r)} ${f(r)} 0 0 0 ${f(x + w - r)} 0Z`;
  /** What holds two round things together while they part: wide at first, then a thread, then nothing. */
  function neck(x1: number, y1: number, r1: number, x2: number, y2: number, r2: number) {
    const d = Math.hypot(x2 - x1, y2 - y1), apart = d - r1 - r2; if (d <= Math.abs(r1 - r2) + .5 || apart > GAP - 1) return '';
    const u1 = apart < 0 ? Math.acos((r1 * r1 + d * d - r2 * r2) / (2 * r1 * d)) : 0, u2 = apart < 0 ? Math.acos((r2 * r2 + d * d - r1 * r1) / (2 * r2 * d)) : 0;
    const v = .5 * Math.min(1, 1 - apart / (GAP - 1)), to = Math.atan2(y2 - y1, x2 - x1), side = Math.acos((r1 - r2) / d), P = Math.PI;
    const a = [to + u1 + (side - u1) * v, to + P - u2 - (P - u2 - side) * v, to - P + u2 + (P - u2 - side) * v, to - u1 - (side - u1) * v];
    const at = (x: number, y: number, q: number, r: number) => [x + Math.cos(q) * r, y + Math.sin(q) * r], p = [at(x1, y1, a[0], r1), at(x2, y2, a[1], r2), at(x2, y2, a[2], r2), at(x1, y1, a[3], r1)];
    const pull = Math.min(1.2, Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) / (r1 + r2)) * Math.min(1, d * 2 / (r1 + r2)), s = ([x, y]: number[]) => `${f(x)} ${f(y)}`, h = (i: number, q: number, r: number) => s(at(p[i][0], p[i][1], q, r * pull));
    return `M${s(p[0])}C${h(0, a[0] - P / 2, r1)} ${h(1, a[1] + P / 2, r2)} ${s(p[1])}L${s(p[2])}C${h(2, a[2] - P / 2, r2)} ${h(3, a[3] + P / 2, r1)} ${s(p[3])}Z`;
  }
</script>
<script lang="ts">
  import { untrack, type Snippet } from 'svelte'; import { makeMoves, setMoves } from './feel'; import { Spring } from './spring.svelte';
  let { size, lifted = false, split = false, radius, children, drop, onmove }: { size?: { w: number; h: number }; lifted?: boolean; split?: boolean; radius?: number; children: Snippet; drop?: Snippet; onmove?: (w: number, h: number) => void } = $props();
  const id = $props.id(), moves = makeMoves(lively); setMoves(() => moves);
  const shape = new Spring({ w: D, h: D }, moves.spring), off = new Spring(0, { response: .56, bounce: .2 }); let first = true;
  $effect(() => { if (size) { const to = { w: size.w, h: size.h }; untrack(() => { shape.set(to, { instant: first || reduced() }); first = false; }); } });
  $effect(() => { const to = split ? 1 : 0; untrack(() => off.set(to, { instant: reduced() })); });
  const w = $derived(Math.max(44, shape.current.w)), h = $derived(Math.max(44, shape.current.h)), r = $derived(Math.min(h / 2, radius ?? 34)), k = $derived(off.current), away = $derived(k * (w + GAP) + (1 - k) * Math.max(0, w - D));
  // Drawn in a box that reaches out to the left, so the drop has somewhere to go.
  const x = $derived(ROOM + w - away - D / 2), outline = $derived(box(ROOM, w, h, r) + (k > .01 ? box(x - D / 2, D, D, D / 2) + neck(ROOM + r, r, r, x, D / 2, D / 2) : ''));
  $effect(() => onmove?.(w, h));
</script>
<div class="living" class:lifted style={moves.css} style:width={`${w}px`} style:height={`${h}px`} style:--r={`${r}px`} style:--room={`${ROOM}px`}>
  <i class="shade"></i><i class="pane" style:clip-path={`path('${outline}')`}></i>
  <div class="inside">{@render children()}</div>
  <svg class="edge" aria-hidden="true"><filter id={`edge-${id}`} filterUnits="userSpaceOnUse" x="0" y="-2" width="100%" height={Math.max(h, D) + 4} color-interpolation-filters="sRGB">
    <feOffset in="SourceAlpha" dy="1" result="a" /><feComposite in="SourceGraphic" in2="a" operator="out" /><feComponentTransfer result="top"><feFuncA type="linear" slope=".3" /></feComponentTransfer>
    <feOffset in="SourceAlpha" dy="-1" result="b" /><feComposite in="SourceGraphic" in2="b" operator="out" /><feComponentTransfer result="foot"><feFuncA type="linear" slope=".16" /></feComponentTransfer>
    <feMorphology in="SourceAlpha" operator="erode" radius=".5" result="c" /><feComposite in="SourceGraphic" in2="c" operator="out" /><feComponentTransfer result="all"><feFuncA type="linear" slope=".12" /></feComponentTransfer>
    <feMerge><feMergeNode in="all" /><feMergeNode in="top" /><feMergeNode in="foot" /></feMerge></filter><path d={outline} fill="#fff" filter={`url(#edge-${id})`} /></svg>
  {#if drop}<div class="drop" style:right={`${away}px`} style:opacity={Math.max(0, k * 2 - 1)}>{@render drop()}</div>{/if}
</div>
<style>
  /* Never call anything here `glass`: a style of that name shuts the buttons off from what is behind them, and they turn black. */
  .living { position: relative; } .shade { position: absolute; inset: 0; border-radius: var(--r); transition: box-shadow var(--action-feedback); } .lifted .shade { box-shadow: 0 18px 44px rgb(0 0 0 / .4); }
  .pane, .edge { position: absolute; top: 0; left: calc(-1 * var(--room)); width: calc(100% + var(--room)); height: max(100%, 48px); pointer-events: none; } .edge { overflow: visible; }
  .pane { background: rgb(8 10 15 / .5); backdrop-filter: blur(20px) saturate(1.4); }
  .inside { position: absolute; inset: 0; border-radius: var(--r); overflow: clip; }
  .drop { position: absolute; top: 0; width: 48px; height: 48px; }
  @media (prefers-reduced-transparency: reduce) { .pane { background: rgb(20 23 30 / .94); backdrop-filter: none; } }
</style>

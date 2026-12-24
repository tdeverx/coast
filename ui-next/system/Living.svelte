<!-- NEW. One living shape for anything: a pill that is always as big as what it holds, and gets there on a spring.
     Give it the size its contents would like (`size`) and put the contents in as children, filling the shape.
     `glass` off is solid black. It stays a capsule until it grows past 68px high, then keeps a soft corner. `drop` is a second, round one that
     splits off to the left when `split` is on. Where it sits is up to whoever uses it: pin the parent by the edge it should grow away from.
     Knows nothing about what is inside. Contents that take each other's place use `melt`. -->
<script lang="ts" module>
  import { reduced, type Feel, type Moves } from './feel';
  /** Everything it does is this one spring, a little livelier than a page change. Whatever is inside uses it too. */
  export const lively: Feel = { response: .46, bounce: .24, travel: 14, step: 24, page: 'push' };
  /** In: comes into focus. Out: gone before the next one is read. */
  export const melting = (moves: Moves) => (_: Element, { out = false }: { out?: boolean } = {}) => ({ duration: reduced() ? 0 : out ? 170 : moves.duration * .8, css: (t: number) => { const j = out ? 1 - t : 1 - moves.ease(t); return `opacity:${Math.min(1, t * 1.7)};filter:blur(${Math.max(0, j) * 9}px);transform:scale(${1 - j * .12})`; } });
</script>
<script lang="ts">
  import { untrack, type Snippet } from 'svelte'; import { makeMoves, setMoves } from './feel'; import { Spring } from './spring.svelte';
  let { size, glass = true, lifted = false, split = false, radius, children, drop, onmove }: { size?: { w: number; h: number }; glass?: boolean; lifted?: boolean; split?: boolean; radius?: number; children: Snippet; drop?: Snippet; onmove?: (w: number, h: number) => void } = $props();
  const id = $props.id(), moves = makeMoves(lively); setMoves(() => moves);
  const shape = new Spring({ w: 48, h: 48 }, moves.spring), off = new Spring(0, { response: .56, bounce: .2 }); let first = true;
  $effect(() => { if (size) { const to = { w: size.w, h: size.h }; untrack(() => { shape.set(to, { instant: first || reduced() }); first = false; }); } });
  $effect(() => { const to = split ? 1 : 0; untrack(() => off.set(to, { instant: reduced() })); });
  const w = $derived(Math.max(44, shape.current.w)), h = $derived(Math.max(44, shape.current.h)), r = $derived(radius ?? Math.min(h / 2, 34)), k = $derived(off.current), away = $derived(k * (w + 8) + (1 - k) * Math.max(0, w - 48)), wet = $derived(!glass && k > .01 && k < .985);
  $effect(() => onmove?.(w, h));
</script>
{#if !glass}<svg class="goo" aria-hidden="true"><filter id={`goo-${id}`} x="-20%" y="-50%" width="140%" height="200%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="7" /><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" /></filter></svg>{/if}
<div class="living" class:pale={glass} class:lifted class:wet style={moves.css} style:width={`${w}px`} style:height={`${h}px`} style:--r={`${r}px`}>
  <!-- While a drop lets go, the two pull at each other like ink. Glass only slides apart. -->
  <div class="ink" style:filter={wet ? `url(#goo-${id})` : undefined}><i class="blob off" style:right={`${away}px`} style:opacity={glass ? Math.min(1, k * 1.6) : k > .01 ? 1 : 0}></i><i class="blob main"></i></div>
  <div class="inside">{#if glass}<i class="pane"></i>{/if}{@render children()}</div><span class="edge" aria-hidden="true"></span>
  {#if drop}<div class="drop" style:right={`${away}px`} style:opacity={Math.max(0, k * 2 - 1)}>{@render drop()}<span class="edge round" aria-hidden="true"></span></div>{/if}
</div>
<style>
  .goo { position: absolute; width: 0; height: 0; } .living { position: relative; } .ink { position: absolute; inset: 0; } .blob { position: absolute; background: #000; } .off { top: 0; width: 48px; height: 48px; border-radius: 50%; } .main { inset: 0; border-radius: var(--r); } .lifted .main { box-shadow: 0 18px 44px rgb(0 0 0 / .4); } .wet .main { box-shadow: none; }
  .pale .main { background: none; } .pale .off, .pane { background: rgb(8 10 15 / .5); backdrop-filter: blur(20px) saturate(1.4); }
  /* The blur has to be inside the same rounded clip as the buttons, or theirs has nothing to look through and turns black. */
  .inside { position: absolute; inset: 0; border-radius: var(--r); overflow: clip; } .pane { position: absolute; inset: 0; border-radius: inherit; }
  .edge { position: absolute; inset: 0; border-radius: var(--r); pointer-events: none; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .1); } .round { border-radius: 50%; } .pale .edge { box-shadow: 0 0 0 1px rgb(0 0 0 / .05), inset 0 1px 1px -.5px rgb(255 255 255 / .34), inset 0 -1px 1px -.5px rgb(255 255 255 / .18), inset 0 0 0 .5px rgb(255 255 255 / .07); }
  .drop { position: absolute; top: 0; width: 48px; height: 48px; }
  @media (prefers-reduced-transparency: reduce) { .pale .off, .pane { background: rgb(20 23 30 / .94); backdrop-filter: none; } }
</style>

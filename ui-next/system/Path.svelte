<!-- NEW. A way to go, with stops on it and people along it. Give it the line to follow, what a stop looks like,
     and where everyone is. It works out the places and does the walking. -->
<script lang="ts" module>
  /** Bottom left to top, winding, in a 360 by 620 space that stretches to fit. */
  export const winding = 'M60 600 C 210 600 330 560 290 480 S 60 430 70 340 S 300 290 280 210 S 130 150 180 60';
</script>
<script lang="ts">
  import { untrack, type Snippet } from 'svelte'; import { Spring } from './spring.svelte'; import { reduced, useMoves } from './feel';
  let { of, walkers, me, stop, walker, end, line = winding, stretch = () => 1 }: { of: number; walkers: { id: string; at: number }[]; me: string; stop: Snippet<[number]>; walker: Snippet<[string]>; end?: Snippet; line?: string;
    /** How long the way to stop n is, beside the others. */
    stretch?: (n: number) => number } = $props();
  const moves = useMoves(); let path = $state<SVGPathElement>(), long = $state(0);
  const at = untrack(() => Object.fromEntries(walkers.map(w => [w.id, new Spring(Math.max(0, w.at - (w.id === me ? 1 : 0)), { response: moves.feel.response * 2.2, bounce: moves.feel.bounce })])));
  $effect(() => { if (path) long = path.getTotalLength(); });
  $effect(() => { const go = walkers.map(w => [w.id, w.at] as const), t = setTimeout(() => { for (const [id, n] of go) at[id]?.set(n, { instant: reduced() }); }, reduced() ? 0 : moves.duration * .55); return () => clearTimeout(t); });
  // Some stretches are longer than others, so big stops have room.
  const sums = $derived.by(() => { const out = [0]; for (let i = 1; i <= of; i++) out.push(out[i - 1] + stretch(i)); return out; });
  const along = (n: number) => { const k = Math.min(of, Math.max(0, n)), i = Math.floor(k); return (sums[i] + (k - i) * ((sums[i + 1] ?? sums[i]) - sums[i])) / sums[of]; };
  const place = (n: number) => { if (!path || !long) return ''; const p = path.getPointAtLength(Math.max(0, Math.min(1, along(n))) * long); return `left:${p.x / 3.6}%;top:${p.y / 6.2}%`; };
  // People on the same stop stand side by side.
  const beside = (id: string) => { const w = walkers.find(x => x.id === id)!; return walkers.filter(o => o.id !== me && o.id < id && Math.round(o.at) === Math.round(w.at)).length * 24; };
  const far = $derived(at[me]?.current ?? 0);
</script>
<div class="way"><svg viewBox="0 0 360 620" preserveAspectRatio="none" aria-hidden="true"><path class="ahead" bind:this={path} d={line} /><path class="done" d={line} pathLength="1" style:stroke-dasharray={`${along(far)} 2`} /></svg>
  {#if long}{#each { length: end ? of - 1 : of } as _, i}<div class="spot" style={place(i + 1)}>{@render stop(i + 1)}</div>{/each}
    {#if end}<div class="spot" style={place(of)}>{@render end()}</div>{/if}
    {#each walkers as w (w.id)}<div class="spot who" class:me={w.id === me} style={place(at[w.id].current)} style:--beside={`${beside(w.id)}px`}>{@render walker(w.id)}</div>{/each}{/if}</div>
<style>
  .way { position: relative; width: 100%; height: 100%; } svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; } path { fill: none; stroke-linecap: round; }
  .ahead { stroke: rgb(255 255 255 / .42); stroke-width: 3; stroke-dasharray: 1 10; vector-effect: non-scaling-stroke; } .done { stroke: #fff; stroke-width: 3; }
  .spot { position: absolute; translate: -50% -50%; z-index: 1; } .who { z-index: 2; margin: var(--hang, 40px) 0 0 calc(-1 * var(--hang, 40px) + var(--beside)); pointer-events: none; } .me { z-index: 3; margin: var(--hang, 40px) 0 0 var(--hang, 40px); }
</style>

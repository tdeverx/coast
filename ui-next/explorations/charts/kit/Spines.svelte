<!-- A long run of parts, each a spine showing its slice of one picture. What you have done is
     in colour; what is left is clear glass. Spines swell under the finger, like the Dock. -->
<script lang="ts" module>
  export type Spine = { id: string; group: number; name: string; done: boolean; here: boolean; score?: number; others?: number };
</script>
<script lang="ts">
  import { untrack } from 'svelte'; import { Spring } from '../../../system/spring.svelte'; import { fade } from 'svelte/transition';
  import { scrubbing, type Scrub } from './scrub.svelte'; import Lens from './Lens.svelte'; import { reduced, useMoves } from '../../shared/feel'; import { clamp } from './scale';
  let { items, groups, art, scored = false, top = 5, scrub, height = 240, label }: { items: Spine[]; groups: string[]; art: string; scored?: boolean; top?: number; scrub: Scrub; height?: number; label: string } = $props();
  const moves = useMoves(); let width = $state(700), ready = $state(false);
  $effect(() => { const t = setTimeout(() => ready = true, 80); return () => clearTimeout(t); });
  const inner = $derived(scored ? width - 28 : width);
  const breaks = $derived(items.reduce((a, s, i) => a + (i && s.group !== items[i - 1].group ? 1 : 0), 0));
  const room = $derived(inner - breaks * Math.min(12, inner / items.length)), slot = $derived(room / items.length), seam = $derived(slot > 12 ? 4 : slot > 6 ? 2 : 1);
  const at = $derived(scrub.at);
  // The finger's place among the spines, and how much they lean towards it.
  const place = new Spring(untrack(() => items.length / 2), untrack(() => moves.spring)), swell = new Spring<number>(0, untrack(() => moves.spring));
  let was = false;
  $effect(() => { const to = at; untrack(() => { if (to !== null) place.set(to, { instant: !was || reduced() }); swell.set(to === null || reduced() ? 0 : 1); was = to !== null; }); });
  const boxes = $derived.by(() => {
    const big = Math.max(1.1, Math.min(64, inner * .16) / slot), reach = Math.max(1.4, 42 / slot), s = Math.max(0, swell.current);
    const w = items.map((_, i) => 1 + (big - 1) * s * Math.exp(-(((i - place.current) / reach) ** 2) / 2)), all = w.reduce((a, b) => a + b, 0), gap = breaks ? (inner - room) / breaks : 0;
    let x = 0; return items.map((it, i) => { if (i && it.group !== items[i - 1].group) x += gap; const b = { x, w: w[i] / all * room }; x += b.w; return b; });
  });
  // Found on the resting layout, so the swell never pushes the target from under the finger.
  const rest = $derived.by(() => { const gap = breaks ? (inner - room) / breaks : 0; let x = 0; return items.map((it, i) => { if (i && it.group !== items[i - 1].group) x += gap; x += slot; return x; }); });
  const find = (x: number) => { const i = rest.findIndex(r => x <= r); return i < 0 ? items.length - 1 : i; };
  const mids = $derived(groups.map((_, g) => { const f = items.findIndex(s => s.group === g), l = items.findLastIndex(s => s.group === g); return f < 0 ? 0 : (boxes[f].x + boxes[l].x + boxes[l].w) / 2; }));
</script>
<div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="plot" style:height={`${height}px`} bind:clientWidth={width} role="slider" tabindex="0" aria-label={label} aria-valuemin="1" aria-valuemax={items.length} aria-valuenow={(at ?? 0) + 1} aria-valuetext={at === null ? 'Nothing chosen' : items[at].name} {@attach scrubbing({ scrub, count: () => items.length, find })}>
    {#if scored}{#each [1, 2, 3, 4, 5].slice(0, top) as t}<div class="grid" transition:fade={{ duration: 200 }} style:bottom={`${t / top * 94}%`}><span>{t}</span></div>{/each}{/if}
    {#each items as s, i (s.id)}{@const b = boxes[i]}{@const h = !ready ? 6 : scored ? s.done && s.score ? s.score / top * 94 : 2.5 : 100}
      <span class="spine" class:done={s.done} class:away={!s.here && !s.done} class:lit={at === i} class:dim={at !== null && at !== i} style:left={`${b.x}px`} style:width={`${Math.max(1.5, b.w - seam)}px`} style:height={`${h}%`} style:transition-delay={`calc(${Math.min(i, 40)} * var(--step) * .25), 0s`}>
        <i style:background-image={`url("${art}")`} style:background-size={`${inner}px ${height * 1.12}px`} style:background-position={`${-b.x}px 100%`}></i></span>
      {#if scored && s.others && s.done}<b class="others" class:dim={at !== null && at !== i} transition:fade={{ duration: 200 }} style:left={`${b.x}px`} style:width={`${Math.max(1.5, b.w - seam)}px`} style:bottom={`${s.others / top * 94}%`}></b>{/if}{/each}
  </div>
  <div class="axis" aria-hidden="true">{#each groups as g, i}<span style:left={`${mids[i]}px`} style:opacity={at !== null && Math.abs(boxes[at].x + boxes[at].w / 2 - mids[i]) < 70 ? 0 : 1}>{g}</span>{/each}
    <Lens x={at === null ? 0 : boxes[at].x + clamp(boxes[at].w, 0, 80) / 2} label={at === null ? '' : items[at].name} show={at !== null} min={0} max={width} /></div>
</div>
<style>
  .spine { position: absolute; bottom: 0; border-radius: min(var(--chart-mark-radius), 40%); overflow: hidden; background: rgb(255 255 255 / .07); box-shadow: inset 0 0 0 1px rgb(255 255 255 / .16); transition: height var(--move), opacity .16s; }
  .spine i { position: absolute; inset: 0; background-repeat: no-repeat; opacity: 0; transition: opacity var(--move); } .spine.done { box-shadow: none; } .done i { opacity: 1; } .done::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: var(--chart-art-edge); }
  .away { background: none; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .1); } .dim { opacity: .45; } .lit { opacity: 1; } .spine.lit:not(.done) i { opacity: .28; } .spine.lit { box-shadow: 0 0 0 2px #fff; }
  .others { position: absolute; height: 3px; margin-bottom: -1.5px; border-radius: 9px; background: #fff; box-shadow: 0 0 0 1.5px rgb(10 12 18 / .75); pointer-events: none; transition: opacity .16s; }
  .grid > span { top: -8px; background: none; } .grid { right: 20px !important; } .grid > span { right: -20px; width: 16px; text-align: end; }
</style>

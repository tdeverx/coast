<!-- One tile for every thing, stacked where it belongs. Filter, and the piles fall into place. -->
<script lang="ts" module>
  export type Tile = { id: string; pile: number; name: string; art: string; look?: string };
</script>
<script lang="ts">
  import Lens from './Lens.svelte'; import { scrubbing, type Scrub } from './scrub.svelte'; import { clamp } from './scale';
  let { tiles, piles, scrub, height = 320, ratio = 1.25, each = 1, label, chosen = $bindable(null) }: { tiles: Tile[]; piles: string[]; scrub: Scrub; height?: number; ratio?: number; each?: number; label: string; chosen?: Tile | null } = $props();
  let width = $state(700), ready = $state(false), hit = $state<number | null>(null);
  $effect(() => { const t = setTimeout(() => ready = true, 60); return () => clearTimeout(t); });
  const slot = $derived(width / piles.length), counts = $derived(piles.map((_, p) => tiles.filter(t => t.pile === p).length)), most = $derived(Math.max(1, ...counts));
  // As many tiles side by side as it takes for the tallest pile to fit.
  const fit = $derived.by(() => { const pad = slot > 50 ? 8 : 4; let best = { k: 1, w: 0 }; for (let k = 1; k < 12; k++) { const w = Math.min(46, (slot - pad) / k, height / (Math.ceil(most / k) * ratio)); if (w > best.w) best = { k, w }; } return best; });
  const h = $derived(fit.w * ratio), seats = $derived.by(() => { const n = piles.map(() => 0); return tiles.map(t => { const s = n[t.pile]++; return { x: t.pile * slot + (slot - fit.k * fit.w) / 2 + (s % fit.k) * fit.w, y: height - (Math.floor(s / fit.k) + 1) * h, row: Math.floor(s / fit.k) }; }); });
  const at = $derived(scrub.at);
  const find = (x: number, y: number) => { const p = clamp(Math.floor(x / slot), 0, piles.length - 1); hit = tiles.findIndex((t, i) => t.pile === p && x >= seats[i].x && x < seats[i].x + fit.w && y >= seats[i].y && y < seats[i].y + h); if (hit < 0) hit = null; return p; };
  $effect(() => { if (at === null) hit = null; chosen = hit === null ? null : tiles[hit] ?? null; });
</script>
<div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="plot" style:height={`${height}px`} bind:clientWidth={width} role="slider" tabindex="0" aria-label={label} aria-valuemin="1" aria-valuemax={piles.length} aria-valuenow={(at ?? 0) + 1} aria-valuetext={at === null ? 'Nothing chosen' : `${piles[at]}, ${counts[at] * each}`} {@attach scrubbing({ scrub, count: () => piles.length, find })}>
    <div class="grid" style:bottom="-2px"></div>
    {#each tiles as t, i (t.id)}{@const s = seats[i]}
      <span class="tile" class:back={at !== null && t.pile !== at} class:lit={hit === i} style:width={`${fit.w - 2}px`} style:height={`${h - 2}px`} style:transform={`translate(${s.x + 1}px, ${ready ? s.y : -h - 20 - (i % 7) * 30}px) scale(${hit === i ? 1.35 : 1})`} style:transition-delay={ready && hit === null ? `calc(${s.row} * var(--step) * .8)` : '0s'}><img src={t.art} alt="" loading="lazy" draggable="false" style:filter={t.look} /></span>{/each}
  </div>
  <div class="axis" aria-hidden="true">{#each piles as p, i}<span style:left={`${(i + .5) * slot}px`} style:opacity={at !== null && Math.abs(at - i) * slot < 40 ? 0 : 1}>{p}</span>{/each}<Lens x={at === null ? 0 : (at + .5) * slot} label={at === null ? '' : piles[at]} show={at !== null} min={0} max={width} /></div>
</div>
<style>
  .plot { overflow: hidden; overflow: clip; overflow-clip-margin: 14px; } .tile { position: absolute; left: 0; top: 0; border-radius: min(6px, 16%); overflow: hidden; pointer-events: none; transition: transform var(--move), width var(--move), height var(--move), opacity .16s; } .tile::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: var(--chart-art-edge); }
  img { width: 100%; height: 100%; object-fit: cover; display: block; } .lit { z-index: 3; box-shadow: 0 0 0 2px #fff, 0 10px 26px rgb(0 0 0 / .6); }
</style>

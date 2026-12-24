<!-- One cover for every thing, dropped onto the pile it belongs to. -->
<script lang="ts" module>
  export type Heaped = { id: string; pile: number; name: string; art: string; look?: string };
</script>
<script lang="ts">
  let { tiles, piles, on = null, labels = true, flush = false }: { tiles: Heaped[]; piles: number; on?: number | null; labels?: string[] | true; flush?: boolean } = $props();
  let w = $state(300), h = $state(100), ready = $state(false); $effect(() => { const t = setTimeout(() => ready = true, 60); return () => clearTimeout(t); });
  const axis = $derived(labels === true ? 0 : 24), room = $derived(h - axis), slot = $derived(w / piles), most = $derived(Math.max(1, ...Array.from({ length: piles }, (_, p) => tiles.filter(t => t.pile === p).length)));
  const fit = $derived.by(() => { let best = { k: 1, w: 1 }; for (let k = 1; k < 10; k++) { const s = Math.min(64, (slot - 5) / k, room / (Math.ceil(most / k) * 1.3)); if (s > best.w) best = { k, w: s }; } return best; });
  // Whatever is left over goes into the height of a cover, so the tallest pile always reaches the top.
  const cw = $derived((slot - 5) / fit.k), ch = $derived(Math.min(cw * 1.5, room / Math.ceil(most / fit.k)));
  const seats = $derived.by(() => { const n = Array(piles).fill(0); return tiles.map(t => { const s = n[t.pile]++; return { x: t.pile * slot + 2.5 + (s % fit.k) * cw, y: room - (Math.floor(s / fit.k) + 1) * ch, row: Math.floor(s / fit.k) }; }); });
</script>
<div class="heaps" class:flush bind:clientWidth={w} bind:clientHeight={h}>
  {#each tiles as t, i (t.id)}<img src={t.art} alt="" draggable="false" loading="lazy" class:back={on !== null && t.pile !== on} style:filter={t.look} style:width={`${cw - 2}px`} style:height={`${ch - 2}px`} style:transform={`translate(${seats[i].x + 1}px, ${ready ? seats[i].y + 1 : -h}px)`} style:--r={seats[i].row} />{/each}
  {#each Array(piles) as _, p}<span class="zone" data-i={p} style:left={`${p * slot}px`} style:width={`${slot}px`}>{#if labels !== true}<b class:on={on === p}>{labels[p]}</b>{/if}</span>{/each}
</div>
<style>.heaps { position: absolute; inset: 0; overflow: clip; } img { position: absolute; left: 0; top: 0; object-fit: cover; border-radius: min(5px, 18%); transition: transform var(--move), width var(--move), height var(--move), opacity .2s; transition-delay: calc(var(--r) * var(--step) * .7), 0s, 0s, 0s; pointer-events: none; } .back { opacity: .28; } .zone { position: absolute; inset-block: 0; } b { position: absolute; inset: auto 0 0; text-align: center; font: 650 12px/24px var(--font-sans); color: rgb(255 255 255 / .66); } b.on { color: #fff; }</style>

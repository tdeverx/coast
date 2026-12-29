<!-- 7. Only the number, as a window on what was watched, with an edge that turns away from the pointer. Earning it counts, a picture at a time. -->
<script lang="ts">
  import { ease, over, part, type Drawn } from '../award';
  let { a, g, x, y, near, big }: Drawn = $props();
  const count = $derived(Math.max(1, Math.round(a.n * ease(g, 0.05, 0.85)))), deep = $derived(big ? 40 : 10), reach = $derived((big ? 11 : 9) / deep);
  const dx = $derived(0.7 - x * 1.3), dy = $derived(0.75 - y * 1.1), wide = $derived(String(a.n).length > 1);
  const art = $derived(g < 1 ? a.wides[(count - 1) % a.wides.length]! : a.wide), kick = $derived(g < 1 ? 1 + 0.12 * (1 - over(g, 0.82, 1)) : 1);
</script>

<span class="number" class:wide style:transform="scale({kick})" style:opacity={part(g, 0, 0.05)}>
  {#each { length: deep }, k}{@const i = deep - k}<b aria-hidden="true" style:background-image="linear-gradient(rgb(0 0 0 / {0.45 + (i / deep) * 0.4}) 0 0), url({art})" style:transform="translate(calc(var(--u) * {i * reach * dx}), calc(var(--u) * {i * reach * dy}))">{count}</b>{/each}
  <b class="front" style:background-image="url({art})">{count}</b>
</span>

<style>
  .number { position: absolute; inset: 0; }
  b { position: absolute; inset: 0; display: grid; place-items: center; padding-right: 0.06em; background-size: cover; background-position: center; -webkit-background-clip: text; background-clip: text; color: transparent; font-family: var(--font); font-weight: 900; font-size: calc(var(--u) * 122); line-height: 0.8; letter-spacing: -0.07em; font-variant-numeric: tabular-nums; }
  .front { filter: brightness(1.3) saturate(1.15); }
  .wide b { font-size: calc(var(--u) * 82); }
</style>

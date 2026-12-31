<!-- A record: every part is a ring as wide as it is long, and as bright as it is often played. -->
<script lang="ts">
  import { aside, sector, sum } from './draw';
  import Cut from './Cut.svelte';
  import type { Drawn } from './forms';
  let { form, on }: Drawn<'record'> = $props();
  const { w, h, box, at } = $derived(on), { nest, line } = $derived(on.tokens);
  /** Half of a record, lying on its middle, so the rings are as wide as there is room for. */
  const r = $derived(Math.min(box.w / 2, h - nest)), x = $derived(w / 2), y = $derived(r + nest / 2), inner = $derived(r * 0.3), whole = $derived(sum(form.parts.map(({ long }) => long)) || 1);
  const from = $derived(form.parts.map((_, i) => sum(form.parts.slice(0, i).map(({ long }) => long)) / whole));
</script>

<svg class="shapes" aria-hidden="true">
  <path d={sector(x, y, 0, r, -0.25, 0.25)} class="quiet comes" />
  {#each form.parts as { long, much }, i (i)}
    {@const outer = r - from[i]! * (r - inner)}{@const deep = (long / whole) * (r - inner)}
    <g style:--strong={at === i ? 1 : 0.12 + 0.88 * Math.pow(much, 0.8)}><Cut art={form.art} d={sector(x, y, Math.min(outer - 1, outer - deep + line), outer, -0.25, 0.25)} x={x - r} y={y - r} w={2 * r} h={2 * r} at={i} n={i / form.parts.length} aside={aside(at, i)} /></g>
  {/each}
  <Cut art={form.art} d={sector(x, y, 0, inner - nest, -0.25, 0.25)} x={x - inner} y={y - inner} w={inner * 2} h={inner * 2} n={0.9} />
</svg>

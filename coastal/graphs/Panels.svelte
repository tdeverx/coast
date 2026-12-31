<!-- A page of a comic, each panel as wide as its number. -->
<script lang="ts">
  import Cut from './Cut.svelte';
  import { acrossOf, aside, eased, sum, type Point } from './draw';
  import type { Drawn } from './forms';
  let { form, on }: Drawn<'panels'> = $props();
  const { h, box, phone, at } = $derived(on), { nest, radius } = $derived(on.tokens);
  const per = $derived(Math.min(6, acrossOf(form.parts.length, box.w, h, phone ? 0.8 : 1.6))), lines = $derived(Math.ceil(form.parts.length / per)), high = $derived((h - nest * (lines - 1)) / lines);
</script>

<svg class="shapes" aria-hidden="true">
  {#each form.parts as { art }, i (i)}
    {@const line = Math.floor(i / per)}{@const row = form.parts.slice(line * per, (line + 1) * per).map(({ much }) => Math.max(1, much))}{@const n = i % per}{@const room = box.w - nest * (row.length - 1)}
    {@const x = box.x + (sum(row.slice(0, n)) / sum(row)) * room + n * nest}{@const w = (row[n]! / sum(row)) * room}{@const y = line * (high + nest)}
    {@const lean = (edge: number) => (edge === 0 || edge === row.length ? 0 : ((edge + line) % 2 ? 1 : -1) * Math.min(phone ? 9 : 26, w / 4))}{@const a = lean(n)}{@const b = lean(n + 1)}
    <Cut {art} d={eased([[x + a, y], [x + w + b, y], [x + w - b, y + high], [x - a, y + high]] as Point[], phone ? nest : radius)} x={x - Math.abs(a)} {y} w={w + Math.abs(a) + Math.abs(b)} h={high} at={i} n={i / form.parts.length} aside={aside(at, i)} fit="xMidYMin slice" />
  {/each}
</svg>

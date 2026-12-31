<!-- Who has the most, like the list at the end of a machine in an arcade. -->
<script lang="ts">
  import { useAside } from './aside.svelte';
  import { aside, LETTER } from './draw';
  import type { Drawn } from './forms';
  import Who from './Who.svelte';
  let { form, on }: Drawn<'scores'> = $props();
  const back = useAside();
  const { h, box, at } = $derived(on);
  const high = $derived(h / Math.max(3, form.parts.length)), size = $derived(Math.min(high * 1.02, box.w * 0.17)), end = $derived(box.x + box.w), longest = $derived(Math.max(...form.parts.map(({ much }) => much.length)));
  const x = $derived(box.x + size * 1.7), room = $derived(end - x - size * (longest * LETTER + 0.3));
</script>

<svg class="shapes" aria-hidden="true">
  {#each form.parts as { who: { name }, much, you }, i (i)}
    {@const y = (i + 0.5) * high + size * 0.36}{@const long = name.length * size * LETTER}
    <g class="comes" {@attach back(() => at === undefined ? !you && form.parts.some((one) => one.you) : at !== i)} data-at={i} style:--n={i / form.parts.length}>
      <text class="large ink" x={box.x} {y} style:font-size="{size}px">{i + 1}</text>
      <text class="large ink" {x} {y} style:font-size="{size}px" textLength={long > room ? room : undefined} lengthAdjust="spacingAndGlyphs">{name}</text>
      <text class="large ink" x={end} {y} style:font-size="{size}px" text-anchor="end">{much}</text>
      <rect class="hit" x={box.x} y={i * high} width={box.w} height={high} />
    </g>
  {/each}
</svg>
{#each form.parts as { who }, i (i)}<Who {who} x={box.x + size * 1.15} y={(i + 0.5) * high} size={size * 0.72} at={i} n={i / form.parts.length} aside={aside(at, i)} />{/each}

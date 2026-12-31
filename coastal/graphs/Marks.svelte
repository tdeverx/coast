<!-- A pile from its side, with everyone’s bookmark sticking out of it. -->
<script lang="ts">
  import Cut from './Cut.svelte';
  import { aside, range } from './draw';
  import type { Drawn } from './forms';
  import Who from './Who.svelte';
  let { form, on }: Drawn<'marks'> = $props();
  const { h, box, at } = $derived(on), { control, nest, edge } = $derived(on.tokens);
  const size = $derived(control), top = $derived(size + edge), one = $derived(box.w / form.parts.length), lines = $derived(Math.max(2, Math.round(one / (nest / 2)))), step = $derived(one / lines);
  const line = (x: number, n: number) => `M${(x + n * step).toFixed(1)} ${n ? top + nest : top}h${(step / 2).toFixed(1)}V${h}h${(-step / 2).toFixed(1)}Z`;
</script>

<svg class="shapes" aria-hidden="true">
  {#each form.parts as { art }, i (i)}
    {@const x = box.x + i * one}{@const all = range(lines)}{@const read = all.filter((n) => i + n / lines < form.you)}{@const rest = all.filter((n) => i + n / lines >= form.you)}{@const wide = Math.max(one, (h - top) / 1.5)}{@const place = { x: x - (wide - one) / 2, y: top, w: wide, h: h - top }}
    {#if read.length}<Cut {art} d={read.map((n) => line(x, n)).join('')} {...place} n={i / form.parts.length} aside={aside(at, i)} />{/if}
    {#if rest.length}<Cut {art} d={rest.map((n) => line(x, n)).join('')} {...place} n={i / form.parts.length} aside />{/if}
    <rect class="hit" data-at={i} {x} y="0" width={one} height={h} />
  {/each}
  {#each form.on as { at: i, far = 0 }, n (n)}{@const x = box.x + (i + far) * one}<path class="thread comes" style:--n={Math.min(1, 0.6 + n / 8)} d="M{x} {size / 2}V{h * 0.62}" />{/each}
</svg>
{#each form.on as { who, at: i, far = 0 }, n (n)}<Who {who} x={box.x + (i + far) * one} y={size / 2} {size} at={i} n={Math.min(1, 0.7 + n / 8)} />{/each}

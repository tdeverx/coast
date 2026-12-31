<!-- A block of pages from its side: a line for every page, with the cover in what was read. -->
<script lang="ts">
  import { useAside } from './aside.svelte';
  import Cut from './Cut.svelte';
  import { aside, range } from './draw';
  import type { Drawn } from './forms';
  import Pic from './Pic.svelte';
  import Words from './Words.svelte';
  let { form, on }: Drawn<'block'> = $props();
  const back = useAside();
  const { h, box, phone, at } = $derived(on), { nest, gap } = $derived(on.tokens);
  const high = $derived(h - gap - nest), cover = $derived(phone ? 0 : high * 0.66), x = $derived(box.x + (cover && cover + gap)), w = $derived(box.x + box.w - x);
  /** A line for every page, or for every few where there is no room for that. */
  const each = $derived(Math.max(1, Math.ceil(form.of / (w / 4)))), step = $derived((w / form.of) * each), here = $derived(x + (form.at / form.of) * w);
  const line = (page: number, first: boolean) => `M${(x + (page / form.of) * w).toFixed(1)} ${first ? 0 : (high * 0.06).toFixed(1)}h${(step / 2).toFixed(1)}V${high}h${(-step / 2).toFixed(1)}Z`;
</script>

<svg class="shapes" aria-hidden="true">
  {#each form.parts as { from, to }, i (i)}
    {@const own = range(Math.ceil((to - from) / each)).map((n) => from + n * each)}{@const read = own.filter((page) => page < form.at)}{@const rest = own.filter((page) => page >= form.at)}
    {#if read.length}<Cut art={form.art} d={read.map((page) => line(page, page === from)).join('')} {x} y={0} w={Math.max(here - x, high / 1.5)} h={high} at={i} n={i / form.parts.length} aside={aside(at, i)} />{/if}
    {#if rest.length}<path class="ahead comes" {@attach back(() => aside(at, i))} d={rest.map((page) => line(page, page === from)).join('')} style:--n={i / form.parts.length} />{/if}
    <rect class="hit" data-at={i} x={x + (from / form.of) * w} y="0" width={((to - from) / form.of) * w} height={high} />
  {/each}
</svg>
{#if cover}<Pic art={form.art} x={box.x} y={0} w={cover} h={high} />{/if}
{#if form.at < form.of * 0.9}<Words x={Math.max(x + 28, here)} y={h - gap} text={form.label} n={0.6} />{/if}
<Words x={box.x + box.w} y={h - gap} text={String(form.of)} side="end" quiet n={1} />

<!-- Covers on their way from dots to print. -->
<script lang="ts">
  import { aside, boxed, circle, range } from './draw';
  import Cut from './Cut.svelte';
  import type { Drawn } from './forms';
  let { form, on }: Drawn<'printed'> = $props();
  const { w, h, box, phone, at } = $derived(on), { nest, edge, radius } = $derived(on.tokens);
  const id = $props.id(), COLS = 18, ROWS = 27;
  const between = $derived(phone ? nest : edge), shown = $derived.by(() => { const all = form.parts.map((part, i) => ({ ...part, i })), here = all.findIndex(({ far }) => far < 1); return phone && all.length > 3 ? all.slice(Math.max(0, Math.min(all.length - 3, here - 1))).slice(0, 3) : all; }), many = $derived(shown.length), wide = $derived(Math.min((box.w - between * (many - 1)) / many, (h * 2) / 3)), high = $derived(wide * 1.5), left = $derived((w - wide * many - between * (many - 1)) / 2), y = $derived((h - high) / 2), step = $derived(wide / COLS), corner = $derived(wide < 88 ? nest : radius);
  /** The dots under what is printed, smaller the further away they are from it. */
  const dots = (x: number, far: number) => range(ROWS).flatMap((row) => { const away = (row + 0.5) / ROWS - far; return away <= 0 ? [] : range(COLS).map((col) => circle(x + (col + 0.5) * step, y + (row + 0.5) * step, step * (0.5 - 0.2 * Math.min(1, away * 1.4)))); }).join('');
</script>

<svg class="shapes" aria-hidden="true">
  <filter id="{id}-soft"><feGaussianBlur stdDeviation={step * 0.4} /></filter>
  {#each shown as { art, far, i }, k (i)}
    {@const x = left + k * (wide + between)}{@const off = aside(at, i)}{@const n = k / many}
    {#if far >= 1}<Cut {art} d={boxed(x, y, wide, high, corner)} {x} {y} w={wide} h={high} {n} aside={off} />
    {:else}
      {#if far * high > corner}<Cut {art} d={boxed(x, y, wide, high * far, corner, true)} {x} {y} w={wide} h={high} {n} aside={off} />{/if}
      <Cut {art} d={dots(x, far)} {x} {y} w={wide} h={high} {n} aside={off} filter="url(#{id}-soft)" />
    {/if}
    <rect class="hit" data-at={i} {x} {y} width={wide} height={high} />
  {/each}
</svg>

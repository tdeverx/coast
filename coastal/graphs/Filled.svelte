<!-- Pictures next to each other, each filled up as far as someone is, with everyone on them. -->
<script lang="ts">
  import { aside } from './draw';
  import type { Drawn } from './forms';
  import Pic from './Pic.svelte';
  import Who from './Who.svelte';
  let { form, on }: Drawn<'filled'> = $props();
  const { w, h, box, phone, at } = $derived(on), { nest, edge, control } = $derived(on.tokens);
  /** Many of them stand closer, and are cut narrower before they are lower. */
  const many = $derived(form.parts.length), between = $derived(many > 5 || phone ? nest : edge), wide = $derived(Math.min((box.w - (many - 1) * between) / many, h / 1.5)), high = $derived(Math.min(h, Math.max(wide * 1.5, h * 0.6))), left = $derived((w - many * wide - (many - 1) * between) / 2), top = $derived((h - high) / 2), size = $derived(Math.min(control, wide));
</script>

{#each form.parts as { art, far }, i (i)}{@const x = left + i * (wide + between)}{@const up = far * high}
  <Pic {art} {x} y={top} w={wide} h={high} at={i} n={i / many} dim="ahead" />
  {#if up > 1}<Pic {art} {x} y={top + high - up} w={wide} h={up} of={{ x, y: top, w: wide, h: high }} at={i} n={0.2 + (0.8 * i) / many} aside={aside(at, i)} />{/if}
{/each}
{#each form.on as { who, at: i, far = 0 }, n (n)}{@const beside = form.on.slice(0, n).filter((one) => one.at === i && Math.abs((one.far ?? 0) - far) * high < size).length}<Who {who} x={left + i * (wide + between) + wide / 2 + beside * size * 0.7} y={Math.min(top + high - size / 2, Math.max(top + size / 2, top + high * (1 - far)))} {size} at={i} n={Math.min(1, 0.6 + n / 10)} />{/each}

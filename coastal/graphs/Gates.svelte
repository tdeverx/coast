<!-- One gate behind the other, as far away as each still is. -->
<script lang="ts">
  import Cut from './Cut.svelte';
  import { aside, boxed, range } from './draw';
  import type { Drawn } from './forms';
  import { useGlide } from './glide.svelte';
  import Words from './Words.svelte';
  let { form, on }: Drawn<'gates'> = $props();
  const { w, h, at } = $derived(on), { section, gap, nest } = $derived(on.tokens);
  const end = $derived(Math.max(...form.parts.map((gate) => gate.at)) * 1.15);
  /** Where you stand. Pointed at a gate, you walk up to it. */
  const here = useGlide(() => [at === undefined ? form.from : Math.max(form.from, form.parts[at]!.at - end / 11)]), from = $derived(here.now[0]!);
  /** How large something is that is so far away. */
  const near = (hour: number) => 1 / (1 + (hour - from) / (end / 2.2)), wide = $derived(Math.min(w * 0.96, h * 2.1));
  const box = (s: number) => ({ x: w / 2 - (wide / 2) * s, y: h / 2 - (h / 2) * s, w: wide * s, h: h * s });
  const last = $derived(box(near(end)));
  const deep = (s: number) => 0.05 * Math.min(wide * s, h * s * 1.4);
</script>

<svg class="shapes" aria-hidden="true">
  {#each range(13).map((i) => (i * end) / 13).filter((hour) => hour > from).reverse() as hour (hour)}{@const s = near(hour)}{@const one = box(s)}<path class="hair comes" style:--strong={Math.min(1, s)} d={boxed(one.x, one.y, one.w, one.h, section * s)} />{/each}
  <Cut art={form.art} d={boxed(last.x, last.y, last.w, last.h, section * near(end))} {...last} n={0.6} aside={aside(at, form.parts.length - 1)} />
  {#each form.parts.map((gate, i) => ({ ...gate, i })).reverse() as { at: hour, i } (i)}
    {#if hour > from - end / 40}{@const s = near(hour)}{@const one = box(s)}{@const frame = deep(s)}
      <Cut art={form.art} d={boxed(one.x, one.y, one.w, one.h, section * s) + boxed(one.x + frame, one.y + frame, one.w - 2 * frame, one.h - 2 * frame, Math.max(0, section * s - frame))} {...one} at={i} n={0.5 - i / 6} aside={aside(at, i)} />
      <path class="hit" data-at={i} d={boxed(one.x, one.y, one.w, one.h, 0)} />
    {/if}
  {/each}
</svg>
{#each form.parts as { at: hour, label }, i (i)}{@const s = near(hour)}{#if hour > from - end / 40 && s > 0.25}<Words x={w / 2} y={h / 2 + (h * s) / 2 - deep(s) - (s > 0.6 ? gap + nest : gap)} text={label} role={s > 0.6 ? 'title' : 'small'} n={0.6} aside={aside(at, i)} />{/if}{/each}

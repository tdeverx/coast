<!-- One gate behind the other, as far away as each still is. -->
<script lang="ts">
  import Cut from './Cut.svelte';
  import { aside, boxed, range } from './draw';
  import type { Drawn } from './forms';
  import { useGlide } from './glide.svelte';
  import Words from './Words.svelte';
  let { form, on }: Drawn<'gates'> = $props();
  const { w, h, at } = $derived(on), { section, nest } = $derived(on.tokens);
  const end = $derived(Math.max(...form.parts.map((gate) => gate.at)) * 1.15);
  /** Where you stand. Pointed at a gate, you walk up to it. */
  const here = useGlide(() => [at === undefined ? form.from : Math.max(form.from, form.parts[at]!.at - end / 11)]), from = $derived(here.now[0]!);
  /** How large something is that is so far away. */
  const near = (hour: number) => 1 / (1 + (hour - from) / (end / 2.2)), wide = $derived(Math.min(w * 0.96, h * 2.1));
  const box = (s: number) => ({ x: w / 2 - (wide / 2) * s, y: h / 2 - (h / 2) * s, w: wide * s, h: h * s });
  const last = $derived(box(near(end))), far = $derived(form.parts.reduce((a, b) => (b.at > a.at ? b : a)));
  /** What a gate is called stands in a gap in its own foot, so it is on the page and never on a picture. */
  const told = (s: number) => s > 0.25;
  const deep = (s: number) => Math.max(told(s) ? 16 : 0, 0.05 * Math.min(wide * s, h * s * 1.4));
  const gap = (one: ReturnType<typeof box>, frame: number, label: string) => { const wide = label.length * 8 + 2 * nest; return `M${w / 2 - wide / 2} ${one.y + one.h - frame}h${wide}v${frame}h${-wide}Z`; };
</script>

<svg class="shapes" aria-hidden="true">
  {#each range(13).map((i) => (i * end) / 13).filter((hour) => hour > from).reverse() as hour (hour)}{@const s = near(hour)}{@const one = box(s)}<path class="hair comes" style:--strong={Math.min(1, s)} d={boxed(one.x, one.y, one.w, one.h, section * s)} />{/each}
  <Cut art={form.art} d={boxed(last.x, last.y, last.w, last.h, section * near(end)) + (told(near(far.at)) ? gap(box(near(far.at)), deep(near(far.at)), far.label) : '')} {...last} n={0.6} aside={aside(at, form.parts.length - 1)} />
  {#each form.parts.map((gate, i) => ({ ...gate, i })).reverse() as { at: hour, label, i } (i)}
    {#if hour > from - end / 40}{@const s = near(hour)}{@const one = box(s)}{@const frame = deep(s)}
      <Cut art={form.art} d={boxed(one.x, one.y, one.w, one.h, section * s) + boxed(one.x + frame, one.y + frame, one.w - 2 * frame, one.h - 2 * frame, Math.max(0, section * s - frame)) + (told(s) ? gap(one, frame, label) : '')} {...one} at={i} n={0.5 - i / 6} aside={aside(at, i)} />
      <path class="hit" data-at={i} d={boxed(one.x, one.y, one.w, one.h, 0)} />
    {/if}
  {/each}
</svg>
{#each form.parts as { at: hour, label }, i (i)}{@const s = near(hour)}{#if hour > from - end / 40 && told(s)}<Words x={w / 2} y={h / 2 + (h * s) / 2 - deep(s) / 2} middle text={label} n={0.6} aside={aside(at, i)} />{/if}{/each}

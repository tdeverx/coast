<!-- A mountain as long as all of it takes, with everyone as far up as they got. -->
<script lang="ts">
  import Cut from './Cut.svelte';
  import { aside, heightAt, ridgeOf, smooth, type Point } from './draw';
  import type { Drawn } from './forms';
  import Who from './Who.svelte';
  import Words from './Words.svelte';
  let { form, on }: Drawn<'ridge'> = $props();
  const { w, h, box, phone, at } = $derived(on), { control, nest, gap } = $derived(on.tokens);
  const id = $props.id(), whole = $derived(Math.max(form.tops.at(-1)?.at ?? 0, ...form.parts.map((one) => one.at)) * 1.07), foot = $derived(h - gap - nest), size = $derived(control), top = $derived(size * 1.5);
  const ridge = $derived(ridgeOf(form.tops.map((one) => one.at), whole)), x = (hour: number) => (hour / whole) * w, y = (share: number) => foot - share * (foot - top);
  const d = $derived(`M${smooth(ridge.map(([hour, share]): Point => [hour * w, y(share)]))}V${foot}H0Z`), wide = $derived(Math.max(foot, w * 0.56));
  /** It is bright as far as whoever is pointed at got, and else as far as you did. */
  const far = $derived(x((form.parts[at ?? -1] ?? form.parts.find((one) => one.you))?.at ?? 0));
  /** There is only room for the names where it is wide. */
  const says = (i: number) => (phone ? form.tops[i]!.label : `${form.tops[i]!.name}, ${form.tops[i]!.label}`);
  const put = (hour: number) => Math.max(box.x + size / 2, Math.min(w - box.x - size / 2, x(hour)));
</script>

<svg class="shapes" aria-hidden="true">
  <Cut art={form.art} {d} x={0} y={foot - wide} {w} h={wide} aside />
  <clipPath id="{id}-far"><rect x="0" y="0" width={far} height={h} /></clipPath><g clip-path="url(#{id}-far)"><Cut art={form.art} {d} x={0} y={foot - wide} {w} h={wide} n={0.3} /></g>
  {#each form.tops as { at: hour }, i (i)}<path class="hair comes" style:--n={0.5 + i / 8} d="M{x(hour)} {y(heightAt(ridge, hour / whole))}V{foot}" />{/each}
</svg>
{#each form.tops as { at: hour }, i (i)}{@const long = says(i).length * 6}{#if !form.tops[i + 1] || x(form.tops[i + 1]!.at - hour) > long + 12}<Words x={Math.min(x(hour), w - box.x - long / 2)} y={h - gap} text={says(i)} quiet n={0.5 + i / 8} />{/if}{/each}
{#each form.parts as { who, at: hour }, i (i)}<Who {who} x={put(hour)} y={y(heightAt(ridge, put(hour) / w)) - size / 2 + nest / 2} {size} at={i} n={Math.min(1, 0.6 + i / 8)} aside={aside(at, i)} />{/each}

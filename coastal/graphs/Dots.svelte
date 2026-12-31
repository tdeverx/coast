<!-- A picture that is made one dot at a time. -->
<script lang="ts">
  import Cut from './Cut.svelte';
  import { circle, dice, range } from './draw';
  import type { Drawn } from './forms';
  let { form, on }: Drawn<'dots'> = $props();
  const { w, h, box } = $derived(on);
  const id = $props.id(), side = $derived(Math.min(h, box.w)), step = $derived(side / form.across), x = $derived((w - side) / 2), y = $derived((h - side) / 2);
  /** Always in the same order, so one more play is one more dot and nothing else moves. */
  const order = $derived.by(() => { const any = dice(5); return range(form.across ** 2).map((i) => ({ i, late: any() })).sort((a, b) => a.late - b.late).map(({ i }) => i); });
  const d = (from: number, to: number, r: number) => order.slice(from, to).map((i) => circle(x + ((i % form.across) + 0.5) * step, y + (Math.floor(i / form.across) + 0.5) * step, step * r)).join('');
  const GROUPS = 8;
</script>

<svg class="shapes" aria-hidden="true">
  <!-- Every dot is one colour: the picture is out of focus by as much as a dot is wide. -->
  <filter id="{id}-soft"><feGaussianBlur stdDeviation={step * 0.3} /></filter>
  <path class="quiet comes" d={d(form.have, form.across ** 2, 0.14)} />
  {#each range(GROUPS) as n (n)}{@const own = d(Math.round((form.have * n) / GROUPS), Math.round((form.have * (n + 1)) / GROUPS), 0.46)}{#if own}<Cut art={form.art} d={own} {x} {y} w={side} h={side} n={n / GROUPS} filter="url(#{id}-soft)" />{/if}{/each}
</svg>

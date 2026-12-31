<!-- What is left, laid over the days to come. More of them on one day and they climb on each other. -->
<script lang="ts">
  import { aside } from './draw';
  import type { Drawn } from './forms';
  import { useGlide } from './glide.svelte';
  import Pic from './Pic.svelte';
  import Words from './Words.svelte';
  let { form, on }: Drawn<'nights'> = $props();
  const { h, box, phone, at } = $derived(on), { tight, nest, gap } = $derived(on.tokens);
  const many = $derived(form.days.length), w = $derived(box.w / many), between = $derived(phone ? tight : nest), foot = $derived(h - gap - nest), used = $derived(Math.ceil(form.parts.length / form.each));
  /** How high one of them is follows how many climb on each other. */
  const spots = useGlide(() => [Math.max(2, form.each), ...form.parts.flatMap((_, i) => [Math.floor(i / form.each), i % form.each])]);
  const high = $derived(foot / spots.now[0]!);
</script>

{#each form.days as day, n (n)}<Pic x={box.x + n * w} y={0} w={w - between} h={foot} n={n / many} />{#if w > 34 || !(n % 2)}<Words x={box.x + (n + 0.5) * w - between / 2} y={h - gap} text={day} quiet={n >= used} n={n / many} />{/if}{/each}
{#each form.parts as { art }, i (i)}<Pic {art} x={box.x + spots.now[i * 2 + 1]! * w} y={foot - (spots.now[i * 2 + 2]! + 1) * high} w={w - between} h={high - between} at={i} n={0.3 + (0.7 * i) / form.parts.length} aside={aside(at, i)} />{/each}

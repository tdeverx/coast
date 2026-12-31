<!-- One long calm way that scrolls sideways, with everyone where they are on it. It opens where you are. -->
<script lang="ts">
  import { useLink } from '../materials/linked.svelte';
  import { aside, range, type Point } from './draw';
  import type { Drawn } from './forms';
  import Pic from './Pic.svelte';
  import Who from './Who.svelte';
  let { form, on }: Drawn<'road'> = $props();
  const { w, h, box, phone, at } = $derived(on), { control } = $derived(on.tokens);
  const link = useLink(), last = $derived(form.parts.length - 1), size = $derived((phone ? 3 : 4) * control), step = $derived(size * 1.5), start = $derived(box.x + size / 2);
  /** One slow wave, the same all the way along. Its line is drawn from many points of it, so it never bends at a stop. */
  const wave = (x: number) => h / 2 - Math.sin((x / step) * 0.9) * h * 0.2;
  const place = (i: number): Point => [start + i * step, wave(i * step)];
  const line = (from: number, to: number) => `M${range(Math.ceil((to - from) * 16) + 1).map((n) => { const x = Math.min(to, from + n / 16) * step; return `${(start + x).toFixed(1)} ${wave(x).toFixed(1)}`; }).join('L')}`;
  /** It opens where you are, and goes to whichever part the keyboard is on. */
  let road = $state<HTMLElement>();
  const middle = $derived(start + form.you * step - w * (phone ? 0.5 : 0.62));
  $effect(() => { if (road) road.scrollLeft = middle; });
  $effect(() => { if (!road || at === undefined) return; const x = start + at * step, from = road.scrollLeft; if (x - size / 2 < from) road.scrollLeft = x - size; else if (x + size / 2 > from + w) road.scrollLeft = x + size - w; });
</script>

<div class="road" bind:this={road} onscroll={(event) => link.moved([event.currentTarget])}>
  <div class="all" style:width="{start + last * step + size / 2 + box.x}px">
    <svg class="shapes" aria-hidden="true">{#if form.you < last}<path class="thread off comes" d={line(Math.max(0, form.you), last)} />{/if}{#if form.you > 0}<path class="thread comes" d={line(0, form.you)} />{/if}</svg>
    {#each form.parts as { art }, i (i)}{@const [x, y] = place(i)}<Pic {art} x={x - size / 2} y={y - size / 2} w={size} h={size} round at={i} n={Math.min(1, Math.abs(i - form.you) / 8)} dim={i > form.you ? 'ahead' : undefined} aside={aside(at, i)} />{/each}
    {#each form.on as { who, at: i }, n (n)}{@const [x, y] = place(i)}{@const turn = 0.72 + form.on.slice(0, n).filter((one) => one.at === i).length * 1.05}<Who {who} x={x + (Math.cos(turn) * size) / 2} y={y + (Math.sin(turn) * size) / 2} size={control} n={Math.min(1, 0.5 + n / 10)} at={i} />{/each}
  </div>
</div>

<style>
  .road { position: absolute; inset: 0; overflow: auto hidden; overscroll-behavior-x: contain; scrollbar-width: none; touch-action: pan-x pan-y; }
  .all { position: relative; height: 100%; }
</style>

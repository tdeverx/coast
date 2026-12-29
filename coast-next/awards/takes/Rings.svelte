<!-- 4. The colours of everything that counted, a ring for each, from the inside out. No two people have the same one. -->
<script lang="ts">
  import { Text } from '../../../coastal';
  import { ease, type Drawn } from '../award';
  import { colours } from '../colours';
  let { a, g, x, near, big }: Drawn = $props();
  const many = $derived(a.wides.length), inner = 17, step = $derived((50 - inner) / many), gap = $derived(many > 16 ? (big ? 0.2 : 0) : 0.5);
  let rings = $state<string[]>([]);
  $effect(() => { let here = true; void Promise.all(a.wides.map((src) => colours(src, 18).then((all) => [...all, ...all.slice(0, -1).reverse()].join(',')))).then((all) => { if (here) rings = all; }); return () => { here = false; }; });
</script>

{#each rings as ring, i (i)}
  {@const from = inner + i * step}{@const on = ease(g, (i / many) * 0.6, (i / many) * 0.6 + 0.4)}
  <span class="ring" style:inset="{50 - from - step}%" style:background="conic-gradient({ring})" style:rotate="{i * 47 + near * x * (i + 2) * (90 / many) + (1 - on) * 160}deg" style:mask-image="radial-gradient(closest-side, transparent calc({(from / (from + step)) * 100}% + var(--u) * {gap}), #000 calc({(from / (from + step)) * 100}% + var(--u) * {gap + 0.25}), #000 99%, transparent){on < 1 ? `, conic-gradient(#000 ${on * 360}deg, transparent ${on * 360 + 1}deg)` : ''}"></span>
{/each}
<span class="n" style:font-size="calc(var(--u) * {a.n > 9 ? 17 : 22})">{Math.max(1, Math.round(a.n * ease(g, 0, 0.9)))}</span>
<style>
  .ring { position: absolute; border-radius: var(--radius-round); mask-composite: intersect; }
  .n { position: absolute; inset: 0; display: grid; place-items: center; font-family: var(--font); font-weight: 800; letter-spacing: -0.05em; font-variant-numeric: tabular-nums; }
</style>

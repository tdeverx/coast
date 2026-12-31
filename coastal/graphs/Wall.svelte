<!-- Pictures side by side, each as large as its number. -->
<script lang="ts">
  import { acrossOf, aside } from './draw';
  import type { Drawn } from './forms';
  import Pic from './Pic.svelte';
  import Words from './Words.svelte';
  let { form, on }: Drawn<'wall'> = $props();
  const { h, box, phone, at } = $derived(on), { nest, gap, tight } = $derived(on.tokens);
  const many = $derived(form.parts.length), across = $derived(acrossOf(many, box.w, h, 16 / 9)), lines = $derived(Math.ceil(many / across)), between = $derived(across > 9 ? tight : phone ? nest : gap), w = $derived((box.w - between * (across - 1)) / across), high = $derived(Math.min((h - between * (lines - 1)) / lines, w));
</script>

{#each form.parts as { art, much, label }, i (i)}
  {@const s = 0.34 + 0.66 * much}{@const x = box.x + (i % across) * (w + between) + w / 2}{@const y = Math.floor(i / across) * (high + between) + high / 2}{@const own = w * s}{@const said = own > 40 && high * s > 26}
  <Pic {art} x={x - own / 2} y={y - (high * s) / 2} w={own} h={high * s} at={i} n={i / many} dim={said ? 'words' : undefined} aside={aside(at, i)} />
  {#if said}<Words {x} {y} middle text={label} role={own > 150 && high * s > 80 ? 'hero' : own > 56 ? 'title' : 'small'} n={i / many} aside={aside(at, i)} />{/if}
{/each}

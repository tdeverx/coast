<!-- Something short about each, as large as there is room, cut out of its picture. -->
<script lang="ts">
  import { useAside } from './aside.svelte';
  import { acrossOf, aside, LETTER } from './draw';
  import type { Drawn } from './forms';
  let { form, on }: Drawn<'years'> = $props();
  const back = useAside();
  const { h, box, at, phone } = $derived(on), { nest } = $derived(on.tokens);
  const id = $props.id(), long = $derived(Math.max(...form.parts.map(({ text }) => text.length)));
  const across = $derived(phone && form.parts.length < 5 ? 1 : acrossOf(form.parts.length, box.w, h, long * LETTER)), w = $derived(box.w / across), high = $derived(h / Math.ceil(form.parts.length / across)), size = $derived(Math.min(w / (long * LETTER), high / 0.78));
</script>

<svg class="shapes" aria-hidden="true">
  {#each form.parts as { text, art }, i (i)}
    {@const x = box.x + (i % across) * w}{@const y = Math.floor(i / across) * high}{@const wide = Math.min(w - nest, size * text.length * LETTER)}
    <clipPath id="{id}-{i}"><text class="large" {x} y={y + high / 2 + size * 0.36} style:font-size="{size}px" textLength={wide} lengthAdjust="spacingAndGlyphs">{text}</text></clipPath>
    <g class="comes" {@attach back(() => aside(at, i))} style:--n={i / form.parts.length} data-at={i}><g clip-path="url(#{id}-{i})"><rect class={art ? 'quiet' : 'ink'} {x} {y} width={w} height={high} />{#if art}<image href={art} {x} {y} width={w} height={high} preserveAspectRatio="xMidYMid slice" />{/if}</g><rect class="hit" {x} {y} width={w} height={high} /></g>
  {/each}
</svg>

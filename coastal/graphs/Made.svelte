<!-- One thing said as large as the page, made of many pictures. -->
<script lang="ts">
  import { LETTER, range } from './draw';
  import type { Drawn } from './forms';
  let { form, on }: Drawn<'made'> = $props();
  const { h, box, phone } = $derived(on), { line } = $derived(on.tokens);
  const id = $props.id(), lines = $derived(phone ? form.text.split(' ') : [form.text]), high = $derived(h / lines.length), wide = $derived(phone ? 44 : 74), tall = $derived((wide * 9) / 16);
</script>

<svg class="shapes" aria-hidden="true">
  <defs><pattern id="{id}-all" width={wide * 5} height={tall * 4} patternUnits="userSpaceOnUse">{#each range(20) as i (i)}<image href={form.arts[(i * 7) % form.arts.length]} x={(i % 5) * wide} y={Math.floor(i / 5) * tall} width={wide - line} height={tall - line} preserveAspectRatio="xMidYMid slice" />{/each}</pattern></defs>
  {#each lines as says, i (i)}{@const size = Math.min(high / 0.76, box.w / (says.length * LETTER))}<text class="large comes" x={box.x} y={high * (i + 0.5) + size * 0.36} style:font-size="{size}px" textLength={Math.min(box.w, size * says.length * 0.72)} lengthAdjust="spacingAndGlyphs" fill={form.arts.length ? `url(#${id}-all)` : undefined} style:--n={i * 0.3}>{says}</text>{/each}
</svg>

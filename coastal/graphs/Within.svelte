<!-- A part in the corner of the whole it is of. -->
<script lang="ts">
  import { clamp } from './draw';
  import type { Drawn } from './forms';
  import Pic from './Pic.svelte';
  import Words from './Words.svelte';
  let { form, on }: Drawn<'within'> = $props();
  const { h, box, at } = $derived(on), { nest, gap, radius } = $derived(on.tokens);
  const whole = $derived({ x: box.x, y: 0, w: box.w, h }), part = $derived(form.parts[1]);
  /** By its area. It never gets so small that nobody can point at it. */
  const share = $derived(part ? clamp(Math.sqrt(part.much / (form.parts[0]!.much || 1)), 0.04, 1) : 0), w = $derived((box.w - nest) * share), high = $derived((h - nest) * share);
  /** Whether what it says fits in it, or stands beside it. */
  const inside = $derived(w > 160 && high > 56);
</script>

<Pic art={form.art} {...whole} at={0} dim={at === 0 ? 'top' : 'words'} />
{#if part}<Pic art={form.art} x={box.x + nest} y={h - nest - high} {w} h={high} at={1} corner={radius - nest} n={0.5} dim={at === 0 ? 'words' : inside ? 'bottom' : undefined} />{/if}
<Words x={box.x + box.w - gap} y={gap} text={form.parts[0]!.label} role="title" side="end" n={0.5} />
{#if part}<Words x={box.x + nest + (inside ? gap : w + nest)} y={h - (inside ? nest + gap + 24 : nest + Math.max(24, high))} text={part.label} role="title" side="start" n={0.8} />{/if}

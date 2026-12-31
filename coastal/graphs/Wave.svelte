<!-- One wave, loud where there is much and quiet where there is little. -->
<script lang="ts">
  import Cut from './Cut.svelte';
  import { aside, pill, sum } from './draw';
  import type { Drawn } from './forms';
  let { form, on }: Drawn<'wave'> = $props();
  const { h, box, phone, at } = $derived(on), { tight } = $derived(on.tokens);
  const step = $derived(phone ? tight : 2 * tight), whole = $derived(sum(form.parts.map(({ long }) => long)) || 1);
  /** A line for every few seconds. It rises and falls inside a part, and is as high in its middle as the part says. */
  const lines = $derived.by(() => { const all = Math.floor(box.w / step); let past = 0; return form.parts.map(({ long, much }) => { const from = Math.round((past / whole) * all); past += long; const own = Math.max(1, Math.round((past / whole) * all) - from); return Array.from({ length: own }, (_, n) => { const t = (n + 0.5) / own, share = (0.06 + 0.94 * much) * Math.pow(Math.sin(Math.PI * (0.08 + t * 0.84)), 0.6) * (0.72 + 0.28 * Math.sin((from + n) * 2.7) * Math.sin((from + n) * 0.9)); return { x: box.x + (from + n) * step, high: Math.max(step / 2, share * h) }; }); }); });
</script>

<svg class="shapes" aria-hidden="true">
  {#each lines as own, i (i)}<Cut art={form.art} d={own.map(({ x, high }) => pill(x, (h - high) / 2, step / 2, high)).join('')} x={box.x} y={(h - Math.max(box.w, h)) / 2} w={box.w} h={Math.max(box.w, h)} at={i} n={i / lines.length} aside={aside(at, i)} /><rect class="hit" data-at={i} x={own[0]!.x} y="0" width={own.length * step} height={h} />{/each}
</svg>

<!-- Bands from one picture to others, the more often the wider. The pictures at their ends lie on top of them. -->
<script lang="ts">
  import { useAside } from './aside.svelte';
  import { aside, sum } from './draw';
  import type { Drawn } from './forms';
  import Pic from './Pic.svelte';
  let { form, on }: Drawn<'flows'> = $props();
  const back = useAside();
  const { w, h, box, phone, at } = $derived(on), { nest, gap, radius } = $derived(on.tokens);
  const id = $props.id();
  const side = $derived(phone ? box.w * 0.36 : Math.min(h * 0.7, box.w * 0.4)), top = $derived((h - side) / 2), wide = $derived(phone ? box.w * 0.3 : box.w * 0.24), from = $derived(box.x + side - radius), to = $derived(box.x + box.w - wide), soft = $derived(phone ? 14 : 32), between = $derived(phone ? nest : gap);
  /** Where each band leaves and where it comes in. One that is hardly ever is still as high as a line. */
  const bands = $derived.by(() => { const least = 0.03, all = sum(form.parts.map(({ much }) => much)) || 1, parts = form.parts.map(({ much }) => Math.max(least, much / all)), whole = sum(parts), room = h - between * (parts.length - 1), leaves = side - 2 * radius; let past = 0; return parts.map((part, i) => { const a = top + radius + past * leaves, c = past * room + i * between; past += part / whole; return { a, b: top + radius + past * leaves, c, d: past * room + i * between }; }); });
</script>

<svg class="shapes" aria-hidden="true">
  <defs>
    <filter id="{id}-soft" filterUnits="userSpaceOnUse" x="0" y={-h} width={w} height={h * 3}><feGaussianBlur stdDeviation={soft} /></filter>
    <linearGradient id="{id}-on" gradientUnits="userSpaceOnUse" x1={from} x2={to}><stop offset="0.15" stop-color="white" stop-opacity="0" /><stop offset="0.8" stop-color="white" /></linearGradient>
    <mask id="{id}-over" maskUnits="userSpaceOnUse" x="0" y={-h} width={w} height={h * 3}><rect x="0" y={-h} width={w} height={h * 3} fill="url(#{id}-on)" /></mask>
  </defs>
  {#each form.parts as { art }, i (i)}
    {@const { a, b, c, d } = bands[i]!}{@const m = (from + to) / 2}{@const y = Math.min(a, c) - 2 * soft}{@const high = Math.max(b, d) - Math.min(a, c) + 4 * soft}
    <g class="comes" {@attach back(() => aside(at, i))} style:--n={0.15 + i / 12} data-at={i}>
      <clipPath id="{id}-{i}"><path d="M{from} {a}C{m} {a} {m} {c} {to} {c}H{to + radius}V{d}H{to}C{m} {d} {m} {b} {from} {b}Z" /></clipPath>
      <!-- The shape is clear. Only the pictures in it are out of focus, and one goes over into the other. -->
      <g clip-path="url(#{id}-{i})"><g filter="url(#{id}-soft)">
        <rect class="ahead" x={from - 2 * soft} {y} width={to - from + 4 * soft} height={high} />
        {#if form.art}<image href={form.art} x={from - 2 * soft} {y} width={to - from + 4 * soft} height={high} preserveAspectRatio="none" />{/if}
        {#if art}<g mask="url(#{id}-over)"><image href={art} x={from} {y} width={box.x + box.w - from + 2 * soft} height={high} preserveAspectRatio="none" /></g>{/if}
      </g></g>
    </g>
  {/each}
</svg>
{#each form.parts as { art }, i (i)}<Pic {art} x={to} y={bands[i]!.c} w={wide} h={bands[i]!.d - bands[i]!.c} at={i} n={0.4 + i / 12} aside={aside(at, i)} />{/each}
<Pic art={form.art} x={box.x} y={top} w={side} h={side} />

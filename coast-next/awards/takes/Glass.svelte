<!-- 3. A stained window with a pane for everything that counted: each episode, each night. The light behind it follows the pointer. -->
<script lang="ts">
  import { ease, part, type Drawn } from '../award';
  import { colours } from '../colours';
  import { panes, windows } from '../panes';
  let { a, g, x, y, near, big }: Drawn = $props();
  const id = $props.id(), kinds = { whole: 'round', nights: 'arch', party: 'diamond', countries: 'eight', year: 'six', own: 'shield' } as const;
  /** How far a colour is from grey. */
  const vivid = (colour: string) => { const parts = colour.match(/\d+/g)?.map(Number) ?? [0]; return Math.max(...parts) - Math.min(...parts); };
  const shape = $derived(windows[kinds[a.id]]!), cells = $derived(panes(shape, a.wides.length)), path = (points: [number, number][]) => `M${points.map(([h, v]) => `${h.toFixed(2)} ${v.toFixed(2)}`).join('L')}Z`;
  const boxes = $derived(cells.map((points) => { const hs = points.map(([h]) => h), vs = points.map(([, v]) => v), l = Math.min(...hs), t = Math.min(...vs); return { l, t, w: Math.max(...hs) - l, h: Math.max(...vs) - t, d: path(points) }; }));
  let tints = $state<string[]>([]);
  $effect(() => { let here = true; void Promise.all(a.wides.map((src, i) => colours(src, 5).then((all) => [...all].sort((p, q) => vivid(q) - vivid(p))[0]!))).then((all) => { if (here) tints = all; }); return () => { here = false; }; });
  const lit = $derived(0.25 + 0.75 * ease(g, 0.72, 1));
</script>

{#if big}<span class="floor" style:opacity={lit * 0.75} style:transform="translateX(calc(var(--u) * {-x * 14})) scaleY(0.34)"><svg viewBox="0 0 100 100">{#each boxes as { d }, i (i)}<path {d} fill={tints[i]} opacity={part(g, 0.7, 0.9)} />{/each}</svg></span>{/if}
<svg class="window" viewBox="0 0 100 100" aria-hidden="true">
  <defs>
    <radialGradient id="{id}-sun" gradientUnits="userSpaceOnUse" cx={50 + x * 34} cy={36 + y * 34} r="62"><stop offset="0" stop-color="white" stop-opacity=".95" /><stop offset=".45" stop-color="white" stop-opacity=".3" /><stop offset="1" stop-color="black" stop-opacity=".5" /></radialGradient>
    <linearGradient id="{id}-edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="white" stop-opacity=".5" /><stop offset=".4" stop-color="white" stop-opacity="0" /><stop offset="1" stop-color="black" stop-opacity=".35" /></linearGradient>
    {#each boxes as { d }, i (i)}<clipPath id="{id}-{i}"><path {d} /></clipPath>{/each}
  </defs>
  {#each boxes as { l, t, w, h, d }, i (i)}{@const from = (i / boxes.length) * 0.62}{@const on = ease(g, from, from + 0.12)}
    <g opacity={on} transform="translate({(l + w / 2) * (1 - (1.6 - on * 0.6))} {(t + h / 2) * (1 - (1.6 - on * 0.6))}) scale({1.6 - on * 0.6})">
      <g clip-path="url(#{id}-{i})"><rect x={l} y={t} width={w} height={h} fill={tints[i] ?? 'black'} /><image href={a.wides[i]} x={l} y={t} width={w} height={h} preserveAspectRatio="xMidYMid slice" opacity={big ? 0.42 : 0.3} /><rect class="tint" x={l} y={t} width={w} height={h} fill={tints[i] ?? 'transparent'} /></g>
      <path {d} fill="url(#{id}-edge)" />
    </g>
  {/each}
  <path class="sun" d={path(shape)} fill="url(#{id}-sun)" opacity={lit} />
  {#each boxes as { d }, i (i)}<path class="lead" {d} opacity={part(g, (i / boxes.length) * 0.62, (i / boxes.length) * 0.62 + 0.05)} />{/each}
  <path class="frame" d={path(shape)} opacity={ease(g, 0, 0.15)} />
</svg>

<style>
  .window { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .tint { mix-blend-mode: soft-light; }
  .sun { mix-blend-mode: overlay; }
  .lead { fill: none; stroke: var(--canvas); stroke-width: 1.5; stroke-linejoin: round; }
  .frame { fill: none; stroke: color-mix(in srgb, var(--ink) 45%, var(--canvas)); stroke-width: 1.6; stroke-linejoin: round; }
  .floor { position: absolute; inset: 66% -10% -34%; filter: blur(calc(var(--u) * 5)); }
</style>

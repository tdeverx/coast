<!-- 1. Everything is cut from the paper of the cinema ticket: the picture once more, blurred, with a sharp one on it. Only what is cut differs. -->
<script lang="ts">
  import { chance, ease, over, part, type Drawn } from '../award';
  let { a, g, x, y, near, big }: Drawn = $props();
  const id = $props.id();
  // The clapper opens, claps and bounces once. Pointed at, it opens again.
  const clap = $derived(g < 1 ? -30 * (g < 0.5 ? ease(g, 0.1, 0.4) : Math.abs(Math.cos(part(g, 0.5, 0.95) * Math.PI * 2.5)) * (1 - part(g, 0.5, 0.95)) ** 2.2) : -5 - near * 21);
  const holes = [[31, 48], [50, 48], [69, 48], [31, 66], [50, 66], [69, 66], [50, 84]] as const;
  const corn = Array.from({ length: 19 }, (_, i) => { const row = i < 7 ? 0 : i < 13 ? 1 : i < 17 ? 2 : 3, of = [7, 6, 4, 2][row]!, at = i - [0, 7, 13, 17][row]!; return { x: 50 + (at - (of - 1) / 2) * 7.6 + chance(i) * 2, y: 40 - row * 6.6 - chance(i + 40) * 2, r: chance(i + 9) * 360 }; });
  const strip = $derived(big ? -ease(g, 0.1, 1) * 44 * 9 - x * 22 : -44 - x * 22);
  const enter = $derived(ease(g, 0, 0.3));
</script>

{#snippet picture(src: string, px: number, py: number, w: number, h: number, r = 3)}
  <svg x={px} y={py} width={w} height={h}><image href={src} width={w} height={h} preserveAspectRatio="xMidYMid slice" clip-path="inset(0 round {r}px)" /></svg>
{/snippet}
{#snippet paper()}<g><image href={a.wide} x="-20" y="-10" width="140" height="120" preserveAspectRatio="xMidYMid slice" filter="url(#{id}-soft)" /><rect class="ink" width="100" height="100" /></g>{/snippet}
{#snippet number(px: number, py: number, size = 20)}<text x={px} y={py} style:font-size="{size}px">{a.n}</text>{/snippet}

<svg class="whole" viewBox="0 0 100 100" aria-hidden="true">
  <defs>
    <filter id="{id}-soft" x="0" y="0" width="1" height="1"><feGaussianBlur stdDeviation="7" edgeMode="duplicate" /></filter>
    <linearGradient id="{id}-dark" x1="0" y1="0" x2="0" y2="1"><stop offset=".35" stop-color="black" stop-opacity="0" /><stop offset="1" stop-color="black" stop-opacity=".75" /></linearGradient>
    {#if a.id === 'party'}
      <mask id="{id}-main"><rect x="8" y="6" width="84" height="66" rx="7" fill="white" /><rect x="8" y="50" width="84" height="22" fill="white" /><circle cx="8" cy="72" r="4" /><circle cx="92" cy="72" r="4" /></mask>
      <mask id="{id}-stub"><rect x="8" y="72" width="84" height="22" rx="7" fill="white" /><rect x="8" y="72" width="84" height="10" fill="white" /><circle cx="8" cy="72" r="4" /><circle cx="92" cy="72" r="4" /></mask>
    {:else if a.id === 'year'}
      <clipPath id="{id}-stick"><rect x="8" y="22" width="84" height="12" rx="3" /></clipPath><clipPath id="{id}-board"><rect x="8" y="35" width="84" height="59" rx="7" /></clipPath><clipPath id="{id}-low"><rect x="8" y="35" width="84" height="12" /></clipPath>
    {:else if a.id === 'nights'}
      <mask id="{id}-card"><rect x="16" y="4" width="68" height="92" rx="7" fill="white" />{#each holes as [hx, hy], i (i)}<circle cx={hx} cy={hy} r="7.6" />{/each}</mask>
    {:else if a.id === 'countries'}
      <mask id="{id}-tag"><path d="M38 14 H62 Q65 14 67 16 L78 28 Q80 30 80 33 V89 Q80 96 73 96 H27 Q20 96 20 89 V33 Q20 30 22 28 L33 16 Q35 14 38 14Z" fill="white" /><circle cx="50" cy="23" r="3.6" /></mask>
    {:else if a.id === 'whole'}
      <mask id="{id}-film"><rect x="2" y="22" width="96" height="56" rx="4" fill="white" />{#each { length: 14 }, i}{@const at = ((((i * 8.8 + strip) % 105.6) + 105.6) % 105.6) - 5}{#if i < 12}<rect x={at} y="25" width="4.6" height="4.6" rx="1.2" /><rect x={at} y="70.4" width="4.6" height="4.6" rx="1.2" />{/if}{/each}</mask>
      <clipPath id="{id}-frames"><rect x="2" y="22" width="96" height="56" rx="4" /></clipPath>
    {:else}
      <clipPath id="{id}-tub"><path d="M23 42 H77 L70 92 Q69.5 96 66 96 H34 Q30.500 96 30 92Z" /></clipPath>
    {/if}
  </defs>

  {#if a.id === 'party'}
    {@const off = 1 - over(g, 0.45, 0.75)}
    <g transform="translate(0 {(1 - enter) * 60})" opacity={enter}>
      <g mask="url(#{id}-main)">{@render paper()}</g>{@render picture(a.wide, 12, 10, 76, 55, 4)}
      <path class="tear" d="M15 72 H85" />
      <g transform="translate({-off * 5} {near * 2.500 + off * 16}) rotate({near * 3 + off * 14} 8 72)"><g mask="url(#{id}-stub)">{@render paper()}</g><text x="15" y="86" style:font-size="7.5px">{a.name}</text>{#each a.faces ?? [] as { name, art }, i (name)}<svg x={63 + i * 7.500} y="78.500" width="10" height="10"><image href={art} width="10" height="10" preserveAspectRatio="xMidYMid slice" clip-path="circle(4.6px at 5px 5px)" /></svg>{/each}</g>
    </g>
  {:else if a.id === 'year'}
    <g transform="translate(0 {(1 - enter) * 40 + 3})" opacity={enter}>
      <g clip-path="url(#{id}-board)">{@render paper()}<g clip-path="url(#{id}-low)">{#each { length: 8 }, i}<path class="bar" d="M{i * 15 - 6} 47 l9 -12 h7.500 l-9 12z" />{/each}</g></g>
      {@render picture(a.wide, 12, 51, 76, 39, 3.500)}<rect x="12" y="51" width="76" height="39" rx="3.500" fill="url(#{id}-dark)" />
      <text x="16" y="85" style:font-size="9px">Year 1</text>
      <g transform="rotate({clap} 11 34)"><g clip-path="url(#{id}-stick)">{@render paper()}{#each { length: 8 }, i}<path class="bar" d="M{i * 15 - 6} 22 l9 12 h7.500 l-9 -12z" />{/each}</g></g>
      <circle class="pin" cx="13" cy="35" r="1.600" />
    </g>
  {:else if a.id === 'nights'}
    <g transform="rotate({x * 3} 50 50)" opacity={enter}>
      {#each holes as [hx, hy], i (i)}{@const on = part(g, 0.2 + i * 0.1, 0.26 + i * 0.1)}<circle cx={hx} cy={hy} r="8" fill="black" />{#if on}<svg x={hx - 8} y={hy - 8} width="16" height="16"><image href={a.wides[i]} width="16" height="16" preserveAspectRatio="xMidYMid slice" clip-path="circle({8 * on}px at 8px 8px)" /></svg>{/if}{/each}
      <g mask="url(#{id}-card)">{@render paper()}</g>
      {@render number(23, 30, 28)}<text x="77" y="30" text-anchor="end" style:font-size="7.5px">{a.word}</text>
    </g>
  {:else if a.id === 'countries'}
    <g transform="rotate({x * 9 + (1 - part(g, 0.1, 1)) ** 2 * Math.cos(g * 17) * 34} 50 -8)" opacity={enter}>
      <path class="string" d="M50 23 C44 12 45 2 50 -10 C55 2 56 12 50 23" />
      <g mask="url(#{id}-tag)">{@render paper()}</g>{@render picture(a.tall, 24, 32, 52, 60, 4)}<rect x="24" y="32" width="52" height="60" rx="4" fill="url(#{id}-dark)" />
      {@render number(28, 86, 21)}
    </g>
  {:else if a.id === 'whole'}
    <g transform="rotate(-9 50 50) translate({(1 - enter) * 60} 0)" opacity={enter}>
      <g mask="url(#{id}-film)">{@render paper()}</g>
      <g clip-path="url(#{id}-frames)">{#each a.wides as src, i (i)}{@const at = i * 44 + strip + 6}{#if at > -44 && at < 100}{@render picture(src, at, 33, 40, 34, 3)}{/if}{/each}</g>
    </g>
  {:else}
    <g transform="translate(0 {(1 - enter) * 40})" opacity={enter}>
      {#each corn as { x: cx, y: cy, r }, i (i)}{@const t = part(g, 0.25 + i * 0.03, 0.55 + i * 0.022)}{@const lift = near * (2 + chance(i + 3) * 9)}{#if t}<g class="corn" transform="translate({50 + (cx - 50) * t} {60 + (cy - 60) * t - Math.sin(t * Math.PI) * 34 * chance(i + 5) - lift}) rotate({r + t * 300 + near * 40}) scale({0.4 + 0.6 * t})"><circle r="4.200" cx="-2.400" /><circle r="4.400" cx="2.200" cy="-1.600" /><circle r="3.800" cx="1" cy="3" /><circle class="shade" r="2" cx=".5" cy=".6" /></g>{/if}{/each}
      <g clip-path="url(#{id}-tub)">{@render paper()}{#each { length: 5 }, i}<path class="stripe" d="M{29 + i * 10.800} 40 h5.400 l{(2 - i) * 1.600 - 0.6} 58 h-4.200z" />{/each}</g>
      {@render picture(a.wide, 36, 54, 28, 28, 14)}
    </g>
  {/if}
</svg>

<style>
  .whole { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .ink { fill: color-mix(in srgb, var(--ink) 34%, var(--canvas)); opacity: 0.34; }
  text { fill: var(--ink); font-family: var(--font); font-weight: 800; letter-spacing: -0.03em; }
  .tear { stroke: var(--canvas); stroke-width: 0.8; stroke-dasharray: 2 2; }
  .bar, .stripe { fill: var(--ink); }
  .pin { fill: var(--canvas); }
  .string { fill: none; stroke: var(--ink); stroke-width: 0.9; }
  .corn { fill: var(--ink); }
  .shade { fill: var(--warning); opacity: 0.55; }
</style>

<!-- A heartbeat. Every beat is one thing you did: its height says how big, its spacing says how close together.
     Quiet stretches rest on the line. Nothing is ever below it. -->
<script lang="ts" module>
  export type Beat = { at: number; size: number; colour?: string };
  export type Stretch = { from: number; to: number; name: string; tick?: string };
</script>
<script lang="ts">
  import { Spring } from '../../../system/spring.svelte'; import { reduced } from '../../../system/feel'; import { scrubbing, type Scrub } from './scrub.svelte'; import Lens from './Lens.svelte';
  let { beats, stretches, span, scrub, height = 220, said, label }: { beats: Beat[]; stretches: Stretch[]; span: number; scrub: Scrub; height?: number; said: (i: number) => string; label: string } = $props();
  let width = $state(700); const id = $props.id(), at = $derived(scrub.at), base = $derived(height * .74), top = $derived(Math.max(1e-6, ...beats.map(b => b.size)));
  const X = (v: number) => v / span * width;
  const line = $derived.by(() => { let d = `M0 ${base}`; const list = [...beats].sort((a, b) => a.at - b.at); list.forEach((b, i) => {
    const x = X(b.at), room = Math.min(x - (i ? X(list[i - 1].at) : -20), (i + 1 < list.length ? X(list[i + 1].at) : width + 20) - x), w = Math.min(9, Math.max(1.4, room * .46)), h = Math.max(6, b.size / top * (base - 14));
    d += `L${(x - w).toFixed(1)} ${base}L${(x - w * .62).toFixed(1)} ${(base - h * .09).toFixed(1)}L${(x - w * .34).toFixed(1)} ${(base + h * .07).toFixed(1)}L${x.toFixed(1)} ${(base - h).toFixed(1)}L${(x + w * .36).toFixed(1)} ${(base + h * .26).toFixed(1)}L${(x + w * .62).toFixed(1)} ${base}L${(x + w).toFixed(1)} ${base}`; }); return `${d}L${width} ${base}`; });
  // The pen draws it once, like paper coming off a monitor.
  const pen = new Spring<number>(0, { response: 1.6, bounce: 0 }); $effect(() => { pen.set(1, { instant: reduced() }); });
  const here = $derived(at === null ? null : { x: X(stretches[at].from), w: X(stretches[at].to - stretches[at].from) });
  const find = (x: number) => { const v = x / width * span, i = stretches.findIndex(s => v >= s.from && v < s.to); return i < 0 ? (v < 0 ? 0 : stretches.length - 1) : i; };
</script>
<div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="plot" style:height={`${height}px`} bind:clientWidth={width} role="slider" tabindex="0" aria-label={label} aria-valuemin="1" aria-valuemax={stretches.length} aria-valuenow={(at ?? stretches.length - 1) + 1} aria-valuetext={said(at ?? stretches.length - 1)} {@attach scrubbing({ scrub, count: () => stretches.length, find })}>
    <svg width="100%" {height} aria-hidden="true">
      <defs><pattern id={`${id}p`} width="14" height="14" patternUnits="userSpaceOnUse"><path d="M14 0H0V14" /></pattern><clipPath id={`${id}a`}><rect x="0" y="-20" width={pen.current * width} height={height + 40} /></clipPath>{#if here}<clipPath id={`${id}b`}><rect x={here.x} y="-20" width={here.w} height={height + 40} /></clipPath>{/if}</defs>
      <rect width="100%" {height} fill={`url(#${id}p)`} class="paper" />
      <g clip-path={`url(#${id}a)`}><path class="glow" d={line} class:dim={!!here} /><path class="trace" d={line} class:dim={!!here} />{#if here}<g clip-path={`url(#${id}b)`}><path class="glow" d={line} /><path class="trace" d={line} /></g>{/if}</g>
      {#if pen.current < .995}<circle class="pen" cx={pen.current * width} cy={base} r="4" />{/if}
    </svg>
  </div>
  <div class="axis" aria-hidden="true">{#each stretches as s}{#if s.tick}{@const x = X((s.from + s.to) / 2)}<span style:left={`${Math.max(26, x)}px`} style:opacity={here && Math.abs(x - here.x - here.w / 2) < 52 ? 0 : 1}>{s.tick}</span>{/if}{/each}<Lens x={here ? here.x + here.w / 2 : 0} label={at === null ? '' : stretches[at].name} show={at !== null} min={0} max={width} /></div>
</div>
<style>
  svg { display: block; overflow: visible; fill: none; } pattern path { stroke: rgb(255 255 255 / .055); } .paper { mask-image: linear-gradient(transparent, #000 25% 75%, transparent); }
  .trace { stroke: #fff; stroke-width: 2.2; stroke-linejoin: round; stroke-linecap: round; transition: opacity .16s; } .glow { stroke: var(--chart-mark); stroke-width: 7; opacity: .3; filter: blur(5px); stroke-linejoin: round; transition: opacity .16s; } .trace.dim { opacity: .3; } .glow.dim { opacity: .06; } .pen { fill: #fff; filter: drop-shadow(0 0 8px var(--chart-mark)); }
</style>

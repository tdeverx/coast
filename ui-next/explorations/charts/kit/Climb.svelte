<!-- How far you have come, and when you will get there. The picture fills in under the line.
     Hold the finish and pull it: the slope changes, and with it the pace you would need. -->
<script lang="ts" module>
  export type Step = { t: number; v: number };
  export type Goal = { v: number; name: string };
</script>
<script lang="ts">
  import { untrack } from 'svelte'; import { Spring } from '../../../system/spring.svelte';
  import { scrubbing, type Scrub } from './scrub.svelte'; import Lens from './Lens.svelte'; import { clamp } from './scale'; import { reduced, useMoves } from '../../shared/feel';
  let { steps, goals, goal = $bindable(0), finish = $bindable(), pulling = $bindable(false), from, until, now, art, scrub, height = 260, dateLabel, label }: { steps: Step[]; goals: Goal[]; goal?: number; finish: number; pulling?: boolean; from: number; until: number; now: number; art: string; scrub: Scrub; height?: number; dateLabel: (t: number) => string; label: string } = $props();
  const moves = useMoves(); let width = $state(700); const id = $props.id();
  const target = $derived(goals[goal].v), top = $derived(target * 1.1);
  const tall = new Spring(untrack(() => top), untrack(() => moves.spring)), end = new Spring(untrack(() => finish), untrack(() => moves.spring)), drawn = new Spring<number>(0, { response: 1.1, bounce: 0 });
  $effect(() => { const t = top; untrack(() => tall.set(t, { instant: reduced() })); }); $effect(() => { const f = finish, hold = pulling; untrack(() => end.set(f, { instant: reduced() || hold })); });
  $effect(() => { drawn.set(1, { instant: reduced() }); });
  const X = (t: number) => (t - from) / (until - from) * width, Y = (v: number) => height - v / tall.current * height;
  const line = $derived('M' + steps.map(s => `${X(s.t).toFixed(1)} ${Y(s.v).toFixed(1)}`).join('L'));
  const last = $derived(steps.at(-1)!), area = $derived(`${line}L${X(last.t)} ${height}L${X(steps[0].t)} ${height}Z`);
  const at = $derived(scrub.at), dot = $derived(at === null ? last : steps[at]);
  const find = (x: number) => { let best = 0; steps.forEach((s, i) => { if (Math.abs(X(s.t) - x) < Math.abs(X(steps[best].t) - x)) best = i; }); return x > X(last.t) + 30 ? null : best; };
  let plot: HTMLElement;
  const day = 864e5, set = (t: number) => finish = clamp(Math.round(t / day) * day, now + day, until - day * 1);
  function grab(e: PointerEvent) { pulling = true; scrub.clear(); (e.currentTarget as Element).setPointerCapture(e.pointerId); }
  function pull(e: PointerEvent) { if (pulling) set(from + (e.clientX - plot.getBoundingClientRect().left) / width * (until - from)); }
</script>
<div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="plot" bind:this={plot} style:height={`${height}px`} bind:clientWidth={width} role="slider" tabindex="0" aria-label={label} aria-valuemin="1" aria-valuemax={steps.length} aria-valuenow={(at ?? steps.length - 1) + 1} aria-valuetext={dateLabel(dot.t)} {@attach scrubbing({ scrub, count: () => steps.length, find })}>
    <div class="under" style:clip-path={`path("${area}")`}><img src={art} alt="" draggable="false" style:clip-path={`inset(0 ${(1 - drawn.current * X(last.t) / width) * 100}% 0 0)`} /></div>
    {#each goals as g, i}{#if g.v <= tall.current * 1.02}<button type="button" class="goal" class:on={i === goal} data-own-drag style:top={`${Y(g.v)}px`} onclick={() => { goal = i; }} aria-pressed={i === goal}><span>{g.name}</span></button>{/if}{/each}
    <svg aria-hidden="true" width="100%" height={height}>
      <defs><clipPath id={id}><rect x="-4" y="-10" width={drawn.current * (X(last.t) + 6) + 4} height={height + 20} /></clipPath></defs>
      <line class="ahead" x1={X(last.t)} y1={Y(last.v)} x2={X(end.current)} y2={Y(target)} style:opacity={drawn.current > .9 ? 1 : 0} />
      <path class="line" d={line} clip-path={`url(#${id})`} />
      {#if at !== null}<line class="drop" x1={X(dot.t)} x2={X(dot.t)} y1={Y(dot.v)} y2={height} />{/if}
      <circle class="dot" cx={X(dot.t)} cy={Y(dot.v)} r="6" style:opacity={drawn.current > .9 ? 1 : 0} />
    </svg>
    <button type="button" class="finish" class:pulling data-own-drag role="slider" aria-label="When you want to finish" aria-valuemin={now} aria-valuemax={until} aria-valuenow={finish} aria-valuetext={dateLabel(finish)} style:left={`${clamp(X(end.current), 48, width - 48)}px`} style:top={`${Y(target)}px`} onpointerdown={grab} onpointermove={pull} onpointerup={() => pulling = false} onpointercancel={() => pulling = false} onkeydown={e => { if (e.key === 'ArrowLeft') set(finish - day); if (e.key === 'ArrowRight') set(finish + day); }}><svg viewBox="0 0 10 16" aria-hidden="true"><path d="M3 3v10M7 3v10" /></svg>{dateLabel(finish)}</button>
  </div>
  <div class="axis" aria-hidden="true"><span class="start" style:opacity={(at !== null && X(dot.t) < 90) || X(now) < 96 ? 0 : 1}>{dateLabel(from)}</span><span style:left={`${X(now)}px`} style:opacity={at !== null && Math.abs(X(dot.t) - X(now)) < 60 ? 0 : 1}>Today</span><Lens x={X(dot.t)} label={dateLabel(dot.t)} show={at !== null} min={0} max={width} /></div>
</div>
<style>
  .under { position: absolute; inset: 0; } img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; mask-image: linear-gradient(#000 30%, rgb(0 0 0 / .35)); }
  svg { position: absolute; inset: 0; overflow: visible; fill: none; pointer-events: none; } .line { stroke: #fff; stroke-width: 3; stroke-linejoin: round; stroke-linecap: round; } .ahead { stroke: rgb(255 255 255 / .6); stroke-width: 2.5; stroke-dasharray: .1 8; stroke-linecap: round; transition: opacity .3s; } .drop { stroke: rgb(255 255 255 / .5); stroke-width: 1; }
  .dot { fill: #fff; stroke: #0b0d13; stroke-width: 3; transition: opacity .3s; }
  .goal { position: absolute; inset-inline: 0; height: 28px; margin-top: -14px; padding: 0; border: 0; background: none; cursor: pointer; text-align: start; color: var(--chart-quiet); font: var(--chart-tick); } .goal::before { content: ''; position: absolute; inset: 13.5px 0 auto; height: 1px; background: var(--chart-hair); transition: background .16s; } .goal span { position: absolute; left: 0; bottom: 17px; text-shadow: 0 0 5px #000; } .goal.on, .goal:hover { color: #fff; } .goal.on::before { background: rgb(255 255 255 / .5); }
  .finish { position: absolute; z-index: 3; translate: -50% -50%; height: 32px; padding: 0 14px 0 26px; border: 0; border-radius: 99px; color: #fff; font: 750 12px/16px var(--chart-family); white-space: nowrap; cursor: grab; touch-action: none; background: rgb(255 255 255 / .2); backdrop-filter: blur(6px) saturate(1.4); box-shadow: var(--chart-glass-edge), 0 6px 18px rgb(0 0 0 / .4); transition: scale var(--move), background .16s; } .finish::after { content: ''; position: absolute; inset: -8px; } .finish:hover { background: rgb(255 255 255 / .28); } .pulling { cursor: grabbing; scale: 1.1; }
  .finish svg { width: 10px; height: 16px; left: 11px; top: 8px; right: auto; bottom: auto; stroke: rgb(255 255 255 / .75); stroke-width: 1.6; stroke-linecap: round; } .axis .start.start { left: 0; translate: 0 0; }
</style>

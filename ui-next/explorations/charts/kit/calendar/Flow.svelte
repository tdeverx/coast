<!-- Time as something you flick. Today sits in the middle, the past runs off to the left and the future to the right.
     A ruler underneath jumps anywhere. -->
<script lang="ts">
  import { untrack } from 'svelte'; import { Spring } from '../../../../system/spring.svelte'; import { reduced, useMoves } from '../../../../system/feel'; import { clamp } from '../scale'; import { apart, sameDay, type CalendarDay } from './days';
  let { days, today, at = $bindable(), label, said }: { days: CalendarDay[]; today: Date; at: number; label: string; said: (i: number) => string } = $props();
  const moves = useMoves(), pos = new Spring(untrack(() => at), untrack(() => ({ response: moves.spring.response * 1.4, bounce: moves.spring.bounce * .6 }))); let width = $state(800), held = $state(false), x0 = 0, p0 = 0, far = 0, v = 0, seen = 0;
  const slim = $derived(width < 560), W = $derived(slim ? 138 : 168), H = $derived(W * 1.34), side = $derived(slim ? 46 : 60), gap = $derived(W * .74);
  $effect(() => { const to = at; untrack(() => { if (!held) pos.set(to, { instant: reduced() }); }); });
  const place = (d: number) => { const a = Math.abs(d), s = Math.sign(d); return { x: s * (Math.min(a, 1) * gap + Math.max(0, a - 1) * side), turn: -s * Math.min(a, 1) * 54, z: -Math.min(a, 1) * 130, dim: Math.min(1, .28 + Math.max(0, 1 - a) * .72 + (a < 6 ? .22 : 0)) }; };
  const shown = $derived(days.map((d, i) => ({ d, i })).filter(({ i }) => Math.abs(i - pos.current) < width / 2 / side + 1));
  const to = (i: number) => at = clamp(Math.round(i), 0, days.length - 1);
  function down(e: PointerEvent) { if (e.button) return; held = true; far = 0; v = 0; seen = e.timeStamp; x0 = e.clientX; p0 = pos.current; (e.currentTarget as Element).setPointerCapture(e.pointerId); }
  function move(e: PointerEvent) { if (!held) return; const next = clamp(p0 - (e.clientX - x0) / (gap * .72), -.4, days.length - .6), dt = Math.max(1, e.timeStamp - seen); v = v * .6 + (next - pos.current) / dt * .4; seen = e.timeStamp; far = Math.max(far, Math.abs(e.clientX - x0)); pos.set(next, { instant: true }); const near = clamp(Math.round(next), 0, days.length - 1); if (near !== at) at = near; }
  function up(e: PointerEvent) { if (!held) return; held = false; if (far < 6) { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(), x = e.clientX - r.left - width / 2, a = Math.abs(x) < W / 2 ? 0 : Math.sign(x) * (1 + Math.max(0, Math.abs(x) - gap) / side); to(at + a); } else { const land = pos.current + v * 190; to(land); } pos.set(at, { instant: reduced() }); }
  function wheel(e: WheelEvent) { if (Math.abs(e.deltaX) < Math.abs(e.deltaY)) return; e.preventDefault(); const next = clamp(pos.target + e.deltaX / 90, 0, days.length - 1); pos.set(next, { instant: true }); at = Math.round(next); clearTimeout(rest); rest = setTimeout(() => pos.set(at), 140); } let rest: ReturnType<typeof setTimeout>;
  const months = $derived(days.map((d, i) => ({ d, i })).filter(({ d, i }) => !i || d.date.getDate() === 1)); let ruling = false;
  const rule = (e: PointerEvent) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); to((e.clientX - r.left) / r.width * (days.length - 1)); };
</script>
<div class="flow" bind:clientWidth={width}>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="plot" class:held style:height={`${H * 1.34}px`} role="slider" tabindex="0" aria-label={label} aria-valuemin="0" aria-valuemax={days.length - 1} aria-valuenow={at} aria-valuetext={said(at)} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onwheel={wheel} onkeydown={e => { const s = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, PageUp: -30, PageDown: 30 } as Record<string, number>)[e.key]; if (s) { e.preventDefault(); to(at + s); } if (e.key === 'Home') { e.preventDefault(); to(apart(today, days[0].date)); } }}>
    {#each shown as { d, i } (i)}{@const o = place(i - pos.current)}{@const first = d.entries[0]}{@const late = apart(d.date, today) > 0}
      <span class="leaf" class:late class:bare={!first} class:right={i - pos.current > .5} class:now={sameDay(d.date, today)} style:width={`${W}px`} style:height={`${H}px`} style:z-index={100 - Math.round(Math.abs(i - pos.current) * 3)} style:transform={`translateX(${o.x}px) translateZ(${o.z}px) rotateY(${o.turn}deg)`}><span class="skin" style:filter={`brightness(${o.dim})`}>
        {#if first}<img src={first.art} alt="" draggable="false" style:filter={first.look} />{/if}
        {#if d.entries.length > 1}<span class="more">{#each d.entries.slice(1, 4) as e}<img src={e.art} alt="" draggable="false" style:filter={e.look} />{/each}</span>{/if}
        <b>{d.date.getDate()}</b><small>{d.date.toLocaleDateString('en-GB', { weekday: 'short' })}</small>
      </span></span>{/each}
  </div>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="ruler" onpointerdown={e => { ruling = true; (e.currentTarget as Element).setPointerCapture(e.pointerId); rule(e); }} onpointermove={e => ruling && rule(e)} onpointerup={() => ruling = false} onpointercancel={() => ruling = false}>
    {#each days as d, i}<i class:full={d.entries.length} class:now={sameDay(d.date, today)} style:left={`${i / (days.length - 1) * 100}%`} style:height={`${6 + Math.min(4, d.entries.length) * 4}px`}></i>{/each}
    {#each months as m}{#if m.i / days.length < .94}<span style:left={`${m.i / (days.length - 1) * 100}%`}>{m.d.date.toLocaleDateString('en-GB', { month: 'short' })}</span>{/if}{/each}
    <span class="lens" style:left={`${clamp(pos.current / (days.length - 1), 0, 1) * 100}%`}></span>
  </div>
</div>
<style>
  .flow { display: grid; gap: 14px; overflow: hidden; margin-inline: -20px; padding-top: 6px; } .flow .plot { perspective: 900px; perspective-origin: 50% 42%; touch-action: pan-y; cursor: grab; } .held { cursor: grabbing; }
  .leaf { position: absolute; left: 50%; top: 0; translate: -50% 0; -webkit-box-reflect: below 5px linear-gradient(transparent 66%, rgb(0 0 0 / .32)); pointer-events: none; } .skin { position: absolute; inset: 0; border-radius: 16px; overflow: hidden; background: linear-gradient(#2c3242, #171b25); box-shadow: 0 0 0 1px rgb(255 255 255 / .13); } .skin > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; } .skin::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(rgb(0 0 0 / .62), transparent 52%); box-shadow: var(--chart-art-edge); }
  .late .skin > img { inset: 34% 14% 9%; width: 72%; height: 57%; border-radius: 9px; box-shadow: 0 8px 18px rgb(0 0 0 / .5); } .more { position: absolute; right: 8px; bottom: 8px; display: grid; gap: 4px; z-index: 1; } .more img { width: 30px; height: 40px; object-fit: cover; border-radius: 5px; box-shadow: 0 0 0 1px rgb(255 255 255 / .3), 0 3px 8px rgb(0 0 0 / .5); }
  b { position: absolute; z-index: 1; left: 13px; top: 9px; font: 850 38px/42px var(--chart-family); letter-spacing: -.04em; } small { position: absolute; z-index: 1; right: 13px; top: 16px; font: 700 13px/16px var(--chart-family); color: rgb(255 255 255 / .82); } .right b { left: auto; right: 13px; } .right small { right: auto; left: 13px; } .right .more { right: auto; left: 8px; } .bare b { color: rgb(255 255 255 / .5); } .now .skin { box-shadow: 0 0 0 2.500px #fff; }
  .ruler { position: relative; height: 54px; margin-inline: 20px; cursor: pointer; touch-action: none; } .ruler i { position: absolute; bottom: 24px; width: 2px; margin-left: -1px; border-radius: 9px; background: rgb(255 255 255 / .16); } .ruler .full { background: rgb(255 255 255 / .5); } .ruler i.now { background: var(--chart-mark); width: 4px; margin-left: -2px; } .ruler > span:not(.lens) { position: absolute; bottom: 0; color: var(--chart-quiet); } .lens { position: absolute; bottom: 19px; width: 26px; height: 32px; translate: -50% 0; border-radius: 10px; background: rgb(255 255 255 / .14); box-shadow: var(--chart-glass-edge), 0 3px 10px rgb(0 0 0 / .4); pointer-events: none; }
</style>

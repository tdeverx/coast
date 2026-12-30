<!-- 7. A page a day, one behind the other. Forward goes into what is coming, back into what was. -->
<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Arrow, Button, Cutout, Heads, Page, Shade, Text, screen } from '../../../coastal';
  import { useLink } from '../../../coastal/materials/linked.svelte';
  import { resized } from '../../../coastal/materials/resized';
  import { TODAY, dateOf, faceOf, long, mainOn, onDay, written } from '../data';
  import { useFoot } from '../foot';

  const link = useLink(), FROM = 0, TO = 423, BEHIND = 6;
  let size = $state.raw({ w: 0, h: 0 }), front = $state(TODAY), pages = $state<Record<number, HTMLElement>>({});
  const days = $derived(Array.from({ length: BEHIND + 3 }, (_, i) => front - 1 + i).filter((day) => day >= FROM && day <= TO));
  const wide = $derived(screen.phone ? size.w - 32 : Math.min(size.w * 0.62, (size.h - 270) * 1.65)), high = $derived(screen.phone ? Math.min(size.h - 300, wide * 1.35) : wide / 1.65);
  let at = TODAY, speed = 0, to = TODAY, held = false, runs = false, stop = () => {};
  function draw() {
    for (const [day, node] of Object.entries(pages)) {
      const off = Number(day) - at, back = Math.max(0, off), gone = Math.max(0, -off);
      const scale = 1 / (1 + back * 0.13) * (1 + gone * 0.35), lift = -(1 - 1 / (1 + back * 0.17)) * high * (screen.phone ? 0.62 : 0.72) + gone * high * 0.9;
      node.style.transform = `translate(-50%, 0) translateY(${lift.toFixed(2)}px) scale(${scale.toFixed(4)})`;
      node.style.opacity = Math.max(0, Math.min(1, 1 - gone * 1.5, BEHIND + 0.4 - off)).toFixed(3); node.style.zIndex = String(1000 - Math.round(Number(day) - FROM));
      node.style.setProperty('--far', Math.min(1, back / BEHIND).toFixed(3)); node.style.pointerEvents = gone > 0.5 ? 'none' : '';
    }
    const now = Math.min(TO, Math.max(FROM, Math.round(at))); if (now !== front) front = now;
  }
  function run() {
    if (runs) return;
    if (link.still) { at = to; return draw(); }
    runs = true;
    stop = link.run((dt) => { const t = Math.min(dt, 0.04); if (held) { runs = false; return false; } speed += ((to - at) * 58 - speed * 13.5) * t; at += speed * t; if (Math.abs(to - at) < 0.002 && Math.abs(speed) < 0.01) { at = to; draw(); runs = false; return false; } draw(); return true; });
  }
  const go = (day: number) => { to = Math.min(TO, Math.max(FROM, day)); run(); };
  $effect(() => { void size; void days; void pages; draw(); });
  onMount(() => { at = to - 3; run(); }); onDestroy(() => stop());
  let rolled = 0;
  const wheel = (event: WheelEvent) => { event.preventDefault(); rolled += (event.deltaY + event.deltaX) / 80; const by = Math.trunc(rolled); if (by) { rolled -= by; go(to + by); } };
  let last = { y: 0, t: 0 }, moved = 0;
  const down = (event: PointerEvent) => { held = true; moved = 0; speed = 0; last = { y: event.clientY, t: event.timeStamp }; };
  const drag = (event: PointerEvent) => { if (!held) return; const by = (event.clientY - last.y) / (high * 0.6), t = Math.max(1, event.timeStamp - last.t) / 1000; moved += Math.abs(event.clientY - last.y); at = Math.min(TO, Math.max(FROM, at + by)); speed = speed * 0.6 + (by / t) * 0.4; last = { y: event.clientY, t: event.timeStamp }; draw(); };
  const up = () => { if (!held) return; held = false; if (moved > 5) go(Math.round(at + speed * 0.25)); else run(); };
  const keys = (event: KeyboardEvent) => { const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key]; if (by && !(event.target as Element).closest('[role=radiogroup], nav')) { event.preventDefault(); go(to + by); } };
  const kept: Record<number, (node: HTMLElement) => () => void> = {}, keep = (day: number) => (kept[day] ??= (node) => { pages[day] = node; return () => { delete pages[day]; }; });
  const named = (day: number) => (day === TODAY ? 'Today' : day === TODAY + 1 ? 'Tomorrow' : day === TODAY - 1 ? 'Yesterday' : written(day, { weekday: 'long' }));
  const says = (day: number) => { const all = onDay(day), spent = all.reduce((n, { is, minutes }) => n + (is === 'over' ? minutes : 0), 0); return spent ? `${long(spent)}, ${all.length} ${all.length === 1 ? 'title' : 'titles'}` : all.length ? all.map(({ title, line }) => line)[0] : day < TODAY ? 'Nothing watched' : 'Nothing planned yet'; };
  useFoot(foot);
</script>

<svelte:window onkeydown={keys} onpointermove={drag} onpointerup={up} onpointercancel={up} />
{#snippet foot()}<Arrow way="back" label="The day before" onclick={() => go(to - 1)} /><Button label="Today" onclick={() => go(TODAY)} /><Arrow way="on" label="The next day" onclick={() => go(to + 1)} />{/snippet}
{#snippet all()}
  <!-- svelte-ignore a11y_no_static_element_interactions (the arrow keys and the foot do the same) -->
  <div class="days" onpointerdown={down} {@attach (node) => { node.addEventListener('wheel', wheel, { passive: false }); const off = resized(() => { size = { w: node.clientWidth, h: node.clientHeight }; }, node); return () => { off(); node.removeEventListener('wheel', wheel); }; }}>
    {#each days as day (day)}{@const main = mainOn(day)}{@const who = [...new Set(onDay(day).flatMap(({ with: who }) => who))]}
      <button type="button" class="page" data-corner style:width="{wide}px" style:height="{high}px" style:--side="{high}px" tabindex={day === front ? 0 : -1} aria-label={`${named(day)}, ${written(day, { day: 'numeric', month: 'long' })}, ${says(day)}`} {@attach keep(day)} onclick={() => { if (moved < 5 && day !== front) go(day); }}>
        {#if main}<img src={main.title.wide} alt="" draggable="false" /><span class="up"><Shade edge="top" words /></span><span class="down"><Shade edge="bottom" words /></span>{:else}<i class="free"></i>{/if}
        <span class="top"><Text role="title">{named(day)}</Text><Text role="title">{written(day, { month: 'long' })}</Text></span>
        <span class="foot"><span class="number"><Cutout large text={`${dateOf(day).getDate()}`} /></span><span class="what">{#if who.length}<Heads faces={who.map(faceOf)} />{/if}{#if main}<Text role="title" lines={1}>{main.title.name}</Text>{/if}<Text>{says(day)}</Text></span></span>
        <i class="far"></i>
      </button>{/each}
  </div>
{/snippet}
<Page hero={all} />

<style>
  .days { position: relative; height: 100svh; overflow: hidden; touch-action: none; user-select: none; }
  .page { --far: 0; --corner: calc(2 * var(--radius)); position: absolute; left: 50%; bottom: calc(var(--reach-blur) + var(--space-gap)); transform-origin: 50% 0; overflow: hidden; padding: 0; border: 0; background: var(--canvas); color: inherit; font: inherit; text-align: start; cursor: pointer; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  /* Only as high as the words on it need, so the picture between them stays as it is. */
  .up, .down { position: absolute; inset: 0 0 auto; height: min(50%, calc(1.5 * var(--reach-blur))); }
  .down { inset: auto 0 0; height: min(60%, calc(2.5 * var(--reach-blur))); }
  .free { position: absolute; inset: 0; background: var(--fill-quiet); }
  .far { position: absolute; inset: 0; background: color-mix(in srgb, var(--canvas) calc(var(--far) * 100%), transparent); pointer-events: none; }
  .top, .foot { position: absolute; inset-inline: var(--space-edge); display: flex; justify-content: space-between; gap: var(--space-gap); }
  .top { top: var(--space-edge); }
  .foot { bottom: var(--space-edge); align-items: end; }
  .number :global(.cutout.cutout) { font-size: calc(58px * 3); line-height: 0.8; }
  .what { display: grid; justify-items: end; gap: var(--space-tight); min-width: 0; text-align: end; }
</style>

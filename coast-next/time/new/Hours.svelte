<!-- 3. A day as a wheel, larger than the screen. What was watched stands on the hour it began, and the wheel turns under a hand. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { Page, Segmented, Shade, Swap, Text, screen } from '../../../coastal';
  import { resized } from '../../../coastal/materials/resized';
  import { clock, dateOf, long, titles, watches, type Title } from '../data';
  import { useField, type Spot } from '../field.svelte';
  import { useFoot } from '../foot';
  import Says from './Says.svelte';

  const parts = [{ value: 'all', label: 'Every day' }, { value: 'week', label: 'Weekdays' }, { value: 'end', label: 'Weekends' }];
  let part = $state('all'), size = $state.raw({ w: 0, h: 0 }), hour = $state(21), wheel = $state<HTMLElement>(), at = $state<Title>();
  const field = useField(), { link } = field;
  const weekend = (day: number) => [0, 6].includes(dateOf(day).getDay());
  const standing = $derived.by(() => {
    const all: { title: Title; minutes: number; times: number }[][] = Array.from({ length: 24 }, () => []);
    for (const title of titles) {
      const own = watches.filter((watch) => watch.title === title && (part === 'all' || weekend(watch.day) === (part === 'end')));
      if (own.length) all[((Math.round(own.reduce((n, { hour }) => n + hour, 0) / own.length) % 24) + 24) % 24]!.push({ title, minutes: own.reduce((n, { minutes }) => n + minutes, 0), times: own.length });
    }
    return all.map((one) => one.sort((a, b) => b.minutes - a.minutes));
  });
  /** How far the middle of the wheel is from its rim, and how large a cover on it is. */
  const round = $derived(screen.phone ? 430 : Math.max(620, size.w * 0.56)), cover = $derived(screen.phone ? 30 : Math.min(45, size.h * 0.05)), top = $derived(size.h * (screen.phone ? 0.76 : 0.8));
  const GAP = 4, ACROSS = $derived(screen.phone ? 3 : 4);
  const spots = $derived.by(() => {
    const all = new Map<string, Spot>(titles.map(({ id }) => [id, [0, -round, 0, 0, 0, 0]]));
    standing.forEach((one, h) => one.forEach(({ title }, i) => {
      const line = Math.floor(i / ACROSS), many = Math.min(ACROSS, one.length - line * ACROSS), r = round + line * (cover * 1.5 + GAP) + cover * 0.75 + 8, a = (h / 24) * 2 * Math.PI + (((i % ACROSS) - (many - 1) / 2) * (cover + GAP)) / r;
      all.set(title.id, [Math.sin(a) * r - cover / 2, -Math.cos(a) * r - cover * 0.75, cover, cover * 1.5, (a * 180) / Math.PI, 1]);
    }));
    return all;
  });
  let fresh = true;
  $effect(() => { if (!size.w) return; const all = spots; untrack(() => { field.go(all, (id) => (all.get(id)![0] + round) / round * 0.12, fresh ? new Map([...all].map(([id, [x, y, w, h, turn]]) => [id, [x * 0.8, y * 0.8, w, h, turn, 0] as const])) : undefined); fresh = false; }); });

  // The wheel itself: held by a hand it goes along, let go it rolls on and comes to rest on an hour.
  let turned = 12, speed = 0, target: number | undefined = 21, runs = false, held = false, stop = () => {};
  const write = () => { if (wheel) wheel.style.transform = `rotate(${(-turned * 15).toFixed(3)}deg)`; const now = ((Math.round(turned) % 24) + 24) % 24; if (now !== hour) { hour = now; at = undefined; } };
  function roll() {
    if (runs) return;
    if (link.still && target !== undefined) { turned = target; return write(); }
    runs = true;
    stop = link.run((dt) => {
      const t = Math.min(dt, 0.04);
      if (held) { runs = false; return false; }
      if (target === undefined) { speed *= Math.exp(-3 * t); turned += speed * t; if (Math.abs(speed) < 2.5) target = Math.round(turned + speed * 0.2); }
      else { speed += ((target - turned) * 46 - speed * 10.5) * t; turned += speed * t; if (Math.abs(target - turned) < 0.002 && Math.abs(speed) < 0.01) { turned = target; write(); runs = false; return false; } }
      write(); return true;
    });
  }
  const to = (next: number) => { target = next; roll(); };
  const near = (h: number) => { const now = target ?? turned; return h + Math.round((now - h) / 24) * 24; };
  $effect(() => { if (wheel) untrack(() => { write(); roll(); }); });
  onDestroy(() => { stop(); field.stop(); });
  let last = { x: 0, t: 0 }, moved = 0;
  const down = (event: PointerEvent) => { held = true; moved = 0; speed = 0; last = { x: event.clientX, t: event.timeStamp }; };
  const drag = (event: PointerEvent) => { if (!held) return; const by = -(event.clientX - last.x) / ((round * 2 * Math.PI) / 24), t = Math.max(1, event.timeStamp - last.t) / 1000; moved += Math.abs(event.clientX - last.x); turned += by; speed = speed * 0.6 + (by / t) * 0.4; last = { x: event.clientX, t: event.timeStamp }; write(); };
  const up = () => { if (!held) return; held = false; target = undefined; roll(); };
  let rolled = 0;
  const spin = (event: WheelEvent) => { event.preventDefault(); rolled += (event.deltaX + event.deltaY) / 90; const by = Math.trunc(rolled); if (by) { rolled -= by; to(Math.round(target ?? turned) + by); } };
  const keys = (event: KeyboardEvent) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]; if (by && !(event.target as Element).closest('[role=radiogroup], nav')) to(Math.round(target ?? turned) + by); };
  const here = $derived(standing[hour]!), minutes = $derived(here.reduce((n, one) => n + one.minutes, 0)), times = $derived(here.reduce((n, one) => n + one.times, 0));
  useFoot(foot);
</script>

<svelte:window onkeydown={keys} onpointermove={drag} onpointerup={up} onpointercancel={up} />
{#snippet foot()}<Segmented label="Which days" options={parts} bind:value={part} />{/snippet}
{#snippet all()}
  <!-- svelte-ignore a11y_no_static_element_interactions (the arrow keys turn it as well) -->
  <div class="hours" onpointerdown={down} {@attach (node) => { node.addEventListener('wheel', spin, { passive: false }); const off = resized(() => { size = { w: node.clientWidth, h: node.clientHeight }; }, node); return () => { off(); node.removeEventListener('wheel', spin); }; }}>
    <Swap by="fade" id={here[0]?.title.id ?? 'none'} what={here[0]?.title.wide ?? ''}>{#snippet children(art)}<div class="back">{#if art}<img src={art} alt="" draggable="false" />{/if}<Shade /><Shade edge="top" words /><Shade edge="bottom" solid /></div>{/snippet}</Swap>
    <Says middle big={at ? at.name : clock(hour)} line={at ? `Usually around ${clock(at.hour)}, ${long(at.hours * 60)}` : here.length ? `${times} ${times === 1 ? 'time' : 'times'}, ${long(minutes)}, mostly ${here[0]!.title.name}` : 'Nothing yet at this hour'} id={at?.id ?? `${hour}`} />
    <div class="wheel" bind:this={wheel} style:left="{size.w / 2}px" style:top="{top + round}px">
      <span class="rim" style:--round="{round}px"></span>
      {#each { length: 24 } as _, h (h)}<button type="button" class="hour" aria-label={`${clock(h)}, ${standing[h]!.length} titles`} style:transform="rotate({h * 15}deg) translateY({-round + 14}px) translateX(-50%)" onclick={() => { if (moved < 5) to(near(h)); }}><Text quiet={h !== hour}>{clock(h)}</Text></button>{/each}
      {#each titles as title (title.id)}<button type="button" class="cover" tabindex="-1" aria-label={title.name} {@attach field.keep(title.id)} onpointerenter={({ pointerType }) => { if (pointerType !== 'touch' && !held && standing[hour]!.some((one) => one.title === title)) at = title; }} onpointerleave={() => { if (at === title) at = undefined; }} onclick={() => { if (moved < 5) { const h = standing.findIndex((one) => one.some((it) => it.title === title)); if (h !== hour) to(near(h)); else at = at === title ? undefined : title; } }}><span data-corner class:aside={at ? at !== title : !here.some((one) => one.title === title)}><img src={title.tall} alt="" draggable="false" /></span></button>{/each}
    </div>
  </div>
{/snippet}
<Page hero={all} />

<style>
  .hours { position: relative; height: 100svh; overflow: hidden; touch-action: pan-y; cursor: grab; user-select: none; }
  .hours:active { cursor: grabbing; }
  .back { position: absolute; inset: 0; }
  .back img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .wheel { position: absolute; width: 0; height: 0; }
  .rim { position: absolute; left: calc(-1 * var(--round)); top: calc(-1 * var(--round)); width: calc(2 * var(--round)); height: calc(2 * var(--round)); border-radius: var(--radius-round); background: var(--canvas); }
  button { position: absolute; top: 0; left: 0; padding: 0; border: 0; background: none; color: inherit; cursor: inherit; }
  .hour { transform-origin: 0 0; padding: var(--space-nest); }
  .cover { opacity: 0; }
  .cover span { --corner: var(--space-nest); --side: var(--size-control); position: absolute; inset: 0; overflow: hidden; background: var(--canvas); }
  .cover img { width: 100%; height: 100%; object-fit: cover; display: block; transition: opacity var(--motion); }
  .aside img { opacity: var(--opacity-shade); }
</style>

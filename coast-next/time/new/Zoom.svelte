<!-- 8. One calendar and a camera. The year, a month, a week and a day are the same pictures, nearer by. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { Arrow, Heads, Page, Segmented, Shade, Text, screen } from '../../../coastal';
  import { resized } from '../../../coastal/materials/resized';
  import { TODAY, dateOf, faceOf, long, mainOn, onDay, watches, written } from '../data';
  import { useField, type Spot } from '../field.svelte';
  import { useFoot } from '../foot';
  import Says from './Says.svelte';

  type Level = 'year' | 'month' | 'week' | 'day';
  const levels: Level[] = ['year', 'month', 'week', 'day'], FROM = 90, field = useField();
  const months = Array.from({ length: 12 }, (_, i) => { const date = new Date(2026, 3 + i, 1), first = Math.round((date.getTime() - dateOf(0).getTime()) / 86400000), many = new Date(2026, 4 + i, 0).getDate(); return { i, first, many, lead: (date.getDay() + 6) % 7, name: written(first, { month: 'long' }) }; });
  const TO = months.at(-1)!.first + months.at(-1)!.many - 1, days = Array.from({ length: TO - FROM + 1 }, (_, i) => FROM + i);
  let level = $state<Level>('year'), day = $state(TODAY), size = $state.raw({ w: 0, h: 0 }), near = $state<number>();
  const monthOf = (at: number) => months.findLast(({ first }) => first <= at)!;
  type Rect = { x: number; y: number; w: number; h: number };
  const view = $derived<Rect>({ x: screen.phone ? 16 : 24, y: 196, w: size.w - (screen.phone ? 32 : 48), h: size.h - 196 - 92 });
  const across = $derived(screen.phone ? 3 : 4), rows = $derived(12 / across);
  /** Where everything stands in the year, with no camera yet. */
  const whole = $derived.by(() => {
    const gapX = screen.phone ? 14 : 36, gapY = screen.phone ? 26 : 30, w = (view.w - gapX * (across - 1)) / across, h = (view.h - gapY * rows) / rows, tiles = new Map<number, Rect>(), blocks = new Map<number, Rect>();
    for (const { i, first, many, lead } of months) {
      const x = view.x + (i % across) * (w + gapX), y = view.y + gapY + Math.floor(i / across) * (h + gapY); blocks.set(i, { x, y, w, h });
      for (let n = 0; n < many; n += 1) { const slot = lead + n; tiles.set(first + n, { x: x + (slot % 7) * (w / 7), y: y + Math.floor(slot / 7) * (h / 6), w: w / 7, h: h / 6 }); }
    }
    return { tiles, blocks };
  });
  /** What the camera looks at, and how much room is left between two days there. */
  const looks = $derived.by((): { from: Rect; to: Rect; gap: number } => {
    const month = monthOf(day), block = whole.blocks.get(month.i)!, tile = whole.tiles.get(day)!, lines = Math.ceil((month.lead + month.many) / 7);
    if (!tile || level === 'year') return { from: view, to: view, gap: screen.phone ? 1 : 2 };
    if (level === 'month') return { from: { ...block, h: (block.h / 6) * lines }, to: view, gap: screen.phone ? 4 : 8 };
    // On a phone seven days stand better three at a time, the one looked at in the middle.
    if (level === 'week') return screen.phone ? { from: { x: tile.x - tile.w * 0.6, y: tile.y, w: tile.w * 2.2, h: tile.h }, to: { ...view, x: 0, w: size.w }, gap: 8 } : { from: { x: block.x, y: tile.y, w: block.w, h: tile.h }, to: view, gap: 8 };
    return { from: tile, to: { x: 0, y: 0, w: size.w, h: size.h }, gap: 0 };
  });
  const through = ({ x, y, w, h }: Rect): Rect => { const { from, to } = looks, sx = to.w / from.w, sy = to.h / from.h; return { x: to.x + (x - from.x) * sx, y: to.y + (y - from.y) * sy, w: w * sx, h: h * sy }; };
  const inView = ({ x, y, w, h }: Rect) => x < size.w + 40 && x + w > -40 && y < size.h + 40 && y + h > -40;
  let before = new Set<string>(), shown = $state.raw(new Set<number>()), fresh = true;
  $effect(() => {
    if (!size.w) return;
    const spots = new Map<string, Spot>(), now = new Set<string>(), seen = new Set<number>(), at = level, first = monthOf(day), gap = looks.gap;
    const week = (n: number) => Math.floor((n + 3) / 7), row = whole.blocks.get(first.i)!, own = whole.tiles.get(day)!;
    // The week goes on in the month beside it, which stands somewhere else in the year.
    const beside = (n: number, tile: Rect): Rect => (at === 'week' && week(n) === week(day) ? { ...own, x: row.x + ((n + 3) - week(n) * 7) * own.w } : tile);
    for (const [n, tile] of whole.tiles) { const r = through(beside(n, tile)), is = inView(r) && (at === 'year' || (at === 'month' ? monthOf(n) === first : at === 'week' ? week(n) === week(day) : n === day)); if (is) { now.add(`${n}`); seen.add(n); } spots.set(`${n}`, [r.x + gap / 2, r.y + gap / 2, r.w - gap, r.h - gap, 0, is ? 1 : 0]); }
    for (const [i, block] of whole.blocks) { const r = through({ ...block, y: block.y - 24, h: 20 }); spots.set(`m${i}`, [r.x, r.y, Math.max(80, block.w), 20, 0, at === 'year' ? 1 : 0]); }
    untrack(() => {
      shown = new Set([...shown, ...seen]);
      // Only what is or was in sight moves, the rest is just there.
      field.go(spots, () => 0, fresh ? new Map([...spots].map(([id, [x, y, w, h]]) => [id, [size.w / 2 + (x - size.w / 2) * 1.15, size.h / 2 + (y - size.h / 2) * 1.15, w, h, 0, 0] as const])) : new Map([...spots].filter(([id]) => !id.startsWith('m') && !now.has(id) && !before.has(id))));
      fresh = false; before = now; shown = seen;
    });
  });
  onDestroy(() => field.stop());
  const press = (at: number) => { if (level === 'day') { level = 'week'; return; } day = at; level = level === 'year' ? 'month' : 'day'; };
  const step = (by: number) => { let to = day; if (level === 'day') to += by; else if (level === 'week') to += by * (screen.phone ? 1 : 7); else if (level === 'month') { const next = months[monthOf(day).i + by]; if (next) to = next.first + (next.first <= TODAY && TODAY < next.first + next.many ? TODAY - next.first : 0); } day = Math.min(TO, Math.max(FROM, to)); };
  const nearer = (by: number) => { const to = levels[levels.indexOf(level) + by]; if (to) { if (near !== undefined && by > 0) day = near; level = to; } };
  let rolled = 0, last = 0;
  const wheel = (event: WheelEvent) => { event.preventDefault(); const now = event.timeStamp; if (now - last < 260) return; rolled += event.ctrlKey ? event.deltaY * 6 : event.deltaY + event.deltaX; if (Math.abs(rolled) < 60) return; if (event.ctrlKey || Math.abs(event.deltaY) > Math.abs(event.deltaX)) nearer(rolled < 0 ? 1 : -1); else step(Math.sign(rolled)); rolled = 0; last = now; };
  // Two fingers go nearer and back, one goes on to the next.
  const fingers = new Map<number, { x: number; y: number; from: number; up: number }>(); let apart = 0, swiped = false;
  const spread = () => { const [a, b] = [...fingers.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  const down = (event: PointerEvent) => { if (event.pointerType === 'mouse') return; swiped = false; fingers.set(event.pointerId, { x: event.clientX, y: event.clientY, from: event.clientX, up: event.clientY }); apart = spread(); };
  const move = (event: PointerEvent) => { const one = fingers.get(event.pointerId); if (!one) return; one.x = event.clientX; one.y = event.clientY; const now = spread(); if (apart && now) { if (now > apart * 1.35 || now < apart / 1.35) { nearer(now > apart ? 1 : -1); apart = now; swiped = true; } } };
  const up = (event: PointerEvent) => { const one = fingers.get(event.pointerId); if (one && fingers.size === 1 && !swiped) { const by = one.x - one.from; if (Math.abs(by) > 50 && Math.abs(by) > Math.abs(one.y - one.up)) { step(by < 0 ? 1 : -1); swiped = true; } } fingers.delete(event.pointerId); apart = 0; };
  const keys = (event: KeyboardEvent) => { if (event.key === 'Escape') return nearer(-1); if ((event.target as Element).closest('[role=radiogroup]')) return; const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key]; if (by) step(by); if (event.key === 'ArrowUp') nearer(1); if (event.key === 'ArrowDown') nearer(-1); };
  const sum = (from: number, to: number) => watches.filter(({ day }) => day >= from && day <= to).reduce((n, { minutes }) => n + minutes, 0), much = (from: number, to: number) => { const spent = sum(from, to), coming = days.filter((at) => at >= Math.max(from, TODAY) && at <= to).flatMap(onDay).length; return [spent && long(spent), coming && `${coming} to come`].filter(Boolean).join(', ') || 'Nothing yet'; };
  const says = $derived.by(() => {
    if (level === 'year') return near === undefined ? { big: 'Your year', line: much(FROM, TO), id: 'year' } : { big: written(near, { day: 'numeric', month: 'long' }), line: mainOn(near)?.title.name ?? 'Nothing', id: `${near}` };
    if (level === 'month') { const { name, first, many } = monthOf(day); return { big: name, line: much(first, first + many - 1), id: name }; }
    const start = Math.floor((day + 3) / 7) * 7 - 3;
    if (level === 'week' && !screen.phone) return { big: `${written(start, { day: 'numeric', month: 'short' })} to ${written(start + 6, { day: 'numeric', month: 'short' })}`, line: much(start, start + 6), id: `week ${start}` };
    return { big: day === TODAY ? 'Today' : written(day, { weekday: 'long' }), line: `${written(day, { day: 'numeric', month: 'long' })}, ${much(day, day)}`, id: `day ${day}` };
  });
  useFoot(foot);
</script>

<svelte:window onkeydown={keys} onpointermove={move} onpointerup={up} onpointercancel={up} />
{#snippet foot()}{#if level !== 'year' && !screen.phone}<Arrow way="back" label="The one before" disabled={day <= FROM} onclick={() => step(-1)} />{/if}<Segmented label="How near" options={[{ value: 'year', label: 'Year' }, { value: 'month', label: 'Month' }, { value: 'week', label: 'Week' }, { value: 'day', label: 'Day' }]} bind:value={level} />{#if level !== 'year' && !screen.phone}<Arrow way="on" label="The next one" disabled={day >= TO} onclick={() => step(1)} />{/if}{/snippet}
{#snippet all()}
  <!-- svelte-ignore a11y_no_static_element_interactions (the arrow keys, Escape and the foot do the same) -->
  <div class="zoom" data-level={level} onpointerdown={down} {@attach (node) => { node.addEventListener('wheel', wheel, { passive: false }); const off = resized(() => { size = { w: node.clientWidth, h: node.clientHeight }; }, node); return () => { off(); node.removeEventListener('wheel', wheel); }; }}>
    <Says {...says} />
    {#each months as { i, name, first } (i)}<div class="month" {@attach field.keep(`m${i}`)}><button type="button" inert={level !== 'year'} onclick={() => { day = first; level = 'month'; }}><Text role={screen.phone ? 'small' : 'body'}>{name}</Text></button></div>{/each}
    {#each days as at (at)}{@const main = mainOn(at)}
      <button type="button" class="day" class:today={at === TODAY} class:none={!main} inert={!shown.has(at)} tabindex={level === 'year' ? -1 : 0} aria-label={`${written(at, { day: 'numeric', month: 'long' })}, ${main?.title.name ?? 'nothing'}`} {@attach field.keep(`${at}`)} onclick={() => { if (!swiped) press(at); }} onpointerenter={({ pointerType }) => { if (pointerType === 'mouse') near = at; }} onpointerleave={() => { near = undefined; }}>
        <span class="box" data-corner>{#if main}<img src={level === 'day' || level === 'week' ? main.title.wide : main.title.tall} alt="" draggable="false" />{/if}
          {#if level !== 'year' && shown.has(at)}{#if main}{#if level === 'day'}<span class="up"><Shade edge="top" words /></span><span class="down"><Shade edge="bottom" words /></span>{:else}<span class="up"><Shade edge="top" words /></span>{#if level === 'week'}<span class="down"><Shade edge="bottom" words /></span>{/if}{/if}{/if}
            {#if level !== 'day'}<span class="number"><Text role={level === 'week' ? 'title' : 'body'}>{level === 'week' ? written(at, { weekday: 'short', day: 'numeric' }) : dateOf(at).getDate()}</Text></span>{/if}
            {#if level === 'week' || level === 'day'}<span class="list">{#each onDay(at).slice(0, 6) as on (on.title.id)}<span class="on">{#if on.with.length}<Heads faces={on.with.map(faceOf)} />{/if}<Text role={level === 'day' ? 'title' : 'body'} lines={2}>{on.title.name}</Text><Text role={level === 'day' ? 'body' : 'small'}>{on.line}</Text></span>{/each}</span>{/if}{/if}</span>
      </button>{/each}
  </div>
{/snippet}
<Page hero={all} />

<style>
  .zoom { position: relative; height: 100svh; overflow: hidden; touch-action: none; user-select: none; }
  .day, .month { position: absolute; top: 0; left: 0; opacity: 0; }
  button { padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; white-space: nowrap; }
  .box { --corner: var(--radius); --side: calc(3 * var(--size-control)); position: absolute; inset: 0; overflow: hidden; white-space: normal; }
  [data-level='year'] .box { --corner: var(--space-tight); --side: var(--size-icon); }
  [data-level='day'] .box { --corner: 0px; }
  .none .box { background: var(--fill-quiet); }
  .today { z-index: 1; }
  .today .box { outline: var(--size-line) solid var(--ink); outline-offset: calc(-1 * var(--size-line)); }
  [data-level='day'] .today .box { outline: none; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  /* Only as high as the words on it need, so the picture between them stays as it is. */
  .up, .down { position: absolute; inset: 0 0 auto; height: min(60%, calc(1.5 * var(--reach-blur))); }
  .down { inset: auto 0 0; height: min(60%, calc(2.5 * var(--reach-blur))); }
  [data-level='day'] .up { height: calc(2.5 * var(--reach-blur)); }
  .number { position: absolute; top: var(--space-gap); left: var(--space-gap); }
  .list { position: absolute; inset: auto var(--space-gap) var(--space-gap); display: grid; gap: var(--space-gap); }
  [data-level='day'] .list { inset: auto var(--space-edge) calc(var(--reach-blur) + var(--space-gap)); display: flex; flex-wrap: wrap; gap: var(--space-section); }
  .on { display: grid; gap: var(--space-tight); justify-items: start; }
</style>

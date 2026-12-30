<!-- 2. The year as water: what took the most time swells and goes again, each in its own picture. Where someone points is a week. On a phone the year runs down. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { Page, Segmented, Text, screen } from '../../../coastal';
  import { useLink } from '../../../coastal/materials/linked.svelte';
  import { resized } from '../../../coastal/materials/resized';
  import { hours, long, titles, watches, written, type Kind } from '../data';
  import { useFoot } from '../foot';
  import Says from './Says.svelte';

  const WEEKS = 53, STEPS = 4, POINTS = (WEEKS - 1) * STEPS + 1, id = $props.id(), link = useLink();
  const streams = [...titles].sort((a, b) => b.hours - a.hours).slice(0, 34).map((title) => {
    const weeks = Array<number>(WEEKS).fill(0), line = Array<number>(POINTS).fill(0);
    for (const watch of watches) if (watch.title === title) { weeks[Math.floor(watch.day / 7)]! += watch.minutes; for (let i = 0; i < POINTS; i += 1) { const off = (i / STEPS - watch.day / 7) / 1.7; line[i]! += (watch.minutes / 60) * Math.exp(-off * off); } }
    const most = Math.max(...line), from = line.findIndex((n) => n > most * 0.004), to = POINTS - 1 - [...line].reverse().findIndex((n) => n > most * 0.004);
    return { title, weeks, line, from, to, peak: line.indexOf(most) };
  });
  // The ones in the middle of the year run along the middle, what comes later goes round them on either side.
  const sorted = [...streams].sort((a, b) => a.peak - b.peak), order: typeof streams = [];
  sorted.forEach((one, i) => (i % 2 ? order.push(one) : order.unshift(one)));
  const kinds = [{ value: 'all', label: 'Everything' }, { value: 'watch', label: 'Watched' }, { value: 'music', label: 'Music' }, { value: 'book', label: 'Books' }, { value: 'game', label: 'Games' }];
  const has = (of: string, kind: Kind) => of === 'all' || (of === 'watch' ? kind === 'show' || kind === 'movie' : of === kind);
  let of = $state('all'), size = $state.raw({ w: 0, h: 0 }), at = $state<{ week: number; stream?: (typeof streams)[number] }>(), bands = $state<SVGGElement[]>([]), clips = $state<SVGPathElement[]>([]);
  const much = new Map(order.map(({ title }) => [title.id, { now: 0, pace: 0 }]));
  let edges: [number[], number[]][] = [], strong = 0, stop = () => {};
  /** Smooth through all of its points. */
  const curve = (points: [number, number][]) => points.map(([x, y], i) => { if (!i) return `${x.toFixed(1)} ${y.toFixed(1)}`; const [px, py] = points[i - 1]!, m = screen.phone ? [px, (py + y) / 2, x, (py + y) / 2] : [(px + x) / 2, py, (px + x) / 2, y]; return `C${m.map((n) => n.toFixed(1)).join(' ')} ${x.toFixed(1)} ${y.toFixed(1)}`; }).join('');
  function draw() {
    const { w, h } = size, down = screen.phone, along = down ? h - 172 - 92 : w, start = down ? 172 : 0, middle = down ? w / 2 + 20 : h * 0.53, all = Array<number>(POINTS).fill(0);
    order.forEach(({ title, line }) => { const share = much.get(title.id)!.now; line.forEach((n, i) => { all[i]! += n * share; }); });
    const most = Math.max(...all, 0.01), room = down ? w - 72 : h * 0.6;
    // Swells to the room there is, and not at once when there is suddenly less of it.
    const scale = room / Math.max(most, strong * 0.35); let under = all.map((n) => (-n * scale) / 2);
    order.forEach(({ title, line, from, to }, s) => {
      const share = much.get(title.id)!.now, over = under.map((n, i) => n + line[i]! * share * scale), band = bands[s], clip = clips[s];
      edges[s] = [under, over];
      if (band && clip) {
        const place = (i: number, n: number): [number, number] => { const t = start + (i / (POINTS - 1)) * along; return down ? [middle + n, t] : [t, middle + n]; };
        const span = Array.from({ length: to - from + 1 }, (_, i) => from + i), one = span.map((i) => place(i, under[i]!)), two = span.map((i) => place(i, over[i]!)).reverse();
        band.style.display = share < 0.01 ? 'none' : '';
        clip.setAttribute('d', `M${curve(one)}L${curve(two)}Z`);
        const xs = [...one, ...two], x0 = Math.min(...xs.map(([x]) => x)), x1 = Math.max(...xs.map(([x]) => x)), y0 = Math.min(...xs.map(([, y]) => y)), y1 = Math.max(...xs.map(([, y]) => y)), image = band.firstElementChild!;
        for (const [name, value] of [['x', x0], ['y', y0], ['width', x1 - x0], ['height', y1 - y0]] as const) image.setAttribute(name, value.toFixed(1));
      }
      under = over;
    });
    strong = strong || most;
  }
  $effect(() => {
    void size; void bands.length; const now = of;
    if (!size.w) return;
    untrack(() => {
      stop();
      if (link.still) { for (const { title } of order) much.get(title.id)!.now = has(now, title.kind) ? 1 : 0; return draw(); }
      let passed = 0;
      stop = link.run((dt) => {
        passed += dt; let on = false;
        // by hand: water is slower than anything one presses, and comes from the left
        order.forEach(({ title, peak }) => { const one = much.get(title.id)!, to = passed > (peak / POINTS) * 0.5 && has(now, title.kind) ? 1 : passed > (peak / POINTS) * 0.5 ? 0 : one.now; const t = Math.min(dt, 0.04); one.pace += ((to - one.now) * 34 - one.pace * 9) * t; one.now = Math.max(0, one.now + one.pace * t); if (Math.abs(to - one.now) > 0.002 || Math.abs(one.pace) > 0.002) on = true; });
        draw(); return on || passed < 0.6;
      });
    });
  });
  onDestroy(() => stop());
  function point(event: PointerEvent) {
    const { w, h } = size, down = screen.phone, t = down ? (event.offsetY - 172) / (h - 264) : event.offsetX / w, n = down ? event.offsetX - w / 2 - 20 : event.offsetY - h * 0.53, i = Math.min(POINTS - 1, Math.max(0, Math.round(t * (POINTS - 1))));
    if (!(t >= 0 && t <= 1)) return void (at = undefined);
    at = { week: Math.round(i / STEPS), stream: order.find((_, s) => edges[s] && n >= edges[s]![0][i]! && n <= edges[s]![1][i]!) };
  }
  const shown = $derived(streams.filter(({ title }) => has(of, title.kind))), total = $derived(titles.filter(({ kind }) => has(of, kind)).reduce((n, { hours }) => n + hours, 0));
  const says = $derived.by(() => {
    if (!at) return { big: `${Math.round(total)} hours`, line: of === 'all' ? 'This year, as it came and went' : `${Math.round((total / hours) * 100)}% of your year`, id: of };
    const { week, stream } = at, begins = written(week * 7, { day: 'numeric', month: 'long' }), spent = watches.filter(({ day, title }) => Math.floor(day / 7) === week && has(of, title.kind)).reduce((n, { minutes }) => n + minutes, 0);
    return stream ? { big: stream.title.name, line: `${stream.weeks[week] ? `${long(stream.weeks[week]!)} in the week of ${begins}` : `Around ${begins}`}, ${Math.round(stream.title.hours)} hours in all`, id: stream.title.id } : { big: long(spent), line: `The week of ${begins}`, id: `week ${week}` };
  });
  const months = Array.from({ length: 12 }, (_, i) => ({ name: written(Math.round(i * 30.44) + 5, { month: 'short' }), at: (i * 30.44) / 364 }));
  useFoot(foot);
</script>

{#snippet foot()}<Segmented label="What of it" options={kinds} bind:value={of} />{/snippet}
{#snippet all()}<div class="tide" class:down={screen.phone} {@attach (node) => resized(() => { size = { w: node.clientWidth, h: node.clientHeight }; }, node)}>
  <Says {...says} />
  <!-- svelte-ignore a11y_no_static_element_interactions (every week is said in the line under the number) -->
  <svg role="img" aria-label={`${Math.round(total)} hours over the year, mostly ${shown[0]?.title.name}`} onpointermove={point} onpointerdown={point} onpointerleave={() => { at = undefined; }}>
    <defs>{#each order as { title }, s (title.id)}<clipPath id="{id}-{s}"><path bind:this={clips[s]} /></clipPath>{/each}</defs>
    {#each order as stream, s (stream.title.id)}<g bind:this={bands[s]} clip-path="url(#{id}-{s})" class:aside={at?.stream && at.stream !== stream}><image href={stream.title.wide} preserveAspectRatio="xMidYMid slice" /></g>{/each}
  </svg>
  {#if at}<span class="line" style:--at={at.week / (WEEKS - 1)}></span>{/if}
  <div class="months">{#each months as { name, at } (name)}<span style:--at={at}><Text role="small" quiet>{name}</Text></span>{/each}</div>
</div>{/snippet}
<Page hero={all} />

<style>
  .tide { position: relative; height: 100svh; overflow: hidden; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: pan-x; }
  g { transition: opacity var(--motion); pointer-events: none; }
  .aside { opacity: var(--opacity-off); }
  .line { position: absolute; top: calc(var(--reach-blur) + 2 * var(--space-section)); bottom: calc(var(--reach-blur) + var(--space-gap)); left: calc(var(--at) * 100%); width: var(--size-line); background: linear-gradient(transparent, var(--ink), transparent); pointer-events: none; }
  .months { position: absolute; inset: auto 0 calc(var(--reach-blur) - var(--space-gap)); height: var(--space-gap); pointer-events: none; }
  .months span { position: absolute; left: calc(var(--at) * 100% + var(--space-edge)); }
  .down svg { touch-action: pan-y; }
  .down .months { inset: 172px auto 92px var(--space-edge); height: auto; }
  .down .months span { left: 0; top: calc(var(--at) * 100%); }
  .down .line { top: calc(172px + var(--at) * (100% - 264px)); bottom: auto; left: 0; width: 100%; height: var(--size-line); background: linear-gradient(to right, transparent, var(--ink), transparent); }
</style>

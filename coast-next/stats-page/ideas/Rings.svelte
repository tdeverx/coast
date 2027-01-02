<!--
  13. Rings. You as a tree, cut through: one ring for every year, January at the top, as thick in every month as that month was full.
  Each month is cut out of what it had the most of. It grows from the middle when it comes, and what is pointed at says what it was.
-->
<script lang="ts">
  import { Segmented, screen } from '../../../coastal';
  import Words from '../../../coastal/graphs/Words.svelte';
  import type { On } from '../../../coastal/graphs/forms';
  import { clamp, polar, range } from '../../item-stats/lib/draw';
  import { useGlide } from '../../item-stats/lib/glide.svelte';
  import { useFoot } from '../foot';
  import Notes from '../lib/Notes.svelte';
  import Says from '../lib/Says.svelte';
  import Stand from '../lib/Stand.svelte';
  import { items, lasted, months, most, plays, time, years, type Kind } from '../lib/data';

  const does = [{ value: 'all', label: 'Everything', verb: 'with Coast' }, { value: 'watched', label: 'Watched', verb: 'watched', kinds: ['movie', 'show'] }, { value: 'listened', label: 'Listened', verb: 'listened', kinds: ['music'] }, { value: 'read', label: 'Read', verb: 'read', kinds: ['book', 'comic'] }, { value: 'played', label: 'Played', verb: 'played', kinds: ['game'] }] as { value: string; label: string; verb: string; kinds?: Kind[] }[];
  let how = $state('all'), at = $state<number>(), w = $state(0), h = $state(0), begun = $state(false);
  const now = $derived(does.find(({ value }) => value === how)!), all = $derived(plays.filter(({ item }) => !now.kinds || now.kinds.includes(items[item]!.kind)));
  const cells = $derived.by(() => { const sorted = range(96).map((): typeof plays => []); for (const one of all) sorted[(one.year - 2019) * 12 + one.month]!.push(one); return sorted.map((own) => ({ min: time(own), top: most(own, ({ item }) => item)[0] })); });
  const phone = $derived(screen.phone), full = $derived(phone ? Math.min(w / 2 - 12, (h - 320) / 2) : Math.min(w * 0.36, h / 2 - 44)), mid = $derived(phone ? { x: w / 2, y: h / 2 + 20 } : { x: w * 0.6, y: h / 2 + 6 });
  /** How thick each month is, of the whole. The thickest turn round is the whole. */
  const thick = $derived.by(() => { const least = Math.max(...cells.map(({ min }) => min)) * 0.06, raw = cells.map(({ min }) => min + least), turns = range(12).map((m) => range(8).reduce((sum, y) => sum + raw[y * 12 + m]!, 0)), most = Math.max(...turns); return raw.map((n) => n / most); });
  const wide = useGlide(() => thick.map((n) => n * 1000)), grown = useGlide(() => [begun ? 9 : 0]);
  $effect(() => { const wait = setTimeout(() => { begun = true; }, 200); return () => clearTimeout(wait); });
  const EACH = 10;
  /** How thick a year is at a turn, flowing from the middle of one month to that of the next, and December into January. */
  const deep = (year: number, turn: number) => { const m = turn * 12 - 0.5, a = Math.floor(m), t = m - a, s = t * t * (3 - 2 * t), of = (i: number) => wide.now[year * 12 + ((i + 12) % 12)]! / 1000; return (of(a) * (1 - s) + of(a + 1) * s) * clamp(grown.now[0]! - year); };
  const edges = $derived.by(() => { const core = 0.05, sum = range(12 * EACH).map(() => core), done = [[...sum]]; for (const year of range(8)) { for (const i of range(12 * EACH)) sum[i]! += deep(year, i / (12 * EACH)) * (1 - core); done.push([...sum]); } return done.map((one) => one.map((n) => n * full)); });
  const shape = (i: number) => {
    const year = Math.floor(i / 12), from = (i % 12) * EACH, inner = edges[year]!, outer = edges[year + 1]!, gap = phone ? 0.6 : 1.1, point = (ring: number[], s: number, off: number) => { const r = Math.max(1, ring[(from + s) % (12 * EACH)]! + off), cut = (s === 0 ? gap : s === EACH ? -gap : 0) / r / 2 / Math.PI; const [x, y] = polar(mid.x, mid.y, r, (from + s) / (12 * EACH) + cut); return `${x.toFixed(1)} ${y.toFixed(1)}`; };
    return `M${range(EACH + 1).map((s) => point(inner, s, gap)).join('L')}L${range(EACH + 1).reverse().map((s) => point(outer, s, -gap)).join('L')}Z`;
  };
  const boxes = (i: number) => { const year = Math.floor(i / 12), turn = ((i % 12) + 0.5) / 12, at = (i % 12) * EACH + EACH / 2, inner = edges[year]![at]!, outer = edges[year + 1]![at]!, [x, y] = polar(mid.x, mid.y, (inner + outer) / 2, turn), side = Math.max(outer - inner, outer * 0.53) + 8; return { x: x - side / 2, y: y - side / 2, side }; };
  const says = $derived.by(() => {
    const sum = time(all);
    if (at === undefined) return { big: `${years.length} rings`, line: `${lasted(sum)} ${now.verb} since ${years[0]}, a ring a year, January at the top` };
    const { min, top } = cells[at]!; return { big: `${months[at % 12]} ${2019 + Math.floor(at / 12)}`, line: top ? `${lasted(min)} ${now.verb}, mostly ${items[top.key]!.name}` : `Nothing ${now.verb}` };
  });
  const lit = $derived(at === undefined ? undefined : Math.floor(at / 12));
  useFoot(foot);
</script>

{#snippet foot()}<Segmented label="What counts" options={does.map(({ value, label }) => ({ value, label }))} value={how} onchange={(to) => { how = to; at = undefined; }} />{/snippet}
{#snippet tree(stage: On)}
  <svg class="shapes" aria-hidden="true">
    {#each cells as { top }, i (i)}{#if grown.now[0]! > Math.floor(i / 12)}{@const box = boxes(i)}{@const one = top && items[top.key]!}
      <g data-at={i} class="month" class:far={at !== undefined && at !== i && lit !== Math.floor(i / 12)} class:near={at !== undefined && at !== i && lit === Math.floor(i / 12)}><clipPath id="month-{i}"><path d={shape(i)} /></clipPath><g clip-path="url(#month-{i})"><rect class="quiet" x={box.x} y={box.y} width={box.side} height={box.side} />{#if one}<image href={one.art} x={box.x} y={box.y} width={box.side} height={box.side} preserveAspectRatio="xMidYMid slice" />{/if}</g></g>
    {/if}{/each}
  </svg>
  {#if !stage.phone}{#each range(8) as y (y)}{#if lit === y}{@const r = (edges[y]![0]! + edges[y + 1]![0]!) / 2}<Words x={mid.x} y={mid.y - r} middle text={String(2019 + y)} role={edges[y + 1]![0]! - edges[y]![0]! > 26 ? 'title' : 'small'} />{/if}{/each}{/if}
{/snippet}

<div class="page" bind:clientWidth={w} bind:clientHeight={h}>
  <Says {...says} />
  {#if w}<Stand full label="Your years as the rings of a tree" bind:at count={96}>{#snippet children(stage)}{@render tree(stage)}{/snippet}</Stand>{/if}
  <Notes needs="Needs nothing new for what you watch and listen to. Books outside Coast’s reader have pages, not hours, so those are an estimate. Steam keeps no months." widget="As a widget: the tree, growing by a month at a time." />
</div>

<style>
  .page { position: relative; pointer-events: auto; height: 100svh; overflow: hidden; }
  .month { transition: opacity var(--motion); }
  .near { opacity: var(--opacity-rest); }
  .far { opacity: var(--opacity-off); }
</style>

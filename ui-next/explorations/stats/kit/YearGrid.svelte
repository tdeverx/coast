<!-- Every day of a year as a tile, week by week, as large as the space allows. Too narrow for a year, it keeps the end of it. -->
<script lang="ts">
  let { values, last, first, stops, on = null, months = false }: { values: number[]; /** Today. */ last: number; first: Date; stops: number[]; on?: number | null; months?: boolean } = $props();
  let w = $state(500), h = $state(110); const lead = $derived((first.getDay() + 6) % 7), weeks = $derived(Math.ceil((values.length + lead) / 7)), gap = 3, room = $derived(h - (months ? 24 : 0));
  // Two halves when a year in one line would be too small to touch.
  const lines = $derived(room / (w / weeks * 7) > 2.3 ? 2 : 1), per = $derived(Math.ceil(weeks / lines)), size = $derived(Math.max(9, w / per)), shown = $derived(Math.min(per, Math.floor(w / size + .01))), tall = $derived(Math.min((room - (lines - 1) * 24) / 7 / lines, size * 1.5));
  const tone = (v: number) => v ? 1 + stops.filter(s => v >= s).length : 0;
  const tiles = $derived(values.map((v, n) => { const k = n + lead, wk = Math.floor(k / 7), line = Math.floor(wk / per); return { n, v, x: (wk % per - (lines === 1 ? Math.max(0, Math.min(weeks - shown, Math.floor((last + lead) / 7) - shown + 1)) : 0)) * size, y: line * (tall * 7 + 24) + (k % 7) * tall, wk }; }).filter(t => t.x >= 0 && t.x < w - 2));
  const names = $derived(tiles.filter(t => { const d = new Date(+first + t.n * 864e5 + 36e5); return d.getDate() === 1 && t.x < w - 24; }).map(t => ({ x: t.x, y: t.y - ((t.n + lead) % 7) * tall + tall * 7, text: new Date(+first + t.n * 864e5 + 36e5).toLocaleDateString('en-GB', { month: 'short' }) })));
</script>
<div class="year" bind:clientWidth={w} bind:clientHeight={h}>{#each tiles as t (t.n)}<i data-day={t.n} data-tone={t.n > last ? 'later' : tone(t.v)} class:on={on === t.n} style:transform={`translate(${t.x}px, ${t.y}px)`} style:width={`${size - gap}px`} style:height={`${tall - gap}px`}></i>{/each}{#if months}{#each names as m}<span style:transform={`translate(${m.x}px, ${m.y}px)`}>{m.text}</span>{/each}{/if}</div>
<style>
  .year { position: absolute; inset: 0; } i { position: absolute; left: 0; top: 0; border-radius: min(5px, 28%); } i::before { content: ''; position: absolute; inset: -1.500px; } [data-tone='0'] { background: rgb(255 255 255 / .07); } [data-tone='1'] { background: rgb(255 255 255 / .22); } [data-tone='2'] { background: rgb(255 255 255 / .42); } [data-tone='3'] { background: rgb(255 255 255 / .66); } [data-tone='4'] { background: rgb(255 255 255 / .94); } [data-tone=later] { box-shadow: inset 0 0 0 1px rgb(255 255 255 / .1); } .on { z-index: 1; box-shadow: 0 0 0 2px #05060a, 0 0 0 4px #fff !important; }
  span { position: absolute; left: 0; top: 0; font: 650 12px/24px var(--font-sans); color: rgb(255 255 255 / .66); pointer-events: none; }
</style>

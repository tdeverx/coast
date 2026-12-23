<!-- A year of tiles. Open a month and its tiles grow into a calendar of what you had on. -->
<script lang="ts" module>
  export type Day = { date: Date; value: number; art?: string; future?: boolean };
</script>
<script lang="ts">
  import { scrubbing, type Scrub } from './scrub.svelte'; import { clamp, minutes } from './scale';
  let { days, month = $bindable(null), scrub, stops, format = minutes, label }: { days: Day[]; month?: number | null; scrub: Scrub; stops: number[]; format?: (v: number) => string; label: string } = $props();
  let width = $state(700);
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const monday = (d: Date) => (d.getDay() + 6) % 7, head = 28;
  const first = $derived(days[0].date), lead = $derived(monday(first));
  const july = $derived(days.findIndex(d => d.date.getMonth() === 6)), julyLead = $derived(monday(days[july].date));
  // The year is two rows of weeks, January to June and July to December.
  const cols = $derived(Math.max(Math.ceil((july + lead) / 7), Math.ceil((days.length - july + julyLead) / 7)));
  const pitch = $derived(width / cols), half = $derived(7 * pitch + head);
  const seats = $derived(days.map((d, i) => { const low = i < july, k = low ? i + lead : i - july + julyLead; return { x: Math.floor(k / 7) * pitch, y: (low ? 0 : half + 12) + head + (k % 7) * pitch }; }));
  const yearHeight = $derived(2 * half + 12);
  const opened = $derived(month === null ? -1 : days.findIndex(d => d.date.getMonth() === month));
  const openLead = $derived(opened < 0 ? 0 : monday(days[opened].date)), openCount = $derived(opened < 0 ? 0 : days.filter(d => d.date.getMonth() === month).length);
  const rows = $derived(Math.ceil((openLead + openCount) / 7)), cw = $derived(width / 7), ch = $derived((yearHeight - head) / rows);
  const box = $derived(days.map((d, i) => {
    if (month === null) return { x: seats[i].x + pitch * .07, y: seats[i].y + pitch * .07, w: pitch * .86, h: pitch * .86 };
    const k = i - opened + openLead;
    if (d.date.getMonth() === month) return { x: (k % 7) * cw + 3, y: head + Math.floor(k / 7) * ch + 3, w: cw - 6, h: ch - 6 };
    return { x: i < opened ? -40 : width + 10, y: clamp(seats[i].y, 0, yearHeight - 30), w: pitch * .86, h: pitch * .86 };
  }));
  const step = (v: number) => v <= 0 ? 0 : 1 + stops.filter(s => v >= s).length;
  const most = $derived(Math.max(...days.map(d => d.value)));
  const at = $derived(scrub.at);
  const find = (x: number, y: number) => {
    if (y < 0) return null;
    if (month !== null) { const k = Math.floor((y - head) / ch) * 7 + clamp(Math.floor(x / cw), 0, 6) - openLead; return y < head || k < 0 || k >= openCount ? null : opened + k; }
    const low = y < half + 6, top = low ? head : half + 12 + head; if (y < top - 2) return null;
    const k = clamp(Math.floor(x / pitch), 0, cols - 1) * 7 + clamp(Math.floor((y - top) / pitch), 0, 6), i = low ? k - lead : k - julyLead + july;
    return low ? (i < 0 || i >= july ? null : i) : (i < july || i >= days.length ? null : i);
  };
  const near = (i: number) => { if (at === null || month !== null) return 1; if (i === at) return 1.75; const d = Math.hypot(seats[i].x - seats[at].x, seats[i].y - seats[at].y) / pitch; return d < 1.5 ? 1.16 : 1; };
  const said = $derived(at === null ? '' : `${days[at].date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}, ${format(days[at].value)}`);
</script>
<div bind:clientWidth={width}>
  <div class="months" style:height={`${yearHeight}px`}>
    {#each names as m, i}{@const f = days.findIndex(d => d.date.getMonth() === i)}{@const k = f < july ? f + lead : f - july + julyLead}
      <button type="button" class="month" class:hide={month !== null} tabindex={month === null ? 0 : -1} style:left={`${Math.ceil(k / 7) * pitch}px`} style:top={`${i < 6 ? 0 : half + 12}px`} onclick={() => { scrub.clear(); month = i; }} aria-label={`Open ${m}`}>{m}</button>{/each}
    {#each letters as l, i}<span class="letter" class:hide={month === null} style:left={`${(i + .5) * cw}px`}>{l}</span>{/each}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="plot" class:open={month !== null} role="slider" tabindex="0" aria-label={label} aria-valuemin="1" aria-valuemax={days.length} aria-valuenow={(at ?? 0) + 1} aria-valuetext={said || 'Nothing chosen'}
      {@attach scrubbing({ scrub, count: () => days.length, find, step: (from, key) => { const across = month === null ? 7 : 1, down = month === null ? 1 : 7, d = key === 'ArrowRight' ? across : key === 'ArrowLeft' ? -across : key === 'ArrowDown' ? down : -down; const to = clamp(from + d, 0, days.length - 1); return month === null ? to : clamp(to, opened, opened + openCount - 1); } })}>
      {#each days as d, i (i)}{@const b = box[i]}
        <span class="day" data-step={step(d.value)} class:later={d.future} class:mine={month !== null && d.date.getMonth() === month} class:lit={at === i} class:back={month !== null && at !== null && at !== i} style:width={`${b.w}px`} style:height={`${b.h}px`} style:transform={`translate(${b.x}px, ${b.y}px) scale(${near(i)})`} style:z-index={at === i ? 2 : undefined}>
          {#if month !== null && d.date.getMonth() === month}{#if d.art && d.value}<img src={d.art} alt="" draggable="false" />{/if}<b>{d.date.getDate()}</b>{#if d.value}<i style:width={`${d.value / most * 100}%`}></i>{/if}{/if}
        </span>{/each}
    </div>
  </div>
  <div class="scale" class:hide={month !== null}><span>Less</span>{#each [0, ...stops.map((_, i) => i + 1), stops.length + 1] as s}<i data-step={s} title={s === 0 ? 'Nothing' : s === 1 ? `Under ${format(stops[0])}` : `${format(stops[s - 2])} or more`}></i>{/each}<span>More</span></div>
</div>
<style>
  .months { position: relative; } .plot { position: absolute; inset: 0; overflow: visible; } .open { overflow: hidden; overflow: clip; overflow-clip-margin: 6px; }
  .month { position: absolute; z-index: 3; height: 24px; padding: 0 8px; margin-left: -8px; border: 0; border-radius: 99px; background: none; color: var(--chart-quiet); font: var(--chart-tick); cursor: pointer; transition: opacity .16s, background .16s, color .16s; } .month:hover { background: rgb(255 255 255 / .14); color: #fff; }
  .letter { position: absolute; top: 4px; translate: -50% 0; color: var(--chart-quiet); transition: opacity .2s; } .hide { opacity: 0 !important; pointer-events: none; }
  .day { position: absolute; left: 0; top: 0; border-radius: min(8px, 28%); overflow: hidden; pointer-events: none; transition: transform var(--move), width var(--move), height var(--move), opacity .16s, background .2s; } .mine { border-radius: 10px; }
  [data-step='0'] { background: var(--chart-empty); } [data-step='1'] { background: #2f3b66; } [data-step='2'] { background: #4d61a6; } [data-step='3'] { background: #7b92df; } [data-step='4'] { background: #c3d2ff; }
  .day.lit { box-shadow: 0 0 0 2px #fff, 0 6px 18px rgb(0 0 0 / .5); } .later { background: none; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .09); }
  .mine[data-step] { background: rgb(255 255 255 / .05); box-shadow: var(--chart-art-edge); } .mine.lit { box-shadow: 0 0 0 2px #fff; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; animation: in var(--move) both; } @keyframes in { from { opacity: 0; } }
  .day b { position: absolute; left: 8px; top: 6px; font: 750 12px/16px var(--chart-family); text-shadow: 0 1px 4px rgb(0 0 0 / .8), 0 0 2px rgb(0 0 0 / .6); } .day > i { position: absolute; left: 6px; bottom: 6px; max-width: calc(100% - 12px); min-width: 4px; height: 4px; border-radius: 9px; background: #fff; box-shadow: 0 0 6px rgb(0 0 0 / .6); }
  .scale { display: flex; align-items: center; justify-content: flex-end; gap: 4px; margin-top: 14px; color: var(--chart-quiet); transition: opacity .2s; } .scale i { width: 14px; height: 14px; border-radius: 4px; } .scale span:first-child { margin-right: 4px; } .scale span:last-child { margin-left: 4px; }
</style>

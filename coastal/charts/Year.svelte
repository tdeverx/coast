<!-- Every day of a year as a small square, week by week, brighter the more there was. As much of the year as there is room for, and it ends with the last. -->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import Text from '../elements/Text.svelte';
  import { resized } from '../materials/resized';
  import { column } from './data';
  let { values, first, today, on, months = false }: {
    /** One for each day. */
    values: number[];
    /** The day the first of them stands for. */
    first: Date;
    /** Which of them is today. What comes after has not happened yet. */
    today: number;
    on?: number;
    /** Their names along the foot. */
    months?: boolean;
  } = $props();
  // by hand: the smallest square in px, until it is measured
  let wide = $state(0), high = $state(0), least = $state(10);
  const measure: Attachment<HTMLElement> = (node) => resized(() => { wide = node.clientWidth; high = node.clientHeight; least = parseFloat(getComputedStyle(node).getPropertyValue('--size-icon')) / 2 || least; }, node);
  /** A day is a square: seven of them are as high as the room. Never smaller than half an icon. by hand: days in a week, and a week that is in sight but for a sliver counts */
  const cell = $derived(Math.max(least, high / 7)), fits = $derived(wide && high ? Math.max(1, Math.floor(wide / cell + 0.08)) : 0);
  // by hand: days in a week
  const lead = $derived(column(first)), weeks = $derived(Math.ceil((lead + values.length) / 7)), shown = $derived(Math.min(weeks, fits));
  /** The week it starts at: the last ones, or as many before today. by hand: days in a week */
  const start = $derived(Math.max(0, Math.min(weeks - shown, Math.floor((today + lead) / 7) - shown + 1)));
  const most = $derived(Math.max(1, ...values));
  // by hand: days in a week, and where a day counts as some, more and most
  const days = $derived(values.map((value, at) => ({ at, week: Math.floor((at + lead) / 7) - start, day: (at + lead) % 7, tone: at > today ? 'ahead' : !value ? 'none' : value < most / 4 ? 'some' : value < most / 2 ? 'more' : 'most' })).filter(({ week }) => week >= 0 && week < shown));
  const names = $derived(days.flatMap(({ at, week }) => { const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + at); return date.getDate() === 1 && week < shown - 2 ? [{ week, says: date.toLocaleDateString(undefined, { month: 'short' }) }] : []; }));
</script>

<span class="year" class:months class:all={shown === weeks} style:--weeks={shown} style:--cell={`${cell.toFixed(2)}px`}>
  <span class="room" {@attach measure}>{#if shown}<span class="days">{#each days as { at, week, day, tone } (at)}<span class="day" class:on={on === at} data-tone={tone} data-i={at} style:--week={week + 1} style:--day={day + 1}><span></span></span>{/each}</span>{/if}</span>
  {#if months && shown}<span class="names">{#each names as { week, says } (week)}<span style:--week={week + 1}><Text role="small" quiet>{says}</Text></span>{/each}</span>{/if}
</span>

<style>
  .year { --weeks: 1; --cell: 0px; position: absolute; inset: 0; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); gap: var(--space-tight); }
  .months { grid-template-rows: minmax(0, 1fr) auto; }
  .room { position: relative; min-height: 0; }
  .days { display: grid; grid-template: repeat(7, minmax(0, 1fr)) / repeat(var(--weeks), minmax(0, 1fr)); height: 100%; }
  /* With the whole year in sight its days are squares, and up to half as wide again where that fills the room: so it ends where the glass does, at any width a wall gives it. by hand: with room to spare the squares get wider, up to half again */
  .all :is(.days, .names) { width: min(100%, var(--weeks) * var(--cell) * 1.5); }
  /* What is between two of them belongs to both, so a pointer is always on one. */
  .day { --week: 1; --day: 1; --mark: var(--fill-quiet); grid-area: var(--day) / var(--week); display: block; min-width: 0; min-height: 0; padding: calc(var(--size-line) / 2); }
  .day > span { --corner: calc(var(--space-tight) / 2); display: block; width: 100%; height: 100%; border-radius: var(--corner); background: var(--mark); }
  [data-tone='some'] { --mark: color-mix(in srgb, var(--ink) var(--opacity-off), transparent); }
  [data-tone='more'] { --mark: color-mix(in srgb, var(--ink) var(--opacity-rest), transparent); }
  [data-tone='most'] { --mark: var(--ink); }
  [data-tone='ahead'] { --mark: none; }
  .on > span { outline: var(--size-line) solid var(--ink); }
  .names { display: grid; grid-template-columns: repeat(var(--weeks), minmax(0, 1fr)); }
  .names > span { --week: 1; grid-area: 1 / var(--week); width: 0; white-space: nowrap; }
</style>

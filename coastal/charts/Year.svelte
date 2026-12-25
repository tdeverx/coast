<!-- Every day of a year as a small mark, week by week, brighter the more there was. As much of the year as there is room for, and it ends with the last. -->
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
  let fits = $state(0);
  /** A week is never narrower than half an icon. */
  const measure: Attachment<HTMLElement> = (node) => resized(() => { fits = Math.floor(node.clientWidth / (parseFloat(getComputedStyle(node).getPropertyValue('--size-icon')) / 2)); }, node);
  const lead = $derived(column(first)), weeks = $derived(Math.ceil((lead + values.length) / 7)), shown = $derived(Math.min(weeks, fits));
  /** The week it starts at: the last ones, or as many before today. */
  const start = $derived(Math.max(0, Math.min(weeks - shown, Math.floor((today + lead) / 7) - shown + 1)));
  const most = $derived(Math.max(1, ...values));
  const days = $derived(values.map((value, at) => ({ at, week: Math.floor((at + lead) / 7) - start, day: (at + lead) % 7, tone: at > today ? 'ahead' : !value ? 'none' : value < most / 4 ? 'some' : value < most / 2 ? 'more' : 'most' })).filter(({ week }) => week >= 0 && week < shown));
  const names = $derived(days.flatMap(({ at, week }) => { const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + at); return date.getDate() === 1 && week < shown - 2 ? [{ week, says: date.toLocaleDateString(undefined, { month: 'short' }) }] : []; }));
</script>

<span class="year" style:--weeks={shown} {@attach measure}>
  {#if shown}<span class="days">{#each days as { at, week, day, tone } (at)}<span class="day" class:on={on === at} data-tone={tone} data-i={at} style:--week={week + 1} style:--day={day + 1}><span></span></span>{/each}</span>
  {#if months}<span class="names">{#each names as { week, says } (week)}<span style:--week={week + 1}><Text role="small" quiet>{says}</Text></span>{/each}</span>{/if}{/if}
</span>

<style>
  .year { --weeks: 1; position: absolute; inset: 0; display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); gap: var(--space-tight); }
  .days { display: grid; grid-template: repeat(7, minmax(0, 1fr)) / repeat(var(--weeks), minmax(0, 1fr)); }
  /* What is between two of them belongs to both, so a pointer is always on one. */
  .day { --week: 1; --day: 1; --mark: var(--fill-quiet); grid-area: var(--day) / var(--week); display: block; padding: calc(var(--size-line) / 2); }
  .day > span { --corner: calc(var(--space-tight) / 2); display: block; height: 100%; border-radius: var(--corner); background: var(--mark); }
  [data-tone='some'] { --mark: color-mix(in srgb, var(--ink) var(--opacity-off), transparent); }
  [data-tone='more'] { --mark: color-mix(in srgb, var(--ink) var(--opacity-rest), transparent); }
  [data-tone='most'] { --mark: var(--ink); }
  [data-tone='ahead'] { --mark: none; }
  .on > span { outline: var(--size-line) solid var(--ink); }
  .names { display: grid; grid-template-columns: repeat(var(--weeks), minmax(0, 1fr)); }
  .names > span { --week: 1; grid-area: 1 / var(--week); width: 0; white-space: nowrap; }
</style>

<!-- Today's page off the pad. With more room, what is on it. -->
<script lang="ts">
  import './widget.css'; import TearOff from '../calendar/TearOff.svelte'; import DayList from '../calendar/DayList.svelte'; import type { CalendarDay } from '../calendar/days'; let { days, today, at }: { days: CalendarDay[]; today: Date; at: number } = $props(); const d = $derived(days[at]);
</script>
<div class="piece"><div class="face"><div class="pad" inert><TearOff {days} {today} {at} small label="Today" /></div><div class="list"><DayList entries={d.entries} most={2} empty="Nothing planned" /></div></div></div>
<style>
  .face { height: 100%; display: flex; flex-direction: column; justify-content: space-between; align-items: center; gap: 16px; } .pad { flex: none; width: min(100cqw, 100cqh * .8, 100cqh - 150px); margin-top: 3px; container-type: inline-size; } .list { width: 100%; } @container (max-height: 180px) { .face { flex-direction: row; justify-content: center; align-items: start; } .pad { width: calc((100cqh - 8px) * .84); } .list { flex: 1; min-width: 0; } } @container (max-height: 180px) and (max-width: 180px) { .list { display: none; } }
 @container (max-width: 180px) { .list :global(.faces) { display: none; } } </style>

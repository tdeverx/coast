<script lang="ts">
  import Card from './Card.svelte'; import Flow from '../kit/calendar/Flow.svelte'; import DayList from '../kit/calendar/DayList.svelte'; import Button from '../../../components/Button.svelte'; import { apart, away, plus } from '../kit/calendar/days'; import { calendar, dayMonth, longDay, stretch } from './calendar'; import { today } from './data'; import type { Amount } from './media';
  let { amount = 'normal' }: { amount?: Amount } = $props(); const back = 60, by = $derived(calendar(amount)), days = $derived(stretch(by, plus(today, -back), 121)); let at = $state(back); const d = $derived(days[at]);
</script>
<Card title="Calendar" value={dayMonth(d.date)} note={`${away(apart(d.date, today))}, ${d.date.toLocaleDateString('en-GB', { weekday: 'long' })}`} table={{ head: ['Day', 'What'], rows: days.filter(x => x.entries.length).map(x => [dayMonth(x.date), x.entries.map(e => e.name).join(', ')]) }}>
  {#snippet extra()}<Button actionSize="small" contentSpec={{ text: 'Today' }} disabled={at === back} onclick={() => at = back} />{/snippet}
  <Flow {days} {today} bind:at label="Days" said={i => `${longDay(days[i].date)}, ${days[i].entries.map(e => e.name).join(', ') || 'nothing on'}`} />
  <div class="on">{#key at}<DayList entries={d.entries} most={3} empty={apart(d.date, today) < 0 ? 'A day off' : 'Nothing yet'} />{/key}</div>
</Card>
<style>.on { min-height: 72px; } .on :global(ul) { grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); } @container (max-width: 560px) { .on { min-height: 200px; } }</style>

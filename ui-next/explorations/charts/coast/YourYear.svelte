<script lang="ts">
  import Card from './Card.svelte'; import Covers from './Covers.svelte'; import Days from '../kit/Days.svelte'; import { Scrub } from '../kit/scrub.svelte'; import { minutes } from '../kit/scale'; import Button from '../../../components/Button.svelte'; import { sum, topTitles, year } from './data'; import { tall } from '../../shared/data'; import type { Amount } from './media';
  let { amount = 'normal' }: { amount?: Amount } = $props();
  const rows = $derived(year(amount)), days = $derived(rows.map(d => ({ date: d.date, value: sum(d.parts), art: d.top[0] ? tall(d.top[0]) : undefined, future: d.future }))), scrub = new Scrub();
  let month = $state<number | null>(null);
  const seen = $derived(rows.filter(d => month === null || d.date.getMonth() === month)), active = $derived(seen.filter(d => sum(d.parts) > 0).length);
  const name = (m: number) => new Date(2026, m).toLocaleDateString('en-GB', { month: 'long' });
  const at = $derived(scrub.at);
</script>
<Card title="Your year" value={at === null ? `${active} ${active === 1 ? 'day' : 'days'}` : minutes(days[at].value)} note={at !== null ? days[at].date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : month === null ? `with something on in 2026` : `with something on in ${name(month)}`} empty={amount === 'none' ? 'Nothing yet this year' : undefined} table={{ head: ['Month', 'Days', 'Time'], rows: Array.from({ length: 12 }, (_, m) => { const d = rows.filter(x => x.date.getMonth() === m); return [name(m), d.filter(x => sum(x.parts)).length, minutes(d.reduce((a, x) => a + sum(x.parts), 0))]; }) }}>
  {#snippet extra()}{#if month !== null}<Button actionSize="small" contentSpec={{ icon: 'left', label: 'Month before' }} disabled={month === 0} onclick={() => { scrub.clear(); month!--; }} /><Button actionSize="small" contentSpec={{ text: 'Year' }} onclick={() => { scrub.clear(); month = null; }} /><Button actionSize="small" contentSpec={{ icon: 'right', label: 'Month after' }} disabled={month === 11} onclick={() => { scrub.clear(); month!++; }} />{/if}{/snippet}
  {#snippet lead()}<Covers ids={topTitles(at === null ? seen : [rows[at]])} />{/snippet}
  <Days {days} bind:month {scrub} stops={amount === 'loads' ? [360, 720, 1200] : [60, 150, 270]} label="Every day this year" />
</Card>

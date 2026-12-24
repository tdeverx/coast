<script lang="ts">
  import Card from './Card.svelte'; import Race from '../kit/Race.svelte'; import { Scrub } from '../kit/scrub.svelte'; import { count } from '../kit/scale'; import Button from '../../../components/Button.svelte'; import { artists, plays } from './data'; import { reduced } from '../../shared/feel'; import type { Amount } from './media';
  let { amount = 'normal' }: { amount?: Amount } = $props(); const scrub = new Scrub(); let way = $state('month'), playing = $state(false);
  const name = (m: number, l: 'short' | 'long') => new Date(2026, m).toLocaleDateString('en-GB', { month: l }), by = $derived(plays(amount)), total = $derived(artists.map((_, i) => by.reduce((a, m) => a + m[i], 0)));
  const laps = $derived(by.map((v, m) => ({ tick: name(m, 'short').slice(0, 3), name: name(m, 'long'), values: way === 'month' ? v : artists.map((_, i) => by.slice(0, m + 1).reduce((a, x) => a + x[i], 0)) })));
  const at = $derived(scrub.at), now = $derived(at === null ? total : laps[at].values), lead = $derived(now.indexOf(Math.max(...now)));
  $effect(() => { if (!playing) return; if (scrub.kept === null || scrub.kept === 11) scrub.kept = 0; const t = setInterval(() => { if (scrub.kept === null) { playing = false; return; } if (scrub.kept >= 11) { playing = false; scrub.kept = null; } else scrub.kept++; }, reduced() ? 1600 : 950); return () => clearInterval(t); });
</script>
<Card title="On top" value={artists[lead].name} note={at === null ? `${count(total[lead])} plays this year` : `${count(now[lead])} plays ${way === 'month' ? 'in' : 'by the end of'} ${laps[at].name}`} empty={amount === 'none' ? 'Play some music and the race is on' : undefined} ranges={[{ value: 'month', label: 'Each month' }, { value: 'sum', label: 'Adding up' }]} bind:range={way} table={{ head: ['', ...laps.map(l => l.tick), 'Year'], rows: artists.map((a, i) => [a.name, ...by.map(m => count(m[i])), count(total[i])]) }}>
  {#snippet extra()}<Button actionSize="small" activeMode="action" active={playing} activeIcon="pause" activeLabel="Pause" contentSpec={{ icon: 'play', label: 'Play the year' }} onclick={() => playing = !playing} />{/snippet}
  <Race racers={artists} {laps} {total} {scrub} label="Your year in music, month by month" />
</Card>

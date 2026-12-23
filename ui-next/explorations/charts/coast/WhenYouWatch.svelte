<script lang="ts">
  import Card from './Card.svelte'; import Dial from '../kit/Dial.svelte'; import { Scrub } from '../kit/scrub.svelte'; import { minutes } from '../kit/scale'; import { hourName, hourTitle, hours, sum } from './data'; import { tall, titles } from '../../shared/data'; import { fade } from 'svelte/transition'; import type { Amount } from './media';
  let { amount = 'normal' }: { amount?: Amount } = $props();
  let set = $state('all'); const scrub = new Scrub(), v = $derived(hours(amount, set)), total = $derived(sum(v));
  const short = (h: number) => h === 0 || h === 12 ? hourName(h) : hourName(h);
  const peak = $derived(v.indexOf(Math.max(...v))), at = $derived(scrub.at);
  const days = { all: 'a day', week: 'a weekday', end: 'a weekend day' } as Record<string, string>;
  const evening = $derived(Math.round(sum([...v.slice(18), ...v.slice(0, 2)]) / (total || 1) * 100));
</script>
<Card title="When you watch" value={minutes(at === null ? total : v[at])} note={at === null ? `${days[set]}, ${evening}% of it after 6 PM` : `${days[set]} between ${hourName(at)} and ${hourName((at + 1) % 24)}`} empty={amount === 'none' ? 'Your clock fills in as you watch' : undefined} ranges={[{ value: 'all', label: 'All' }, { value: 'week', label: 'Weekdays' }, { value: 'end', label: 'Weekends' }]} bind:range={set} table={{ head: ['Hour', `Minutes ${days[set]}`], rows: v.map((x, i) => [hourName(i), minutes(x)]) }}>
  <Dial values={v} names={v.map((_, i) => short(i))} marks={{ 0: '12', 6: '6', 12: '12', 18: '6' }} {scrub} label="Minutes by hour of the day">
    {#snippet hub(h)}{#if v[h]}{#key hourTitle(h)}<img src={tall(hourTitle(h))} alt={titles[hourTitle(h)].name} transition:fade={{ duration: 260 }} />{/key}{/if}{/snippet}
  </Dial>
</Card>
<style>img { position: absolute; inset: 5%; width: 90%; height: 90%; border-radius: 50%; object-fit: cover; box-shadow: 0 0 0 1px rgb(255 255 255 / .16); }</style>

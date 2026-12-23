<script lang="ts">
  import Card from './Card.svelte'; import Dial from '../kit/Dial.svelte'; import { Scrub } from '../kit/scrub.svelte'; import { minutes } from '../kit/scale'; import { hourName, hourTitle, hours, sum } from './data'; import { tall, titles } from '../../shared/data'; import { fade } from 'svelte/transition'; import type { Amount } from './media';
  let { amount = 'normal' }: { amount?: Amount } = $props();
  let set = $state('all'); const scrub = new Scrub(), v = $derived(hours(amount, set)), total = $derived(sum(v));
  const short = (h: number) => h === 0 || h === 12 ? hourName(h) : hourName(h);
  const at = $derived(scrub.at);
  const days = { all: 'a day', week: 'a weekday', end: 'a weekend day' } as Record<string, string>;
  const evening = $derived(Math.round(sum([...v.slice(18), ...v.slice(0, 2)]) / (total || 1) * 100));
</script>
<Card plain title="When you watch" value={minutes(at === null ? total : v[at])} note={at === null ? `${days[set]}, ${evening}% of it after 6 PM` : `${days[set]} between ${hourName(at)} and ${hourName((at + 1) % 24)}`} empty={amount === 'none' ? 'Your clock fills in as you watch' : undefined} ranges={[{ value: 'all', label: 'All' }, { value: 'week', label: 'Week' }, { value: 'end', label: 'Weekend' }]} bind:range={set} table={{ head: ['Hour', `Minutes ${days[set]}`], rows: v.map((x, i) => [hourName(i), minutes(x)]) }}>
  <div class="watch"><Dial values={v} names={v.map((_, i) => short(i))} marks={{ 0: '12', 6: '6', 12: '12', 18: '6' }} {scrub} label="Minutes by hour of the day">
    {#snippet hub(h)}{#if v[h]}{#key hourTitle(h)}<img src={tall(hourTitle(h))} alt={titles[hourTitle(h)].name} transition:fade={{ duration: 260 }} />{/key}{/if}{/snippet}
  </Dial></div>
</Card>
<style>.watch { width: 100%; max-width: 472px; margin-inline: auto; padding: 16px; border-radius: 50%; background: var(--chart-surface); backdrop-filter: blur(28px) saturate(1.3); box-shadow: var(--chart-glass-edge), 0 18px 50px rgb(0 0 0 / .34); } img { position: absolute; inset: 5%; width: 90%; height: 90%; border-radius: 50%; object-fit: cover; box-shadow: 0 0 0 1px rgb(255 255 255 / .16); }</style>

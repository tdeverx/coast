<!-- A day, and times as windows cut out of the movie. The one that is picked stays bright. A concept. -->
<script lang="ts">
  import { Cutout, Segmented, Slider, Cell, Cells, Swap, Text } from '../../coastal';
  import { LONG, clock, scenes } from '../spruce/data';
  import { days, times as evenings, type Plan } from './plan.svelte';
  let { plan, large = false, now = true }: { plan: Plan; /** Two beside each other, with when it is over. */ large?: boolean; /** It can start right away. */ now?: boolean } = $props();
  const options = $derived([...(now ? [{ value: 'now', label: 'Now' }] : []), ...days.map(({ day, label }) => ({ value: String(day), label: day < 2 ? label : label.slice(0, 3) }))]);
  /** Several movies begin earlier. */
  const times = $derived(plan.titles.length > 1 ? evenings.map((at) => at - 4 * 60) : evenings);
  const pick = (value: string) => { if (value === 'now') { plan.now = true; return; } plan.now = false; plan.day = Number(value); };
</script>

<div class="when">
  <Segmented label="Which day" {options} bind:value={() => (plan.now ? 'now' : String(plan.day)), pick} />
  <Swap fit="high" what={plan.now ? undefined : 'times'}>{#snippet children()}
    <div class="all">
      <div class="times" class:large>{#each times as at, i (at)}<div class="one"><span class="time"><Cutout as="number" text={clock(at)} art={scenes[(i * 3 + 1) % scenes.length]!.small} aside={plan.at !== undefined && plan.at !== at} onclick={() => (plan.at = plan.at === at ? undefined : at)} /></span>{#if large}<Text role="small" quiet>Over at {clock(at + (plan.minutes || LONG))}</Text>{/if}</div>{/each}</div>
      <Cells><Cell icon="clock" label="Another time" value={plan.at === undefined ? '' : clock(plan.at)}><Slider min={12 * 60} max={24 * 60} step={15} value={plan.at ?? 20 * 60} says={clock} onchange={(at) => (plan.at = at)} /></Cell></Cells>
    </div>
  {/snippet}</Swap>
</div>

<style>
  .when, .all { display: grid; gap: var(--space-gap); }
  .times { display: grid; grid-template-columns: repeat(3, auto); justify-content: space-between; gap: var(--space-gap) var(--space-nest); }
  .times.large { grid-template-columns: repeat(2, auto); gap: var(--space-edge) var(--space-gap); }
  .one { display: grid; gap: var(--space-nest); justify-items: start; }
  .time { height: calc(var(--size-control) * 0.72); } /* by hand: three beside each other are as wide as the sidebar */
  .large .time { height: calc(var(--size-control) * 1.08); } /* by hand: the same for two */
  .time > :global(button) { height: 100%; }
</style>

<!-- Several movies one after another, each as long as it is, with a break between. Someone can come for only a part of it. A concept. -->
<script lang="ts">
  import { Cell, Cells, Section, Segmented, Slider, Stack, Text } from '../../coastal';
  import { clock, set, spoken } from '../spruce/data';
  import Blocks from './Blocks.svelte';
  import People from './People.svelte';
  import Some from './Some.svelte';
  import { days, here, type Plan } from './plan.svelte';
  let { plan }: { plan: Plan } = $props();
  const start = $derived(plan.at ?? 18 * 60);
  const more = $derived([...set.titles.filter(({ here }) => here), ...here].filter((one, i, list) => !plan.titles.includes(one) && list.indexOf(one) === i).slice(0, 8));
  $effect(() => { if (plan.at === undefined) plan.at = 18 * 60; });
</script>

<Stack>
  <Segmented label="Which day" options={days.map(({ day, label }) => ({ value: String(day), label: day < 2 ? label : label.slice(0, 3) }))} bind:value={() => String(plan.day), (day) => (plan.day = Number(day))} />
  <Blocks {plan} />
  {#if plan.titles.length}<Text quiet counts>Over at {clock(start + plan.minutes)}, {spoken(plan.minutes)} in all</Text>{/if}
  <Cells>
    <Cell icon="clock" label="Starts" value={clock(start)}><Slider min={10 * 60} max={22 * 60} step={15} value={start} says={clock} onchange={(at) => (plan.at = at)} /></Cell>
    <Cell icon="pause" label="Breaks" value={plan.pause ? `${plan.pause} min` : 'None'}><Slider min={0} max={60} step={5} value={plan.pause} says={(minutes) => `${minutes} minutes`} onchange={(pause) => (plan.pause = pause)} /></Cell>
  </Cells>
</Stack>
<Section title="Who" list="whole"><People {plan} /></Section>
<Some title="Add another" all={more} {plan} more />

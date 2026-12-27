<!-- Several movies one after another, each as long as it is, with a break between. Someone can come for only a part of it. A concept. -->
<script lang="ts">
  import { Button, Cell, Cells, Section, Segmented, Slider, Stack, Text } from '../../coastal';
  import { clock, set, spoken } from '../spruce/data';
  import Block from './Block.svelte';
  import People from './People.svelte';
  import Some from './Some.svelte';
  import { days, here, long, type Plan } from './plan.svelte';
  let { plan }: { plan: Plan } = $props();
  const start = $derived(plan.at ?? 18 * 60), all = $derived(plan.titles.map((title, i, list) => ({ title, at: start + list.slice(0, i).reduce((sum, one) => sum + long(one) + plan.pause, 0) })));
  const more = $derived([...set.titles.filter(({ here }) => here), ...here].filter((one, i, list) => !plan.titles.includes(one) && list.indexOf(one) === i).slice(0, 8));
  $effect(() => { if (plan.at === undefined) plan.at = 18 * 60; });
</script>

<Stack>
  <Segmented label="Which day" options={days.map(({ day, label }) => ({ value: String(day), label: day < 2 ? label : label.slice(0, 3) }))} bind:value={() => String(plan.day), (day) => (plan.day = Number(day))} />
  <div class="night">{#each all as { title, at }, i (title.id)}
    {#if i}<span class="break"><Text role="small" quiet counts>{plan.pause ? `${plan.pause} min break` : ''}</Text></span>{/if}
    <Block {title} {at}><Button bare size="small" material="clear" icon="close" label={`Take out ${title.name}`} onclick={() => plan.shows(title, true)} /></Block>
  {/each}</div>
  {#if all.length}<Text quiet counts>Over at {clock(start + plan.minutes)}, {spoken(plan.minutes)} in all</Text>{/if}
  <Cells>
    <Cell icon="clock" label="Starts" value={clock(start)}><Slider min={10 * 60} max={22 * 60} step={15} value={start} says={clock} onchange={(at) => (plan.at = at)} /></Cell>
    <Cell icon="pause" label="Breaks" value={plan.pause ? `${plan.pause} min` : 'None'}><Slider min={0} max={60} step={5} value={plan.pause} says={(minutes) => `${minutes} minutes`} onchange={(pause) => (plan.pause = pause)} /></Cell>
  </Cells>
</Stack>
<Section title="Who" list="whole"><People {plan} /></Section>
<Some title="Add another" all={more} {plan} more />

<style>
  .night { --minute: calc((var(--size-control) + var(--space-nest)) / 60); display: grid; }
  .break { display: grid; place-items: center; min-height: var(--space-gap); padding-block: var(--space-tight); }
</style>

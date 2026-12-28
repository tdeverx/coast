<!-- The planner in one piece. The ticket starts out empty and fills in, and under it is one question at a time: who, what, when. The way back is the sidebar's own. More than one movie makes it a night, and when is a grid of evenings: one of them is the time, several let everyone choose. A concept. -->
<script lang="ts">
  import { Cell, Cells, Empty, Field, Section, Slider, Stack, Swap } from '../../coastal';
  import Blocks from './Blocks.svelte';
  import Everyone from './Everyone.svelte';
  import Weeks from './Weeks.svelte';
  import Paper from './Paper.svelte';
  import Some from './Some.svelte';
  import { here, liked, wanting, type Plan } from './plan.svelte';
  let { plan }: { plan: Plan } = $props();
  // What everyone who comes wants to see, under what: those most of them want first. Nobody yet: your own list.
  const shared = $derived(plan.who.length ? liked(plan.who) : here.slice(0, 9));
  const all = $derived([...plan.titles.filter((one) => !shared.includes(one)), ...shared].slice(0, 9));
  const title = $derived(!plan.who.length ? 'On your list' : plan.who.length === 1 ? `On ${plan.who[0]}’s list` : 'On their lists');
  let query = $state('');
  /** Everything that can be watched here, also what is on nobody's list. */
  const found = $derived(query.trim() ? here.filter(({ name }) => name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 24) : undefined);
  const wants = (id: string) => plan.who.filter((name) => wanting(name, id));
</script>

<!-- Empty it is the way to something to watch, and later to something else. -->
<div class="ticket"><Paper {plan} empty="Pick something to watch" onclick={() => { if (plan.step === 'what') document.querySelector<HTMLInputElement>('.column.page input[type="search"]')?.focus(); else plan.step = 'what'; }} /></div>
<Swap fit="high" id={plan.step} what={plan.step}>{#snippet children(step)}<div class="question">
  {#if step === 'who'}
    <Everyone {plan} />
  {:else if step === 'what'}
    {#if plan.titles.length > 1}<Section title="Your night" alone list="whole"><Stack>
      <Blocks {plan} />
      <Cells><Cell icon="pause" label="Breaks" value={plan.pause ? `${plan.pause} min` : 'None'}><Slider min={0} max={60} step={5} value={plan.pause} says={(minutes) => `${minutes} minutes`} onchange={(pause) => (plan.pause = pause)} /></Cell></Cells>
    </Stack></Section>{/if}
    <Cells><Cell icon="search" label="Search"><Field kind="search" label="Search for something to watch" bind:value={query} /></Cell></Cells>
    {#if found && !found.length}<Empty icon="search" title="Nothing called that" line="It has to be in the library to watch it together." />
    {:else}<Some title={found ? 'Found' : title} all={found ?? all} {plan} {wants} more large whole />{/if}
  {:else}
    <Cells><Cell icon="ticket" label="Name"><Field label="What the party is called" placeholder="Optional" length={40} bind:value={plan.called} /></Cell></Cells>
    <Weeks {plan} />
  {/if}
</div>{/snippet}</Swap>

<style>
  .ticket { padding-block-end: var(--space-gap); }
  /* A `Section` runs past the margins by itself, as it does in the sidebar. Whatever else stands here keeps them. */
  .question { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-section); margin-inline: calc(-1 * var(--space-edge)); padding-block: var(--space-gap); }
  .question > :global(:not(section)) { margin-inline: var(--space-edge); }
</style>

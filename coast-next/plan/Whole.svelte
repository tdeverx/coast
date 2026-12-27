<!-- The planner in one piece. The ticket comes up with the first movie and fills in, and under it is one question at a time: who, what, when. A press on another one goes there. More than one movie makes it a night, and several times let everyone choose. A concept. -->
<script lang="ts">
  import { Cell, Cells, Section, Segmented, Slider, Stack, Swap, Switch } from '../../coastal';
  import Blocks from './Blocks.svelte';
  import Everyone from './Everyone.svelte';
  import Offers from './Offers.svelte';
  import Paper from './Paper.svelte';
  import Some from './Some.svelte';
  import When from './When.svelte';
  import { here, liked, wanting, type From, type Plan, type Step } from './plan.svelte';
  let { plan, from }: { plan: Plan; from: From } = $props();
  const questions: { value: Step; label: string }[] = [{ value: 'who', label: 'Who' }, { value: 'what', label: 'What' }, { value: 'when', label: 'When' }];
  // What everyone who comes wants to see, those most of them want first. Nobody yet: your own list.
  const shared = $derived(plan.who.length ? liked(plan.who) : here.slice(0, 9));
  const all = $derived([...plan.titles.filter((one) => !shared.includes(one)), ...shared].slice(0, 9));
  const title = $derived(!plan.who.length ? 'On your list' : plan.who.length === 1 ? `On ${plan.who[0]}’s list` : 'On their lists');
  const wants = (id: string) => plan.who.filter((name) => wanting(name, id));
</script>

<Swap fit="high" id="ticket" what={plan.titles.length ? plan : undefined}>{#snippet children(plan)}<div class="ticket"><Paper {plan} /></div>{/snippet}</Swap>
<Stack center><Segmented label="What is asked" options={questions.map((one) => ({ ...one, icon: plan.has(one.value) ? 'check' as const : undefined }))} bind:value={() => plan.step, (step) => (plan.step = step as Step)} /></Stack>
<Swap fit="high" id={plan.step} what={plan.step}>{#snippet children(step)}<div class="question">
  {#if step === 'who'}
    <Everyone {plan} />
    {#if from === 'nothing' || from === 'friend'}<!-- Someone else comes: a new list, from its start. -->{#key plan.who.join()}<Some {title} all={shared} {plan} {wants} onpick={() => { if (plan.next) plan.step = plan.next; }} />{/key}{/if}
  {:else if step === 'what'}
    {#if plan.titles.length > 1}<Section title="Your night" alone list="whole"><Stack>
      <Blocks {plan} />
      <Cells><Cell icon="pause" label="Breaks" value={plan.pause ? `${plan.pause} min` : 'None'}><Slider min={0} max={60} step={5} value={plan.pause} says={(minutes) => `${minutes} minutes`} onchange={(pause) => (plan.pause = pause)} /></Cell></Cells>
    </Stack></Section>{/if}
    <Some {title} {all} {plan} {wants} more whole />
  {:else}
    <Stack>
      <Cells><Cell icon="friends" label="Let them choose"><Switch bind:on={() => plan.choose, plan.chooses} /></Cell></Cells>
      {#if plan.choose}<Offers {plan} alone />{:else}<When {plan} large />{/if}
    </Stack>
  {/if}
</div>{/snippet}</Swap>

<style>
  /* Its distance to what is under it grows with it. */
  .ticket { padding-block-end: var(--space-gap); }
  /* A `Section` runs past the margins by itself, as it does in the sidebar. Whatever else stands here keeps them. */
  .question { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-section); margin-inline: calc(-1 * var(--space-edge)); padding-block: var(--space-gap); }
  .question > :global(:not(section)) { margin-inline: var(--space-edge); }
</style>

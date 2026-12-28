<!-- One question fills the sidebar at a time. What is answered stands on top, and a press goes back to it. -->
<script lang="ts">
  import { Cell, Cells, Stack, Swap, Text } from '../../coastal';
  import Everyone from './Everyone.svelte';
  import Some from './Some.svelte';
  import When from './When.svelte';
  import { and, here, liked, type Plan, type Step } from './plan.svelte';
  let { plan }: { plan: Plan } = $props();
  const asks: Partial<Record<Step, string>> = { who: 'Who’s coming?', what: 'What’s on?', when: 'When?' };
</script>

<Swap fit="high" what={plan.done.length ? plan.done : undefined}>{#snippet children(done)}<Cells>{#each done as step (step)}
  <Cell icon={step === 'who' ? 'friends' : step === 'what' ? 'film' : 'clock'} label={step === 'who' ? and(plan.who) : step === 'what' ? plan.name : plan.when} onclick={() => (plan.step = step)} />
{/each}</Cells>{/snippet}</Swap>
<Swap fit="high" id={plan.step} what={plan.step}>{#snippet children(step)}
  <Stack><Text as="h3" role="long">{asks[step]}</Text>{#if step === 'who'}<Everyone {plan} />{:else if step === 'when'}<When {plan} large />{/if}</Stack>
  {#if step === 'what'}<Some title={asks.what} alone all={(plan.who.length ? liked(plan.who) : here).slice(0, 9)} {plan} whole />{/if}
{/snippet}</Swap>

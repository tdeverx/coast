<!-- The same party for someone who is asked. They say yes at the foot, or ask for another time. -->
<script lang="ts">
  import { Cell, Cells, Crowd, Segmented, Stack, Swap, Text } from '../../coastal';
  import { clock } from '../spruce/data';
  import Blocks from './Blocks.svelte';
  import Offers from './Offers.svelte';
  import Paper from './Paper.svelte';
  import { faceOf, type Plan } from './plan.svelte';
  let { plan, host, who = 'Joss' }: { plan: Plan; /** Whose side this is. */ who?: string; host: { name: string; art?: string } } = $props();
  const people = $derived([{ ...host, line: 'Host' }, ...plan.who.filter((name) => name !== who).map((name) => ({ ...faceOf(name), sign: plan.asked && plan.answers[name] !== 'yes' ? undefined : '🍿' })), { ...faceOf(who), line: 'You', near: plan.answers[who] === 'yes' ? 1 : 0, sign: plan.answers[who] === 'yes' ? '🍿' : undefined }]);
  const could = $derived([-30, 30, 60].map((by) => (plan.at ?? 0) + by));
  let open = $state(false);
  const wish = (at: number) => { plan.wish = plan.wish?.at === at ? undefined : { name: who, at }; };
</script>

{#snippet other()}{#each could as at (at)}<Cell label={clock(at)} pressed={plan.wish?.at === at} onclick={() => wish(at)} />{/each}{/snippet}
<Stack>
  <Paper {plan} faces={[]} />
  {#if plan.offers.length}<Offers {plan} alone as={who} />{:else}<Crowd label="Who comes" {people} />{/if}
  {#if plan.titles.length > 1}<Blocks {plan} still />{/if}
  <Cells>
    {#if !plan.offers.length && !plan.now}<Cell icon="clock" label="Another time" value={plan.wish ? `Asked for ${clock(plan.wish.at)}` : ''} details={other} bind:open />{/if}
    <Cell icon="bell" label="Remind me" value="15 min before" onclick={() => {}} />
    {#if !plan.answers[who]}<Cell icon="close" label="Can’t go" danger onclick={() => plan.says(who, 'no')} />{/if}
  </Cells>
</Stack>

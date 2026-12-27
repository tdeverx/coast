<!-- The same party for someone who is asked. They say yes at the foot, or ask for another time. -->
<script lang="ts">
  import { Cell, Cells, Crowd, Segmented, Stack, Swap, Text } from '../../coastal';
  import { clock } from '../spruce/data';
  import Paper from './Paper.svelte';
  import { faceOf, type Plan } from './plan.svelte';
  let { plan, host }: { plan: Plan; host: { name: string; art?: string } } = $props();
  const people = $derived([{ ...host, line: 'Host' }, ...plan.who.filter((name) => name !== 'Joss').map((name) => ({ ...faceOf(name), sign: '🍿' })), { ...faceOf('Joss'), line: 'You', near: plan.answers.Joss === 'yes' ? 1 : 0, sign: plan.answers.Joss === 'yes' ? '🍿' : undefined }]);
  const could = $derived([-30, 30, 60].map((by) => (plan.at ?? 0) + by));
  let open = $state(false);
  const wish = (at: number) => { plan.wish = plan.wish?.at === at ? undefined : { name: 'Joss', at }; };
</script>

{#snippet other()}{#each could as at (at)}<Cell label={clock(at)} pressed={plan.wish?.at === at} onclick={() => wish(at)} />{/each}{/snippet}
<Stack>
  <Paper {plan} faces={[]} />
  <Crowd label="Who comes" {people} />
  <Cells>
    <Cell icon="clock" label="Another time" value={plan.wish ? `Asked for ${clock(plan.wish.at)}` : ''} details={other} bind:open />
    <Cell icon="bell" label="Remind me" value="15 min before" onclick={() => {}} />
  </Cells>
</Stack>

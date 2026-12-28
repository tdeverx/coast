<!-- The same party for someone who is asked. They say yes at the foot, or ask for another time. -->
<script lang="ts">
  import { Cell, Cells, Crowd, Rows, Stack } from '../../coastal';
  import Blocks from './Blocks.svelte';
  import Some from './Some.svelte';
  import Weeks from './Weeks.svelte';
  import { clocked, faceOf, friends, liked, type Plan } from './plan.svelte';
  let { plan, host, who = 'Joss' }: { plan: Plan; /** Whose side this is. */ who?: string; host: { name: string; art?: string } } = $props();
  const people = $derived([{ ...host, line: 'Host' }, ...plan.who.filter((name) => name !== who).map((name) => ({ ...faceOf(name), sign: plan.asked && plan.answers[name] !== 'yes' ? undefined : '🍿' })), { ...faceOf(who), line: 'You', near: plan.answers[who] === 'yes' ? 1 : 0, sign: plan.answers[who] === 'yes' ? '🍿' : undefined }]);
  let open = $state(false), along = $state(false);
  const others = $derived(friends.filter(({ name }) => !plan.who.includes(name)));
  const more = $derived([...plan.suggested, ...liked([who]).filter((one) => !plan.titles.includes(one) && !plan.suggested.includes(one))].slice(0, 8));
</script>

{#snippet brings()}{#each others as { name, art } (name)}<Cell {art} label={name} onclick={() => plan.brings(name)} />{/each}{/snippet}
<Stack>
  {#if plan.note.trim()}<Rows label="What they say" notes={[{ id: 'note', title: plan.note, line: host.name, faces: [host] }]} />{/if}
  {#if plan.offers.length}<Weeks {plan} as={who} />{:else}<Crowd label="Who comes" {people} />{/if}
  {#if plan.titles.length > 1}<Blocks {plan} still />{/if}
</Stack>
{#if plan.lets.suggest}<Some title="What else?" all={more} {plan} wants={(id) => plan.ideas[id] ?? []} onlike={(id) => plan.likes(who, id)} />{/if}
<Stack>
  <Cells>
    {#if !plan.offers.length && !plan.now}<Cell icon="clock" label="Another time" value={plan.wish ? clocked(plan.wish) : ''} pressed={open} onclick={() => (open = !open)} />{/if}
    {#if plan.lets.bring && others.length}<Cell icon="friends" label="Bring someone" details={brings} bind:open={along} />{/if}
    {#if !plan.answers[who]}<Cell icon="close" label="Can’t go" danger onclick={() => plan.says(who, 'no')} />{/if}
  </Cells>
  {#if open && !plan.offers.length && !plan.now}<Weeks {plan} wish={who} />{/if}
</Stack>

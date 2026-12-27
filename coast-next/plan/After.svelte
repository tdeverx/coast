<!-- The party once everyone is asked: who has said what, and what you can still change. -->
<script lang="ts">
  import { Cell, Cells, Crowd, Rows, Stack, type NoteContent } from '../../coastal';
  import { clock } from '../spruce/data';
  import Blocks from './Blocks.svelte';
  import Offers from './Offers.svelte';
  import Paper from './Paper.svelte';
  import { faceOf, friends, type Plan } from './plan.svelte';
  let { plan, you, onend }: { plan: Plan; you: { name: string; art?: string }; onend: () => void } = $props();
  const word = (name: string) => (plan.answers[name] === 'yes' ? 'Coming' : plan.answers[name] === 'no' ? 'Can’t' : 'Asked');
  const people = $derived([{ ...you, line: 'You' }, ...plan.who.map((name) => ({ ...faceOf(name), line: word(name), near: plan.answers[name] === 'yes' ? 1 : 0, sign: plan.answers[name] === 'yes' ? '🍿' : undefined }))]);
  const notes = $derived<NoteContent[]>(plan.wish ? [{ id: 'wish', title: `Can we say ${clock(plan.wish.at)}?`, line: plan.wish.name, faces: [faceOf(plan.wish.name)], actions: [{ text: 'Move it', tone: 'success', run: plan.moves }, { text: 'Keep the time', icon: 'close', tone: 'danger', run: plan.keeps }] }] : []);
  const others = $derived(friends.filter(({ name }) => !plan.who.includes(name)));
  let more = $state(false);
  const ask = (name: string) => { plan.brings(name); setTimeout(() => { plan.answers = { ...plan.answers, [name]: 'yes' }; }, 1500); };
</script>

{#snippet asks()}{#each others as { name, art } (name)}<Cell {art} label={name} onclick={() => ask(name)} />{/each}{/snippet}
<Stack>
  <Paper {plan} faces={[]} />
  {#if plan.offers.length}<Offers {plan} alone />{:else}<Crowd label="Who comes" {people} />{/if}
  <Rows label="What they say" {notes} />
  {#if plan.titles.length > 1}<Blocks {plan} still />{/if}
  <Cells>
    <Cell icon="clock" label="Change it" onclick={plan.change} />
    {#if others.length}<Cell icon="friends" label="Ask someone else" details={asks} bind:open={more} />{/if}
    <Cell icon="calendar" label="Add to your calendar" onclick={() => {}} />
    <Cell icon="close" label="Call it off" danger onclick={onend} />
  </Cells>
</Stack>

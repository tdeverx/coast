<!-- The planner in one piece. Everything about it first, then one question at a time: what, when, who. From the second page on the ticket stands over it, empty at first, and fills in. The way back is the sidebar's own. More than one movie makes it a night, and when is a grid of evenings: one of them is the time, several let everyone choose. A concept. -->
<script lang="ts">
  import { Cell, Cells, Field, Section, Swap, Switch } from '../../coastal';
  import Blocks from './Blocks.svelte';
  import { wide } from '../spruce/data';
  import Everyone from './Everyone.svelte';
  import Weeks from './Weeks.svelte';
  import Some from './Some.svelte';
  import { before, friends, here, liked, tones, wanting, type Plan } from './plan.svelte';
  let { plan }: { plan: Plan } = $props();
  // What everyone who comes wants to see, under what: those most of them want first. Nobody yet: your own list.
  const shared = $derived(plan.who.length ? liked(plan.who) : here.slice(0, 9));
  const all = $derived([...plan.titles.filter((one) => !shared.includes(one)), ...shared].slice(0, 9));
  // The other way round too: what their friends want, for when nobody is picked yet.
  const everyone = friends.map(({ name }) => name), fans = (id: string) => everyone.filter((name) => wanting(name, id)), theirs = $derived(liked(everyone).filter((one) => !all.includes(one)).slice(0, 8));
  const title = $derived(!plan.who.length ? 'On your list' : plan.who.length === 1 ? `On ${plan.who[0]}’s list` : 'On their lists');
  const wants = (id: string) => plan.who.filter((name) => wanting(name, id));
</script>

{#snippet looks()}
  {#each plan.titles as one (one.id)}<Cell art={wide(one)} label={plan.titles.length > 1 ? one.name : 'Its picture'} pressed={!plan.tone && plan.cover === one} onclick={() => (plan.look = one.id)} />{:else}<Cell icon="image" label="Its picture" pressed={!plan.tone} onclick={() => (plan.look = '')} />{/each}
  {#each tones as { id, name } (id)}<Cell icon="ticket" tone={id} label={name} pressed={plan.tone === id} onclick={() => (plan.look = id)} />{/each}
{/snippet}
{#snippet reminders()}{#each before as { minutes, name } (minutes)}<Cell label={name} pressed={plan.remind === minutes} onclick={() => (plan.remind = minutes)} />{/each}{/snippet}
<Swap fit="high" id={plan.step} what={plan.step}>{#snippet children(step)}<div class="question">
  {#if step === 'how'}
    <Cells>
      <Cell icon="ticket" label="Name"><Field label="What the party is called" placeholder="Optional" length={40} bind:value={plan.called} /></Cell>
      <Cell icon="chat" label="Note"><Field label="A note with the invite" placeholder="Bring snacks" length={80} bind:value={plan.note} /></Cell>
      <Cell icon="sparkle" label="Ticket" value={tones.find(({ id }) => id === plan.tone)?.name ?? 'Its picture'} menu={looks} />
      <Cell icon="bell" label="Reminder" value={before.find(({ minutes }) => minutes === plan.remind)?.name} menu={reminders} />
    </Cells>
    <Cells>
      <Cell icon="friends" label="Friends can bring someone"><Switch label="Friends can bring someone" bind:on={plan.lets.bring} /></Cell>
      <Cell icon="bookmark" label="Friends can suggest more"><Switch label="Friends can suggest more" bind:on={plan.lets.suggest} /></Cell>
      <Cell icon="play" label="Everyone can pause and skip"><Switch label="Everyone can pause and skip" bind:on={plan.lets.control} /></Cell>
    </Cells>
  {:else if step === 'what'}
    {#if plan.titles.length > 1}<Section title="Your night" alone list="whole"><Blocks {plan} /></Section>{/if}
    <Some {title} {all} {plan} {wants} more large whole />
    {#if !plan.who.length}<Some title="On your friends’ lists" all={theirs} {plan} wants={fans} more large whole />{/if}
  {:else if step === 'when'}
    <Weeks {plan} />
  {:else}
    <Everyone {plan} />
  {/if}
</div>{/snippet}</Swap>

<style>
  /* A `Section` runs past the margins by itself, as it does in the sidebar. Whatever else stands here keeps them. */
  .question { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-section); margin-inline: calc(-1 * var(--space-edge)); padding-block: var(--space-gap); }
  .question > :global(:not(section)) { margin-inline: var(--space-edge); }
</style>

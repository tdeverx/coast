<!-- The first lines of the tab: every automation. They go in a `Section` with a list. -->
<script lang="ts">
  import { Cell, Cells, Stack, Switch } from '../../coastal';
  import { people } from '../hub/people';
  import { always, starters, type Automation, type Automations } from './automations.svelte';
  let { automations, onopen }: { automations: Automations; onopen: (id: string) => void } = $props();
  const own = $derived(automations.all.filter(({ about, by }) => !about && !by)), members = $derived(automations.all.filter(({ by }) => by)), of = (about: string) => automations.all.filter((one) => one.about === about);
  // An admin cannot undo what the owner paused.
  const theirs = $derived(automations.paused === 'owner' && automations.as === 'admin');
  const person = (id: string) => people.find((one) => one.id === id)!;
</script>

{#snippet row(one: Automation)}<Cell icon={one.icon} label={one.name} line={automations.mine(one) ? automations.next(one) : 'Locked'} value={automations.state(one)} opens onclick={() => onopen(one.id)} />{/snippet}
{#snippet news()}
  <Cell icon="plus" label="Start from nothing" onclick={() => onopen(automations.make())} />
  {#each starters as one (one.id)}<Cell icon={one.icon} label={one.name} onclick={() => onopen(automations.make(one))} />{/each}
{/snippet}


<Stack>
  <Cells title="Requests" message={automations.runs ? undefined : 'Coast can’t run these yet. What you set is kept.'}>{#each of('requests') as one (one.id)}{@render row(one)}{/each}</Cells>
  <Cells title="Playback">{#each of('playback') as one (one.id)}{@render row(one)}{/each}</Cells>
  <Cells title="Your own">
    {#each own as one (one.id)}{@render row(one)}{/each}
    <Cell icon="plus" label="Make one" menu={news} />
  </Cells>
  <Cells title="All of them">
    <Cell icon="pause" label={automations.as === 'owner' ? 'Pause everything' : 'Pause all but the locked'} disabled={theirs}><Switch bind:on={() => !!automations.paused, (on) => { automations.paused = on ? automations.as : ''; }} /></Cell>
  </Cells>
</Stack>
<Cells title="Tasks">{#each of('tasks') as one (one.id)}{@render row(one)}{/each}</Cells>
<Stack>
  <Cells title="Always running" message="Never waits and can’t be turned off.">{#each always as one (one.label)}<Cell icon={one.icon} label={one.label} />{/each}</Cells>
  {#if members.length}<Cells title="From members">{#each members as one (one.id)}{@const by = person(one.by!)}<Cell art={by.face} label={one.name} line={by.name} value={automations.state(one)} opens onclick={() => onopen(one.id)} />{/each}</Cells>{/if}
</Stack>

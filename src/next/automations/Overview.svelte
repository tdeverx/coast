<!-- The first lines of the tab: every automation. They go in a `Section` with a list. -->
<script lang="ts">
  import { Cell, Cells, Stack, Switch } from 'coastal';
  import { alone, always, starters, taskGroups } from '#lib/automations/ready.js';
  import type { Kept } from './kept.svelte';
  import { iconOf, lineOf, stateOf, type One } from './words';
  let { kept, onopen }: { kept: Kept; onopen: (id?: string) => void } = $props();
  const { all, view } = $derived(kept), of = (about: One['about']) => all.filter((one) => one.about === about && (about || one.ready)), own = $derived(all.filter(({ ready }) => !ready));
  // An admin cannot undo what the owner paused, and developer mode is not a pause anyone can end here.
  const theirs = $derived(view.developer || (view.paused === 'owner' && !view.you.owner));
  /** The tasks that are unfolded, one group at a time. */
  let open: string | undefined = $state();
  /** What a folded group says: how many are in it, or that one of them needs a look. */
  const worth = (some: object[]) => (some.some((one) => 'steps' in one && ['Needs a look', 'Can’t run yet'].includes(stateOf(one as One, view))) ? 'Needs a look' : `${some.length}`);
  const make = async (from?: (typeof starters)[number]) => onopen(await kept.make(from));
</script>

{#snippet row(one: One)}<Cell icon={iconOf(one)} label={one.name} line={lineOf(one, view)} value={stateOf(one, view)} opens onclick={() => onopen(one.id)} />{/snippet}
{#snippet news()}
  <Cell icon="plus" label="Start from nothing" onclick={() => void make()} />
  {#each starters as one (one.id)}<Cell icon={iconOf(one)} label={one.name} onclick={() => void make(one)} />{/each}
{/snippet}

<Stack>
  <Cells title="Your own">
    {#each own as one (one.id)}{@render row(one)}{/each}
    <Cell icon="plus" label="Make one" menu={news} />
  </Cells>
  <Cells title="Tasks">{#each taskGroups as group (group.id)}{@const some = group.has.flatMap((id) => of('tasks').find((one) => one.id === id) ?? alone.find((one) => one.id === id) ?? [])}
    <Cell icon={iconOf(group)} label={group.name} value={worth(some)} bind:open={() => open === group.id, (on) => (open = on ? group.id : undefined)}>{#snippet details()}{#each some as one (one.id)}{#if 'steps' in one}{@render row(one)}{:else}<Cell icon={iconOf(one)} label={one.name} value="By itself" />{/if}{/each}{/snippet}</Cell>
  {/each}</Cells>
</Stack>
<Stack>
  <Cells title="Requests">{#each of('requests') as one (one.id)}{@render row(one)}{/each}</Cells>
  <Cells title="Playback">{#each of('playback') as one (one.id)}{@render row(one)}{/each}</Cells>
  <Cells title="Messages">{#each of(undefined) as one (one.id)}{@render row(one)}{/each}</Cells>
</Stack>
<Stack>
  <Cells title="All of them" message={view.developer ? 'Everything stands still in developer mode.' : theirs ? 'The owner paused everything.' : view.paused ? 'Coast’s own tasks go on, on their timing.' : undefined}>
    <Cell icon="pause" label={view.you.owner ? 'Pause everything' : 'Pause all but the locked'} disabled={theirs}><Switch bind:on={() => !!view.paused, (on) => void kept.pause(on)} /></Cell>
  </Cells>
  <Cells title="Always running" message="Never waits and can’t be turned off.">{#each always as one (one.label)}<Cell icon={iconOf(one)} label={one.label} />{/each}</Cells>
</Stack>

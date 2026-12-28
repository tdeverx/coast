<!-- The automations about one thing, as lines that lead to their settings. Without any there is nothing. -->
<script lang="ts">
  import { Cell, Cells } from 'coastal';
  import { alone, starters, taskGroups } from '#lib/automations/ready.js';
  import type { Kept } from './kept.svelte';
  import { iconOf, lineOf, stateOf, type One } from './words';
  let { of: kind, title, kept, onopen, onmake }: {
    /** `messages` are the ones that came with Coast and are about neither requests nor playback, `own` the ones made here. */
    of: 'requests' | 'playback' | 'messages' | 'tasks' | 'own';
    title: string;
    kept: Kept; onopen: (id: string) => void;
    /** Hears which one was made, for `own`. */
    onmake?: (id: string) => void;
  } = $props();
  const { all, view } = $derived(kept);
  const here = $derived(all.filter(({ about, ready }) => (kind === 'own' ? !ready : kind === 'messages' ? ready && !about : about === kind)));
  /** The tasks that are unfolded, one group at a time. */
  let open: string | undefined = $state();
  /** What a folded group says: how many are in it, or that one of them needs a look. */
  const worth = (some: object[]) => (some.some((one) => 'steps' in one && ['Needs a look', 'Can’t run yet'].includes(stateOf(one as One, view))) ? 'Needs a look' : `${some.length}`);
  const make = async (from?: (typeof starters)[number]) => { const id = await kept.make(from); if (id) onmake?.(id); };
</script>

{#snippet row(one: One)}<Cell icon={iconOf(one)} label={one.name} line={lineOf(one, view)} value={stateOf(one, view)} opens onclick={() => onopen(one.id)} />{/snippet}
{#snippet news()}
  <Cell icon="plus" label="Start from nothing" onclick={() => void make()} />
  {#each starters as one (one.id)}<Cell icon={iconOf(one)} label={one.name} onclick={() => void make(one)} />{/each}
{/snippet}

{#if kind === 'tasks'}
  <Cells {title}>{#each taskGroups as group (group.id)}{@const some = group.has.flatMap((id) => here.find((one) => one.id === id) ?? alone.find((one) => one.id === id) ?? [])}
    <Cell icon={iconOf(group)} label={group.name} value={worth(some)} bind:open={() => open === group.id, (on) => (open = on ? group.id : undefined)}>{#snippet details()}{#each some as one (one.id)}{#if 'steps' in one}{@render row(one)}{:else}<Cell icon={iconOf(one)} label={one.name} value="By itself" />{/if}{/each}{/snippet}</Cell>
  {/each}</Cells>
{:else if here.length || kind === 'own'}
  <Cells {title}>
    {#each here as one (one.id)}{@render row(one)}{/each}
    {#if kind === 'own' && view.may.change}<Cell icon="plus" label="Make one" menu={news} />{/if}
  </Cells>
{/if}

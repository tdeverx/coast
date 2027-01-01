<!-- Everyone by group, and moving several at once. -->
<script lang="ts">
  import { Button, Cell, Cells, Stack } from 'coastal';
  import { about, nameOf, roleOf, runners, seen, type Someone } from './access';
  import type { People } from './roster.svelte';
  let { people, busy, onmove, onpath }: {
    people: People;
    /** What moving them changes is being looked up. */
    busy: boolean;
    onmove: (who: Someone[], to: string | null) => void;
    onpath: (path: string[]) => void;
  } = $props();
  let choosing = $state(false), chosen = $state.raw<string[]>([]);
  const pick = (id: string) => { chosen = chosen.includes(id) ? chosen.filter((one) => one !== id) : [...chosen, id]; };
  const stop = () => { choosing = false; chosen = []; };
  const move = (to: string | null) => { onmove(people.everyone.filter(({ id }) => chosen.includes(id)), to); stop(); };
  const alone = $derived(people.inside(null));
</script>

{#snippet to()}{#each people.groups as group (group.id)}<Cell icon="friends" label={group.name} onclick={() => move(group.id)} />{/each}<Cell icon="minusCircle" label="No group" onclick={() => move(null)} />{/snippet}
{#snippet choose()}
  <Stack across="wrap">
    {#if choosing}<Button tinted icon="arrow" label={chosen.length ? `Move ${chosen.length} to` : 'Move to'} disabled={!chosen.length} menu={to} /><Button label="Done" onclick={stop} />
    {:else}<Button icon="checklist" label="Select" {busy} onclick={() => (choosing = true)} /><Button icon="plus" label="New group" onclick={() => onpath(['group', 'new'])} />{/if}
  </Stack>
{/snippet}
{#snippet person(one: Someone)}
  {@const picks = choosing && one.role === 'user'}
  <Cell icon="user" art={one.avatar ?? undefined} label={nameOf(one)} line={about(one, people.everyone)} value={choosing ? undefined : one.role === 'admin' ? roleOf(one) : seen(one.seenAt)} opens={!choosing} pressed={picks ? chosen.includes(one.id) : undefined} disabled={choosing && !(picks && one.mayChange)}
    onclick={() => (choosing ? pick(one.id) : onpath(['person', one.id]))} />
{/snippet}

<Stack>
  {#if people.may.change}{@render choose()}{/if}
  {#each people.groups as group (group.id)}
    <Cells title={group.name}>
      <Cell icon="sliders" label="What they can do" opens disabled={choosing} onclick={() => onpath(['group', group.id])} />
      {#each people.inside(group.id) as one (one.id)}{@render person(one)}{/each}
    </Cells>
  {/each}
  {#if alone.length}<Cells title="No group"><Cell icon="sliders" label="What they can do" value="Everyone" opens disabled={choosing} onclick={() => onpath(['server'])} />{#each alone as one (one.id)}{@render person(one)}{/each}</Cells>{/if}
  <Cells title="Runs the server">{#each runners(people.everyone) as one (one.id)}{@render person(one)}{/each}</Cells>
</Stack>

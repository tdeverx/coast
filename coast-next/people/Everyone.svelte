<!-- Everyone by group, and what was changed. Stands under the first lines of the tab. -->
<script lang="ts">
  import { Button, Cell, Cells, Section, Stack } from '../../coastal';
  import { levelOf, mayChange } from './access';
  import type { People, Someone } from './people.svelte';
  let { people, onopen }: { people: People; onopen: (id: string) => void } = $props();
  let choosing = $state(false), chosen = $state<string[]>([]);
  const may = $derived(levelOf(people.me, 'people') === 'change');
  const about = (one: Someone) => [one.suspended ? 'Suspended' : undefined, one.role === 'member' ? undefined : one.role === 'owner' ? 'Owner' : 'Admin', one.home && `${one.home.of}’s home`, one.until && `Until ${one.until}`].filter(Boolean).join(', ') || undefined;
  const pick = (id: string) => { chosen = chosen.includes(id) ? chosen.filter((one) => one !== id) : [...chosen, id]; };
  const stop = () => { choosing = false; chosen = []; };
  const move = (to: string) => { for (const id of chosen) people.move(people.one(id)!, to); stop(); };
</script>

{#snippet to()}{#each people.groups as group (group.id)}<Cell icon="friends" label={group.name} onclick={() => move(group.id)} />{/each}{/snippet}
{#snippet choose()}
  <Stack across="wrap">
    {#if choosing}<Button tinted icon="arrow" label={chosen.length ? `Move ${chosen.length} to` : 'Move to'} disabled={!chosen.length} menu={to} /><Button label="Done" onclick={stop} />
    {:else}<Button icon="checklist" label="Select" onclick={() => (choosing = true)} /><Button icon="plus" label="New group" onclick={() => onopen(people.make())} />{/if}
  </Stack>
{/snippet}

<Section title="Everyone" list end={may ? choose : undefined}>
  {#each people.groups as group (group.id)}
    <Cells title={group.name}>
      <Cell icon="sliders" label="What they can do" opens disabled={choosing} onclick={() => onopen(group.id)} />
      {#each people.inside(group.id) as one (one.id)}
        <Cell art={one.face} label={one.name} line={about(one)} value={choosing ? undefined : one.seen} opens={!choosing} pressed={choosing ? chosen.includes(one.id) : undefined} disabled={choosing && !mayChange(people.me, one)} onclick={() => (choosing ? pick(one.id) : onopen(one.id))} />
      {/each}
    </Cells>
  {/each}
</Section>
<Section title="What changed" list>
  <Cells label="What changed">{#each people.did.slice(0, 8) as one (one.id)}<Cell icon="history" label={one.what} line={`${one.line}, by ${one.who}`} long value={one.when} />{/each}</Cells>
</Section>

<!-- What admins get to. One answer for all of them together, and only the owner changes it. -->
<script lang="ts">
  import { Cell, Cells, Picker, Section, Switch } from 'coastal';
  import type { AdminLevel } from '#lib/auth/admin-areas.js';
  import { areas, levels, nameOf, roleOf, runners } from './access';
  import type { People } from './roster.svelte';
  let { people, onpath }: { people: People; onpath: (path: string[]) => void } = $props();
  const own = $derived(people.you.owner);
</script>

<Section title="What admins get to" list>
  <Cells title="Parts of the server" message={own ? 'The same for every admin. You always get to everything.' : 'The same for every admin. Only the owner can change this.'}>
    {#each areas as { id, label, icon } (id)}<Picker {icon} {label} disabled={!own} options={levels} bind:value={() => people.areas?.[id] ?? 'hidden', (to) => void people.open({ areas: { [id]: to as AdminLevel } })} />{/each}
  </Cells>
  <Cells title="Other admins" message="Only the owner changes an admin or takes that away again.">
    <Cell icon="shield" label="Make admins" line="They can make a member an admin" disabled={!own}><Switch bind:on={() => people.makes, (on) => void people.open({ makes: on })} /></Cell>
  </Cells>
  <Cells title="Who they are">
    {#each runners(people.everyone) as one (one.id)}<Cell icon="user" art={one.avatar ?? undefined} label={nameOf(one)} value={roleOf(one)} opens onclick={() => onpath(['person', one.id])} />{/each}
  </Cells>
</Section>

<!-- The pill that opens the hub and says what happens, with the buttons that break off from it. Goes in the pill layer. -->
<script lang="ts">
  import { Button, Pill, type NoteContent } from '../../coastal';
  import type { Hub } from './sidebar.svelte';
  import { statuses } from '../settings/list.svelte';
  import { people } from './people';
  import Rest from './Rest.svelte';
  let { hub, notes, onleave, shown = true }: {
    hub: Hub;
    /** What it says, when that is not simply everything that happens. */
    notes?: NoteContent[];
    onleave?: (note: NoteContent) => void;
    shown?: boolean;
  } = $props();
  const count = $derived(hub.count), status = $derived(hub.me === 'backstage' ? undefined : statuses.find(({ value }) => value === hub.status));
  const you = $derived(people.find(({ id }) => id === hub.me)!);
  const label = $derived(['Your hub', status?.label, count && `${count} new`].filter(Boolean).join(', '));
</script>

<Pill notes={notes ?? hub.history.notes} activity={hub.invite && hub.history.here(hub.invite)} onleave={onleave ?? hub.history.leave} you={{ name: you.name, art: you.face, status }} {label} pressed={hub.open} onclick={hub.flip} {shown} bind:width={hub.rest} bind:reach={hub.room} bind:over={hub.over}>
  {#snippet beside(connected)}
    <Button bare icon="bell" label={count ? `Activity, ${count} new` : 'Activity'} news={count > 0} {connected} pressed={hub.place === hub.told} onclick={() => hub.go(hub.told)} />
    <Button bare icon="settings" label="Settings" {connected} pressed={hub.place === 'settings'} onclick={() => hub.go('settings')} />
  {/snippet}
  <Rest {count} invite={hub.invite} />
</Pill>

<!-- The pill that opens the hub and says what happens, with the buttons that break off from it. Goes in the pill layer. -->
<script lang="ts">
  import { Button, Pill, type NoteContent } from '../../coastal';
  import type { Hub } from './sidebar.svelte';
  import { statuses } from './people';
  import Rest from './Rest.svelte';
  let { hub, notes, onleave, shown = true }: {
    hub: Hub;
    /** What it says, when that is not simply everything that happens. */
    notes?: NoteContent[];
    onleave?: (note: NoteContent) => void;
    shown?: boolean;
  } = $props();
  const count = $derived(hub.count), how = $derived(hub.me === 'backstage' ? undefined : statuses.find(({ value }) => value === hub.status)?.label);
  const label = $derived(['Your hub', how, count && `${count} new`].filter(Boolean).join(', '));
</script>

<Pill notes={notes ?? hub.history.notes} activity={hub.invite && hub.history.here(hub.invite)} onleave={onleave ?? hub.history.leave} {label} pressed={hub.open} onclick={hub.flip} {shown} bind:width={hub.rest} bind:reach={hub.room} bind:over={hub.over}>
  {#snippet beside()}
    <Button bare icon="bell" label={count ? `Activity, ${count} new` : 'Activity'} news={count > 0} connected={!hub.open} pressed={hub.place === 'activity'} onclick={() => hub.go('activity')} />
    <Button bare icon="settings" label="Settings" connected={!hub.open} pressed={hub.place === 'settings'} onclick={() => hub.go('settings')} />
  {/snippet}
  <Rest me={hub.me} status={hub.status} {count} invite={hub.invite} open={hub.open} />
</Pill>

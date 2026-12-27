<!-- The pill that opens the hub and says what happens, with the bell and the close button that break off from it. Goes in the pill layer. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { Button, Pill, type NoteContent } from '../../coastal';
  import type { Hub } from './sidebar.svelte';
  import { statuses } from '../settings/list.svelte';
  import { people } from './people';
  import Rest from './Rest.svelte';
  let { hub, notes, onleave, shown = true, upright = false, instead }: {
    hub: Hub;
    /** What it says, when that is not simply everything that happens. */
    notes?: NoteContent[];
    onleave?: (note: NoteContent) => void;
    shown?: boolean;
    /** On top of the strip it stands on its end. */
    upright?: boolean;
    /** Something else has the whole screen and took the picture over, like picking who you are. This is the one button left of it all. */
    instead?: Pick<ComponentProps<typeof Button>, 'icon' | 'label' | 'onclick'>;
  } = $props();
  const count = $derived(hub.count), fresh = $derived(hub.news.activity), status = $derived(statuses.find(({ value }) => value === hub.status));
  const you = $derived(people.find(({ id }) => id === hub.me)!);
  /** An invite runs out, so it goes before the party you are in. */
  const ongoing = $derived(hub.invite ? hub.history.here(hub.invite) : hub.going.party);
  const label = $derived(['Your hub', status?.label, !hub.invite && hub.going.party?.line, count && `${count} new`].filter(Boolean).join(', '));
</script>

<Pill notes={notes ?? hub.history.notes} activity={ongoing} onleave={onleave ?? hub.history.leave} you={{ name: you.name, art: you.face, status }} {label} pressed={hub.open || !!instead} onclick={upright ? hub.press : hub.flip} {shown} {upright} bind:width={hub.rest} bind:reach={hub.room} bind:over={hub.over}>
  {#snippet beside(connected)}
    {#if !instead}<Button bare icon="bell" label={fresh ? `Activity, ${fresh} new` : 'Activity'} news={fresh > 0} {connected} pressed={hub.place === 'activity'} onclick={() => hub.go('activity')} />{/if}
    <Button bare icon={instead?.icon ?? 'close'} label={instead?.label ?? 'Close'} {connected} onclick={instead?.onclick ?? hub.close} />
  {/snippet}
  {#snippet children(upright)}<Rest {count} {ongoing} {upright} />{/snippet}
</Pill>

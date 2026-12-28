<!-- The pill that opens the hub and says what happens, with the bell and the close button that break off from it. Goes in the pill layer. -->
<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import { Button, Pill } from 'coastal';
  import { userStatus } from '#lib/social/status.svelte.js';
  import type { Hub } from './hub.svelte';
  import Rest from './Rest.svelte';
  import { statuses } from './statuses';
  let { hub, you, shown = true, upright = false, instead }: {
    hub: Hub;
    /** Whoever looks. */
    you: { name: string; art?: string };
    shown?: boolean;
    /** On top of the strip it stands on its end. */
    upright?: boolean;
    /** Something else has the whole screen and took the picture over, like picking who is watching. This is the one button left of it all. */
    instead?: Pick<ComponentProps<typeof Button>, 'icon' | 'label' | 'onclick'>;
  } = $props();
  const told = $derived(hub.told()), fresh = $derived(hub.news), status = $derived(hub.may().social ? statuses.find(({ value }) => value === userStatus.preference) : undefined);
  const coming = $derived(hub.requests.coming && { ...hub.requests.coming, open: () => hub.ask('list', `one:${hub.requests.coming!.id.replace('coming-', '')}`) });
  /** An invite runs out, so it goes before the party you are in, and that before a title that comes in. While Caption says it, it is not here too. */
  const ongoing = $derived(told?.invite && !told.notes.some((note) => note.id === told.invite!.id && told.loud(note)) ? told.here(told.invite) : hub.going.party ?? coming);
  /** What is for right now stands over the page, so Caption says that. What is about the server comes out of its own pill on the strip, and only without that out of this one. */
  const notes = $derived((hub.strip ? told?.said.activity : told?.notes)?.filter((note) => !told!.loud(note)) ?? []);
  const label = $derived(['Your hub', status?.label, ongoing?.line, fresh && `${fresh} new`].filter(Boolean).join(', '));
</script>

<Pill {notes} activity={ongoing} onleave={(note, sent) => told?.leave(note, sent)} you={{ ...you, status }} {label} pressed={hub.open || !!instead} onclick={upright ? hub.press : hub.flip} {shown} {upright} bind:width={hub.rest} bind:reach={hub.room} bind:over={hub.over}>
  {#snippet beside(connected)}
    {#if !instead}<Button bare icon="bell" label={fresh ? `Activity, ${fresh} new` : 'Activity'} news={fresh > 0} {connected} pressed={hub.place === 'activity'} onclick={() => hub.go('activity')} />{/if}
    <Button bare icon={instead?.icon ?? 'close'} label={instead?.label ?? 'Close'} {connected} onclick={instead?.onclick ?? hub.close} />
  {/snippet}
  {#snippet children(upright)}<Rest count={fresh} {ongoing} {upright} />{/snippet}
</Pill>

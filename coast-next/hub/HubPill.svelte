<!-- The pill that opens the hub and says what happens, with the buttons that break off from it. Goes in the pill layer. -->
<script lang="ts">
  import { Button, clock, Icon, Media, Pill, Stack, Surface, Swap, Text, type NoteContent } from '../../coastal';
  import type { Hub } from './sidebar.svelte';
  let { hub, notes, onleave, shown = true }: {
    hub: Hub;
    /** What it says, when that is not simply everything that happens. */
    notes?: NoteContent[];
    onleave?: (note: NoteContent) => void;
    shown?: boolean;
  } = $props();
  const count = $derived(hub.count);
</script>

<Pill notes={notes ?? hub.history.notes} activity={hub.invite && hub.history.here(hub.invite)} onleave={onleave ?? hub.history.leave} label={count ? `Your hub, ${count} new` : 'Your hub'} pressed={hub.open} onclick={hub.flip} {shown} bind:width={hub.rest} bind:reach={hub.room} bind:over={hub.over}>
  {#snippet beside()}
    <Button bare icon="bell" label={count ? `Activity, ${count} new` : 'Activity'} news={count > 0} connected={!hub.open} pressed={hub.place === 'activity'} onclick={() => hub.go('activity')} />
    <Button bare icon="settings" label="Settings" connected={!hub.open} pressed={hub.place === 'settings'} onclick={() => hub.go('settings')} />
  {/snippet}
  <Swap id={hub.invite?.id ?? 'you'} what={hub.invite ?? 'you'} fit>{#snippet children(what)}{#if typeof what === 'string'}<Surface shape="circle" />{:else}<Stack across gap="nest"><Media size="control" shape="circle" art={what.faces?.[0].art} name="" /><Text counts>{clock(what.left ?? 0)}</Text></Stack>{/if}{/snippet}</Swap>
  <Swap fit what={hub.open || !count ? undefined : count}>{#snippet children(count)}<Text counts>{count}</Text>{/snippet}</Swap><Swap fit what={hub.open ? 'close' : 'left'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap>
</Pill>

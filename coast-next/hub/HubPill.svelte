<!-- The pill that opens the hub and says what happens, with the buttons that break off from it. Goes in the pill layer. -->
<script lang="ts">
  import { Button, clock, Icon, Media, Pill, Stack, Swap, Text, type NoteContent } from '../../coastal';
  import type { Hub } from './sidebar.svelte';
  import { people } from './people';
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
  <!-- Your own face and what is new, until the side is open: there both stand in it. Only an invite nobody answered stays. -->
  <Swap fit id={hub.open && !hub.invite ? 'close' : 'rest'} what={{ open: hub.open, invite: hub.invite, me: hub.me, count }}>{#snippet children(now)}{#if now.open && !now.invite}<Icon name="close" />{:else}<Stack across gap="nest">
    <Swap id={now.invite?.id ?? now.me} what={now} fit>{#snippet children({ invite, me })}{#if invite}<Stack across gap="nest"><Media size="control" shape="circle" art={invite.faces?.[0].art} name="" /><Text counts>{clock(invite.left ?? 0)}</Text></Stack>{:else}<Media size="control" shape="circle" art={people.find((person) => person.id === me)?.face} name="" />{/if}{/snippet}</Swap>
    {#if now.count && !now.open}<Swap fit what={now.count}>{#snippet children(count)}<Text counts>{count}</Text>{/snippet}</Swap>{/if}
    <Swap fit what={now.open ? 'close' : 'left'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap>
  </Stack>{/if}{/snippet}</Swap>
</Pill>

<!-- A friend's page in the hub: what they are on, and what is between the two of you. Whose it is stands at its top, and leads to their whole profile. The same in the hub and beside the strip. -->
<script lang="ts">
  import { Cell, Cells, Profile, Rows, Stack, Switch, type NoteContent } from 'coastal';
  import { goto } from '$app/navigation';
  import { player } from '#lib/playback/client.svelte.js';
  import { reader } from '#lib/reading/client.svelte.js';
  import { syncedCommand, syncedPlayer, canInviteToParty, isSyncHost } from '#lib/playback/synced/client.svelte.js';
  import type { Friends, Known } from './friends.svelte';
  import type { Going } from './going.svelte';
  import { copyProfile } from '../profile/link';
  let { friend, friends, going, onplan, whole, ongone }: {
    friend: Known; friends: Friends;
    /** Parties, when whoever looks may have them. */
    going?: Going;
    /** Plans one for later with them, when that is something Coast does. */
    onplan?: () => void;
    /** Where their profile is. */
    whole?: string;
    /** They are no longer a friend. */
    ongone: () => void;
  } = $props();
  const { doing, name, page, art, note, status, seen } = $derived(friend);
  /** The same row as in the list, but here it is about the title: whose it is stands over it. Without one there is no row. */
  const now = $derived<NoteContent | undefined>(doing && { ...note, faces: undefined, title: doing.name, line: undefined, done: doing.done, open: () => void goto(doing.href) });
  /** What the two of you could watch together: the party you are in, or what plays or is open here. */
  const room = $derived(syncedPlayer.room), there = $derived(room?.participants.find(({ userId }) => userId === friend.id));
  const on = $derived(reader.session ?? player.session);
  const together = $derived(there ? (there.joined ? 'In your party' : 'Invited') : room || on ? (on?.title ?? 'Your party') : 'Play or open something first');
  let asking = $state(false);
  async function ask() { asking = true; try { await going?.invite(friend.id); } finally { asking = false; } }
</script>

<Stack>
  <Profile {name} {art} {status} pinned={friends.pinned(friend)} line={seen} href={whole} />
  {#if now}<Rows label={`What ${name} is on`} notes={[now]} />{/if}
  <Cells label={`You and ${name}`}>
    {#if going}<Cell icon="party" label={reader.session ? 'Read together' : 'Watch together'} line={together} busy={asking} disabled={!!there || !(room || on) || !canInviteToParty()} onclick={ask} />{/if}
    {#if onplan}<Cell icon="party" label="Plan a party" opens onclick={onplan} />{/if}
    <Cell icon="pin" label="Pin to the top"><Switch label="Pin to the top" bind:on={() => friends.pinned(friend), () => friends.pin(friend)} /></Cell>
  </Cells>
  {#if going && there && isSyncHost()}
    <Cells label="In your party">
      {#if there.joined}<Cell icon="party" label="Make host" onclick={() => void syncedCommand('promote', { userId: friend.id })} />{/if}
      <Cell icon="logout" label={there.joined ? 'Take out of the party' : 'Take back the invite'} danger onclick={() => void syncedCommand('kick', { userId: friend.id })} />
    </Cells>
  {/if}
  <Cells label="More">{#if page}<Cell icon="link" label="Copy link to profile" onclick={() => void copyProfile(page, name)} />{/if}<Cell icon="minus" label="Remove friend" danger onclick={() => friends.remove(friend, ongone)} /></Cells>
</Stack>

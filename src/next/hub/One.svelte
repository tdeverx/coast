<!-- A friend's page in the hub: what they are on, and what is between the two of you. Whose it is stands at its top, and leads to their whole profile. The same in the hub and beside the strip. -->
<script lang="ts">
  import { Cell, Cells, Profile, Rows, Stack, Switch, type NoteContent } from 'coastal';
  import { goto } from '$app/navigation';
  import type { Friends, Known } from './friends.svelte';
  let { friend, friends, whole, ongone }: {
    friend: Known; friends: Friends;
    /** Where their profile is. */
    whole?: string;
    /** They are no longer a friend. */
    ongone: () => void;
  } = $props();
  const { doing, name, art, note, status, seen } = $derived(friend);
  /** The same row as in the list, but here it is about the title: whose it is stands over it. Without one there is no row. */
  const now = $derived<NoteContent | undefined>(doing && { ...note, faces: undefined, title: doing.name, line: undefined, done: doing.done, open: () => void goto(doing.href) });
</script>

<Stack>
  <Profile {name} {art} {status} pinned={friends.pinned(friend)} line={seen} href={whole} />
  {#if now}<Rows label={`What ${name} is on`} notes={[now]} />{/if}
  <Cells label={`You and ${name}`}>
    <Cell icon="pin" label="Pin to the top"><Switch label="Pin to the top" bind:on={() => friends.pinned(friend), () => friends.pin(friend)} /></Cell>
  </Cells>
  <Cells label="More"><Cell icon="minus" label="Remove friend" danger onclick={() => friends.remove(friend, ongone)} /></Cells>
</Stack>

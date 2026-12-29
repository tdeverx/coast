<!-- All your friends in the hub, however many, and a way to ask someone. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Lazy, Rows, Stack } from 'coastal';
  import type { Friends } from './friends.svelte';
  let { friends, named }: { friends: Friends; /** Whether anyone can be asked by their username. A profile without an account only has the people of its home. */ named: boolean } = $props();
  let name = $state('');
  const ask = () => { const who = name.trim(); name = ''; if (who) void friends.ask({ username: who }); };
  $effect(() => { void friends.waiting(); });
</script>

<Stack>
  {#if named || friends.asked.length}<Stack onsend={ask}><Cells label="Add a friend">
    {#if named}<Cell icon="plus" label="Add a friend" line={friends.refused}><Field bind:value={name} placeholder="Username" autocomplete="off" /><Button size="small" label="Ask" submit disabled={!name.trim()} /></Cell>{/if}
    {#each friends.asked as one (one)}<Cell icon="user" label={one} value="Asked" />{/each}
  </Cells></Stack>{/if}
  {#if friends.near.length}<Cells title="In your home" message={named ? undefined : friends.refused}>
    {#each friends.near as { userId, name, avatar } (userId)}<Cell icon={avatar ? undefined : 'user'} art={avatar ?? undefined} label={name}><Button size="small" label="Ask" onclick={() => void friends.ask({ userId })} /></Cell>{/each}
  </Cells>{/if}
  <Lazy label="Friends" items={friends.all} key={({ id }) => id}>{#snippet children(friend)}<Rows label={friend.name} notes={[friend.note]} />{/snippet}</Lazy>
</Stack>

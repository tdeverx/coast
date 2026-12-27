<!-- All your friends in the hub, however many, and a way to ask someone. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Lazy, Rows, Stack } from 'coastal';
  import type { Friends } from './friends.svelte';
  let { friends }: { friends: Friends } = $props();
  let name = $state('');
  const ask = () => { const who = name.trim(); name = ''; if (who) void friends.ask(who); };
  $effect(() => { void friends.waiting(); });
</script>

<Stack>
  <Stack onsend={ask}><Cells label="Add a friend">
    <Cell icon="plus" label="Add a friend" line={friends.refused}><Field bind:value={name} placeholder="Username" autocomplete="off" /><Button size="small" label="Ask" submit disabled={!name.trim()} /></Cell>
    {#each friends.asked as one (one)}<Cell icon="user" label={one} value="Asked" />{/each}
  </Cells></Stack>
  <Lazy label="Friends" items={friends.all} key={({ id }) => id}>{#snippet children(friend)}<Rows label={friend.name} notes={[friend.note]} />{/snippet}</Lazy>
</Stack>

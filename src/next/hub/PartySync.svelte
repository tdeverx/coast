<!-- How close this player is to the party, and how everyone in it is doing. It looks again every second for as long as it is open. -->
<script lang="ts">
  import { Cell, Divider } from 'coastal';
  import { localSyncDrift, resyncNow } from '#lib/playback/synced/client.svelte.js';
  import type { RoomState } from '#lib/playback/synced/model.js';
  import { apartSays, doingOf } from './party';
  let { room }: { room: RoomState } = $props();
  const reads = $derived(room.mediaType === 'reading');
  let apart = $state(localSyncDrift());
  $effect(() => { const clock = setInterval(() => { apart = localSyncDrift(); }, 1000); return () => clearInterval(clock); });
</script>

{#snippet all()}
  <Cell icon="refresh" label="Sync again" keeps onclick={() => void resyncNow()} />
  <Divider />
  {#each room.participants as person (person.userId)}<Cell art={person.avatar ?? undefined} icon={person.avatar ? undefined : 'user'} label={person.username} value={doingOf(person, room)} />{/each}
{/snippet}

<Cell icon="wave" label="In sync" value={reads ? undefined : apartSays(apart)} menu={all} />

<!-- The songs that come one after the other, and the one that plays. In a party whoever may change them can. Goes on a page of the pill that holds the controls. -->
<script lang="ts">
  import { Cell, Cells, Divider, Lazy, Scroll, Stack } from 'coastal';
  import { canEditPartyQueue, syncedCommand, syncedPlayer } from '#lib/playback/synced/client.svelte.js';
  import { requeued } from '../hub/party';
  import AddSongs from './AddSongs.svelte';
  import type { Playback } from './playback.svelte';
  let { playback }: { playback: Playback } = $props();
  const { player } = $derived(playback.engine), stuck = $derived(playback.engine.savedQueueRestriction);
  // The same song can be in it twice, so its place is a part of what it is.
  const songs = $derived(player.audioQueue.map((song, at) => ({ ...song, at })));
  const room = $derived(syncedPlayer.room?.mediaType === 'audio' && canEditPartyQueue() ? syncedPlayer.room : undefined);
  const change = (at: number, to: 'up' | 'down' | 'out') => { const next = room && requeued(room.queue, room.queueIndex, at, to); if (next) void syncedCommand('queue', next); };
  const add = (id: string) => { if (room) void syncedCommand('queue', { queue: [...room.queue, id], queueIndex: room.queueIndex }); };
  /** by hand: as many as Coast takes in one party */
  const MOST = 200;
</script>

{#snippet more()}{#if room}<AddSongs has={room.queue} onadd={add} />{/if}{/snippet}

<Stack>
  {#if songs.length}
    <Scroll label="Queue"><Cells material="fill" label="Queue"><Lazy label="Queue" gap="tight" items={songs} key={({ id, at }) => `${at} ${id}`}>
      {#snippet children({ title, at, availability })}
        {@const off = !!playback.host || availability !== 'available'}
        {#snippet does()}
          <Cell icon="play" label="Play" disabled={off} onclick={() => playback.song(at)} />
          <Cell icon="left" label="Move earlier" disabled={!at} onclick={() => change(at, 'up')} />
          <Cell icon="right" label="Move later" disabled={at === songs.length - 1} onclick={() => change(at, 'down')} />
          <Divider />
          <Cell icon="minus" label="Take out" danger disabled={at === player.audioIndex} onclick={() => change(at, 'out')} />
        {/snippet}
        <Cell label={title} line={availability === 'available' ? undefined : 'Not here to play'} pressed={at === player.audioIndex} disabled={!room && off} menu={room ? does : undefined} onclick={room ? undefined : () => playback.song(at)} />
      {/snippet}
    </Lazy></Cells></Scroll>
  {/if}
  <Cells material="fill">
    {#if room}<Cell icon="plus" label="Add songs" disabled={room.queue.length >= MOST} menu={more} />{/if}
    <Cell icon="play" label="Play saved queue" line={stuck} disabled={!!stuck} onclick={playback.saved} />
  </Cells>
</Stack>

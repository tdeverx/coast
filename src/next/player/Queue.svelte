<!-- The songs that come one after the other, and the one that plays. Goes on a page of the pill that holds the controls. -->
<script lang="ts">
  import { Cell, Cells, Lazy, Scroll, Stack } from 'coastal';
  import type { Playback } from './playback.svelte';
  let { playback }: { playback: Playback } = $props();
  const { player } = $derived(playback.engine), stuck = $derived(playback.engine.savedQueueRestriction);
  // The same song can be in it twice, so its place is a part of what it is.
  const songs = $derived(player.audioQueue.map((song, at) => ({ ...song, at })));
</script>

<Stack>
  {#if songs.length}
    <Scroll label="Queue"><Cells material="fill" label="Queue"><Lazy label="Queue" gap="tight" items={songs} key={({ id, at }) => `${at} ${id}`}>
      {#snippet children({ title, at, availability })}<Cell label={title} line={availability === 'available' ? undefined : 'Not here to play'} pressed={at === player.audioIndex} disabled={!!playback.host || availability !== 'available'} onclick={() => playback.song(at)} />{/snippet}
    </Lazy></Cells></Scroll>
  {/if}
  <Cells material="fill"><Cell icon="play" label="Play saved queue" line={stuck} disabled={!!stuck} onclick={playback.saved} /></Cells>
</Stack>

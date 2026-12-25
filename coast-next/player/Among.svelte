<!-- What it is one of: the episodes, or the songs to come. -->
<script lang="ts">
  import { Card, Section } from '../../coastal';
  import type { Playback } from './playback.svelte';
  let { playback }: { playback: Playback } = $props();
  const now = $derived(playback.last), song = $derived(now.kind === 'song');
</script>

{#if playback.among}<Section title={playback.among.title}>{#each playback.among.list as { id, art, title, line, short } (id)}<Card shape={song ? 'square' : 'wide'} caption {art} name={short?.name ?? title} line={id === now.id ? 'Playing' : short?.line ?? line} onclick={() => playback.pick(id)} />{/each}</Section>{/if}

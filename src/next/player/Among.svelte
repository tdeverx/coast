<!-- What it is one of: the episodes of its season, as the cards they are on the page of their series. Goes on a page of the pill that holds the controls. -->
<script lang="ts">
  import { Section } from 'coastal';
  import Title from '../card/Title.svelte';
  import { shownOf } from '../titles';
  import type { Playback } from './playback.svelte';
  let { playback }: { playback: Playback } = $props();
  const now = $derived(playback.last?.id), list = $derived(playback.among?.list ?? []);
</script>

{#if playback.among}<Section title={playback.among.title} at={Math.max(0, list.findIndex(({ id }) => id === now))}>
  {#each list as item (item.id)}<Title guide wide caption here={item.id === now} title={{ ...shownOf(item), line: item.id === now ? 'Playing' : item.episodeNumber !== undefined && item.episodeNumber !== null ? `Episode ${item.episodeNumber}` : undefined }} onopen={() => playback.pick(item.id)} />{/each}
</Section>{/if}

<!-- What it is one of: the episodes of its season. Goes on a page of the pill that holds the controls. -->
<script lang="ts">
  import { Card, Section } from 'coastal';
  import { shownOf } from '../titles';
  import { placeOf } from '../title/pages';
  import type { Playback } from './playback.svelte';
  let { playback }: { playback: Playback } = $props();
  const now = $derived(playback.last?.id);
</script>

{#if playback.among}<Section title={playback.among.title}>{#each playback.among.list as item (item.id)}{@const { wide } = shownOf(item)}<Card shape="wide" caption art={wide || undefined} name={item.title} line={item.id === now ? 'Playing' : placeOf(item, false)} onclick={() => playback.pick(item.id)} />{/each}</Section>{/if}

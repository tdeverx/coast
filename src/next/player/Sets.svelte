<!-- What a film can be set to, as the lines of a menu: its subtitles, its sound, or how sharp it is and which version. Each has its own button in the pill. -->
<script lang="ts">
  import { Cell, Divider } from 'coastal';
  import { videoHeights } from '#lib/playback/quality.js';
  import type { Playback } from './playback.svelte';
  let { playback, of }: { playback: Playback; of: 'subtitles' | 'sound' | 'quality' } = $props();
  const engine = $derived(playback.engine), quality = $derived(engine.videoQuality), busy = $derived(engine.qualityDisabled);
  // Smaller than it is needs Coast to convert it, which a server may not allow.
  const heights = $derived(quality?.allowTranscode && quality.selection.mode !== 'direct' ? videoHeights.filter((height) => !quality.height || height <= quality.height) : []);
  const versions = $derived(engine.editions.length > 1 ? engine.editions : []);
</script>

{#if of === 'subtitles'}
  <Cell label="Off" pressed={engine.subtitle === -1} one onclick={() => { engine.subtitle = -1; engine.applySubtitles(); }} />
  {#each engine.tracks as { index, label } (index)}<Cell {label} pressed={engine.subtitle === index} one onclick={() => { engine.subtitle = index; engine.applySubtitles(); }} />{/each}
{:else if quality && of === 'sound'}
  <Cell label="Automatic" pressed={quality.selection.audioTrack === undefined} one disabled={busy} onclick={() => void engine.changeVideo({ quality: { ...quality.selection, audioTrack: undefined } })} />
  {#each quality.audioTracks as { index, label } (index)}<Cell {label} pressed={quality.selection.audioTrack === index} one disabled={busy} onclick={() => void engine.changeVideo({ quality: { ...quality.selection, audioTrack: index } })} />{/each}
{:else}
  {#if quality}
    <Cell label="Automatic" pressed={quality.selection.maxHeight === undefined} one disabled={busy} onclick={() => void engine.changeVideo({ quality: { ...quality.selection, maxHeight: undefined } })} />
    {#each heights as height (height)}<Cell label={`${height}p`} pressed={quality.selection.maxHeight === height} one disabled={busy} onclick={() => void engine.changeVideo({ quality: { ...quality.selection, maxHeight: height } })} />{/each}
  {/if}
  <Divider />
  {#each versions as edition (edition)}<Cell label={edition || 'Original'} pressed={edition === (engine.player.session?.edition ?? '')} one disabled={!!playback.host || !!engine.switchingVideo} onclick={() => void engine.switchEdition(edition)} />{/each}
{/if}

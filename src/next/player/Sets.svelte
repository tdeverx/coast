<!-- What a film can be set to: subtitles, sound, quality and which version. In the pill all of it side by side, or on a phone behind lines that open. -->
<script lang="ts">
  import { Cell, Cells, screen } from 'coastal';
  import { videoHeights } from '#lib/playback/quality.js';
  import type { Playback } from './playback.svelte';
  let { playback }: { playback: Playback } = $props();
  const engine = $derived(playback.engine), quality = $derived(engine.videoQuality), busy = $derived(engine.qualityDisabled);
  const track = $derived(engine.tracks.find(({ index }) => index === engine.subtitle));
  const heard = $derived(quality?.audioTracks.find(({ index }) => index === (quality.selection.audioTrack ?? quality.audioIndex)));
  // Smaller than it is needs Coast to convert it, which a server may not allow.
  const heights = $derived(quality?.allowTranscode && quality.selection.mode !== 'direct' ? videoHeights.filter((height) => !quality.height || height <= quality.height) : []);
  const versions = $derived(engine.editions.length > 1 ? engine.editions : []);
</script>

{#snippet subtitles()}
  <Cell label="Off" pressed={engine.subtitle === -1} one onclick={() => { engine.subtitle = -1; engine.applySubtitles(); }} />
  {#each engine.tracks as { index, label } (index)}<Cell {label} pressed={engine.subtitle === index} one onclick={() => { engine.subtitle = index; engine.applySubtitles(); }} />{/each}
{/snippet}
{#snippet sound()}
  {#if quality}
    <Cell label="Automatic" pressed={quality.selection.audioTrack === undefined} one disabled={busy} onclick={() => void engine.changeVideo({ quality: { ...quality.selection, audioTrack: undefined } })} />
    {#each quality.audioTracks as { index, label } (index)}<Cell {label} pressed={quality.selection.audioTrack === index} one disabled={busy} onclick={() => void engine.changeVideo({ quality: { ...quality.selection, audioTrack: index } })} />{/each}
  {/if}
{/snippet}
{#snippet sharp()}
  {#if quality}
    <Cell label="Automatic" pressed={quality.selection.maxHeight === undefined} one disabled={busy} onclick={() => void engine.changeVideo({ quality: { ...quality.selection, maxHeight: undefined } })} />
    {#each heights as height (height)}<Cell label={`${height}p`} pressed={quality.selection.maxHeight === height} one disabled={busy} onclick={() => void engine.changeVideo({ quality: { ...quality.selection, maxHeight: height } })} />{/each}
  {/if}
{/snippet}
{#snippet which()}
  {#each versions as edition (edition)}<Cell label={edition || 'Original'} pressed={edition === (engine.player.session?.edition ?? '')} one disabled={!!playback.host || !!engine.switchingVideo} onclick={() => void engine.switchEdition(edition)} />{/each}
{/snippet}

{#if screen.phone}
  <Cells material="fill">
    <Cell label="Subtitles" icon="subtitles" value={track?.label ?? 'Off'} opens menu={subtitles} />
    {#if quality?.audioTracks.length}<Cell label="Sound" icon="volume" value={heard?.label ?? 'Automatic'} opens menu={sound} />{/if}
    {#if quality}<Cell label="Quality" icon="hd" value={quality.selection.maxHeight ? `${quality.selection.maxHeight}p` : 'Automatic'} opens menu={sharp} />{/if}
    {#if versions.length}<Cell label="Version" icon="film" value={(engine.player.session?.edition ?? '') || 'Original'} opens menu={which} />{/if}
  </Cells>
{:else}
  <Cells title="Subtitles" material="fill">{@render subtitles()}</Cells>
  {#if quality?.audioTracks.length}<Cells title="Sound" material="fill">{@render sound()}</Cells>{/if}
  {#if quality}<Cells title="Quality" material="fill">{@render sharp()}</Cells>{/if}
  {#if versions.length}<Cells title="Version" material="fill">{@render which()}</Cells>{/if}
{/if}

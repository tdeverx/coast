<!-- What a film can be set to, as the lines of a menu: its sound, or how sharp it is and which version. Each has its own button in the pill. What few people need stands under Advanced. -->
<script lang="ts">
  import { Cell, Divider, type IconName } from 'coastal';
  import type { PlaybackQuality } from '#lib/playback/quality.js';
  import type { Playback } from './playback.svelte';
  import { changed, choicesFor } from './sets';
  let { playback, of }: { playback: Playback; of: 'sound' | 'quality' } = $props();
  const engine = $derived(playback.engine), quality = $derived(engine.videoQuality), busy = $derived(engine.qualityDisabled);
  const versions = $derived(engine.editions.length > 1 ? engine.editions : []);
  type Kind = keyof PlaybackQuality;
  const more: Record<'sound' | 'quality', { kind: Kind; icon: IconName; label: string }[]> = {
    quality: [{ kind: 'maxBitrate', icon: 'sliders', label: 'Bitrate' }, { kind: 'mode', icon: 'refresh', label: 'Convert' }, { kind: 'videoCodec', icon: 'film', label: 'Video codec' }],
    sound: [{ kind: 'audioChannels', icon: 'headphones', label: 'Channels' }, { kind: 'audioCodec', icon: 'volume', label: 'Audio codec' }],
  };
  const extra = $derived(quality ? more[of].map((one) => ({ ...one, all: choicesFor(quality, one.kind) })).filter(({ all }) => all.length > 1) : []);
  function set(kind: Kind, value: PlaybackQuality[Kind]) { const next = quality && changed(quality.selection, kind, value); if (next) void engine.changeVideo({ quality: next }); }
</script>

{#snippet choose(kind: Kind)}{#if quality}{#each choicesFor(quality, kind) as { value, label } (value)}<Cell {label} pressed={quality.selection[kind] === value} disabled={busy} onclick={() => set(kind, value)} />{/each}{/if}{/snippet}
{#snippet advanced()}
  {#each extra as { kind, icon, label, all } (kind)}
    {#snippet choices()}{@render choose(kind)}{/snippet}
    <Cell {icon} {label} value={all.find(({ value }) => value === quality?.selection[kind])?.label} menu={choices} />
  {/each}
{/snippet}

{@render choose(of === 'sound' ? 'audioTrack' : 'maxHeight')}
{#if of === 'quality'}
  <Divider />
  {#each versions as edition (edition)}<Cell label={edition || 'Original'} pressed={edition === (engine.player.session?.edition ?? '')} disabled={!!playback.host || !!engine.switchingVideo} onclick={() => void engine.switchEdition(edition)} />{/each}
{/if}
{#if extra.length}
  <Divider />
  <Cell icon="settings" label="Advanced" menu={advanced} />
{/if}

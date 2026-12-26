<!-- What a film can be set to, as the lines of a menu: its subtitles, its sound, or how sharp it is and which version. Each has its own button in the pill. What few people need stands under Advanced. -->
<script lang="ts">
  import { Button, Cell, Divider, type IconName } from 'coastal';
  import { timing, type SubtitleSize } from '#lib/playback/subtitle-fit.js';
  import type { PlaybackQuality } from '#lib/playback/quality.js';
  import Tongues from '../card/asks/Tongues.svelte';
  import type { Playback } from './playback.svelte';
  import { changed, choicesFor, delaySays } from './sets';
  let { playback, of }: { playback: Playback; of: 'subtitles' | 'sound' | 'quality' } = $props();
  const engine = $derived(playback.engine), quality = $derived(engine.videoQuality), busy = $derived(engine.qualityDisabled);
  const versions = $derived(engine.editions.length > 1 ? engine.editions : []);
  const sizes: Record<SubtitleSize, string> = { small: 'Small', normal: 'Normal', large: 'Large' };
  type Kind = keyof PlaybackQuality;
  const more: Record<'sound' | 'quality', { kind: Kind; icon: IconName; label: string }[]> = {
    quality: [{ kind: 'maxBitrate', icon: 'sliders', label: 'Bitrate' }, { kind: 'mode', icon: 'refresh', label: 'Convert' }, { kind: 'videoCodec', icon: 'film', label: 'Video codec' }],
    sound: [{ kind: 'audioChannels', icon: 'headphones', label: 'Channels' }, { kind: 'audioCodec', icon: 'volume', label: 'Audio codec' }],
  };
  const extra = $derived(quality && of !== 'subtitles' ? more[of].map((one) => ({ ...one, all: choicesFor(quality, one.kind) })).filter(({ all }) => all.length > 1) : []);
  function set(kind: Kind, value: PlaybackQuality[Kind]) { const next = quality && changed(quality.selection, kind, value); if (next) void engine.changeVideo({ quality: next }); }
  const say = (index: number) => { engine.subtitle = index; engine.applySubtitles(); };
  /** The menu stays, for the next press. */
  const move = (event: MouseEvent, by: number) => { event.preventDefault(); engine.delaySubtitles(engine.subtitleDelay + by); };
</script>

{#snippet choose(kind: Kind)}{#if quality}{#each choicesFor(quality, kind) as { value, label } (value)}<Cell {label} pressed={quality.selection[kind] === value} disabled={busy} onclick={() => set(kind, value)} />{/each}{/if}{/snippet}
{#snippet advanced()}
  {#each extra as { kind, icon, label, all } (kind)}
    {#snippet choices()}{@render choose(kind)}{/snippet}
    <Cell {icon} {label} value={all.find(({ value }) => value === quality?.selection[kind])?.label} menu={choices} />
  {/each}
{/snippet}
{#snippet large()}{#each Object.entries(sizes) as [size, label] (size)}<Cell {label} pressed={playback.size === size} keeps onclick={() => (playback.size = size as SubtitleSize)} />{/each}{/snippet}
{#snippet tongues()}<Tongues subs={playback.subs} onsearch={playback.find} />{/snippet}

{#if of === 'subtitles'}
  <Cell label="Off" pressed={engine.subtitle === -1} onclick={() => say(-1)} />
  {#each engine.tracks as { index, label } (index)}<Cell {label} pressed={engine.subtitle === index} onclick={() => say(index)} />{/each}
  {#if engine.subtitle !== -1}
    <Divider />
    <Cell icon="uppercase" label="Size" value={sizes[playback.size]} menu={large} />
    <Cell icon="clock" label="Timing" value={delaySays(engine.subtitleDelay)} onreset={engine.subtitleDelay ? () => engine.delaySubtitles(0) : undefined}>
      <Button bare size="small" icon="minus" label="Earlier" disabled={engine.subtitleDelay <= -timing.most} onclick={(event) => move(event, -timing.step)} />
      <Button bare size="small" icon="plus" label="Later" disabled={engine.subtitleDelay >= timing.most} onclick={(event) => move(event, timing.step)} />
    </Cell>
  {/if}
  {#if engine.subtitleSearch}
    <Divider />
    <Cell icon="search" label="Find more" menu={tongues} />
  {/if}
{:else}
  {@render choose(of === 'sound' ? 'audioTrack' : 'maxHeight')}
  {#if of === 'quality'}
    <Divider />
    {#each versions as edition (edition)}<Cell label={edition || 'Original'} pressed={edition === (engine.player.session?.edition ?? '')} disabled={!!playback.host || !!engine.switchingVideo} onclick={() => void engine.switchEdition(edition)} />{/each}
  {/if}
  {#if extra.length}
    <Divider />
    <Cell icon="settings" label="Advanced" menu={advanced} />
  {/if}
{/if}

<!-- What a film can be set to. In a menu as lines, in the pill all of it side by side, or on a phone behind three lines. -->
<script lang="ts">
  import { Cell, Cells, screen } from '../../coastal';
  import type { Playback } from './playback.svelte';
  let { playback, only }: {
    playback: Playback;
    /** For a menu: the subtitles, or everything else. */
    only?: 'subtitles' | 'rest';
  } = $props();
</script>

{#snippet pick(all: string[], now: string, set: (to: string) => void)}{#each all as one (one)}<Cell label={one} pressed={one === now} one onclick={() => set(one)} />{/each}{/snippet}
{#snippet subtitles()}{@render pick(['Off', 'English', 'Norwegian', 'French'], playback.subtitles, (to) => (playback.subtitles = to))}{/snippet}
{#snippet quality()}{@render pick(['Original', '4K', '1080p', '720p'], playback.quality, (to) => (playback.quality = to))}{/snippet}
{#snippet sound()}{@render pick(['English', 'Norwegian', 'Commentary'], playback.sound, (to) => (playback.sound = to))}{/snippet}
{#snippet rest()}
  <Cell label="Quality" icon="hd" value={playback.quality} opens menu={quality} />
  <Cell label="Sound" icon="volume" value={playback.sound} opens menu={sound} />
{/snippet}

{#if only === 'subtitles'}{@render subtitles()}
{:else if only}{@render rest()}
{:else if screen.phone}<Cells material="fill"><Cell label="Subtitles" icon="subtitles" value={playback.subtitles} opens menu={subtitles} />{@render rest()}</Cells>
{:else}<Cells title="Subtitles" material="fill">{@render subtitles()}</Cells><Cells title="Sound" material="fill">{@render sound()}</Cells><Cells title="Quality" material="fill">{@render quality()}</Cells>{/if}

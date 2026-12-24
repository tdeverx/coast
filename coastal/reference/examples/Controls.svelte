<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { shown: true, volume: 70 }, same: ['grown', 'broad', 'moving', 'pointing'], more: [] };
</script>
<script lang="ts">
  import { Cell, Cells, Controls } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { film } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  let paused = $state(false), at = $state(film.at), said = $state('Off');
</script>

{#snippet words()}<Cells title="Subtitles" material="fill">{#each ['Off', 'English'] as one (one)}<Cell label={one} pressed={one === said} one onclick={() => (said = one)} />{/each}</Cells>{/snippet}
<Plate><Controls {...options} playing={{ ...film, at, paused }} shown={!!options.shown} pages={[{ id: 'words', icon: 'subtitles', label: 'Subtitles', content: words }]} bind:volume={() => options.volume, (volume) => change('volume', volume)} bind:muted={() => !!options.muted, (muted) => change('muted', muted)} bind:page={() => options.page, (page) => change('page', page)}
  onplay={() => (paused = !paused)} ongo={(by) => (at = Math.min(film.length, Math.max(0, at + by)))} onseek={(to) => (at = to)} onstop={() => (paused = true)} /></Plate>
